'use strict';
// Logica di gioco pura (nessuna dipendenza dal DOM): economia, ere, eventi, salvataggi.
const CFG = {
  GBASE: 10,      // costo del primo generatore
  GRATIO: 600,    // rapporto di costo fra traguardi successivi: la prima unità di un traguardo appena scoperto costa circa un minuto di produzione
  PAY0: 40,       // secondi di ritorno dell'investimento del gen 0 dell'era 0
  PAYG: 1.5,      // crescita del tempo di ritorno fra tier di una stessa era
  PAYE: 1.3,       // rallentamento fra ere (oltre alla calibrazione sul moltiplicatore del giocatore)
  TAP: 0.1,       // un tocco vale questa frazione della produzione al secondo (minimo 1)
  CG: 1.065,      // crescita del costo per unità posseduta (bassa: per evolvere servono ADV_MIN unità di ogni traguardo)
  ADV: 10,        // scala fra le basi di due ere consecutive, per le ere non ancora raggiunte
  UNLOCK: 50,     // unità di un traguardo che servono per scoprire il successivo
  ADV_MIN: 100,   // per evolvere servono almeno ADV_MIN unità di ogni traguardo dell'era
  ENTRY_T: 20,    // il primo generatore di una nuova era costa ENTRY_T secondi della produzione d'ingresso
  MIL: [[10, 2], [25, 2], [50, 2], [100, 3], [150, 2], [200, 4], [300, 3], [400, 3], [500, 5], [750, 5], [1000, 10]],
  OFFLINE_CAP: 12 * 3600,
  SEED_BONUS: 0.03,
  SAVE_KEY: 'genesi_save_v1',   // la chiave non cambia mai: tutte le versioni dell'app leggono e scrivono qui
  SAVE_VERSION: 2,              // versione del formato; per cambiarlo aggiungere una voce in Game.MIGRATIONS
};
const GENS_PER_ERA = 5;
const N_GENS = ERAS.length * GENS_PER_ERA;

const Game = {
  s: null,
  simBonus: 1,        // impostato dalla simulazione visiva
  listeners: {},

  on(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); },
  emit(ev, data) { (this.listeners[ev] || []).forEach(f => f(data)); },

  newState(keep) {
    return {
      v: CFG.SAVE_VERSION,
      c: 0, runTotal: 0,
      era: 0, maxEra: 0,
      owned: new Array(N_GENS).fill(0),
      ups: {},             // 'e-i': true
      muts: [],            // [{id, era}]
      events: {},          // id: ok
      extMult: 1,
      eraCal: [1],         // moltiplicatore di calibrazione all'ingresso di ogni era
      eraBase: [CFG.GBASE], // costo base del primo generatore di ogni era
      eraProg: 0,
      pendingMut: null,    // [id,id,id]
      pendingEvent: null,  // id
      won: false,
      frenzy: { m: 1, until: 0 },
      seeds: keep ? keep.seeds : 0,
      prestiges: keep ? keep.prestiges : 0,
      allTotal: keep ? keep.allTotal : 0,
      maxEraEver: keep ? keep.maxEraEver : 0,
      discovered: keep ? keep.discovered : {},   // generatori sbloccati almeno una volta (indice: true); sopravvive alla Nuova Genesi
      stats: keep ? keep.stats : { taps: 0, comets: 0, play: 0, births: 0 },
      settings: keep ? keep.settings : { music: true, sound: true, vib: true, buy: 1 },
      worldSeed: 1 + Math.floor(Math.random() * 2147483645), // seme dei mondi procedurali di questa partita (una Nuova Genesi ne crea uno nuovo)
      sim: { gen: 0, mean: null },
      simByEra: {},        // era: {gen, mean} dell'ecosistema lasciato in quell'era, per osservarlo dalla cronologia
      seenIntro: -1,
      last: Date.now(),
    };
  },

  init() { this.s = this.newState(); },

  // ---------- costi e produzione ----------
  eraOf(g) { return Math.floor(g / GENS_PER_ERA); },
  tierOf(g) { return g % GENS_PER_ERA; },
  // I costi di ogni era sono ancorati alla produzione del giocatore al momento dell'ingresso (eraBase):
  // così ogni era ha proporzioni simili alla prima e il ritmo resta stabile qualunque sia lo stile di gioco.
  eraBaseOf(e) {
    const b = this.s.eraBase;
    if (b[e] !== undefined) return b[e];
    let x = b[b.length - 1], i = b.length - 1;
    while (i < e) { x *= Math.pow(CFG.GRATIO, GENS_PER_ERA - 1) * CFG.ADV; i++; }
    return x;
  },
  cost0(g) { return this.eraBaseOf(this.eraOf(g)) * Math.pow(CFG.GRATIO, this.tierOf(g)); },
  prod0(g) { return this.cost0(g) / (CFG.PAY0 * Math.pow(CFG.PAYG, this.tierOf(g)) * this.eraDiv(this.eraOf(g))); },
  // Divisore di rendimento dell'era e: calibrato sul moltiplicatore che il giocatore aveva entrando nell'era
  // (esclusi semi cosmici, estinzioni e simulazione, che restano un vantaggio reale). Rende il ritmo stabile.
  eraDiv(e) {
    const cal = this.s.eraCal[e] !== undefined ? this.s.eraCal[e] : this.calibMult();
    return cal * Math.pow(CFG.PAYE, e);
  },
  // Moltiplicatore globale senza simulazione, frenesia e Semi Cosmici, che restano un vantaggio reale.
  // Del bonus delle estinzioni viene assorbita solo la radice quadrata: le risposte giuste contano anche nelle ere successive.
  calibMult() {
    return this.globalMult(true) / (this.simBonus || 1) / (1 + CFG.SEED_BONUS * this.s.seeds) / Math.sqrt(this.s.extMult);
  },

  mutFx() {
    // Aggrega gli effetti delle mutazioni (cache invalidata a ogni scelta)
    if (this._fx && this._fxN === this.s.muts.length) return this._fx;
    const fx = { global: 1, cost: 1, tap: 1, era: {}, simK: 1, comet: 1, offline: 0, first: {}, last: {}, coop: 0, resil: 1, mut: 1, size: 1, food: 1 };
    for (const m of this.s.muts) {
      const d = MUTATIONS.find(x => x.id === m.id); if (!d) continue;
      for (const k in d.fx) {
        if (k === 'era' || k === 'first' || k === 'last') fx[k][m.era] = (fx[k][m.era] || 1) * d.fx[k];
        else if (k === 'offline' || k === 'coop') fx[k] += d.fx[k];
        else fx[k] *= d.fx[k];
      }
    }
    this._fx = fx; this._fxN = this.s.muts.length;
    return fx;
  },

  milestoneMult(n) {
    let m = 1;
    for (const [at, k] of CFG.MIL) if (n >= at) m *= k;
    return m;
  },
  nextMilestone(n) {
    for (const [at, k] of CFG.MIL) if (n < at) return { at, k };
    return null;
  },

  genMult(g) {
    const e = this.eraOf(g), t = this.tierOf(g), fx = this.mutFx();
    let m = this.milestoneMult(this.s.owned[g]);
    const ups = ERAS[e].ups;
    for (let i = 0; i < ups.length; i++) {
      if (!this.s.ups[e + '-' + i]) continue;
      const u = ups[i];
      if (u.type === 'era') m *= u.k;
      if (u.type === 'gen' && u.gen === t) m *= u.k;
    }
    if (fx.era[e]) m *= fx.era[e];
    if (t === 0 && fx.first[e]) m *= fx.first[e];
    if (t === GENS_PER_ERA - 1 && fx.last[e]) m *= fx.last[e];
    return m;
  },

  globalMult(noFrenzy) {
    const s = this.s, fx = this.mutFx();
    let m = fx.global * s.extMult * (1 + CFG.SEED_BONUS * s.seeds) * (1 + fx.coop * (s.maxEra + 1));
    for (let e = 0; e <= s.maxEra; e++) {
      ERAS[e].ups.forEach((u, i) => { if (u.type === 'global' && s.ups[e + '-' + i]) m *= u.k; });
    }
    m *= this.simBonus;
    if (!noFrenzy && s.frenzy.until > Date.now()) m *= s.frenzy.m;
    return m;
  },

  genPps(g) { return this.s.owned[g] * this.prod0(g) * this.genMult(g); },

  pps(noFrenzy) {
    let sum = 0;
    const lim = (this.s.era + 1) * GENS_PER_ERA;
    for (let g = 0; g < lim; g++) if (this.s.owned[g]) sum += this.genPps(g);
    return sum * this.globalMult(noFrenzy);
  },

  tapMult() {
    // +50% per ogni adattamento "tocco" comprato, × mutazioni (moltiplicatori contenuti)
    let n = 0;
    for (let e = 0; e <= this.s.maxEra; e++) ERAS[e].ups.forEach((u, i) => { if (u.type === 'tap' && this.s.ups[e + '-' + i]) n++; });
    return (1 + 0.5 * n) * this.mutFx().tap;
  },
  // Ogni tocco vale CFG.TAP della produzione al secondo (minimo 1), potenziato da tapMult
  tapValue() { return Math.max(1, this.pps(true) * CFG.TAP) * this.tapMult() * (1 + CFG.SEED_BONUS * this.s.seeds * 0.5); },

  simCapBonus() {
    let b = 0;
    for (let e = 0; e <= this.s.maxEra; e++) ERAS[e].ups.forEach((u, i) => { if (u.type === 'sim' && this.s.ups[e + '-' + i]) b += u.k; });
    return b;
  },

  buyCost(g, amt) {
    const n = this.s.owned[g], r = CFG.CG;
    return this.cost0(g) * Math.pow(r, n) * (Math.pow(r, amt) - 1) / (r - 1) * this.mutFx().cost;
  },
  maxBuy(g) {
    const n = this.s.owned[g], r = CFG.CG;
    const base = this.cost0(g) * Math.pow(r, n) * this.mutFx().cost;
    const a = Math.floor(Math.log(this.s.c * (r - 1) / base + 1) / Math.log(r));
    return Math.max(0, a);
  },
  amountFor(g) {
    const b = this.s.settings.buy;
    if (b === 'max') return Math.max(1, this.maxBuy(g));
    if (b === 'next') { const nm = this.nextMilestone(this.s.owned[g]); return nm ? nm.at - this.s.owned[g] : 1; }
    return b;
  },
  genVisible(g) {
    const e = this.eraOf(g);
    if (e < this.s.era) return this.s.owned[g] > 0 || true;
    if (e > this.s.era) return false;
    const t = this.tierOf(g);
    return t === 0 || this.s.owned[g - 1] >= CFG.UNLOCK || this.s.owned[g] > 0;
  },
  buy(g, amt) {
    if (this.eraOf(g) > this.s.era || !this.genVisible(g)) return false;
    amt = amt || this.amountFor(g);
    const c = this.buyCost(g, amt);
    if (c > this.s.c || amt <= 0) return false;
    this.s.c -= c;
    const before = this.s.owned[g];
    this.s.owned[g] += amt;
    if (!this.s.discovered[g]) { this.s.discovered[g] = true; this.emit('discovery', g); }
    const nm = this.nextMilestone(before);
    if (nm && this.s.owned[g] >= nm.at) this.emit('milestone', { g, at: nm.at, k: nm.k });
    return true;
  },

  upCost(e, i) { return this.cost0(e * GENS_PER_ERA) * Math.pow(CFG.GRATIO, ERAS[e].ups[i].at) * this.mutFx().cost; },
  buyUp(e, i) {
    const k = e + '-' + i;
    if (this.s.ups[k] || e > this.s.era) return false;
    const c = this.upCost(e, i);
    if (c > this.s.c) return false;
    this.s.c -= c; this.s.ups[k] = true;
    return true;
  },

  // ---------- ere ----------
  eraGens() { return Array.from({ length: GENS_PER_ERA }, (_, t) => this.s.era * GENS_PER_ERA + t); },
  canAdvance() {
    return this.eraGens().every(g => this.s.owned[g] >= CFG.ADV_MIN) && !this.s.pendingEvent && !this.s.pendingMut;
  },
  advance() {
    if (!this.canAdvance()) return { ok: false };
    const ev = EVENTS.find(x => x.era === this.s.era && !x.mid && this.s.events[x.id] === undefined);
    if (ev) { this.s.pendingEvent = ev.id; return { ok: false, event: ev }; }
    if (this.s.era === ERAS.length - 1) { this.s.won = true; this.emit('won'); return { ok: true, won: true }; }
    this.s.era++;
    this.s.maxEra = Math.max(this.s.maxEra, this.s.era);
    this.s.maxEraEver = Math.max(this.s.maxEraEver, this.s.era);
    const e = this.s.era;
    if (this.s.eraCal[e] === undefined) this.s.eraCal[e] = this.calibMult();
    if (this.s.eraBase[e] === undefined) {
      const entry = this.pps(true) / (this.simBonus || 1) * CFG.ENTRY_T;
      this.s.eraBase[e] = Math.max(this.eraBaseOf(e - 1) * Math.pow(CFG.GRATIO, 2), entry);
    }
    this.s.eraProg = 0;
    this.s.pendingMut = this.rollMutations();
    this.emit('era', this.s.era);
    return { ok: true };
  },
  rollMutations() {
    const pool = MUTATIONS.map(m => m.id);
    const out = [];
    while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    return out;
  },
  chooseMutation(id) {
    if (!this.s.pendingMut || this.s.pendingMut.indexOf(id) < 0) return;
    this.s.muts.push({ id, era: this.s.era });
    this.s.pendingMut = null;
    this._fx = null;
  },
  resolveEvent(idx) {
    const ev = EVENTS.find(x => x.id === this.s.pendingEvent);
    if (!ev) return null;
    const ch = ev.choices[idx];
    if (!ch) return null;
    this.s.events[ev.id] = ch.ok;
    this.s.pendingEvent = null;
    const resil = this.mutFx().resil;
    const base = ch.ok === 2 ? 1.5 : ch.ok === 1 ? 1.2 : 1;
    const bonus = 1 + (base - 1) * resil;
    this.s.extMult *= bonus;
    let loss = 0;
    if (ch.ok === 0) { loss = this.s.c * 0.3; this.s.c -= loss; }
    return { ev, ch, bonus, loss, mid: !!ev.mid };
  },

  progress() {
    // quota media dei traguardi dell'era verso ADV_MIN
    return this.eraGens().reduce((a, g) => a + Math.min(1, this.s.owned[g] / CFG.ADV_MIN), 0) / GENS_PER_ERA;
  },
  currentDate() {
    const E = ERAS[this.s.era];
    return E.start + (E.end - E.start) * this.s.eraProg;
  },

  // ---------- tempo ----------
  tick(dt) {
    const s = this.s;
    const earn = this.pps() * dt;
    s.c += earn; s.runTotal += earn; s.allTotal += earn;
    s.stats.play += dt;
    s.eraProg = Math.max(s.eraProg, this.progress() * 0.98);
    if (!s.pendingEvent) {
      const mid = EVENTS.find(x => x.era === s.era && x.mid && s.events[x.id] === undefined && s.eraProg >= x.mid);
      if (mid) { s.pendingEvent = mid.id; this.emit('event', mid); }
    }
  },
  tap() {
    const v = this.tapValue();
    this.s.c += v; this.s.runTotal += v; this.s.allTotal += v; this.s.stats.taps++;
    return v;
  },
  comet() {
    const fx = this.mutFx();
    this.s.stats.comets++;
    if (Math.random() < 0.5) {
      const v = Math.max(50, this.pps(true) * 30) * fx.comet;
      this.s.c += v; this.s.runTotal += v; this.s.allTotal += v;
      return { type: 'gift', v };
    }
    this.s.frenzy = { m: 7 * Math.min(fx.comet, 3), until: Date.now() + 15000 };
    return { type: 'frenzy', m: this.s.frenzy.m, sec: 15 };
  },
  offlineEff() { return Math.min(1, 0.5 + this.mutFx().offline); },
  applyOffline(away) {
    if (!(away >= 30)) return null;
    const sec = Math.min(away, CFG.OFFLINE_CAP);
    const saved = this.simBonus; this.simBonus = 1;
    const v = this.pps(true) * sec * this.offlineEff();
    this.simBonus = saved;
    this.s.c += v; this.s.runTotal += v; this.s.allTotal += v;
    return { sec, away, capped: away > sec, v };
  },

  // ---------- prestigio ----------
  prestigeGain() {
    if (this.s.maxEra < 6) return 0;
    // Semi Cosmici: crescono col quadrato dell'era raggiunta, bonus se l'universo è completato
    return Math.round(1.5 * this.s.maxEra * this.s.maxEra) + (this.s.won ? 60 : 0);
  },
  prestige() {
    const gain = this.prestigeGain();
    if (gain <= 0) return false;
    const s = this.s;
    const keep = { seeds: s.seeds + gain, prestiges: s.prestiges + 1, allTotal: s.allTotal, maxEraEver: s.maxEraEver, discovered: s.discovered, stats: s.stats, settings: s.settings };
    this.s = this.newState(keep);
    this._fx = null;
    this.emit('prestige', gain);
    return gain;
  },

  // ---------- salvataggi ----------
  // Migrazioni del formato: MIGRATIONS[n] porta un salvataggio dalla versione n alla n+1.
  // Ogni versione dell'app deve saper leggere tutti i salvataggi delle versioni precedenti.
  MIGRATIONS: {
    // v1 (app 1.0 e 1.1) -> v2: nessun campo rinominato; i campi nuovi (es. simByEra) arrivano dai default
    1: d => { d.v = 2; },
  },
  serialize() { this.s.last = Date.now(); return JSON.stringify(this.s); },
  // Rifiuta solo ciò che non si può recuperare; il resto (contenuti rimossi o rinominati in un aggiornamento) si ripara.
  deserialize(str) {
    const d = JSON.parse(str);
    const bad = m => { throw new Error('Salvataggio non valido: ' + m); };
    const num = x => typeof x === 'number' && isFinite(x);
    const obj = x => !!x && typeof x === 'object' && !Array.isArray(x);
    if (!obj(d) || !Number.isInteger(d.v) || d.v < 1) bad('formato');
    if (d.v > CFG.SAVE_VERSION) bad('creato da una versione più recente dell\'app');
    while (d.v < CFG.SAVE_VERSION) this.MIGRATIONS[d.v](d);
    const base = this.newState();
    for (const k in base) if (d[k] === undefined) d[k] = base[k];
    if (!Number.isInteger(d.era) || d.era < 0) bad('era');
    if (!num(d.c) || d.c < 0) bad('punti evoluzione');
    if (!Array.isArray(d.owned) || d.owned.some(n => !Number.isInteger(n) || n < 0)) bad('generatori');
    if (!Array.isArray(d.eraBase) || !Array.isArray(d.eraCal) || d.eraBase.length < 1 || [...d.eraBase, ...d.eraCal].some(x => !num(x) || x <= 0)) bad('calibrazione');
    // riparazioni: se un aggiornamento cambia i contenuti, il salvataggio resta giocabile
    d.era = Math.min(d.era, ERAS.length - 1);
    d.maxEra = Math.min(Math.max(Number.isInteger(d.maxEra) ? d.maxEra : d.era, d.era), ERAS.length - 1);
    d.owned = d.owned.slice(0, N_GENS); while (d.owned.length < N_GENS) d.owned.push(0);
    if (!num(d.seeds) || d.seeds < 0) d.seeds = 0;
    if (!num(d.extMult) || d.extMult <= 0) d.extMult = 1;
    d.muts = Array.isArray(d.muts) ? d.muts.filter(m => obj(m) && MUTATIONS.some(x => x.id === m.id)) : [];
    if (d.pendingEvent !== null && !EVENTS.some(e => e.id === d.pendingEvent)) d.pendingEvent = null;
    if (d.pendingMut !== null) {
      const ids = Array.isArray(d.pendingMut) ? d.pendingMut.filter(id => MUTATIONS.some(x => x.id === id)) : [];
      d.pendingMut = ids.length ? ids : null;
    }
    if (!obj(d.events)) d.events = {};
    if (!obj(d.discovered)) d.discovered = {};
    // salvataggi di versioni senza il registro: quanto già posseduto conta come scoperto, senza ripetere le schede
    d.owned.forEach((n, g) => { if (n > 0) d.discovered[g] = true; });
    for (const k in d.discovered) if (!(+k >= 0 && +k < N_GENS) || d.discovered[k] !== true) delete d.discovered[k];
    if (!obj(d.ups)) d.ups = {};
    // salvataggi senza seme (fino alla 1.2.x) o con un seme guasto: ricevono un mondo nuovo, sempre lo stesso da lì in poi
    if (!Number.isInteger(d.worldSeed) || d.worldSeed < 1 || d.worldSeed > 2147483646) d.worldSeed = base.worldSeed;
    // Ecosistemi delle ere passate: solo grafica, quindi le voci malformate si scartano
    if (!obj(d.simByEra)) d.simByEra = {};
    for (const k in d.simByEra) {
      const v = d.simByEra[k];
      const ok = String(+k) === k && Number.isInteger(+k) && +k >= 0 && +k < ERAS.length && obj(v) && num(v.gen) && v.gen >= 0 &&
        (v.mean === null || obj(v.mean) && Object.values(v.mean).every(num));
      if (!ok) delete d.simByEra[k];
    }
    this.s = d; this._fx = null;
  },
  // Tre copie: principale, precedente (a rotazione) e una copia nativa nei file dell'app (Android), che non dipende dalla WebView
  hasNative() { return typeof Android !== 'undefined' && !!Android.saveBackup; },
  save() {
    const str = this.serialize();
    let ok = false;
    try {
      const cur = localStorage.getItem(CFG.SAVE_KEY);
      if (cur && cur !== str) localStorage.setItem(CFG.SAVE_KEY + '_prev', cur);
      localStorage.setItem(CFG.SAVE_KEY, str);
      ok = true;
    } catch (e) { }
    try { if (this.hasNative()) { Android.saveBackup(str); ok = true; } } catch (e) { }
    return ok;
  },
  // "Cancella tutto": nuova partita scritta subito su tutte le copie (anche quella nativa), così non riappare la vecchia
  wipe() {
    try { localStorage.removeItem(CFG.SAVE_KEY + '_prev'); } catch (e) { }
    this.init();
    this.save();
    try { localStorage.removeItem(CFG.SAVE_KEY + '_prev'); } catch (e) { }
  },
  // Prova le copie in ordine. Un salvataggio illeggibile non viene mai sovrascritto: viene messo da parte.
  load() {
    this.loadNote = null;
    const sources = [
      ['principale', () => localStorage.getItem(CFG.SAVE_KEY)],
      ['copia precedente', () => localStorage.getItem(CFG.SAVE_KEY + '_prev')],
      ['copia di sicurezza', () => this.hasNative() ? Android.loadBackup() : null],
    ];
    let unreadable = null, loaded = false;
    for (const [name, get] of sources) {
      let str = null;
      try { str = get(); } catch (e) { }
      if (!str) continue;
      try {
        this.deserialize(str);
        if (unreadable || name !== 'principale') this.loadNote = 'Salvataggio recuperato dalla ' + name + '.';
        loaded = true;
        break;
      } catch (e) { if (!unreadable) unreadable = str; }
    }
    if (unreadable) {
      try { localStorage.setItem(CFG.SAVE_KEY + '_illeggibile_' + Date.now(), unreadable); } catch (e) { }
      if (!this.loadNote) this.loadNote = 'Il salvataggio non è leggibile da questa versione: è stato conservato a parte, non cancellato.';
    }
    return loaded;
  },
  exportCode() { return btoa(unescape(encodeURIComponent(this.serialize()))); },
  importCode(code) { this.deserialize(decodeURIComponent(escape(atob(code.trim())))); },
};

if (typeof module !== 'undefined') module.exports = { Game, CFG, N_GENS, GENS_PER_ERA };

'use strict';
// Interfaccia, ciclo principale, modali e collegamento Android.
(() => {
  const $ = id => document.getElementById(id);
  const S = () => Game.s;
  const isAndroid = typeof window.Android !== 'undefined';
  let appliedEra = -1, modalOpen = false, modalQueue = [], lastUi = 0, lastSave = 0, tapsDone = 0, renderedEra = -1, genEls = [], upKey = '';
  let viewEra = null; // era passata osservata dalla cronologia (null = presente)
  const stageEra = () => viewEra === null ? S().era : viewEra;
  const collapsed = () => S().settings.collapsed === true;

  function vib(ms) { if (S().settings.vib && isAndroid) try { window.Android.vibrate(ms); } catch (e) { } }

  // ---------- risposta al giocatore ----------
  // Tre intensità usate ovunque: lo stesso livello dà sempre la stessa vibrazione e lo stesso effetto visivo.
  // Il suono dice il significato (acquisto, adattamento, esito buono o cattivo); ogni livello ne ha uno predefinito.
  const FEEDBACK = {
    small: { vib: 6, sound: 'tap' },                  // tocco sul palco, apertura di una scheda
    medium: { vib: 25, sound: 'buy', ring: true },    // acquisto, traguardo, adattamento, cometa, tratto
    large: { vib: 80, sound: 'era', flash: true },    // nuova era, esito di un'estinzione, vittoria
  };
  let lastFlash = 0;
  // x, y: coordinate dello schermo dell'anello (solo livello medio)
  function feedback(tier, x, y, sound) {
    const f = FEEDBACK[tier];
    Sfx[sound || f.sound](stageEra());
    vib(f.vib);
    if (f.ring) {
      const el = document.createElement('div'); el.className = 'fxRing';
      el.style.left = x + 'px'; el.style.top = y + 'px';
      document.body.appendChild(el); setTimeout(() => el.remove(), 500);
    }
    // bagliore del palco: mai con "Riduci lampeggi", e in ogni caso al massimo 3 al secondo (WCAG 2.3.1)
    const now = performance.now();
    if (f.flash && S().settings.reduceFlash !== true && now - lastFlash >= 334) {
      lastFlash = now;
      const fl = $('flash'); fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on');
    }
  }
  function toast(msg, ms) {
    const t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
    t.style.bottom = (sel ? $('insp').offsetHeight + 12 : 10) + 'px';
    clearTimeout(toast._h); toast._h = setTimeout(() => t.classList.add('hidden'), ms || 1800);
  }
  const stat = ([a, b]) => '<div class="stat"><span>' + a + '</span><b>' + b + '</b></div>';

  // ---------- modali (in coda): solo benvenuto, scelte, esiti e conferme ----------
  function modal(html, bind, film) { modalQueue.push({ html, bind, film }); if (!modalOpen) nextModal(); }
  function nextModal() {
    const m = modalQueue.shift();
    if (!m) { modalOpen = false; $('modal').classList.add('hidden'); $('modal').classList.remove('film'); return; }
    modalOpen = true; $('modal').classList.remove('hidden'); $('modal').classList.toggle('film', !!m.film);
    $('modalCard').innerHTML = m.html; $('modalCard').scrollTop = 0;
    if (m.bind) m.bind($('modalCard'));
  }
  function closeModal() { nextModal(); }
  // Chiusura "esterna" (tasto indietro, tocco sullo sfondo): usa il pulsante del modale se c'è, per eseguirne il callback.
  // I modali con una scelta obbligatoria (evento, mutazione) non si chiudono così.
  function dismissModal() {
    const card = $('modalCard');
    if (card.querySelector('.choice,.mcard')) return;
    const btn = card.querySelector('[data-close]');
    if (btn) btn.click(); else closeModal();
  }
  // Video di presentazione a schermo intero con la sua colonna sonora: intanto la musica dell'era tace (Sfx.hold).
  // Con "Musica" spenta resta muto. Se il sistema rifiuta l'audio senza un gesto (iPhone al primo avvio) parte muto e
  // il primo tocco accende l'audio: il film non aspetta un pulsante e la colonna sonora comincia piano, quindi si perde poco.
  // Se rifiuta anche il video muto compare un pulsante per farlo partire; se il video non si carica si salta.
  function playIntro() {
    modal('<video id="introVid" src="intro.mp4" playsinline preload="auto"></video><button id="introPlay" class="btn acc hidden">▶ Guarda la presentazione</button><button id="introSound" class="btn hidden">🔇 Tocca per l\'audio</button><button id="introSkip" class="btn" data-close>Salta ›</button>', c => {
      const v = c.querySelector('video'), play = c.querySelector('#introPlay'), sound = c.querySelector('#introSound'), skip = c.querySelector('#introSkip');
      const end = () => { v.pause(); skip.click(); };
      Sfx.hold(true);
      v.muted = !settingOn('music');
      // il video si stacca dalla pagina: libera il decodificatore anche se il modale resta nascosto con il suo contenuto
      skip.onclick = () => { v.onended = v.onerror = null; v.pause(); v.removeAttribute('src'); v.load(); v.remove(); Sfx.hold(false); closeModal(); };
      v.onended = end; v.onerror = end;
      const start = fail => { const p = v.play(); if (p && p.catch) p.catch(fail); };
      const blocked = e => { if (e && e.name === 'NotAllowedError') play.classList.remove('hidden'); };
      play.onclick = () => { play.classList.add('hidden'); sound.classList.add('hidden'); v.muted = !settingOn('music'); start(end); };
      start(e => {
        if (!e || e.name !== 'NotAllowedError' || v.muted) return blocked(e);
        v.muted = true; sound.classList.remove('hidden');
        v.onclick = sound.onclick = () => { v.onclick = sound.onclick = null; sound.classList.add('hidden'); v.muted = false; };
        start(blocked);
      });
    }, true);
  }
  function okBtn(label) { return '<button class="btn acc wide" data-close>' + (label || 'Continua') + '</button>'; }
  function bindClose(card, cb) { card.querySelectorAll('[data-close]').forEach(b => b.onclick = () => { if (cb) cb(); closeModal(); }); }

  // ---------- foglio informativo in basso: si chiude con ✕, trascinando giù o col tasto indietro, il palco resta libero ----------
  let sheetKey = null, sheetLive = null;
  // key: identifica il contenuto (riaprire lo stesso lo chiude); live: aggiorna i numeri mentre è aperto
  function openSheet(key, html, bind, live) {
    if (key === sheetKey) return closeSheet();
    sheetKey = key; sheetLive = live || null;
    $('sheetBody').innerHTML = html; $('sheetBody').scrollTop = 0;
    $('sheet').classList.remove('hidden');
    if (bind) bind($('sheetBody'));
    if (live) live();
  }
  function closeSheet() { sheetKey = null; sheetLive = null; $('sheet').classList.add('hidden'); }
  // Trascinamento verticale di almeno 40 px su una maniglia: fn(dy), dy > 0 verso il basso
  function onSwipe(el, fn) {
    let y0 = null;
    el.addEventListener('pointerdown', e => { y0 = e.clientY; });
    el.addEventListener('pointerup', e => { if (y0 !== null && Math.abs(e.clientY - y0) > 40) fn(e.clientY - y0); y0 = null; });
    el.addEventListener('pointercancel', () => { y0 = null; });
  }

  // ---------- tema ----------
  function hexHsl(hex) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l];
    const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
  }
  function hslRgb(h, s, l) {
    const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
    return [0, 8, 4].map(n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))));
  }
  const hsl = (h, s, l) => '#' + hslRgb(h, s, l).map(v => v.toString(16).padStart(2, '0')).join('');
  const hsla = (h, s, l, a) => 'rgba(' + hslRgb(h, s, l).join(',') + ',' + a + ')';
  // Palette dell'interfaccia derivata dai tre colori dell'era [fondo profondo, fondo medio, accento]:
  // tinta e saturazione vengono dall'era, le luminosità sono fisse così il testo chiaro resta leggibile su ogni fondo.
  function themeFor(e) {
    const C = ERAS[e].colors, [deep, mid, acc] = C.map(hexHsl);
    const h = mid[0], s = Math.min(mid[1], 0.6);
    return {
      '--bg': hsl(deep[0], Math.min(deep[1], 0.7), Math.min(Math.max(deep[2], 0.025), 0.06)),
      '--bar': hsl(h, s * 0.8, 0.08),
      '--card': hsl(h, s * 0.55, 0.12),
      '--card2': hsl(h, s * 0.6, 0.16),
      '--line': hsla(h, 0.5, 0.75, 0.13),
      '--txt': hsl(acc[0], 0.45, 0.93),
      '--dim': hsl(h, 0.25, 0.72),
      '--acc': C[2],
      '--acc-a': C[2] + '73',
    };
  }
  function applyTheme(e) {
    const t = themeFor(e), root = document.documentElement.style;
    for (const k in t) root.setProperty(k, t[k]);
    document.querySelector('meta[name=theme-color]').setAttribute('content', t['--bg']);
  }

  // ---------- era ----------
  // Mostra un'era sul palco: simulazione, tema e suono ambientale
  function showEra(e, simState) {
    if (sel) closeInspect();
    Sim.setEra(e, simState, S().worldSeed);
    applyTheme(e);
    Sfx.music(e);
  }
  // Salva la simulazione sul palco nell'era a cui appartiene: il presente in s.sim, un'era osservata in s.simByEra
  function saveSim() {
    const s = S();
    if (viewEra === null) s.sim = Sim.state(); else s.simByEra[viewEra] = snapshot();
  }
  // Ecosistema di un'era lasciata, con l'ora: alla prossima visita avanza in proporzione al tempo passato
  function snapshot() { const st = Sim.state(); st.t = Date.now(); return st; }
  // 1 secondo di simulazione per ogni minuto di assenza, al massimo 90 s e 400 ms di calcolo: "Osserva" resta immediato
  const PAST_RATE = 1 / 60, PAST_MAX = 90, PAST_DT = 1 / 30, PAST_BUDGET_MS = 400;
  function catchUp(snap) {
    if (!snap || !(snap.t > 0)) return '';
    const away = Math.max(0, (Date.now() - snap.t) / 1000), sim = Math.min(PAST_MAX, away * PAST_RATE);
    const g0 = Sim.state().gen;
    const t0 = performance.now();
    for (let k = 0; k < sim / PAST_DT && performance.now() - t0 < PAST_BUDGET_MS; k++) Sim.step(PAST_DT, 0);
    const dg = Sim.state().gen - g0;
    return away < 60 ? '' : '<br><small>Ultima visita ' + FMT.time(away) + ' fa' + (dg > 0 ? ' · +' + FMT.intIt(dg) + ' generazioni' : '') + '</small>';
  }
  // Osserva un'era passata: palco e tema passano a quell'era, l'economia continua nel presente
  function enterView(e) {
    const s = S();
    if (e === viewEra || !(e >= 0 && e < s.era)) return;
    saveSim();
    viewEra = e;
    showEra(e, s.simByEra[e] || { gen: 0, mean: null });
    const since = catchUp(s.simByEra[e]);
    $('viewTxt').innerHTML = '🕰️ Stai osservando: <b>' + ERAS[e].name + '</b> · ' + FMT.date(ERAS[e].start) + since;
    $('stage').classList.add('viewing');
    $('eraBanner').classList.add('hidden');
    renderTimeline(); refresh(true);
  }
  // Torna al presente; l'ecosistema osservato resta in s.simByEra e riprende da lì alla prossima visita
  function exitView() {
    if (viewEra === null) return;
    saveSim();
    viewEra = null;
    $('stage').classList.remove('viewing');
    showEra(S().era, S().sim);
    renderTimeline(); refresh(true);
  }
  function applyEra(showIntro) {
    exitView();
    const s = S(), E = ERAS[s.era];
    appliedEra = s.era;
    $('eraName').textContent = E.name;
    configureSim();
    showEra(s.era, s.sim);
    renderedEra = -1; upKey = '';
    renderTimeline();
    // L'arrivo in una nuova era è un banner sul palco, non una finestra: "Leggi" apre la scheda dell'era
    if (showIntro || s.seenIntro < s.era) {
      s.seenIntro = s.era;
      $('eraBannerTxt').innerHTML = '<b>' + E.name + '</b> · ' + FMT.date(E.start);
      $('eraBanner').classList.remove('hidden');
      clearTimeout(applyEra._h); applyEra._h = setTimeout(() => $('eraBanner').classList.add('hidden'), 12000);
    }
    if (s.pendingEvent) { const ev = EVENTS.find(x => x.id === s.pendingEvent); if (ev) showEvent(ev); }
    if (s.pendingMut) showMutation();
    syncSettingsUI();
    if (document.querySelector('#tabs .on').dataset.tab === 'more') renderMore();
  }
  // Allinea l'interfaccia alle impostazioni (dopo avvio, import, reset, modifica).
  // collapsed e reduceFlash mancano nei salvataggi più vecchi: undefined vale "spento".
  function syncSettingsUI() {
    const st = S().settings, c = collapsed();
    Sfx.setSfx(!!st.sound);
    Sfx.setMusic(settingOn('music'));
    document.querySelectorAll('[data-buy]').forEach(x => x.classList.toggle('on', String(st.buy) === x.dataset.buy));
    document.documentElement.classList.toggle('calm', st.reduceFlash === true);
    if ($('app').classList.contains('collapsed') !== c) { $('app').classList.toggle('collapsed', c); Sim.resize(); }
  }
  function togglePanel() { S().settings.collapsed = !collapsed(); syncSettingsUI(); refresh(true); }
  function configureSim() {
    const fx = Game.mutFx();
    Sim.configure({ cap: Math.min(280, 90 + Game.simCapBonus()), food: fx.food, mut: fx.mut, size: fx.size });
  }

  function showMutation() {
    const ids = S().pendingMut; if (!ids) return;
    const cards = ids.map(id => MUTATIONS.find(m => m.id === id));
    modal('<h2>🧬 Mutazione</h2><div class="sub">La nuova era porta nuove possibilità: scegli un tratto da tramandare.</div>' +
      cards.map(m => '<button class="mcard" data-m="' + m.id + '"><span class="ic">' + m.icon + '</span><span><div class="nm">' + m.name + '</div><div class="ds">' + m.desc + '</div></span></button>').join(''),
      c => c.querySelectorAll('[data-m]').forEach(b => b.onclick = ev => {
        Game.chooseMutation(b.dataset.m); configureSim(); feedback('medium', ev.clientX, ev.clientY, 'good');
        toast('Nuovo tratto: ' + MUTATIONS.find(m => m.id === b.dataset.m).name); closeModal(); upKey = '';
      }));
  }

  function showEvent(ev) {
    modal('<div class="big">' + (ev.icon || '☄️') + '</div><div class="sub center">' + ev.date + '</div><h2 class="center">' + ev.name + '</h2><p>' + ev.text + '</p>' +
      ev.choices.map((c, i) => '<button class="choice" data-c="' + i + '">' + c.t + '</button>').join(''),
      c => c.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
        const r = Game.resolveEvent(+b.dataset.c); if (!r) return closeModal();
        const cls = 'ok' + r.ch.ok, tit = r.ch.ok === 2 ? 'Sopravvivenza!' : r.ch.ok === 1 ? 'Sopravvissuti a fatica' : 'Perdite gravi';
        feedback('large', 0, 0, r.ch.ok === 2 ? 'good' : 'bad');
        $('modalCard').innerHTML = '<h2 class="' + cls + '">' + tit + '</h2><p>' + r.ch.e + '</p><p class="' + cls + '"><b>Produzione ×' + r.bonus.toFixed(2).replace('.', ',') + '</b>' + (r.loss > 0 ? ' · perdi ' + FMT.num(r.loss) + ' punti evoluzione' : '') + '</p>' + okBtn();
        bindClose($('modalCard'), () => { renderTimeline(); if (!r.mid) doAdvance(); });
      }));
  }

  function doAdvance() {
    exitView();
    const from = S().era, r = Game.advance();
    if (r.event) { showEvent(r.event); return; }
    if (!r.ok) return;
    if (r.won) { showWin(); return; }
    feedback('large');
    saveSim();
    S().simByEra[from] = snapshot();
    applyEra(true);
    Game.save();
  }

  function showWin() {
    feedback('large');
    modal('<div class="big">🌌</div><h2 class="center">Il ciclo si compie</h2><p>Da una pozza di molecole a una civiltà che abbraccia la galassia: in 4,4 miliardi di anni (e un po\' di futuro) la complessità ha trovato sempre una strada.</p><p>Puoi continuare a giocare oppure avviare una <b>Nuova Genesi</b>: ricominci dal brodo primordiale con <b>' + Game.prestigeGain() + ' Semi Cosmici</b>, ognuno vale +3% di produzione per sempre.</p>' + okBtn('Ammira l\'universo'), c => bindClose(c));
  }

  // ---------- generatori ----------
  const perUnit = g => Game.prod0(g) * Game.genMult(g) * Game.globalMult();
  function buildGens() {
    const s = S(), list = $('genList'); list.innerHTML = ''; genEls = [];
    const lim = (s.era + 1) * GENS_PER_ERA;
    for (let g = lim - 1; g >= 0; g--) {
      const e = Game.eraOf(g), t = Game.tierOf(g);
      if (t === GENS_PER_ERA - 1 && e < s.era) { const sp = document.createElement('div'); sp.className = 'sep'; sp.textContent = ERAS[e].name; list.appendChild(sp); }
      if (t === GENS_PER_ERA - 1 && e === s.era) { const sp = document.createElement('div'); sp.className = 'sep'; sp.textContent = 'Era attuale'; list.appendChild(sp); }
      const [ic, nm, ds] = ERAS[e].gens[t];
      const el = document.createElement('div'); el.className = 'gen' + (e < s.era ? ' old' : '');
      el.innerHTML = '<div class="ic">' + ic + '</div><div class="mid"><div class="nm">' + nm + '<b></b></div><div class="ds">' + ds + '</div><div class="pr"></div><div class="ms"><i></i></div></div><div class="cost"></div>';
      // l'icona apre la scheda (se il generatore è già scoperto), il resto della riga compra
      el.onclick = ev => {
        if (ev.target.classList.contains('ic') && Game.genVisible(g)) { showGen(g); return; }
        if (Game.buy(g)) { feedback('medium', ev.clientX, ev.clientY, 'buy'); refresh(true); } else vib(4);
      };
      list.appendChild(el);
      genEls[g] = { el, n: el.querySelector('.nm b'), pr: el.querySelector('.pr'), ms: el.querySelector('.ms i'), cost: el.querySelector('.cost'), nm: el.querySelector('.nm'), ds: el.querySelector('.ds'), ic: el.querySelector('.ic') };
    }
    renderedEra = s.era;
  }
  function updateGens() {
    const s = S();
    if (renderedEra !== s.era) buildGens();
    for (let g = 0; g < genEls.length; g++) {
      const r = genEls[g]; if (!r) continue;
      const vis = Game.genVisible(g);
      const locked = !vis && Game.eraOf(g) === s.era && (g === 0 || Game.genVisible(g - 1));
      r.el.style.display = vis || locked ? '' : 'none';
      if (locked) {
        r.el.classList.add('locked'); r.ic.textContent = '❔'; r.nm.firstChild.textContent = '???'; r.ds.textContent = g === 0 ? '' : 'Scoprilo con ' + ERAS[Game.eraOf(g)].gens[Game.tierOf(g - 1)][1] + ' ' + s.owned[g - 1] + '/' + CFG.UNLOCK; r.pr.textContent = ''; r.cost.textContent = ''; r.ms.parentNode.style.visibility = 'hidden'; continue;
      }
      if (!vis) continue;
      if (r.el.classList.contains('locked')) { r.el.classList.remove('locked'); r.ms.parentNode.style.visibility = ''; const [ic, nm, ds] = ERAS[Game.eraOf(g)].gens[Game.tierOf(g)]; r.ic.textContent = ic; r.nm.firstChild.textContent = nm; r.ds.textContent = ds; }
      const own = s.owned[g], amt = Game.amountFor(g), cost = Game.buyCost(g, amt);
      r.n.textContent = own ? own : '';
      const per = perUnit(g);
      r.pr.textContent = own ? '+' + FMT.num(per * own) + '/s  (' + FMT.num(per) + ' cad.)' : '+' + FMT.num(per) + '/s cad.';
      const nm = Game.nextMilestone(own);
      if (nm) { const prev = CFG.MIL.filter(m => m[0] <= own).pop(); const from = prev ? prev[0] : 0; r.ms.style.width = ((own - from) / (nm.at - from) * 100) + '%'; }
      else r.ms.style.width = '100%';
      r.cost.innerHTML = FMT.num(cost) + '<small>×' + amt + (nm ? ' · ' + nm.at + '→×' + nm.k : '') + '</small>';
      r.el.classList.toggle('can', cost <= s.c);
    }
  }
  // Scheda di un generatore: cos'è (CODEX), una curiosità e i numeri aggiornati dal vivo
  // Immagine di una scoperta o di un'era (web/js/images.js), con autore e licenza come chiede Wikimedia Commons
  const esc = t => String(t).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
  function pic(key, alt) {
    const I = IMAGES[key];
    return I ? '<figure class="pic"><img src="' + I.f + '" alt="' + esc(alt) + '" decoding="async" onload="this.classList.toggle(\'tall\', this.naturalHeight > this.naturalWidth * 0.75)"><figcaption>' + esc(I.by) + ' · ' + esc(I.lic) + '</figcaption></figure>' : '';
  }
  function showGen(g) {
    const E = ERAS[Game.eraOf(g)], t = Game.tierOf(g), [ic, nm, ds] = E.gens[t], C = CODEX.gens[E.id + '-' + t];
    openSheet('gen' + g, '<div class="shTitle"><span class="ic">' + ic + '</span><div><h3>' + nm + '</h3><div class="sub">' + ds + ' · ' + E.name + '</div></div></div>' + pic(E.id + '-' + t, nm) + '<p>' + C.info + '</p><div class="fact"><b>📖 Lo sapevi?</b><br>' + C.fact + '</div><div id="genStats"></div>', null, () => {
      const own = S().owned[g], per = perUnit(g), nx = Game.nextMilestone(own);
      $('genStats').innerHTML = [['Posseduti', FMT.intIt(own)], ['Produzione di ciascuno', '+' + FMT.num(per) + '/s'], ['Produzione totale', '+' + FMT.num(per * own) + '/s'],
        ['Prossimo traguardo', nx ? nx.at + ' unità → produzione ×' + nx.k : 'tutti raggiunti']].map(stat).join('');
    });
  }

  // ---------- adattamenti ----------
  function renderUps() {
    const s = S();
    let avail = 0, html = '';
    const items = [];
    for (let e = s.era; e >= 0; e--) ERAS[e].ups.forEach((u, i) => { if (!s.ups[e + '-' + i]) items.push([e, i, u]); });
    items.sort((a, b) => Game.upCost(a[0], a[1]) - Game.upCost(b[0], b[1]));
    for (const [e, i, u] of items) {
      const c = Game.upCost(e, i), can = c <= s.c; if (can) avail++;
      html += '<div class="up' + (can ? ' can' : '') + '" data-u="' + e + '-' + i + '"><div class="mid"><div class="nm">' + u.name + '</div><div class="ds">' + u.desc + ' <i>· ' + ERAS[e].name + '</i></div></div><div class="cost">' + FMT.num(c) + '</div></div>';
    }
    if (!items.length) html += '<div class="box">Hai acquistato tutti gli adattamenti disponibili. Evolvi per scoprirne altri.</div>';
    if (s.muts.length) html += '<div class="sep">Tratti ereditati</div><div class="mutList">' + s.muts.map(m => { const d = MUTATIONS.find(x => x.id === m.id); return '<span class="chip" data-mut="' + d.id + '">' + d.icon + ' ' + d.name + '</span>'; }).join('') + '</div>';
    const owned = [];
    for (let e = 0; e <= s.era; e++) ERAS[e].ups.forEach((u, i) => { if (s.ups[e + '-' + i]) owned.push('<span class="chip" data-owned="' + e + '-' + i + '">✓ ' + u.name + '</span>'); });
    if (owned.length) html += '<div class="sep">Acquisiti</div><div class="mutList">' + owned.join('') + '</div>';
    const key = html.length + ':' + avail + ':' + items.length + ':' + s.muts.length;
    if (key !== upKey) {
      const L = $('upList');
      L.innerHTML = html; upKey = key;
      L.querySelectorAll('[data-u]').forEach(el => el.onclick = ev => {
        const [e, i] = el.dataset.u.split('-').map(Number);
        if (Game.buyUp(e, i)) { feedback('medium', ev.clientX, ev.clientY, 'up'); toast('✨ ' + ERAS[e].ups[i].name); configureSim(); upKey = ''; refresh(true); } else vib(4);
      });
      // tratti e adattamenti già presi: un tocco ne mostra la descrizione
      L.querySelectorAll('[data-mut]').forEach(el => el.onclick = () => {
        const d = MUTATIONS.find(x => x.id === el.dataset.mut);
        openSheet('mut' + d.id, '<div class="shTitle"><span class="ic">' + d.icon + '</span><div><h3>' + d.name + '</h3><div class="sub">Tratto ereditato</div></div></div><p>' + d.desc + '</p>');
      });
      L.querySelectorAll('[data-owned]').forEach(el => el.onclick = () => {
        const [e, i] = el.dataset.owned.split('-').map(Number), u = ERAS[e].ups[i];
        openSheet('up' + el.dataset.owned, '<h3>✓ ' + u.name + '</h3><div class="sub">Adattamento · ' + ERAS[e].name + '</div><p>' + u.desc + '</p>');
      });
    }
    const b = $('upBadge'); b.textContent = avail; b.classList.toggle('hidden', !avail);
  }

  // ---------- cronologia ----------
  const eraLocked = i => i > S().maxEraEver && i > S().era;   // era mai raggiunta: nome nascosto
  function renderTimeline() {
    const s = S();
    $('discN').textContent = Object.keys(s.discovered).length + '/' + ERAS.length * GENS_PER_ERA;
    let h = '<div class="tl">';
    ERAS.forEach((E, i) => {
      const lock = eraLocked(i);
      const evs = EVENTS.filter(x => x.era === i);
      // Osserva: solo le ere passate di questa partita; l'era attuale riporta al presente
      const view = i < s.era ? '<button class="btn' + (i === viewEra ? ' on' : '') + '" data-view="' + i + '">' + (i === viewEra ? '👁 In osservazione' : '👁 Osserva') + '</button>'
        : i === s.era ? '<button class="btn' + (viewEra === null ? ' on' : '') + '" data-view="' + i + '">' + (viewEra === null ? '📍 Sei qui' : '⏩ Torna al presente') + '</button>' : '';
      h += '<div class="tle' + (i === s.era ? ' cur' : '') + (i === viewEra ? ' view' : '') + (lock ? ' lock' : '') + '" style="--c:' + E.colors[2] + '"><div class="nm">' + (lock ? '???' : E.name) + '</div><div class="dt">' + FMT.date(E.start) + (lock ? '' : ' · ' + E.sub) + '</div>' +
        evs.map(ev => { const r = s.events[ev.id]; return '<div class="ev ' + (r !== undefined ? 'ok' + r : '') + '">' + (r === undefined ? '⚠️ ' + (lock ? 'Evento sconosciuto' : ev.name) : (r === 2 ? '✅ ' : r === 1 ? '🟡 ' : '❌ ') + ev.name) + '</div>'; }).join('') +
        (lock ? '' : '<div class="tlb">' + view + '<button class="btn" data-codex="' + i + '">📖 Scheda</button></div>') + '</div>';
    });
    h += '</div>';
    $('timeline').innerHTML = h;
    $('timeline').querySelectorAll('[data-view]').forEach(b => b.onclick = () => { const i = +b.dataset.view; if (i === S().era) exitView(); else enterView(i); });
    $('timeline').querySelectorAll('[data-codex]').forEach(b => b.onclick = () => showCodex(+b.dataset.codex));
  }
  // Generatori come etichette: un tocco apre la loro scheda
  const genChip = g => '<span class="chip" data-gen="' + g + '">' + ERAS[Game.eraOf(g)].gens[Game.tierOf(g)].slice(0, 2).join(' ') + '</span>';
  const bindGenChips = c => c.querySelectorAll('[data-gen]').forEach(b => b.onclick = () => showGen(+b.dataset.gen));
  // Scheda di un'era: racconto, curiosità e i suoi generatori
  function showCodex(i) {
    const E = ERAS[i];
    openSheet('era' + i, pic('era-' + E.id, E.name) + '<div class="sub">' + E.sub + ' · da ' + FMT.date(E.start) + '</div><h3>' + E.name + '</h3><p>' + E.intro + '</p><div class="fact"><b>📖 Lo sapevi?</b><br>' + E.fact + '</div><div class="mutList">' +
      E.gens.map((g, t) => genChip(i * GENS_PER_ERA + t)).join('') + '</div>', bindGenChips);
  }
  // Elenco delle scoperte: i generatori mai acquistati restano nascosti
  function showDiscoveries() {
    const s = S();
    openSheet('scoperte', '<h3>🔬 Scoperte</h3><p class="sub">Ogni generatore che acquisti per la prima volta si aggiunge qui e ci resta anche dopo una Nuova Genesi.</p>' +
      ERAS.map((E, e) => '<div class="sep">' + (eraLocked(e) ? '???' : E.name) + '</div><div class="mutList">' +
        E.gens.map((x, t) => s.discovered[e * GENS_PER_ERA + t] ? genChip(e * GENS_PER_ERA + t) : '<span class="chip locked">❔ ???</span>').join('') + '</div>').join(''), bindGenChips);
  }

  // ---------- nuove scoperte: il primo acquisto di sempre di un generatore ----------
  // Scheda in alto sul palco che non blocca tocchi né acquisti; più scoperte insieme arrivano una alla volta.
  // Si chiude da sola dopo 10 s, a meno che il giocatore non l'abbia toccata.
  let discQueue = [], discG = -1;
  function discover(g) { discQueue.push(g); if (discG < 0) nextDiscovery(); renderTimeline(); }
  function nextDiscovery() {
    clearTimeout(nextDiscovery._h);
    const el = $('disc');
    discG = discQueue.length ? discQueue.shift() : -1;
    el.classList.add('hidden');
    if (discG < 0) return;
    const E = ERAS[Game.eraOf(discG)], t = Game.tierOf(discG), C = CODEX.gens[E.id + '-' + t];
    $('discEra').textContent = E.name; $('discIc').textContent = E.gens[t][0]; $('discName').textContent = E.gens[t][1];
    $('discPic').innerHTML = pic(E.id + '-' + t, E.gens[t][1]); $('discInfo').textContent = C.info; $('discFact').textContent = C.fact; $('discBody').scrollTop = 0;
    void el.offsetWidth; el.classList.remove('hidden');
    const r = $('discIc').getBoundingClientRect();
    feedback('medium', r.left + r.width / 2, r.top + r.height / 2, 'good');
    nextDiscovery._h = setTimeout(nextDiscovery, 10000);
  }

  // Crediti delle immagini (autore, licenza e pagina di Wikimedia Commons di ognuna), della musica e del codice di terzi incluso nel gioco
  function showCredits() {
    const name = k => k.indexOf('era-') === 0 ? ERAS.find(E => 'era-' + E.id === k).name : (([id, t]) => ERAS.find(E => E.id === id).gens[+t][1])(k.split('-'));
    openSheet('crediti', '<h3>📷 Crediti immagini</h3><p class="sub">Immagini da Wikimedia Commons con licenze libere.</p>' +
      Object.keys(IMAGES).map(k => '<p class="cred"><b>' + esc(name(k)) + '</b><br>' + esc(IMAGES[k].by) + ' · ' + esc(IMAGES[k].lic) + '<br><span class="sub">' + esc(IMAGES[k].src) + '</span></p>').join('') +
      '<h3>🎵 Musica</h3><p class="sub">Brani CC0 (pubblico dominio) da OpenGameArt: non chiedono attribuzione, li citiamo per ringraziare. La colonna sonora della presentazione è un montaggio di questi stessi brani.</p>' +
      MUSIC.filter((m, i) => MUSIC.findIndex(x => x.file === m.file) === i).map(m => '<p class="cred"><b>' + esc(m.title) + '</b> (' + MUSIC.map((x, e) => x.file === m.file ? esc(ERAS[e].name) : '').filter(Boolean).join(', ') + ')<br>' + esc(m.author) + ' · CC0<br><span class="sub">' + esc(m.page) + '</span></p>').join('') +
      '<h3>🗺️ Codice di terzi</h3><p class="cred"><b>Mondi procedurali: rumore simplex</b><br>simplex-noise.js 2.4.0 di Jonas Wagner (solo la parte 2D), basato sul codice di Stefan Gustavson · licenza MIT<br><span class="sub">https://github.com/jwagner/simplex-noise.js</span></p>');
  }

  // ---------- altro ----------
  const TOGGLES = [['music', 'Musica'], ['sound', 'Effetti'], ['vib', 'Vibrazione'], ['reduceFlash', 'Riduci lampeggi']];
  // Una voce assente dal salvataggio vale OFF, tranne la musica: è nata dopo e nei salvataggi vecchi parte accesa
  function settingOn(k) { const v = S().settings[k]; return v === undefined ? k === 'music' : !!v; }
  function renderMore() {
    const s = S(), gain = Game.prestigeGain();
    $('moreBox').innerHTML =
      '<div class="box"><h3>🌱 Nuova Genesi</h3>Ricomincia dal brodo primordiale portando con te i <b>Semi Cosmici</b>: ognuno dà +3% di produzione permanente.<br>Semi attuali: <b>' + s.seeds + '</b> (×' + (1 + CFG.SEED_BONUS * s.seeds).toFixed(2).replace('.', ',') + ')<br>' +
      (gain > 0 ? 'Otterresti: <b class="ok2">+' + gain + ' semi</b><br><button class="btn acc" id="bPrest">Avvia Nuova Genesi</button>' : '<span class="sub">Disponibile dall\'Esplosione cambriana.</span>') + '</div>' +
      '<div class="box"><h3>⚙️ Impostazioni</h3>' + TOGGLES.map(([k, l]) => '<div class="toggle">' + l + ' <button class="btn" data-set="' + k + '">' + (settingOn(k) ? 'ON' : 'OFF') + '</button></div>').join('') + '</div>' +
      '<div class="box"><h3>📊 Statistiche</h3>' +
      [['Punti evoluzione (partita)', FMT.num(s.runTotal)], ['Punti evoluzione di sempre', FMT.num(s.allTotal)], ['Tempo di gioco', FMT.time(s.stats.play)], ['Tocchi', FMT.intIt(s.stats.taps)], ['Comete catturate', s.stats.comets], ['Generazione simulata più alta', FMT.intIt(Sim.stats().gen)], ['Nuove Genesi', s.prestiges], ['Moltiplicatore estinzioni', '×' + s.extMult.toFixed(2).replace('.', ',')], ['Guadagno offline', Math.round(Game.offlineEff() * 100) + '% (max 12 h)']]
        .map(stat).join('') + '</div>' +
      '<div class="box"><h3>💾 Salvataggio</h3>Il gioco salva da solo ogni 10 secondi.<br>' +
      (isAndroid ? '' : '<span class="sub">Il salvataggio resta solo in questo browser: ogni tanto esporta il codice e conservalo (per esempio in Note) per non perderlo.</span><br>') + '<button class="btn" id="bExp">Esporta codice</button><button class="btn" id="bImp">Importa codice</button><button class="btn danger" id="bReset">Cancella tutto</button></div>' +
      '<div class="box foot">GENESI v1.10 · gioco offline · nessun dato raccolto.<br>Le date seguono la scala dei tempi geologici ICS (arrotondate). Le ere future sono scenari ipotetici.<br><button class="btn" id="bIntro">🎬 Rivedi la presentazione</button><button class="btn" id="bCred">📜 Crediti</button></div>';
    $('bCred').onclick = showCredits;
    $('bIntro').onclick = playIntro;
    $('moreBox').querySelectorAll('[data-set]').forEach(b => b.onclick = () => {
      const k = b.dataset.set;
      S().settings[k] = !settingOn(k); syncSettingsUI();
      if (k === 'vib') vib(30);
      renderMore();
    });
    $('bExp').onclick = () => modal('<h2>Esporta</h2><p>Copia e conserva questo codice:</p><textarea readonly>' + Game.exportCode() + '</textarea>' + (isAndroid ? '' : '<button class="btn acc" id="expCopy">📋 Copia</button>') + okBtn('Chiudi'), c => {
      const ta = c.querySelector('textarea'), cp = c.querySelector('#expCopy');
      // setSelectionRange: select() non seleziona nulla in Safari su iPhone
      ta.onclick = () => ta.setSelectionRange(0, ta.value.length);
      if (cp) cp.onclick = () => copyCode(ta);
      bindClose(c);
    });
    $('bImp').onclick = () => modal('<h2>Importa</h2><p>Incolla un codice di salvataggio:</p><textarea id="impTa"></textarea><button class="btn acc" id="impGo">Importa</button><button class="btn" data-close>Annulla</button>', c => {
      bindClose(c);
      c.querySelector('#impGo').onclick = () => { try { exitView(); Game.importCode(c.querySelector('#impTa').value); Game.save(); closeModal(); applyEra(false); toast('Salvataggio importato'); } catch (e) { toast('Codice non valido'); } };
    });
    $('bReset').onclick = () => modal('<h2 class="ok0">Cancellare tutto?</h2><p>Perderai tutti i progressi, compresi i Semi Cosmici. L\'operazione non si può annullare.</p><button class="btn danger" id="rsGo">Sì, cancella</button><button class="btn" data-close>Annulla</button>', c => {
      bindClose(c);
      c.querySelector('#rsGo').onclick = () => { exitView(); Game.wipe(); closeModal(); applyEra(true); };
    });
    const bp = $('bPrest');
    if (bp) bp.onclick = () => { const tot = S().seeds + Game.prestigeGain(); modal('<h2>🌱 Nuova Genesi</h2><p>Ricomincerai dal brodo primordiale con <b>' + tot + ' Semi Cosmici</b> (produzione ×' + (1 + CFG.SEED_BONUS * tot).toFixed(2).replace('.', ',') + ').</p><p>Perderai punti evoluzione, generatori, adattamenti e tratti di questa partita.</p><button class="btn acc" id="pGo">Rinasci</button><button class="btn" data-close>Annulla</button>', c => {
      bindClose(c);
      c.querySelector('#pGo').onclick = () => { exitView(); const g = Game.prestige(); closeModal(); if (!g) return; Game.s.seenIntro = -1; applyEra(true); toast('🌱 +' + g + ' Semi Cosmici'); Game.save(); renderMore(); };
    }); };
  }

  // Clipboard API (solo https), altrimenti execCommand; il testo resta selezionato per copiarlo a mano
  function copyCode(ta) {
    ta.focus(); ta.setSelectionRange(0, ta.value.length);
    const legacy = () => { try { return document.execCommand('copy'); } catch (e) { return false; } };
    const done = ok => toast(ok ? '📋 Codice copiato' : 'Tieni premuto sul testo e scegli Copia', 2500);
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(() => done(true), () => done(legacy()));
    else done(legacy());
  }

  // ---------- studio degli elementi del palco ----------
  // sel: elemento studiato { ref, group, keys: tratti mostrati, open: tratto spiegato, gone: istante della scomparsa } o null
  let sel = null, study = false, lastInsp = 0;
  // Perché un elemento scompare (atomi, insediamenti e corpi celesti restano finché si resta nell'era)
  const GONE = {
    chain: 'Non c\'è più: la catena si è spezzata e i suoi pezzi sono tornati liberi.',
    organism: 'Non c\'è più: è stato mangiato, oppure è morto di fame o di vecchiaia.',
    food: 'Non c\'è più: è stato mangiato.',
    ship: 'Non c\'è più: il viaggio è finito, è arrivata a destinazione.',
  };
  // hit: risultato di Sim.pick nel punto toccato
  function inspect(hit) {
    if (hit) { openInspect(hit); feedback('small'); }
    else if (sel) closeInspect();
    else toast('Qui non c\'è niente da studiare: prova su un elemento in movimento');
  }
  function openInspect(hit) {
    const card = hit.codexKey.reduce((o, k) => o[k], CODEX.entities);
    sel = { ref: hit.ref, group: hit.codexKey[0], keys: '', open: null, gone: 0 };
    Sim.select(hit.ref);
    $('inspName').textContent = card.name;
    $('inspDesc').textContent = card.desc; $('inspDesc').classList.remove('open');
    $('inspGone').classList.add('hidden');
    $('insp').className = '';
    $('inspDesc').classList.toggle('more', $('inspDesc').scrollHeight > $('inspDesc').clientHeight + 1);
    $('tapHint').classList.add('hidden'); // il gesto è stato imparato
    updateInspect();
  }
  function closeInspect() { sel = null; Sim.select(null); $('insp').classList.add('hidden'); }
  // Valori dal vivo; se l'elemento scompare lo dice, poi la scheda svanisce (CSS) e si chiude
  function updateInspect() {
    const info = Sim.inspect(sel.ref);
    if (!info) {
      sel.gone = performance.now();
      Sim.select(null);
      $('inspGone').textContent = GONE[sel.group] || 'Non c\'è più.'; $('inspGone').classList.remove('hidden');
      $('insp').classList.add('gone');
      return;
    }
    const keys = info.props.map(p => p.key).join();
    if (keys !== sel.keys) {
      sel.keys = keys; sel.open = null;
      $('inspProps').innerHTML = info.props.map(p => '<div class="prop" data-k="' + p.key + '"><span>' + CODEX.traits[p.key].label + '</span><b></b><i><i></i></i></div>').join('');
      $('inspProps').querySelectorAll('.prop').forEach(el => el.onclick = () => explainTrait(el.dataset.k));
    }
    const rows = $('inspProps').querySelectorAll('.prop');
    info.props.forEach((p, i) => { rows[i].children[1].textContent = p.text; rows[i].children[2].firstChild.style.width = Math.round(p.rel * 100) + '%'; });
  }
  // Spiegazione del tratto sotto la sua coppia di righe (le righe sono su due colonne); un secondo tocco la chiude
  function explainTrait(k) {
    const box = $('inspProps'), old = box.querySelector('.trait'), rows = box.querySelectorAll('.prop');
    if (old) old.remove();
    rows.forEach(r => r.classList.toggle('on', r.dataset.k === k && sel.open !== k));
    if (sel.open === k) { sel.open = null; return; }
    sel.open = k;
    const i = [].findIndex.call(rows, r => r.dataset.k === k), t = document.createElement('div');
    t.className = 'trait'; t.textContent = CODEX.traits[k].desc;
    box.insertBefore(t, rows[Math.min(i | 1, rows.length - 1)].nextSibling);
  }

  // ---------- refresh HUD ----------
  function refresh(force) {
    const s = S(), now = performance.now();
    if (!force && now - lastUi < 120) return;
    lastUi = now;
    $('cAmt').textContent = FMT.num(s.c);
    $('pps').textContent = FMT.num(Game.pps());
    const fr = s.frenzy.until > Date.now();
    $('frenzy').classList.toggle('hidden', !fr);
    if (fr) $('frenzy').textContent = '🔥×' + s.frenzy.m + ' ' + Math.ceil((s.frenzy.until - Date.now()) / 1000) + 's';
    $('eraDate').textContent = FMT.date(Game.currentDate());
    $('advFill').style.width = (Game.progress() * 100) + '%';
    const nextName = s.era < ERAS.length - 1 ? ERAS[s.era + 1].name : 'Il prossimo Big Bang';
    // il traguardo più indietro è quello che blocca l'evoluzione
    const low = Game.eraGens().reduce((a, g) => s.owned[g] < s.owned[a] ? g : a);
    $('advText').textContent = s.won && s.era === ERAS.length - 1 ? 'Universo completato ✨' : s.owned[low] >= CFG.ADV_MIN ? 'Pronto → ' + nextName
      : !Game.genVisible(low) ? 'Tutti a ' + CFG.ADV_MIN + ' · scopri ancora ' + Game.eraGens().filter(g => !Game.genVisible(g)).length + ' processi'
      : 'Tutti a ' + CFG.ADV_MIN + ' · ' + ERAS[s.era].gens[Game.tierOf(low)][1] + ' ' + s.owned[low] + '/' + CFG.ADV_MIN;
    $('btnAdv').disabled = !Game.canAdvance() || (s.won && s.era === ERAS.length - 1);
    if (document.querySelector('#tabs .on').dataset.tab === 'gens' && !collapsed()) updateGens();
    renderUps();
    if (sheetLive) sheetLive();
    if (sel && now - lastInsp >= 250) {
      lastInsp = now;
      if (!sel.gone) updateInspect(); else if (now - sel.gone > 2700) closeInspect();
    }
    // statistiche della simulazione sul palco (presente o era osservata): la prima riga è sempre visibile, il resto con un tocco
    const se = stageEra(), st = Sim.stats(), E = ERAS[se];
    let txt = '';
    if (E.style === 'molecole') txt = (se === 0 ? 'Molecole organiche: ' : 'Filamenti di RNA: ') + Math.round(st.pop) + (se >= 1 ? '\nAuto-repliche: ' + FMT.intIt(st.gen) : '');
    else if (E.style === 'cellule' || E.style === 'creature') {
      const m = st.mean || {};
      txt = 'Popolazione ' + Math.round(st.pop) + '/' + st.max + ' · Gen. ' + FMT.intIt(st.gen) + ' · Specie ' + st.species + '\nVelocità ' + FMT.num(m.speed || 0, 2) + ' · Taglia ' + FMT.num(m.size || 0, 2) + ' · Sensi ' + Math.round(m.sense || 0) + trend(st.hist) + (m.pred ? '\nPredatori ' + Math.round(m.pred * 100) + '%' : '');
    } else if (E.style === 'civilta') txt = 'Insediamenti: ' + st.pop;
    else txt = 'Mondi colonizzati: ' + st.pop + '/' + st.max + ' · Navi in volo: ' + st.ships;
    const lines = (txt + (viewEra === null ? '\nBonus vita ×' + Game.simBonus.toFixed(2).replace('.', ',') : '')).split('\n');
    const html = lines[0] + '<span>\n' + lines.slice(1).join('\n') + '</span>';
    if (html !== refresh._stats) { refresh._stats = html; $('simStats').innerHTML = html; }
    $('homeBtn').classList.toggle('hidden', !Sim.away()); // la mappa è stata spostata o ingrandita: si può tornare al centro
  }

  // Come sono cambiati i tratti medi dal campione più vecchio della storia della simulazione: solo quelli mossi di
  // almeno il 5%, i più cambiati prima, al massimo due (la riga deve stare nel pannello di un telefono)
  const TREND = [['velocità', 1, 2], ['taglia', 2, 2], ['sensi', 3, 0], ['tono', 5, 2]];
  function trend(h) {
    if (!h || h.length < 2) return '';
    const a = h[0], b = h[h.length - 1], moved = TREND.filter(([, i]) => a[i] > 0 && Math.abs(b[i] / a[i] - 1) >= 0.05)
      .sort((x, y) => Math.abs(Math.log(b[y[1]] / a[y[1]])) - Math.abs(Math.log(b[x[1]] / a[x[1]]))).slice(0, 2);
    return '\nIn ' + FMT.intIt(b[0] - a[0]) + ' gen.: ' + (moved.length ? moved.map(([k, i, d]) => k + ' ' + a[i].toFixed(d).replace('.', ',') + '→' + b[i].toFixed(d).replace('.', ',')).join(' · ') : 'tratti stabili');
  }

  // ---------- gesti sul palco ----------
  // Tocco breve: l'azione dell'era. Con "Studia" attivo un tocco su un elemento lo studia e un tocco nel vuoto chiude la scheda
  // (a scheda chiusa resta il tocco normale, che cattura anche le comete). Pressione lunga: studia sempre.
  // Si studia ciò che stava sotto il dito all'inizio della pressione, anche se nel frattempo si è spostato.
  // Un dito che si sposta oltre SLOP trascina la mappa (niente tocco), due dita la ingrandiscono attorno al loro centro,
  // la rotella del mouse ingrandisce attorno al puntatore. Coordinate: x, y sul palco; wx, wy nel mondo della simulazione.
  const LONG_MS = 400, SLOP = 12, presses = {};
  let pinch = null;
  const local = ev => { const r = $('cv').getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
  function pressStart(ev) {
    ev.preventDefault();
    lastInput = performance.now();
    // un nuovo primo dito apre un gesto nuovo: le pressioni rimaste senza rilascio (eventi persi dalla WebView) si dimenticano
    if (ev.isPrimary) { for (const id in presses) { clearTimeout(presses[id].timer); delete presses[id]; } pinch = null; }
    const { x, y } = local(ev), ids = Object.keys(presses);
    if (ids.length === 1) { // secondo dito: pizzico; il primo non tocca più e non studia
      const a = presses[ids[0]]; a.moved = true; clearTimeout(a.timer); pressRing(null);
      presses[ev.pointerId] = { x, y, cx: ev.clientX, cy: ev.clientY, lx: x, ly: y, moved: true, pinch: true };
      pinch = { d: Math.hypot(x - a.lx, y - a.ly), mx: (x + a.lx) / 2, my: (y + a.ly) / 2 };
      return;
    }
    if (ids.length) return;
    const w = Sim.toWorld(x, y);
    Sim.focus(w.x, w.y);
    const p = presses[ev.pointerId] = { x, y, wx: w.x, wy: w.y, cx: ev.clientX, cy: ev.clientY, lx: x, ly: y, vx: 0, vy: 0, tm: ev.timeStamp, hit: Sim.pick(w.x, w.y), long: false, moved: false, t0: ev.timeStamp };
    p.timer = setTimeout(() => { p.long = true; pressRing(null); inspect(p.hit); }, LONG_MS);
    pressRing(p);
  }
  function pressMove(ev) {
    const p = presses[ev.pointerId];
    if (!p) return;
    lastInput = performance.now();
    const { x, y } = local(ev), ids = Object.keys(presses);
    if (pinch && ids.length === 2) {
      p.lx = x; p.ly = y;
      const a = presses[ids[0]], b = presses[ids[1]], d = Math.hypot(a.lx - b.lx, a.ly - b.ly), mx = (a.lx + b.lx) / 2, my = (a.ly + b.ly) / 2;
      Sim.panBy(mx - pinch.mx, my - pinch.my);
      if (pinch.d > 10 && d > 10) Sim.zoomAt(mx, my, d / pinch.d);
      pinch = { d, mx, my };
      return;
    }
    if (p.long) return;
    if (!p.moved && Math.hypot(ev.clientX - p.cx, ev.clientY - p.cy) > SLOP) { p.moved = true; clearTimeout(p.timer); pressRing(null); }
    if (p.moved) {
      // velocità del dito, smussata, per lo scorrimento che continua dopo il rilascio
      const dt = Math.max(1, ev.timeStamp - p.tm) / 1000, k = Math.min(1, dt * 12);
      p.vx += ((x - p.lx) / dt - p.vx) * k; p.vy += ((y - p.ly) / dt - p.vy) * k; p.tm = ev.timeStamp;
      Sim.panBy(x - p.lx, y - p.ly);
    }
    p.lx = x; p.ly = y;
  }
  function pressEnd(ev) {
    const p = presses[ev.pointerId]; if (!p) return;
    delete presses[ev.pointerId]; clearTimeout(p.timer); pressRing(null);
    if (pinch) { if (Object.keys(presses).length < 2) pinch = null; return; }
    if (ev.type !== 'pointerup' || p.long || p.pinch) return;
    if (p.moved) { if (ev.timeStamp - p.tm < 80) Sim.fling(p.vx, p.vy); return; }
    // con la pagina occupata il timer può scattare dopo il rilascio: conta la durata vera della pressione
    if (ev.timeStamp - p.t0 >= LONG_MS) inspect(p.hit); else quickTap(p);
  }
  function wheel(ev) {
    ev.preventDefault();
    lastInput = performance.now();
    const { x, y } = local(ev);
    Sim.zoomAt(x, y, Math.exp(-Math.max(-300, Math.min(300, ev.deltaY * (ev.deltaMode === 1 ? 33 : 1))) * 0.0015));
  }
  // Anello che cresce durante la pressione (null = nascondi)
  function pressRing(p) {
    const el = $('pressRing');
    el.classList.add('hidden');
    if (!p) return;
    el.style.left = p.cx + 'px'; el.style.top = p.cy + 'px';
    void el.offsetWidth; el.classList.remove('hidden');
  }
  function quickTap(p) {
    const x = p.wx, y = p.wy;
    Sfx.unlock();
    if (study && (p.hit || sel) && !Sim.cometAt(x, y)) inspect(p.hit);
    else if (Sim.tapAt(x, y) === 'tap') {
      const v = Game.tap(); Sim.floatText(x, y - 10, '+' + FMT.num(v), ERAS[stageEra()].colors[2]);
      feedback('small');
      if (++tapsDone === 8) $('tapHint').classList.add('hidden');
    }
    refresh();
  }
  function onComet(x, y) {
    const r = Game.comet(), b = $('cv').getBoundingClientRect(), q = Sim.toScreen(x, y);
    feedback('medium', b.left + q.x, b.top + q.y, 'comet');
    if (r.type === 'gift') { Sim.floatText(x, y, '+' + FMT.num(r.v), '#bff2ff'); toast('☄️ Cometa: materiale organico'); }
    else toast('☄️ Cometa: produzione ×' + r.m + ' per ' + r.sec + ' s');
  }

  // ---------- ciclo ----------
  // Dopo 5 s senza tocchi bastano 30 fotogrammi al secondo (batteria); la simulazione segue il tempo reale (dt)
  let lastT = performance.now(), lastInput = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (Sim.moving()) lastInput = now; // la mappa che scorre o torna al centro resta fluida
    if (now - lastInput > 5000 && now - lastT < 31) return;
    let dt = (now - lastT) / 1000; lastT = now;
    if (dt > 0.25) dt = 0.25;
    if (S().era !== appliedEra) applyEra(false);
    const fx = Game.mutFx();
    if (viewEra === null) Game.simBonus = Sim.bonus(fx.simK); // osservando il passato resta l'ultimo bonus del presente
    Game.tick(dt);
    Sim.step(dt, fx.comet > 1 ? 1.3 : 1);
    Sim.draw();
    refresh();
    if (now - lastSave > 10000) { lastSave = now; saveSim(); Game.save(); }
  }

  function offlineCheck() {
    const s = S();
    const away = (Date.now() - s.last) / 1000;
    const r = Game.applyOffline(away);
    s.last = Date.now();
    if (r) modal('<div class="big">⏳</div><h2 class="center">Bentornato!</h2><p class="center">Sei stato via ' + FMT.time(r.away) + (r.capped ? ' (contano al massimo 12 ore)' : '') + '. Nel frattempo l\'evoluzione è andata avanti:</p><p class="center bigNum"><b class="ok2">+' + FMT.num(r.v) + '</b></p><p class="center sub">Efficienza offline ' + Math.round(Game.offlineEff() * 100) + '%</p>' + okBtn('Raccogli'), c => bindClose(c));
  }

  // ---------- avvio ----------
  function boot() {
    Game.init();
    const loaded = Game.load();
    if (Game.loadNote) setTimeout(() => toast('💾 ' + Game.loadNote, 6000), 800);
    Sim.init($('cv'), onComet);
    $('buyInfo').onclick = () => openSheet('buyInfo', '<div class="shTitle"><span class="ic">🛒</span><div><h3>Acquista</h3><div class="sub">Quante unità compri con un tocco</div></div></div>' +
      '<p><b>×1</b> compra una unità.<br><b>×10</b> ne compra dieci insieme, solo se te le puoi permettere tutte.<br><b>Traguardo</b> compra quelle che mancano al prossimo traguardo del processo.<br><b>Max</b> compra tutte quelle che puoi pagare ora.</p>' +
      '<p>Ogni unità costa il ' + String(Math.round((CFG.CG - 1) * 1000) / 10).replace('.', ',') + '% in più della precedente, quindi ×10 e Max sommano prezzi crescenti.</p>' +
      '<div class="fact"><b>🏁 Traguardi</b><br>Ogni traguardo moltiplica la produzione di quel processo. Con ' + CFG.UNLOCK + ' unità scopri il processo successivo, con tutti a ' + CFG.ADV_MIN + ' puoi evolvere.</div>' +
      '<table class="milTab">' + CFG.MIL.map(([at, k]) => '<tr><td>' + at + ' unità</td><td>×' + k + '</td></tr>').join('') + '</table>');
    document.querySelectorAll('[data-buy]').forEach(b => { b.onclick = () => { const v = b.dataset.buy; S().settings.buy = isNaN(+v) ? v : +v; syncSettingsUI(); refresh(true); }; });
    // schede: toccare quella già attiva riduce o riapre il pannello
    document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => {
      if (b.classList.contains('on')) { togglePanel(); return; }
      document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x === b));
      document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.id === 'tab-' + b.dataset.tab));
      if (b.dataset.tab === 'more') renderMore();
      if (b.dataset.tab === 'time') renderTimeline();
      if (collapsed()) togglePanel(); else refresh(true);
    });
    $('panelBtn').onclick = togglePanel;
    [$('advance'), $('tabs')].forEach(el => onSwipe(el, dy => { if ((dy > 0) !== collapsed()) togglePanel(); }));
    const cv = $('cv');
    cv.addEventListener('pointerdown', pressStart);
    cv.addEventListener('pointermove', pressMove);
    cv.addEventListener('pointerup', pressEnd);
    cv.addEventListener('pointercancel', pressEnd);
    cv.addEventListener('wheel', wheel, { passive: false });
    $('homeBtn').onclick = () => { Sim.goHome(); lastInput = performance.now(); };
    $('studyBtn').onclick = () => {
      study = !study; $('studyBtn').classList.toggle('on', study);
      toast(study ? 'Studia: tocca un elemento per scoprire cos\'è' : 'Il tocco torna a generare punti evoluzione');
    };
    $('simStats').onclick = () => $('simStats').classList.toggle('open');
    $('inspX').onclick = closeInspect;
    onSwipe($('inspHead'), dy => { if (dy > 0) closeInspect(); });
    $('inspDesc').onclick = () => $('inspDesc').classList.toggle('open');
    $('sheetX').onclick = closeSheet;
    onSwipe($('sheetHead'), dy => { if (dy > 0) closeSheet(); });
    $('eraRead').onclick = () => { $('eraBanner').classList.add('hidden'); showCodex(S().era); };
    $('eraBannerX').onclick = () => $('eraBanner').classList.add('hidden');
    $('btnAdv').onclick = () => { Sfx.unlock(); doAdvance(); };
    document.addEventListener('pointerdown', () => { lastInput = performance.now(); Sfx.unlock(); }, { passive: true });
    document.addEventListener('touchend', Sfx.unlock, { passive: true }); // Safari su iPhone sblocca l'audio solo alla fine del tocco
    $('btnCodex').onclick = () => showCodex(S().era);
    $('viewBack').onclick = exitView;
    $('modal').addEventListener('click', e => { if (e.target.id === 'modal') dismissModal(); });
    Game.on('event', ev => { exitView(); showEvent(ev); });
    // traguardo: scritta sul palco invece di un avviso
    Game.on('discovery', discover);
    $('disc').addEventListener('pointerdown', () => clearTimeout(nextDiscovery._h));
    $('discX').onclick = nextDiscovery;
    $('discMore').onclick = () => { const g = discG; nextDiscovery(); showGen(g); };
    $('discBtn').onclick = showDiscoveries;
    Game.on('milestone', m => {
      const b = $('cv').getBoundingClientRect();
      const at = Sim.toWorld(Sim.W / 2, Sim.H * 0.4);
      Sim.floatText(at.x, at.y, '🏆 ' + ERAS[Game.eraOf(m.g)].gens[Game.tierOf(m.g)][1] + ' ' + m.at + ': produzione ×' + m.k, '#ffd36b');
      feedback('medium', b.left + b.width / 2, b.top + b.height * 0.4, 'good');
    });
    if (!loaded) {
      playIntro();
      modal('<div class="big">🌍</div><h2 class="center">GENESI</h2><p class="center">4,4 miliardi di anni di evoluzione nelle tue mani.</p><p>Tocca la simulazione per guadagnare <b>punti evoluzione</b> e investili in processi naturali che lavorano per te. Con ' + CFG.UNLOCK + ' unità di un processo scopri il successivo. Quando li hai tutti a ' + CFG.ADV_MIN + ' premi <b>EVOLVI</b> per attraversare le ere: dalle prime molecole alle stelle.</p><p>🔍 Tieni premuto su qualsiasi cosa per scoprire cos\'è. ☄️ Tocca le comete quando passano!</p>' + okBtn('Comincia'), c => bindClose(c));
    }
    applyEra(false);
    if (loaded) offlineCheck();
    requestAnimationFrame(t => { lastT = t; frame(t); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else resume(); });
  }
  // In pausa si ferma anche la presentazione: la WebView non promette di fermare i video da sola
  function pause() { saveSim(); Game.save(); Sfx.pause(); const v = $('introVid'); if (v) v.pause(); }
  function resume() { offlineCheck(); wake(); }
  function wake() { lastT = performance.now(); Sfx.resume(); const v = $('introVid'); if (v && v.currentTime > 0 && !v.ended) v.play().catch(() => {}); }
  window.onAppPause = pause;
  window.onAppResume = () => { if (!document.hidden) wake(); };
  window.onBackButton = () => {
    if (modalOpen) { dismissModal(); return true; }
    if (sheetKey) { closeSheet(); return true; }
    if (sel) { closeInspect(); return true; }
    if (viewEra !== null) { exitView(); return true; }
    Game.save(); return false;
  };
  Object.defineProperty(window, 'viewEra', { get: () => viewEra }); // per i test
  window.addEventListener('load', boot);
})();

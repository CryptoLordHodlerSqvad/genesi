// Compatibilità dei salvataggi tra versioni dell'app.
// Ogni file in tools/fixtures/ è un salvataggio reale prodotto da una versione rilasciata.
// Il codice attuale deve: caricarlo senza perdere nulla, poterlo giocare fino alla fine,
// non sovrascrivere mai un salvataggio illeggibile, recuperare dalle copie di sicurezza.
// Uso: node tools/save-compat.js   (esce con 1 se un controllo fallisce)
const fs = require('fs'), vm = require('vm'), path = require('path');
const W = process.argv[2] || path.join(__dirname, '..', 'web', 'js');
const FIX = path.join(__dirname, 'fixtures');
const SRC = ['data.js', 'game.js'].map(f => fs.readFileSync(path.join(W, f), 'utf8').replace(/^const (\w+)/gm, 'var $1')).join('\n');

let failed = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) failed++; };

function world(opts = {}) {
  const store = Object.assign({}, opts.store || {});
  let native = opts.native || '';
  let now = 1.8e12;
  const ctx = {
    console, Math, JSON, Date: { now: () => now },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
  };
  if (opts.android) ctx.Android = { saveBackup: s => { native = s; }, loadBackup: () => native };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  return { G: ctx.Game, CFG: vm.runInContext('CFG', ctx), store, getNative: () => native, tick: s => { now += s * 1000; } };
}

// Gioca da uno stato caricato fino alla vittoria: prova che il salvataggio è davvero giocabile
function finish(w, maxH) {
  const { G } = w, s = G.s;
  let t = 0;
  while (!s.won && t < maxH * 3600) {
    if (s.pendingEvent) G.resolveEvent(0);
    if (s.pendingMut) G.chooseMutation(s.pendingMut[0]);
    G.tick(20); t += 20; w.tick(20);
    for (let i = 0; i < 3; i++) G.tap();
    const e = s.era;
    for (let g = e * 5; g < e * 5 + 5; g++) for (let k = 0; k < 30; k++) if (!G.buy(g, 1)) break;
    for (let i = 0; i < 3; i++) G.buyUp(e, i);
    if (G.canAdvance()) G.advance();
  }
  return s.won;
}

const fixtures = fs.existsSync(FIX) ? fs.readdirSync(FIX).filter(f => f.endsWith('.json')) : [];
check(fixtures.length > 0, 'esiste almeno un salvataggio di una versione rilasciata in tools/fixtures');

for (const f of fixtures) {
  const raw = fs.readFileSync(path.join(FIX, f), 'utf8');
  const old = JSON.parse(raw);
  const w = world({ store: { genesi_save_v1: raw } });
  const ok = w.G.load();
  check(ok && !w.G.loadNote, f + ': si carica dalla copia principale senza avvisi');
  const s = w.G.s;
  check(s.v === w.CFG.SAVE_VERSION, f + ': migrato al formato attuale (v' + s.v + ')');
  check(s.era === old.era && s.c === old.c && s.seeds === old.seeds && s.prestiges === old.prestiges, f + ': era, complessità, semi e prestigi identici');
  check(JSON.stringify(s.owned.slice(0, old.owned.length)) === JSON.stringify(old.owned), f + ': generatori posseduti identici');
  check(JSON.stringify(s.muts) === JSON.stringify(old.muts) && JSON.stringify(s.events) === JSON.stringify(old.events) && JSON.stringify(s.ups) === JSON.stringify(old.ups), f + ': mutazioni, eventi e adattamenti identici');
  check(JSON.stringify(s.settings) === JSON.stringify(old.settings) && JSON.stringify(s.sim) === JSON.stringify(old.sim), f + ': impostazioni e simulazione identiche');
  check(Number.isFinite(w.G.pps()) && w.G.pps() > 0, f + ': produzione valida dopo il caricamento');
  // risalvare e ricaricare non cambia nulla (idempotenza)
  w.G.save();
  const again = world({ store: { genesi_save_v1: w.store.genesi_save_v1 } });
  again.G.load();
  check(again.G.s.c === s.c && again.G.s.era === s.era, f + ': salva e ricarica senza differenze');
  // mondi procedurali: chi non aveva un seme ne riceve uno valido, che poi resta lo stesso a ogni caricamento
  check(Number.isInteger(s.worldSeed) && s.worldSeed >= 1 && s.worldSeed <= 2147483646 && (old.worldSeed === undefined || old.worldSeed === s.worldSeed), f + ': seme del mondo valido');
  check(again.G.s.worldSeed === s.worldSeed, f + ': seme del mondo stabile tra salvataggio e caricamento');
  check(finish(w, 300), f + ': la partita caricata si può finire');
}

// Copia principale corrotta -> si recupera dalla precedente e la corrotta viene conservata
{
  const base = world(); base.G.init(); base.G.s.c = 12345; base.G.save(); base.G.s.c = 23456; base.G.save();
  const w = world({ store: { genesi_save_v1: '{rotto', genesi_save_v1_prev: base.store.genesi_save_v1_prev } });
  check(w.G.load() && w.G.s.c === 12345, 'copia principale corrotta: recupero dalla copia precedente');
  check(Object.keys(w.store).some(k => k.startsWith('genesi_save_v1_illeggibile_') && w.store[k] === '{rotto'), 'copia corrotta conservata a parte, non cancellata');
  check(/recuperato/.test(w.G.loadNote || ''), 'avviso di recupero per il giocatore');
}

// WebView azzerata (localStorage vuoto) -> si recupera dalla copia nativa Android
{
  const a = world({ android: true }); a.G.init(); a.G.s.c = 777; a.G.s.era = 2; a.G.s.maxEra = 2; a.G.save();
  check(a.getNative().length > 0, 'la copia nativa viene scritta a ogni salvataggio');
  const b = world({ android: true, native: a.getNative() });
  check(b.G.load() && b.G.s.c === 777 && b.G.s.era === 2, 'dati della WebView persi: recupero dalla copia nativa');
}

// Salvataggio di una versione futura -> non si carica, ma viene conservato
{
  const fut = JSON.stringify({ v: 999, era: 0, c: 1 });
  const w = world({ store: { genesi_save_v1: fut } });
  check(!w.G.load(), 'formato più recente: non caricato');
  check(Object.values(w.store).includes(fut), 'formato più recente: conservato');
}

// Contenuti rinominati in un aggiornamento -> riparati, non rifiutati
{
  const w = world(); w.G.init(); w.G.s.muts = [{ id: 'mutazione_rimossa', era: 0 }, { id: 'simbiosi', era: 0 }]; w.G.s.pendingEvent = 'evento_rimosso'; w.G.s.owned.push(5, 5); w.G.save();
  const r = world({ store: { genesi_save_v1: w.store.genesi_save_v1 } });
  check(r.G.load(), 'contenuti rimossi: il salvataggio si carica');
  check(r.G.s.muts.length === 1 && r.G.s.muts[0].id === 'simbiosi' && r.G.s.pendingEvent === null, 'contenuti rimossi: scartati solo gli elementi sconosciuti');
}

// "Cancella tutto" azzera anche la copia nativa
{
  const w = world({ android: true }); w.G.init(); w.G.s.c = 999; w.G.save(); w.G.wipe();
  const r = world({ android: true, native: w.getNative() });
  r.G.load();
  check(r.G.s.c === 0, 'Cancella tutto: nessuna copia riporta la vecchia partita');
}

console.log(failed ? failed + ' controlli FALLITI' : 'compatibilità salvataggi: tutti i controlli superati');
process.exit(failed ? 1 : 0);

// Fuzzer della logica di gioco: sequenze casuali di azioni tramite l'API pubblica di Game,
// con invarianti verificate a ogni passo e una prova di "vivacità" (la partita si può sempre finire).
// Uso: node tools/fuzz.js [numero partite] [seme iniziale]
const fs = require('fs'), vm = require('vm'), path = require('path');
const RUNS = +(process.argv[2] || 200), SEED0 = +(process.argv[3] || 1);
const W = process.argv[4] || path.join(__dirname, '..', 'web', 'js');
const SRC = ['data.js', 'game.js'].map(f => fs.readFileSync(path.join(W, f), 'utf8').replace(/^const (\w+)/gm, 'var $1')).join('\n');

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function makeWorld(seed) {
  const R = rng(seed);
  const M = Object.create(Math); M.random = R;
  let now = 1e12;
  const D = { now: () => now };
  const store = {};
  const ctx = { console, Math: M, Date: D, JSON, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    btoa: s => Buffer.from(s, 'binary').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('binary'), unescape, escape, encodeURIComponent, decodeURIComponent };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  return { G: ctx.Game, ERAS: ctx.ERAS, EVENTS: ctx.EVENTS, R, advanceTime: s => { now += s * 1000; } };
}

function check(w, where) {
  const { G } = w, s = G.s;
  const fail = m => { throw new Error(where + ': ' + m); };
  if (!Number.isFinite(s.c) || s.c < -1e-9 * Math.max(1, s.runTotal)) fail('complessità non valida ' + s.c);
  const pps = G.pps();
  if (!Number.isFinite(pps) || pps < 0) fail('pps non valida ' + pps);
  const tv = G.tapValue();
  if (!Number.isFinite(tv) || tv <= 0) fail('valore tocco non valido ' + tv);
  if (!(s.era >= 0 && s.era < w.ERAS.length)) fail('era fuori range ' + s.era);
  if (s.maxEra < s.era) fail('maxEra < era');
  if (s.owned.some(n => !Number.isInteger(n) || n < 0)) fail('owned non valido');
  const p = G.progress(); if (!(p >= 0 && p <= 1)) fail('progress ' + p);
  for (let g = 0; g < (s.era + 1) * 5; g++) { const c = G.buyCost(g, 1); if (!Number.isFinite(c) || c <= 0) fail('costo gen ' + g + ' = ' + c); }
  const d = G.currentDate(); if (!Number.isFinite(d)) fail('data ' + d);
  if (s.pendingEvent && !w.EVENTS.find(e => e.id === s.pendingEvent)) fail('pendingEvent sconosciuto');
  if (s.pendingEvent && s.pendingMut) fail('evento e mutazione pendenti insieme');
}

// Round trip di salvataggio: i valori osservabili devono restare uguali
function roundTrip(w, where) {
  const { G } = w;
  const before = [G.s.c, G.s.era, G.pps(), G.progress(), G.s.seeds, JSON.stringify(G.s.owned)];
  G.save();
  const code = G.exportCode();
  G.init(); if (!G.load()) throw new Error(where + ': load fallito');
  const a1 = [G.s.c, G.s.era, G.pps(), G.progress(), G.s.seeds, JSON.stringify(G.s.owned)];
  G.init(); G.importCode(code);
  const a2 = [G.s.c, G.s.era, G.pps(), G.progress(), G.s.seeds, JSON.stringify(G.s.owned)];
  for (const [n, a] of [['load', a1], ['import', a2]]) if (JSON.stringify(a) !== JSON.stringify(before)) throw new Error(where + ': round trip ' + n + ' diverso ' + JSON.stringify(before) + ' vs ' + JSON.stringify(a));
}

function randomAction(w) {
  const { G, R } = w, s = G.s, r = R();
  const g = Math.floor(R() * (s.era + 1) * 5);
  if (r < 0.25) { G.tick(R() * 5); w.advanceTime(1); }
  else if (r < 0.40) G.tap();
  else if (r < 0.60) { s.settings.buy = [1, 10, 'next', 'max'][Math.floor(R() * 4)]; G.buy(g); }
  else if (r < 0.68) G.buyUp(Math.floor(R() * (s.era + 1)), Math.floor(R() * 3));
  else if (r < 0.76) G.advance();
  else if (r < 0.82) { if (s.pendingEvent) G.resolveEvent(Math.floor(R() * 3)); }
  else if (r < 0.88) { if (s.pendingMut) G.chooseMutation(s.pendingMut[Math.floor(R() * s.pendingMut.length)]); }
  else if (r < 0.91) G.comet();
  else if (r < 0.94) G.applyOffline(R() * 20 * 3600);
  else if (r < 0.96) { if (R() < 0.3) G.prestige(); }
  else if (r < 0.98) roundTrip(w, 'roundtrip');
  else { G.tick(600); w.advanceTime(600); }
}

// Giocatore "che finisce": risolve ciò che è pendente, accumula, compra, evolve. Deve vincere.
function finish(w, maxSimHours) {
  const { G } = w, s = G.s;
  let t = 0;
  while (!s.won) {
    if (t > maxSimHours * 3600) throw new Error('soft-lock: non finisce in ' + maxSimHours + ' h simulate (era ' + s.era + ', c ' + s.c.toExponential(2) + ', pps ' + G.pps().toExponential(2) + ')');
    if (s.pendingEvent) G.resolveEvent(Math.floor(w.R() * 3));
    if (s.pendingMut) G.chooseMutation(s.pendingMut[0]);
    G.tick(60); t += 60; w.advanceTime(60);   // passi da un minuto: con i costi alti il finale dura molte ore simulate
    for (let i = 0; i < 3; i++) G.tap();
    const last = s.era * 5 + 4;
    for (let k = 0; k < 50; k++) {
      let best = -1, bc = Infinity;
      for (let g = s.era * 5; g <= last; g++) { const c = G.buyCost(g, 1); if (c <= s.c && c < bc && G.genVisible(g)) { bc = c; best = g; } }
      for (let i = 0; i < 3; i++) G.buyUp(s.era, i);
      if (best < 0) break; G.buy(best, 1);
    }
    if (G.canAdvance()) G.advance();
    check(w, 'finish');
  }
  return t;
}

// Regole di sblocco ed evoluzione, come le vede il giocatore: con punti infiniti
// il traguardo successivo resta chiuso fino a UNLOCK unità del precedente, e EVOLVI fino a ADV_MIN di ognuno.
{
  const { G } = makeWorld(1); G.init(); const s = G.s, U = 50, A = 100;
  s.c = 1e30;
  const fail = m => { console.log('REGOLE: ' + m); process.exit(1); };
  if (G.buy(1, 1)) fail('secondo traguardo comprato senza ' + U + ' del primo');
  G.buy(0, U - 1); if (G.buy(1, 1)) fail('secondo traguardo comprato con ' + (U - 1) + ' del primo');
  G.buy(0, 1); if (!G.buy(1, 1)) fail('secondo traguardo chiuso con ' + U + ' del primo');
  for (let g = 1; g < 5; g++) G.buy(g, U - s.owned[g]);
  if (s.owned.slice(0, 5).some(n => n !== U)) fail('non tutti a ' + U + ': ' + s.owned.slice(0, 5));
  for (let g = 0; g < 4; g++) G.buy(g, A - U);
  G.buy(4, A - U - 1);
  if (G.canAdvance() || G.advance().ok || s.era !== 0) fail('evoluzione con un traguardo a ' + (A - 1));
  G.buy(4, 1);
  let r = G.advance(); if (r.event) { G.resolveEvent(0); r = G.advance(); }
  if (!r.ok || s.era !== 1) fail('evoluzione negata con tutti a ' + A);
  console.log('regole di sblocco ed evoluzione: ok');
}

let failures = 0, totalH = 0;
for (let i = 0; i < RUNS; i++) {
  const seed = SEED0 + i, w = makeWorld(seed);
  try {
    w.G.init();
    const steps = 200 + Math.floor(w.R() * 3000);
    for (let k = 0; k < steps; k++) { randomAction(w); check(w, 'passo ' + k); }
    roundTrip(w, 'fine fuzz');
    totalH += finish(w, 400) / 3600;
    check(w, 'vinto');
    const gain = w.G.prestigeGain(), seeds = w.G.s.seeds;
    if (gain <= 0) throw new Error('prestigio non disponibile dopo la vittoria');
    w.G.prestige();
    if (w.G.s.era !== 0 || w.G.s.seeds !== seeds + gain || w.G.s.c !== 0) throw new Error('prestigio: stato inatteso');
    check(w, 'dopo prestigio');
  } catch (e) { failures++; console.log('SEME ' + seed + ' FALLITO: ' + e.message); if (failures > 5) break; }
}
console.log(RUNS + ' partite, ' + failures + ' fallite; tempo medio del finale ' + (totalH / Math.max(1, RUNS - failures)).toFixed(1) + ' h simulate');
process.exit(failures ? 1 : 0);

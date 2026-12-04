// Scene leggibili: gli atomi legati in catena si muovono con calma (non schizzano attraverso lo schermo) e gli
// organismi non coprono il palco, qualunque sia la taglia (batteri o dinosauri) e il numero di posti acquistati.
// Uso: node tools/calm.js [jsdir]   (esce con 1 se una verifica fallisce)
const fs = require('fs'), vm = require('vm'), path = require('path');
const JS = process.argv[2] || path.join(__dirname, '..', 'web', 'js');
const SRC = ['data.js', 'noise.js', 'sim.js'].map(f => fs.readFileSync(path.join(JS, f), 'utf8')).join('\n') + '\nthis.Sim = Sim;';
const W = 412, H = 380;
function newSim(seed) {
  const ctx = { window: { devicePixelRatio: 1, addEventListener() {} } };
  vm.createContext(ctx);
  vm.runInContext('Math.random = (s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(' + seed + ');', ctx);
  vm.runInContext(SRC, ctx);
  ctx.Sim.init({ getBoundingClientRect: () => ({ width: W, height: H }), getContext: () => ({ setTransform() {} }) }, () => {});
  return ctx.Sim;
}
const q = (a, f) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * f))] || 0;
let failed = 0;
const check = (ok, msg) => { if (!ok) failed++; console.log((ok ? 'ok   ' : 'FAIL ') + msg); };

// Atomi delle catene: velocità in px/s, campionata due volte al secondo per 40 s con un tocco (fulmine) al secondo.
// Gli atomi liberi vagano a ~12 px/s; con la molla senza smorzamento le catene arrivavano a p95 ~400 px/s.
for (const era of [0, 1]) {
  const Sim = newSim(3 + era), sp = [];
  let seed = 11 + era; const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647; // tocchi ripetibili
  Sim.configure({ cap: 120, food: 1, mut: 1, size: 1 }); Sim.setEra(era, {});
  for (let s = 0; s < 60 * 40; s++) {
    if (s % 60 === 0) Sim.tapAt(W * rand(), H * (0.3 + 0.6 * rand()));
    Sim.step(1 / 60, 0);
    if (s % 30) continue;
    const chains = new Set();
    for (let y = 4; y < H; y += 12) for (let x = 4; x < W; x += 12) { const h = Sim.pick(x, y); if (h && h.kind === 'chain') chains.add(h.ref); }
    for (const c of chains) for (const a of c.nodes) sp.push(Math.hypot(a.vx, a.vy) * 60);
  }
  check(sp.length > 200 && q(sp, 0.95) < 80, 'era ' + era + ': atomi in catena p95 ' + q(sp, 0.95).toFixed(0) + ' px/s (tetto 80), mediana ' + q(sp, 0.5).toFixed(0) + ', ' + sp.length + ' campioni');
}

// Organismi: quota di schermo coperta dai corpi (con l'ombra) dopo il primo minuto, con i posti iniziali e al massimo
for (let era = 2; era <= 11; era++) for (const cap of [90, 280]) {
  const Sim = newSim(era * 10 + cap), cov = [], pop = [];
  Sim.configure({ cap, food: 1, mut: 1, size: 1 }); Sim.setEra(era, {});
  for (let s = 1; s <= 120; s++) {
    for (let i = 0; i < 30; i++) Sim.step(1 / 30, 0);
    if (s > 60) { const st = Sim.stats(); cov.push(st.cover); pop.push(st.pop); }
  }
  const top = q(cov, 0.95);
  check(top <= 0.22 && q(pop, 0.5) >= 12, 'era ' + String(era).padEnd(2) + ' posti ' + String(cap).padEnd(3) + ': schermo coperto p95 ' + (top * 100).toFixed(0) + '% (tetto 22%), popolazione mediana ' + q(pop, 0.5));
}
// Scene che crescono (insediamenti, mondi colonizzati): si riempiono un po' alla volta, non nel primo minuto,
// e arrivano davvero al massimo indicato dal contatore. Prima della 1.3.1 lo spazio era pieno in 30 s e
// "Mondi colonizzati 6/7" non arrivava mai a 7/7 (il Sole contava come mondo).
for (let era = 12; era <= 14; era++) {
  const Sim = newSim(era), pts = [];
  Sim.configure({ cap: 90, food: 1, mut: 1, size: 1 }); Sim.setEra(era, {});
  for (let s = 1; s <= 600; s++) { for (let i = 0; i < 30; i++) Sim.step(1 / 30, 0); const st = Sim.stats(); pts.push(st.pop / st.max); }
  const full = pts.findIndex(f => f >= 1) + 1;
  check(pts[59] < 0.6 && full > 0, 'era ' + era + ': piena al ' + (pts[59] * 100).toFixed(0) + '% dopo 1 minuto (tetto 60%), completa dopo ' + (full ? full + ' s' : 'mai') + ' (entro 600 s)');
}
console.log(failed ? failed + ' verifiche fallite' : 'calma: tutte le verifiche superate');
process.exit(failed ? 1 : 0);

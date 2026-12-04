// Stabilità della simulazione con fotogrammi lenti: un telefono che rallenta (o WebKit) passa a Sim.step passi
// fino a 0,25 s. Le catene (dopo 2 s, quando la molla le ha compattate) di molecole devono restare compatte e gli organismi dentro il palco.
// Uso: node tools/stability.js [jsdir]   (esce con 1 se una verifica fallisce)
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
let failed = 0;
const check = (ok, msg) => { if (!ok) failed++; console.log((ok ? 'ok   ' : 'FAIL ') + msg); };
// lunghezze dei legami delle catene assestate, campionate una volta al secondo simulato
function bonds(era, dt) {
  const Sim = newSim(7 + era), out = [];
  Sim.configure({ cap: 120, food: 1, mut: 1, size: 1 }); Sim.setEra(era, {});
  for (let s = 0; s < 40 / dt; s++) {
    if (s % Math.round(1 / dt) === 0) Sim.tapAt(W * Math.random(), H * (0.3 + 0.6 * Math.random()));
    Sim.step(dt, 0);
    if (s % Math.round(1 / dt)) continue;
    const chains = new Set();
    for (let y = 4; y < H; y += 12) for (let x = 4; x < W; x += 12) { const h = Sim.pick(x, y); if (h && h.kind === 'chain' && h.ref.age > 2) chains.add(h.ref); }
    for (const c of chains) for (let j = 1; j < c.nodes.length; j++) out.push(Math.hypot(c.nodes[j].x - c.nodes[j - 1].x, c.nodes[j].y - c.nodes[j - 1].y));
  }
  out.sort((a, b) => a - b);
  return { p95: out[Math.floor(out.length * 0.95)] || 0, max: out[out.length - 1] || 0 };
}
// Senza passi suddivisi le catene "esplodevano" fino a 560 px (tutto il palco): qui devono restare come a 60 fps
for (const era of [0, 1]) {
  const base = bonds(era, 1 / 60);
  for (const dt of [0.1, 0.25]) {
    const r = bonds(era, dt);
    check(r.p95 <= base.p95 * 1.5 + 2 && r.max < 200, 'era ' + era + ' passi da ' + dt + ' s: legami p95 ' + r.p95.toFixed(0) + ' px (a 60 fps ' + base.p95.toFixed(0) + '), massimo ' + r.max.toFixed(0) + ' px (tetto 200)');
  }
}
console.log(failed ? failed + ' verifiche FALLITE' : 'stabilità: tutte le verifiche superate');
process.exit(failed ? 1 : 0);

// Controlla l'equilibrio predatori-prede della simulazione (ere 6-11) senza browser: sim.js gira in una vm
// con Math.random a seme e una tela finta. Ogni secondo simulato registra la quota di predatori e verifica che
// resti credibile: mai oltre il 35%, mediana tra 10% e 25% dopo il primo minuto, mai a lungo senza predatori,
// erbivori mai estinti.
// Uso: node tools/ecosystem.js [secondi=300] [seme=1]   (esce con 1 se una verifica fallisce)
const fs = require('fs'), vm = require('vm'), path = require('path');
const JS = path.join(__dirname, '..', 'web', 'js');
const SECS = +process.argv[2] || 300, SEED = +process.argv[3] || 1, SETTLE = 60;
// partita iniziale, mutazioni del giocatore (mutageno, gigantismo, fecondità), simulazione al massimo
const CONFIGS = [{ cap: 90, food: 1, mut: 1, size: 1 }, { cap: 180, food: 1.5, mut: 2, size: 1.3 }, { cap: 280, food: 1, mut: 1, size: 1 }];
const LIMITS = { max: 0.35, medLo: 0.1, medHi: 0.25, zeroRun: 30, herbMin: 5 };
const SRC = ['data.js', 'noise.js', 'sim.js'].map(f => fs.readFileSync(path.join(JS, f), 'utf8')).join('\n') + '\nthis.Sim = Sim;';

function newSim(seed) {
  const ctx = { window: { devicePixelRatio: 1, addEventListener() {} } };
  vm.createContext(ctx);
  vm.runInContext('Math.random = (s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(' + seed + ');', ctx);
  vm.runInContext(SRC, ctx);
  ctx.Sim.init({ getBoundingClientRect: () => ({ width: 412, height: 380 }), getContext: () => ({ setTransform() {} }) }, () => {});
  return ctx.Sim;
}
const q = (a, f) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * f))];
const pct = v => (v * 100).toFixed(0).padStart(3) + '%';

let failed = 0;
console.log('era  config                              pred% dopo ' + SETTLE + ' s min/med/max   max totale   erbivori min   senza predatori   (' + SECS + ' s, seme ' + SEED + ')');
for (let era = 6; era <= 11; era++) {
  CONFIGS.forEach((cfg, ci) => {
    const Sim = newSim(SEED * 1000 + era * 10 + ci);
    Sim.configure(cfg); Sim.setEra(era, {});
    const settled = [];
    let top = 0, topAt = 0, herbMin = Infinity, zero = 0, zeroMax = 0;
    for (let s = 1; s <= SECS; s++) {
      for (let i = 0; i < 30; i++) Sim.step(1 / 30, 1);
      const st = Sim.stats(), f = st.mean ? st.mean.pred : 0;
      if (f > top) { top = f; topAt = s; }
      herbMin = Math.min(herbMin, Math.round(st.pop * (1 - f)));
      zero = f === 0 ? zero + 1 : 0; zeroMax = Math.max(zeroMax, zero);
      if (s > SETTLE) settled.push(f);
    }
    const med = q(settled, 0.5), errs = [];
    if (top > LIMITS.max) errs.push('predatori al ' + pct(top) + ' a ' + topAt + ' s');
    if (med < LIMITS.medLo || med > LIMITS.medHi) errs.push('mediana fuori da ' + pct(LIMITS.medLo) + '-' + pct(LIMITS.medHi));
    if (zeroMax > LIMITS.zeroRun) errs.push('senza predatori per ' + zeroMax + ' s di fila');
    if (herbMin < LIMITS.herbMin) errs.push('erbivori quasi estinti (' + herbMin + ')');
    failed += errs.length;
    console.log(String(era).padEnd(5) + JSON.stringify(cfg).replace(/"/g, '').padEnd(36) + pct(q(settled, 0)) + ' /' + pct(med) + ' /' + pct(q(settled, 1)) +
      '         ' + pct(top) + '         ' + String(herbMin).padStart(4) + '             ' + String(zeroMax).padStart(3) + ' s' + (errs.length ? '   FAIL: ' + errs.join('; ') : ''));
  });
}
console.log(failed ? failed + ' verifiche fallite' : 'ecosistema: ok');
process.exit(failed ? 1 : 0);

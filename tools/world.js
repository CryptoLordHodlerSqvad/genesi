// Mondi procedurali senza browser: sim.js gira in una vm. Controlla che
// - il mondo dipenda solo dal seme e dall'era (stessi colori nello stesso punto, semi diversi danno mondi diversi) e sia vario;
// - esplorare lontano non faccia crescere costo, popolazione attiva, regioni in memoria né il bonus economico;
// - ciò che resta fuori dall'habitat si addormenti e si risvegli intatto (anche l'organismo che si sta studiando);
// - un tocco lontano sposti la simulazione dove si tocca; i tocchi restino nel mondo a ogni zoom.
// Uso: node tools/world.js [jsdir]   (esce con 1 se una verifica fallisce)
const fs = require('fs'), vm = require('vm'), path = require('path');
const JS = process.argv[2] || path.join(__dirname, '..', 'web', 'js');
// accesso di prova al colore del fondale (TERRAIN è interno a Sim)
const SRC = ['format.js', 'data.js', 'noise.js', 'sim.js'].map(f => fs.readFileSync(path.join(JS, f), 'utf8')).join('\n')
  .replace('  return {\n    init,', '  return {\n    _terrain: (x, y) => { const o = [0, 0, 0]; TERRAIN[env.key].rgb(x, y, o); return o.map(Math.round).join(); },\n    init,') + '\nthis.Sim = Sim;';
const W = 412, H = 380;
function newSim(seed) {
  const ctx = { window: { devicePixelRatio: 1, addEventListener() {} }, performance: { now: () => 0 } };
  vm.createContext(ctx);
  vm.runInContext('Math.random = (s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(' + seed + ');', ctx);
  vm.runInContext(SRC, ctx);
  ctx.Sim.init({ getBoundingClientRect: () => ({ width: W, height: H }), getContext: () => ({ setTransform() {} }) }, () => {});
  return ctx.Sim;
}
let failed = 0;
const check = (ok, msg) => { if (!ok) failed++; console.log((ok ? 'ok   ' : 'FAIL ') + msg); };
const pts = Array.from({ length: 300 }, (_, i) => [Math.sin(i * 12.9898) * 90000, Math.cos(i * 78.233) * 90000]);

// 1. determinismo e varietà, in ogni ambiente (il campo del microscopio è volutamente uniforme: almeno 6 tinte)
for (const era of [0, 2, 6, 9, 11, 12, 13, 14]) {
  const a = newSim(1), b = newSim(2), c = newSim(3);
  a.setEra(era, {}, 4242); b.setEra(era, {}, 4242); c.setEra(era, {}, 777);
  const A = pts.map(p => a._terrain(p[0], p[1])), B = pts.map(p => b._terrain(p[0], p[1])), C = pts.map(p => c._terrain(p[0], p[1]));
  const same = A.filter((v, i) => v === B[i]).length, diff = A.filter((v, i) => v !== C[i]).length;
  const kinds = new Set(A.map(v => v.split(',').map(n => Math.round(n / 12)).join())).size;
  check(same === pts.length && diff > pts.length * 0.8 && kinds >= 6, 'era ' + era + ': stesso seme stesso mondo (' + same + '/' + pts.length + '), seme diverso mondo diverso (' + diff + '), ' + kinds + ' colori distinti');
}

// 2. esplorazione lunga: costo, popolazione, memoria ed economia restano limitati
for (const era of [3, 9]) {
  const S = newSim(10 + era), times = [];
  S.configure({ cap: 280, food: 1, mut: 1, size: 1 }); S.setEra(era, {}, 99);
  for (let i = 0; i < 900; i++) S.step(1 / 30, 0);
  const pop0 = S.stats().pop;
  let maxPop = 0, maxReg = 0, maxBonus = 0, minBonus = 9;
  S.zoomAt(W / 2, H / 2, 0.5);
  for (let i = 0; i < 3000; i++) { // circa 230 000 unità di cammino, in diagonale e a zig-zag
    S.panBy(-80, i % 400 < 200 ? -30 : 30);
    const t0 = process.hrtime.bigint(); S.step(1 / 30, 0); times.push(Number(process.hrtime.bigint() - t0) / 1e6);
    const st = S.stats(), bo = S.bonus(1);
    maxPop = Math.max(maxPop, st.pop); maxReg = Math.max(maxReg, st.regions); maxBonus = Math.max(maxBonus, bo); minBonus = Math.min(minBonus, bo);
  }
  const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1], early = med(times.slice(0, 500)), late = med(times.slice(-500));
  check(maxPop <= 280 * 1.5, 'era ' + era + ': popolazione attiva limitata in esplorazione (massimo ' + maxPop + ', all\'inizio ' + pop0 + ', posti 280)');
  check(maxReg <= 400, 'era ' + era + ': regioni in memoria limitate (' + maxReg + ', tetto 400)');
  check(minBonus >= 1 && maxBonus <= 1.7, 'era ' + era + ': bonus vita tra ' + minBonus.toFixed(2) + ' e ' + maxBonus.toFixed(2) + ' (limiti 1 e 1,7)');
  check(late < early * 2.5 + 0.3, 'era ' + era + ': passo della simulazione non cresce con la distanza (mediana ' + early.toFixed(2) + ' → ' + late.toFixed(2) + ' ms)');
  check(S.stats().pop > 10, 'era ' + era + ': vita anche lontano da casa (' + S.stats().pop + ' organismi attivi)');
}

// 3. sonno e risveglio: l'organismo studiato resta studiabile fuori dall'habitat e torna vivo
{
  const S = newSim(5);
  S.configure({ cap: 150, food: 1, mut: 1, size: 1 }); S.setEra(9, {}, 5);
  for (let i = 0; i < 300; i++) S.step(1 / 30, 0);
  let h = null; for (let y = 20; y < H && !h; y += 10) for (let x = 20; x < W && !h; x += 10) { const p = S.pick(x, y); if (p && p.kind === 'organism') h = p; }
  S.select(h.ref);
  const at = S.inspect(h.ref);
  S.panBy(-3000, 0); S.step(1 / 30, 0);
  const far = S.inspect(h.ref);
  check(!!far && far.x === at.x && S.selected() === h.ref, 'organismo studiato: addormentato fuori dall\'habitat, ancora studiabile nello stesso punto');
  S.panBy(3000, 0); for (let i = 0; i < 10; i++) S.step(1 / 30, 0);
  check(!!S.inspect(h.ref) && S.pick(S.inspect(h.ref).x, S.inspect(h.ref).y, 4) !== null, 'organismo studiato: tornando indietro è di nuovo nella simulazione e toccabile');
}

// 4. tocchi nel mondo: lontano la simulazione si sposta dove si tocca, a ogni zoom
{
  const S = newSim(6);
  S.configure({ cap: 150, food: 1, mut: 1, size: 1 }); S.setEra(4, {}, 6);
  S.zoomAt(W / 2, H / 2, 0.3);
  const w = S.toWorld(10, 10), f0 = S.stats().food;
  S.tapAt(w.x, w.y);
  const near = S.pick(w.x, w.y, 40);
  check(near !== null && S.stats().food >= 5, 'tocco lontano a zoom 0,3: cibo nel punto toccato (' + (near && near.kind) + '), cibo attivo ' + f0 + ' → ' + S.stats().food);
  const s = S.toScreen(w.x, w.y);
  check(Math.abs(s.x - 10) < 1e-6 && Math.abs(s.y - 10) < 1e-6, 'schermo e mondo: toWorld e toScreen sono inverse');
  S.zoomAt(W / 2, H / 2, 100); check(S.zoom === 2.5, 'zoom massimo dell\'era rispettato (' + S.zoom + ')');
  S.zoomAt(W / 2, H / 2, 0.0001); check(S.zoom === 0.3, 'zoom minimo dell\'era rispettato (' + S.zoom + ')');
}

// 5. molecole e civiltà: spostarsi non rompe catene e insediamenti
{
  const S = newSim(7);
  S.configure({ cap: 120, food: 1, mut: 1, size: 1 }); S.setEra(1, {}, 7);
  for (let i = 0; i < 1200; i++) { if (i % 30 === 0) S.tapAt(...Object.values(S.toWorld(W * 0.5, H * 0.6))); S.step(1 / 60, 0); if (i % 200 === 100) S.panBy(-500, 200); }
  check(S.stats().pop > 0, 'molecole: catene anche dopo essersi spostati (' + S.stats().pop.toFixed(1) + ')');
  const C = newSim(8);
  C.configure({ cap: 120, food: 1, mut: 1, size: 1 }); C.setEra(12, {}, 8);
  const n0 = C.stats().pop; C.panBy(-5000, 0); for (let i = 0; i < 60; i++) C.step(1 / 30, 0);
  check(C.stats().pop >= n0, 'civiltà: gli insediamenti restano nel conto anche lontano da casa (' + n0 + ' → ' + C.stats().pop + ')');
}
console.log(failed ? 'mondi: ' + failed + ' verifiche fallite' : 'mondi: tutte le verifiche superate');
process.exit(failed ? 1 : 0);

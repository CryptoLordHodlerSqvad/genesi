// Costo del disegno con i mondi infiniti, su CPU rallentata ×4 (come atlas-perf.js): misura Sim.draw() per 4 s dopo 15 s
// di assestamento a 280 posti, per ogni era e vista. Viste: "home" (zoom 1, come prima dei mondi), "out" (zoom 0,5),
// "min" (zoom minimo dell'era), "max" (zoom massimo, 2,5: organismi in vettoriale), "pan" (la camera scorre a 600 px/s: piastrelle e regioni nuove a ogni fotogramma).
// Due colonne: "draw" è il solo Sim.draw (come atlas-perf.js); "+raster" aggiunge la rasterizzazione del fotogramma, forzata
// leggendo un pixel del canvas. Senza, il costo del disegno vero cade dentro o fuori da Sim.draw a seconda di quando il
// browser decide di svuotare i comandi registrati, e il confronto tra due versioni non è affidabile.
// Con un secondo indirizzo (la versione di prima, senza camera) misura anche quella, alternando le due per ogni era,
// così il carico della macchina pesa uguale su entrambe.
// Uso: node world-perf.js <url nuovo> [url di confronto] [ere, es. 0,2,9] [viste, es. home,out,min,pan]
const { chromium, devices } = require('playwright');
const [URL, BASE, ERAS = '0,2,5,7,9,11,12,13,14', VIEWS = 'home,out,min,pan'] = process.argv.slice(2);
async function measure(b, url, era, view) {
  const ctx = await b.newContext({ ...devices['Pixel 7'] }), p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.goto(url); await p.waitForTimeout(800);
  await p.evaluate(e => { localStorage.clear(); Game.init(); Game.s.era = e; Game.s.maxEra = e; Game.s.seenIntro = 99; document.getElementById('modal').classList.add('hidden'); Sim.configure({ cap: 280, food: 1, mut: 1, size: 1 }); Sim.setEra(e, {}); }, era);
  await p.waitForTimeout(15000);
  // dopo un cambio di zoom si aspetta che piastrelle e regioni del nuovo livello siano pronte: lo scorrimento, con
  // generazione continua, lo misura la vista "pan"
  if (view === 'out' || view === 'min' || view === 'max') { await p.evaluate(z => Sim.zoomAt(Sim.W / 2, Sim.H / 2, z), { out: 0.5, min: 0.01, max: 100 }[view]); await p.waitForTimeout(3000); }
  const r = await p.evaluate(view => new Promise(res => {
    const d = Sim.draw, ts = [], tr = [], c2 = document.getElementById('cv').getContext('2d'); let last = performance.now();
    Sim.draw = () => {
      const t0 = performance.now();
      if (view === 'pan') { Sim.panBy(-(t0 - last) * 0.6, -(t0 - last) * 0.25); last = t0; }
      d(); ts.push(performance.now() - t0);
      c2.getImageData(0, 0, 1, 1); tr.push(performance.now() - t0);
    };
    setTimeout(() => { Sim.draw = d; ts.sort((a, b) => a - b); tr.sort((a, b) => a - b); const s = Sim.stats(); res({ n: ts.length, mean: ts.reduce((a, b) => a + b, 0) / ts.length, p95: ts[Math.floor(ts.length * 0.95)], rmean: tr.reduce((a, b) => a + b, 0) / tr.length, rp95: tr[Math.floor(tr.length * 0.95)], pop: s.pop, tiles: s.tiles, regions: s.regions, zoom: Sim.zoom }); }, 4000);
  }), view);
  await ctx.close();
  return r;
}
(async () => {
  const b = await chromium.launch();
  const row = (tag, era, view, r) => console.log(tag.padEnd(5), 'era', String(era).padStart(2), view.padEnd(4), 'zoom', (r.zoom || 1).toFixed(2), 'pop', String(Math.round(r.pop)).padStart(3), 'frames/4s', String(r.n).padStart(3),
    'draw ms media', r.mean.toFixed(2).padStart(6), 'p95', r.p95.toFixed(2).padStart(6), '+raster media', r.rmean.toFixed(2).padStart(6), 'p95', r.rp95.toFixed(2).padStart(6), 'piastrelle', String(r.tiles === undefined ? '-' : r.tiles).padStart(3), 'regioni', String(r.regions === undefined ? '-' : r.regions).padStart(3));
  for (const era of ERAS.split(',').map(Number)) {
    if (BASE) row('prima', era, 'home', await measure(b, BASE, era, 'home'));
    for (const v of VIEWS.split(',')) row('mondi', era, v, await measure(b, URL, era, v));
  }
  await b.close();
})();

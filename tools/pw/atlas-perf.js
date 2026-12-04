// Costo del disegno degli organismi con l'atlante di sprite, su CPU rallentata ×4 (circa un telefono di fascia media).
// Per ogni variante serve un sim.js (quello in uso o un altro file) con FR/SLOTS sostituiti e due contatori:
// sprite ridisegnati nell'atlante e organismi disegnati in vettoriale perché l'atlante era pieno.
// Misura Sim.draw() (tutta la scena) per 4 s dopo 15 s di assestamento con la simulazione al massimo (280 posti).
// Uso: node atlas-perf.js <url index.html su http> <varianti, es. "web/js/sim.js:FR=8:SLOTS=256;vecchio.js:FR=4:SLOTS=256"> [ere]
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const [URL, VARS, ERAS = '2,5,6,7,8,9,10,11'] = process.argv.slice(2);
const ROOT = path.join(__dirname, '..', '..');
(async () => {
  const b = await chromium.launch();
  for (const v of VARS.split(';')) {
    const [file, ...kv] = v.split(':'), set = Object.fromEntries(kv.map(s => s.split('=')));
    let src = fs.readFileSync(path.resolve(ROOT, file), 'utf8');
    for (const k in set) src = src.replace(new RegExp('\\b' + k + ' = \\d+'), k + ' = ' + set[k]);
    src = src.replace('P.paint(x, L,', '(window.__ap = (window.__ap || 0) + 1), P.paint(x, L,').replace('ctx.save(); P.paint(ctx,', 'window.__vp = (window.__vp || 0) + 1; ctx.save(); P.paint(ctx,');
    for (const era of ERAS.split(',').map(Number)) {
      const ctx = await b.newContext({ ...devices['Pixel 7'] }), p = await ctx.newPage();
      await p.route('**/js/sim.js', r => r.fulfill({ contentType: 'text/javascript', body: src }));
      const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await p.goto(URL); await p.waitForTimeout(800);
      await p.evaluate(e => { localStorage.clear(); Game.init(); Game.s.era = e; Game.s.maxEra = e; Game.s.seenIntro = 99; document.getElementById('modal').classList.add('hidden'); Sim.configure({ cap: 280, food: 1, mut: 1, size: 1 }); Sim.setEra(e, {}); }, era);
      await p.waitForTimeout(15000);
      const r = await p.evaluate(() => new Promise(res => {
        const d = Sim.draw, ts = []; window.__ap = 0; window.__vp = 0;
        Sim.draw = () => { const t0 = performance.now(); d(); ts.push(performance.now() - t0); };
        setTimeout(() => { Sim.draw = d; ts.sort((a, b) => a - b); res({ n: ts.length, mean: ts.reduce((a, b) => a + b, 0) / ts.length, p95: ts[Math.floor(ts.length * 0.95)], ap: window.__ap, vp: window.__vp, pop: Sim.stats().pop }); }, 4000);
      }));
      console.log(v.padEnd(40), 'era', String(era).padStart(2), 'pop', String(r.pop).padStart(3), 'frames/4s', String(r.n).padStart(3), 'draw ms media', r.mean.toFixed(2).padStart(6), 'p95', r.p95.toFixed(2).padStart(6), 'atlante/s', (r.ap / 4).toFixed(1).padStart(6), 'vettoriale/s', (r.vp / 4).toFixed(1).padStart(6));
      await ctx.close();
    }
  }
  await b.close();
})();

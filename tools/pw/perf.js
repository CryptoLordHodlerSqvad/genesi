const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['Pixel 7'] }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8765/index.html'); await p.waitForTimeout(500);
  for (const era of [3, 9, 11]) {
    await p.evaluate(e => { localStorage.clear(); Game.init(); Game.s.era = e; Game.s.maxEra = e; for (let i = 0; i <= e; i++) for (let j = 0; j < 3; j++) Game.s.ups[i + '-' + j] = true; Game.s.seenIntro = 99; document.getElementById('modal').classList.add('hidden'); }, era);
    await p.evaluate(() => { const ev = new Event('x'); });
    await p.evaluate(e => { Sim.configure({ cap: 280, food: 1, mut: 1, size: 1 }); Sim.setEra(e, {}); }, era);
    await p.waitForTimeout(40000);
    const r = await p.evaluate(() => new Promise(res => { let n = 0; const t0 = performance.now(); function f() { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else res(n / 3); } requestAnimationFrame(f); }));
    console.log('era', era, 'fps', r.toFixed(1), JSON.stringify(await p.evaluate(() => { const s = Sim.stats(); return [s.pop, s.max, s.gen, s.mean && s.mean.speed.toFixed(2), s.mean && s.mean.size.toFixed(2), Sim.bonus(1).toFixed(2)]; })));
    await p.screenshot({ path: process.argv[2] + '/perf' + era + '.png' });
  }
  console.log('errors', errs);
  await b.close();
})();

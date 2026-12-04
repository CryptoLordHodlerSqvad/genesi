const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['Pixel 7'] }); const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:8765/index.html'); await p.waitForTimeout(500);
  await p.evaluate(() => { Sim.configure({ cap: 280, food: 1, mut: 1, size: 1 }); Game.s.era = 3; Sim.setEra(3, {}); document.getElementById('modal').classList.add('hidden'); });
  await p.waitForTimeout(30000);
  console.log(await p.evaluate(() => { let a = 0, d = 0, u = 0; for (let i = 0; i < 60; i++) { let t = performance.now(); Sim.step(1 / 60, 1); a += performance.now() - t; t = performance.now(); Sim.draw(); d += performance.now() - t; } return 'step ' + (a / 60).toFixed(2) + 'ms draw ' + (d / 60).toFixed(2) + 'ms pop ' + Sim.stats().pop; }));
  await b.close();
})();

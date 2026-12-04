const { chromium, devices } = require('playwright');
const OUT = process.argv[2];
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['Pixel 7'] }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8765/index.html'); await p.waitForTimeout(500);
  await p.click('[data-close]');
  await p.waitForTimeout(300); await p.click('[data-close]').catch(() => {});
  // porta all'era 8 e premi evolvi -> estinzione permiana
  await p.evaluate(() => { const s = Game.s; for (let e = 0; e < 8; e++) { s.c = 1e300; for (const g of Game.eraGens()) s.owned[g] = CFG.ADV_MIN; Game.advance(); if (s.pendingEvent) Game.resolveEvent(0); if (s.pendingMut) Game.chooseMutation(s.pendingMut[0]); } for (const g of Game.eraGens()) s.owned[g] = CFG.ADV_MIN; });
  await p.waitForTimeout(500);
  for (let i = 0; i < 5; i++) { const c = await p.$('#modal:not(.hidden) [data-close]'); if (c) await c.click(); const m = await p.$('#modal:not(.hidden) .mcard'); if (m) await m.click(); await p.waitForTimeout(150); }
  await p.click('#btnAdv'); await p.waitForTimeout(400);
  await p.screenshot({ path: OUT + '/m-event.png' });
  await p.click('.choice >> nth=0'); await p.waitForTimeout(300);
  await p.screenshot({ path: OUT + '/m-result.png' });
  await p.click('[data-close]'); await p.waitForTimeout(400);
  await p.click('#modal:not(.hidden) [data-close]'); await p.waitForTimeout(400);
  await p.screenshot({ path: OUT + '/m-mutation.png' });
  console.log('era', await p.evaluate(() => Game.s.era), 'errors', errs);
  await b.close();
})();

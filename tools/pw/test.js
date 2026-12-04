const { chromium, devices } = require('playwright');
const OUT = process.argv[2], URL = process.argv[3] || 'http://127.0.0.1:8765/index.html';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ' ' + m.text()); });
  await p.goto(URL);
  await p.waitForTimeout(800);
  await p.screenshot({ path: OUT + '/00-welcome.png' });
  // chiudi modali
  const closeAll = async () => { for (let i = 0; i < 6; i++) { const c = await p.$('#modal:not(.hidden) [data-close]'); if (c) { await c.click(); await p.waitForTimeout(150); } const m = await p.$('#modal:not(.hidden) .mcard'); if (m) { await m.click(); await p.waitForTimeout(150); } const ch = await p.$('#modal:not(.hidden) .choice'); if (ch) { await ch.click(); await p.waitForTimeout(150); } } };
  await closeAll();
  const box = await (await p.$('#cv')).boundingBox();
  for (let i = 0; i < 25; i++) await p.touchscreen.tap(box.x + 50 + (i * 37) % (box.width - 100), box.y + 40 + (i * 23) % (box.height - 80));
  await p.waitForTimeout(300);
  await p.click('.gen >> visible=true');
  await p.waitForTimeout(1500);
  await p.screenshot({ path: OUT + '/01-era0.png' });
  // avanza attraverso tutte le ere comprando roba
  for (let e = 0; e < 15; e++) {
    await p.evaluate(() => { const s = Game.s; s.c = Game.cost0(Game.s.era * 5 + 4) * 10 * 1e6; const last = s.era * 5 + 4; for (let g = s.era * 5; g <= last; g++) Game.buy(g, CFG.ADV_MIN); for (let i = 0; i < 3; i++) Game.buyUp(s.era, i); s.c = Game.cost0(Game.s.era * 5 + 4) * 10 * 50; });
    await p.waitForTimeout(400);
    // un evento a metà era (es. Triassico) può comparire in qualsiasi momento: si risolve prima di EVOLVI e si rimette la complessità persa
    await closeAll();
    await p.evaluate(() => { Game.s.c = Game.cost0(Game.s.era * 5 + 4) * 10 * 50; });
    await p.waitForTimeout(200);
    await p.click('#btnAdv');
    await p.waitForTimeout(300);
    await closeAll();
    await p.waitForTimeout(2500);
    const info = await p.evaluate(() => [Game.s.era, ERAS[Game.s.era].name, Sim.stats().pop, Game.simBonus.toFixed(2), document.getElementById('simStats').textContent.replace(/\n/g, ' | ')]);
    console.log(JSON.stringify(info));
    await p.screenshot({ path: OUT + '/era' + String(info[0]).padStart(2, '0') + '.png' });
  }
  for (const t of ['ups', 'time', 'more']) { await p.click('[data-tab=' + t + ']'); await p.waitForTimeout(300); await p.screenshot({ path: OUT + '/tab-' + t + '.png' }); }
  // test save/load
  const ok = await p.evaluate(() => { Game.save(); const a = Game.s.era; Game.load(); return a === Game.s.era && !!localStorage.getItem(CFG.SAVE_KEY); });
  console.log('saveload', ok, 'won', await p.evaluate(() => Game.s.won));
  console.log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  await b.close();
})();

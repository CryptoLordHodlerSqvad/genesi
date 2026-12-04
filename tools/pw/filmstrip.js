// Per ogni era: fa girare la simulazione, cattura una sequenza di fotogrammi della scena
// (una striscia per giudicare il movimento) e registra un breve video dell'ambiente.
// Uso: node filmstrip.js <url index.html> <cartella uscita> [ere, es. 0-14 | 3,6,9] [fotogrammi] [ms tra fotogrammi]
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const [URL, OUT, RANGE = '0-14', FRAMES = 8, STEP = 300] = process.argv.slice(2);
const eras = RANGE.includes('-') ? (([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i))(RANGE.split('-').map(Number)) : RANGE.split(',').map(Number);
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await chromium.launch();
  const errs = [];
  for (const era of eras) {
    const ctx = await b.newContext({ ...devices['Pixel 7'], recordVideo: { dir: OUT, size: { width: 412, height: 915 } } });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push('era ' + era + ': ' + e.message));
    await p.goto(URL);
    await p.waitForTimeout(400);
    // porta il gioco all'era richiesta con le stesse regole del gioco (EVOLVI, eventi, mutazioni)
    await p.evaluate(to => {
      localStorage.clear();
      const s = Game.s;
      while (s.era < to) {
        for (const g of Game.eraGens()) s.owned[g] = Math.max(CFG.ADV_MIN, s.owned[g]);
        Game.advance();
        if (s.pendingEvent) { Game.resolveEvent(0); Game.advance(); }
        if (s.pendingMut) Game.chooseMutation(s.pendingMut[0]);
      }
      for (let i = 0; i < 3; i++) Game.buyUp(s.era, i);
    }, era);
    // chiude le finestre e lascia crescere l'ecosistema
    for (let i = 0; i < 8; i++) { const c = await p.$('#modal:not(.hidden) .mcard, #modal:not(.hidden) .choice, #modal:not(.hidden) [data-close]'); if (!c) break; await c.click(); await p.waitForTimeout(120); }
    await p.waitForTimeout(6000);
    const stage = await p.$('#stage');
    const box = await stage.boundingBox();
    // un tocco a metà sequenza per vedere anche il feedback dell'azione
    const shots = [];
    for (let f = 0; f < +FRAMES; f++) {
      if (f === Math.floor(FRAMES / 2)) await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      shots.push((await stage.screenshot()).toString('base64'));
      await p.waitForTimeout(+STEP);
    }
    // striscia: fotogrammi affiancati in una griglia 4 x N
    const sp = await b.newPage({ viewport: { width: 4 * 300, height: 800 } });
    await sp.setContent('<body style="margin:0;background:#111;display:flex;flex-wrap:wrap;width:1200px">' +
      shots.map((s, i) => '<div style="position:relative;width:300px"><img style="width:300px;display:block" src="data:image/png;base64,' + s + '"><span style="position:absolute;left:4px;top:2px;color:#fff;font:11px sans-serif;background:#0008;padding:1px 4px">' + (i * STEP) + ' ms</span></div>').join('') + '</body>');
    await sp.screenshot({ path: path.join(OUT, 'strip-era' + String(era).padStart(2, '0') + '.png'), fullPage: true });
    await sp.close();
    const name = await p.evaluate(() => ERAS[Game.s.era].name);
    const video = p.video();
    await ctx.close();
    if (video) fs.renameSync(await video.path(), path.join(OUT, 'video-era' + String(era).padStart(2, '0') + '.webm'));
    console.log('era', era, name, 'ok');
  }
  console.log('ERRORI JS:', errs.length ? errs.join('\n') : 'nessuno');
  await b.close();
})();

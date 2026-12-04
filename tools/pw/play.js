// Partita reale sugli asset estratti dall'APK (file://, come la WebView): solo tocchi e clic, nessuna modifica allo stato.
// Uso: node play.js <url index.html> <cartella screenshot> [secondi]
const { chromium, devices } = require('playwright');
const [URL, OUT, SECS] = [process.argv[2], process.argv[3], +(process.argv[4] || 240)];

(async () => {
  // Come la WebView dell'APK (setAllowFileAccessFromFileURLs): da file:// il gioco legge la musica con XHR
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); });
  await p.goto(URL);
  await p.waitForTimeout(600);

  const handleModal = async () => {
    for (let i = 0; i < 4; i++) {
      const el = await p.$('#modal:not(.hidden) .choice, #modal:not(.hidden) .mcard, #modal:not(.hidden) [data-close]');
      if (!el) return;
      await el.click();
      await p.waitForTimeout(120);
    }
  };
  const snap = () => p.evaluate(() => ({
    t: Math.round(Game.s.stats.play), era: Game.s.era, c: FMT.num(Game.s.c), pps: FMT.num(Game.pps()),
    prog: Game.progress().toFixed(2), date: document.getElementById('eraDate').textContent,
    bar: document.getElementById('advFill').style.width,
    sim: document.getElementById('simStats').textContent.split('\n')[0],
  }));

  const box = await (await p.$('#cv')).boundingBox();
  const t0 = Date.now();
  let lastLog = -30, taps = 0, buys = 0, ups = 0, evolves = 0;
  while ((Date.now() - t0) / 1000 < SECS) {
    await handleModal();
    for (let i = 0; i < 3; i++) {
      await p.touchscreen.tap(box.x + 20 + Math.random() * (box.width - 40), box.y + 20 + Math.random() * (box.height - 40));
      taps++;
    }
    if (await p.$('#btnAdv:not([disabled])')) { await p.click('#btnAdv'); evolves++; await p.waitForTimeout(200); await handleModal(); }
    if (await p.$('#tab-ups .up.can')) {
      await p.click('[data-tab=ups]');
      await p.click('#tab-ups .up.can >> nth=0').catch(() => {});
      ups++;
      await p.click('[data-tab=gens]');
    }
    const g = await p.$$('#genList .gen.can');
    if (g.length) { await g[0].click().catch(() => {}); buys++; }
    await p.waitForTimeout(250);
    const el = (Date.now() - t0) / 1000;
    if (el - lastLog >= 30) { lastLog = el; console.log(JSON.stringify(await snap()), 'taps', taps, 'buys', buys, 'ups', ups, 'evolve', evolves); }
  }
  await handleModal();
  await p.screenshot({ path: OUT + '/play-end.png' });

  // Persistenza: salva, ricarica, confronta
  const before = await p.evaluate(() => { Game.save(); return [Game.s.era, Game.s.owned.reduce((a, b) => a + b, 0)]; });
  await p.reload();
  await p.waitForTimeout(800);
  const after = await p.evaluate(() => [Game.s.era, Game.s.owned.reduce((a, b) => a + b, 0)]);
  console.log('reload', JSON.stringify(before), '->', JSON.stringify(after), JSON.stringify(before) === JSON.stringify(after) ? 'OK' : 'DIVERSO');

  // Offline: retrodata il salvataggio di 1 ora (bloccando il salvataggio automatico) e ricarica
  await p.evaluate(() => {
    Game.save = () => true;
    const d = JSON.parse(localStorage.getItem(CFG.SAVE_KEY));
    d.last -= 3600 * 1000;
    localStorage.setItem(CFG.SAVE_KEY, JSON.stringify(d));
  });
  await p.reload();
  await p.waitForTimeout(800);
  console.log('offline modal:', await p.evaluate(() => {
    const m = document.querySelector('#modal:not(.hidden) h2');
    return m ? document.getElementById('modalCard').innerText.replace(/\n+/g, ' ').slice(0, 170) : 'NESSUNO';
  }));
  await p.screenshot({ path: OUT + '/play-offline.png' });
  console.log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  await b.close();
})();

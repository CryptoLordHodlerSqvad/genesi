// Partite lunghe: per ogni era fa girare il gioco a lungo e misura la memoria JavaScript dopo una raccolta forzata.
// Fallisce se la memoria cresce ancora nella seconda metà della prova (perdita), salva l'ultima schermata di ogni era.
// Uso: node heap.js <url index.html> <cartella uscita> [ere, es. 1,9,12,14] [secondi per era]
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const [URL, OUT, ERAS = '1,6,9,12,13,14', SECS = 240] = process.argv.slice(2);
const GROW_MAX = 1.5;   // MB tollerati di crescita tra metà e fine prova
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await chromium.launch();
  const errs = [], bad = [];
  for (const era of ERAS.split(',').map(Number)) {
    const p = await (await b.newContext({ ...devices['Pixel 7'] })).newPage();
    p.on('pageerror', e => errs.push('era ' + era + ': ' + e.message));
    await p.goto(URL);
    await p.waitForTimeout(400);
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
    const cdp = await p.context().newCDPSession(p);
    const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); return (await cdp.send('Runtime.getHeapUsage')).usedSize / 1048576; };
    const box = await (await p.$('#stage')).boundingBox();
    const samples = [];
    for (let t = 0; t <= +SECS; t += 10) {
      // il giocatore chiude le finestre e tocca la scena ogni tanto, come in una partita vera
      for (let i = 0; i < 6; i++) { const c = await p.$('#modal:not(.hidden) .mcard, #modal:not(.hidden) .choice, #modal:not(.hidden) [data-close], #disc:not(.hidden) button'); if (!c) break; await c.click().catch(() => {}); await p.waitForTimeout(100); }
      await p.touchscreen.tap(box.x + box.width * (0.3 + 0.4 * Math.random()), box.y + box.height * (0.3 + 0.4 * Math.random()));
      if (t % 30 === 0) samples.push([t, await heap()]);
      await p.waitForTimeout(10000);
    }
    const mid = samples[Math.floor(samples.length / 2)][1], end = samples[samples.length - 1][1];
    const st = await p.evaluate(() => { const s = Sim.stats(); return { pop: s.pop, max: s.max }; });
    await (await p.$('#stage')).screenshot({ path: path.join(OUT, 'long-era' + String(era).padStart(2, '0') + '.png') });
    const ok = end - mid <= GROW_MAX;
    if (!ok) bad.push(era);
    console.log((ok ? 'OK  ' : 'FAIL') + ' era ' + era + ' heap MB ' + samples.map(s => s[1].toFixed(1)).join(' ') + ' | metà→fine ' + (end - mid >= 0 ? '+' : '') + (end - mid).toFixed(2) + ' | pop ' + st.pop + '/' + st.max);
    await p.context().close();
  }
  console.log('ERRORI JS:', errs.length ? errs.join('\n') : 'nessuno');
  console.log(bad.length ? 'MEMORIA: crescita nelle ere ' + bad.join(',') : 'MEMORIA: stabile');
  await b.close();
  process.exit(bad.length || errs.length ? 1 : 0);
})();

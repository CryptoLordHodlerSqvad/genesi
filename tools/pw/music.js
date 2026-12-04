// Musica di sottofondo, in Chromium e WebKit, partendo da un salvataggio vecchio (v1.2.2: era 7, suoni spenti, nessuna
// voce "musica"): parte al primo gesto con il brano dell'era, al cambio d'era dissolve nel brano nuovo e resta una
// sola voce, "Musica" spenta zittisce la musica ma non gli effetti, la pagina nascosta ferma l'audio.
// Uso: node music.js <url index.html>
const pw = require('playwright');
const fs = require('fs'), path = require('path');
const URL = process.argv[2] || 'http://127.0.0.1:8765/index.html';
const OLD = fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'save-v1.2.2.json'), 'utf8');

(async () => {
  let fails = 0;
  for (const name of ['chromium', 'webkit']) {
    const b = await pw[name].launch(), origin = new globalThis.URL(URL).origin;
    const p = await (await b.newContext({ viewport: { width: 390, height: 800 }, storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: 'genesi_save_v1', value: OLD }] }] } })).newPage();
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    const check = (what, ok, info) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + ': ' + what + (info !== undefined ? '  ' + JSON.stringify(info) : '')); };
    const st = () => p.evaluate(() => Sfx.state());
    const until = async (fn, ms) => { const t = Date.now(); let s; do { s = await st(); if (fn(s)) return s; await p.waitForTimeout(200); } while (Date.now() - t < ms); return s; };
    const closeModals = async () => { for (let i = 0; i < 10; i++) { const c = await p.$('#modal:not(.hidden) .choice, #modal:not(.hidden) .mcard, #modal:not(.hidden) [data-close]'); if (!c) return; await c.click(); await p.waitForTimeout(150); } };
    const toggle = async k => { if (!(await p.$('[data-tab=more].on'))) await p.click('[data-tab=more]'); await p.click('[data-set=' + k + ']'); return p.textContent('[data-set=' + k + ']'); };
    const setHidden = h => p.evaluate(h => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => h ? 'hidden' : 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
    }, h);

    await p.goto(URL);
    await p.waitForTimeout(800);
    let s = await st();
    check('prima di un gesto non suona nulla', s.era === -1 && s.voices === 0, s);
    await closeModals();
    const cv = await (await p.$('#cv')).boundingBox();
    await p.mouse.click(cv.x + cv.width / 2, cv.y + cv.height / 2);
    const era = await p.evaluate(() => Game.s.era), files = await p.evaluate(() => MUSIC.map(m => m.file));
    s = await until(x => x.voices === 1 && x.musicRms > 1e-3, 8000);
    check('dopo il primo gesto suona il brano dell\'era ' + era, s.ctx === 'running' && s.track === files[era] && s.musicRms > 1e-3, s);
    check('in memoria solo il brano dell\'era', JSON.stringify(s.decoded) === JSON.stringify([era]), s.decoded);
    check('salvataggio vecchio: Musica ON, Effetti come i vecchi suoni (OFF)', (await toggle('music')) === 'OFF' && (await toggle('music')) === 'ON' && (await p.textContent('[data-set=sound]')) === 'OFF');
    s = await until(x => x.track === files[era] && x.voices === 1, 6000);

    // cambio d'era: si osserva un'era passata con un altro brano
    const other = files.findIndex((f, i) => i < era && f !== files[era]);
    await p.click('[data-tab=time]'); await p.click('[data-view="' + other + '"]');
    s = await until(x => x.voices === 2, 4000);
    check('cambio d\'era: dissolvenza incrociata tra due voci', s.voices === 2 && s.track === files[other], s);
    s = await until(x => x.voices === 1, 6000);
    check('a dissolvenza finita resta una voce, il brano della nuova era', s.voices === 1 && s.track === files[other] && s.musicRms > 1e-3, s);
    check('il brano precedente è liberato dalla memoria', JSON.stringify(s.decoded) === JSON.stringify([other]), s.decoded);

    // Musica OFF, Effetti ON: silenzio di musica, effetti udibili
    await toggle('sound');
    check('Musica OFF', (await toggle('music')) === 'OFF');
    s = await until(x => x.voices === 0, 3000);
    check('Musica OFF: nessuna voce, niente in memoria, livello zero', s.voices === 0 && !s.decoded.length && s.musicRms < 1e-4, s);
    const sfxPeak = await p.evaluate(() => new Promise(ok => { Sfx.up(); let m = 0; const t = setInterval(() => { m = Math.max(m, Sfx.state().sfxRms); }, 20); setTimeout(() => { clearInterval(t); ok(m); }, 500); }));
    check('Musica OFF: gli effetti suonano', sfxPeak > 1e-3, sfxPeak);
    check('Musica ON', (await toggle('music')) === 'ON');
    s = await until(x => x.voices === 1 && x.musicRms > 1e-3, 8000);
    check('Musica ON: riparte il brano dell\'era sul palco', s.track === files[other], s);

    // pagina nascosta: audio fermo; di nuovo visibile: riprende
    await setHidden(true);
    s = await until(x => x.ctx === 'suspended', 3000);
    check('pagina nascosta: audio sospeso', s.ctx === 'suspended', s.ctx);
    await setHidden(false);
    s = await until(x => x.ctx === 'running', 3000);
    check('pagina di nuovo visibile: l\'audio riprende con lo stesso brano', s.ctx === 'running' && s.track === files[other], s);
    console.log(name + ' memoria: ' + JSON.stringify({ decodedMB: s.decodedMB, jsHeapMB: await p.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e5) / 10 : null) }));
    check('nessun errore JS', !errs.length, errs);
    await b.close();
  }
  console.log(fails ? fails + ' controlli FALLITI' : 'PASS: tutti i controlli');
  process.exit(fails ? 1 : 0);
})();

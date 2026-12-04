// Web app installabile (webapp/): la build servita da una sottocartella (/genesi/, come GitHub Pages) su profilo iPhone.
// Controlla: nessun errore JS, service worker installato, manifest e icone, salvataggio dopo il ricaricamento,
// gioco offline, esporta/importa, aggiornamento quando cambia la build.
// Uso: node pwa.js <chromium|webkit> <cartella screenshot> [porta]
const { chromium, webkit, devices } = require('playwright');
const { execFileSync, spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const [NAME, SHOTS, PORT] = [process.argv[2], process.argv[3], +(process.argv[4] || 8798)];
const ROOT = path.join(__dirname, '..', '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'genesi-pwa-'));
const SITE = path.join(TMP, 'site'), SRC = path.join(TMP, 'web');
const URL = 'http://127.0.0.1:' + PORT + '/genesi/';
const build = () => execFileSync('node', [path.join(ROOT, 'webapp', 'build.js'), '--src', SRC, '--out', path.join(SITE, 'genesi')]).toString().trim();
const fail = [], check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fail.push(what); };

(async () => {
  fs.cpSync(path.join(ROOT, 'web'), SRC, { recursive: true });
  console.log(build());
  fs.mkdirSync(SHOTS, { recursive: true });
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', SITE], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const b = await { chromium, webkit }[NAME].launch();
  try {
    const ctx = await b.newContext({ ...devices['iPhone 15'] });
    if (NAME === 'chromium') await ctx.grantPermissions(['clipboard-read', 'clipboard-write']); // WebKit non conosce questi permessi
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
    p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ' ' + m.text()); });
    const ready = async () => { await p.waitForFunction(() => typeof Game !== 'undefined' && Game.s && document.getElementById('cAmt').textContent !== ''); await p.waitForTimeout(400); };
    const closeModals = async () => { for (let i = 0; i < 4; i++) { const el = await p.$('#modal:not(.hidden) [data-close]'); if (!el) return; await el.click(); await p.waitForTimeout(150); } };
    const tap = async n => { const bx = await (await p.$('#cv')).boundingBox(); for (let i = 0; i < n; i++) await p.touchscreen.tap(bx.x + bx.width * (0.2 + 0.6 * Math.random()), bx.y + bx.height * (0.3 + 0.4 * Math.random())); };
    const taps = () => p.evaluate(() => Game.s.stats.taps);
    const cacheNames = () => p.evaluate(() => caches.keys());

    await p.goto(URL + 'index.html');
    await ready();
    await p.screenshot({ path: path.join(SHOTS, NAME + '-1-benvenuto.png') });
    await closeModals();
    const sw = await p.evaluate(() => navigator.serviceWorker.ready.then(r => r.active && r.active.state === 'activated' && r.scope));
    check(sw === URL, 'service worker attivo con ambito ' + sw);
    const names1 = await cacheNames();
    check(names1.length === 1 && /@[0-9a-f]{12}$/.test(names1[0]), 'cache versionata ' + names1.join(','));
    const man = await p.evaluate(async () => {
      const href = document.querySelector('link[rel=manifest]').href, m = await (await fetch(href)).json();
      const sizes = await Promise.all(m.icons.concat([{ src: document.querySelector('link[rel=apple-touch-icon]').getAttribute('href') }]).map(async i => {
        const dv = new DataView(await (await fetch(new URL(i.src, href))).arrayBuffer()); return dv.getUint32(16) + 'x' + dv.getUint32(20);
      }));
      return { start: m.start_url, scope: m.scope, display: m.display, sizes };
    });
    check(man.start === './' && man.scope === './' && man.display === 'standalone' && man.sizes.join() === '192x192,512x512,512x512,180x180', 'manifest e icone ' + JSON.stringify(man));

    // Partita e salvataggio
    await tap(25);
    const insp = await p.evaluate(() => !document.getElementById('insp').classList.contains('hidden'));
    // con la macchina carica un tocco può durare oltre 400 ms e diventare "tieni premuto": la scheda aperta copre i tocchi seguenti
    if (insp) await p.click('#inspX');
    const gen = await p.$('#genList .gen.can'); if (gen) await gen.click();
    await p.waitForTimeout(10500); // salvataggio automatico ogni 10 s
    const before = await p.evaluate(() => ({ taps: Game.s.stats.taps, owned: Game.s.owned.reduce((a, b) => a + b, 0) }));
    await p.screenshot({ path: path.join(SHOTS, NAME + '-2-gioco.png') });
    await p.reload(); await ready(); await closeModals();
    const after = await p.evaluate(() => ({ taps: Game.s.stats.taps, owned: Game.s.owned.reduce((a, b) => a + b, 0) }));
    check(before.taps >= 5 && after.taps >= before.taps && after.owned === before.owned, 'salvataggio dopo il ricaricamento ' + JSON.stringify(before) + ' -> ' + JSON.stringify(after) + (insp ? ' (scheda Studia aperta da una pressione lunga)' : ''));

    // Offline: ricarica dalla cache del service worker, anche aprendo "./" come dalla schermata Home
    await ctx.setOffline(true);
    await p.goto(URL); await ready(); await closeModals();
    const t0 = await taps(), c0 = await p.evaluate(() => Game.s.c);
    await tap(10); await p.waitForTimeout(1200);
    const t1 = await taps(), c1 = await p.evaluate(() => Game.s.c);
    check(t0 >= after.taps && t1 === t0 + 10 && c1 > c0, 'offline: il gioco si apre e si gioca (tocchi ' + t0 + ' -> ' + t1 + ')');
    await p.screenshot({ path: path.join(SHOTS, NAME + '-3-offline.png') });
    await ctx.setOffline(false);

    // Esporta (copia) e importa
    await p.click('[data-tab=more]'); await p.waitForTimeout(300);
    check(/esporta il codice/.test(await p.textContent('#moreBox')), 'suggerimento sul backup nella scheda Altro');
    await p.screenshot({ path: path.join(SHOTS, NAME + '-4-altro.png') });
    await p.click('#bExp'); await p.waitForTimeout(300);
    const code = await p.inputValue('#modal textarea');
    const exported = await p.evaluate(() => Game.s.stats.taps);
    await p.click('#expCopy'); await p.waitForTimeout(400);
    const copy = await p.evaluate(() => { const ta = document.querySelector('#modal textarea'); return { sel: ta.selectionEnd - ta.selectionStart === ta.value.length, toast: document.getElementById('toast').textContent }; });
    const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => null));
    check(copy.sel && (clip === code || /copiato|Copia/.test(copy.toast)), 'copia: testo selezionato, ' + copy.toast + (clip === code ? ' (appunti verificati)' : ''));
    await p.screenshot({ path: path.join(SHOTS, NAME + '-5-esporta.png') });
    await p.click('#modal [data-close]'); await p.waitForTimeout(200);
    await p.click('[data-tab=gens]'); await tap(5);
    check(await taps() > exported, 'partita cambiata dopo l\'esportazione');
    await p.click('[data-tab=more]'); await p.click('#bImp'); await p.fill('#impTa', code); await p.click('#impGo'); await p.waitForTimeout(300);
    check(await taps() === exported, 'importazione: torna allo stato esportato (' + exported + ' tocchi)');

    // Aggiornamento: una build diversa cambia la cache, la pagina propone di aggiornare e dopo usa i file nuovi
    fs.appendFileSync(path.join(SRC, 'style.css'), '\n/* build di prova ' + Date.now() + ' */\n');
    console.log(build());
    await p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
    await p.waitForSelector('#pwaUpdate', { timeout: 15000 });
    await p.screenshot({ path: path.join(SHOTS, NAME + '-6-aggiornamento.png') });
    await Promise.all([p.waitForNavigation(), p.click('#pwaUpdate')]);
    await ready();
    const names2 = await cacheNames();
    const css = await p.evaluate(() => fetch('style.css').then(r => r.text()));
    check(names2.length === 1 && names2[0] !== names1[0] && /build di prova/.test(css), 'aggiornamento: cache ' + names1[0].slice(-12) + ' -> ' + (names2[0] || '').slice(-12) + ', file nuovi in uso');
    check(await taps() === exported, 'aggiornamento: salvataggio intatto');
    console.log('ERRORI JS: ' + (errs.length ? errs.join('\n') : 'nessuno'));
    if (errs.length) fail.push('errori JS');
  } finally {
    await b.close();
    srv.kill();
    fs.rmSync(TMP, { recursive: true, force: true });
  }
  console.log(NAME + ': ' + (fail.length ? 'FALLITO (' + fail.join('; ') + ')' : 'PWA OK'));
  process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

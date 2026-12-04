// Camera sul palco, con gesti veri: un dito che trascina sposta la mappa senza toccare, il tocco breve resta l'azione
// dell'era, la pressione lunga studia anche a zoom 2, due dita ingrandiscono attorno al loro centro, la rotella ingrandisce
// attorno al puntatore, "◎ Centro" compare quando ci si è spostati e riporta a casa. Da lontano la vita dentro e fuori l'habitat ha lo stesso aspetto. Nessun errore JavaScript.
// Uso: node camera.js <url index.html> [cartella screenshot]
const { chromium, devices } = require('playwright');
const [URL, OUT] = process.argv.slice(2);
let failed = 0;
const check = (ok, msg) => { if (!ok) failed++; console.log((ok ? 'ok   ' : 'FAIL ') + msg); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ ...devices['Pixel 7'] }), p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.waitForTimeout(800);
  await p.evaluate(() => { localStorage.clear(); Game.init(); Game.s.era = 9; Game.s.maxEra = 9; Game.s.seenIntro = 99; for (let i = 0; i < 5; i++) window.onBackButton(); Sim.configure({ cap: 120, food: 1, mut: 1, size: 1 }); Sim.setEra(9, {}, 31); });
  await p.waitForTimeout(1500);
  const box = await p.locator('#cv').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const cdp = await ctx.newCDPSession(p);
  const touch = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const state = () => p.evaluate(() => ({ taps: Game.s.stats.taps, zoom: Sim.zoom, c: Sim.toWorld(Sim.W / 2, Sim.H / 2), away: Sim.away(), home: !document.getElementById('homeBtn').classList.contains('hidden'), card: !document.getElementById('insp').classList.contains('hidden') }));

  // tocco breve: azione dell'era, la camera non si muove
  let s0 = await state();
  await p.touchscreen.tap(cx, cy); await p.waitForTimeout(150);
  let s1 = await state();
  check(s1.taps === s0.taps + 1 && !s1.away, 'tocco breve: un tocco contato, camera ferma');

  // trascinamento con un dito: la mappa segue il dito, nessun tocco
  await touch('touchStart', [[cx, cy]]);
  for (let i = 1; i <= 10; i++) { await touch('touchMove', [[cx - i * 12, cy - i * 6]]); await p.waitForTimeout(16); }
  await touch('touchEnd', []); await p.waitForTimeout(400);
  const s2 = await state();
  check(s2.taps === s1.taps && s2.c.x > s1.c.x + 100 && s2.c.y > s1.c.y + 40, 'trascinamento: nessun tocco contato, la mappa si sposta di ' + Math.round(s2.c.x - s1.c.x) + ', ' + Math.round(s2.c.y - s1.c.y));
  await p.waitForTimeout(400);
  check((await state()).home, '"◎ Centro" compare dopo lo spostamento');

  // pizzico: due dita che si allontanano ingrandiscono attorno al loro centro
  const w0 = await p.evaluate(([x, y]) => Sim.toWorld(x, y), [cx - box.x, cy - box.y]);
  await touch('touchStart', [[cx - 40, cy], [cx + 40, cy]]);
  for (let i = 1; i <= 8; i++) { await touch('touchMove', [[cx - 40 - i * 10, cy], [cx + 40 + i * 10, cy]]); await p.waitForTimeout(16); }
  await touch('touchEnd', []); await p.waitForTimeout(200);
  const s3 = await state(), w1 = await p.evaluate(([x, y]) => Sim.toWorld(x, y), [cx - box.x, cy - box.y]);
  check(s3.zoom > 1.8 && s3.taps === s2.taps && Math.hypot(w1.x - w0.x, w1.y - w0.y) < 3, 'pizzico: zoom ' + s3.zoom.toFixed(2) + ', il punto sotto le dita resta fermo (scarto ' + Math.hypot(w1.x - w0.x, w1.y - w0.y).toFixed(1) + '), nessun tocco');

  // pressione lunga su un organismo a zoom 2 (ovunque nel palco, non coperto da pulsanti o riquadri del palco): si apre la scheda
  await p.evaluate(() => { const v = Sim.toWorld(Sim.W / 2, Sim.H / 2); Sim.focus(v.x, v.y); }); await p.waitForTimeout(100); // come una pressione vera: la simulazione si sposta dove si guarda
  const tgt = await p.evaluate(() => { for (let y = 100; y < Sim.H - 100; y += 6) for (let x = 20; x < Sim.W - 20; x += 6) { const v = Sim.toWorld(x, y), h = Sim.pick(v.x, v.y, 2); if (h && h.kind === 'organism') { const i = Sim.inspect(h.ref), s = Sim.toScreen(i.x, i.y), r = document.getElementById('cv').getBoundingClientRect(), top = document.elementFromPoint(r.left + s.x, r.top + s.y); if (top && top.id === 'cv' && s.y > 90 && s.y < Sim.H - 90) return { x: s.x, y: s.y }; } } return null; });
  if (tgt) {
    await p.evaluate(() => { window.__ev = []; document.addEventListener('pointerdown', e => window.__ev.push(e.target.id + (e.isPrimary ? '' : '*')), true); });
    await touch('touchStart', [[box.x + tgt.x, box.y + tgt.y]]); await p.waitForTimeout(600); await touch('touchEnd', []); await p.waitForTimeout(200);
    const sl = await state(), why = await p.evaluate(() => 'pressioni su: ' + window.__ev.join(',') + ', avviso: ' + document.getElementById('toast').textContent);
    check(sl.card && await p.evaluate(() => Sim.selected() !== null), 'pressione lunga a zoom 2: scheda dell\'organismo aperta' + (sl.card ? '' : ' (' + why + ')'));
    await p.evaluate(() => window.onBackButton());
  } else check(false, 'pressione lunga a zoom 2: nessun organismo visibile nel palco');
  if (OUT) await p.screenshot({ path: OUT + '/camera-zoom.png' });

  // le finestre del gioco (scoperte, eventi) si chiudono: qui si prova solo il palco
  const calm = () => p.evaluate(() => { for (let i = 0; i < 5 && !document.getElementById('modal').classList.contains('hidden'); i++) window.onBackButton(); });
  // "◎ Centro": la camera torna a casa e il pulsante sparisce (prima si chiudono scheda e finestre, che coprono il fondo del palco)
  await p.evaluate(() => { for (let i = 0; i < 5; i++) window.onBackButton(); });
  await p.click('#homeBtn', { timeout: 5000 }); await p.waitForTimeout(1500);
  const s5 = await state();
  check(!s5.away && Math.abs(s5.zoom - 1) < 0.01 && !s5.home, '"◎ Centro": di nuovo a casa, zoom 1, pulsante nascosto');

  // rotella del mouse, su un computer: indietro allontana, il punto sotto il puntatore resta fermo
  const d = await b.newPage({ viewport: { width: 900, height: 900 } });
  d.on('pageerror', e => errs.push(e.message));
  await d.goto(URL); await d.waitForTimeout(800);
  await d.evaluate(() => { localStorage.clear(); Game.init(); Game.s.era = 9; Game.s.maxEra = 9; Game.s.seenIntro = 99; for (let i = 0; i < 5; i++) window.onBackButton(); Sim.setEra(9, {}, 31); });
  const db = await d.locator('#cv').boundingBox(), px = db.x + db.width * 0.7, py = db.y + db.height * 0.4;
  const before = await d.evaluate(([x, y]) => Sim.toWorld(x, y), [px - db.x, py - db.y]);
  await d.mouse.move(px, py); await d.mouse.wheel(0, 400); await d.waitForTimeout(300);
  const after = await d.evaluate(([x, y]) => ({ z: Sim.zoom, w: Sim.toWorld(x, y) }), [px - db.x, py - db.y]);
  check(after.z < 0.7 && Math.hypot(after.w.x - before.x, after.w.y - before.y) < 2, 'rotella: zoom 1 → ' + after.z.toFixed(2) + ', punto sotto il puntatore fermo');
  // Da lontano l'habitat non si stacca dal resto del mondo: nella fascia appena dentro il suo bordo e in quella appena
  // fuori, larghe un terzo dell'habitat, la quota di pixel vivaci (croma > 90: organismi, non fondale) è simile.
  // Tolleranza: rapporto tra 1/3 e 3. Prima dei fantasmi fuori era sotto 0,03 (macchie traslucide, mai vivaci) in tutte
  // le ere; con i fantasmi è tra 0,5 e 1,5 (ammassi e tinte diverse dei vivi dentro l'habitat).
  for (const era of [4, 9]) {
    const f = await b.newContext({ ...devices['Pixel 7'] }), q = await f.newPage();
    q.on('pageerror', e => errs.push(e.message));
    await q.goto(URL); await q.waitForTimeout(800);
    await q.evaluate(e => { localStorage.clear(); Game.init(); Game.s.era = e; Game.s.maxEra = e; Game.s.seenIntro = 99; for (let i = 0; i < 5; i++) window.onBackButton(); Sim.configure({ cap: 120, food: 1, mut: 1, size: 1 }); Sim.setEra(e, {}, 31); }, era);
    await q.waitForTimeout(4000);
    for (const z of [0.38, 0.01]) {
      await q.evaluate(z => Sim.zoomAt(Sim.W / 2, Sim.H / 2, z / Sim.zoom), z); await q.waitForTimeout(1500);
      const r = await q.evaluate(async () => { // a casa l'habitat è il rettangolo [0,W]×[0,H] del mondo
        const cv = document.getElementById('cv'), c = cv.getContext('2d'), k = cv.width / Sim.W, a = Sim.toScreen(0, 0), e = Sim.toScreen(Sim.W, Sim.H), d = Math.min(e.x - a.x, e.y - a.y) / 3;
        const inR = (x, y, m) => x > a.x - m && x < e.x + m && y > a.y - m && y < e.y + m, n = { in: 0, out: 0 }, viv = { in: 0, out: 0 };
        for (let i = 0; i < 6; i++) {
          await new Promise(res => setTimeout(res, 250));
          const px = c.getImageData(0, 0, cv.width, cv.height).data;
          for (let y = 0; y < cv.height; y += 2) for (let x = 0; x < cv.width; x += 2) {
            const sx = x / k, sy = y / k, band = inR(sx, sy, 0) ? (inR(sx, sy, -d) ? null : 'in') : inR(sx, sy, d) ? 'out' : null;
            if (!band) continue;
            const j = (y * cv.width + x) * 4; n[band]++;
            if (Math.max(px[j], px[j + 1], px[j + 2]) - Math.min(px[j], px[j + 1], px[j + 2]) > 90) viv[band]++;
          }
        }
        return { z: Sim.zoom, vin: viv.in / n.in, vout: viv.out / n.out };
      });
      const ratio = r.vout / r.vin;
      check(r.vin > 0.005 && ratio > 1 / 3 && ratio < 3, 'zoom ' + r.z.toFixed(2) + ' era ' + era + ': vita uguale dentro e fuori l\'habitat (pixel vivaci ' + (r.vin * 100).toFixed(1) + '% dentro, ' + (r.vout * 100).toFixed(1) + '% fuori)');
    }
    await f.close();
  }
  check(errs.length === 0, 'nessun errore JavaScript' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close();
  console.log(failed ? 'camera: ' + failed + ' verifiche fallite' : 'camera: tutte le verifiche superate');
  process.exit(failed ? 1 : 0);
})();

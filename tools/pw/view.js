// Osservare le ere passate dalla cronologia: arriva all'era 9 col vero pulsante EVOLVI, osserva l'era 3,
// verifica banner, palco, tema, salvataggi e ritorno al presente, poi ricarica e controlla la persistenza.
// Uso: node view.js <url index.html> [cartella screenshot]
const { chromium, devices } = require('playwright');
const [URL, OUT] = [process.argv[2] || 'http://127.0.0.1:8765/index.html', process.argv[3]];

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); });
  let fails = 0;
  const check = (name, ok, info) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); };
  const shot = async name => { if (OUT) await p.screenshot({ path: OUT + '/' + name + '.png' }); };
  // Chiude i modali (scelte comprese) finché non resta nulla di pendente
  const settle = async () => {
    for (let i = 0; i < 40; i++) {
      const el = await p.$('#modal:not(.hidden) .choice, #modal:not(.hidden) .mcard, #modal:not(.hidden) [data-close]');
      if (el) { await el.click(); await p.waitForTimeout(150); continue; }
      const busy = await p.evaluate(() => !!(Game.s.pendingEvent || Game.s.pendingMut));
      if (!busy) return;
      await p.waitForTimeout(150);
    }
  };
  const vars = () => p.evaluate(() => {
    const cs = getComputedStyle(document.documentElement);
    return { bg: cs.getPropertyValue('--bg').trim(), card: cs.getPropertyValue('--card').trim(), meta: document.querySelector('meta[name=theme-color]').content };
  });

  await p.goto(URL);
  await p.waitForTimeout(600);
  await settle();

  // 1. Fino all'era 9 col pulsante EVOLVI, lasciando girare la simulazione in ogni era
  for (let e = 0; e < 9; e++) {
    await p.evaluate(() => { const s = Game.s; s.c = Game.cost0(Game.s.era * 5 + 4) * 10 * 1e6; for (let g = s.era * 5; g < s.era * 5 + 5; g++) Game.buy(g, CFG.ADV_MIN); for (let i = 0; i < 3; i++) Game.buyUp(s.era, i); s.c = Game.cost0(Game.s.era * 5 + 4) * 10 * 50; });
    await p.waitForTimeout(e === 3 ? 4000 : 1200);
    await p.click('#btnAdv');
    await p.waitForTimeout(300);
    await settle();
    if (await p.evaluate(() => Game.s.era) === e) { await p.click('#btnAdv'); await p.waitForTimeout(300); await settle(); }
  }
  await p.waitForTimeout(3000);
  await settle();
  const pre = await p.evaluate(() => ({ era: Game.s.era, snaps: Object.keys(Game.s.simByEra).map(Number).sort((a, b) => a - b), snap3: Game.s.simByEra[3] }));
  check('era 9 raggiunta con EVOLVI', pre.era === 9, pre.era);
  check('istantanee delle ere 0-8 salvate', JSON.stringify(pre.snaps) === JSON.stringify([0, 1, 2, 3, 4, 5, 6, 7, 8]), pre.snaps);
  check('istantanea dell\'era 3 con genoma', !!(pre.snap3 && pre.snap3.mean && pre.snap3.gen >= 0), pre.snap3);
  const v9 = await vars();

  // 2. Cronologia → Osserva l'era 3
  await p.click('[data-tab=time]');
  await p.waitForTimeout(200);
  const btns = await p.evaluate(() => [...document.querySelectorAll('#timeline .tle')].map(el => [...el.querySelectorAll('button')].map(x => x.textContent).join('|')));
  check('ere passate con Osserva + Scheda', btns.slice(0, 9).every(t => t === '👁 Osserva|📖 Scheda'), btns.slice(0, 9));
  check('era attuale con Sei qui + Scheda', btns[9] === '📍 Sei qui|📖 Scheda', btns[9]);
  check('ere bloccate senza pulsanti', btns.slice(10).every(t => t === ''), btns.slice(10));
  await settle(); // un evento può arrivare mentre si guarda la cronologia
  await p.click('#timeline [data-view="3"]');
  await p.waitForTimeout(300);
  const present = await p.evaluate(() => JSON.stringify(Game.s.sim));
  const in3 = await p.evaluate(() => ({
    view: window.viewEra, banner: document.getElementById('viewBar').offsetParent !== null, txt: document.getElementById('viewTxt').textContent,
    want: '🕰️ Stai osservando: ' + ERAS[3].name + ' · ' + FMT.date(ERAS[3].start), st: Sim.stats(), stats: document.getElementById('simStats').textContent,
    head: document.getElementById('eraName').textContent, bonus: Game.simBonus, style3: ERAS[3].style,
  }));
  check('viewEra = 3', in3.view === 3, in3.view);
  check('banner visibile col testo giusto', in3.banner && in3.txt === in3.want, in3.txt);
  check('il palco mostra l\'era 3', in3.st.era === 3 && in3.st.style === in3.style3, { era: in3.st.era, style: in3.st.style });
  check('il palco riparte dall\'istantanea dell\'era 3', in3.st.gen >= pre.snap3.gen && in3.st.gen < JSON.parse(present).gen, [in3.st.gen, pre.snap3.gen]);
  check('statistiche dell\'era 3 senza bonus del presente', /^Popolazione \d+\/\d+ · Gen\. /.test(in3.stats) && !/Bonus vita|Predatori/.test(in3.stats), in3.stats);
  check('intestazione resta sul presente', in3.head === 'Era dei dinosauri', in3.head);
  const v3 = await vars();
  check('tema: --bg diverso fra era 3 ed era 9', v3.bg !== v9.bg && v3.card !== v9.card, { era3: v3.bg, era9: v9.bg });
  check('theme-color segue --bg', v3.meta === v3.bg && v9.meta === v9.bg, [v3.meta, v9.meta]);
  await p.waitForTimeout(1500);
  await shot('view-timeline');
  await p.click('[data-tab=gens]');
  await shot('view-era3');

  // 3. Salvataggio automatico (10 s) e pausa mentre si osserva: s.sim resta il presente, l'era 3 va in simByEra
  const box = await (await p.$('#cv')).boundingBox();
  for (let i = 0; i < 12; i++) await p.touchscreen.tap(box.x + 40 + (i * 53) % (box.width - 80), box.y + 90 + (i * 31) % (box.height - 120));
  await p.waitForTimeout(11000);
  const auto = await p.evaluate(() => { const d = JSON.parse(localStorage.getItem(CFG.SAVE_KEY)); return { live: JSON.stringify(Game.s.sim), saved: JSON.stringify(d.sim), snap3: d.simByEra[3], bonus: Game.simBonus, view: window.viewEra, gen: Sim.stats().gen }; });
  check('ancora in osservazione dopo il salvataggio', auto.view === 3, auto.view);
  check('Game.s.sim non sovrascritto dal salvataggio automatico', auto.live === present && auto.saved === present, { present: present.slice(0, 60), live: auto.live.slice(0, 60) });
  check('il salvataggio aggiorna simByEra[3]', auto.snap3 && auto.snap3.gen >= pre.snap3.gen && JSON.stringify(auto.snap3) !== JSON.stringify(pre.snap3), auto.snap3 && auto.snap3.gen);
  check('Game.simBonus congelato mentre si osserva', auto.bonus === in3.bonus, [in3.bonus, auto.bonus]);
  await p.evaluate(() => window.onAppPause());
  const paused = await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem(CFG.SAVE_KEY)).sim));
  check('Game.s.sim non sovrascritto dalla pausa', paused === present);

  // 4. Torna al presente
  const gen3 = await p.evaluate(() => Sim.stats().gen);
  await p.click('#viewBack');
  await p.waitForTimeout(300);
  const back = await p.evaluate(() => ({
    view: window.viewEra, banner: document.getElementById('viewBar').offsetParent !== null, st: Sim.stats(), sim: Game.s.sim,
    stats: document.getElementById('simStats').textContent, snap3: Game.s.simByEra[3],
  }));
  const v9b = await vars();
  check('viewEra = null', back.view === null, back.view);
  check('banner nascosto', !back.banner);
  check('il palco torna all\'era 9 dal presente salvato', back.st.era === 9 && back.st.gen >= JSON.parse(present).gen, [back.st.era, back.st.gen, JSON.parse(present).gen]);
  // il salvataggio automatico può aver aggiornato il presente nel frattempo: conta che non sia diventato l'era osservata
  { const snap = Object.assign({}, back.snap3); delete snap.t;
    check('Game.s.sim è ancora il presente', back.sim.gen >= JSON.parse(present).gen && JSON.stringify(back.sim) !== JSON.stringify(snap), [back.sim.gen, JSON.parse(present).gen, snap.gen]); }
  check('simByEra[3] conserva l\'evoluzione osservata', back.snap3.gen >= gen3, [back.snap3.gen, gen3]);
  check('statistiche del presente col bonus', /Bonus vita/.test(back.stats), back.stats.split('\n').pop());
  check('tema del presente ripristinato', v9b.bg === v9.bg && v9b.card === v9.card && v9b.meta === v9.bg, [v9b.bg, v9.bg]);

  // 5. Tasto indietro Android: esce dall'osservazione e non chiude l'app
  await p.click('[data-tab=time]');
  await p.click('#timeline [data-view="5"]');
  await p.waitForTimeout(200);
  const bk = await p.evaluate(() => [window.viewEra, window.onBackButton(), window.viewEra]);
  check('indietro esce dall\'osservazione', bk[0] === 5 && bk[1] === true && bk[2] === null, bk);

  // 6. Ricarica: simByEra persiste
  const saved = await p.evaluate(() => { Game.save(); return JSON.stringify(Game.s.simByEra); });
  await p.reload();
  await p.waitForTimeout(800);
  const loaded = await p.evaluate(() => ({ sbe: JSON.stringify(Game.s.simByEra), view: window.viewEra, era: Game.s.era }));
  check('simByEra persiste dopo il ricaricamento', loaded.sbe === saved, { keys: Object.keys(JSON.parse(loaded.sbe)) });
  check('dopo il ricaricamento si riparte dal presente', loaded.view === null && loaded.era === 9, [loaded.view, loaded.era]);

  check('nessun errore JS', errs.length === 0, errs);
  console.log(fails ? 'FAIL: ' + fails + ' controlli falliti' : 'PASS: tutti i controlli');
  await b.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL eccezione', e.message); process.exit(1); });

// Le ere passate vanno avanti mentre non le guardi: un ecosistema lasciato 3 ore fa, osservato dalla
// cronologia, deve essere avanzato (più generazioni), dirlo nel banner e restare leggero da calcolare.
// Uso: node pastera.js <url index.html>
const { chromium, devices } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8765/index.html';

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...devices['Pixel 7'] })).newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  let fails = 0;
  const check = (name, ok, info) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); };
  const closeModals = async () => { for (let i = 0; i < 20; i++) { const c = await p.$('#modal:not(.hidden) .choice, #modal:not(.hidden) .mcard, #modal:not(.hidden) [data-close]'); if (!c) return; await c.click(); await p.waitForTimeout(120); } };

  await p.goto(URL);
  await p.waitForTimeout(500);
  // partita all'era 5 con due ecosistemi passati: uno lasciato 3 ore fa, uno appena lasciato
  await p.evaluate(() => {
    const s = Game.s;
    while (s.era < 5) {
      for (const g of Game.eraGens()) s.owned[g] = Math.max(CFG.ADV_MIN, s.owned[g]);
      Game.advance();
      if (s.pendingEvent) { Game.resolveEvent(0); Game.advance(); }
      if (s.pendingMut) Game.chooseMutation(s.pendingMut[0]);
    }
    s.simByEra[3] = { gen: 5, mean: null, t: Date.now() - 3 * 3600e3 };
    s.simByEra[2] = { gen: 5, mean: null, t: Date.now() - 5e3 };
    Game.save();
  });
  await p.reload();
  await p.waitForTimeout(800);
  await closeModals();
  await p.click('[data-tab="time"]');
  await p.waitForTimeout(200);

  const t0 = Date.now();
  await p.click('[data-view="3"]');
  const ms = Date.now() - t0;
  await p.waitForTimeout(300);
  const old = await p.evaluate(() => ({ txt: document.getElementById('viewTxt').textContent, gen: Sim.state().gen }));
  check('era lasciata 3 ore fa: il banner dice da quanto', /Ultima visita 3/.test(old.txt), old.txt);
  check('era lasciata 3 ore fa: la popolazione è andata avanti di generazioni', old.gen > 5, old.gen);
  check('il recupero resta leggero (< 2,5 s nel browser di test)', ms < 2500, ms);

  await p.click('[data-view="2"]');
  await p.waitForTimeout(300);
  const fresh = await p.evaluate(() => ({ txt: document.getElementById('viewTxt').textContent, t3: Game.s.simByEra[3].t }));
  check('era appena lasciata: nessun "Ultima visita"', !/Ultima visita/.test(fresh.txt), fresh.txt);
  check('uscendo da un\'era osservata la sua ora viene aggiornata', Date.now() - fresh.t3 < 10e3, Date.now() - fresh.t3);

  check('nessun errore JS', !errs.length, errs);
  console.log(fails ? fails + ' controlli FALLITI' : 'PASS: tutti i controlli');
  await b.close();
  process.exit(fails ? 1 : 0);
})();

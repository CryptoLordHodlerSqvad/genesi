// Monkey test dell'interfaccia: clic e tocchi casuali su tutto ciò che è cliccabile, salti di tempo,
// ricariche, tasto indietro Android simulato, osservazione delle ere passate dalla cronologia, pressioni lunghe
// e modalità Studia sul palco, schede dei generatori, pannello ridotto e riaperto.
// Verifica: nessun errore JS, nessun modale senza via d'uscita, HUD, palco, scheda di studio, scoperte e pannello coerenti con lo stato.
// Uso: node monkey.js <url index.html> [secondi] [seme]
const { chromium, devices } = require('playwright');
const [URL, SECS, SEED] = [process.argv[2], +(process.argv[3] || 120), +(process.argv[4] || 7)];
let a = SEED >>> 0;
const R = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };

(async () => {
  // Come la WebView dell'APK (setAllowFileAccessFromFileURLs): da file:// il gioco legge la musica con XHR
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); });
  await p.goto(URL);
  await p.waitForTimeout(500);
  const cdp = await ctx.newCDPSession(p);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const problems = [];
  const t0 = Date.now();
  let actions = 0, views = 0, studied = 0;
  while ((Date.now() - t0) / 1000 < SECS) {
    const r = R();
    try {
      if (R() < 0.5 && await p.$('#btnAdv:not([disabled])') && !(await p.$('#modal:not(.hidden)'))) await p.click('#btnAdv', { timeout: 1000 });
      if (r < 0.05) {
        // cronologia: osserva un'era (passata, attuale o bloccata) oppure torna al presente dal banner
        if (!(await p.$('#modal:not(.hidden)'))) {
          const back = await p.$('#viewBack >> visible=true');
          if (back && R() < 0.4) await back.click({ timeout: 1000 });
          else {
            await p.click('[data-tab=time]', { timeout: 1000 });
            const vb = await p.$$('#timeline [data-view]');
            if (vb.length) await vb[Math.floor(R() * vb.length)].click({ timeout: 1000 });
          }
        }
      } else if (r < 0.38) {
        // clic su un elemento cliccabile visibile a caso (dentro il modale, se aperto)
        await p.evaluate(rr => {
          const modal = !document.getElementById('modal').classList.contains('hidden');
          const els = [...document.querySelectorAll(modal ? '#modal button' : 'button, .gen, .gen .ic, .up, .tle, .chip, .prop, #simStats, #inspDesc')]
            .filter(e => e.offsetParent !== null && !e.disabled && (!/Sì, cancella/.test(e.textContent) || rr < 0.03));
          const el = els[Math.floor(rr * 997) % Math.max(1, els.length)];
          if (el) el.click();
        }, R());
      } else if (r < 0.62) {
        const box = await (await p.$('#cv')).boundingBox();
        await p.touchscreen.tap(box.x + R() * box.width, box.y + R() * box.height);
      } else if (r < 0.68) {
        // pressione lunga sul palco (studia), a volte con un trascinamento che la annulla
        const box = await (await p.$('#cv')).boundingBox(), x = box.x + R() * box.width, y = box.y + R() * box.height;
        await touch('touchStart', x, y);
        if (R() < 0.2) await touch('touchMove', x + 30, y + 30);
        await p.waitForTimeout(300 + R() * 400);
        await touch('touchEnd');
      } else if (r < 0.71) {
        await p.click('#studyBtn', { timeout: 1000 });
      } else if (r < 0.75) {
        // scheda di un generatore dall'icona
        const ics = await p.$$('#genList .gen:not(.locked) .ic >> visible=true');
        if (ics.length) await ics[Math.floor(R() * ics.length)].click({ timeout: 1000 });
      } else if (r < 0.78) {
        // pannello: tocco sulla scheda attiva, sulla maniglia o trascinamento delle schede
        const k = R();
        if (k < 0.4) await p.click('#tabs button.on', { timeout: 1000 });
        else if (k < 0.7) await p.click('#panelBtn', { timeout: 1000 });
        else {
          const tb = await (await p.$('#tabs')).boundingBox(), y0 = tb.y + 10, y1 = y0 + (R() < 0.5 ? 90 : -200);
          await touch('touchStart', tb.x + tb.width / 2, y0);
          for (let i = 1; i <= 4; i++) await touch('touchMove', tb.x + tb.width / 2, y0 + (y1 - y0) * i / 4);
          await touch('touchEnd');
        }
      } else if (r < 0.86) {
        // salto di tempo: soldi per far avanzare la partita senza toccare la logica interna degli eventi
        await p.evaluate(sec => {
          Game.tick(sec);
          const e = Game.s.era;
          for (let g = e * 5; g < e * 5 + 5; g++) for (let k = 0; k < 15; k++) if (!Game.buy(g, 1)) break;
          for (let i = 0; i < 3; i++) Game.buyUp(e, i);
          Game.s.c += Game.cost0(Game.s.era * 5 + 4) * 10 * 1.2;
        }, Math.floor(R() * 3000));
      } else if (r < 0.9) {
        // tasto indietro Android
        const res = await p.evaluate(() => window.onBackButton());
        if (res !== true && res !== false) problems.push('onBackButton ha restituito ' + res);
      } else if (r < 0.93) {
        await p.evaluate(() => { window.onAppPause(); window.onAppResume(); });
      } else if (r < 0.95) {
        await p.reload(); await p.waitForTimeout(400);
      } else {
        await p.waitForTimeout(300);
      }
    } catch (e) { if (!/Timeout|detached|not attached|Target closed|Execution context was destroyed/.test(e.message)) problems.push('azione: ' + e.message.split('\n')[0]); }
    actions++;
    // invarianti osservabili
    const st = await p.evaluate(() => {
      const modalOpen = !document.getElementById('modal').classList.contains('hidden');
      const exits = document.querySelectorAll('#modal:not(.hidden) button').length;
      const s = Game.s;
      return {
        modalOpen, exits, era: s.era, name: document.getElementById('eraName').textContent, expected: ERAS[s.era].name,
        c: s.c, cTxt: document.getElementById('cAmt').textContent, pe: s.pendingEvent, pm: s.pendingMut && s.pendingMut.length,
        view: window.viewEra, banner: document.getElementById('viewBar').offsetParent !== null, stage: Sim.stats().era,
        bannerTxt: document.getElementById('viewTxt').textContent, viewName: window.viewEra === null ? '' : ERAS[window.viewEra].name,
        card: !document.getElementById('insp').classList.contains('hidden'), cardGone: document.getElementById('insp').classList.contains('gone'), selected: Sim.selected() !== null,
        sheet: !document.getElementById('sheet').classList.contains('hidden'), sheetTxt: document.getElementById('sheetBody').textContent.length,
        collapsed: document.getElementById('app').classList.contains('collapsed'), setCollapsed: s.settings.collapsed === true, panel: document.getElementById('panel').offsetParent !== null,
        simH: Sim.H, stageH: document.getElementById('stage').getBoundingClientRect().height,
        // scheda "Nuova scoperta": solo per un generatore davvero scoperto
        discOk: document.getElementById('disc').classList.contains('hidden') || ERAS.some((E, e) => E.gens.some((x, t) => x[1] === document.getElementById('discName').textContent && s.discovered[e * GENS_PER_ERA + t])),
      };
    }).catch(() => null);
    if (!st) continue;
    if (st.view !== null) views++;
    if (st.card) studied++;
    // scheda di studio: finché è aperta l'elemento è selezionato nella simulazione
    // (un elemento appena morto si accorge al prossimo aggiornamento della scheda, al massimo 4 volte al secondo)
    if (st.card && !st.cardGone && !st.selected) {
      await p.waitForTimeout(600);
      const ok = await p.evaluate(() => { const c = document.getElementById('insp'); return c.classList.contains('hidden') || c.classList.contains('gone') || Sim.selected() !== null; });
      if (!ok) problems.push('scheda di studio aperta senza selezione (era ' + st.era + ')');
    }
    if (!st.card && st.selected) problems.push('selezione rimasta nella simulazione a scheda chiusa');
    if (st.sheet && st.sheetTxt < 20) problems.push('foglio informativo aperto ma vuoto');
    if (!st.discOk) problems.push('scheda di scoperta per un generatore non scoperto');
    // pannello: classe, impostazione salvata e dimensione della simulazione coincidono
    if (st.collapsed !== st.setCollapsed || st.collapsed === st.panel) problems.push('pannello incoerente: classe ' + st.collapsed + ', impostazione ' + st.setCollapsed + ', visibile ' + st.panel);
    if (Math.abs(st.simH - st.stageH) > 1) problems.push('simulazione alta ' + st.simH + ' ma palco ' + st.stageH);
    if (st.modalOpen && st.exits === 0) problems.push('modale aperto senza pulsanti (era ' + st.era + ')');
    if (st.name !== st.expected) { await p.waitForTimeout(100); const n2 = await p.evaluate(() => document.getElementById('eraName').textContent === ERAS[Game.s.era].name); if (!n2) problems.push('HUD era "' + st.name + '" ma stato "' + st.expected + '"'); }
    if (!Number.isFinite(st.c) || st.c < 0) problems.push('complessità ' + st.c);
    // osservazione: nel presente niente banner e palco sull'era attuale; nel passato banner e palco sull'era osservata
    if (st.view === null && (st.banner || st.stage !== st.era || st.name !== st.expected)) problems.push('presente incoerente: banner ' + st.banner + ', palco era ' + st.stage + ', HUD "' + st.name + '", stato era ' + st.era);
    if (st.view !== null && (!(st.view >= 0 && st.view < st.era) || !st.banner || st.stage !== st.view || st.bannerTxt.indexOf(st.viewName) < 0)) problems.push('osservazione incoerente: era osservata ' + st.view + ', era ' + st.era + ', banner ' + st.banner + ', palco era ' + st.stage);
    if ((st.pe || st.pm) && !st.modalOpen) { await p.waitForTimeout(300); const ok = await p.evaluate(() => !document.getElementById('modal').classList.contains('hidden')); if (!ok) problems.push('stato pendente (' + (st.pe || 'mutazione') + ') senza modale visibile: possibile blocco'); }
    if (problems.length > 8) break;
  }
  const end = await p.evaluate(() => ({ era: Game.s.era, maxEra: Game.s.maxEra, prest: Game.s.prestiges, won: Game.s.won, viewEra: window.viewEra, snaps: Object.keys(Game.s.simByEra).length }));
  console.log('azioni', actions, 'osservazioni', views, 'con scheda di studio', studied, 'stato finale', JSON.stringify(end));
  console.log('PROBLEMI:', problems.length ? [...new Set(problems)].join('\n') : 'nessuno');
  console.log('ERRORI JS:', errs.length ? [...new Set(errs)].join('\n') : 'nessuno');
  await b.close();
})();

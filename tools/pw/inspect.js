// Interfaccia "studia e scopri": pressione lunga e modalità Studia sugli elementi del palco, scheda dal vivo,
// spiegazione dei tratti, schede dei generatori e dei tratti, nuove scoperte, pannello riducibile, banner dell'era,
// "Riduci lampeggi", 30 fps a riposo, testo ingrandito al 130% e 160%, salvataggio di una versione vecchia.
// Uso: node inspect.js <url index.html (http)> [cartella screenshot]
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const [URL, OUT] = [process.argv[2] || 'http://127.0.0.1:8765/index.html', process.argv[3]];
const OLD_SAVE = fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'save-v1.1.json'), 'utf8');

let fails = 0;
const ERRS = [];   // errori JS di tutte le pagine, stampati se il test si interrompe
const check = (name, ok, info) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); };

// Ingrandimento del testo come l'impostazione "dimensione carattere" di Android nella WebView:
// moltiplica ogni font-size in px del foglio di stile e la dimensione di base, senza toccare le misure dei riquadri.
const textScale = k => `addEventListener('DOMContentLoaded', () => {
  for (const sh of document.styleSheets) for (const r of sh.cssRules) if (r.style && /px$/.test(r.style.fontSize)) r.style.fontSize = parseFloat(r.style.fontSize) * ${k} + 'px';
  document.documentElement.style.fontSize = 16 * ${k} + 'px';
});`;

async function open(b, { scale, save } = {}) {
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  if (scale) await ctx.addInitScript(textScale(scale));
  // il salvataggio va scritto prima che parta il gioco (una pagina che si chiude salva il proprio stato), una volta sola
  if (save) await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('genesi_save_v1', s); } }, save);
  const p = await ctx.newPage();
  p.errs = [];
  p.on('pageerror', e => { p.errs.push('PAGEERR ' + e.message); ERRS.push(e.stack || e.message); });
  p.on('console', m => { if (m.type() === 'error') { p.errs.push('console ' + m.text()); ERRS.push(m.text()); } });
  await p.goto(URL);
  await p.waitForTimeout(700);
  p.cdp = await ctx.newCDPSession(p);
  return p;
}
const touch = (p, type, x, y) => p.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
async function longPress(p, x, y) { await touch(p, 'touchStart', x, y); await p.waitForTimeout(650); await touch(p, 'touchEnd'); await p.waitForTimeout(150); }
async function drag(p, x, y0, y1) {
  await touch(p, 'touchStart', x, y0);
  for (let i = 1; i <= 6; i++) { await touch(p, 'touchMove', x, y0 + (y1 - y0) * i / 6); await p.waitForTimeout(16); }
  await touch(p, 'touchEnd'); await p.waitForTimeout(250);
}
// Chiude i modali (scelte comprese) finché non resta nulla di pendente
async function settle(p) {
  for (let i = 0; i < 30; i++) {
    const el = await p.$('#modal:not(.hidden) .choice, #modal:not(.hidden) .mcard, #modal:not(.hidden) [data-close]');
    if (el) { await el.click(); await p.waitForTimeout(150); continue; }
    if (!(await p.evaluate(() => !!(Game.s.pendingEvent || Game.s.pendingMut)))) return;
    await p.waitForTimeout(150);
  }
}
// Punti del palco lontani dai riquadri sovrapposti: il dito ha una superficie e Chrome assegna il tocco al riquadro vicino
const SAFE = `const cv = document.getElementById('cv'), b = cv.getBoundingClientRect();
  const free = (x, y) => [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]].every(([dx, dy]) => document.elementFromPoint(b.left + x + dx, b.top + y + dy) === cv);`;
const need = (v, what) => { if (!v) throw new Error('nessun ' + what + ' libero sul palco'); return v; };
// Un elemento del gruppo CODEX `group` sul palco: coordinate dello schermo e nome della scheda attesa.
// Fra gli organismi sceglie il più robusto (grande, sazio, giovane), che difficilmente muore durante il test.
const findTarget = async (p, group) => need(await p.evaluate(new Function('g', SAFE + `
  const rel = (i, k) => { const r = i.props.find(q => q.key === k); return r ? r.rel : 0; };
  let best = null;
  for (let y = 30; y < b.height - 20; y += 14) for (let x = 20; x < b.width - 20; x += 14) {
    const h = Sim.pick(x, y, 7);
    if (!h || h.codexKey[0] !== g) continue;
    const i = Sim.inspect(h.ref);
    if (!i || !free(i.x, i.y)) continue;
    const score = rel(i, 'size') + rel(i, 'energy') - rel(i, 'age');
    if (!best || score > best.score) best = { score, ref: h.ref };
  }
  if (!best) return null;
  const i = Sim.inspect(best.ref);
  return { x: b.left + i.x, y: b.top + i.y, name: Sim.pick(i.x, i.y).codexKey.reduce((o, k) => o[k], CODEX.entities).name };`), group), group);
// Un punto qualsiasi del palco libero da riquadri (cercato dal basso: in alto può esserci la scheda di una scoperta)
const safeSpot = async p => need(await p.evaluate(new Function(SAFE + `
  for (let y = b.height - 30; y > 30; y -= 8) for (let x = b.width - 30; x > 20; x -= 8) if (free(x, y)) return { x: b.left + x, y: b.top + y };
  return null;`)), 'punto');
// Un punto dove Sim.pick (raggio 24 della UI, più margine) non trova nulla
const emptySpot = async p => need(await p.evaluate(new Function(SAFE + `
  for (let y = 30; y < b.height - 20; y += 8) for (let x = 20; x < b.width - 20; x += 8)
    if (!Sim.pick(x, y, 28) && free(x, y)) return { x: b.left + x, y: b.top + y };
  return null;`)), 'spazio vuoto');
const card = p => p.evaluate(() => {
  const el = document.getElementById('insp');
  return {
    open: !el.classList.contains('hidden'), name: document.getElementById('inspName').textContent,
    rows: [...el.querySelectorAll('.prop')].map(r => [r.dataset.k, r.children[1].textContent, r.children[2].firstChild.style.width]),
    modal: !document.getElementById('modal').classList.contains('hidden'), selected: Sim.selected() !== null,
  };
});
// Se l'organismo studiato è morto (l'ecosistema è vero), se ne studia un altro: i passi seguenti vogliono una scheda viva
async function liveCard(p) {
  const ok = await p.evaluate(() => { const el = document.getElementById('insp'); return !el.classList.contains('hidden') && !el.classList.contains('gone'); });
  if (!ok) { const t = await findTarget(p, 'organism'); await longPress(p, t.x, t.y); }
}
const shot = async (p, name) => { if (OUT) await p.screenshot({ path: OUT + '/' + name + '.png' }); };
const stageH = p => p.evaluate(() => document.getElementById('stage').getBoundingClientRect().height);

(async () => {
  const b = await chromium.launch();

  // ---------- 1. salvataggio di una versione rilasciata (v1.1, era 7, senza le nuove impostazioni) ----------
  let p = await open(b, { save: OLD_SAVE });
  await settle(p);
  const boot = await p.evaluate(() => ({ era: Game.s.era, style: ERAS[Game.s.era].style, collapsed: document.getElementById('app').classList.contains('collapsed'), calm: document.documentElement.classList.contains('calm'), keys: Object.keys(Game.s.settings).sort() }));
  check('salvataggio v1.1 caricato nell\'era 7 (creature)', boot.era === 7 && boot.style === 'creature', boot);
  check('salvataggio senza le nuove voci: pannello aperto, lampeggi attivi, impostazioni non toccate', !boot.collapsed && !boot.calm && boot.keys.join() === 'buy,sound,vib', boot.keys);
  const oldDisc = await p.evaluate(() => ({ card: !document.getElementById('disc').classList.contains('hidden'), n: Object.keys(Game.s.discovered).length, owned: Game.s.owned.filter(n => n > 0).length }));
  check('salvataggio v1.1: i generatori posseduti contano già come scoperti, nessuna scheda all\'avvio', !oldDisc.card && oldDisc.n === oldDisc.owned && oldDisc.n > 0, oldDisc);
  await p.waitForTimeout(1500);

  // ---------- 2. pressione lunga su un organismo ----------
  let t = await findTarget(p, 'organism');
  check('trovato un organismo sul palco', !!t, t);
  const taps0 = await p.evaluate(() => Game.s.stats.taps);
  await longPress(p, t.x, t.y);
  let c = await card(p);
  check('pressione lunga: scheda aperta col nome CODEX', c.open && c.name === t.name, { card: c.name, atteso: t.name });
  check('pressione lunga: almeno 3 proprietà con valore e barra', c.rows.length >= 3 && c.rows.every(r => r[1] && /%$/.test(r[2])), c.rows);
  check('pressione lunga: nessun tocco contato, elemento selezionato nella simulazione', (await p.evaluate(() => Game.s.stats.taps)) === taps0 && c.selected);
  check('ogni proprietà ha la sua spiegazione in CODEX.traits', await p.evaluate(() => [...document.querySelectorAll('#inspProps .prop')].every(r => CODEX.traits[r.dataset.k] && CODEX.traits[r.dataset.k].desc)));
  await p.waitForTimeout(1600);
  const c2 = await card(p);
  check('valori aggiornati dal vivo', c2.open && JSON.stringify(c2.rows) !== JSON.stringify(c.rows), c2.rows.map(r => r[1]));
  check('nessun modale durante lo studio', !c.modal && !c2.modal);
  await shot(p, 'inspect-card');

  // spiegazione di un tratto: si apre sotto la riga e si richiude
  await liveCard(p);
  await p.click('#inspProps .prop >> nth=0');
  await p.waitForFunction(() => { const x = document.querySelector('#inspProps .trait'); return x && x.offsetHeight; }, null, { timeout: 3000 }).catch(() => {});
  const tr = await p.evaluate(() => { const r = document.querySelector('#inspProps .prop'), x = document.querySelector('#inspProps .trait'); return { k: r.dataset.k, txt: x && x.textContent, want: CODEX.traits[r.dataset.k].desc, on: r.classList.contains('on'), vis: !!(x && x.offsetHeight) }; });
  check('tocco su una proprietà: spiegazione CODEX visibile', tr.vis && tr.txt === tr.want && tr.on, tr.k);
  await shot(p, 'inspect-trait');
  await p.click('#inspProps .prop >> nth=0');
  await p.waitForFunction(() => !document.querySelector('#inspProps .trait'), null, { timeout: 3000 }).catch(() => {});
  check('secondo tocco: spiegazione chiusa', await p.evaluate(() => !document.querySelector('#inspProps .trait')));

  // descrizione: una scheda appena aperta mostra due righe, un tocco la apre tutta
  { const t = await findTarget(p, 'organism'); await longPress(p, t.x, t.y); }
  const d0 = await p.evaluate(() => { const d = document.getElementById('inspDesc'); return { h: d.offsetHeight, lh: parseFloat(getComputedStyle(d).lineHeight), more: d.classList.contains('more') }; });
  await p.click('#inspDesc');
  const d1 = await p.evaluate(() => document.getElementById('inspDesc').offsetHeight);
  check('descrizione su due righe, un tocco la mostra tutta', d0.h <= d0.lh * 2 + 1 && d0.more && d1 > d0.h, { prima: d0.h, dopo: d1 });

  // il palco resta giocabile con la scheda aperta
  await liveCard(p);
  const e1 = await safeSpot(p);
  const tapsA = await p.evaluate(() => Game.s.stats.taps);
  await p.touchscreen.tap(e1.x, e1.y); await p.waitForTimeout(150);
  check('con la scheda aperta un tocco veloce genera ancora complessità', (await p.evaluate(() => Game.s.stats.taps)) === tapsA + 1 && (await card(p)).open);
  check('tasto indietro: chiude la scheda', await p.evaluate(() => window.onBackButton() === true && document.getElementById('insp').classList.contains('hidden') && Sim.selected() === null));

  // elemento scomparso (Sim.inspect → null, sostituito solo qui nel test): messaggio, poi la scheda svanisce
  t = await findTarget(p, 'organism');
  await longPress(p, t.x, t.y);
  await p.evaluate(() => { window.__inspect = Sim.inspect; Sim.inspect = () => null; });
  await p.waitForTimeout(500);
  const gone = await p.evaluate(() => ({ txt: document.getElementById('inspGone').textContent, vis: !document.getElementById('inspGone').classList.contains('hidden'), sel: Sim.selected() }));
  check('elemento scomparso: "Non c\'è più" e selezione tolta', gone.vis && /^Non c'è più/.test(gone.txt) && gone.sel === null, gone.txt);
  await p.waitForTimeout(3000);
  check('elemento scomparso: la scheda si chiude da sola', (await card(p)).open === false);
  await p.evaluate(() => { Sim.inspect = window.__inspect; });

  // trascinare giù la maniglia chiude la scheda
  t = await findTarget(p, 'organism');
  await longPress(p, t.x, t.y);
  const hb = await (await p.$('#inspHead')).boundingBox();
  await drag(p, hb.x + hb.width / 2, hb.y + 8, hb.y + 90);
  check('trascinamento verso il basso: scheda chiusa', !(await card(p)).open);

  // ---------- 3. modalità Studia (lo spazio vuoto si prova nell'era 0, qui il cibo copre tutto il palco) ----------
  await p.click('#studyBtn');
  check('Studia attivo', await p.evaluate(() => document.getElementById('studyBtn').classList.contains('on')));
  t = await findTarget(p, 'organism');
  const tapsS = await p.evaluate(() => Game.s.stats.taps);
  await p.touchscreen.tap(t.x, t.y); await p.waitForTimeout(200);
  c = await card(p);
  check('Studia: un tocco apre la scheda senza generare complessità', c.open && c.name === t.name && (await p.evaluate(() => Game.s.stats.taps)) === tapsS, c.name);
  await p.click('#studyBtn');
  await p.evaluate(() => window.onBackButton());
  const e2 = await safeSpot(p), tapsQ = await p.evaluate(() => Game.s.stats.taps);
  await p.touchscreen.tap(e2.x, e2.y); await p.waitForTimeout(200);
  check('Studia spento: il tocco veloce genera complessità', (await p.evaluate(() => Game.s.stats.taps)) === tapsQ + 1 && !(await card(p)).open);

  // ---------- 4. schede dei generatori e dei tratti ----------
  await p.evaluate(() => { Game.s.c = 1e300; });
  await p.click('#genList .gen:not(.locked) .ic >> visible=true');
  await p.waitForTimeout(200);
  const gs = await p.evaluate(() => {
    const nm = document.querySelector('#sheetBody h3').textContent;
    let key = null; ERAS.forEach(E => E.gens.forEach((g, t) => { if (g[1] === nm) key = E.id + '-' + t; }));
    const txt = document.getElementById('sheetBody').textContent;
    return { vis: !document.getElementById('sheet').classList.contains('hidden'), key, fact: txt.indexOf(CODEX.gens[key].fact) >= 0, info: txt.indexOf(CODEX.gens[key].info) >= 0, stats: document.querySelectorAll('#genStats .stat').length, owned: Game.s.owned.reduce((a, b) => a + b, 0) };
  });
  check('icona del generatore: scheda con info e "Lo sapevi?" dal CODEX', gs.vis && gs.fact && gs.info && gs.stats === 4, gs.key);
  check('la scheda del generatore non apre un modale né compra', !(await p.evaluate(() => !document.getElementById('modal').classList.contains('hidden'))) && (await p.evaluate(() => Game.s.owned.reduce((a, b) => a + b, 0))) === gs.owned);
  await shot(p, 'inspect-gen-sheet');
  check('tasto indietro: chiude il foglio', await p.evaluate(() => window.onBackButton() === true && document.getElementById('sheet').classList.contains('hidden')));
  await p.click('#genList .gen.can .mid >> visible=true');
  check('il resto della riga compra come prima', (await p.evaluate(() => Game.s.owned.reduce((a, b) => a + b, 0))) > gs.owned);
  await p.click('[data-tab=ups]');
  await p.click('#upList [data-mut] >> nth=0');
  const ms = await p.evaluate(() => { const id = document.querySelector('#upList [data-mut]').dataset.mut; return document.getElementById('sheetBody').textContent.indexOf(MUTATIONS.find(m => m.id === id).desc) >= 0; });
  check('tocco su un tratto ereditato: ne mostra la descrizione', ms);
  await p.click('#sheetX');
  await p.click('#upList [data-owned] >> nth=0');
  check('tocco su un adattamento acquisito: ne mostra la descrizione', await p.evaluate(() => { const [e, i] = document.querySelector('#upList [data-owned]').dataset.owned.split('-'); return document.getElementById('sheetBody').textContent.indexOf(ERAS[e].ups[i].desc) >= 0; }));
  await p.click('#sheetX');
  await p.click('[data-tab=gens]');

  // ---------- 5. pannello riducibile ----------
  const h0 = await stageH(p);
  await p.click('[data-tab=gens]'); await p.waitForTimeout(150);
  const col = await p.evaluate(() => ({ c: document.getElementById('app').classList.contains('collapsed'), panel: document.getElementById('panel').offsetParent !== null, adv: document.getElementById('advance').offsetHeight > 0, tabs: document.getElementById('tabs').offsetHeight > 0, cv: document.getElementById('cv').height / document.getElementById('cv').getBoundingClientRect().height, simH: Sim.H, st: document.getElementById('stage').getBoundingClientRect().height }));
  const h1 = await stageH(p);
  check('tocco sulla scheda attiva: pannello ridotto, restano EVOLVI e schede', col.c && !col.panel && col.adv && col.tabs);
  check('pannello ridotto: il palco cresce', h1 > h0 + 150, [h0, h1]);
  check('pannello ridotto: la simulazione usa tutta l\'altezza', Math.abs(col.simH - col.st) < 1, [col.simH, col.st]);
  await shot(p, 'inspect-collapsed');
  await p.evaluate(() => window.onAppPause());
  await p.reload(); await p.waitForTimeout(700); await settle(p);
  check('stato del pannello ricordato dopo il riavvio', await p.evaluate(() => Game.s.settings.collapsed === true && document.getElementById('app').classList.contains('collapsed')));
  await p.click('#panelBtn'); await p.waitForTimeout(150);
  check('maniglia: pannello di nuovo aperto', Math.abs((await stageH(p)) - h0) < 2, [await stageH(p), h0]);
  const tb = await (await p.$('#tabs')).boundingBox();
  await drag(p, tb.x + tb.width / 2, tb.y + 10, tb.y + 90);
  check('trascinare giù le schede riduce il pannello', await p.evaluate(() => document.getElementById('app').classList.contains('collapsed')));
  await drag(p, tb.x + tb.width / 2, (await (await p.$('#tabs')).boundingBox()).y + 10, 300);
  check('trascinare su le schede riapre il pannello', await p.evaluate(() => !document.getElementById('app').classList.contains('collapsed')));

  // ---------- 6. 30 fps a riposo, ogni fotogramma durante il gioco ----------
  // Si misura la decisione del ciclo, non la velocità del disegno: durante la misura Sim.draw conta senza disegnare, così il browser
  // può offrire 60 fotogrammi al secondo anche su una macchina lenta. Orologio del fotogramma (document.timeline).
  await p.evaluate(() => {
    const w = window.__fr = { draws: [], ticks: 0, draw: Sim.draw };
    Sim.draw = () => { w.draws.push(document.timeline.currentTime); };
    (function tick() { w.ticks++; requestAnimationFrame(tick); })();
  });
  const sample = async ms => {
    const a = await p.evaluate(() => [window.__fr.draws.length, window.__fr.ticks]);
    await p.waitForTimeout(ms);
    return p.evaluate(([d0, t0]) => { const d = window.__fr.draws.slice(d0); return { fps: d.length, ticks: window.__fr.ticks - t0, minGap: Math.min.apply(null, d.slice(1).map((t, i) => t - d[i])) }; }, a);
  };
  await p.waitForTimeout(6000);
  const idle = await sample(2000);
  const e4 = await safeSpot(p);
  await p.touchscreen.tap(e4.x, e4.y);
  const active = await sample(1000);
  check('a riposo da 5 s: fra due fotogrammi disegnati almeno 1/30 di secondo', idle.minGap >= 30.5, idle);
  check('dopo un tocco: disegnato ogni fotogramma offerto dal browser', active.fps >= active.ticks - 2, active);
  check('la limitazione a riposo salta davvero fotogrammi (il browser ne offriva di più)', idle.ticks > idle.fps * 1.5 && active.minGap < 25, { idle: idle.ticks + ' offerti / ' + idle.fps + ' disegnati', attivo: active.minGap });
  await p.evaluate(() => { Sim.draw = window.__fr.draw; });
  check('nessun errore JS (salvataggio v1.1)', p.errs.length === 0, p.errs);
  await p.context().close();

  // ---------- 7. partita nuova: benvenuto modale, banner dell'era non bloccante, lampeggi ----------
  p = await open(b);
  check('primo avvio: prima la presentazione a schermo intero', await p.evaluate(() => !!document.getElementById('introVid') && document.getElementById('modal').classList.contains('film')));
  await p.click('#introSkip'); await p.waitForTimeout(200);
  check('primo avvio: dopo la presentazione, benvenuto in un modale', await p.evaluate(() => !document.getElementById('modal').classList.contains('hidden') && /GENESI/.test(document.getElementById('modalCard').textContent)));
  await p.click('#modal [data-close]'); await p.waitForTimeout(200);
  const bn = await p.evaluate(() => ({ b: !document.getElementById('eraBanner').classList.contains('hidden'), txt: document.getElementById('eraBannerTxt').textContent, want: ERAS[0].name, m: !document.getElementById('modal').classList.contains('hidden') }));
  check('intro dell\'era: banner sul palco, nessun modale', bn.b && bn.txt.indexOf(bn.want) === 0 && !bn.m, bn.txt);
  await p.click('#eraRead');
  check('"Leggi" apre la scheda dell\'era', await p.evaluate(() => document.getElementById('eraBanner').classList.contains('hidden') && document.getElementById('sheetBody').textContent.indexOf(ERAS[0].fact) >= 0));
  await p.click('#sheetX');
  await p.click('#studyBtn');
  t = await findTarget(p, 'atom');
  await p.touchscreen.tap(t.x, t.y); await p.waitForTimeout(200);
  c = await card(p);
  check('Studia nell\'era 0: un tocco su un atomo apre la sua scheda', c.open && c.name === t.name, c.name);
  const e3 = await emptySpot(p);
  await p.touchscreen.tap(e3.x, e3.y); await p.waitForTimeout(200);
  check('Studia: un tocco nel vuoto chiude la scheda', !(await card(p)).open);
  const e5 = await emptySpot(p), tapsE = await p.evaluate(() => Game.s.stats.taps);   // gli atomi si muovono: punto vuoto ricalcolato
  await p.touchscreen.tap(e5.x, e5.y); await p.waitForTimeout(200);
  check('Studia a scheda chiusa: un tocco nel vuoto è un tocco normale (cattura anche le comete)', (await p.evaluate(() => Game.s.stats.taps)) === tapsE + 1 && !(await card(p)).open);
  await p.click('#studyBtn');
  await p.evaluate(() => { let n = 0; document.getElementById('flash').addEventListener('animationstart', () => n++); window.__flashes = () => n; });
  // EVOLVI premuto n volte di fila (lo stato del pulsante è quello che refresh imposterebbe al fotogramma successivo)
  const advance = n => p.evaluate(k => {
    for (let i = 0; i < k; i++) {
      const s = Game.s, btn = document.getElementById('btnAdv');
      for (const g of Game.eraGens()) s.owned[g] = Math.max(CFG.ADV_MIN, s.owned[g]); btn.disabled = !Game.canAdvance(); btn.click();
      if (s.pendingMut) Game.chooseMutation(s.pendingMut[0]);
    }
    return Game.s.era;
  }, n);
  const era1 = await advance(1); await p.waitForFunction(() => window.__flashes() >= 1, null, { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(400);
  check('nuova era: bagliore del palco', era1 === 1 && (await p.evaluate(() => window.__flashes())) === 1);
  // l'evento animationstart arriva al fotogramma dopo il cambio d'era: si aspetta il secondo bagliore, poi si verifica che non ne arrivi un terzo
  const era3 = await advance(2);
  await p.waitForFunction(() => window.__flashes() >= 2, null, { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(300);
  check('due ere di fila in meno di 1/3 s: un solo bagliore (max 3 al secondo)', era3 === 3 && (await p.evaluate(() => window.__flashes())) === 2, await p.evaluate(() => [window.__flashes(), Game.s.era]));
  await settle(p);
  await p.click('[data-tab=more]');
  await p.click('[data-set=reduceFlash]');
  await p.waitForTimeout(500);
  await advance(1); await p.waitForTimeout(300); await settle(p);   // era 3 → estinzione (esito "large") → era 4
  const calm = await p.evaluate(() => { const s = Game.s; for (const g of Game.eraGens()) s.owned[g] = Math.max(CFG.ADV_MIN, s.owned[g]); return { era: s.era, cls: document.documentElement.classList.contains('calm'), set: Game.s.settings.reduceFlash, f: window.__flashes() }; });
  await p.waitForTimeout(200);
  const glow = await p.evaluate(() => getComputedStyle(document.getElementById('btnAdv')).animationName);
  check('"Riduci lampeggi": niente bagliori né pulsazioni', calm.era === 4 && calm.cls && calm.set === true && calm.f === 2 && glow === 'none', { calm, glow });
  check('nessun errore JS (partita nuova)', p.errs.length === 0, p.errs);
  await p.context().close();

  // ---------- 8. testo ingrandito dalle impostazioni del telefono ----------
  for (const k of [1.3, 1.6]) {
    p = await open(b, { scale: k, save: OLD_SAVE });
    await settle(p);
    await p.waitForTimeout(1200);
    const L = await p.evaluate(() => {
      const W = innerWidth, out = [];
      const sel = '#top *, #stageTop *, #advance *, #tabs *, #panel .gen, #panel .gen *, .buyRow *';
      document.querySelectorAll(sel).forEach(el => { const r = el.getBoundingClientRect(); if (r.width && (r.right > W + 0.5 || r.left < -0.5)) out.push((el.id || el.className || el.tagName) + ' ' + Math.round(r.left) + '..' + Math.round(r.right)); });
      const clipped = [...document.querySelectorAll('#tabs button, #btnAdv, #viewBack, #studyBtn, .buyRow button')].filter(el => el.offsetParent && el.scrollWidth > el.clientWidth + 1).map(el => el.textContent.trim());
      const bar = document.getElementById('advBar').getBoundingClientRect(), txt = document.getElementById('advText').getBoundingClientRect();
      return { scroll: document.documentElement.scrollWidth <= W, out, clipped, advFits: txt.top >= bar.top - 0.5 && txt.bottom <= bar.bottom + 0.5, stage: document.getElementById('stage').getBoundingClientRect().height, panel: document.getElementById('panel').getBoundingClientRect().height, body: document.body.scrollHeight <= innerHeight + 1 };
    });
    check('testo ' + k * 100 + '%: niente esce dallo schermo', L.scroll && L.out.length === 0 && L.body, L.out.slice(0, 5));
    check('testo ' + k * 100 + '%: etichette e pulsanti non tagliati', L.clipped.length === 0, L.clipped);
    check('testo ' + k * 100 + '%: barra di avanzamento contiene il testo', L.advFits);
    check('testo ' + k * 100 + '%: palco e pannello restano usabili', L.stage >= 150 && L.panel >= 110, { stage: L.stage, panel: L.panel });
    t = await findTarget(p, 'organism');
    await longPress(p, t.x, t.y);
    const ins = await p.evaluate(() => { const s = document.getElementById('stage').getBoundingClientRect(), r = document.getElementById('insp').getBoundingClientRect(); return { open: !document.getElementById('insp').classList.contains('hidden'), inside: r.top >= s.top && r.bottom <= s.bottom + 0.5 && r.right <= s.right }; });
    check('testo ' + k * 100 + '%: la scheda di studio sta dentro il palco', ins.open && ins.inside, ins);
    await shot(p, 'inspect-text' + Math.round(k * 100));
    check('nessun errore JS (testo ' + k * 100 + '%)', p.errs.length === 0, p.errs);
    await p.context().close();
  }

  // ---------- 9. nuove scoperte: il primo acquisto di sempre di ogni generatore ----------
  p = await open(b);
  // partita nuova: prima la presentazione (Salta), poi il benvenuto
  for (let i = 0; i < 2; i++) { await p.click('#modal [data-close]'); await p.waitForTimeout(200); }
  const disc = () => p.evaluate(() => ({
    vis: !document.getElementById('disc').classList.contains('hidden'), name: document.getElementById('discName').textContent,
    info: document.getElementById('discInfo').textContent, fact: document.getElementById('discFact').textContent,
    n: Object.keys(Game.s.discovered).length, modal: !document.getElementById('modal').classList.contains('hidden'),
  }));
  const codexOf = g => p.evaluate(g => { const E = ERAS[Game.eraOf(g)], t = Game.tierOf(g); return { name: E.gens[t][1], info: CODEX.gens[E.id + '-' + t].info, fact: CODEX.gens[E.id + '-' + t].fact }; }, g);
  const buyRow = () => p.click('#genList .gen:not(.locked) .mid >> nth=-1');   // la riga più in basso: il primo generatore dell'era
  let d = await disc();
  check('partita nuova: nessuna scoperta', !d.vis && d.n === 0);
  await p.evaluate(() => { Game.s.c = 1e9; });
  await buyRow(); await p.waitForTimeout(250);
  d = await disc(); let want = await codexOf(0);
  check('primo acquisto: "Nuova scoperta" con nome, info e curiosità del CODEX, senza modale', d.vis && d.name === want.name && d.info === want.info && d.fact === want.fact && !d.modal, d.name);
  await shot(p, 'discovery-card');
  const sp = await safeSpot(p), tapsD = await p.evaluate(() => Game.s.stats.taps), own0 = await p.evaluate(() => Game.s.owned[0]);
  await p.touchscreen.tap(sp.x, sp.y); await p.waitForTimeout(150);
  await buyRow(); await p.waitForTimeout(150);
  d = await disc();
  check('con la scheda visibile palco ed elenco restano usabili', (await p.evaluate(() => Game.s.stats.taps)) === tapsD + 1 && (await p.evaluate(() => Game.s.owned[0])) > own0 && d.vis && d.name === want.name);
  await p.click('#studyBtn');
  const studyOn = await p.evaluate(() => document.getElementById('studyBtn').classList.contains('on'));
  await p.click('#studyBtn');
  check('con la scheda visibile i comandi in alto (Studia, barre) restano toccabili', studyOn && (await disc()).vis);
  await p.click('#discX'); await p.waitForTimeout(150);
  await buyRow(); await p.waitForTimeout(250);
  check('secondo acquisto dello stesso generatore: nessuna nuova scheda', !(await disc()).vis);
  await p.click('[data-tab=time]');
  check('contatore in Cronologia: Scoperte 1/75', (await p.textContent('#discN')) === '1/75', await p.textContent('#discN'));
  await p.click('[data-tab=gens]');

  // più scoperte insieme: una alla volta, nell'ordine; "Approfondisci" apre la scheda del generatore
  await p.evaluate(() => { Game.s.c = 1e30; Game.buy(0, CFG.UNLOCK); Game.buy(1, CFG.UNLOCK); Game.buy(2, 1); });
  await p.waitForTimeout(200);
  const q1 = (await disc()).name;
  await p.click('#discX'); await p.waitForTimeout(150);
  const q2 = await disc();
  check('due scoperte insieme: mostrate una alla volta', q1 === (await codexOf(1)).name && q2.vis && q2.name === (await codexOf(2)).name, [q1, q2.name]);
  await p.click('#discMore'); await p.waitForTimeout(200);
  const more = await p.evaluate(f => ({ card: !document.getElementById('disc').classList.contains('hidden'), sheet: document.getElementById('sheetBody').textContent.indexOf(f) >= 0 }), (await codexOf(2)).fact);
  check('"Approfondisci" chiude la scoperta e apre la scheda del generatore', !more.card && more.sheet);
  await p.click('#sheetX');

  // si chiude da sola dopo 10 s, ma non se il giocatore l'ha toccata
  await p.evaluate(() => { Game.s.c = 1e30; Game.buy(2, CFG.UNLOCK - 1); Game.buy(3, 1); });   // i traguardi alti costano molto: punti in abbondanza
  await p.waitForTimeout(300);
  const shown3 = (await disc()).vis;   // la scheda deve essere comparsa, altrimenti "si chiude" sarebbe vero per nulla
  await p.waitForTimeout(10300);
  check('senza tocchi la scheda si chiude da sola dopo ~10 s', shown3 && !(await disc()).vis, { comparsa: shown3 });
  await p.evaluate(() => { Game.s.c = 1e30; Game.buy(3, CFG.UNLOCK - 1); Game.buy(4, 1); });
  await p.waitForTimeout(300);
  const hd = await (await p.$('#discInfo')).boundingBox();
  await p.touchscreen.tap(hd.x + 20, hd.y + 6);
  await p.waitForTimeout(11000);
  check('toccata, la scheda resta aperta', (await disc()).vis);
  check('tasto indietro: non tocca la scoperta (è un avviso, come un toast)', await p.evaluate(() => window.onBackButton() === false && !document.getElementById('disc').classList.contains('hidden')));
  await p.click('#discX');

  // elenco delle scoperte dalla Cronologia
  await p.click('[data-tab=time]');
  check('contatore: Scoperte 5/75', (await p.textContent('#discN')) === '5/75', await p.textContent('#discN'));
  await p.click('#discBtn'); await p.waitForTimeout(150);
  const list = await p.evaluate(() => ({ known: document.querySelectorAll('#sheetBody [data-gen]').length, hidden: document.querySelectorAll('#sheetBody .chip.locked').length }));
  check('elenco: 5 scoperte apribili e 70 ancora nascoste', list.known === 5 && list.hidden === 70, list);
  await p.click('#sheetBody [data-gen] >> nth=0');
  check('dall\'elenco si apre la scheda del generatore', await p.evaluate(f => document.getElementById('sheetBody').textContent.indexOf(f) >= 0, (await codexOf(0)).fact));
  await shot(p, 'discovery-list');
  await p.click('#sheetX');

  // dopo una Nuova Genesi i generatori già scoperti non mostrano di nuovo la scheda
  await p.evaluate(() => { Game.s.maxEra = 6; });
  await p.click('[data-tab=more]');
  await p.click('#bPrest'); await p.click('#pGo'); await p.waitForTimeout(300);
  await settle(p);
  await p.click('[data-tab=gens]');
  await p.evaluate(() => { Game.s.c = 1e9; });
  await buyRow(); await p.waitForTimeout(250);
  const post = await p.evaluate(() => ({ prest: Game.s.prestiges, owned: Game.s.owned[0], n: Object.keys(Game.s.discovered).length }));
  check('dopo la Nuova Genesi: nessuna scheda per un generatore già scoperto', post.prest === 1 && post.owned > 0 && post.n === 5 && !(await disc()).vis, post);
  // la "i" accanto ad Acquista spiega i pulsanti e i traguardi, senza cambiare la modalità di acquisto
  const mode = await p.evaluate(() => Game.s.settings.buy);
  await p.click('#buyInfo'); await p.waitForTimeout(150);
  const bi = await p.evaluate(() => ({ vis: !document.getElementById('sheet').classList.contains('hidden'), rows: document.querySelectorAll('#sheetBody .milTab tr').length, want: CFG.MIL.length, txt: document.getElementById('sheetBody').textContent, mode: Game.s.settings.buy }));
  check('info Acquista: spiega ×10, Traguardo e Max e mostra tutti i traguardi', bi.vis && bi.rows === bi.want && /Traguardo/.test(bi.txt) && /Max/.test(bi.txt) && bi.mode === mode, { vis: bi.vis, rows: bi.rows, mode: bi.mode });
  await p.click('#sheetX');
  check('nessun errore JS (scoperte)', p.errs.length === 0, p.errs);
  await p.context().close();

  console.log(fails ? 'FAIL: ' + fails + ' controlli falliti' : 'PASS: tutti i controlli');
  await b.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL eccezione', e.message, ERRS.length ? '\nerrori JS: ' + ERRS.join('\n') : ''); process.exit(1); });

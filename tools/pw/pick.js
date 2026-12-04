// Prova l'API di selezione della simulazione (Sim.pick, Sim.inspect, Sim.select, Sim.selected) in ogni stile di era.
// Per ogni era scelta: scansione del palco con Sim.pick, chiavi del codice esistenti in CODEX.entities, tratti in CODEX.traits,
// selezione che segue l'entità e si azzera quando l'entità sparisce (morte, arrivo, degradazione, cambio di palco).
// Uso: node pick.js [url]   (esce con 1 se una verifica fallisce)
const { chromium, devices } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8794/index.html';
const CHECK = [0, 1, 3, 4, 6, 7, 9, 11, 12, 13, 14];

// Gira nella pagina: restituisce l'elenco dei problemi trovati nell'era corrente
function checkEra() {
  const fails = [], seen = {}, kinds = ['atom', 'chain', 'organism', 'food', 'settlement', 'body', 'ship'];
  const fail = m => { if (fails.length < 20) fails.push(m); };
  const era = Sim.stats().era, E = ERAS[era];
  const entry = key => key.reduce((o, k) => o && o[k], CODEX.entities);
  // riscaldamento: popolazione, catene, navi
  for (let i = 0; i < 600; i++) Sim.step(1 / 30, 1);
  // molecole: i tocchi creano catene. cellule e creature: i tocchi spargono cibo, che una popolazione affamata può aver finito
  if (E.style === 'molecole' || E.style === 'cellule' || E.style === 'creature') for (let i = 0; i < 6; i++) Sim.tapAt(Sim.W * (0.2 + i * 0.12), Sim.H * 0.6);
  // spazio: un tocco lancia una nave verso il mondo libero più vicino, così c'è sempre una nave da scansionare
  // e la si lascia staccare dal pianeta di partenza, che altrimenti la copre nella scansione
  if (E.style === 'spazio') { Sim.tapAt(Sim.W * 0.15, Sim.H * 0.15); for (let i = 0; i < 20; i++) Sim.step(1 / 30, 1); }
  // scansione a griglia
  for (let y = 4; y < Sim.H; y += 8) for (let x = 4; x < Sim.W; x += 8) {
    const h = Sim.pick(x, y);
    if (!h) continue;
    if (kinds.indexOf(h.kind) < 0) { fail('tipo sconosciuto ' + h.kind); continue; }
    if (!Array.isArray(h.codexKey) || h.codexKey[0] !== h.kind) fail('codexKey ' + JSON.stringify(h.codexKey) + ' per ' + h.kind);
    const c = entry(h.codexKey);
    if (!c || typeof c.name !== 'string' || typeof c.desc !== 'string') fail('codexKey senza scheda: ' + JSON.stringify(h.codexKey));
    (seen[h.kind] = seen[h.kind] || new Set()).add(h.ref);
    if (h.kind === 'organism' && (h.ref.g.diet === 1) !== (h.codexKey[2] === 'pred')) fail('predatore senza chiave pred: ' + JSON.stringify(h.codexKey));
  }
  if (Sim.pick(-500, -500) !== null) fail('pick fuori dal palco non è null');
  const expect = { molecole: ['atom', 'chain'], cellule: ['organism', 'food'], creature: ['organism', 'food'], civilta: ['settlement'], spazio: ['body', 'ship'] }[E.style];
  for (const k of expect) if (!seen[k]) fail('nessun ' + k + ' trovato con la scansione');
  // ogni entità trovata: scheda dei tratti, ritocco nel suo centro
  for (const kind in seen) for (const ref of seen[kind]) {
    const ins = Sim.inspect(ref);
    if (!ins) { fail(kind + ': inspect null per un\'entità viva'); continue; }
    if (!isFinite(ins.x) || !isFinite(ins.y) || !Array.isArray(ins.props)) { fail(kind + ': inspect malformato'); continue; }
    for (const p of ins.props) {
      if (!CODEX.traits[p.key]) fail(kind + ': tratto ' + p.key + ' assente in CODEX.traits');
      if (typeof p.text !== 'string' || !p.text) fail(kind + ': testo vuoto per ' + p.key);
      if (!(p.rel >= 0 && p.rel <= 1)) fail(kind + ': rel fuori da 0..1 per ' + p.key + ' = ' + p.rel);
      if (typeof p.value !== 'number' || !isFinite(p.value)) fail(kind + ': valore non numerico per ' + p.key);
    }
    if (kind === 'organism') {
      const keys = ins.props.map(p => p.key), need = ['speed', 'size', 'sense', 'energy', 'age', 'gen', 'hue'].concat(era >= 6 && era <= 11 ? ['diet'] : []);
      for (const k of need) if (keys.indexOf(k) < 0) fail('organismo senza tratto ' + k);
    }
    const again = Sim.pick(ins.x, ins.y);
    if (!again) fail(kind + ': pick nel centro dell\'entità restituisce null');
    else if (kind === 'organism' && again.kind === 'food') fail('pick sul centro di un organismo sceglie il cibo');
  }
  // la selezione segue l'entità e si azzera quando sparisce da sola
  const natural = { organism: 7000, ship: 3000, chain: 9000 };
  for (const kind in natural) {
    if (!seen[kind]) continue;
    const ref = seen[kind].values().next().value;
    Sim.select(ref);
    if (Sim.selected() !== ref) { fail(kind + ': selected() non restituisce l\'entità scelta'); continue; }
    Sim.draw();
    let n = 0;
    while (Sim.inspect(ref) && n < natural[kind]) { Sim.step(1 / 30, 1); n++; }
    if (Sim.inspect(ref)) { fail(kind + ': ancora viva dopo ' + n + ' passi'); continue; }
    if (Sim.selected() !== null) fail(kind + ': selected() non si azzera quando l\'entità sparisce');
    Sim.draw();
    if (Sim.selected() !== null) fail(kind + ': selected() torna dopo il disegno');
  }
  // cambio di palco (come "Osserva"): ogni entità precedente sparisce
  const any = Object.keys(seen).map(k => seen[k].values().next().value);
  if (any.length) {
    Sim.select(any[0]);
    Sim.setEra(era, Sim.state());
    for (const ref of any) if (Sim.inspect(ref) !== null) fail('inspect non è null dopo setEra');
    if (Sim.selected() !== null) fail('selected() non è null dopo setEra');
    Sim.draw();
  }
  Sim.select(null);
  return { era, style: E.style, found: Object.keys(seen).map(k => k + ':' + seen[k].size).join(' '), fails };
}

// Gira nella pagina: una cometa sul palco è riconosciuta da Sim.cometAt e catturata da Sim.tapAt
function checkComet() {
  if (Sim.cometAt(-500, -500)) return ['cometAt vero fuori dal palco'];
  for (let i = 0; i < 3000; i++) {
    Sim.step(1 / 30, 60);
    if (i % 5) continue;
    for (let y = 4; y < Sim.H; y += 8) for (let x = 4; x < Sim.W; x += 8) {
      if (!Sim.cometAt(x, y)) continue;
      if (Sim.tapAt(x, y) !== 'comet') return ['tapAt non cattura la cometa che cometAt vede'];
      return Sim.cometAt(x, y) ? ['cometAt resta vero dopo la cattura'] : [];
    }
  }
  return ['nessuna cometa comparsa'];
}

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.goto(URL);
  await p.waitForTimeout(800);
  const closeAll = async () => { for (let i = 0; i < 6; i++) { const c = await p.$('#modal:not(.hidden) [data-close]'); if (c) { await c.click(); await p.waitForTimeout(150); } const m = await p.$('#modal:not(.hidden) .mcard'); if (m) { await m.click(); await p.waitForTimeout(150); } const ch = await p.$('#modal:not(.hidden) .choice'); if (ch) { await ch.click(); await p.waitForTimeout(150); } } };
  await closeAll();
  let failed = 0;
  for (let e = 0; e < 15; e++) {
    if (e > 0) { // salto d'era come test.js: compra tutto e premi "avanza"
      await p.evaluate(() => { const s = Game.s; s.c = Game.cost0(Game.s.era * 5 + 4) * 10 * 1e6; const last = s.era * 5 + 4; for (let g = s.era * 5; g <= last; g++) Game.buy(g, CFG.ADV_MIN); for (let i = 0; i < 3; i++) Game.buyUp(s.era, i); s.c = Game.cost0(Game.s.era * 5 + 4) * 10 * 50; });
      await p.waitForTimeout(300);
      await closeAll(); // un evento a metà era si risolve prima di avanzare, poi si rimette la complessità persa
      await p.evaluate(() => { Game.s.c = Game.cost0(Game.s.era * 5 + 4) * 10 * 50; });
      await p.click('#btnAdv');
      await p.waitForTimeout(300);
      await closeAll();
      await p.waitForTimeout(400);
    }
    if (CHECK.indexOf(e) < 0) continue;
    const r = await p.evaluate(checkEra);
    if (r.era !== e) r.fails.push('era attesa ' + e + ', palco in era ' + r.era);
    console.log((r.fails.length ? 'FAIL ' : 'ok   ') + 'era ' + r.era + ' ' + r.style + '  ' + r.found + (r.fails.length ? '\n  ' + r.fails.join('\n  ') : ''));
    failed += r.fails.length;
  }
  const cf = await p.evaluate(checkComet);
  console.log((cf.length ? 'FAIL ' : 'ok   ') + 'cometa: cometAt e cattura' + (cf.length ? '\n  ' + cf.join('\n  ') : ''));
  failed += cf.length;
  console.log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  await b.close();
  process.exit(failed || errs.length ? 1 : 0);
})();

// Evoluzione visibile, senza browser: sim.js gira in una vm con Math.random a seme e una tela finta (come ecosystem.js).
// Controlla ciò che il giocatore vede cambiare nelle generazioni: la storia dei tratti nel pannello e nel salvataggio,
// la tinta media sul cerchio dei colori.
// Uso: node tools/evolution.js   (esce con 1 se una verifica fallisce)
const fs = require('fs'), vm = require('vm'), path = require('path');
const JS = path.join(__dirname, '..', 'web', 'js');
// aggancio di prova: Sim.__t dà accesso alla lista degli organismi per mettere in scena un incontro preciso
const HOOK = '  return {\n    init,', SRC0 = ['data.js', 'noise.js', 'sim.js'].map(f => fs.readFileSync(path.join(JS, f), 'utf8')).join('\n');
if (!SRC0.includes(HOOK)) throw new Error('aggancio di prova non trovato in sim.js');
const SRC = SRC0.replace(HOOK, '  return {\n    __t: { newAgent, contrast, set: l => { agents = l; } },\n    init,') + '\nthis.Sim = Sim;';

function newSim(seed) {
  const ctx = { window: { devicePixelRatio: 1, addEventListener() {} } };
  vm.createContext(ctx);
  vm.runInContext('Math.random = (s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(' + seed + ');', ctx);
  vm.runInContext(SRC, ctx);
  ctx.Sim.init({ getBoundingClientRect: () => ({ width: 412, height: 380 }), getContext: () => ({ setTransform() {} }) }, () => {});
  return ctx.Sim;
}
const run = (Sim, secs) => { for (let s = 0; s < secs * 30; s++) Sim.step(1 / 30, 0); };
const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
const json = v => JSON.parse(JSON.stringify(v)); // come passa dal salvataggio

let failed = 0;
const check = (ok, msg, info) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg + (info !== undefined ? '  (' + info + ')' : '')); if (!ok) failed++; };

// 1. Tinta media sul cerchio: una popolazione attorno a 0° (mutazioni di ±60°, metà sopra 300° e metà sotto 60°)
// (30 individui) ha la media entro 25° da 0°: la tinta di un individuo a caso se ne allontana fino a 60°, la media aritmetica va a 180°
{
  const errs = [];
  for (let seed = 1; seed <= 12; seed++) {
    const Sim = newSim(seed);
    Sim.configure({ cap: 180, food: 1, mut: 5, size: 1 });
    Sim.setEra(4, { gen: 0, mean: { speed: 1, size: 1, sense: 60, hue: 0, diet: 0, limbs: 2, pred: 0 } });
    run(Sim, 0.1);
    errs.push(hueDist(Sim.stats().mean.hue, 0));
  }
  check(Math.max(...errs) < 25, 'tinta media circolare: popolazione attorno a 0° ha media vicino a 0°', 'scarto massimo ' + Math.max(...errs).toFixed(1) + '°');
}

// 2. Storia dei tratti: cresce con le generazioni, a passi di almeno 5, e passa dal salvataggio
{
  const Sim = newSim(7);
  Sim.configure({ cap: 180, food: 1, mut: 1, size: 1 });
  Sim.setEra(7, { gen: 0, mean: null });
  run(Sim, 900);
  const h = Sim.stats().hist, gens = h.map(e => e[0]);
  check(h.length >= 2, 'storia dei tratti: dopo 15 minuti simulati ci sono almeno due campioni', h.length + ' campioni, gen. ' + Sim.stats().gen);
  check(gens.every((g, i) => i === 0 || g - gens[i - 1] >= 5), 'storia dei tratti: un campione ogni 5 generazioni o più', gens.join(','));
  check(h.every(e => e.length === 6 && e.every(Number.isFinite)), 'storia dei tratti: campioni [gen, velocità, taglia, sensi, tinta, tono]');
  const saved = json(Sim.state()), again = newSim(8);
  again.configure({ cap: 180, food: 1, mut: 1, size: 1 });
  again.setEra(7, saved);
  check(JSON.stringify(again.state().hist) === JSON.stringify(saved.hist), 'storia dei tratti: salvata e ricaricata uguale');
}

// 3. Storia limitata: con 64 campioni già salvati e molte generazioni dopo, resta di 64 e tiene i più recenti
{
  const Sim = newSim(3), old = [];
  for (let i = 0; i < 64; i++) old.push([i * 5, 1, 1, 60, 200]);
  Sim.configure({ cap: 180, food: 1, mut: 1, size: 1 });
  Sim.setEra(6, { gen: 1000, mean: { speed: 1.2, size: 1, sense: 60, hue: 200, diet: 0, limbs: 2, pred: 0.1 }, hist: old });
  run(Sim, 1);
  const h = Sim.stats().hist;
  check(h.length === 64 && h[63][0] === 1000 && h[0][0] === 5, 'storia limitata a 64 campioni: il più vecchio esce, il nuovo entra', h.length + ' campioni, ' + h[0][0] + '…' + h[63][0]);
}

// 4. Salvataggi di versioni senza storia o con una storia guasta: si caricano con una storia vuota o ripulita
{
  const Sim = newSim(4);
  Sim.configure({ cap: 180, food: 1, mut: 1, size: 1 });
  Sim.setEra(5, { gen: 321, mean: { speed: 1.3, size: 1.4, sense: 70, hue: 200, diet: 0, limbs: 3, pred: 0.1 } });
  check(Array.isArray(Sim.state().hist) && Sim.state().hist.length === 0, 'salvataggio senza storia: storia vuota');
  Sim.setEra(5, { gen: 321, mean: null, hist: [[1, 2, 3, 4, 5], 'x', [1, 2], [1, 2, 3, 4, null], { a: 1 }] });
  check(JSON.stringify(Sim.state().hist) === '[[1,2,3,4,5]]', 'storia guasta: restano solo i campioni validi', JSON.stringify(Sim.state().hist));
  Sim.setEra(5, { gen: 321, mean: null, hist: 'rotto' });
  check(Sim.state().hist.length === 0, 'storia non array: storia vuota');
}

// 5. Mimetismo, il meccanismo: un predatore con 60 di sensi e una preda ferma in (240, 190). Conta il contrasto (ΔE)
// tra il colore che si vede (tinta e tono) e il fondale sotto la preda. Si misura da che distanza il predatore la
// punta, spostando il predatore. "Uguale al fondale" = tinta e tono col contrasto minimo lì (ricerca su una griglia).
// Negli ominidi il colore non conta. Organismi messi a mano (aggancio di prova).
{
  const g = (hue, lum, diet) => ({ speed: 1, size: 1, sense: 60, hue, lum, diet, limbs: 2 });
  const PX = 240, PY = 190, far = [[10, 10], [400, 10], [10, 370], [400, 370]]; // lontani: tengono l'habitat sopra i 4 organismi
  const world = era => { const Sim = newSim(11); Sim.configure({ cap: 180, food: 0, mut: 1, size: 1 }); Sim.setEra(era, {}); return Sim; };
  const scene = (Sim, hunterX, prey) => {
    const T = Sim.__t, hunter = T.newAgent(hunterX, PY, g(10, 1, 1), 50, 0), list = [hunter];
    for (const [x, gg] of prey) list.push(T.newAgent(x, PY, gg, 50, 0));
    for (const [x, y] of far) list.push(T.newAgent(x, y, g(0, 1, 0), 50, 0));
    T.set(list); Sim.step(1 / 30, 0);
    return hunter.prey ? list.indexOf(hunter.prey) : 0;
  };
  const range = (era, gg) => { const Sim = world(era); let r = 0; for (let d = 2; d <= 70; d += 2) if (scene(Sim, PX - d, [[PX, gg]]) === 1) r = d; return r; };
  const match = era => { // il genoma più simile al fondale sotto la preda, e quello col contrasto più alto
    const T = world(era).__t; let lo = null, hi = null;
    for (let h = 0; h < 360; h += 5) for (let l = 0.1; l <= 1.45; l += 0.03) { const c = T.contrast(g(h, l, 0), PX, PY); if (!lo || c < lo.c) lo = { c, h, l }; if (!hi || c > hi.c) hi = { c, h, l }; }
    return { lo, hi, hueOnly: (() => { let b = null; for (let h = 0; h < 360; h += 5) { const c = T.contrast(g(h, 1, 0), PX, PY); if (!b || c < b.c) b = { c, h }; } return b; })() };
  };
  for (const era of [6, 7, 9]) {
    const m = match(era), same = range(era, g(m.lo.h, m.lo.l, 0)), oldLook = range(era, g(m.hueOnly.h, 1, 0)), loud = range(era, g(m.hi.h, m.hi.l, 0));
    check(same < oldLook && oldLook <= loud && loud <= 60, 'mimetismo era ' + era + ': stessa tinta, il tono del fondale si scorge più da vicino del tono di sempre; mai oltre i sensi',
      'ΔE ' + m.lo.c.toFixed(0) + ' → ' + same + ' unità; tono di sempre ΔE ' + m.hueOnly.c.toFixed(0) + ' → ' + oldLook + '; massimo contrasto ΔE ' + m.hi.c.toFixed(0) + ' → ' + loud);
  }
  {
    const m = match(7), Sim = world(7), a = g(m.lo.h, m.lo.l, 0), b = g(m.hi.h, m.hi.l, 0);
    check(scene(Sim, PX - 30, [[PX, a], [PX - 60, b]]) === 2 && scene(Sim, PX - 30, [[PX, b], [PX - 60, a]]) === 1, 'mimetismo: alla stessa distanza il predatore sceglie la preda che spicca, comunque siano messe');
  }
  {
    const m = match(11), a = range(11, g(m.lo.h, m.lo.l, 0)), b = range(11, g(m.hi.h, m.hi.l, 0));
    check(a > 0 && a === b, 'ominidi: la tinta è la pelle, nessun mimetismo', a + ' e ' + b + ' unità');
  }
}

// 6. Specie, solo un'etichetta: con mutazioni forti i discendenti si allontanano dal fondatore e nascono specie nuove;
// con mutazioni minime resta una specie. Il salvataggio le conserva, i salvataggi vecchi ne hanno una sola.
{
  const grow = mut => { const Sim = newSim(21); Sim.configure({ cap: 180, food: 1, mut, size: 1 }); Sim.setEra(4, { gen: 0, mean: null }); run(Sim, 600); return Sim; };
  const many = grow(4), few = grow(0.02);
  check(many.stats().species > 1, 'specie: con mutazioni forti (×4) in 10 minuti ne nascono di nuove', many.stats().species + ' specie, gen. ' + many.stats().gen);
  check(few.stats().species === 1, 'specie: con mutazioni minime (×0,02) resta una sola specie', few.stats().species + ' specie');
  const saved = json(many.state()), again = newSim(22);
  again.configure({ cap: 180, food: 1, mut: 0.02, size: 1 }); again.setEra(4, saved); run(again, 0.1);
  const savedIds = new Set(saved.species.map(e => e[0])), after = json(again.state()).species.map(e => e[0]);
  check(saved.species.length >= 2 && after.length >= 2 && after.every(id => savedIds.has(id)), 'specie: salvate e ricaricate, la popolazione rinasce divisa tra le specie salvate', saved.species.length + ' salvate, ' + after.length + ' dopo il caricamento');
  const old = newSim(23); old.configure({ cap: 180, food: 1, mut: 1, size: 1 });
  old.setEra(5, { gen: 321, mean: { speed: 1.3, size: 1.4, sense: 70, hue: 200, diet: 0, limbs: 3, pred: 0.1 } }); run(old, 0.1);
  check(old.stats().species === 1, 'specie: un salvataggio della 1.2 (senza specie) si carica con una specie');
  old.setEra(5, { gen: 321, mean: null, species: [[1, 0.5, 1, 1, 60, 10, 0, 1, 1, 60, 10], [0, 1], 'x', [2, 0.5, -1, 1, 60, 10, 0, 1, 1, 60, 10], [3, 0.5, 1, 1, 60, 200, 0, 1, 1, 60, NaN]] }); run(old, 0.1);
  check(old.stats().species === 1, 'specie guaste: restano solo quelle valide');
}

// 6b. Tono: i salvataggi senza tono (media e specie della 1.2 e della 1.3) rinascono col tono di sempre, 1; quelli
// nuovi lo conservano, anche per specie
{
  const Sim = newSim(41); Sim.configure({ cap: 180, food: 1, mut: 1, size: 1 });
  Sim.setEra(7, { gen: 321, mean: { speed: 1.3, size: 1.4, sense: 70, hue: 200, diet: 0, limbs: 3, pred: 0.1 } }); run(Sim, 0.1);
  const l0 = Sim.stats().mean.lum;
  Sim.setEra(7, { gen: 321, mean: null, species: [[1, 1, 1, 1, 60, 10, 0, 1, 1, 60, 10]] }); run(Sim, 0.1);
  const l1 = Sim.stats().mean.lum;
  check(Math.abs(l0 - 1) < 0.08 && Math.abs(l1 - 1) < 0.08, 'tono: salvataggi senza tono rinascono col tono di sempre', 'media ' + l0.toFixed(2) + ', specie ' + l1.toFixed(2));
  Sim.setEra(7, { gen: 321, mean: { speed: 1, size: 1, sense: 60, hue: 200, lum: 1, diet: 0, limbs: 2, pred: 0.1 }, species: [[1, 0.5, 1, 1, 60, 10, 0, 1, 1, 60, 10, 0.4, 0.4], [2, 0.5, 1, 1, 60, 10, 0, 1, 1, 60, 10, 1.3, 1.3]] }); run(Sim, 0.1);
  const st = json(Sim.state()).species, by = id => st.find(e => e[0] === id);
  check(by(1) && by(2) && Math.abs(by(1)[12] - 0.4) < 0.1 && Math.abs(by(2)[12] - 1.3) < 0.15, 'tono: le specie salvate tornano col loro tono', st.map(e => e[0] + ':' + e[12]).join(' '));
}

// 7. Arti: dove si vedono (colonie, artropodi) ogni parte spinge e consuma; altrove il gene non conta.
// Stesso genoma, una parte contro cinque: velocità media in 2 s e energia spesa nel primo passo
{
  const trial = (era, limbs) => {
    const Sim = newSim(31), T = Sim.__t;
    Sim.configure({ cap: 180, food: 0, mut: 1, size: 1 }); Sim.setEra(era, {});
    const a = T.newAgent(200, 190, { speed: 1, size: 1, sense: 15, hue: 0, lum: 1, diet: 0, limbs }, 100, 0), list = [a];
    for (const [x, y] of [[10, 10], [400, 10], [10, 370], [400, 370]]) list.push(T.newAgent(x, y, { speed: 1, size: 1, sense: 15, hue: 0, lum: 1, diet: 0, limbs: 2 }, 100, 0));
    T.set(list); Sim.step(1 / 30, 0);
    const spent = 100 - a.e; let v = 0;
    for (let i = 0; i < 60; i++) { Sim.step(1 / 30, 0); v += Math.hypot(a.vx, a.vy) / 60; }
    return { spent, v };
  };
  const a1 = trial(6, 1), a5 = trial(6, 5), f1 = trial(7, 1), f5 = trial(7, 5);
  check(a5.v > a1.v * 1.05 && a5.spent > a1.spent, 'arti (artropode): cinque paia di zampe in più spingono di più e consumano di più',
    'velocità ' + a1.v.toFixed(3) + ' → ' + a5.v.toFixed(3) + ', energia al passo ' + a1.spent.toFixed(4) + ' → ' + a5.spent.toFixed(4));
  check(f1.v === f5.v && f1.spent === f5.spent, 'arti (pesce): il gene non si vede e non conta');
}

console.log(failed ? failed + ' verifiche fallite' : 'evoluzione: ok');
process.exit(failed ? 1 : 0);

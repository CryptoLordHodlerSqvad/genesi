'use strict';
// Simulazione evolutiva visiva. Organismi con genoma reale: selezione naturale, mutazioni, predazione.
// Stili: molecole (catene che si legano e si replicano), cellule, creature, civiltà, spazio.
// Grafica 2.5D su Canvas 2D: scenari dipinti una volta per era con parallasse, ombre, luce,
// organismi copiati da un atlante di sprite. pick/inspect/select rendono toccabili le entità.
const Sim = (() => {
  let cv, ctx, W = 0, H = 0, DPR = 1;
  let era = 0, E = null, style = '', plan = '', P = null, env = null;
  let agents = [], food = [], parts = [], fx = [], chains = [], atoms = [], nodes = [], bodies = [], ships = [], stars = [];
  let cap = 120, mutRate = 1, sizeBias = 1, foodMul = 1;
  let gen = 0, births = 0, t = 0, mean = null, hist = [], spNext = 0;
  let comet = null, nextComet = 40, foodAcc = 0;
  let onComet = null;
  let scene = null, atlas = null, frameNo = 0, sel = null;
  const TAU = Math.PI * 2, M = 16;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  // ---------- camera e habitat ----------
  // Coordinate del mondo: 1 unità = 1 px CSS a zoom 1. cam = punto del mondo al centro dello schermo, z = zoom.
  // A riposo (home) la camera mostra il rettangolo [0,W]×[0,H]: schermo e mondo coincidono come prima dei mondi infiniti.
  // L'habitat è il rettangolo di mondo (grande quanto il palco a zoom 1) dove la simulazione gira davvero: segue la
  // camera a passi di HAB_STEP e un tocco lontano; fuori, gli elementi dormono nelle regioni (vedi "regioni").
  const ZOOM = { molecole: [0.4, 2.5], cellule: [0.3, 2.5], creature: [0.18, 2.5], civilta: [0.12, 2.5], spazio: [0.1, 2.5] };
  const HAB_STEP = 48;
  const cam = { x: 0, y: 0, z: 1, vx: 0, vy: 0, goal: null, home: true, fx: 0, fy: 0 };
  const hab = { x0: 0, y0: 0, x1: 0, y1: 0 };
  let lastDraw = 0;
  const toScreen = (x, y) => ({ x: (x - cam.x) * cam.z + W / 2, y: (y - cam.y) * cam.z + H / 2 });
  const toWorld = (x, y) => ({ x: (x - W / 2) / cam.z + cam.x, y: (y - H / 2) / cam.z + cam.y });
  const inHab = (x, y) => x >= hab.x0 && x <= hab.x1 && y >= hab.y0 && y <= hab.y1;
  function view(m) { const hw = W / 2 / cam.z + (m || 0), hh = H / 2 / cam.z + (m || 0); return { x0: cam.x - hw, y0: cam.y - hh, x1: cam.x + hw, y1: cam.y + hh }; }
  function camHome() { cam.x = W / 2; cam.y = H / 2; cam.z = 1; cam.vx = cam.vy = 0; cam.goal = null; cam.home = true; cam.fx = cam.x; cam.fy = cam.y; }
  function zlim() { return ZOOM[style] || [1, 1]; }
  function moved() { cam.home = false; cam.goal = null; }
  function panBy(dx, dy) { cam.x -= dx / cam.z; cam.y -= dy / cam.z; cam.vx = cam.vy = 0; moved(); follow(); }
  function zoomAt(sx, sy, f) {
    const w = toWorld(sx, sy), L = zlim();
    cam.z = clamp(cam.z * f, L[0], L[1]);
    cam.x = w.x - (sx - W / 2) / cam.z; cam.y = w.y - (sy - H / 2) / cam.z; moved(); follow();
  }
  // velocità del dito al rilascio, in px CSS al secondo: la mappa scorre ancora e rallenta
  function fling(vx, vy) { const s = Math.hypot(vx, vy); if (s > 80) { const k = Math.min(1, 2500 / s); cam.vx = -vx * k / cam.z; cam.vy = -vy * k / cam.z; } }
  function goHome() { cam.goal = { x: W / 2, y: H / 2, z: 1 }; cam.vx = cam.vy = 0; }
  function away() { return Math.abs(cam.x - W / 2) * cam.z > 24 || Math.abs(cam.y - H / 2) * cam.z > 24 || Math.abs(cam.z - 1) > 0.04; }
  function camStep(dt) {
    if (cam.goal) {
      const g = cam.goal, k = 1 - Math.exp(-dt * 9);
      cam.x += (g.x - cam.x) * k; cam.y += (g.y - cam.y) * k; cam.z *= Math.pow(g.z / cam.z, k);
      if (Math.abs(g.x - cam.x) < 0.5 && Math.abs(g.y - cam.y) < 0.5 && Math.abs(g.z - cam.z) < 0.002) camHome();
      follow();
    } else if (cam.vx || cam.vy) {
      cam.x += cam.vx * dt; cam.y += cam.vy * dt;
      const k = Math.exp(-dt * 4); cam.vx *= k; cam.vy *= k;
      if (Math.hypot(cam.vx, cam.vy) * cam.z < 12) cam.vx = cam.vy = 0;
      follow();
    }
  }
  // l'habitat segue la camera quando il centro si è spostato di almeno HAB_STEP dall'ultima volta
  function follow() {
    if (Math.abs(cam.x - cam.fx) < HAB_STEP && Math.abs(cam.y - cam.fy) < HAB_STEP) return;
    cam.fx = cam.x; cam.fy = cam.y; setHab(cam.x, cam.y);
  }
  // Sposta la simulazione dove il giocatore tocca: fuori dall'habitat il punto diventa il nuovo centro
  function focus(x, y) { if (!inHab(x, y)) setHab(x, y); }
  function setHab(cx, cy) {
    const b = { x0: cx - W / 2, y0: cy - H / 2, x1: cx + W / 2, y1: cy + H / 2 };
    if (Math.abs(b.x0 - hab.x0) < 0.5 && Math.abs(b.y0 - hab.y0) < 0.5 && Math.abs(b.x1 - hab.x1) < 0.5 && Math.abs(b.y1 - hab.y1) < 0.5) return;
    const live = !!LISTS[style];
    // le regioni che il nuovo habitat copre nascono prima dello spostamento, così si popolano anche le parti appena raggiunte
    if (live) eachRegion(b, materialize);
    Object.assign(hab, b);
    if (live) sleepAndWake();
  }

  function resize() {
    const r = cv.getBoundingClientRect();
    const d0 = DPR;
    DPR = Math.min(window.devicePixelRatio || 1, 2.5);
    if (DPR !== d0 && NZ) tilesClear(); // le piastrelle sono in pixel del dispositivo
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (stars.length === 0 || stars.W !== W) makeStars();
    scene = null;
    if (cam.home) { camHome(); setHab(W / 2, H / 2); } else setHab((hab.x0 + hab.x1) / 2, (hab.y0 + hab.y1) / 2);
  }
  function makeStars() {
    stars = [];
    for (let i = 0; i < 160; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.3 + 0.2, a: Math.random(), tw: rnd(0.5, 2), l: i % 3 });
    stars.W = W;
  }

  // ---------- genoma ----------
  // lum: chiarezza del corpo, fattore sulla luce del colore disegnato (1 = il tono di sempre, meno = più scuro, cioè più
  // pigmento). Muta come taglia e sensi; da sola non dà né toglie nulla: conta solo per il mimetismo (contrast)
  const LUM_MIN = 0.1, LUM_MAX = 1.45; // da quasi nero a quasi bianco: copre i fondali più scuri e più chiari delle ere 6-10
  function baseGenome() {
    return { speed: 1, size: 1, sense: 60, hue: rnd(0, 360), lum: 1, diet: 0, limbs: 2 };
  }
  function mutate(g) {
    const m = 0.08 * mutRate;
    const n = {
      speed: clamp(g.speed * (1 + rnd(-m, m) * 2), 0.25, 4),
      size: clamp(g.size * (1 + rnd(-m, m) * 2), 0.4, 3.5),
      sense: clamp(g.sense * (1 + rnd(-m, m) * 2), 15, 200),
      hue: (g.hue + rnd(-12, 12) * mutRate + 360) % 360,
      lum: clamp(g.lum * (1 + rnd(-m, m) * 2), LUM_MIN, LUM_MAX),
      diet: g.diet,
      limbs: clamp(Math.round(g.limbs + (Math.random() < 0.05 * mutRate ? (Math.random() < 0.5 ? -1 : 1) : 0)), 1, 5),
    };
    if (predOk() && Math.random() < 0.015 * mutRate) n.diet = 1 - n.diet;
    return n;
  }
  function predOk() { return era >= 6 && era <= 11; }
  // Storia dei tratti: la media della popolazione ogni HIST_STEP generazioni, [gen, velocità, taglia, sensi, tinta, chiarezza]
  // (i campioni dei salvataggi vecchi non hanno la chiarezza),
  // al massimo HIST_MAX campioni (gli ultimi ~300 generazioni). Viene dal salvataggio: ciò che non è un campione valido si scarta
  const HIST_STEP = 5, HIST_MAX = 64, DEG = Math.PI / 180;
  function parseHist(h) {
    if (!Array.isArray(h)) return [];
    return h.filter(e => Array.isArray(e) && (e.length === 5 || e.length === 6) && e.every(v => typeof v === 'number' && isFinite(v))).slice(-HIST_MAX);
  }

  // ---------- specie ----------
  // Solo un'etichetta: non cambia comportamento né fitness. Ogni figlio eredita la specie del genitore; se il suo genoma
  // si è allontanato dal fondatore della specie più di SPECIES_D, entra nella specie già esistente il cui fondatore gli
  // è più vicino entro SPECIES_D / 2, altrimenti ne fonda una nuova (specie morfologica: in natura conta anche se le
  // popolazioni possono ancora incrociarsi, qui l'isolamento viene solo dalla geografia, cioè dalle regioni).
  // Distanza: velocità, taglia, sensi e chiarezza in logaritmo, tinta a 90° per unità, dieta diversa = specie diversa.
  // species: id -> { f: genoma del fondatore }. Si dimenticano le specie senza più individui (né vivi né addormentati).
  const SPECIES_D = 1, SPECIES_MAX = 48, SPECIES_SAVE = 8, species = new Map();
  function gdist(a, b) {
    return a.diet !== b.diet ? 9 : Math.hypot(Math.log(a.speed / b.speed), Math.log(a.size / b.size), Math.log(a.sense / b.sense), Math.log(a.lum / b.lum), hueDist(a.hue, b.hue) / 90);
  }
  function speciesOf(g, sp) {
    const s = species.get(sp);
    if (s && gdist(g, s.f) <= SPECIES_D) return sp;
    let best = 0, bd = SPECIES_D / 2;
    species.forEach((o, id) => { const d = gdist(g, o.f); if (d <= bd) { bd = d; best = id; } });
    if (best) return best;
    if (species.size >= SPECIES_MAX) pruneSpecies();
    species.set(++spNext, { f: { speed: g.speed, size: g.size, sense: g.sense, hue: g.hue, lum: g.lum, diet: g.diet } });
    return spNext;
  }
  function pruneSpecies() {
    const used = new Set();
    for (const a of agents) used.add(a.sp);
    regions.forEach(r => { for (const a of r.agents) used.add(a.sp); });
    species.forEach((_, id) => { if (!used.has(id)) species.delete(id); });
  }
  // Salvataggio: le SPECIES_SAVE specie più numerose dell'habitat, [id, quota, fondatore (velocità, taglia, sensi, tinta,
  // dieta), media (velocità, taglia, sensi, tinta), chiarezza del fondatore, chiarezza media]; alla ripresa la popolazione
  // rinasce da queste medie in proporzione. I salvataggi senza chiarezza (11 voci) hanno la chiarezza di sempre, 1
  function saveSpecies() {
    const by = new Map();
    for (const a of agents) { let o = by.get(a.sp); if (!o) by.set(a.sp, o = { n: 0, s: 0, z: 0, e: 0, c: 0, h: 0, l: 0 }); o.n++; o.l += a.g.lum; o.s += a.g.speed; o.z += a.g.size; o.e += a.g.sense; o.c += Math.cos(a.g.hue * DEG); o.h += Math.sin(a.g.hue * DEG); }
    const r2 = v => Math.round(v * 100) / 100;
    return [...by].filter(([id]) => species.has(id)).sort((a, b) => b[1].n - a[1].n).slice(0, SPECIES_SAVE).map(([id, o]) => {
      const f = species.get(id).f;
      return [id, r2(o.n / agents.length), r2(f.speed), r2(f.size), Math.round(f.sense), Math.round(f.hue), f.diet, r2(o.s / o.n), r2(o.z / o.n), Math.round(o.e / o.n), Math.round((Math.atan2(o.h, o.c) / DEG + 360) % 360), r2(f.lum), r2(o.l / o.n)];
    });
  }
  let savedSpecies = [];
  function loadSpecies(list) {
    species.clear(); spNext = 0; savedSpecies = [];
    if (!Array.isArray(list)) return;
    const ok = e => Array.isArray(e) && (e.length === 11 || e.length === 13 && e[11] > 0 && e[12] > 0) && e.every(v => typeof v === 'number' && isFinite(v)) && e[0] >= 1 && e[2] > 0 && e[3] > 0 && e[4] > 0 && e[7] > 0 && e[8] > 0 && e[9] > 0 && (e[6] === 0 || e[6] === 1);
    for (const e of list.filter(ok).slice(0, SPECIES_SAVE)) {
      species.set(e[0], { f: { speed: e[2], size: e[3], sense: e[4], hue: e[5], lum: e[11] || 1, diet: e[6] } }); spNext = Math.max(spNext, e[0]);
      savedSpecies.push({ id: e[0], share: e[1], g: { speed: e[7], size: e[8], sense: e[9], hue: e[10], lum: e[12] || 1, diet: e[6], limbs: mean && mean.limbs || 2 } });
    }
  }
  function newAgent(x, y, g, energy, generation, sp) {
    return { sp: sp || speciesOf(g, 0), x, y, vx: rnd(-1, 1), vy: rnd(-1, 1), g, e: energy, gen: generation || 0, age: 0, ph: Math.random() * 6.28, target: null, dir: Math.random() * 6.28, cm: 1, de: 0, bl: null };
  }
  function spawnAgent(x, y, g, energy, generation, sp) { agents.push(newAgent(x, y, g, energy, generation, sp)); }
  function seedPopulation() {
    agents = [];
    const base = mean ? Object.assign({}, mean) : baseGenome();
    if (base.limbs === undefined) base.limbs = 2;
    const n = Math.min(cap, 30), prey = savedSpecies.filter(o => o.g.diet === 0), tot = prey.reduce((s, o) => s + o.share, 0), sp0 = prey.length ? 0 : speciesOf(base, 0);
    for (let i = 0; i < n; i++) {
      let o = null; // dal salvataggio: una specie scelta in proporzione alla sua quota, con il suo genoma medio
      if (prey.length) for (let u = Math.random() * tot, k = 0; k < prey.length && !o; k++) if ((u -= prey[k].share) <= 0 || k === prey.length - 1) o = prey[k];
      const x = rnd(hab.x0 + 20, hab.x1 - 20), y = rnd(hab.y0 + 20, hab.y1 - 20), g = mutate(o ? Object.assign({}, base, o.g) : base);
      spawnAgent(x, y, g, 60, gen, speciesOf(g, o ? o.id : sp0));
    }
    const pb = Object.assign({}, base, { diet: 1, size: base.size * 1.4 }), psp = predOk() ? speciesOf(pb, 0) : 0;
    if (predOk()) for (let i = 0; i < 3; i++) { const g = mutate(base); g.diet = 1; g.size *= 1.4; spawnAgent(rnd(hab.x0 + 20, hab.x1 - 20), rnd(hab.y0 + 20, hab.y1 - 20), g, 80, gen, speciesOf(g, psp)); }
  }

  // ---------- setup per era ----------
  const STYLE_ENV = { molecole: 'soup', civilta: 'civ', spazio: 'space' };
  // seed: seme del mondo della partita (Game.s.seed); senza seme (strumenti di prova) il mondo è sempre lo stesso
  function setEra(e, state, seed) {
    era = e; E = ERAS[e]; style = E.style; plan = E.plan || '';
    P = PLANS[plan] || null; env = ENVS[P ? P.env : STYLE_ENV[style]]; scene = null;
    if (state) { mean = state.mean ? Object.assign({ lum: 1 }, state.mean) : null; gen = state.gen || 0; hist = parseHist(state.hist); loadSpecies(state.species); }
    look = 1; agents = []; food = []; chains = []; atoms = []; nodes = []; bodies = []; ships = []; parts = [];
    newWorld(seed || 1);
    camHome(); hab.x0 = 0; hab.y0 = 0; hab.x1 = W; hab.y1 = H;
    if (style === 'molecole') {
      for (let i = 0; i < 90; i++) atoms.push(newAtom());
    } else if (style === 'cellule' || style === 'creature') {
      for (let i = 0; i < 80; i++) food.push(newFood());
      seedPopulation();
    } else if (style === 'civilta') {
      for (let i = 0; i < 4; i++) addSettlement();
    } else if (style === 'spazio') {
      makeSystem();
    }
  }
  function configure(o) {
    cap = o.cap; foodMul = o.food || 1; mutRate = o.mut || 1; sizeBias = o.size || 1;
  }

  // ---------- molecole ----------
  // simbolo, colore, raggio disegnato, legami covalenti tipici, massa atomica standard (IUPAC, in u)
  const ATOM = [['C', '#9aa7b4', 5, 4, 12.011], ['H', '#e8f2ff', 3.2, 1, 1.008], ['O', '#ff6b6b', 4.6, 2, 15.999], ['N', '#6b9dff', 4.4, 3, 14.007], ['P', '#ffb347', 5.2, 5, 30.974]];
  // corpi del sistema solare: diametro medio in km, distanza media dal Sole in UA (Luna e Titano: quella del loro pianeta)
  const SOLAR = { Sole: [1392700, 0], Terra: [12742, 1], Luna: [3474, 1], Marte: [6779, 1.52], Cerere: [940, 2.77], Giove: [139820, 5.2], Titano: [5150, 9.58] };
  function newAtom() {
    const k = Math.floor(Math.random() * (era >= 1 ? 5 : 4));
    return { x: rnd(hab.x0, hab.x1), y: rnd(hab.y0, hab.y1), vx: rnd(-0.4, 0.4), vy: rnd(-0.4, 0.4), k, bond: null };
  }
  function lightning(x, y) {
    // fulmine: crea una scarica e lega gli atomi vicini in molecole/catene
    const pts = []; let px = x + rnd(-40, 40), py = view().y0;
    while (py < y) { pts.push([px, py]); px += rnd(-18, 18); py += rnd(12, 26); }
    pts.push([x, y]);
    fx.push({ type: 'bolt', pts, life: 0.35 });
    const near = atoms.filter(a => !a.bond && (a.x - x) ** 2 + (a.y - y) ** 2 < 70 * 70);
    if (near.length >= 2) {
      const len = era === 0 ? Math.min(near.length, 2 + Math.floor(Math.random() * 3)) : Math.min(near.length, 4 + Math.floor(Math.random() * 6));
      const c = { nodes: [], age: 0, hue: era === 0 ? rnd(160, 220) : rnd(260, 320), rep: 0 };
      for (const a of chainOrder(near, len)) { a.bond = c; c.nodes.push(a); }
      chains.push(c);
      births++;
    }
    for (let i = 0; i < 6; i++) parts.push({ x, y, vx: rnd(-2, 2), vy: rnd(-2, 2), life: 0.6, c: '#fff6a8' });
  }
  // Gli atomi di una nuova catena, in fila dal più vicino al successivo: i legami non si incrociano
  function chainOrder(list, len) {
    const left = list.slice(), out = [left.shift()];
    while (out.length < len && left.length) {
      const p = out[out.length - 1];
      let bi = 0;
      for (let i = 1; i < left.length; i++) if ((left[i].x - p.x) ** 2 + (left[i].y - p.y) ** 2 < (left[bi].x - p.x) ** 2 + (left[bi].y - p.y) ** 2) bi = i;
      out.push(left.splice(bi, 1)[0]);
    }
    return out;
  }
  function stepMolecole(dt) {
    // forze e attrito proporzionali al passo: a 60 fps (k = 1) il moto è quello di sempre
    const k = dt * 60, damp = Math.pow(0.99, k);
    for (const a of atoms) {
      a.vx += rnd(-0.05, 0.05) * k; a.vy += rnd(-0.05, 0.05) * k;
      a.vx *= damp; a.vy *= damp;
      a.x += a.vx * dt * 60; a.y += a.vy * dt * 60;
      if (a.x < hab.x0) { a.x = hab.x0; a.vx *= -1; } if (a.x > hab.x1) { a.x = hab.x1; a.vx *= -1; }
      if (a.y < hab.y0) { a.y = hab.y0; a.vy *= -1; } if (a.y > hab.y1) { a.y = hab.y1; a.vy *= -1; }
    }
    for (let i = chains.length - 1; i >= 0; i--) {
      const c = chains[i]; c.age += dt;
      // molla smorzata fra nodi consecutivi: la catena si richiude senza rimbalzi (tools/calm.js)
      for (let j = 1; j < c.nodes.length; j++) {
        const a = c.nodes[j - 1], b = c.nodes[j];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        const closing = ((b.vx - a.vx) * dx + (b.vy - a.vy) * dy) / d;
        const f = clamp((d - 10) * 0.08 + closing * 0.3, -1, 1) * k;
        a.vx += dx / d * f; a.vy += dy / d * f; b.vx -= dx / d * f; b.vy -= dy / d * f;
      }
      // nel mondo a RNA le catene lunghe si replicano catturando atomi liberi
      if (era >= 1 && c.nodes.length >= 5) {
        c.rep += dt * 0.25 * mutRate;
        if (c.rep > 1 && chains.length < cap / 3) {
          c.rep = 0;
          const h = c.nodes[0];
          const free = atoms.filter(a => !a.bond && (a.x - h.x) ** 2 + (a.y - h.y) ** 2 < 90 * 90);
          if (free.length >= 4) {
            const n = { nodes: [], age: 0, hue: (c.hue + rnd(-15, 15)) % 360, rep: 0 };
            chainOrder(free, c.nodes.length).forEach(a => { a.bond = n; n.nodes.push(a); });
            chains.push(n); births++; gen++;
            fx.push({ type: 'ring', x: h.x, y: h.y, r: 4, life: 0.6, c: 'hsl(' + n.hue + ',90%,70%)' });
          }
        }
      }
      // degradazione
      const life = era === 0 ? 25 : 60;
      if (c.age > life && Math.random() < 0.01) { c.nodes.forEach(a => a.bond = null); chains.splice(i, 1); }
    }
    // rigenera atomi liberi
    const free = atoms.filter(a => !a.bond).length;
    if (free < 60 && atoms.length < 260) atoms.push(newAtom());
    // fulmini spontanei
    if (Math.random() < dt * 0.25 * foodMul) lightning(rnd(hab.x0 + 20, hab.x1 - 20), hab.y0 + rnd(H * 0.3, H - 20));
  }
  const molA = [], molC = [];
  function drawMolecole(regs) {
    // atomi e catene dell'habitat più quelli addormentati nelle regioni visibili; da lontano niente ombre né riflessi
    let A = atoms, C = chains;
    if (regs.length) {
      A = molA; C = molC; A.length = 0; C.length = 0;
      for (const a of atoms) A.push(a);
      for (const c of chains) C.push(c);
      for (const r of regs) { for (const a of r.atoms) A.push(a); for (const c of r.chains) { C.push(c); for (const a of c.nodes) A.push(a); } }
    }
    const o = env.sh[0], ox = o * 0.55, oy = o * 0.85, near = cam.z >= 0.6;
    // ombre sul fondale: un tracciato per gli atomi, uno per le catene
    if (near) {
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath();
      for (const a of A) { const r = ATOM[a.k][2] * 1.1; ctx.moveTo(a.x + ox + r, a.y + oy); ctx.ellipse(a.x + ox, a.y + oy, r, r * 0.75, 0, 0, TAU); }
      ctx.fill();
      ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = era === 0 ? 3 : 4; ctx.beginPath();
      for (const c of C) c.nodes.forEach((a, i) => i ? ctx.lineTo(a.x + ox, a.y + oy) : ctx.moveTo(a.x + ox, a.y + oy));
      ctx.stroke();
    }
    for (const c of C) {
      ctx.strokeStyle = 'hsla(' + c.hue + ',90%,65%,0.85)'; ctx.lineWidth = era === 0 ? 2 : 3; ctx.beginPath();
      c.nodes.forEach((a, i) => i ? ctx.lineTo(a.x, a.y) : ctx.moveTo(a.x, a.y));
      ctx.stroke();
      if (era >= 1 && near) { // "pioli" della catena
        ctx.strokeStyle = 'hsla(' + (c.hue + 40) + ',90%,75%,0.6)'; ctx.lineWidth = 1.5; ctx.beginPath();
        for (let j = 1; j < c.nodes.length; j++) {
          const a = c.nodes[j - 1], b = c.nodes[j]; const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          ctx.moveTo(mx, my); ctx.lineTo(mx - (b.y - a.y) * 0.5, my + (b.x - a.x) * 0.5);
        }
        ctx.stroke();
      }
    }
    // atomi come sfere: un tracciato per elemento e stato (legato o libero), poi tutti i riflessi insieme
    for (let k = 0; k < ATOM.length; k++) for (let b = 0; b < 2; b++) {
      const r = ATOM[k][2];
      ctx.globalAlpha = b ? 1 : 0.7; ctx.fillStyle = ATOM[k][1]; ctx.beginPath();
      for (const a of A) if (a.k === k && !a.bond === !b) { ctx.moveTo(a.x + r, a.y); ctx.arc(a.x, a.y, r, 0, TAU); }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (!near) return;
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath();
    for (const a of A) { const r = ATOM[a.k][2] * 0.35, x = a.x - r, y = a.y - r; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
    ctx.fill();
  }

  // ---------- cibo ----------
  function newFood(x, y) {
    return { x: x !== undefined ? x : rnd(hab.x0 + 8, hab.x1 - 8), y: y !== undefined ? y : rnd(hab.y0 + 8, hab.y1 - 8), e: rnd(14, 22), r: rnd(1.8, 3.2), ph: Math.random() * 6 };
  }
  function addFoodBurst(x, y, n) {
    for (let i = 0; i < n; i++) food.push(newFood(clamp(x + rnd(-30, 30), hab.x0 + 4, hab.x1 - 4), clamp(y + rnd(-30, 30), hab.y0 + 4, hab.y1 - 4)));
    fx.push({ type: 'ring', x, y, r: 6, life: 0.5, c: 'rgba(255,255,255,0.8)' });
  }

  // ---------- organismi ----------
  // Predazione: a ogni livello trofico passa circa il 20% dell'energia della preda (riserve più corpo);
  // inseguire costa, dopo una preda il predatore digerisce senza cacciare (risposta di Holling di tipo II),
  // per riprodursi deve accumulare più energia e caccia solo prede non più grandi di lui.
  // Gli erbivori lasciano ai predatori una quota PRED_SOFT dei posti (i predatori li limitano le prede, non lo spazio);
  // oltre PRED_SOFT la competizione per il territorio rende le nascite dei predatori sempre più rare, fino a zero a PRED_MAX
  const TROPHIC = 0.2, BODY = 80, HUNT = 0.5, HANDLE = 10, PRED_REPRO = 1.3, PREY_MAX = 1.2, PRED_SOFT = 0.03, PRED_MAX = 0.22;
  // Mimetismo: dal Cambriano i predatori cacciano con gli occhi. Conta il contrasto tra il colore del corpo che il
  // giocatore vede (bodyHsl: tinta e chiarezza) e il fondale sotto la preda, come lo percepisce l'occhio: ΔE CIE94 in
  // CIELAB, dove luce, saturazione e tinta pesano insieme e le differenze tra colori molto saturi contano meno (con la
  // ΔE semplice un corpo pallido su un fondale nero risultava meno visibile di uno colorato). Una preda che contrasta
  // al massimo (ΔE ≥ CAMO_DE, il nero sul bianco) si scorge da tutto il raggio dei sensi del predatore, una identica al
  // fondale solo da 1 - CAMO_K di quel raggio, in mezzo in proporzione. Mai oltre il raggio dei sensi, così la caccia
  // non diventa più facile di prima (tools/ecosystem.js). Il fondale è quello procedurale del mondo (TERRAIN[...].rgb)
  // nel punto in cui si trova la preda: zone più chiare o più scure, di tinte diverse, selezionano colori diversi.
  // Gli ominidi no: la tinta è la pelle.
  const CAMO_K = 0.4, CAMO_DE = 100, GROUND_CS = 32, grounds = new Map();
  const camoOk = () => predOk() && plan !== 'ominide';
  const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
  // sRGB 0-255 -> CIELAB (D65) in o
  function lab(r, g, b, o) {
    const f = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }, R = f(r), G = f(g), B = f(b);
    const t = v => v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116;
    const x = t((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047), y = t(0.2126 * R + 0.7152 * G + 0.0722 * B), z = t((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
    o[0] = 116 * y - 16; o[1] = 500 * (x - y); o[2] = 200 * (y - z); return o;
  }
  function groundLab(x, y) { // colore del fondale in CIELAB, in celle di GROUND_CS unità (il fondale non cambia dentro l'era)
    const cx = Math.floor(x / GROUND_CS), cy = Math.floor(y / GROUND_CS), key = cx * 131072 + cy;
    let o = grounds.get(key);
    if (o === undefined) {
      if (grounds.size > 20000) grounds.clear();
      const c = TMP_G; TERRAIN[env.key].rgb((cx + 0.5) * GROUND_CS, (cy + 0.5) * GROUND_CS, c);
      grounds.set(key, o = lab(c[0], c[1], c[2], [0, 0, 0]));
    }
    return o;
  }
  const TMP_G = [0, 0, 0];
  // ΔE CIE94 tra il corpo che si vede e il fondale sotto l'organismo (C: chroma, media geometrica dei due)
  // c: il colore del corpo in CIELAB; ogni organismo lo calcola una volta (a.bl), il suo genoma non cambia
  function contrast(g, x, y, c = bodyLab(g)) {
    const q = groundLab(x, y);
    const C1 = Math.sqrt(c[1] * c[1] + c[2] * c[2]), C2 = Math.sqrt(q[1] * q[1] + q[2] * q[2]), dC = C1 - C2, C = Math.sqrt(C1 * C2);
    const dH2 = Math.max(0, (c[1] - q[1]) ** 2 + (c[2] - q[2]) ** 2 - dC * dC);
    return Math.sqrt((c[0] - q[0]) ** 2 + dC * dC / (1 + 0.045 * C) ** 2 + dH2 / (1 + 0.015 * C) ** 2);
  }
  function bodyLab(g) { const c = bodyHsl(hueOf(g), g.diet, g.lum, [0, 0, 0]); hslRgb(c[0], c[1], c[2], c); return lab(c[0], c[1], c[2], c); }
  function reproOf(g) { return (70 + g.size * sizeBias * 50) * (g.diet === 1 ? PRED_REPRO : 1); }
  // Affollamento: i corpi (ombra compresa) non devono coprire più di COVER dello schermo, che siano batteri o dinosauri.
  // Prima scende il numero di posti (mai sotto ROOM_MIN: con meno animali i predatori si estinguono, tools/ecosystem.js),
  // poi, se non basta, gli organismi si disegnano più piccoli (look): la taglia disegnata non tocca l'ecologia.
  const COVER = 0.16, ROOM_MIN = 45;
  // Arti: nei piani con parti ripetute (cellule della colonia, paia di zampe dell'artropode) ogni parte spinge e consuma.
  // La spinta cresce con guadagni sempre minori (LIMB_PUSH, 1 con due parti come i fondatori), il costo cresce lineare:
  // nessuna direzione è imposta, il numero conveniente dipende da quanto serve correre in quell'ecosistema
  const LIMB_COST = 0.03, LIMB_PUSH = [0, 1, 2, 3, 4, 5].map(l => (1.15 - 0.15 * Math.pow(0.55, l - 1)) / (1.15 - 0.15 * 0.55));
  let look = 1, camoMean = 0;
  function footprint(a) { const L = P.L(a.g.size * sizeBias); return Math.PI * P.fp[0] * P.fp[1] * L * L; }
  function rawCover() { let s = 0; for (const a of agents) s += footprint(a); return s / (W * H); }
  function bodyL(a) { return P.L(a.g.size * sizeBias) * look; }
  function roomFor() {
    let s = 0, n = 0;
    for (const a of agents) if (a.g.diet === 0) { s += footprint(a); n++; }
    return n ? Math.min(cap, Math.max(ROOM_MIN, Math.floor(COVER * W * H * n / s))) : cap;
  }
  function stepAgents(dt) {
    const k = dt * 60;
    const foodCap = 160 + cap * 0.4;
    foodAcc += dt * (10 + cap * 0.09) * foodMul;
    while (foodAcc >= 1) { foodAcc -= 1; if (food.length < foodCap) food.push(newFood()); }
    // griglia spaziale per vicinanza
    const CS = 50, cols = Math.ceil(W / CS) + 1, grid = new Map(), X0 = hab.x0, Y0 = hab.y0;
    const key = (x, y) => Math.floor((x - X0) / CS) + Math.floor((y - Y0) / CS) * cols;
    food.forEach((f, i) => { const kk = key(f.x, f.y); (grid.get(kk) || grid.set(kk, []).get(kk)).push(i); });
    const eaten = new Set();
    const newborns = [];
    const sumG = { speed: 0, size: 0, sense: 0, hc: 0, hs: 0, lum: 0, limbs: 0, n: 0, pred: 0 };
    const camo = camoOk();
    if (camo) for (const a of agents) if (a.g.diet === 0) { a.de = contrast(a.g, a.x, a.y, a.bl || (a.bl = bodyLab(a.g))); a.cm = 1 - CAMO_K * (1 - Math.min(CAMO_DE, a.de) / CAMO_DE); } else a.cm = 1;
    const room = roomFor(), predFrac = agents.filter(a => a.g.diet === 1).length / Math.max(1, agents.length), herbCap = predOk() ? room * (1 - PRED_SOFT) : room;
    for (const a of agents) {
      const g = a.g; a.age += dt; a.ph += dt * (3 + g.speed * 4);
      const sz = g.size * sizeBias;
      // costo metabolico (stile "Kleiber" semplificato), più quello delle parti che spingono (cellule, zampe)
      a.e -= dt * (0.6 * Math.pow(sz, 1.3) * (0.4 + g.speed * g.speed * 0.6) + g.sense * 0.004 + (P.parts ? LIMB_COST * g.limbs * sz : 0));
      // cerca cibo
      let tx = null, ty = null, best = g.sense * g.sense;
      if (g.diet === 0) {
        const r = Math.ceil(g.sense / CS);
        const cx = Math.floor((a.x - X0) / CS), cy = Math.floor((a.y - Y0) / CS);
        for (let ox = -r; ox <= r; ox++) for (let oy = -r; oy <= r; oy++) {
          const list = grid.get(cx + ox + (cy + oy) * cols); if (!list) continue;
          for (const i of list) {
            if (eaten.has(i)) continue;
            const f = food[i], d = (f.x - a.x) ** 2 + (f.y - a.y) ** 2;
            if (d < best) { best = d; tx = f.x; ty = f.y; a.target = i; }
          }
        }
      } else if (a.rest > 0) a.rest -= dt;
      else {
        for (const b of agents) {
          if (b === a || b.dead || b.g.diet === 1 || b.g.size > g.size * PREY_MAX) continue;
          const d = ((b.x - a.x) ** 2 + (b.y - a.y) ** 2) / (camo ? b.cm * b.cm : 1); // una preda mimetica sembra più lontana
          if (d < best) { best = d; tx = b.x; ty = b.y; a.prey = b; }
        }
      }
      // fuga dai predatori
      if (g.diet === 0 && predOk() && agents.length < 400) {
        for (const b of agents) {
          if (b.g.diet !== 1) continue;
          const d = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
          if (d < (g.sense * 0.7) ** 2) { tx = a.x - (b.x - a.x); ty = a.y - (b.y - a.y); break; }
        }
      }
      if (g.diet === 1 && tx !== null) a.e -= dt * HUNT * g.speed * g.speed;
      const sp = g.speed * (style === 'cellule' ? 0.6 : 0.9) * (P.parts ? LIMB_PUSH[g.limbs] : 1);
      if (tx !== null) {
        const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy) || 1;
        a.vx += (dx / d * sp - a.vx) * 0.12; a.vy += (dy / d * sp - a.vy) * 0.12;
      } else {
        a.dir += rnd(-0.3, 0.3);
        a.vx += (Math.cos(a.dir) * sp * 0.6 - a.vx) * 0.05; a.vy += (Math.sin(a.dir) * sp * 0.6 - a.vy) * 0.05;
      }
      a.x += a.vx * k; a.y += a.vy * k;
      if (a.x < hab.x0 + 6) { a.x = hab.x0 + 6; a.vx = Math.abs(a.vx); a.dir = 0; }
      if (a.x > hab.x1 - 6) { a.x = hab.x1 - 6; a.vx = -Math.abs(a.vx); a.dir = 3.14; }
      if (a.y < hab.y0 + 6) { a.y = hab.y0 + 6; a.vy = Math.abs(a.vy); a.dir = 1.57; }
      if (a.y > hab.y1 - 6) { a.y = hab.y1 - 6; a.vy = -Math.abs(a.vy); a.dir = -1.57; }
      // mangia
      const reach = (4 + sz * 4) ** 2;
      if (g.diet === 0 && a.target !== undefined && a.target !== null && !eaten.has(a.target)) {
        const f = food[a.target];
        if (f && (f.x - a.x) ** 2 + (f.y - a.y) ** 2 < reach) { a.e += f.e; eaten.add(a.target); a.target = null; }
      } else if (g.diet === 1 && !(a.rest > 0) && a.prey && !a.prey.dead && !a.prey._r) {
        const b = a.prey;
        if ((b.x - a.x) ** 2 + (b.y - a.y) ** 2 < reach * 1.4) { a.e += TROPHIC * (clamp(b.e, 0, reproOf(b.g)) + BODY * b.g.size * sizeBias); a.rest = HANDLE; b.dead = true; a.prey = null; parts.push({ x: b.x, y: b.y, vx: 0, vy: 0, life: 0.5, c: '#ff4d4d', big: 1 }); }
      }
      // riproduzione
      const repro = reproOf(g);
      if (a.e > repro && agents.length + newborns.length < (g.diet === 1 ? room : herbCap) && (g.diet === 0 || Math.random() < (PRED_MAX - predFrac) / (PRED_MAX - PRED_SOFT))) {
        a.e *= 0.5;
        const child = { x: a.x + rnd(-6, 6), y: a.y + rnd(-6, 6), g: mutate(g), e: a.e, gen: a.gen + 1, sp: 0 };
        child.sp = speciesOf(child.g, a.sp);
        newborns.push(child);
        if (child.gen > gen) gen = child.gen;
        births++;
      }
      if (a.e <= 0 || a.age > 140 + rnd(0, 60)) a.dead = true;
      if (!a.dead) {
        sumG.speed += g.speed; sumG.size += g.size; sumG.sense += g.sense; sumG.limbs += g.limbs; sumG.n++;
        if (g.diet === 1) sumG.pred++; else { sumG.hc += Math.cos(g.hue * DEG); sumG.hs += Math.sin(g.hue * DEG); sumG.lum += g.lum; }
      }
    }
    if (camo) { let s = 0, n = 0; for (const a of agents) if (!a.dead && a.g.diet === 0) { s += a.de; n++; } camoMean = n ? s / n : 0; }
    if (eaten.size) food = food.filter((_, i) => !eaten.has(i));
    for (const a of agents) if (a.dead && Math.random() < 0.5) food.push(newFood(a.x, a.y));
    agents = agents.filter(a => !a.dead);
    for (const c of newborns) { spawnAgent(c.x, c.y, c.g, c.e, c.gen, c.sp); fx.push({ type: 'ring', x: c.x, y: c.y, r: 3, life: 0.4, c: 'rgba(255,255,255,0.5)' }); }
    // la vita trova sempre un modo: ripopola se estinta
    // la scala del disegno segue l'affollamento con dolcezza, senza scatti
    look += (Math.min(1, Math.sqrt(COVER / Math.max(1e-6, rawCover()))) - look) * Math.min(1, dt * 0.5);
    if (agents.length < 4) { const b = mean || baseGenome(), sp = speciesOf(b, 0); for (let i = 0; i < 6; i++) { const x = rnd(hab.x0 + 20, hab.x1 - 20), y = rnd(hab.y0 + 20, hab.y1 - 20), g = mutate(b); spawnAgent(x, y, g, 60, gen, speciesOf(g, sp)); } }
    // se i predatori spariscono, ricompare un predatore mutante
    if (predOk() && sumG.pred === 0 && Math.random() < dt * 0.05 && agents.length > 20) {
      const src = agents[Math.floor(Math.random() * agents.length)];
      const g = mutate(src.g); g.diet = 1; g.size *= 1.3; spawnAgent(src.x, src.y, g, 90, src.gen + 1, speciesOf(g, src.sp));
    }
    // tinta media delle prede sul cerchio dei colori (media dei versori): 350° e 10° fanno 0°, non 180°; chiarezza media delle prede
    if (sumG.n) mean = { speed: sumG.speed / sumG.n, size: sumG.size / sumG.n, sense: sumG.sense / sumG.n, hue: sumG.hc || sumG.hs ? (Math.atan2(sumG.hs, sumG.hc) / DEG + 360) % 360 : mean ? mean.hue : 0, lum: sumG.n > sumG.pred ? sumG.lum / (sumG.n - sumG.pred) : mean ? mean.lum : 1, diet: 0, limbs: Math.round(sumG.limbs / sumG.n), pred: sumG.pred / sumG.n };
    if (mean && (!hist.length || gen >= hist[hist.length - 1][0] + HIST_STEP)) {
      hist.push([gen, Math.round(mean.speed * 100) / 100, Math.round(mean.size * 100) / 100, Math.round(mean.sense), Math.round(mean.hue), Math.round(mean.lum * 100) / 100]);
      if (hist.length > HIST_MAX) hist.shift();
    }
  }

  // ---------- piani corporei ----------
  // L: misura di riferimento dalla taglia; ext(L, livello di velocità): estensioni dello sprite [davanti, metà larghezza, dietro
  // (se manca, come davanti)]: un flagello sporge da una parte sola e il riquadro disegnato resta stretto; hit: raggio di tocco in L;
  // fp: semiassi dell'ombra in L (solo il corpo, non arti e coda); parts: il gene degli arti come parti visibili (cellule della colonia, paia di zampe); spin: la colonia ruota su se stessa
  const PLANS = {
    proto: { env: 'micro', food: 'cellule', L: s => 4 + s * 4, ext: (L, sp) => [1.2 * L + 2, 1.2 * L + 2, sp === 2 ? 2.2 * L + 9 : 1.2 * L + 2], hit: 1.1, fp: [1.1, 1.1], paint: paintCell },
    batterio: { env: 'micro', food: 'cellule', L: s => 4 + s * 4, ext: (L, sp) => [1.7 * L + 2, 0.85 * L + 2, (2.25 + 0.35 * sp) * L + 7 + 3 * sp], hit: 1.4, fp: [1.5, 0.7], paint: paintCell },
    eucariote: { env: 'micro', food: 'cellule', L: s => 4 + s * 4, ext: (L, sp) => [1.3 * L + 2, 1.3 * L + 2, sp === 2 ? 2.2 * L + 9 : 1.3 * L + 2], hit: 1.1, fp: [1.1, 1.1], paint: paintCell },
    colonia: { env: 'sea', food: 'mare', L: s => 2.5 + s * 2, ext: L => [2.85 * L + 2, 2.85 * L + 2], hit: 2.3, fp: [2.2, 2.2], parts: { key: 'cells', n: l => 3 + l }, spin: true, paint: paintColonia },
    artropode: { env: 'sea', food: 'mare', L: s => 6 + s * 6, ext: L => [1.75 * L + 2, 1 * L + 2, 1.3 * L + 2], hit: 1.1, fp: [1.1, 0.7], parts: { key: 'legs', n: l => 3 + l }, paint: paintArtropode },
    pesce: { env: 'sea', food: 'mare', L: s => 7 + s * 6, ext: L => [1.15 * L + 2, 0.8 * L + 2, 1.7 * L + 2], hit: 1.1, fp: [1.25, 0.45], paint: paintPesce },
    tetrapode: { env: 'land', food: 'terra', L: s => 7 + s * 5, ext: L => [1.8 * L + 2, 0.8 * L + 2], hit: 1.1, fp: [1.3, 0.5], paint: paintQuadruped },
    dino: { env: 'land', food: 'terra', L: s => 9 + s * 8, ext: L => [1.9 * L + 2, 0.75 * L + 2], hit: 1.2, fp: [1.2, 0.42], paint: paintQuadruped },
    mammifero: { env: 'land', food: 'terra', L: s => 7 + s * 5, ext: L => [1.65 * L + 2, 0.5 * L + 2], hit: 1.1, fp: [1.2, 0.5], paint: paintQuadruped },
    ominide: { env: 'land', food: 'ominide', L: s => 9 + s * 5.25, ext: L => [1.75 * L + 2, 0.8 * L + 2], hit: 1, fp: [0.7 / 1.5, 0.85 / 1.5], senseless: true, paint: paintOminide },
  };
  Object.keys(PLANS).forEach((k, i) => { PLANS[k].id = i; });
  // Velocità e percezione si vedono nel corpo, a tre livelli (0 lento / poco attento, 1 come i fondatori, 2 veloce /
  // sensi acuti): pochi, perché ogni livello è una cella in più nell'atlante. lv sceglie il fattore del livello.
  // Velocità: flagelli più lunghi, zampe e falcate più lunghe, coda più grande e corpo più affusolato.
  // Percezione: peli sensoriali e macchie oculari nelle cellule, occhi e antenne più grandi, orecchie nei mammiferi.
  const spLv = g => g.speed < 0.85 ? 0 : g.speed < 1.35 ? 1 : 2, seLv = g => P.senseless ? 1 : g.sense < 48 ? 0 : g.sense < 80 ? 1 : 2;
  const lv = (l, a, b) => l === 0 ? a : l === 2 ? b : 1;

  // Pittori: disegnano centrati nell'origine con la testa verso +x, visti dall'alto.
  // T = [corpo, scuro, contorno, luce, ombra]: il contorno è nel tono scuro dell'animale, non nero, e la luce viene dall'alto.
  // Ogni movimento usa sin(k·ph) con k intero, così il ciclo si chiude nei fotogrammi dell'atlante.
  // Sulla terraferma il colore neutro deriva tra toni plausibili: ocra, bruno e verde oliva per anfibi e rettili,
  // bruno e fulvo per le pellicce dei mammiferi; nell'acqua e al microscopio usa tutto il cerchio dei colori.
  // I predatori restano rossi per riconoscerli: sulla terra un bruno rossiccio, non un rosa acceso.
  const TMP_T = [0, 0, 0], landHue = hue => plan === 'mammifero' || plan === 'ominide' ? 18 + hue / 12 : 25 + hue / 4;
  // colore del corpo [tinta, saturazione %, luce %] in o: la chiarezza lum scala la luce
  function bodyHsl(hue, diet, lum, o) {
    let h = hue, s = 70, l = 62;
    if (P.env === 'land') { if (diet === 1) { h = 4 + hue * 0.35; s = 52; l = 45; } else { h = landHue(hue); s = 38; l = 52; } } else if (diet === 1) { s = 68; l = 55; }
    o[0] = h; o[1] = s; o[2] = Math.min(90, l * lum); return o;
  }
  function hslRgb(h, s, l, o) {
    s /= 100; l /= 100;
    const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
    o[0] = f(0); o[1] = f(8); o[2] = f(4); return o;
  }
  function tones(hue, diet, lum) {
    const c = bodyHsl(hue, diet, lum, TMP_T), h = c[0], s = c[1], l = c[2];
    const f = (s2, l2, a) => 'hsla(' + h + ',' + s2 + '%,' + l2 + '%,' + (a || 1) + ')';
    return [f(s, l), f(s, l * 0.5), f(s, l * 0.3, 0.85), f(s - 6, Math.min(86, l + 14)), f(s, l * 0.76)];
  }
  // rilievo delle forme tonde fuori dagli organismi (rocce, coralli): luce in alto a sinistra, bordo in ombra
  function gloss(c, x, y, rx, ry) {
    const g = c.createRadialGradient(x - rx * 0.3, y - ry * 0.4, 0, x, y, Math.max(rx, ry) * 1.05);
    g.addColorStop(0, 'rgba(255,255,255,0.32)'); g.addColorStop(0.4, 'rgba(255,255,255,0.04)'); g.addColorStop(0.72, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.3)');
    c.fillStyle = g; c.fill();
  }
  function ball(c, x, y, r, col) {
    c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); gloss(c, x, y, r, r);
  }
  // linea mediana morbida per i punti [x, y, w]: Catmull-Rom, e anche la semilarghezza w segue la spline
  function catmull(P, n) {
    const out = [];
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      for (let k = 0; k < n; k++) {
        const u = k / n, u2 = u * u, u3 = u2 * u, f = j => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * u + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * u2 + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * u3);
        out.push([f(0), f(1), Math.max(0.05, f(2))]);
      }
    }
    out.push(P[P.length - 1]); return out;
  }
  // contorno attorno alla linea mediana P = [[x, y, w], ...] (w semilarghezza), con gli estremi tondi; n suddivisioni
  // della spline per tratto. Gira in senso orario come arc(), così parti diverse nello stesso tracciato si sommano
  function tube(c, P, n) {
    const S = n > 1 ? catmull(P, n) : P, m = S.length - 1, R = Math.PI / 2, w = i => S[i][2] + GROW;
    const ang = i => { const a = S[Math.max(0, i - 1)], b = S[Math.min(m, i + 1)]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
    const pt = (i, a) => c.lineTo(S[i][0] + Math.cos(a) * w(i), S[i][1] + Math.sin(a) * w(i));
    const a0 = ang(0);
    c.moveTo(S[0][0] + Math.cos(a0 - R) * w(0), S[0][1] + Math.sin(a0 - R) * w(0));
    for (let i = 1; i < m; i++) pt(i, ang(i) - R);
    c.arc(S[m][0], S[m][1], w(m), ang(m) - R, ang(m) + R);
    for (let i = m - 1; i > 0; i--) pt(i, ang(i) + R);
    c.arc(S[0][0], S[0][1], w(0), a0 + R, a0 - R);
    c.closePath();
  }
  // cerchio pieno, allargato come le altre parti durante il contorno
  function disc(c, x, y, r) { c.moveTo(x + r + GROW, y); c.arc(x, y, r + GROW, 0, TAU); }
  // arto o appendice lungo p = [x0, y0, x1, y1, ...] da larghezza w0 a w1; con tre o più punti le giunture restano tonde
  function taper(c, p, w0, w1) {
    const k = p.length / 2 - 1, P = [];
    for (let i = 0; i <= k; i++) P.push([p[2 * i], p[2 * i + 1], (w0 + (w1 - w0) * i / k) / 2]);
    tube(c, P, k > 1 ? 4 : 1);
  }
  // tracciato chiuso morbido per i punti [x, y, ...]: Catmull-Rom chiusa in Bézier cubiche, nessun angolo
  function smooth(c, p) {
    const n = p.length / 2, q = i => (i + n) % n * 2;
    if (GROW) { // contorno: ogni punto si allontana dal baricentro
      let cx = 0, cy = 0; for (let i = 0; i < n; i++) { cx += p[2 * i] / n; cy += p[2 * i + 1] / n; }
      p = p.map((v, i) => { const j = i & ~1, dx = p[j] - cx, dy = p[j + 1] - cy, h = Math.hypot(dx, dy) || 1; return v + (i & 1 ? dy : dx) / h * GROW; });
    }
    c.moveTo(p[0], p[1]);
    for (let i = 0; i < n; i++) {
      const a = q(i - 1), b = q(i), d = q(i + 1), e = q(i + 2);
      c.bezierCurveTo(p[b] + (p[d] - p[a]) / 6, p[b + 1] + (p[d + 1] - p[a + 1]) / 6, p[d] - (p[e] - p[b]) / 6, p[d + 1] - (p[e + 1] - p[b + 1]) / 6, p[d], p[d + 1]);
    }
    c.closePath();
  }
  // volume visto dall'alto: il dorso in luce, i fianchi nel tono d'ombra; riempie il tracciato corrente con un'ellisse
  // sfumata di semiassi rx, ry attorno a (x, y)
  // il gradiente è di raggio 1 e si adatta con la trasformazione, così ne basta uno per tavolozza e per tela (riusato tra i fotogrammi)
  function vol(c, T, x, y, rx, ry) {
    const key = T[0] + T[3] + T[4], volGrads = c.vg || (c.vg = new Map());
    let g = volGrads.get(key);
    if (!g) {
      if (volGrads.size > 300) volGrads.clear();
      g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, T[3]); g.addColorStop(0.5, T[0]); g.addColorStop(1, T[4]);
      volGrads.set(key, g);
    }
    c.save(); c.translate(x, y); c.scale(rx, ry); c.fillStyle = g; c.fill(); c.restore();
  }
  // una figura sola: prima il contorno di tutte le parti, poi i riempimenti, così arti, collo e testa si fondono senza
  // linee alle giunture. parts = [[traccia, riempimento: colore o funzione che riempie]]. Il contorno è la stessa traccia
  // allargata di GROW (tube, disc e smooth la leggono) e riempita nel tono scuro: costa molto meno di un tratto
  let GROW = 0;
  function figure(c, L, T, parts) {
    GROW = Math.max(0.35, L * 0.04); c.fillStyle = T[2];
    for (const [path] of parts) { c.beginPath(); path(); c.fill(); }
    GROW = 0;
    for (const [path, fill] of parts) { c.beginPath(); path(); if (typeof fill === 'function') fill(); else { c.fillStyle = fill; c.fill(); } }
  }
  // macchie o bande morbide nel tono scuro, già tracciate dal chiamante
  function marks(c, T, a) { c.globalAlpha = a; c.fillStyle = T[1]; c.fill(); c.globalAlpha = 1; }
  // occhio piccolo e scuro con un riflesso, in coppia ai lati (x, ±y)
  function dots(c, x, y, r) {
    c.fillStyle = '#140c08'; c.beginPath(); c.arc(x, -y, r, 0, TAU); c.arc(x, y, r, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.arc(x + r * 0.3, -y - r * 0.3, r * 0.4, 0, TAU); c.arc(x + r * 0.3, y - r * 0.3, r * 0.4, 0, TAU); c.fill();
  }
  function paintCell(c, r, hue, diet, limbs, ph, T, sp, se) {
    const bac = plan === 'batterio', euk = plan === 'eucariote';
    c.lineCap = 'round'; c.lineJoin = 'round';
    if (!euk && se) { // pili: peli sottili che toccano l'ambiente, più lunghi e fitti con sensi più acuti
      const n = 4 + 6 * se, ln = r * 0.09 * se + 0.4; c.strokeStyle = T[3]; c.globalAlpha = 0.7; c.lineWidth = Math.max(0.4, r * 0.045); c.beginPath();
      for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU, ex = Math.cos(a) * r * (bac ? 1.35 : 1), ey = Math.sin(a) * r * (bac ? 0.6 : 1), h = Math.hypot(ex / (bac ? 1.8 : 1), ey) || 1; c.moveTo(ex, ey); c.lineTo(ex + ex / (bac ? 1.8 : 1) / h * ln, ey + ey / h * ln + 0.3 * ln * Math.sin(ph + i)); }
      c.stroke(); c.globalAlpha = 1;
    }
    if (bac || sp === 2) { // flagello: l'elica che gira, vista dall'alto, è un'onda che scorre verso la punta. Il batterio
      // lo ha sempre, più lungo se è più veloce; le altre cellule solo nelle discendenze veloci. Sempre dietro, a spingere:
      // davanti si leggerebbe come una cellula che va all'indietro. Più corto o assente costa meno da disegnare
      const x0 = bac ? -r * 1.35 : -r * 0.98, ln = bac ? (r * 1.2 + 9) * lv(sp, 0.6, 1.35) : r * 1.2 + 6;
      c.strokeStyle = T[0]; c.lineWidth = Math.max(0.8, r * 0.1); c.beginPath(); c.moveTo(x0, 0);
      for (let i = 1; i <= 18; i++) { const s = i / 18; c.lineTo(x0 - s * ln, Math.sin(s * 10 - ph * 2) * (r * 0.25 + 1.2) * Math.min(1, s * 3)); }
      c.stroke();
    }
    const g = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.5);
    g.addColorStop(0, 'hsla(' + hue + ',85%,88%,0.65)'); g.addColorStop(0.5, 'hsla(' + hue + ',70%,60%,0.35)'); g.addColorStop(1, 'hsla(' + hue + ',70%,38%,0.6)');
    c.fillStyle = g; c.strokeStyle = T[0]; c.lineWidth = Math.max(1, r * 0.1); c.beginPath();
    const rod = (w, h) => taper(c, [-w + h, 0, w - h, 0], 2 * h, 2 * h); // bastoncello con le punte tonde
    if (bac) rod(r * 1.4, r * 0.6);
    else for (let i = 0; i <= 32; i++) { // la membrana ondeggia; quella eucariote, senza parete, cambia forma
      const a = i / 32 * TAU, k = euk ? 1 + 0.06 * Math.sin(3 * a + ph) + 0.04 * Math.sin(5 * a - 2 * ph) : 1 + 0.035 * Math.sin(2 * a + ph);
      c.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k);
    }
    c.fill(); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = Math.max(0.5, r * 0.05); c.beginPath(); // doppio strato della membrana
    if (bac) rod(r * 1.25, r * 0.45); else c.arc(0, 0, r * 0.82, 0, TAU);
    c.stroke();
    if (euk) {
      c.strokeStyle = 'hsla(' + hue + ',80%,85%,0.45)'; c.lineWidth = Math.max(0.5, r * 0.05); c.beginPath(); // reticolo endoplasmatico attorno al nucleo
      for (const [q, a0, a1] of [[0.5, 0.5, 2.3], [0.6, 0.7, 2], [0.5, 3.6, 5.4], [0.6, 3.8, 5.1]]) { c.moveTo(r * 0.12 + Math.cos(a0) * r * q, Math.sin(a0) * r * q); c.arc(r * 0.12, 0, r * q, a0, a1); }
      c.stroke();
      ball(c, r * 0.12, 0, r * 0.36, 'hsl(' + (hue + 200) % 360 + ',45%,45%)');
      c.fillStyle = 'rgba(20,10,30,0.7)'; c.beginPath(); c.arc(r * 0.2, -r * 0.06, r * 0.12, 0, TAU); c.fill(); // nucleolo
      for (let i = 0; i < 3; i++) { // mitocondri con le creste interne
        const a = 1.2 + i * 2.1, x = Math.cos(a) * r * 0.66, y = Math.sin(a) * r * 0.66;
        c.fillStyle = '#ff8a5c'; c.strokeStyle = '#9a3a1c'; c.lineWidth = Math.max(0.4, r * 0.04);
        c.beginPath(); c.ellipse(x, y, r * 0.2, r * 0.1, a + 1.6, 0, TAU); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(x - Math.cos(a + 1.6) * r * 0.12, y - Math.sin(a + 1.6) * r * 0.12); c.quadraticCurveTo(x + Math.cos(a) * r * 0.05, y + Math.sin(a) * r * 0.05, x + Math.cos(a + 1.6) * r * 0.12, y + Math.sin(a + 1.6) * r * 0.12); c.stroke();
      }
      c.fillStyle = 'rgba(200,255,180,0.5)'; c.beginPath(); c.arc(-r * 0.5, r * 0.18, r * 0.15, 0, TAU); c.fill(); // vacuolo con una preda inglobata
      if (se) { c.fillStyle = '#ff5a2a'; c.beginPath(); c.arc(r * 0.62, -r * 0.3, r * 0.07 * (se + 0.4), 0, TAU); c.fill(); } // macchia oculare (stigma), davanti
      return;
    }
    // nucleoide: il DNA è un unico anello aggrovigliato, libero nel citoplasma (nessun nucleo)
    const ax = bac ? 2.2 : 1;
    c.strokeStyle = T[1]; c.lineWidth = Math.max(0.7, r * 0.09); c.lineJoin = 'round'; c.beginPath();
    for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU; c.lineTo(r * 0.32 * ax * (Math.sin(a) + 0.45 * Math.sin(3 * a + 1)), r * 0.3 * (0.8 * Math.cos(2 * a) + 0.4 * Math.cos(5 * a))); }
    c.stroke();
    c.fillStyle = 'hsla(' + hue + ',90%,85%,0.9)'; c.beginPath(); // ribosomi
    for (let i = 0; i < 10; i++) { const a = i * 2.4, d = r * (0.3 + 0.45 * (i * 0.618 % 1)); c.moveTo(Math.cos(a) * d * ax * 0.95, Math.sin(a) * d * (bac ? 0.6 : 1)); c.arc(Math.cos(a) * d * ax * 0.95 - r * 0.07, Math.sin(a) * d * (bac ? 0.6 : 1), Math.max(0.45, r * 0.07), 0, TAU); }
    c.fill();
  }
  function paintColonia(c, L, hue, diet, limbs, ph, T, sp, se) {
    // come Volvox: cellule unite in una sfera di gelatina; le piccole con i flagelli nuotano, le grandi e scure si riproducono
    const n = 3 + limbs, k = 1 + 0.04 * Math.sin(ph), R = L * (1.1 + 0.06 * n) * k, rc = Math.min(0.95 * L, R * Math.sin(Math.PI / n));
    c.fillStyle = 'hsla(' + hue + ',60%,55%,0.22)'; c.strokeStyle = 'hsla(' + hue + ',70%,80%,0.55)'; c.lineWidth = Math.max(0.6, L * 0.08);
    c.beginPath(); c.arc(0, 0, R + rc * 0.6, 0, TAU); c.fill(); c.stroke();
    c.strokeStyle = 'hsl(' + hue + ',70%,80%)'; c.lineWidth = Math.max(0.5, L * 0.06); c.lineCap = 'round'; c.beginPath();
    for (let i = 0; i < n; i++) if (i % 4) for (const s of [-0.35, 0.35]) { // due flagelli per cellula, battono a turno
      const a = i / n * TAU, b = a + s + 0.3 * Math.sin(ph + i * 1.7), x = Math.cos(a) * (R + rc * 0.7), y = Math.sin(a) * (R + rc * 0.7), f = lv(sp, 0.55, 1.5);
      c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * L * 0.25 * f, y + Math.sin(a) * L * 0.25 * f, x + Math.cos(b) * L * 0.45 * f, y + Math.sin(b) * L * 0.45 * f);
    }
    c.stroke();
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, germ = i % 4 === 0, x = Math.cos(a) * R, y = Math.sin(a) * R, r = rc * (germ ? 0.92 : 0.78);
      figure(c, L, T, [[() => disc(c, x, y, r), () => vol(c, germ ? [T[1], T[1], T[2], T[0], T[2]] : T, x, y, r, r)]]);
    }
    if (se) { // macchie oculari delle cellule che nuotano, come in Volvox: guidano la colonia verso la luce
      c.fillStyle = '#ff6a3a'; c.beginPath();
      for (let i = 0; i < n; i++) if (i % 4) { const a = i / n * TAU, d = R + rc * 0.35, rr = rc * 0.13 * (se + 0.5); c.moveTo(Math.cos(a) * d + rr, Math.sin(a) * d); c.arc(Math.cos(a) * d, Math.sin(a) * d, rr, 0, TAU); }
      c.fill();
    }
  }
  function paintArtropode(c, L, hue, diet, limbs, ph, T, sp, se) {
    const n = 3 + limbs, kl = lv(sp, 0.7, 1.35), ka = lv(se, 0.7, 1.4), ke = lv(se, 0.65, 1.45);
    if (diet === 1) { paintAnomalocaris(c, L, n, ph, T, sp, se); return; }
    // trilobite: scudo cefalico con spine genali, torace a segmenti (un paio di zampe ciascuno), pigidio, tre lobi in lunghezza
    const x0 = L * 0.4, x1 = -L * 0.6, d = (x0 - x1) / n, W = L * 0.62, w = x => W * (0.95 - 0.3 * (x0 - x) / (x0 - x1));
    const legs = () => {
      for (let i = 0; i < n; i++) for (const s of [-1, 1]) { // zampe che spuntano dai lati, a onda dalla coda alla testa
        const x = x0 - (i + 0.5) * d, m = Math.sin(ph + i * 0.9);
        taper(c, [x, s * w(x) * 0.8, x + (m * d * 0.6 - d * 0.2) * kl, s * (w(x) + L * 0.24 * kl)], L * 0.08, L * 0.05);
      }
      for (const s of [-1, 1]) taper(c, [L * 0.85, s * L * 0.12, L * (0.85 + 0.35 * ka), s * L * (0.12 + (0.18 + 0.04 * Math.sin(ph)) * ka), L * (0.85 + 0.6 * ka), s * L * (0.12 + 0.3 * ka)], L * 0.06, L * 0.03); // antenne
    };
    // contorno: cefalo, pleure tonde con la punta rivolta indietro, pigidio; spine genali lungo i lati del capo
    const p = [];
    for (let j = 0; j <= 6; j++) { const a = -Math.PI / 2 + j / 6 * Math.PI; p.push(x0 + Math.cos(a) * (L - x0), Math.sin(a) * W); }
    for (let i = 0; i < n; i++) { const x = x0 - i * d; p.push(x - d * 0.35, w(x) + L * 0.01, x - d * 0.9, w(x) + L * 0.05); }
    for (let j = 1; j < 6; j++) { const a = Math.PI / 2 + j / 6 * Math.PI; p.push(x1 + Math.cos(a) * (L + x1), Math.sin(a) * (w(x1) - L * 0.03)); }
    for (let i = n - 1; i >= 0; i--) { const x = x0 - i * d; p.push(x - d * 0.9, -w(x) - L * 0.05, x - d * 0.35, -w(x) - L * 0.01); }
    const shell = () => smooth(c, p), spines = () => { for (const s of [-1, 1]) taper(c, [x0 + L * 0.05, s * W * 0.92, x0 - L * 0.25, s * W * 1.02, x0 - L * 0.55, s * W * 0.98], L * 0.1, L * 0.02); };
    figure(c, L, T, [[legs, T[1]], [shell, () => vol(c, T, 0, 0, L, W)], [spines, T[4]]]);
    // lobo assiale rialzato (glabella sul capo) tra due solchi: i tre lobi del nome
    c.beginPath(); c.ellipse(L * 0.62, 0, L * 0.24, L * 0.17, 0, 0, TAU); taper(c, [x0, 0, x1 - L * 0.2, 0], L * 0.34, L * 0.14);
    c.fillStyle = T[3]; c.globalAlpha = 0.6; c.fill(); c.globalAlpha = 1; c.strokeStyle = T[4]; c.lineWidth = Math.max(0.4, L * 0.03); c.stroke();
    c.beginPath(); c.moveTo(x0, -W * 0.95); c.quadraticCurveTo(x0 + L * 0.06, 0, x0, W * 0.95); // solco tra capo e torace e tra i segmenti
    for (let i = 1; i <= n; i++) { const x = x0 - i * d; c.moveTo(x - d * 0.25, -w(x)); c.quadraticCurveTo(x + d * 0.1, 0, x - d * 0.25, w(x)); }
    c.strokeStyle = T[4]; c.lineWidth = Math.max(0.5, L * 0.035); c.lineCap = 'round'; c.stroke();
    c.fillStyle = '#1a1408'; c.beginPath(); // occhi a mezzaluna sulle guance
    for (const s of [-1, 1]) c.ellipse(L * 0.58, s * L * 0.33, L * 0.1 * ke, L * 0.06 * ke, s * 0.5, 0, TAU);
    c.fill();
  }
  function paintAnomalocaris(c, L, n, ph, T, sp, se) {
    // come Anomalocaris: lobi laterali che battono in un'onda dalla testa alla coda, due appendici frontali spinose e arricciate, occhi su peduncoli
    const y = x => L * 0.04 * Math.sin(ph) * x / L;
    const fan = () => { for (const s of [-1, 1]) for (let j = 0; j < 3; j++) { const a = Math.PI + s * (0.35 + j * 0.3); taper(c, [-L * 0.82, y(-L * 0.82), -L * 0.82 + Math.cos(a) * L * 0.42, y(-L) + Math.sin(a) * L * 0.42], L * 0.12, L * 0.06); } };
    const lobes = () => { // lobi natatori, a foglia: i posteriori sotto quelli davanti
      for (let i = n - 1; i >= 0; i--) {
        const x = L * 0.4 - i * L * 1.1 / n, m = Math.sin(ph * 2 - i * 0.9), ln = L * (0.4 + 0.06 * m) * lv(sp, 0.8, 1.2);
        for (const s of [-1, 1]) { const a = s * (1.95 + 0.3 * m), tx = x + Math.cos(a) * ln - L * 0.06, ty = y(x) + Math.sin(a) * ln; smooth(c, [x + L * 0.1, y(x) + s * L * 0.12, (x + tx) / 2 + L * 0.06, (y(x) + ty) / 2 + s * L * 0.02, tx, ty, (x + tx) / 2 - L * 0.1, (y(x) + ty) / 2, x - L * 0.12, y(x) + s * L * 0.12]); }
      }
    };
    const body = () => { const P = []; for (const [x, w] of [[0.72, 0.1], [0.62, 0.22], [0.4, 0.26], [0, 0.22], [-0.45, 0.15], [-0.86, 0.06]]) P.push([L * x, y(L * x), L * w]); tube(c, P, 4); };
    const arms = [];
    for (const s of [-1, 1]) { // appendici frontali: segmenti che si arricciano verso il centro, con spine sul lato interno
      const p = [L * 0.66, s * L * 0.1]; let a = s * 0.25, x = p[0], yy = p[1];
      const curl = 0.38 + 0.18 * Math.sin(ph);
      for (let k = 0; k < 6; k++) { const l = L * 0.17 * (1 - k * 0.08); x += Math.cos(a) * l; yy += Math.sin(a) * l; p.push(x, yy); a -= s * curl; }
      arms.push([s, p]);
    }
    figure(c, L, T, [[fan, T[1]], [lobes, () => vol(c, T, 0, 0, L * 0.9, L * 0.7)], [body, () => vol(c, T, 0, 0, L * 0.9, L * 0.28)], [() => { for (const [, p] of arms) taper(c, p, L * 0.11, L * 0.04); }, T[1]]]);
    c.strokeStyle = '#f4dcc8'; c.lineWidth = Math.max(0.4, L * 0.025); c.lineCap = 'round'; c.beginPath();
    for (const [s, p] of arms) for (let k = 2; k < p.length / 2 - 1; k++) { const dx = p[2 * k + 2] - p[2 * k - 2], dy = p[2 * k + 3] - p[2 * k - 1], h = Math.hypot(dx, dy) || 1; c.moveTo(p[2 * k], p[2 * k + 1]); c.lineTo(p[2 * k] - s * dy / h * L * 0.08, p[2 * k + 1] + s * dx / h * L * 0.08); }
    c.stroke();
    c.strokeStyle = T[1]; c.lineWidth = Math.max(0.6, L * 0.05); c.beginPath(); // occhi peduncolati
    const ks = lv(se, 0.75, 1.3);
    for (const s of [-1, 1]) { c.moveTo(L * 0.5, s * L * 0.15); c.quadraticCurveTo(L * 0.5, s * L * (0.15 + 0.13 * ks), L * (0.5 + 0.06 * ks), s * L * (0.15 + 0.21 * ks)); }
    c.stroke();
    dots(c, L * (0.5 + 0.06 * ks), L * (0.15 + 0.23 * ks), L * 0.07 * lv(se, 0.7, 1.4) + 0.35);
  }
  function paintPesce(c, L, hue, diet, limbs, ph, T, sp, se) {
    // nuota ondulando: un'onda corre dalla testa alla coda e cresce verso la coda
    const y = x => { const d = (L - x) / (1.9 * L); return L * 0.2 * d * d * Math.sin(ph - d * 4); };
    const kt = lv(sp, 0.8, 1.3), w = t => L * 0.33 * lv(sp, 1.1, 0.86) * Math.sin(Math.PI * (0.08 + 0.84 * Math.pow(t, 0.66))), xt = -L * 0.9, yt = y(xt), ta = Math.atan2(yt - y(xt + L * 0.2), -L * 0.2) - Math.PI;
    const tail = () => { // pinna caudale biforcuta, lobi con le punte arrotondate
      const ca = Math.cos(ta), sa = Math.sin(ta), p = [];
      for (const [x, yy] of [[0.05, -0.07], [-0.25, -0.15], [-0.58, -0.4], [-0.42, -0.12], [-0.38, 0], [-0.42, 0.12], [-0.58, 0.4], [-0.25, 0.15], [0.05, 0.07]]) p.push(xt + (x * ca - yy * sa) * L * kt, yt + (x * sa + yy * ca) * L * kt);
      smooth(c, p);
    };
    const fins = () => { // pinne pettorali (remano) e pelviche
      for (const s of [-1, 1]) for (const [x, ln, k] of [[L * 0.38, L * 0.45, 1], [-L * 0.3, L * 0.24, 0.5]]) {
        const yb = y(x) + s * w((L - x) / (1.9 * L)) * 0.8, a = s * (2.3 + k * 0.25 * Math.sin(ph + (s > 0 ? 0 : Math.PI))), tx = x + Math.cos(a) * ln, ty = yb + Math.sin(a) * ln;
        smooth(c, [x + L * 0.1, yb, x + Math.cos(a) * ln * 0.45 + L * 0.04, yb + Math.sin(a) * ln * 0.55, tx, ty, x + Math.cos(a) * ln * 0.55 - L * 0.04, yb + Math.sin(a) * ln * 0.35, x - L * 0.06, yb - s * L * 0.04]);
      }
    };
    const body = () => { const P = []; for (let i = 0; i <= 12; i++) { const t = i / 12, x = L - t * 1.9 * L; P.push([x, y(x), Math.max(L * 0.03, w(t))]); } tube(c, P, 2); };
    figure(c, L, T, [[tail, T[1]], [fins, T[1]], [body, () => vol(c, T, L * 0.1, 0, L, L * 0.34)]]);
    c.beginPath(); for (let i = 0; i <= 10; i++) { const x = L * 0.6 - i * L * 0.142; c.lineTo(x, y(x)); } // dorso più scuro con la pinna dorsale vista di taglio
    c.strokeStyle = T[4]; c.lineWidth = Math.max(0.6, L * 0.09); c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
    if (diet === 1) { // pesce corazzato con mascelle, come Dunkleosteus: placca sul capo e lame ossee al posto dei denti
      const P = []; for (let i = 0; i <= 6; i++) { const t = i / 6, x = L * 1.02 - t * L * 0.8; P.push([x, y(x), Math.max(L * 0.04, w(t * 0.42) * 1.06)]); }
      figure(c, L, T, [[() => tube(c, P, 2), () => vol(c, [T[1], T[1], T[2], T[4], T[2]], L * 0.6, 0, L * 0.45, L * 0.32)]]);
      c.strokeStyle = '#f4ead0'; c.lineWidth = Math.max(0.8, L * 0.07); c.beginPath(); c.ellipse(L * 0.86, y(L * 0.86), L * 0.13, L * 0.2, 0, -1.3, 1.3); c.stroke();
      c.strokeStyle = 'rgba(255,220,200,0.45)'; c.lineWidth = Math.max(0.5, L * 0.03); c.beginPath(); c.moveTo(L * 0.5, y(L * 0.5) - L * 0.24); c.quadraticCurveTo(L * 0.42, y(L * 0.42), L * 0.5, y(L * 0.5) + L * 0.24); c.stroke();
    } else {
      c.strokeStyle = T[4]; c.lineWidth = Math.max(0.5, L * 0.04); c.beginPath(); // opercoli delle branchie
      for (const s of [-1, 1]) { c.moveTo(L * 0.5, y(L * 0.5) + s * L * 0.28); c.quadraticCurveTo(L * 0.4, y(L * 0.45) + s * L * 0.12, L * 0.5, y(L * 0.5) + s * L * 0.02); }
      c.stroke();
    }
    c.save(); c.translate(0, y(L * 0.7)); dots(c, L * 0.72, L * 0.19, L * 0.055 * lv(se, 0.7, 1.5) + 0.35); c.restore();
  }
  function paintQuadruped(c, L, hue, diet, limbs, ph, T, sp, se) {
    if (plan === 'dino') return diet === 1 ? paintTeropode(c, L, ph, T, sp, se) : paintSauropode(c, L, ph, T, sp, se);
    if (plan === 'mammifero') return paintMammifero(c, L, diet, ph, T, sp, se);
    const kl = lv(sp, 0.8, 1.25);
    // tetrapode: sempre quattro zampe divaricate ai lati (gomiti e ginocchia in fuori), il corpo ondeggia a S come in una salamandra;
    // testa piatta e larga, a U, con gli occhi in cima al cranio
    const y = x => L * 0.1 * Math.sin(ph) * Math.sin(x / L * 2.2);
    const legs = () => {
      for (const [gx, f] of [[L * 0.5, 1], [-L * 0.5, -1]]) for (const s of [-1, 1]) { // passo a coppie diagonali
        const m = Math.cos(ph + (s * f > 0 ? Math.PI : 0)), a = s * (Math.PI / 2 - 0.55 * m - 0.15 * f), hy = y(gx) + s * L * 0.16;
        const ex = gx + Math.cos(a) * L * 0.32 * kl, ey = hy + Math.sin(a) * L * 0.32 * kl, fx = ex + L * (0.08 * f + 0.07), fy = ey + s * L * 0.07;
        tube(c, [[gx, hy, L * 0.1], [ex, ey, L * 0.065], [fx, fy, L * 0.055]], 4);
        for (const k of [-0.6, 0, 0.6]) { const da = Math.atan2(fy - ey, fx - ex) + k; taper(c, [fx, fy, fx + Math.cos(da) * L * 0.12, fy + Math.sin(da) * L * 0.12], L * 0.06, L * 0.03); } // dita divaricate
      }
    };
    const P = []; for (const [x, w] of [[-1.75, 0.015], [-1.3, 0.06], [-0.8, 0.14], [-0.3, 0.24], [0.15, 0.28], [0.5, 0.26], [0.74, 0.2], [0.94, 0.3], [1.14, 0.3], [1.3, 0.2], [1.38, 0.08]]) P.push([L * x, y(L * x), L * w]);
    figure(c, L, T, [[legs, T[4]], [() => tube(c, P, 4), () => vol(c, T, -L * 0.1, 0, L * 1.5, L * 0.31)]]);
    c.beginPath(); // macchie sul dorso
    for (let i = 0; i < 6; i++) { const x = L * (0.45 - i * 0.3), r = L * (0.075 - i * 0.008); c.moveTo(x + r, y(x)); c.arc(x, y(x) + (i % 2 ? 1 : -1) * L * 0.08, r, 0, TAU); }
    marks(c, T, 0.4);
    if (diet === 1) { c.strokeStyle = '#efe4c8'; c.globalAlpha = 0.7; c.lineWidth = Math.max(0.5, L * 0.035); c.beginPath(); for (const s of [-1, 1]) { c.moveTo(L * 0.98, y(L * 0.98) + s * L * 0.27); c.quadraticCurveTo(L * 1.3, y(L * 1.3) + s * L * 0.2, L * 1.4, y(L * 1.4)); } c.stroke(); c.globalAlpha = 1; } // bocca larga
    c.save(); c.translate(0, y(L * 1.0)); dots(c, L * 1.0, L * 0.13, L * 0.06 * lv(se, 0.7, 1.5) + 0.35); c.restore();
  }
  function paintSauropode(c, L, ph, T, sp, se) {
    // sauropode: corpo a botte, collo e coda lunghi che si assottigliano in un'unica linea, quattro zampe a colonna a passo diagonale
    const y = x => x < -L * 0.4 ? L * 0.22 * Math.sin(ph - (-L * 0.4 - x) / L * 1.6) * Math.pow((-L * 0.4 - x) / (L * 1.4), 1.5) : 0;
    const hy = L * 0.22 * Math.sin(ph), ny = x => x > L * 0.4 ? hy * Math.pow((x - L * 0.4) / (L * 1.25), 2) : 0, kl = lv(sp, 0.6, 1.5);
    const feet = () => {
      for (const [gx, f, k] of [[L * 0.3, 1, 0.9], [-L * 0.38, -1, 1]]) for (const s of [-1, 1]) {
        const fx = gx + L * 0.2 * kl * Math.cos(ph + (s * f > 0 ? Math.PI : 0));
        taper(c, [gx, s * L * 0.25, fx, s * L * 0.56], L * 0.3 * k, L * 0.26 * k);
      }
    };
    const P = []; for (const [x, w] of [[-1.8, 0.015], [-1.4, 0.06], [-1.0, 0.13], [-0.6, 0.3], [-0.15, 0.49], [0.25, 0.44], [0.5, 0.25], [0.78, 0.14], [1.15, 0.1], [1.45, 0.085], [1.6, 0.11], [1.74, 0.09], [1.8, 0.05]]) P.push([L * x, y(L * x) + ny(L * x), L * w]);
    figure(c, L, T, [[feet, T[4]], [() => tube(c, P, 4), () => vol(c, T, -L * 0.1, 0, L * 1.5, L * 0.5)]]);
    c.fillStyle = T[1]; c.globalAlpha = 0.5; c.beginPath(); // piedi: le unghie tonde in fondo alle colonne
    for (const [gx, f, k] of [[L * 0.3, 1, 0.9], [-L * 0.38, -1, 1]]) for (const s of [-1, 1]) { const fx = gx + L * 0.2 * kl * Math.cos(ph + (s * f > 0 ? Math.PI : 0)); c.moveTo(fx + L * 0.1 * k, s * L * 0.6); c.ellipse(fx, s * L * 0.6, L * 0.1 * k, L * 0.07 * k, 0, 0, TAU); }
    c.fill(); c.globalAlpha = 1;
    c.beginPath(); // bande morbide sul dorso
    for (let i = 0; i < 6; i++) { const x = L * (0.4 - i * 0.24), h = L * (0.34 - Math.abs(i - 2) * 0.05); c.moveTo(x + L * 0.05, y(x)); c.ellipse(x, y(x), L * 0.05, h, 0, 0, TAU); }
    marks(c, T, 0.28);
    c.save(); c.translate(0, ny(L * 1.65)); dots(c, L * 1.66, L * 0.07, L * 0.03 * lv(se, 0.7, 1.6) + 0.35); c.restore();
  }
  function paintTeropode(c, L, ph, T, sp, se) {
    // teropode: bipede su due zampe posteriori robuste a passo alterno, braccia minuscole, testa grande e coda rigida come contrappeso;
    // corpo, collo e testa sono un'unica sagoma morbida, larga sulle guance e stretta sul muso
    const sw = Math.sin(ph), y = x => x < 0 ? -L * 0.09 * sw * x / L : L * 0.03 * sw * x / L;
    const legs = () => {
      for (const s of [-1, 1]) { // una zampa avanti, l'altra indietro, con tre dita in avanti
        const m = Math.cos(ph + (s > 0 ? Math.PI : 0)) * lv(sp, 0.7, 1.3), fx = L * 0.02 + L * 0.5 * m, fy = s * L * 0.42;
        tube(c, [[-L * 0.08, s * L * 0.16, L * 0.17], [L * 0.02 + L * 0.22 * m, s * L * 0.4, L * 0.1], [fx, fy, L * 0.065]], 4);
        for (const a of [-0.45, 0, 0.45]) taper(c, [fx, fy, fx + Math.cos(a) * L * 0.17, fy + Math.sin(a) * L * 0.17], L * 0.08, L * 0.035);
      }
    };
    const arms = () => { for (const s of [-1, 1]) taper(c, [L * 0.28, s * L * 0.14, L * 0.36, s * L * (0.25 + 0.03 * sw), L * 0.45, s * L * 0.23], L * 0.08, L * 0.05); };
    const P = []; for (const [x, w] of [[-1.75, 0.015], [-1.25, 0.06], [-0.7, 0.15], [-0.2, 0.25], [0.2, 0.22], [0.42, 0.13], [0.58, 0.2], [0.76, 0.28], [0.98, 0.23], [1.16, 0.14], [1.26, 0.07]]) P.push([L * x, y(L * x), L * w]);
    figure(c, L, T, [[legs, T[4]], [arms, T[4]], [() => tube(c, P, 4), () => vol(c, T, -L * 0.1, 0, L * 1.4, L * 0.27)]]);
    c.beginPath(); // strisce scure sul dorso, morbide, più strette verso la coda
    for (let i = 0; i < 7; i++) { const x = L * (0.3 - i * 0.24), h = L * (0.19 - i * 0.022); c.moveTo(x + L * 0.045, y(x)); c.ellipse(x, y(x), L * 0.045, h, 0, 0, TAU); }
    marks(c, T, 0.45);
    c.save(); c.translate(0, y(L * 0.8)); // linea della bocca, arcate sopra gli occhi, occhi
    c.strokeStyle = T[1]; c.lineWidth = Math.max(0.5, L * 0.035); c.lineCap = 'round'; c.beginPath();
    for (const s of [-1, 1]) { c.moveTo(L * 0.7, s * L * 0.2); c.quadraticCurveTo(L * 1.02, s * L * 0.17, L * 1.2, s * L * 0.05); }
    c.stroke();
    c.fillStyle = T[1]; c.globalAlpha = 0.4; c.beginPath(); c.ellipse(L * 0.74, 0, L * 0.1, L * 0.05, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
    dots(c, L * 0.82, L * 0.13, L * 0.035 * lv(se, 0.7, 1.6) + 0.35);
    c.restore();
  }
  function paintMammifero(c, L, diet, ph, T, sp, se) {
    // mammifero: zampe dritte sotto il corpo (dall'alto si vedono avanzare oltre spalle e anche), orecchie, muso e naso rosa
    const legs = () => {
      for (const [gx, f] of [[L * 0.4, 1], [-L * 0.45, -1]]) for (const s of [-1, 1]) {
        const m = Math.cos(ph + (s * f > 0 ? Math.PI : 0)), fx = gx + L * 0.34 * lv(sp, 0.7, 1.3) * m;
        tube(c, [[gx, s * L * 0.17, L * 0.09], [(gx + fx) / 2, s * L * 0.28, L * 0.07], [fx, s * L * 0.34, L * 0.06]], 3);
      }
    };
    const tail = () => taper(c, diet === 1 ? [-L * 0.72, 0, -L * 1.1, L * 0.15 * Math.sin(ph), -L * 1.5, L * 0.2 * Math.sin(ph - 1)] : [-L * 0.72, 0, -L * 1.05, L * 0.08 * Math.sin(ph)], L * 0.13, L * 0.07);
    const hy = L * 0.04 * Math.sin(ph * 2), q = diet === 1 ? 1 : 0, rot = (x, yy) => [L * 0.58 + x * Math.cos(hy / L) - yy * Math.sin(hy / L), x * Math.sin(hy / L) + yy * Math.cos(hy / L)];
    const P = [[-L * 0.86, 0, L * 0.1], [-L * 0.6, 0, L * 0.25], [-L * 0.1, 0, L * 0.27], [L * 0.32, 0, L * 0.24], [L * 0.52, 0, L * 0.15]];
    for (const [x, w] of [[0.12, 0.2], [0.26, 0.2], [0.42, 0.12 + 0.03 * q], [0.52, 0.07]]) { const [px, py] = rot(L * x, 0); P.push([px, py, L * w]); }
    const ears = () => {
      for (const s of [-1, 1]) {
        const e = q ? [[0.2, 0.08], [0.09, 0.25], [0.15, 0.34], [0.3, 0.14]] : [[0.16, 0.1], [0.0, 0.24], [-0.17, 0.32], [-0.13, 0.2], [0.06, 0.08]]; // a punta morbida o lunghe all'indietro
        const ke = lv(se, 0.7, 1.4); smooth(c, e.flatMap(([x, yy]) => rot(L * (0.1 + (x - 0.1) * ke), s * L * (0.08 + (yy - 0.08) * ke))));
      }
    };
    figure(c, L, T, [[legs, T[4]], [tail, T[0]], [() => tube(c, P, 4), () => vol(c, T, -L * 0.05, 0, L * 0.95, L * 0.3)], [ears, T[4]]]);
    c.beginPath();
    if (q) for (let i = 0; i < 4; i++) { const x = L * (0.3 - i * 0.28); c.moveTo(x, -L * 0.27); c.quadraticCurveTo(x - L * 0.14, 0, x, L * 0.27); c.quadraticCurveTo(x - L * 0.06, 0, x, -L * 0.27); } // strisce del predatore
    else c.ellipse(-L * 0.08, 0, L * 0.6, L * 0.07, 0, 0, TAU); // riga scura sul dorso
    marks(c, T, 0.4);
    c.save(); c.translate(L * 0.58, 0); c.rotate(hy / L);
    c.fillStyle = '#d98c8c'; c.beginPath(); c.arc(L * (0.6 - 0.02 * q), 0, L * 0.045 + 0.3, 0, TAU); c.fill(); // naso
    c.strokeStyle = 'rgba(40,30,24,0.45)'; c.lineWidth = Math.max(0.3, L * 0.015); c.beginPath(); // baffi
    for (const s of [-1, 1]) for (const k of [0.6, 1]) { c.moveTo(L * 0.52, s * L * 0.06); c.quadraticCurveTo(L * 0.6, s * L * 0.16 * k, L * 0.66, s * L * 0.26 * k); }
    c.stroke();
    dots(c, L * 0.34, L * (q ? 0.1 : 0.12), L * 0.04 * lv(se, 0.75, 1.4) + 0.3);
    c.restore();
  }
  function paintOminide(c, L, hue, diet, limbs, ph, T, sp) {
    // bipede visto dall'alto: capelli sul capo, viso davanti, spalle e braccia nude, pelle di animale sulla schiena;
    // le braccia oscillano al contrario delle gambe; il cacciatore porta una lancia con la punta di pietra
    const sl = 54 + hue % 30 * 0.5, skin = ['hsl(24,42%,' + sl + '%)', '', 'hsla(20,40%,' + sl * 0.3 + '%,0.85)', 'hsl(26,44%,' + (sl + 12) + '%)', 'hsl(22,42%,' + sl * 0.8 + '%)'];
    const hide = diet === 1 ? ['#94402a', '', 'rgba(50,18,10,0.85)', '#bc6a48', '#6a2c1c'] : ['#9a7448', '', 'rgba(46,28,16,0.85)', '#c09868', '#6e5030'], hand = []; // il cacciatore ha la pelle tinta d'ocra rossa
    const legs = () => { for (const s of [-1, 1]) { const m = s * Math.sin(ph), fx = L * 0.42 * lv(sp, 0.7, 1.3) * m; tube(c, [[-L * 0.04, s * L * 0.15, L * 0.1], [fx * 0.5, s * L * 0.18, L * 0.08], [fx, s * L * 0.19, L * 0.065], [fx + L * 0.1, s * L * 0.2, L * 0.06]], 3); } };
    const arms = () => {
      hand.length = 0;
      for (const s of [-1, 1]) { const m = -s * Math.sin(ph), hx = L * 0.4 * m + L * 0.04, hyy = s * L * 0.5; tube(c, [[0, s * L * 0.36, L * 0.09], [L * 0.2 * m, s * L * 0.46, L * 0.07], [hx, hyy, L * 0.06]], 4); disc(c, hx, hyy, L * 0.075); hand.push(hx, hyy); }
    };
    const torso = () => tube(c, [[0, -L * 0.34, L * 0.14], [L * 0.03, 0, L * 0.17], [0, L * 0.34, L * 0.14]], 4);
    const pelt = () => smooth(c, [L * 0.03, -L * 0.36, -L * 0.01, 0, L * 0.03, L * 0.36, -L * 0.08, L * 0.45, -L * 0.18, L * 0.26, -L * 0.2, 0, -L * 0.17, -L * 0.27, -L * 0.08, -L * 0.45]);
    const head = () => disc(c, L * 0.07, 0, L * 0.2);
    figure(c, L, T, [[legs, skin[4]], [arms, () => vol(c, skin, 0, 0, L * 0.3, L * 0.6)], [torso, () => vol(c, skin, L * 0.03, 0, L * 0.2, L * 0.45)], [pelt, () => vol(c, hide, -L * 0.08, 0, L * 0.16, L * 0.45)], [head, () => vol(c, skin, L * 0.1, 0, L * 0.2, L * 0.2)]]);
    c.beginPath(); smooth(c, [L * 0.13, -L * 0.18, L * 0.05, -L * 0.04, L * 0.07, L * 0.12, L * 0.13, L * 0.18, -L * 0.04, L * 0.2, -L * 0.15, L * 0.07, -L * 0.14, -L * 0.1, -L * 0.03, -L * 0.2]); // capelli: il viso spunta davanti
    const g = c.createRadialGradient(L * 0.0, -L * 0.03, 0, L * 0.02, 0, L * 0.2); g.addColorStop(0, '#5a3e2a'); g.addColorStop(0.6, '#33231a'); g.addColorStop(1, '#1e140e');
    c.fillStyle = g; c.fill();
    if (diet === 1) { // lancia nella mano destra, punta di pietra in avanti
      const hx = hand[2], hyy = hand[3];
      const tip = () => smooth(c, [hx + L * 1.0, hyy - L * 0.075, hx + L * 1.12, hyy - L * 0.15, hx + L * 1.34, hyy - L * 0.1, hx + L * 1.12, hyy - L * 0.02]); // punta di pietra a foglia
      figure(c, L, [, , hide[2]], [[() => taper(c, [hx - L * 0.7, hyy + L * 0.05, hx + L * 1.04, hyy - L * 0.08], L * 0.07, L * 0.05), '#cdb184'], [tip, '#6d7480']]);
    }
  }

  // ---------- atlante di sprite ----------
  // Una cella per secchiello visivo: piano, dieta, tinta (passi di 15°), chiarezza e taglia (passi ×1,25), arti, fotogramma.
  // Celle riusate per ultimo uso (LRU); se servono tutte nello stesso fotogramma si disegna in vettoriale.
  const CELL = 64, COLS = 16, SLOTS = 256, FR = 8, Q = 1.25, LQ = Math.log(Q);
  const slots = [], angs = [], lens = [], twk = [], GLOW = [[2, 0.16], [0.8, 0.85]], SHIP = [[3.5, 'rgba(122,240,255,0.3)'], [1.6, '#fff']];
  function newAtlas() {
    const r = Math.ceil(CELL * DPR) / CELL;
    return { x: layer(CELL * COLS, CELL * SLOTS / COLS, r), r, map: new Map(), keys: [], used: [], inv: [], hw: [], hb: [], hh: [], dpr: DPR };
  }
  function hueOf(g) { return g.diet === 1 ? g.hue % 40 : g.hue; }
  // chiarezza a passi larghi (×1,6, 7 livelli da 0,1 a 1,6): ogni livello in più moltiplica per 8 le celle di un genoma, e
  // a passi di ×1,25 una popolazione che varia ne occupava tante da svuotare l'atlante a ogni giro di fotogrammi
  const LQL = Math.log(1.6), lumQ = g => clamp(Math.round(Math.log(g.lum) / LQL), -5, 1), lumOf = lq => Math.exp(lq * LQL);
  function slotOf(a) {
    const g = a.g, diet = g.diet, hq = Math.round(hueOf(g) / 15) % 24, sq = clamp(Math.round(Math.log(g.size * sizeBias) / LQ), -8, 11);
    const limbs = P.parts ? g.limbs : 0, sp = spLv(g), se = seLv(g), fr = a._r ? 0 : Math.floor(a.ph / TAU * FR) % FR, A = atlas, lq = lumQ(g);
    const key = ((((((P.id * 2 + diet) * 24 + hq) * 7 + lq + 5) * 20 + sq + 8) * 6 + limbs) * 9 + sp * 3 + se) * FR + fr;
    let k = A.map.get(key);
    if (k === undefined) {
      k = A.keys.length;
      if (k >= SLOTS) {
        k = 0; for (let i = 1; i < SLOTS; i++) if (A.used[i] < A.used[k]) k = i;
        if (A.used[k] === frameNo) return -1;
        A.map.delete(A.keys[k]);
      }
      A.keys[k] = key; A.map.set(key, k);
      const L = P.L(Math.pow(Q, sq)), e = P.ext(L, sp), eb = e.length > 2 ? e[2] : e[0], s = Math.min(1, (CELL / 2 - 1) / Math.max(e[0], e[1], eb)), x = A.x;
      const cx = (k % COLS + 0.5) * CELL, cy = (Math.floor(k / COLS) + 0.5) * CELL;
      A.inv[k] = 1 / (L * s); A.hw[k] = Math.min(CELL / 2, e[0] * s + 1); A.hb[k] = Math.min(CELL / 2, eb * s + 1); A.hh[k] = Math.min(CELL / 2, e[1] * s + 1);
      x.setTransform(A.r, 0, 0, A.r, 0, 0); x.clearRect(cx - CELL / 2, cy - CELL / 2, CELL, CELL);
      x.save(); x.beginPath(); x.rect(cx - CELL / 2, cy - CELL / 2, CELL, CELL); x.clip(); x.translate(cx, cy); x.scale(s, s);
      P.paint(x, L, hq * 15, diet, limbs, fr / FR * TAU, tones(hq * 15, diet, lumOf(lq)), sp, se);
      x.restore();
    }
    A.used[k] = frameNo;
    return k;
  }
  // Livelli di dettaglio (LOD) per la misura sullo schermo Lpx = L·zoom, con isteresi per non sfarfallare al confine:
  // 0 sprite dell'atlante (vettoriale se lo sprite andrebbe ingrandito e i vicini sono pochi), 1 sagoma, 2 punto.
  // Gli addormentati seguono le stesse soglie dei vivi, ma con un solo fotogramma: centinaia di genomi diversi per otto
  // fotogrammi riempirebbero l'atlante (256 celle); se l'atlante è comunque pieno, l'organismo diventa una sagoma.
  const SOFT = [[1.2, 0.45], [0.85, 0.6]], LOD_IN = [0, 4.5, 1.7], LOD_OUT = [3.5, 1.3, 0], NEAR_Q = 1.6, NEAR_MAX = 24;
  function lodOf(a, px) {
    let l = a.lod | 0;
    if (l === 0 && px < LOD_OUT[0]) l = 1;
    if (l === 1 && px < LOD_OUT[1]) l = 2; else if (l === 1 && px > LOD_IN[1]) l = 0;
    if (l === 2 && px > LOD_IN[2]) l = 1;
    return (a.lod = l);
  }
  const shapes = new Map();
  function drawAgents(list) {
    if (!atlas || atlas.dpr !== DPR) atlas = newAtlas();
    const n = list.length, sh = env.sh, A = atlas, Z = cam.z * DPR, OX = (W / 2 - cam.x * cam.z) * DPR, OY = (H / 2 - cam.y * cam.z) * DPR;
    let near = 0;
    // prima tutte le scritture nell'atlante, poi le letture
    for (let i = 0; i < n; i++) {
      const a = list[i]; lens[i] = bodyL(a); angs[i] = Math.atan2(a.vy, a.vx) + (P.spin ? a.ph * 0.1 : 0);
      slots[i] = lodOf(a, lens[i] * cam.z) === 0 ? slotOf(a) : -2;
      if (slots[i] === -1) { slots[i] = -2; a.lod = 1; }
      if (slots[i] >= 0 && lens[i] * A.inv[slots[i]] * cam.z > NEAR_Q) near++;
    }
    // ombre: un solo tracciato di ellissi dritte che seguono l'orientamento, così le ombre vicine si fondono
    // ombra morbida: un alone largo e leggero e un nucleo più scuro, al posto di un'ellisse dal bordo netto
    for (const [k, al] of SOFT) {
      ctx.fillStyle = 'rgba(0,0,0,' + sh[2] * al + ')'; ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (slots[i] === -2) continue;
        const a = list[i], L = lens[i], off = (sh[0] + L * sh[1]) * (1 + sh[3] * Math.sin(a.ph * 0.13)), x = a.x + off * 0.55, y = a.y + off * 0.85;
        const c = Math.cos(angs[i]), s = Math.sin(angs[i]), u = (L * P.fp[0] * k) ** 2, v = (L * P.fp[1] * k) ** 2, rx = Math.sqrt(u * c * c + v * s * s);
        ctx.moveTo(x + rx, y); ctx.ellipse(x, y, rx, Math.sqrt(u * s * s + v * c * c), 0, 0, TAU);
      }
      ctx.fill();
    }
    shapes.forEach(b => { b.length = 0; });
    for (let i = 0; i < n; i++) {
      const a = list[i], k = slots[i], L = lens[i], c = Math.cos(angs[i]), s = Math.sin(angs[i]);
      if (k === -2) { const key = hueKey(a.g) * 4 + (a.lod === 2 ? 1 : L * 1.1 * P.fp[1] * cam.z < 1.5 ? 2 : 0); let b = shapes.get(key); if (!b) shapes.set(key, b = []); b.push(i); continue; }
      const vec = near <= NEAR_MAX && L * A.inv[k] * cam.z > NEAR_Q;
      if (vec) {
        const hue = hueOf(a.g);
        ctx.setTransform(Z * c, Z * s, -Z * s, Z * c, OX + Z * a.x, OY + Z * a.y);
        ctx.save(); P.paint(ctx, L, hue, a.g.diet, P.parts ? a.g.limbs : 0, a.ph, tones(hue, a.g.diet, a.g.lum), spLv(a.g), seLv(a.g)); ctx.restore();
        continue;
      }
      const q = L * A.inv[k], hw = A.hw[k], hb = A.hb[k], hh = A.hh[k];
      ctx.setTransform(Z * c * q, Z * s * q, -Z * s * q, Z * c * q, OX + Z * a.x, OY + Z * a.y);
      ctx.drawImage(A.x.canvas, ((k % COLS + 0.5) * CELL - hb) * A.r, ((Math.floor(k / COLS) + 0.5) * CELL - hh) * A.r, (hb + hw) * A.r, 2 * hh * A.r, -hb, -hh, hb + hw, 2 * hh);
    }
    setWorld();
    // sagome e punti: un tracciato per colore (tinta a passi di 15°, chiarezza, dieta). Il contorno è un ovale scuro più grande sotto
    // il corpo, non stroke(), che con migliaia di organismi lontani costa il doppio; le sagome più sottili di 1,5 px non
    // l'hanno, a quella misura le scurirebbe soltanto. Ovali da otto archi quadratici (OV): un quinto del costo di ellipse().
    const dot = 1.8 / cam.z, rim = 0.4 / cam.z;
    const ovals = (b, d) => {
      ctx.beginPath();
      for (const i of b) {
        const a = list[i], L = lens[i] * 1.1, x = a.x, y = a.y, c = Math.cos(angs[i]), s = Math.sin(angs[i]), k = OVK[spLv(a.g)], rx = L * P.fp[0] * k + d, ry = Math.max(L * P.fp[1] / k, 0.8 / cam.z) + d;
        const ux = c * rx, uy = s * rx, vx = -s * ry, vy = c * ry;
        ctx.moveTo(x + ux, y + uy);
        for (let k = 0; k < 32; k += 4) ctx.quadraticCurveTo(x + ux * OV[k] + vx * OV[k + 1], y + uy * OV[k] + vy * OV[k + 1], x + ux * OV[k + 2] + vx * OV[k + 3], y + uy * OV[k + 2] + vy * OV[k + 3]);
      }
      ctx.fill();
    };
    shapes.forEach((b, key) => {
      if (!b.length) return;
      const g = list[b[0]].g, T = tones(hueOf(g), g.diet, lumOf(lumQ(g)));
      if (key & 1) { ctx.fillStyle = T[0]; ctx.beginPath(); for (const i of b) ctx.rect(list[i].x - dot / 2, list[i].y - dot / 2, dot, dot); ctx.fill(); return; }
      if (key & 2) { ctx.fillStyle = T[0]; ovals(b, 0); return; }
      ctx.fillStyle = T[1]; ovals(b, rim); ctx.fillStyle = T[0]; ovals(b, -rim);
    });
  }
  // OV: per ogni ottavo di giro, punto di controllo (a 22,5° oltre, distanza 1/cos 22,5°) e punto d'arrivo, in coseno e seno
  const OVK = [0.9, 1, 1.12]; // da lontano la sagoma dei veloci è più lunga e stretta, come il corpo affusolato da vicino
  const OV = []; for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4, b = (k + 1) * Math.PI / 4, q = 1 / Math.cos(Math.PI / 8); OV.push(Math.cos(a) * q, Math.sin(a) * q, Math.cos(b), Math.sin(b)); }
  function hueKey(g) { return ((Math.round(hueOf(g) / 15) % 24) * 2 + g.diet) * 7 + lumQ(g) + 5; }
  function drawFood(food) { // tutto il cibo in pochi tracciati: corpo, poi riflesso o alone
    if (P.env === 'land') {
      const fruit = plan === 'ominide';
      ctx.fillStyle = fruit ? '#c9a15a' : '#62c85d'; ctx.beginPath();
      for (const f of food) {
        if (fruit) for (let j = 0; j < 2; j++) { const x = f.x + Math.cos(f.ph + j * 3.14) * f.r * 0.55, y = f.y + Math.sin(f.ph + j * 3.14) * f.r * 0.55, r = f.r * 0.65; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
        else { // foglia: due curve tra le punte
          const c = Math.cos(f.ph) * f.r * 1.5, s = Math.sin(f.ph) * f.r * 1.5, nx = -Math.sin(f.ph) * f.r * 1.6, ny = Math.cos(f.ph) * f.r * 1.6;
          ctx.moveTo(f.x - c, f.y - s); ctx.quadraticCurveTo(f.x + nx, f.y + ny, f.x + c, f.y + s); ctx.quadraticCurveTo(f.x - nx, f.y - ny, f.x - c, f.y - s);
        }
      }
      ctx.fill();
      ctx.strokeStyle = fruit ? 'rgba(90,40,20,0.55)' : 'rgba(25,80,25,0.6)'; ctx.lineWidth = 0.6; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath();
      for (const f of food) { const r = f.r * 0.4, x = f.x - r, y = f.y - r; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
      ctx.fill();
    } else {
      const c = P.food === 'cellule' ? '200,255,180' : '160,255,220';
      for (const [k, al] of GLOW) {
        ctx.fillStyle = 'rgba(' + c + ',' + al + ')'; ctx.beginPath();
        for (const f of food) { const x = f.x + Math.sin(t + f.ph) * 1.5, y = f.y + Math.cos(t * 0.8 + f.ph) * 1.5, r = f.r * k; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
        ctx.fill();
      }
    }
  }

  // ---------- civiltà ----------
  // le terre emerse vengono dal campo procedurale del mondo (TERRAIN.civ): il continente di casa è attorno a HOME
  function onLand(x, y) { return civElev(x, y) > 0.02; }
  function addSettlement(x, y) {
    for (let k = 0; k < 40; k++) {
      const px = x !== undefined ? x + rnd(-25, 25) : rnd(hab.x0 + 10, hab.x1 - 10), py = y !== undefined ? y + rnd(-25, 25) : rnd(hab.y0 + 10, hab.y1 - 10);
      if (!onLand(px, py)) continue;
      const n = { x: px, y: py, size: 1, links: [], age: 0, hue: rnd(30, 55) };
      let best = null, bd = 1e9;
      for (const o of nodes) { const d = Math.hypot(o.x - px, o.y - py); if (d < bd) { bd = d; best = o; } }
      if (best && bd < 160) n.links.push(best);
      nodes.push(n); births++;
      fx.push({ type: 'ring', x: px, y: py, r: 3, life: 0.6, c: '#ffd36b' });
      return n;
    }
    return null;
  }
  function stepCivilta(dt) {
    for (const n of nodes) { n.age += dt; n.size = Math.min(8, n.size + dt * 0.03 * foodMul); }
    if (nodes.length < cap * 0.8 && Math.random() < dt * 0.4 * foodMul) {
      const src = nodes.length ? nodes[Math.floor(Math.random() * nodes.length)] : null;
      addSettlement(src ? src.x : undefined, src ? src.y : undefined);
    }
    // carovane / traffico sui collegamenti
    if (Math.random() < dt * nodes.length * 0.05 && parts.length < 300) {
      const n = nodes[Math.floor(Math.random() * nodes.length)];
      if (n && n.links.length) { const o = n.links[0]; parts.push({ x: n.x, y: n.y, tx: o.x, ty: o.y, k: 0, life: 3, c: '#fff2c2', path: 1 }); }
    }
    gen = Math.max(gen, nodes.length);
  }
  // le terre si spengono a gradini man mano che le luci delle città si accendono
  function litLevel() { return Math.round(Math.min(1, nodes.length / Math.max(30, cap * 0.6)) * 12) / 12; }
  function drawCivilta() {
    // lontano le città restano punti visibili: misura minima in px dello schermo
    const v = view(40 / cam.z), u = 1 / Math.min(1, cam.z), rad = n => Math.max(1.5 + n.size * 0.7, 2.2 / cam.z), vis = nodes.filter(n => n.x > v.x0 && n.x < v.x1 && n.y > v.y0 && n.y < v.y1);
    ctx.strokeStyle = 'rgba(255,211,107,0.35)'; ctx.lineWidth = u; ctx.beginPath();
    for (const n of nodes) for (const o of n.links) { ctx.moveTo(n.x, n.y); ctx.lineTo(o.x, o.y); }
    ctx.stroke();
    for (const n of vis) { const r = rad(n); ctx.drawImage(scene.glow, n.x - r * 4, n.y - r * 4, r * 8, r * 8); }
    // nucleo e quartieri: più luci attorno man mano che l'insediamento cresce
    if (cam.z > 0.5) {
      ctx.fillStyle = 'rgba(255,236,180,0.85)'; ctx.beginPath();
      for (const n of vis) { const r = 1.5 + n.size * 0.7; for (let i = 1; i < n.size; i++) { const x = n.x + Math.cos(i * 2.4) * r * 0.9, y = n.y + Math.sin(i * 2.4) * r * 0.9; ctx.moveTo(x + r * 0.22, y); ctx.arc(x, y, r * 0.22, 0, TAU); } }
      ctx.fill();
    }
    ctx.fillStyle = '#fff6d0'; ctx.beginPath();
    for (const n of vis) { const r = rad(n) * 0.5; ctx.moveTo(n.x + r, n.y); ctx.arc(n.x, n.y, r, 0, TAU); }
    ctx.fill();
  }

  // ---------- spazio ----------
  function makeSystem() {
    bodies = []; ships = [];
    if (plan === 'sistema') {
      const cx = W * 0.5, cy = H * 0.5;
      bodies.push({ name: 'Sole', x: cx, y: cy, r: 16, c: '#ffd36b', star: true, orb: 0 });
      const P = [['Terra', 50, '#4fa3ff', 6, true], ['Luna', 0, '#cfcfcf', 2.4], ['Marte', 80, '#ff6b4a', 4.5], ['Cerere', 108, '#bfa98a', 2.2], ['Giove', 140, '#e3b07a', 10], ['Titano', 175, '#e3c84f', 3.4]];
      const scale = Math.min(W, H) / 400;
      for (const [name, d, c, r, home] of P) bodies.push({ name, d: d * scale, c, r: r * Math.max(0.8, scale), a: Math.random() * 6.28, sp: d ? 0.6 / Math.sqrt(d) : 0, col: !!home, home: !!home });
      bodies[2].moonOf = bodies[1];
    } else {
      for (let i = 0; i < 26; i++) bodies.push({ x: rnd(15, W - 15), y: rnd(15, H - 15), r: rnd(2, 4.5), c: ['#ffd36b', '#ff9a5c', '#9ad0ff', '#fff'][i % 4], col: i === 0, home: i === 0, star: true, dyson: 0 });
    }
  }
  function bodyPos(b) {
    if (b.x !== undefined && b.d === undefined) return b;
    const s = bodies[0];
    if (b.moonOf) { const p = bodyPos(b.moonOf); return { x: p.x + Math.cos(b.a * 4) * 12, y: p.y + Math.sin(b.a * 4) * 12 }; }
    return { x: s.x + Math.cos(b.a) * b.d, y: s.y + Math.sin(b.a) * b.d * 0.85 };
  }
  // un mondo è colonizzato dopo alcuni arrivi: la conquista dello spazio dura quanto l'era
  const SHIPS_PER_WORLD = { sistema: 10, galassia: 4 };
  const worlds = () => plan === 'sistema' ? bodies.filter(b => !b.star) : bodies;
  function launch(from, to) {
    const p = bodyPos(from);
    ships.push({ x: p.x, y: p.y, from, to, sp: rnd(0.8, 1.6), trail: [] });
  }
  function stepSpazio(dt) {
    for (const b of bodies) if (b.sp) b.a += b.sp * dt * 0.6;
    const colonized = bodies.filter(b => b.col);
    if (Math.random() < dt * 0.3 * foodMul * Math.min(3, colonized.length)) {
      // un terzo delle navi spinge il fronte, le altre riforniscono i mondi già raggiunti. Il fronte è nel sistema il mondo libero più avanti
      // nella colonizzazione, nella galassia la stella libera più vicina a una colonia (l'espansione procede a onda)
      let from = colonized[Math.floor(Math.random() * colonized.length)], to = null;
      const free = worlds().filter(b => !b.col), supply = colonized.filter(b => b !== from);
      if (free.length && (Math.random() < 0.35 || !supply.length)) {
        if (plan === 'galassia') { let bd = 1e9; for (const c of colonized) for (const f of free) { const d = Math.hypot(c.x - f.x, c.y - f.y); if (d < bd) { bd = d; from = c; to = f; } } }
        else to = free.reduce((m, b) => (b.lv || 0) + Math.random() * 0.01 > (m.lv || 0) ? b : m);
      } else to = supply[Math.floor(Math.random() * supply.length)];
      if (to && to !== from && ships.length < 60) launch(from, to);
    }
    for (let i = ships.length - 1; i >= 0; i--) {
      const s = ships[i], p = bodyPos(s.to);
      const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy);
      s.trail.push([s.x, s.y]); if (s.trail.length > 14) s.trail.shift();
      if (d < 4) { if (!s.to.col && (s.to.from = s.to.from || s.from) && (s.to.lv = (s.to.lv || 0) + 1 / SHIPS_PER_WORLD[plan]) > 0.999) { s.to.col = true; births++; fx.push({ type: 'ring', x: p.x, y: p.y, r: 4, life: 0.8, c: '#7af0ff' }); } if (plan === 'galassia') s.to.dyson = Math.min(1, (s.to.dyson || 0) + 0.2); ships.splice(i, 1); continue; }
      s.x += dx / d * s.sp * dt * 60; s.y += dy / d * s.sp * dt * 60;
    }
    gen = Math.max(gen, bodies.filter(b => b.col).length);
  }
  function planetSprite(b) { // sfera illuminata da +x: si ruota verso il Sole
    const r = b.r, s = 2 * r + 2, x = layer(s, s), c = s / 2;
    x.fillStyle = b.c; x.beginPath(); x.arc(c, c, r, 0, TAU); x.fill();
    const g = x.createRadialGradient(c + r * 0.45, c, r * 0.05, c, c, r); g.addColorStop(0, 'rgba(255,255,255,0.7)'); g.addColorStop(0.4, 'rgba(255,255,255,0.05)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fill();
    const d = x.createLinearGradient(c + r, c, c - r, c); d.addColorStop(0, 'rgba(0,0,10,0)'); d.addColorStop(0.5, 'rgba(0,0,10,0.15)'); d.addColorStop(1, 'rgba(0,0,10,0.8)');
    x.fillStyle = d; x.fill();
    return x.canvas;
  }
  function drawSpazio(ox, oy) {
    // stelle vicine che brillano, sullo schermo con parallasse (più lente del mondo: sono lontanissime); un tracciato per luminosità
    setScreen();
    const mod = (v, n) => (v % n + n) % n, px = (W / 2 - cam.x) * cam.z, py = (H / 2 - cam.y) * cam.z;
    for (let i = 0; i < stars.length; i++) { const s = stars[i]; twk[i] = Math.min(5, Math.abs(Math.sin(t * s.tw + s.a * 6)) * 6 | 0); }
    ctx.fillStyle = '#fff';
    for (let l = 0; l < 6; l++) {
      ctx.globalAlpha = 0.35 + 0.65 * (l + 0.5) / 6; ctx.beginPath();
      for (let i = 0; i < stars.length; i++) if (twk[i] === l) { const s = stars[i], f = 4 + s.l * 5, k = 0.1 + s.l * 0.08; ctx.rect(mod(s.x + ox * f + px * k, W), mod(s.y + oy * f + py * k, H), s.r, s.r); }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    setWorld();
    const sun = bodies[0], u = 1 / Math.min(1, cam.z), Z = cam.z * DPR, OX = (W / 2 - cam.x * cam.z) * DPR, OY = (H / 2 - cam.y * cam.z) * DPR;
    if (plan === 'sistema') {
      ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = u; ctx.beginPath();
      for (const b of bodies) if (b.d) { ctx.moveTo(sun.x + b.d, sun.y); ctx.ellipse(sun.x, sun.y, b.d, b.d * 0.85, 0, 0, TAU); }
      ctx.stroke();
      ctx.drawImage(scene.sun, sun.x - sun.r * 3.5, sun.y - sun.r * 3.5, sun.r * 7, sun.r * 7);
    } else {
      ctx.strokeStyle = 'rgba(122,240,255,0.18)'; ctx.lineWidth = u; ctx.beginPath();
      for (const b of bodies) if (b.from) { ctx.moveTo(b.from.x, b.from.y); ctx.lineTo(b.x, b.y); }
      ctx.stroke();
    }
    const labels = [];
    for (const b of bodies) {
      if (plan === 'sistema' && b.star) continue;
      const p = bodyPos(b), r = Math.max(b.r, 1.6 / cam.z);
      if (b.star) {
        const gl = scene.glows[b.c] || (scene.glows[b.c] = starGlow(b.c));
        ctx.drawImage(gl, p.x - r * 3.5, p.y - r * 3.5, r * 7, r * 7);
        if (b.dyson) { ctx.strokeStyle = 'rgba(122,240,255,' + (0.3 + b.dyson * 0.6) + ')'; ctx.lineWidth = u; ctx.setLineDash([2 * u, 3 * u]); ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.2, t, t + 6.283 * b.dyson); ctx.stroke(); ctx.setLineDash([]); }
      } else {
        const a = Math.atan2(sun.y - p.y, sun.x - p.x), c = Math.cos(a), s = Math.sin(a), q = r / b.r;
        ctx.setTransform(Z * c * q, Z * s * q, -Z * s * q, Z * c * q, OX + Z * p.x, OY + Z * p.y);
        ctx.drawImage(scene.planets[b.name], -b.r - 1, -b.r - 1, 2 * b.r + 2, 2 * b.r + 2);
        setWorld();
      }
      ctx.lineWidth = 1.2 * u;
      if (b.col) { ctx.strokeStyle = '#7af0ff'; ctx.beginPath(); ctx.arc(p.x, p.y, r + (3 + Math.sin(t * 3) * 0.8) * u, 0, TAU); ctx.stroke(); }
      else if (b.lv) { ctx.strokeStyle = 'rgba(122,240,255,0.7)'; ctx.beginPath(); ctx.arc(p.x, p.y, r + 3 * u, -Math.PI / 2, -Math.PI / 2 + TAU * b.lv); ctx.stroke(); }
      if (b.name && plan === 'sistema') labels.push([b, p]);
    }
    ctx.strokeStyle = 'rgba(122,240,255,0.45)'; ctx.lineWidth = u; ctx.beginPath();
    for (const s of ships) s.trail.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
    for (const [r, c] of SHIP) { ctx.fillStyle = c; ctx.beginPath(); for (const s of ships) { ctx.moveTo(s.x + r * u, s.y); ctx.arc(s.x, s.y, r * u, 0, TAU); } ctx.fill(); }
    // nomi sullo schermo, sempre leggibili: la luna scrive il nome dal lato opposto al pianeta, così le due etichette non si sovrappongono
    setScreen();
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '9px sans-serif';
    for (const [b, p] of labels) {
      const q = b.moonOf ? bodyPos(b.moonOf) : null, left = q && p.x < q.x, sp = toScreen(p.x, p.y), r = Math.max(b.r * cam.z, 1.6);
      ctx.textAlign = left ? 'right' : 'left';
      ctx.fillText(b.name, left ? sp.x - r - 4 : sp.x + r + 4, q && p.y > q.y ? sp.y + 10 : sp.y - 3);
    }
    ctx.textAlign = 'left';
    setWorld();
  }

  // ---------- comete ----------
  // La cometa attraversa la vista attuale: nasce al bordo, nel mondo, e va alla stessa velocità sullo schermo a ogni zoom
  function stepComet(dt, freq) {
    nextComet -= dt * freq;
    const v = view(), u = 1 / cam.z;
    if (!comet && nextComet <= 0) {
      const fromLeft = Math.random() < 0.5;
      comet = { x: fromLeft ? v.x0 - 20 * u : v.x1 + 20 * u, y: v.y0 + rnd(0.1, 0.6) * (v.y1 - v.y0), vx: (fromLeft ? 1 : -1) * rnd(0.9, 1.4) * u, vy: rnd(0.05, 0.35) * u, trail: [] };
      nextComet = rnd(70, 130);
    }
    if (comet) {
      comet.x += comet.vx * dt * 60; comet.y += comet.vy * dt * 60;
      comet.trail.push([comet.x, comet.y]); if (comet.trail.length > 24) comet.trail.shift();
      if (comet.x < v.x0 - 40 * u || comet.x > v.x1 + 40 * u || comet.y > v.y1 + 40 * u) comet = null;
    }
  }
  function drawComet() {
    if (!comet) return;
    const u = 1 / cam.z;
    for (let i = 0; i < comet.trail.length; i++) {
      const [x, y] = comet.trail[i];
      ctx.globalAlpha = i / comet.trail.length * 0.6; ctx.fillStyle = '#9fe8ff';
      ctx.beginPath(); ctx.arc(x, y, (1 + i / comet.trail.length * 4) * u, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const gl = ctx.createRadialGradient(comet.x, comet.y, 0, comet.x, comet.y, 16 * u);
    gl.addColorStop(0, '#fff'); gl.addColorStop(0.4, '#bff2ff'); gl.addColorStop(1, 'rgba(120,220,255,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(comet.x, comet.y, 16 * u, 0, 6.283); ctx.fill();
  }

  // ---------- effetti ----------
  function stepFx(dt) {
    for (let i = fx.length - 1; i >= 0; i--) { fx[i].life -= dt; if (fx[i].type === 'ring') fx[i].r += dt * 40; if (fx[i].life <= 0) fx.splice(i, 1); }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life -= dt;
      if (p.path) { p.k += dt / 3; p.x += (p.tx - p.x) * dt * 0.8; p.y += (p.ty - p.y) * dt * 0.8; }
      else if (p.float) { p.y -= dt * 30 / cam.z; }
      else { p.x += p.vx; p.y += p.vy; p.vx *= 0.92; p.vy *= 0.92; }
      if (p.life <= 0) parts.splice(i, 1);
    }
  }
  // anelli e scintille restano della stessa misura sullo schermo quando ci si allontana; le scritte sono sempre a 13 px
  function drawFx() {
    const u = 1 / cam.z, k = 1 / Math.min(1, cam.z);
    for (const f of fx) {
      if (f.type === 'bolt') {
        ctx.strokeStyle = 'rgba(255,250,200,' + (f.life * 2.5) + ')'; ctx.lineWidth = 2.2 * u; ctx.shadowColor = '#fff6a8'; ctx.shadowBlur = 12;
        ctx.beginPath(); f.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); ctx.shadowBlur = 0;
      } else if (f.type === 'ring') {
        ctx.strokeStyle = f.c; ctx.globalAlpha = Math.max(0, f.life * 1.6); ctx.lineWidth = 1.5 * u;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r * k, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1;
      }
    }
    let texts = 0;
    for (const p of parts) {
      if (p.text) { texts++; continue; }
      ctx.globalAlpha = Math.min(1, p.life * 2);
      ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, (p.big ? 4 : 1.8) * k, 0, 6.283); ctx.fill();
    }
    if (texts) {
      setScreen(); ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
      for (const p of parts) if (p.text) { const q = toScreen(p.x, p.y); ctx.globalAlpha = Math.min(1, p.life * 2); ctx.fillStyle = p.c; ctx.fillText(p.text, q.x, q.y); }
      ctx.textAlign = 'left'; setWorld();
    }
    ctx.globalAlpha = 1;
  }
  function floatText(x, y, text, c) {
    if (parts.filter(p => p.text).length > 14) return;
    parts.push({ x, y, text, c: c || '#fff', life: 1, float: 1 });
  }

  // ---------- scenari ----------
  // Ambienti: px = ondeggiamento del fondale; sh = ombre [scarto, scarto per L, opacità, ondeggiamento]; over = velo sullo
  // schermo (luce, vignettatura) dipinto una volta per dimensione; motes = particelle in strati di profondità
  // { n, s: misura, a: opacità, vx, vy, f: parallasse, front: davanti agli organismi, rgb }. Il fondale è il mondo procedurale.
  const ENVS = {
    soup: { px: 10, caustics: true, sh: [5, 0, 0.3, 0], over: overWater, motes: [{ n: 40, s: 3, a: 0.4, vx: 0, vy: -6, f: 6, rgb: '255,240,220' }, { n: 6, s: 18, a: 0.16, vx: 0, vy: -10, f: -10, front: true, rgb: '255,240,220' }] },
    micro: { px: 6, caustics: true, sh: [3, 0.15, 0.22, 0.2], over: overScope, motes: [{ n: 50, s: 2.5, a: 0.4, vx: 1, vy: 1, f: 4, rgb: '230,255,240' }, { n: 5, s: 30, a: 0.1, vx: 2, vy: 1, f: -8, front: true, rgb: '230,255,240' }] },
    sea: { px: 12, caustics: true, sh: [7, 0.35, 0.32, 0.25], over: overWater, motes: [{ n: 60, s: 2.5, a: 0.5, vx: 2, vy: 4, f: 5, rgb: '220,240,255' }, { n: 7, s: 20, a: 0.2, vx: 3, vy: 7, f: -10, front: true, rgb: '220,240,255' }] },
    land: { px: 0, sh: [1.5, 0.12, 0.38, 0], over: overSun, motes: [{ n: 2, s: 150, a: 0.14, vx: 6, vy: 2, f: 14, front: true, rgb: '0,0,0' }] },
    civ: { px: 0, over: overDark, motes: [{ n: 5, s: 100, a: 0.12, vx: 5, vy: 1, f: 14, front: true, rgb: '255,255,255' }] },
    space: { px: 10, motes: [] },
  };
  Object.keys(ENVS).forEach(k => { ENVS[k].key = k; });
  function srand(seed) { return () => (seed = seed * 16807 % 2147483647) / 2147483647; }
  function rgb(hex) { const n = parseInt(hex.slice(1), 16); return (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255); }
  function layer(w, h, r) {
    r = r || DPR;
    const c = document.createElement('canvas'); c.width = Math.ceil(w * r); c.height = Math.ceil(h * r);
    const x = c.getContext('2d'); x.setTransform(r, 0, 0, r, 0, 0);
    return x;
  }
  function radial(size, stops) {
    const x = layer(size, size), h = size / 2, g = x.createRadialGradient(h, h, 0, h, h, h);
    for (const s of stops) g.addColorStop(s[0], s[1]);
    x.fillStyle = g; x.fillRect(0, 0, size, size);
    return x.canvas;
  }
  function moteSprite(m) { // le particelle piccole sono cerchi in un unico tracciato, le grandi sprite sfumati
    if (m.s < 10) return null;
    if (m.s < 60) return radial(32, [[0, 'rgba(' + m.rgb + ',1)'], [0.35, 'rgba(' + m.rgb + ',0.6)'], [1, 'rgba(' + m.rgb + ',0)']]);
    const x = layer(m.s, m.s), R = srand(m.s * 31 + m.n);
    for (let i = 0; i < 7; i++) {
      const r = m.s * (0.16 + R() * 0.14), cx = m.s / 2 + (R() - 0.5) * m.s * 0.45, cy = m.s / 2 + (R() - 0.5) * m.s * 0.3;
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, 'rgba(' + m.rgb + ',0.6)'); g.addColorStop(1, 'rgba(' + m.rgb + ',0)');
      x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    }
    return x.canvas;
  }
  function starGlow(c) { return radial(32, [[0, '#fff'], [0.18, c], [0.4, 'rgba(' + rgb(c) + ',0.35)'], [1, 'rgba(' + rgb(c) + ',0)']]); }
  function glow(x, px, py, r, col, a) {
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(' + col + ',' + a + ')'); g.addColorStop(1, 'rgba(' + col + ',0)');
    x.fillStyle = g; x.fillRect(px - r, py - r, 2 * r, 2 * r);
  }
  function rock(x, R, px, py, r) {
    const rot = R() * 3;
    const p = [];
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, k = r * (1 + 0.14 * Math.sin(3 * a + rot * 5) + 0.08 * Math.sin(5 * a + rot * 3)), ex = Math.cos(a) * k, ey = Math.sin(a) * k * 0.72; p.push(px + ex * Math.cos(rot) - ey * Math.sin(rot), py + ex * Math.sin(rot) + ey * Math.cos(rot)); }
    x.fillStyle = 'rgba(0,0,0,0.16)'; x.beginPath(); x.ellipse(px + r * 0.35, py + r * 0.45, r * 1.2, r * 0.9, rot, 0, TAU); x.fill();
    x.fillStyle = 'rgba(0,0,0,0.18)'; x.beginPath(); x.ellipse(px + r * 0.3, py + r * 0.4, r * 0.95, r * 0.65, rot, 0, TAU); x.fill();
    x.fillStyle = 'rgba(110,120,112,0.9)'; x.beginPath(); smooth(x, p); x.fill(); gloss(x, px, py, r, r * 0.72);
    x.strokeStyle = 'rgba(40,46,42,0.45)'; x.lineWidth = Math.max(0.5, r * 0.08); x.stroke();
  }
  function tree(x, R, px, py, r, col, flat) { // chioma di sei ciuffi; l'acacia è larga e piatta
    const sx = flat ? 1.6 : 1, sy = flat ? 0.6 : 1;
    x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.ellipse(px + r * 0.5, py + r * 0.6, r * 1.1 * sx, r * sy, 0, 0, TAU); x.fill();
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + R(); ball(x, px + Math.cos(a) * r * 0.45 * sx, py + Math.sin(a) * r * 0.45 * sy, r * 0.55, col); }
    ball(x, px - r * 0.1, py - r * 0.15, r * 0.45, col);
  }
  function vignette(x, a, inner) {
    const g = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * inner, W / 2, H / 2, Math.hypot(W, H) * 0.6);
    g.addColorStop(0, 'rgba(' + rgb(E.colors[0]) + ',0)'); g.addColorStop(1, 'rgba(' + rgb(E.colors[0]) + ',' + a + ')');
    x.fillStyle = g; x.fillRect(-M, -M, W + 2 * M, H + 2 * M);
  }
  function overWater(x) { // raggi di luce dalla superficie
    for (let i = 0; i < 4; i++) {
      const x0 = W * (0.06 + i * 0.27), g = x.createLinearGradient(x0, -M, x0 + H * 0.3, H + M);
      g.addColorStop(0, 'rgba(200,240,255,0.13)'); g.addColorStop(1, 'rgba(200,240,255,0)');
      x.fillStyle = g; x.beginPath(); x.moveTo(x0, -M); x.lineTo(x0 + 26 + i * 6, -M); x.lineTo(x0 + H * 0.45 + 40, H + M); x.lineTo(x0 + H * 0.45 - 16, H + M); x.fill();
    }
    vignette(x, 0.55, 0.3);
  }
  function overScope(x) { vignette(x, 0.75, 0.4); }
  function overSun(x) {
    const g = x.createLinearGradient(0, 0, W * 0.7, H * 0.7); g.addColorStop(0, 'rgba(255,235,190,0.1)'); g.addColorStop(1, 'rgba(255,235,190,0)');
    x.fillStyle = g; x.fillRect(-M, -M, W + 2 * M, H + 2 * M);
    vignette(x, 0.4, 0.35);
  }
  function overDark(x) { vignette(x, 0.5, 0.35); }

  // ---------- mondo procedurale ----------
  // Ogni era ha un mondo infinito che dipende solo dal seme della partita e dall'era. Il rumore simplex (noise.js) sommato
  // in ottave (fBm) e deformato da altro rumore (domain warping) dà fondali, biomi, coste, fiumi e nebulose (Red Blob Games,
  // "Making maps with noise functions"; Inigo Quilez, "Domain warping"). I dettagli (rocce, alberi, camini, stelle) nascono
  // in celle di griglia con un generatore proprio, seminato dalle coordinate: ogni pezzo di mondo torna sempre uguale.
  let NZ = null, wkey = 1, PAL = null;
  const HOME = { x: 206, y: 190 }; // centro del palco di riferimento (412×380): continente di casa, sistema solare
  function mix32(a, b) { let h = Math.imul(a ^ Math.imul(b, 0x9e3779b1), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ h >>> 16) >>> 0; }
  function hash3(a, b, c) { return mix32(mix32(a | 0, b | 0), c | 0) % 2147483646 + 1; }
  function newWorld(seed) {
    wkey = hash3(seed, era, 77);
    NZ = new SimplexNoise(srand(wkey));
    PAL = E.colors.map(h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; });
    regions.clear(); tilesClear(); kelpCells.clear(); habCache.clear(); ghosts.clear(); grounds.clear(); aggOn = false;
  }
  const n2 = (x, y) => NZ.noise2D(x, y);
  // S = scala in unità del mondo. Mentre si dipinge una piastrella, ST è il passo dei campioni: le ottave più fini di
  // circa quattro campioni si tralasciano (filtro passa-basso), così da lontano il fondale non diventa rumore a quadretti
  let ST = 0;
  function fbm(x, y, oct, S) {
    if (ST && S) oct = Math.max(1, Math.min(oct, Math.floor(Math.log2(S / (4 * ST))) + 1));
    let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += a * n2(x * f, y * f); f *= 2.03; a *= 0.5; } return s;
  }
  function warp(x, y, oct, S) { return fbm(x + 0.75 * n2(x + 5.2, y + 1.3), y + 0.75 * n2(x + 1.7, y + 9.2), oct, S); }
  function mixc(o, a, b, k) { o[0] = a[0] + (b[0] - a[0]) * k; o[1] = a[1] + (b[1] - a[1]) * k; o[2] = a[2] + (b[2] - a[2]) * k; }
  // campi del mondo: profondità del mare, terre e umidità, rilievo della mappa delle civiltà
  const seaDepth = (x, y) => warp(x / 800, y / 800, 4, 800);
  function landInfo(x, y) {
    const e = warp(x / 900, y / 900, 4, 900), m = fbm(x / 650 + 40, y / 650 - 17, 3, 650), wl = plan === 'tetrapode' ? -0.16 : -0.36;
    // acqua come quota continua (0-1): ai bordi il colore sfuma e le piastrelle a bassa risoluzione non fanno gradini
    const w = Math.max(clamp((wl - e) / 0.05 + 0.5, 0, 1), e > wl - 0.03 ? clamp((0.02 - Math.abs(fbm(x / 1500 + 11, y / 1500 - 5, 3, 1500))) / 0.012 + 0.5, 0, 1) : 0);
    return { e, m, wl, wet: w, water: w > 0.5, dry: clamp(-m * 1.6 + (plan === 'ominide' ? 0.35 : 0), 0, 1), lush: clamp(m * 1.6, 0, 1) };
  }
  function civElev(x, y) { const dx = x - HOME.x, dy = y - HOME.y; return warp(x / 650, y / 650, 5, 650) + 0.55 * Math.exp(-(dx * dx + dy * dy) / 145000) - 0.1; }
  const SAND = [190, 178, 140], OCHRE = [176, 148, 84], LAVA = [255, 110, 40], POND = [15, 55, 65], POND2 = [40, 96, 104], SHORE = [160, 210, 200];
  const FOREST = [30, 70, 35], WHITE = [255, 255, 255], OCEAN = [8, 26, 51], OCEAN2 = [16, 46, 82], COAST = [90, 170, 230], MILKY = [255, 240, 230];
  const VEG = { tetrapode: '79,154,58', dino: '95,143,47', mammifero: '150,170,70', ominide: '190,160,80' }, VEGD = {}, TMP = [0, 0, 0];
  for (const k in VEG) VEGD[k] = VEG[k].split(',').map(c => c * 0.55);
  // un dettaglio per cella con probabilità p: chiama f(x, y) con la posizione nella cella
  function one(R, X, Y, cs, p, f) { if (R() < p) f(X + R() * cs, Y + R() * cs); }
  // TERRAIN[ambiente]: rgb = colore del fondale in un punto, hab = abitabilità (densità di vita relativa, 0,2-1,5),
  // feats = classi di dettagli { cs: lato della cella, min: misura tipica (sotto 0,7 px non si disegna), pad: sporgenza, paint }
  const TERRAIN = {
    soup: {
      rgb(x, y, o) {
        mixc(o, PAL[0], PAL[1], clamp(0.5 + warp(x / 520, y / 520, 4, 520) * 1.1, 0, 1) * 0.85);
        const r = 1 - Math.abs(fbm(x / 230 + 30, y / 230, 3, 230)); // creste e fessure del fondale: lava nel brodo, argille nel mondo a RNA
        if (r > 0.9) mixc(o, o, era === 0 ? LAVA : PAL[2], (r - 0.9) * (era === 0 ? 5 : 2.5));
      },
      hab: () => 1,
      feats: [
        { cs: 110, min: 4, pad: 16, paint(x, R, X, Y) { one(R, X, Y, 110, 0.5, (px, py) => rock(x, R, px, py, 4 + R() * 9)); } },
        { cs: 260, min: 6, pad: 34, paint(x, R, X, Y) { // camini idrotermali visti dall'alto
          one(R, X, Y, 260, 0.45, (px, py) => { glow(x, px, py, 30, '255,170,90', 0.35); x.fillStyle = '#140805'; x.beginPath(); x.arc(px, py, 6 + R() * 3, 0, TAU); x.fill(); glow(x, px, py, 4, '255,210,140', 0.8); });
        } },
        { cs: 1000, min: 50, pad: 170, paint(x, R, X, Y) { // vulcani sottomarini (brodo) o terrazze di argilla (mondo a RNA)
          if (era !== 0) return;
          one(R, X, Y, 1000, 0.4, (px, py) => {
            const r = 70 + R() * 60, g = x.createRadialGradient(px, py, r * 0.15, px, py, r);
            g.addColorStop(0, 'rgba(36,11,5,0.95)'); g.addColorStop(0.7, 'rgba(36,11,5,0.6)'); g.addColorStop(1, 'rgba(36,11,5,0)');
            x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill();
            glow(x, px, py, r * 0.35, '255,140,60', 0.6);
            x.strokeStyle = 'rgba(255,110,40,0.55)'; x.lineWidth = 2; x.lineCap = 'round';
            for (let i = 0, n = 4 + R() * 3; i < n; i++) { let a = R() * TAU, d = r * 0.2; x.beginPath(); x.moveTo(px + Math.cos(a) * d, py + Math.sin(a) * d); while (d < r * 0.95) { d += r * 0.12; a += (R() - 0.5) * 0.4; x.lineTo(px + Math.cos(a) * d, py + Math.sin(a) * d); } x.stroke(); }
          });
        } },
        { cs: 120, min: 10, pad: 70, paint(x, R, X, Y) {
          if (era === 0) return;
          one(R, X, Y, 120, 0.6, (px, py) => { const w = 24 + R() * 40; x.fillStyle = 'rgba(' + rgb(E.colors[2]) + ',0.1)'; x.beginPath(); x.ellipse(px, py, w, w * 0.18, R() * 0.6, 0, TAU); x.fill(); x.strokeStyle = 'rgba(' + rgb(E.colors[2]) + ',0.2)'; x.lineWidth = 1; x.stroke(); });
        } },
      ],
    },
    micro: {
      rgb(x, y, o) {
        mixc(o, PAL[0], PAL[1], clamp(0.55 + fbm(x / 450, y / 450, 3, 450) * 1.2, 0, 1));
        const b = fbm(x / 160 + 9, y / 160, 2, 160); if (b > 0.2) mixc(o, o, PAL[2], (b - 0.2) * 0.25);
      },
      hab: (x, y) => clamp(0.85 + fbm(x / 700, y / 700, 2, 700) * 1.2, 0.3, 1.4),
      feats: [
        { cs: 240, min: 40, pad: 110, paint(x, R, X, Y) { one(R, X, Y, 240, 0.6, (px, py) => glow(x, px, py, 40 + R() * 70, rgb(E.colors[2]), 0.06)); } },
        { cs: 90, min: 6, pad: 30, paint(x, R, X, Y) { // cellule lontane, fuori fuoco
          one(R, X, Y, 90, 0.6, (px, py) => { const r = 6 + R() * 14, c = rgb(E.colors[2]); x.beginPath(); x.ellipse(px, py, r * 1.2, r, R() * 3, 0, TAU); x.fillStyle = 'rgba(' + c + ',0.04)'; x.fill(); x.strokeStyle = 'rgba(' + c + ',0.1)'; x.lineWidth = 2.5; x.stroke(); });
        } },
        { cs: 320, min: 2, pad: 200, paint(x, R, X, Y) { // fibre
          one(R, X, Y, 320, 0.5, (px, py) => { const q = () => (R() - 0.5) * 380; x.strokeStyle = 'rgba(' + rgb(E.colors[2]) + ',0.06)'; x.lineWidth = 1; x.beginPath(); x.moveTo(px + q(), py + q()); x.bezierCurveTo(px + q(), py + q(), px + q(), py + q(), px + q(), py + q()); x.stroke(); });
        } },
      ],
    },
    sea: {
      rgb(x, y, o) {
        const d = seaDepth(x, y); // > 0 bassi fondali sabbiosi, < 0 abissi
        mixc(o, PAL[0], PAL[1], clamp(0.45 + d * 0.9, 0, 1));
        if (d > 0.1) mixc(o, o, SAND, Math.min(0.35, (d - 0.1) * 0.9));
        const n = n2(x / 40, y / 40) * 0.06; o[0] *= 1 + n; o[1] *= 1 + n; o[2] *= 1 + n;
      },
      hab: (x, y) => clamp(0.7 + seaDepth(x, y) * 1.3, 0.25, 1.5),
      feats: [
        { cs: 40, min: 3, pad: 26, paint(x, R, X, Y) { // sedimenti
          for (let i = 0; i < 2; i++) { x.fillStyle = 'rgba(' + (190 + R() * 50 | 0) + ',' + (180 + R() * 50 | 0) + ',150,' + (0.03 + R() * 0.05).toFixed(3) + ')'; x.beginPath(); x.ellipse(X + R() * 40, Y + R() * 40, 4 + R() * 22, 2 + R() * 7, R() * 3, 0, TAU); x.fill(); }
        } },
        { cs: 150, min: 5, pad: 20, paint(x, R, X, Y) { one(R, X, Y, 150, 0.4, (px, py) => rock(x, R, px, py, 5 + R() * 12)); } },
        { cs: 110, min: 6, pad: 30, paint(x, R, X, Y) { // vita del fondale, più fitta dove l'acqua è bassa
          const px = X + R() * 110, py = Y + R() * 110, s = 6 + R() * 10, i = R() * 4 | 0, rot = R() * TAU;
          if (R() > 0.25 + 0.6 * clamp(seaDepth(px, py) + 0.3, 0, 1)) return;
          x.save(); x.translate(px, py); x.rotate(rot);
          if (plan === 'colonia') { // fronde di Ediacara e Dickinsonia
            x.fillStyle = i % 2 ? 'rgba(200,225,170,0.2)' : 'rgba(235,205,160,0.22)'; x.beginPath(); x.ellipse(0, 0, s * (i % 2 ? 1.6 : 1), s * (i % 2 ? 0.45 : 0.7), 0, 0, TAU); x.fill();
            x.strokeStyle = 'rgba(240,240,210,0.25)'; x.lineWidth = 0.8; x.beginPath();
            for (let j = -4; j <= 4; j++) { x.moveTo(j * s * 0.2, -s * 0.4); x.quadraticCurveTo(j * s * 0.16, 0, j * s * 0.2 + (i % 2 ? s * 0.15 : 0), s * 0.4); }
            x.stroke();
          } else if (plan === 'artropode') { // spugne
            x.fillStyle = 'rgba(215,170,120,0.3)'; x.beginPath(); x.arc(0, 0, s * 0.8, 0, TAU); x.fill(); gloss(x, 0, 0, s * 0.8, s * 0.8);
            x.fillStyle = 'rgba(0,0,0,0.35)'; x.beginPath(); x.arc(0, 0, s * 0.35, 0, TAU); x.fill();
          } else { // coralli
            for (let j = 0; j < 6; j++) ball(x, Math.cos(j * 1.1) * s * 0.6 * (j % 2 ? 1 : 0.5), Math.sin(j * 1.1) * s * 0.6, s * 0.3, 'hsla(' + (330 + j * 8) + ',55%,55%,0.7)');
          }
          x.restore();
        } },
        { cs: 500, min: 6, pad: 34, paint(x, R, X, Y) { // camini negli abissi
          one(R, X, Y, 500, 0.6, (px, py) => { if (seaDepth(px, py) > -0.12) return; glow(x, px, py, 30, '255,170,90', 0.3); x.fillStyle = '#0a0d12'; x.beginPath(); x.arc(px, py, 6, 0, TAU); x.fill(); glow(x, px, py, 4, '255,200,140', 0.7); });
        } },
      ],
    },
    land: {
      rgb(x, y, o) {
        const L = landInfo(x, y);
        mixc(o, PAL[0], PAL[1], clamp(0.55 + L.e * 0.8, 0, 1));
        mixc(o, o, OCHRE, L.dry * 0.45);
        mixc(o, o, VEGD[plan], L.lush * 0.35);
        if (L.wet > 0) { const q = TMP; mixc(q, POND, POND2, clamp((L.e - L.wl) / 0.3 + 1, 0, 1)); mixc(o, o, SHORE, Math.min(L.wet, 1 - L.wet) * 0.5); mixc(o, o, q, L.wet); } // riva e acqua
      },
      hab(x, y) { const L = landInfo(x, y); return L.water ? 0.3 : clamp(0.8 + L.m * 0.8 - L.dry * 0.3, 0.35, 1.4); },
      feats: [
        { cs: 30, min: 3, pad: 8, paint(x, R, X, Y) { // ciuffi d'erba
          const px = X + R() * 30, py = Y + R() * 30, h = 2 + R() * 4, a = 0.25 + R() * 0.3, L = landInfo(px, py);
          if (L.water || R() < L.dry * 0.7) return;
          x.lineCap = 'round'; x.lineWidth = 1; x.strokeStyle = 'rgba(' + VEG[plan] + ',' + a.toFixed(2) + ')'; x.beginPath();
          for (let j = -1; j <= 1; j++) { x.moveTo(px, py); x.quadraticCurveTo(px + j * h * 0.1, py - h * 0.6, px + j * h * 0.6 + h * 0.15, py - h); }
          x.stroke();
        } },
        { cs: 70, min: 6, pad: 17, paint(x, R, X, Y) { // felci nell'era dei dinosauri
          if (plan !== 'dino') return;
          one(R, X, Y, 70, 0.45, (px, py) => { if (landInfo(px, py).water) return; const s = 6 + R() * 6; x.fillStyle = 'rgba(' + VEG[plan] + ',0.55)'; x.beginPath();
            for (let k = 0; k < 7; k++) { const a = k * 0.9, c = Math.cos(a), sn = Math.sin(a), tx = px + c * s * 1.25, ty = py + sn * s * 1.25, w = s * 0.22; x.moveTo(px, py); x.quadraticCurveTo(px + c * s * 0.6 - sn * w * 2, py + sn * s * 0.6 + c * w * 2, tx, ty); x.quadraticCurveTo(px + c * s * 0.6 + sn * w * 2, py + sn * s * 0.6 - c * w * 2, px, py); }
            x.fill(); x.strokeStyle = 'rgba(' + VEGD[plan].map(Math.round).join(',') + ',0.6)'; x.lineWidth = 0.6; x.beginPath();
            for (let k = 0; k < 7; k++) { x.moveTo(px, py); x.lineTo(px + Math.cos(k * 0.9) * s * 1.1, py + Math.sin(k * 0.9) * s * 1.1); }
            x.stroke(); });
        } },
        { cs: 170, min: 3, pad: 12, paint(x, R, X, Y) { one(R, X, Y, 170, 0.5, (px, py) => rock(x, R, px, py, 3 + R() * 6)); } },
        { cs: 95, min: 10, pad: 30, paint(x, R, X, Y) { // alberi, fitti dove è umido; acacie nella savana degli ominidi
          const px = X + R() * 95, py = Y + R() * 95, r = 10 + R() * 10, p = R(), L = landInfo(px, py);
          if (L.water || p > 0.1 + L.lush * 0.55) return;
          const v = VEG[plan].split(',');
          tree(x, R, px, py, r, 'rgb(' + v.map(c => Math.round(c * 0.6)).join(',') + ')', plan === 'ominide');
        } },
      ],
    },
    civ: {
      rgb(x, y, o) {
        const e = civElev(x, y), lit = scene ? scene.lit : 0, sea = clamp(0.5 - e / 0.02, 0, 1), q = TMP;
        mixc(q, OCEAN, OCEAN2, clamp(1 + e * 3, 0, 1)); if (e > -0.045) mixc(q, q, COAST, Math.min(1, 1 + e / 0.045) * 0.3);
        if (sea >= 1) { o[0] = q[0]; o[1] = q[1]; o[2] = q[2]; return; }
        o[0] = 60 - lit * 35; o[1] = 95 - lit * 55; o[2] = 55 - lit * 25; // le terre si spengono quando si accendono le città
        if (e > 0.3) { const k = Math.min(0.5, (e - 0.3) * 1.5); o[0] += (130 - lit * 60 - o[0]) * k; o[1] += (128 - lit * 70 - o[1]) * k; o[2] += (112 - lit * 55 - o[2]) * k; } // rilievi
        const f = fbm(x / 300 + 21, y / 300, 2, 300); if (f > 0.1) mixc(o, o, FOREST, Math.min(0.4, f) * (1 - lit)); // foreste
        if (e > 0.02) mixc(o, o, OCEAN2, 0.7 * clamp((0.016 - Math.abs(fbm(x / 800 + 3, y / 800 + 8, 3, 800))) / 0.01 + 0.5, 0, 1) * clamp((e - 0.02) / 0.03, 0, 1)); // fiumi
        mixc(o, o, WHITE, 0.2 * clamp(1 - Math.abs(e - 0.015) / 0.02, 0, 1)); // linea di costa
        mixc(o, o, q, sea);
      },
      hab: () => 1,
      feats: [],
    },
    space: {
      rgb(x, y, o) {
        mixc(o, PAL[0], PAL[1], clamp(0.25 + fbm(x / 1100, y / 1100, 4, 1100) * 1.3, 0, 1));
        mixc(o, o, PAL[2], clamp(fbm(x / 520 + 50, y / 520, 3, 520) * 1.2 - 0.15, 0, 0.3)); // nebulose
        if (plan === 'galassia') { // la Via Lattea vista dal suo interno: una fascia luminosa con le corsie di polvere
          const v = (y - HOME.y) * 0.94 + (x - HOME.x) * 0.34 + fbm(x / 900, y / 900, 2, 900) * 300, b = Math.exp(-v * v / 260000);
          mixc(o, o, MILKY, b * 0.22 * clamp(0.3 + Math.abs(fbm(x / 260, y / 260, 3, 260)) * 2.4, 0, 1));
        }
      },
      hab: () => 1,
      feats: [
        { cs: 36, min: 3, pad: 2, paint(x, R, X, Y) { // polvere di stelle
          for (let i = 0, n = 1 + R() * 3 | 0; i < n; i++) { const s = 0.4 + R() * 0.8; x.fillStyle = 'rgba(255,255,255,' + (0.15 + R() * 0.45).toFixed(2) + ')'; x.fillRect(X + R() * 36, Y + R() * 36, s, s); }
        } },
        { cs: 260, min: 4, pad: 20, paint(x, R, X, Y) { one(R, X, Y, 260, 0.5, (px, py) => { const c = ['#ffd36b', '#ff9a5c', '#9ad0ff', '#fff'][R() * 4 | 0], s = 6 + R() * 10; x.drawImage(scene.glows[c] || (scene.glows[c] = starGlow(c)), px - s, py - s, 2 * s, 2 * s); }); } },
        { cs: 900, min: 30, pad: 130, paint(x, R, X, Y) { // sistemi stellari lontani: una stella, le orbite, i pianeti
          one(R, X, Y, 900, 0.35, (px, py) => {
            if (Math.hypot(px - HOME.x, py - HOME.y) < 520) return;
            const c = ['#ffd36b', '#ff9a5c', '#9ad0ff', '#fff'][R() * 4 | 0], n = 2 + R() * 3 | 0, s = 7 + R() * 6;
            x.strokeStyle = 'rgba(255,255,255,0.07)'; x.lineWidth = 1;
            for (let i = 0; i < n; i++) {
              const d = 22 + i * (16 + R() * 14), a = R() * TAU, pc = 'hsl(' + (R() * 360 | 0) + ',45%,60%)';
              x.beginPath(); x.ellipse(px, py, d, d * 0.85, 0, 0, TAU); x.stroke();
              x.fillStyle = pc; x.beginPath(); x.arc(px + Math.cos(a) * d, py + Math.sin(a) * d * 0.85, 1.5 + R() * 3, 0, TAU); x.fill();
            }
            x.drawImage(scene.glows[c] || (scene.glows[c] = starGlow(c)), px - s * 1.6, py - s * 1.6, s * 3.2, s * 3.2);
          });
        } },
        { cs: 1700, min: 60, pad: 260, paint(x, R, X, Y) { // galassie lontane, a spirale
          one(R, X, Y, 1700, 0.45, (px, py) => {
            if (Math.hypot(px - HOME.x, py - HOME.y) < 900) return;
            const r = 70 + R() * 150, rot = R() * TAU, flat = 0.35 + R() * 0.6, c = ['255,225,200', '200,220,255', '255,200,240'][R() * 3 | 0];
            x.save(); x.translate(px, py); x.rotate(rot); x.scale(1, flat);
            glow(x, 0, 0, r, c, 0.16); glow(x, 0, 0, r * 0.25, '255,250,235', 0.55);
            x.strokeStyle = 'rgba(' + c + ',0.16)'; x.lineWidth = r * 0.08; x.lineCap = 'round';
            for (const s of [0, Math.PI]) { x.beginPath(); for (let k = 0; k <= 24; k++) { const a = s + k * 0.2, d = r * (0.12 + k * 0.034); x.lineTo(Math.cos(a) * d, Math.sin(a) * d); } x.stroke(); }
            x.restore();
          });
        } },
      ],
    },
  };
  let FID = 1;
  for (const k in TERRAIN) for (const f of TERRAIN[k].feats) f.id = FID++;
  function eachCell(cs, x0, y0, x1, y1, fn) {
    for (let cy = Math.floor(y0 / cs); cy <= Math.floor(y1 / cs); cy++) for (let cx = Math.floor(x0 / cs); cx <= Math.floor(x1 / cs); cx++) fn(cx, cy);
  }

  // ---------- piastrelle ----------
  // Il fondale si dipinge a piastrelle quadrate di TP pixel del dispositivo, come le mappe a tasselli: il livello l dà
  // DPR·2^l pixel per unità del mondo (scelto dallo zoom: a zoom 1 la piastrella si copia pixel per pixel, la copia più
  // economica; ingrandita o rimpicciolita costa molto di più nei canvas disegnati dalla CPU), le piastrelle stanno in una cache LRU di TMAX elementi (le tele
  // scartate si riusano) e se ne generano al massimo GEN_MS millisecondi per fotogramma; finché manca, una piastrella si
  // disegna ingrandendo quella del livello sopra. Il colore di base è un campo di FG×FG campioni ingrandito con
  // interpolazione, con un bordo di un campione così le piastrelle vicine combaciano.
  const TP = 512, TMAX = 40, FG = 40, GEN_MS = 5;
  let pcx = 0, pcy = 0;
  const tiles = new Map(), tilePool = [], want = [];
  let tileVer = 0, fieldCtx = null, fieldImg = null;
  function tilesClear() { tiles.forEach(t => tilePool.push(t.c)); tiles.clear(); }
  function makeTile(l, ix, iy) {
    const k = DPR * Math.pow(2, l), TW = TP / k, tx = ix * TW, ty = iy * TW, T = TERRAIN[env.key];
    const c = tilePool.pop() || document.createElement('canvas'); c.width = TP; c.height = TP;
    const x = c.getContext('2d');
    if (!fieldCtx) { fieldCtx = document.createElement('canvas').getContext('2d'); fieldCtx.canvas.width = fieldCtx.canvas.height = FG + 2; fieldImg = fieldCtx.createImageData(FG + 2, FG + 2); }
    const d = fieldImg.data, st = TW / FG, o = [0, 0, 0];
    ST = st;
    for (let j = 0, p = 0; j < FG + 2; j++) for (let i = 0; i < FG + 2; i++, p += 4) { T.rgb(tx + (i - 0.5) * st, ty + (j - 0.5) * st, o); d[p] = o[0]; d[p + 1] = o[1]; d[p + 2] = o[2]; d[p + 3] = 255; }
    ST = 0;
    fieldCtx.putImageData(fieldImg, 0, 0);
    x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = true; x.drawImage(fieldCtx.canvas, 1, 1, FG, FG, 0, 0, TP, TP);
    x.setTransform(k, 0, 0, k, -tx * k, -ty * k);
    const px = k / DPR; // px CSS per unità del mondo a questo livello
    for (const F of T.feats) if (F.min * px >= 0.7) eachCell(F.cs, tx - F.pad, ty - F.pad, tx + TW + F.pad, ty + TW + F.pad, (cx, cy) => { const R = srand(hash3(wkey + F.id, cx, cy)); R(); F.paint(x, R, cx * F.cs, cy * F.cs); });
    return { c, ver: tileVer, used: frameNo };
  }
  // Le piastrelle visibili e il velo dello schermo si compongono in un solo fondale grande quanto il palco (più il margine
  // dell'ondeggiamento), rifatto solo quando la camera si muove o arriva una piastrella: da fermi il fotogramma copia una
  // sola immagine come prima dei mondi, e il canvas non supera il budget di immagini per fotogramma del browser
  let tileStamp = 0;
  function drawBackdrop(ox, oy) {
    const key = cam.x + ',' + cam.y + ',' + cam.z + ',' + tileStamp + ',' + tileVer;
    if (!scene.bg || scene.bgKey !== key) {
      if (!scene.bg) scene.bg = layer(W + 2 * M, H + 2 * M);
      const g = scene.bg;
      const done = composeTiles(g);
      if (scene.over) { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(scene.over, 0, 0); }
      scene.bgKey = done ? cam.x + ',' + cam.y + ',' + cam.z + ',' + tileStamp + ',' + tileVer : ''; // finché mancano piastrelle si ricompone
    }
    ctx.drawImage(scene.bg.canvas, -M + ox, -M + oy, W + 2 * M, H + 2 * M);
  }
  function composeTiles(g) {
    const l = clamp(Math.round(Math.log2(cam.z)), -6, 2), TW = TP / (DPR * Math.pow(2, l)), one = Math.abs(cam.z * DPR * TW - TP) < 1e-6, v = view((M + 2) / cam.z);
    const ix0 = Math.floor(v.x0 / TW), ix1 = Math.floor(v.x1 / TW), iy0 = Math.floor(v.y0 / TW), iy1 = Math.floor(v.y1 / TW), cx = cam.x / TW - 0.5, cy = cam.y / TW - 0.5;
    want.length = 0;
    for (let iy = iy0; iy <= iy1; iy++) for (let ix = ix0; ix <= ix1; ix++) {
      const key = l + ':' + ix + ':' + iy, t = tiles.get(key);
      if (!t || t.ver !== tileVer) want.push([t ? 1 : 0, Math.hypot(ix - cx, iy - cy), ix, iy, key]);
    }
    // prima le mancanti vicine al centro, poi quelle da ridipingere (la mappa delle civiltà che si illumina); la prima volta tutte
    want.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const t0 = performance.now(), all = !tiles.size;
    let made = 0;
    for (let i = 0; i < want.length && (all || i === 0 || performance.now() - t0 < GEN_MS); i++, made++) {
      const w = want[i], old = tiles.get(w[4]);
      if (old) { tiles.delete(w[4]); tilePool.push(old.c); }
      tiles.set(w[4], makeTile(l, w[2], w[3])); tileStamp++;
    }
    // fotogramma senza lavoro: si prepara una piastrella appena fuori dalla vista, dalla parte verso cui va la camera
    const mx = cam.x - pcx, my = cam.y - pcy; pcx = cam.x; pcy = cam.y;
    if (!want.length && tiles.size < TMAX - 6 && (mx || my)) {
      const k = TW / Math.hypot(mx, my), ix = Math.floor((cam.x + mx * k * 1.5) / TW), iy = Math.floor((cam.y + my * k * 1.5) / TW);
      for (let j = iy - 1; j <= iy + 1; j++) for (let i = ix - 1; i <= ix + 1; i++) { const key = l + ':' + i + ':' + j; if (!tiles.has(key) && (i < ix0 || i > ix1 || j < iy0 || j > iy1) && performance.now() - t0 < 1) tiles.set(key, makeTile(l, i, j)); }
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    const X = i => Math.round(((i * TW - cam.x) * cam.z + W / 2 + M) * DPR), Y = i => Math.round(((i * TW - cam.y) * cam.z + H / 2 + M) * DPR);
    for (let iy = iy0; iy <= iy1; iy++) for (let ix = ix0; ix <= ix1; ix++) {
      // copia 1:1: le piastrelle si affiancano dal bordo della prima, così l'arrotondamento non apre fessure di un pixel
      const key = l + ':' + ix + ':' + iy, t = tiles.get(key), x0 = one ? X(ix0) + (ix - ix0) * TP : X(ix), y0 = one ? Y(iy0) + (iy - iy0) * TP : Y(iy), w = one ? TP : X(ix + 1) - x0, h = one ? TP : Y(iy + 1) - y0;
      if (t) { t.used = frameNo; tiles.delete(key); tiles.set(key, t); g.drawImage(t.c, x0, y0, w, h); continue; }
      const px = Math.floor(ix / 2), py = Math.floor(iy / 2), p = tiles.get((l - 1) + ':' + px + ':' + py), s = TP / 2;
      if (p) g.drawImage(p.c, (ix - 2 * px) * s, (iy - 2 * py) * s, s, s, x0, y0, w, h);
      else { g.fillStyle = E.colors[0]; g.fillRect(x0, y0, w, h); }
    }
    for (const [key, t] of tiles) { if (tiles.size <= TMAX || t.used === frameNo) break; tiles.delete(key); tilePool.push(t.c); }
    tilePool.length = Math.min(tilePool.length, 4);
    return made === want.length;
  }

  // ---------- regioni ----------
  // Fuori dall'habitat il mondo è diviso in regioni quadrate di RS unità, in una tabella hash sulle coordinate intere.
  // Una regione nasce quando serve (vista da vicino, o raggiunta dall'habitat) con una popolazione procedurale secondo
  // l'abitabilità del suo ambiente; conserva ciò che vi si addormenta e al risveglio invecchia in blocco (stima, non
  // simulazione: il costo non dipende da quanto si è stati via). Da lontano le regioni mai nate mostrano dei fantasmi.
  // Oltre REG_MAX regioni si dimenticano le meno usate (LRU), che tornando visibili ricominciano procedurali.
  const RS = 128, REG_MAX = 400, REG_ITEMS = 40, AGG_IN = 0.4, AGG_OUT = 0.48;
  const regions = new Map(), vregs = [], kelpCells = new Map(), habCache = new Map();
  const LISTS = { molecole: ['atoms', 'chains'], cellule: ['agents', 'food'], creature: ['agents', 'food'] };
  const LIST_OF = { organism: 'agents', food: 'food', chain: 'chains', atom: 'atoms' }, KIND_OF = { agents: 'organism', food: 'food', chains: 'chain', atoms: 'atom' };
  let aggOn = false;
  function region(rx, ry) {
    const k = rx + ',' + ry; let r = regions.get(k);
    if (r) { regions.delete(k); regions.set(k, r); return r; }
    r = { k, rx, ry, made: false, t, h: TERRAIN[env.key].hab((rx + 0.5) * RS, (ry + 0.5) * RS), agents: [], food: [], atoms: [], chains: [] };
    regions.set(k, r);
    if (regions.size > REG_MAX) for (const o of regions.values()) if (!overHab(o)) { regions.delete(o.k); break; }
    return r;
  }
  const regionAt = (x, y) => region(Math.floor(x / RS), Math.floor(y / RS));
  function overHab(r) { return (r.rx + 1) * RS > hab.x0 && r.rx * RS < hab.x1 && (r.ry + 1) * RS > hab.y0 && r.ry * RS < hab.y1; }
  function eachRegion(b, fn) { eachCell(RS, b.x0, b.y0, b.x1, b.y1, (rx, ry) => fn(region(rx, ry))); }
  function tag(e, r, name) { e._r = r; e._k = KIND_OF[name]; return e; }
  // densità di riferimento: i posti che l'ecologia concede all'habitat (stabile), non la popolazione del momento, che
  // seminando regione dopo regione si ridurrebbe a ogni passo
  const lifeDensity = () => roomFor() * 0.85 / (W * H);
  // Chi ripopola una regione discende da chi ci vive già, o dalle regioni accanto, e solo in mancanza dalla media
  // dell'habitat: le razze locali restano dove si sono formate e si mescolano solo con i vicini (flusso genico)
  function localBase(x, y) {
    const l = residents(Math.floor(x / RS), Math.floor(y / RS));
    return l.length ? l[Math.floor(Math.random() * l.length)] : null;
  }
  // le prede della regione (rx, ry) o, se non ne ha, della prima regione accanto che ne ha
  function residents(rx, ry) {
    for (const [dx, dy] of NEAR4) {
      const r = regions.get((rx + dx) + ',' + (ry + dy)), l = r ? r.agents.filter(a => a.g.diet === 0) : NOFOOD;
      if (l.length) return l;
    }
    return NOFOOD;
  }
  const NEAR4 = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
  function wildAgent(x, y) {
    const par = localBase(x, y), base = par ? par.g : mean || baseGenome(), g = mutate(base);
    if (base.limbs === undefined) g.limbs = 2;
    if (predOk() && Math.random() < clamp(mean && mean.pred || 0.05, 0.03, 0.2)) { g.diet = 1; g.size *= 1.3; }
    const a = newAgent(x, y, g, 60, gen, speciesOf(g, par ? par.sp : speciesOf(base, 0))); a.age = rnd(0, 100); return a;
  }
  // popolazione procedurale di una regione mai vista, solo fuori dall'habitat (dentro comanda la simulazione)
  function materialize(r) {
    if (r.made) return;
    r.made = true; r.t = t;
    const R = srand(hash3(wkey, r.rx * 2 + 1, r.ry * 2 + 1)), area = RS * RS * r.h;
    const put = (name, n, make) => { for (let i = 0; i < n && r[name].length < REG_ITEMS; i++) { const x = (r.rx + R()) * RS, y = (r.ry + R()) * RS; if (!inHab(x, y)) r[name].push(tag(make(x, y), r, name)); } };
    if (style === 'molecole') put('atoms', Math.round(90 / (W * H) * area), (x, y) => ({ x, y, vx: rnd(-0.4, 0.4), vy: rnd(-0.4, 0.4), k: Math.floor(R() * (era >= 1 ? 5 : 4)), bond: null }));
    else { put('agents', Math.round(lifeDensity() * area), wildAgent); put('food', Math.round(80 / (W * H) * area * foodMul), (x, y) => newFood(x, y)); }
  }
  // al risveglio: chi è troppo vecchio non c'è più e, dopo una lunga assenza, la regione torna alla sua densità
  function age(r) {
    const dt = t - r.t; r.t = t;
    if (dt < 1 || style === 'molecole') return;
    r.agents = r.agents.filter(a => (a.age += dt) < 170 || a === sel);
    if (dt > 30) for (let i = r.agents.length, n = Math.min(REG_ITEMS, Math.round(lifeDensity() * RS * RS * r.h)); i < n; i++) r.agents.push(tag(wildAgent(rnd(r.rx * RS, (r.rx + 1) * RS), rnd(r.ry * RS, (r.ry + 1) * RS)), r, 'agents'));
  }
  // L'habitat si è spostato: ciò che è rimasto fuori si addormenta nella sua regione, ciò che è dentro si sveglia
  function sleepAndWake() {
    const park = (list, name) => list.filter(e => {
      if (inHab(e.x, e.y) || name === 'atoms' && e.bond) return true;
      const r = regionAt(e.x, e.y); if (r[name].length < REG_ITEMS || e === sel) r[name].push(tag(e, r, name));
      return false;
    });
    if (style === 'molecole') {
      chains = chains.filter(c => { const m = c.nodes[c.nodes.length >> 1]; if (inHab(m.x, m.y)) return true; const r = regionAt(m.x, m.y); r.chains.push(tag(c, r, 'chains')); return false; });
      atoms = park(atoms.filter(a => !(a.bond && a.bond._r)), 'atoms');
    } else { agents = park(agents, 'agents'); food = park(food, 'food'); }
    eachRegion(hab, r => {
      age(r);
      for (const name of LISTS[style]) r[name] = r[name].filter(e => {
        const m = name === 'chains' ? e.nodes[e.nodes.length >> 1] : e;
        if (!inHab(m.x, m.y)) return true;
        e._r = null;
        if (name === 'agents') agents.push(e); else if (name === 'food') food.push(e); else if (name === 'atoms') atoms.push(e); else { chains.push(e); for (const a of e.nodes) atoms.push(a); }
        return false;
      });
    });
    for (const a of agents) { a.target = null; if (a.prey && a.prey._r) a.prey = null; }
  }
  // Regioni visibili da vicino: si creano se servono e i loro abitanti addormentati si muovono appena (solo cinematica,
  // dentro la propria regione e fuori dall'habitat). Da lontano (aggOn) non si crea nulla: vedi farRegions.
  function livingRegions(dt) {
    vregs.length = 0;
    aggOn = cam.z < AGG_IN || aggOn && cam.z < AGG_OUT;
    if (!LISTS[style]) return vregs;
    if (aggOn) { farRegions(dt); return vregs; }
    const v = view();
    if (v.x0 >= hab.x0 && v.x1 <= hab.x1 && v.y0 >= hab.y0 && v.y1 <= hab.y1) return vregs;
    eachRegion(view(30 / cam.z), r => { materialize(r); drift(r, dt); vregs.push(r); });
    return vregs;
  }
  // Da lontano non nasce nessuna regione: quelle che esistono mostrano i loro abitanti, le altre i loro fantasmi, cioè la
  // popolazione che materialize() vi creerebbe (stesso seme, stessi posti), con un giro lento attorno al posto: il colore
  // (tinta e tono) dai vicini, come wildAgent (residents), il resto dalla media. Solo il colore, perché ogni genoma
  // diverso occupa celle nell'atlante, e da lontano le razze locali si riconoscono dal colore. Si disegnano come gli organismi veri, così l'habitat non si stacca dal resto del mondo.
  const ghosts = new Map(), NOFOOD = [];
  function farRegions(dt) {
    const v = view(60 / cam.z), m = mean || (agents.length ? agents[0].g : null);
    eachCell(RS, v.x0, v.y0, v.x1, v.y1, (rx, ry) => {
      const key = rx + ',' + ry, r = regions.get(key);
      if (r) { drift(r, dt); vregs.push(r); if (r.made) return; }
      if (!m) return;
      const gr = ghostsOf(rx, ry, key);
      if (!gr.agents.length) return;
      const pred = predOk() ? clamp(m.pred || 0.05, 0.03, 0.2) : 0, loc = residents(rx, ry), c = loc.length ? loc[0].g : m, limbs = m.limbs === undefined ? 2 : m.limbs;
      for (const a of gr.agents) {
        const g = a.g, th = a.p + t * 0.5;
        g.diet = a.u < pred ? 1 : 0; g.hue = (c.hue + a.dh + 360) % 360; g.lum = clamp(c.lum * a.dl, LUM_MIN, LUM_MAX); g.size = m.size * a.ds * (g.diet ? 1.3 : 1); g.limbs = limbs; g.speed = m.speed || 1; g.sense = m.sense || 60;
        a.x = a.hx + 20 * Math.sin(th); a.y = a.hy + 10 * Math.sin(2 * th); a.vx = Math.cos(th); a.vy = Math.cos(2 * th); a.ph = a.p + t * 3;
      }
      vregs.push((rx + 1) * RS > hab.x0 && rx * RS < hab.x1 && (ry + 1) * RS > hab.y0 && ry * RS < hab.y1 ? { agents: gr.agents.filter(a => !inHab(a.x, a.y)), food: NOFOOD } : gr);
    });
  }
  function ghostsOf(rx, ry, key) {
    let h = habCache.get(key);
    if (h === undefined) { if (habCache.size > 4000) habCache.clear(); h = TERRAIN[env.key].hab((rx + 0.5) * RS, (ry + 0.5) * RS); habCache.set(key, h); }
    const n = Math.min(REG_ITEMS, Math.round(lifeDensity() * RS * RS * h));
    let gr = ghosts.get(key);
    if (gr && gr.n === n) return gr;
    if (!gr) { if (ghosts.size > 4000) ghosts.clear(); ghosts.set(key, gr = { k: key, n, agents: [], food: NOFOOD }); }
    gr.n = n; gr.agents.length = 0;
    const R = srand(hash3(wkey, rx * 2 + 1, ry * 2 + 1)), U = srand(hash3(wkey, rx, ry)); U();
    for (let i = 0; i < n; i++) {
      const hx = (rx + R()) * RS, hy = (ry + R()) * RS;
      gr.agents.push({ hx, hy, x: hx, y: hy, vx: 1, vy: 0, ph: 0, p: U() * TAU, u: U(), dh: (U() * 2 - 1) * 12 * mutRate, ds: 1 + (U() * 2 - 1) * 0.16 * mutRate, dl: 1 + (U() * 2 - 1) * 0.16 * mutRate, lod: 0, _r: gr, g: { hue: 0, lum: 1, size: 1, diet: 0, limbs: 2, speed: 1, sense: 60 } });
    }
    return gr;
  }
  function drift(r, dt) {
    const x0 = r.rx * RS, y0 = r.ry * RS, k = dt * 60;
    const keep = a => {
      if (a.x < x0 + 2 || a.x > x0 + RS - 2 || inHab(a.x, a.y)) { a.x -= a.vx * k; a.vx = -a.vx; a.dir = Math.PI - a.dir; }
      if (a.y < y0 + 2 || a.y > y0 + RS - 2 || inHab(a.x, a.y)) { a.y -= a.vy * k; a.vy = -a.vy; a.dir = -a.dir; }
    };
    for (const a of r.agents) {
      const sp = a.g.speed * 0.35; a.ph += dt * (1.5 + a.g.speed * 2); a.dir += rnd(-0.15, 0.15);
      a.vx += (Math.cos(a.dir) * sp - a.vx) * 0.05; a.vy += (Math.sin(a.dir) * sp - a.vy) * 0.05;
      a.x += a.vx * k; a.y += a.vy * k; keep(a);
    }
    for (const a of r.atoms) { a.vx = (a.vx + rnd(-0.05, 0.05) * k) * 0.99; a.vy = (a.vy + rnd(-0.05, 0.05) * k) * 0.99; a.x += a.vx * k; a.y += a.vy * k; keep(a); }
  }
  // Alghe: dettagli animati del mare, in celle come il fondale ma ridisegnate a ogni fotogramma
  function kelpIn(cx, cy) {
    const key = cx + ',' + cy; let l = kelpCells.get(key);
    if (l) return l;
    if (kelpCells.size > 600) kelpCells.clear();
    l = []; const R = srand(hash3(wkey, cx * 2, cy * 2 + 7)); R();
    for (let i = 0; i < 2; i++) { const x = (cx + R()) * 120, y = (cy + R()) * 120, len = 14 + R() * 16, ph = R() * TAU; if (R() < 0.55 && seaDepth(x, y) > -0.1) l.push({ x, y, len, ph }); }
    kelpCells.set(key, l);
    return l;
  }
  function drawKelp(ox, oy) { // la base segue il fondale, la cima è più vicina e si sposta meno
    const v = view(40 / cam.z); ox /= cam.z; oy /= cam.z;
    ctx.lineCap = 'round';
    eachCell(120, v.x0, v.y0, v.x1, v.y1, (cx, cy) => {
      for (const k of kelpIn(cx, cy)) {
        const sw = Math.sin(t * 0.7 + k.ph) * 8, bx = k.x + ox, by = k.y + oy, tx = k.x + sw + ox * 0.3, ty = k.y - k.len + oy * 0.3, mx = (bx + tx) / 2 + sw * 0.4, my = (by + ty) / 2;
        ctx.strokeStyle = 'rgba(31,107,58,0.85)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(mx, my, tx, ty); ctx.stroke();
        ctx.fillStyle = 'rgba(60,154,82,0.85)'; ctx.beginPath(); ctx.ellipse(tx, ty, 6, 3.5, sw * 0.1, 0, TAU); ctx.ellipse(mx, my, 5, 3, 1 + sw * 0.1, 0, TAU); ctx.fill();
      }
    });
    ctx.lineCap = 'butt';
  }
  function buildScene() {
    const R = srand(era * 7919 + 17), lit = litLevel();
    if (scene && scene.lit !== lit) tileVer++;
    scene = { lit, glows: {} };
    if (env.over) { const o = layer(W + 2 * M, H + 2 * M); o.translate(M, M); env.over(o); scene.over = o.canvas; }
    scene.motes = env.motes.map(m => ({ m, spr: moteSprite(m), list: Array.from({ length: m.n }, () => ({ x: R() * (W + 2 * m.s), y: R() * (H + 2 * m.s), k: 0.6 + R() * 0.8, ph: R() * TAU })) }));
    if (style === 'civilta') {
      scene.glow = radial(48, [[0, 'rgba(255,214,120,0.6)'], [0.4, 'rgba(255,190,90,0.22)'], [1, 'rgba(255,170,60,0)']]);
    } else if (style === 'spazio') {
      scene.sun = radial(64, [[0, '#fff7cf'], [0.15, '#fff1b0'], [0.3, '#ffd36b'], [0.45, 'rgba(255,190,80,0.35)'], [1, 'rgba(255,180,60,0)']]);
      scene.planets = {};
      for (const b of bodies) if (!b.star) scene.planets[b.name] = planetSprite(b);
    }
  }
  // particelle sospese sullo schermo: scorrono con la camera più del fondale (sono più vicine), le anteriori ancora di più
  function drawMotes(front, ox, oy) {
    const px = (W / 2 - cam.x) * cam.z * (front ? 1.35 : 1.1), py = (H / 2 - cam.y) * cam.z * (front ? 1.35 : 1.1);
    for (const L of scene.motes) {
      const m = L.m; if (!m.front !== !front) continue;
      const w = W + 2 * m.s, h = H + 2 * m.s, mod = (v, n) => (v % n + n) % n;
      ctx.globalAlpha = m.a; ctx.beginPath();
      for (const p of L.list) {
        const s = m.s * p.k, x = mod(p.x + m.vx * t + Math.sin(t * 0.5 + p.ph) * 3 + ox * m.f + px, w) - m.s, y = mod(p.y + m.vy * t + oy * m.f + py, h) - m.s;
        if (L.spr) ctx.drawImage(L.spr, x - s / 2, y - s / 2, s, s); else { ctx.moveTo(x + s / 2, y); ctx.arc(x, y, s / 2, 0, TAU); }
      }
      if (!L.spr) { ctx.fillStyle = 'rgb(' + m.rgb + ')'; ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  }
  function drawCaustics(ox, oy) {
    const mod = (v, n) => (v % n + n) % n, px = (W / 2 - cam.x) * cam.z, py = (H / 2 - cam.y) * cam.z;
    ctx.globalAlpha = 0.06; ctx.fillStyle = '#fff';
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(mod(i * 97 + t * 8 + px, W + 100) - 50 + ox, mod(H * 0.2 + Math.sin(t * 0.3 + i) * 30 + i * 40 + py + 40, H + 80) - 40 + oy, 80, 14, 0.3, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  }

  // ---------- selezione ----------
  // Entità toccabili: elenco vivo, posizione, raggio visivo, scheda del codice e tratti da mostrare.
  // parts: punti di tocco al posto del centro (le catene si toccano sui loro atomi); free: si può toccare
  const KINDS = {
    organism: { list: () => agents, at: a => a, r: a => bodyL(a) * P.hit, key: a => a.g.diet === 1 ? ['organism', plan, 'pred'] : ['organism', plan], props: orgProps },
    food: { list: () => food, at: f => f, r: f => f.r * 1.5, key: () => ['food', P.food], props: f => [row('energy', f.e, Math.round(f.e) + '', f.e / 22)], behind: true },
    chain: {
      list: () => chains, at: c => c.nodes[c.nodes.length >> 1], parts: c => c.nodes, key: () => ['chain', era === 0 ? 'brodo' : 'rna'],
      r: c => { const p = c.nodes[c.nodes.length >> 1]; return 5 + Math.max.apply(null, c.nodes.map(n => Math.hypot(n.x - p.x, n.y - p.y))); },
      props: c => [row('size', c.nodes.length, c.nodes.length + (era === 0 ? ' atomi' : ' nucleotidi'), c.nodes.length / 10), row('age', c.age, FMT.time(c.age), c.age / (era === 0 ? 25 : 60))],
    },
    atom: { list: () => atoms, at: a => a, r: a => ATOM[a.k][2], free: a => !a.bond, key: a => ['atom', ATOM[a.k][0]], props: a => { const A = ATOM[a.k]; return [row('valence', A[3], String(A[3]), A[3] / 5), row('mass', A[4], FMT.num(A[4], 3) + ' u', A[4] / 31), row('bonded', a.bond ? 1 : 0, a.bond ? 'In una catena' : 'Libero', a.bond ? 1 : 0)]; } },
    settlement: {
      list: () => nodes, at: n => n, r: n => 2 + n.size * 0.9, key: n => ['settlement', n.size < 3 ? 'villaggio' : n.size < 6 ? 'citta' : 'metropoli'],
      props: n => [row('size', n.size, FMT.num(n.size, 1) + ' / 8', n.size / 8), row('age', n.age, FMT.time(n.age), n.age / 240)],
    },
    body: { list: () => bodies, at: bodyPos, r: b => b.r, key: b => ['body', b.name || (b.col ? 'stellaColonizzata' : 'stella')], props: bodyProps },
    ship: { list: () => ships, at: s => s, r: () => 3, key: () => ['ship', plan], props: () => [] },
  };
  function row(key, value, text, rel) { return { key, value, text, rel: rel > 0 ? Math.min(1, rel) : 0 }; }
  function bodyProps(b) {
    const D = SOLAR[b.name], rows = D ? [row('diam', D[0], FMT.intIt(D[0]) + ' km', Math.log(D[0]) / Math.log(1392700)), row('dist', D[1], D[1] ? FMT.num(D[1], 2) + ' UA' : '-', D[1] / 9.58)] : [];
    if (!b.star || plan === 'galassia') rows.push(row('colony', b.col ? 1 : b.lv || 0, b.col ? (b.home ? 'Casa' : 'Completa') : Math.round((b.lv || 0) * 100) + '%', b.col ? 1 : b.lv || 0));
    return rows;
  }
  function orgProps(a) {
    const g = a.g, top = { speed: 0, size: 0, sense: 0 };
    let topGen = 1, same = 0;
    for (const b of agents) { for (const k in top) top[k] = Math.max(top[k], b.g[k]); topGen = Math.max(topGen, b.gen); if (b.g.diet === g.diet) same++; }
    const repro = reproOf(g), rows = [];
    if (predOk()) rows.push(row('diet', g.diet, g.diet === 1 ? 'Predatore' : 'Erbivoro', same / agents.length));
    rows.push(row('speed', g.speed, FMT.num(g.speed, 2), g.speed / top.speed), row('size', g.size, FMT.num(g.size, 2), g.size / top.size), row('sense', g.sense, String(Math.round(g.sense)), g.sense / top.sense));
    if (P.parts) { const n = P.parts.n(g.limbs); rows.push(row(P.parts.key, n, String(n), n / P.parts.n(5))); }
    rows.push(row('energy', a.e, Math.round(a.e) + ' / ' + Math.round(repro), a.e / repro), row('age', a.age, FMT.time(a.age), a.age / 140),
      row('gen', a.gen, FMT.intIt(a.gen), a.gen / topGen), row('species', a.sp, 'n. ' + a.sp, agents.filter(b => b.sp === a.sp).length / agents.length), row('hue', g.hue, Math.round(g.diet === 1 || P.env !== 'land' ? hueOf(g) : landHue(g.hue)) + '°', g.hue / 360),
      row('lum', g.lum, Math.round(bodyHsl(hueOf(g), g.diet, g.lum, TMP_T)[2]) + '%', g.lum / LUM_MAX));
    return rows;
  }
  // anche gli elementi addormentati nelle regioni restano studiabili (si allontana la camera da ciò che si sta guardando)
  function kindOf(ref) {
    if (!ref) return null;
    if (ref._r) return regions.get(ref._r.k) === ref._r && ref._r[LIST_OF[ref._k]].indexOf(ref) >= 0 ? ref._k : null;
    for (const k in KINDS) if (KINDS[k].list().indexOf(ref) >= 0) return k;
    return null;
  }
  // L'entità più vicina entro il raggio (in px dello schermo), in proporzione alla sua misura; il cibo solo se non c'è altro
  function pick(x, y, radius = 24) {
    let best = null, bq = Infinity;
    radius /= cam.z;
    for (const kind in KINDS) {
      const K = KINDS[kind];
      for (const e of K.list()) {
        if (K.free && !K.free(e)) continue;
        for (const p of K.parts ? K.parts(e) : [K.at(e)]) {
          const r = K.parts ? KINDS.atom.r(p) : K.r(e), d = Math.hypot(p.x - x, p.y - y);
          if (d > r + radius) continue;
          // prima ciò che è davvero sotto il dito, poi ciò che è vicino; a parità, il cibo resta dietro agli organismi
          const q = (d <= r ? 0 : 2) + (K.behind ? 1 : 0) + d / (r + radius);
          if (q < bq) { bq = q; best = { kind, ref: e, codexKey: K.key(e) }; }
        }
      }
    }
    return best;
  }
  function inspect(ref) {
    const kind = kindOf(ref); if (!kind) return null;
    const K = KINDS[kind], p = K.at(ref);
    return { x: p.x, y: p.y, props: K.props(ref) };
  }
  function select(ref) { sel = kindOf(ref) ? ref : null; }
  function selected() { if (!kindOf(sel)) sel = null; return sel; }
  function drawSel() {
    const kind = kindOf(sel); if (!kind) { sel = null; return; }
    const u = 1 / cam.z, K = KINDS[kind], p = K.at(sel), r = Math.max(8 * u, K.r(sel) + 5 * u) + Math.sin(t * 4) * 1.2 * u;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 3 * u; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.5 * u; ctx.setLineDash([5 * u, 4 * u]); ctx.lineDashOffset = -t * 12 * u; ctx.stroke();
    ctx.setLineDash([]); ctx.lineDashOffset = 0;
    if (kind === 'organism') { // i compagni di specie: un anello tenue, solo mentre si studia
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = u; ctx.beginPath();
      for (const a of lifeA) if (a !== sel && a.sp === sel.sp) { const q = bodyL(a) * P.hit + 3 * u; ctx.moveTo(a.x + q, a.y); ctx.arc(a.x, a.y, q, 0, TAU); }
      ctx.stroke();
    }
  }

  // ---------- API ----------
  // Fotogrammi lenti divisi in passi brevi, così le molle delle catene restano stabili (tools/stability.js).
  // Molecole: passi da 1/60 s, costano ~0,15 ms. Organismi: 1/30 s, perché un passo costa 1-3 ms.
  function step(dt, cometFreq) {
    const n = Math.min(16, Math.ceil(dt / (style === 'molecole' ? 1 / 60 : 1 / 30) - 1e-9)) || 1;
    for (let i = 0; i < n; i++) substep(dt / n, cometFreq);
  }
  function substep(dt, cometFreq) {
    t += dt;
    if (style === 'molecole') stepMolecole(dt);
    else if (style === 'cellule' || style === 'creature') stepAgents(dt);
    else if (style === 'civilta') stepCivilta(dt);
    else if (style === 'spazio') stepSpazio(dt);
    stepFx(dt); stepComet(dt, cometFreq);
  }
  function setScreen() { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
  function setWorld() { const z = cam.z * DPR; ctx.setTransform(z, 0, 0, z, (W / 2 - cam.x * cam.z) * DPR, (H / 2 - cam.y * cam.z) * DPR); }
  const lifeA = [], lifeF = [];
  function drawLife(regs) {
    const v = view(60 / cam.z), inV = a => a.x > v.x0 && a.x < v.x1 && a.y > v.y0 && a.y < v.y1;
    lifeA.length = 0; lifeF.length = 0;
    for (const a of agents) if (inV(a)) lifeA.push(a);
    for (const r of regs) for (const a of r.agents) if (inV(a)) lifeA.push(a);
    if (cam.z > 0.45) {
      for (const f of food) if (inV(f)) lifeF.push(f);
      for (const r of regs) for (const f of r.food) if (inV(f)) lifeF.push(f);
      drawFood(lifeF);
    }
    drawAgents(lifeA);
  }
  function draw() {
    if (!E) return;
    frameNo++;
    const now = performance.now(), dtd = lastDraw ? Math.min(0.1, (now - lastDraw) / 1000) : 0;
    lastDraw = now; camStep(dtd);
    if (!scene || scene.lit !== litLevel()) buildScene();
    // la camera oscilla piano: il fondale e le particelle si spostano a velocità diverse, il piano degli organismi resta fermo
    const ox = Math.sin(t * 0.13), oy = Math.cos(t * 0.1), fx0 = Math.round(ox * env.px * DPR) / DPR, fy0 = Math.round(oy * env.px * 0.8 * DPR) / DPR;
    setScreen(); drawBackdrop(fx0, fy0);
    if (env.caustics) drawCaustics(fx0, fy0);
    drawMotes(false, ox, oy);
    setWorld();
    const regs = livingRegions(dtd);
    if (style === 'molecole') drawMolecole(regs);
    else if (P) { if (env === ENVS.sea && cam.z > 0.45) drawKelp(fx0, fy0); drawLife(regs); }
    else if (style === 'civilta') drawCivilta();
    else drawSpazio(ox, oy);
    setScreen(); drawMotes(true, ox, oy);
    setWorld(); drawFx(); drawComet(); drawSel();
    setScreen();
  }
  function cometAt(x, y) { return !!comet && Math.hypot(comet.x - x, comet.y - y) < 34 / cam.z; }
  // x, y nel mondo; lontano dall'habitat la simulazione prima si sposta lì
  function tapAt(x, y) {
    if (cometAt(x, y)) { const c = comet; comet = null; fx.push({ type: 'ring', x: c.x, y: c.y, r: 8, life: 1, c: '#bff2ff' }); if (onComet) onComet(c.x, c.y); return 'comet'; }
    focus(x, y);
    if (style === 'molecole') lightning(x, y);
    else if (style === 'cellule' || style === 'creature') { if (food.length < 160 + cap * 0.4) addFoodBurst(x, y, 5); }
    else if (style === 'civilta') { if (nodes.length < cap * 0.8) addSettlement(x, y); fx.push({ type: 'ring', x, y, r: 5, life: 0.5, c: '#ffd36b' }); }
    else if (style === 'spazio') {
      const col = bodies.filter(b => b.col); let best = null, bd = 1e9;
      for (const b of worlds()) { if (b.col) continue; const p = bodyPos(b); const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = b; } }
      if (best && col.length && ships.length < 80) { const bp = bodyPos(best); launch(col.reduce((m, c) => Math.hypot(c.x - bp.x, c.y - bp.y) < Math.hypot(m.x - bp.x, m.y - bp.y) ? c : m), best); }
      fx.push({ type: 'ring', x, y, r: 5, life: 0.5, c: '#7af0ff' });
    }
    return 'tap';
  }
  // Popolazione relativa e "fitness" usate per il bonus economico
  function stats() {
    let pop = 0, max = cap;
    if (style === 'molecole') { pop = chains.reduce((s, c) => s + c.nodes.length, 0) / 3; max = cap; }
    else if (style === 'cellule' || style === 'creature') { pop = agents.length; max = roomFor(); }
    else if (style === 'civilta') { pop = nodes.length; max = cap * 0.8; }
    else if (style === 'spazio') { const w = worlds(); pop = w.filter(b => b.col).length; max = w.length; }
    return { era, style, pop, max, frac: Math.min(1, pop / Math.max(1, max)), cover: style === 'cellule' || style === 'creature' ? rawCover() * look * look : 0, gen, births, mean, hist, species: style === 'cellule' || style === 'creature' ? new Set(agents.map(a => a.sp)).size : 0, camo: camoOk() ? camoMean : null, ships: ships.length, food: food.length, fx: fx.length, parts: parts.length, tiles: tiles.size, regions: regions.size };
  }
  function bonus(simK) {
    const st = stats();
    return 1 + (0.4 * st.frac + 0.3 * Math.min(1, gen / 300)) * simK;
  }
  function state() { return { gen, mean, hist: hist.slice(), species: saveSpecies() }; }
  function init(canvas, cb) {
    cv = canvas; ctx = cv.getContext('2d'); onComet = cb;
    resize(); window.addEventListener('resize', () => { resize(); });
  }
  return {
    init, resize, setEra, configure, step, draw, tapAt, cometAt, stats, bonus, state, floatText, pick, inspect, select, selected,
    toWorld, toScreen, panBy, zoomAt, fling, goHome, away, focus, moving: () => !!(cam.goal || cam.vx || cam.vy),
    get W() { return W; }, get H() { return H; }, get births() { return births; }, get zoom() { return cam.z; },
  };
})();

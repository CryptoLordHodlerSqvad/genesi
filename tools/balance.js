// Simulatore headless: giocatore greedy che compra il miglior ROI, tocca TAPS volte/s.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = { console, Math, Date, JSON, module: undefined, localStorage: null };
vm.createContext(ctx);
const W = path.join(__dirname, '..', 'web', 'js');
for (const f of ['data.js', 'game.js']) vm.runInContext(fs.readFileSync(path.join(W, f), 'utf8').replace(/^const (\w+)/gm, 'var $1'), ctx);
const { Game, ERAS, N_GENS } = ctx; ctx.CFG = vm.runInContext("CFG", ctx);
const TAPS = +(process.argv[2] || 3), SIM = +(process.argv[3] || 1.3);
let NEED = 0.5;   // sconto sul ritorno dei traguardi sotto quota (NEED=x da riga di comando)
for (const kv of process.argv.slice(4)) { const [k, v] = kv.split("="); if (k === "NEED") NEED = +v; else if (v !== undefined) ctx.CFG[k] = +v; }
const DBG = process.argv.includes("dbg");
const PACE = process.argv.includes("pace"), pace = {};
let now = 0; ctx.Date.now = () => now * 1000;
Game.init(); Game.simBonus = SIM;
const s = Game.s;
let t = 0, last = 0; const out = [];
const DT = 1;
while (t < 40 * 3600 && !s.won) {
  Game.tick(DT); for (let i = 0; i < TAPS; i++) Game.tap();
  if (t % 90 === 0 && t > 0) Game.comet();
  if (s.pendingEvent) Game.resolveEvent(0);
  if (s.pendingMut) Game.chooseMutation(s.pendingMut[0]);
  // compra in loop il miglior ROI
  for (let k = 0; k < 200; k++) {
    let best = null, bestR = Infinity;
    const base = Game.pps(true);
    const lim = (s.era + 1) * 5;
    for (let g = 0; g < lim; g++) {
      if (!Game.genVisible(g)) continue;
      const c = Game.buyCost(g, 1);
      s.owned[g]++; const d = Game.pps(true) - base; s.owned[g]--;
      let r = c / Math.max(d, 1e-300);
      // un giocatore vero punta anche alla quota per evolvere: i traguardi sotto quota valgono di più
      if (Game.eraOf(g) === s.era && s.owned[g] < ctx.CFG.ADV_MIN) r *= NEED;
      if (r < bestR) { bestR = r; best = ['g', g, c]; }
    }
    for (let e = 0; e <= s.era; e++) for (let i = 0; i < 3; i++) {
      if (s.ups[e + '-' + i]) continue;
      const c = Game.upCost(e, i), u = ERAS[e].ups[i];
      let d;
      if (u.type === 'tap' || u.type === 'sim') d = base * 0.15;
      else { s.ups[e + '-' + i] = true; d = Game.pps(true) - base; delete s.ups[e + '-' + i]; }
      const r = c / Math.max(d, 1e-300);
      if (r < bestR) { bestR = r; best = ['u', e, i, c]; }
    }
    // evolvi appena ogni traguardo dell'era è a quota
    if (Game.canAdvance()) { const r = Game.advance(); if (r.event) { Game.resolveEvent(0); Game.advance(); } break; }
    if (!best) break;
    const cost = best[0] === 'g' ? best[2] : best[3];
    // non spendere se il ritorno è > 5 minuti e manca poco all'evoluzione
    if (cost > s.c) break;
    if (best[0] === 'g') Game.buy(best[1], 1); else Game.buyUp(best[1], best[2]);
  }
  // ritmo dentro l'era (argomento "pace"): quando si scopre ogni traguardo, quanti secondi di produzione costa la prima unità
  // e dopo quanto si arriva a 1, 10, 50 e 100 unità
  if (PACE) for (let g = s.era * 5; g < s.era * 5 + 5; g++) {
    const r = pace[g] = pace[g] || {};
    if (r.vis === undefined && Game.genVisible(g)) { r.vis = t; r.first = Game.buyCost(g, 1) / Math.max(Game.pps(true), 1e-9); }
    for (const n of [1, 10, 50, 100]) if (r['n' + n] === undefined && s.owned[g] >= n) r['n' + n] = t;
  }
  if (s.era !== last && DBG) { const by = []; for (let e = 0; e <= last; e++) { let x = 0; for (let j = 0; j < 5; j++) x += Game.genPps(e*5+j); by.push(e + ":" + x.toExponential(1) + "(" + s.owned.slice(e*5,e*5+5).join(",") + ")"); } console.log("->", s.era, "gm", Game.globalMult(true).toExponential(1), "ext", s.extMult.toFixed(1), "cal", JSON.stringify(s.eraCal.map(x => +x.toPrecision(2))), "muts", s.muts.map(m=>m.id).join(","), by.join(" ")); }
  if (s.era !== last) { out.push([last, ERAS[last].name, t - (out.length ? out[out.length - 1][3] : 0), t]); last = s.era; }
  if (DBG && s.era === 7 && t % 2 === 0) console.log("t", t, "c", s.c.toExponential(2), "pps", Game.pps(true).toExponential(2), "prog", Game.progress().toFixed(2), "tap", Game.tapValue().toExponential(2), "fr", s.frenzy.until > now*1000, s.owned.slice(35,40).join(","));
  t += DT; now = t;
}
out.push([last, ERAS[last].name, t - (out.length ? out[out.length - 1][3] : 0), t]);
for (const [e, n, d, tt] of out) console.log(String(e).padStart(2), n.padEnd(28), (d / 60).toFixed(1).padStart(6) + ' min', (tt / 3600).toFixed(2) + ' h');
if (PACE) for (const g in pace) { const r = pace[g], f = x => x === undefined ? '  -  ' : String(Math.round(x - r.vis)).padStart(5); if (g / 5 < 3 || g / 5 >= 6 && g / 5 < 7) console.log('gen', String(g).padStart(2), ERAS[Math.floor(g / 5)].gens[g % 5][1].padEnd(24), 'prima unità =', String(Math.round(r.first)).padStart(4), 's di produzione · da scoperta a 1/10/50/100:', f(r.n1), f(r.n10), f(r.n50), f(r.n100), 's'); }
console.log('won', s.won, 'pps', Game.pps(true).toExponential(2), 'seeds', Game.prestigeGain());
// la partita deve finire in un tempo ragionevole: fallisce oltre 9 ore simulate
if (!s.won || t > 9 * 3600) { console.log('BILANCIAMENTO FUORI SCALA'); process.exit(1); }

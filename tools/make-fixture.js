// Genera un salvataggio reale con il codice di una versione rilasciata (cartella js estratta dall'APK).
// Uso: node tools/make-fixture.js <cartella js della versione> <file di uscita> <seme>
const fs = require('fs'), vm = require('vm'), path = require('path');
const [DIR, OUT, SEED] = [process.argv[2], process.argv[3], +(process.argv[4] || 1)];
let a = SEED >>> 0; const R = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const M = Object.create(Math); M.random = R; let now = 1.75e12;
const store = {};
const ctx = { console, Math: M, Date: { now: () => now }, JSON, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } } };
vm.createContext(ctx);
vm.runInContext(['data.js', 'game.js'].map(f => fs.readFileSync(path.join(DIR, f), 'utf8').replace(/^const (\w+)/gm, 'var $1')).join('\n'), ctx);
const G = ctx.Game; G.init(); let s = G.s;   // G.prestige() crea un nuovo stato: il riferimento va aggiornato
// gioca fino all'era 7 con un prestigio intermedio, per avere semi, eventi, mutazioni e calibrazioni
function playTo(era) {
  while (s.era < era) {
    G.tick(30); now += 30000; for (let i = 0; i < 3; i++) G.tap();
    if (s.pendingEvent) G.resolveEvent(Math.floor(R() * 3));
    if (s.pendingMut) G.chooseMutation(s.pendingMut[Math.floor(R() * 3)]);
    const e = s.era;
    const saving = s.owned[e * 5 + 4] > 0;   // ultimo generatore sbloccato: si risparmia per evolvere
    for (let g = e * 5; g < e * 5 + 5; g++) for (let k = 0; k < 20; k++) if ((saving && G.buyCost(g, 1) * 20 > G.advCost()) || !G.buy(g, 1)) break;
    for (let i = 0; i < 3; i++) G.buyUp(e, i);
    if (G.canAdvance()) G.advance();
  }
}
playTo(6); G.prestige(); s = G.s; playTo(7);
for (let i = 0; i < 40; i++) { G.tick(5); now += 5000; G.tap(); }
s.sim = { gen: 321, mean: { speed: 1.3, size: 1.4, sense: 70, hue: 200, diet: 0, limbs: 3, pred: 0.1 } };
s.settings = { sound: false, vib: true, buy: 10 };
G.save();
fs.writeFileSync(OUT, store[ctx.CFG ? ctx.CFG.SAVE_KEY : 'genesi_save_v1'] || store['genesi_save_v1']);
const d = JSON.parse(fs.readFileSync(OUT, 'utf8'));
console.log('fixture', OUT, 'era', d.era, 'seeds', d.seeds, 'prestiges', d.prestiges, 'muts', d.muts.length, 'events', Object.keys(d.events).length, 'bytes', fs.statSync(OUT).size);

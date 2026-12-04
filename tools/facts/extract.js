// Elenca ogni testo che il giocatore legge in data.js e codex.js, con un indirizzo stabile e l'era a cui appartiene.
// Serve a verificare i fatti voce per voce. Uso: node tools/facts/extract.js > testi.json
const fs = require('fs'), vm = require('vm'), path = require('path');
const js = f => fs.readFileSync(path.join(__dirname, '..', '..', 'web', 'js', f), 'utf8');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(js('data.js') + '\n' + js('codex.js') + '\nthis.D = { ERAS, EVENTS, MUTATIONS, CODEX };', ctx);
const { ERAS, EVENTS, MUTATIONS, CODEX } = ctx.D;
const SKIP = new Set(['id', 'style', 'colors', 'type', 'plan', 'fx']);
const out = [];
function walk(v, p, era) {
  if (typeof v === 'string') { if (/[a-zà-ù]{3}/i.test(v)) out.push({ path: p, era, text: v }); return; }
  if (Array.isArray(v)) return v.forEach((x, i) => walk(x, p + '[' + i + ']', era));
  if (v && typeof v === 'object') for (const k of Object.keys(v)) if (!SKIP.has(k)) walk(v[k], p + '.' + k, era);
}
const eraOf = id => ERAS.findIndex(e => e.id === id);
ERAS.forEach((e, i) => walk(e, 'ERAS[' + i + ']', i));
EVENTS.forEach((e, i) => walk(e, 'EVENTS[' + i + ']', e.era));
MUTATIONS.forEach((m, i) => walk(m, 'MUTATIONS[' + i + ']', null));
for (const k of Object.keys(CODEX.gens)) walk(CODEX.gens[k], 'CODEX.gens.' + k, eraOf(k.split('-')[0]));
walk(CODEX.traits, 'CODEX.traits', null);
for (const k of Object.keys(CODEX.entities)) walk(CODEX.entities[k], 'CODEX.entities.' + k, null);
for (const k of Object.keys(CODEX)) if (!['gens', 'traits', 'entities'].includes(k)) walk(CODEX[k], 'CODEX.' + k, null);
process.stdout.write(JSON.stringify(out, null, 1));

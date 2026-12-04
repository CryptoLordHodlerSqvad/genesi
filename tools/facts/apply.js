// Applica le correzioni dei fatti: ogni voce {path, old, new} sostituisce il testo in data.js o codex.js.
// Rifiuta una voce se il testo originale non c'è o compare più di una volta, poi rilegge i testi e verifica
// che a ogni indirizzo ci sia proprio il testo nuovo. Uso: node tools/facts/apply.js correzioni.json [...]
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const DIR = path.join(__dirname, '..', '..', 'web', 'js'), FILES = ['data.js', 'codex.js'];
const src = Object.fromEntries(FILES.map(f => [f, fs.readFileSync(path.join(DIR, f), 'utf8')]));
const lit = s => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");   // come appare dentro un letterale tra apici singoli
const fixes = process.argv.slice(2).flatMap(f => { const d = JSON.parse(fs.readFileSync(f, 'utf8')); return d.findings || d; });
let bad = 0;
for (const x of fixes) {
  const hits = FILES.filter(f => src[f].split("'" + lit(x.old) + "'").length === 2);
  const count = FILES.reduce((n, f) => n + src[f].split("'" + lit(x.old) + "'").length - 1, 0);
  if (count !== 1) { console.log('SALTATA ' + x.path + ': testo originale trovato ' + count + ' volte'); bad++; continue; }
  const f = hits[0];
  src[f] = src[f].replace("'" + lit(x.old) + "'", () => "'" + lit(x.new) + "'");
}
for (const f of FILES) fs.writeFileSync(path.join(DIR, f), src[f]);
const now = Object.fromEntries(JSON.parse(execFileSync('node', [path.join(__dirname, 'extract.js')], { maxBuffer: 1 << 26 })).map(t => [t.path, t.text]));
for (const x of fixes) if (now[x.path] !== x.new && now[x.path] !== undefined && now[x.path] !== x.old) { console.log('DIVERSO ' + x.path); bad++; }
const done = fixes.filter(x => now[x.path] === x.new).length;
console.log(done + '/' + fixes.length + ' correzioni applicate' + (bad ? ', ' + bad + ' problemi' : ''));
process.exit(fixes.length - done ? 1 : 0);

// Cerca codice morto in web/: funzioni e metodi mai richiamati, selettori CSS che non corrispondono
// a nulla, id/classi usati nel JS ma inesistenti. Euristico (analisi testuale): ogni segnalazione va verificata.
// Uso: node tools/deadcode.js   (esce con 1 se trova qualcosa)
const fs = require('fs'), path = require('path');
const WEB = path.join(__dirname, '..', 'web');
const jsFiles = fs.readdirSync(path.join(WEB, 'js')).filter(f => f.endsWith('.js')).map(f => path.join(WEB, 'js', f));
const read = f => fs.readFileSync(f, 'utf8');
const js = Object.fromEntries(jsFiles.map(f => [path.basename(f), read(f)]));
const html = read(path.join(WEB, 'index.html'));
const css = read(path.join(WEB, 'style.css'));
const allJs = Object.values(js).join('\n');
const everything = allJs + '\n' + html;
const count = (src, re) => (src.match(re) || []).length;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const findings = [];

// 1. Funzioni dichiarate (function x / metodi x(…) { / proprietà x: …=>) usate una sola volta (la definizione)
const ENTRY = new Set(['onAppPause', 'onAppResume', 'onBackButton', 'constructor']);
const decls = new Set();
for (const src of Object.values(js)) {
  for (const m of src.matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(/g)) decls.add(m[1]);
  for (const m of src.matchAll(/^\s{2,4}([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{/gm)) decls.add(m[1]);
  for (const m of src.matchAll(/^\s{2,4}([A-Za-z_$][\w$]*)\s*:\s*(?:function|\([^)]*\)\s*=>)/gm)) decls.add(m[1]);
}
const KEYWORDS = new Set(['if', 'for', 'while', 'switch', 'catch', 'function', 'return']);
for (const name of decls) {
  if (KEYWORDS.has(name) || ENTRY.has(name)) continue;
  const uses = count(everything, new RegExp('(?<![\\w$])' + esc(name) + '(?![\\w$])', 'g'));
  if (uses <= 1) findings.push('funzione/metodo mai usato: ' + name);
}

// 2. Selettori CSS: id e classi che non compaiono in HTML o JS
const cssNoComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
const selectors = cssNoComments.replace(/\{[^}]*\}/g, '\n').replace(/@keyframes[^\n]*/g, '');
const tokens = new Set();
for (const m of selectors.matchAll(/([#.])([A-Za-z_][\w-]*)/g)) tokens.add(m[1] + m[2]);
for (const t of tokens) {
  const name = t.slice(1);
  if (/^\d/.test(name)) continue;
  const used = new RegExp('(?<![\\w-])' + esc(name) + '(?![\\w-])').test(everything);
  // classi composte dinamicamente nel JS, es. 'ok' + r  ->  ok0, ok1, ok2
  const pre = name.match(/^(.*?)\d+$/);
  if (!used && pre && new RegExp("'" + esc(pre[1]) + "'\\s*\\+").test(allJs)) continue;
  if (!used) findings.push('selettore CSS senza riscontri: ' + t);
}

// 3. id cercati dal JS ($('x') o getElementById) che non esistono nell'HTML né vengono creati nel JS
for (const m of allJs.matchAll(/(?:\$\(|getElementById\()\s*'([\w-]+)'/g)) {
  const id = m[1];
  if (!new RegExp('id="' + esc(id) + '"').test(html) && !new RegExp('id="' + esc(id) + '"|id=\\\\"' + esc(id)).test(allJs)) findings.push('id usato nel JS ma inesistente: #' + id);
}

// 4. Chiavi di CFG mai lette
const game = js['game.js'] || '';
const cfg = game.match(/const CFG = \{([\s\S]*?)\n\};/);
if (cfg) for (const m of cfg[1].matchAll(/^\s+([A-Z_0-9]+):/gm)) if (count(everything, new RegExp('CFG\\.' + m[1] + '(?![\\w])', 'g')) === 0) findings.push('CFG.' + m[1] + ' mai letto');

const uniq = [...new Set(findings)];
console.log(uniq.length ? uniq.join('\n') : 'nessun codice morto trovato');
process.exit(uniq.length ? 1 : 0);

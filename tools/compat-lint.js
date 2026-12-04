// Vieta in web/ (e in webapp/src/) le funzioni CSS/JS che le WebView Android più vecchie (Chrome 69, Android 7 con minSdk 24) non supportano.
// Nasce da due bug reali: color-mix() (Chrome 111) e inset (Chrome 87) rendevano invisibili barra e finestre.
// Uso: node tools/compat-lint.js   (esce con 1 se trova qualcosa)
const fs = require('fs'), path = require('path');
const WEB = path.join(__dirname, '..', 'web');
const RULES = [
  // [file regex, pattern, motivo]
  [/\.css$|\.html$/, /(^|[;{\s])inset\s*:/m, 'inset (Chrome 87): usa top/right/bottom/left'],
  [/\.css$|\.html$|\.js$/, /color-mix\(/, 'color-mix() (Chrome 111): calcola il colore in JS'],
  [/\.css$|\.html$/, /:has\(/, ':has() (Chrome 105)'],
  [/\.css$|\.html$/, /aspect-ratio\s*:/, 'aspect-ratio (Chrome 88)'],
  [/\.css$|\.html$/, /(^|[;{\s"'])(row-|column-)?gap\s*:/m, 'gap (spaziatura flex: Chrome 84, le WebView più vecchie la ignorano): usa i margini'],
  [/\.css$|\.html$/, /^(?!.*\b\d+vh\b).*\b\d+(\.\d+)?(dvh|svh|lvh)\b/, 'dvh/svh/lvh senza fallback in vh nella stessa regola (Chrome 108)'],
  [/\.js$/, /\?\.|\?\?/, 'optional chaining / nullish (Chrome 80, rischioso su WebView vecchie)'],
  [/\.js$/, /\.replaceAll\(|\.at\(-?\d|structuredClone\(|Object\.hasOwn\(/, 'API JS recente (Chrome 85+)'],
];
const files = [];
function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : files.push(p); } }
walk(WEB);
// anche il codice che la web app aggiunge al gioco (gira negli stessi browser)
walk(path.join(__dirname, '..', 'webapp', 'src'));
const out = [];
for (const f of files) {
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  lines.forEach((line, i) => {
    // nel JS si ignorano i letterali stringa ('???' non è un operatore)
    const code = f.endsWith('.js') ? line.replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`/g, "''") : line;
    for (const [fre, re, why] of RULES) if (fre.test(f) && re.test(code)) out.push(path.relative(WEB, f) + ':' + (i + 1) + '  ' + why);
  });
}
console.log(out.length ? out.join('\n') : 'compatibilità WebView: ok');
process.exit(out.length ? 1 : 0);

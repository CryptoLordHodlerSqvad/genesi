'use strict';
// Costruisce la web app installabile (PWA) copiando il gioco da web/ senza modificarlo nel sorgente.
// Uso: node webapp/build.js [--src <cartella del gioco>] [--out <cartella di uscita>]
//   default: --src web  --out webapp/public
// Tutti gli indirizzi sono relativi: il risultato funziona alla radice di un dominio o in una sottocartella
// (es. https://utente.github.io/genesi/).
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { png } = require('./icon.js');

const ROOT = path.join(__dirname, '..');
const arg = (name, def) => { const i = process.argv.indexOf(name); return i > 0 ? path.resolve(process.argv[i + 1]) : def; };
const SRC = arg('--src', path.join(ROOT, 'web'));
const OUT = arg('--out', path.join(__dirname, 'public'));
const THEME = '#050f1a';

const ICONS = [['icons/apple-touch-icon.png', 180], ['icons/icon-192.png', 192], ['icons/icon-512.png', 512]];
const MANIFEST = {
  name: 'Genesi',
  short_name: 'Genesi',
  description: 'Dal brodo primordiale alle stelle: 4,4 miliardi di anni di evoluzione.',
  lang: 'it',
  id: './',
  start_url: './',
  scope: './',
  display: 'standalone',
  orientation: 'portrait',
  background_color: THEME,
  theme_color: THEME,
  icons: [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};
const HEAD = [
  '<link rel="manifest" href="manifest.webmanifest">',
  '<link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">',
  '<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-title" content="Genesi">',
  '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
  '<meta name="format-detection" content="telephone=no">',
];

// Inserisce testo dopo un punto d'appoggio che deve esistere una sola volta (se web/ cambia, la build lo dice)
function insertAfter(html, anchor, text) {
  if (html.split(anchor).length !== 2) throw new Error('index.html: punto d\'inserimento non trovato o ripetuto: ' + anchor);
  return html.replace(anchor, anchor + text);
}
function listFiles(dir, base) {
  return fs.readdirSync(dir).sort().flatMap(f => {
    const p = path.join(dir, f), rel = base ? base + '/' + f : f;
    return fs.statSync(p).isDirectory() ? listFiles(p, rel) : [rel];
  });
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(SRC, OUT, { recursive: true });
fs.mkdirSync(path.join(OUT, 'icons'));
for (const [file, size] of ICONS) fs.writeFileSync(path.join(OUT, file), png(size));
fs.writeFileSync(path.join(OUT, 'manifest.webmanifest'), JSON.stringify(MANIFEST, null, 2) + '\n');
fs.copyFileSync(path.join(__dirname, 'src', 'pwa.js'), path.join(OUT, 'pwa.js'));

let html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
const theme = '<meta name="theme-color" content="' + THEME + '">';
html = insertAfter(html, theme, '\n' + HEAD.join('\n'));
html = insertAfter(html, '<script src="js/ui.js"></script>', '\n<script src="pwa.js"></script>');
fs.writeFileSync(path.join(OUT, 'index.html'), html);
// Informativa sulla privacy: è l'indirizzo da dare a Google Play (docs/PLAYSTORE.md)
fs.copyFileSync(path.join(__dirname, '..', 'docs', 'privacy.html'), path.join(OUT, 'privacy.html'));

// Impronta della build: cambia se cambia anche un solo byte di un file del gioco
const files = listFiles(OUT);
const hash = crypto.createHash('sha256');
for (const f of files) hash.update(f + '\0').update(fs.readFileSync(path.join(OUT, f))).update('\0');
const build = hash.digest('hex').slice(0, 12);
const sw = fs.readFileSync(path.join(__dirname, 'src', 'sw.js'), 'utf8')
  .replace('__BUILD__', build)
  .replace('__FILES__', JSON.stringify(files));
fs.writeFileSync(path.join(OUT, 'sw.js'), sw);
// GitHub Pages: niente elaborazione Jekyll, i file si pubblicano così come sono
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
console.log('web app pronta in ' + path.relative(process.cwd(), OUT) + ' · build ' + build + ' · ' + files.length + ' file in cache');

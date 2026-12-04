'use strict';
// Service worker di Genesi, generato da webapp/build.js: tutto il gioco in cache, così si gioca offline.
// Il nome della cache contiene l'impronta della build: un nuovo deploy installa una cache nuova e cancella la vecchia.
// Gli indirizzi sono relativi al service worker, quindi il gioco funziona anche in una sottocartella (GitHub Pages).
const PREFIX = 'genesi@' + self.registration.scope + '@';
const CACHE = PREFIX + '__BUILD__';
const FILES = __FILES__;

self.addEventListener('install', e => {
  // cache: 'reload' scavalca la cache HTTP (GitHub Pages tiene i file 10 minuti): la nuova cache non mescola versioni
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.indexOf(PREFIX) === 0 && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Prima la cache; le pagine non in elenco (es. "./" aperto dalla schermata Home) ricevono index.html
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(CACHE)
    .then(c => c.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === 'navigate' ? c.match('index.html') : undefined)))
    .then(hit => !hit ? fetch(req) : req.headers.has('range') ? partial(hit, req.headers.get('range')) : hit));
});

// Safari chiede i video a pezzi (Range) e rifiuta una risposta intera: dalla cache si restituisce il pezzo con 206
function partial(res, range) {
  return res.arrayBuffer().then(buf => {
    const m = /bytes=(\d*)-(\d*)/.exec(range) || [], n = buf.byteLength;
    let a = m[1] ? +m[1] : n - +m[2], b = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1;
    if (!m[1] && !m[2]) { a = 0; b = n - 1; }
    if (!(a >= 0 && a <= b)) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + n } });
    return new Response(buf.slice(a, b + 1), { status: 206, headers: {
      'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Range': 'bytes ' + a + '-' + b + '/' + n, 'Content-Length': String(b - a + 1), 'Accept-Ranges': 'bytes' } });
  });
}

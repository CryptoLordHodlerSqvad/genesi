// Scarica da Wikimedia Commons le immagini delle scoperte e delle ere, solo con licenze libere, e scrive
// web/js/images.js con autore, licenza e pagina di origine di ognuna (i crediti si vedono sotto l'immagine).
// Le scelte stanno in tools/images/sources/*.json: { "<chiave>": "File:<titolo su Commons>" }, chiavi come
// "brodo-0" (era brodo, generatore 0) o "era-brodo".
// Uso: node tools/images/fetch.js                       scarica tutto in web/img e riscrive web/js/images.js
//      node tools/images/fetch.js --preview <dir> [chiavi]   solo anteprime in <dir>, senza toccare il gioco
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const args = process.argv.slice(2), pi = args.indexOf('--preview');
const PREVIEW = pi >= 0 ? args.splice(pi, 2)[1] : null;
const ONLY = new Set(args);
const WIDTH = 480;
const UA = 'GenesiOfflineGame/1.0 (educational offline game; image credits shipped in app)';
const FREE = /^(public domain|pd\b|cc0|cc by(-sa)? \d(\.\d)?( [a-z-]+)?$|cc by(-sa)?$)/i;

const SRC = {};
for (const f of fs.readdirSync(path.join(__dirname, 'sources')).filter(f => f.endsWith('.json')).sort()) Object.assign(SRC, JSON.parse(fs.readFileSync(path.join(__dirname, 'sources', f), 'utf8')));
const strip = h => String(h || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
// Autore leggibile: senza i rimandi di Wikipedia ("talk · contribs"), indirizzi web e punteggiatura rimasta appesa
const artist = h => strip(h).replace(/(Unknown author)+/gi, 'autore sconosciuto').replace(/\bUser:/g, '')
  .replace(/https?:\/\/[^\s)]+/g, '').replace(/\((talk|discussione)[^)]*\)/gi, '').replace(/\(\s*\)?|\[\s*\]?|\]/g, '')
  .replace(/[\s,;·-]+$/, '').replace(/\s+,/g, ',').replace(/\s+/g, ' ').replace(/^([^(]*)\)/, '$1').trim().slice(0, 80);
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function info(title) {
  const u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata|mime&iiurlwidth=' + WIDTH + '&titles=' + encodeURIComponent(title);
  let j;
  for (let t = 0; ; t++) { // Commons limita le richieste ravvicinate: riprova con pause crescenti
    const r = await fetch(u, { headers: { 'User-Agent': UA } });
    if (r.ok && (j = await r.json()).query) break;
    if (t === 5) throw new Error('API di Commons: ' + r.status);
    await sleep(3000 * (t + 1));
  }
  const p = Object.values(j.query.pages)[0];
  if (!p.imageinfo) throw new Error('file inesistente su Commons');
  const ii = p.imageinfo[0], m = ii.extmetadata || {};
  const lic = strip(m.LicenseShortName && m.LicenseShortName.value);
  if (!FREE.test(lic)) throw new Error('licenza non libera: ' + lic);
  return { url: ii.thumburl || ii.url, by: artist(m.Artist && m.Artist.value) || 'Wikimedia Commons', lic, src: ii.descriptionurl };
}

// I PNG (modelli 3D, disegni) pesano 3-5 volte un JPEG: ffmpeg li converte, con lo sfondo scuro delle schede
// al posto della trasparenza
function toJpeg(file) {
  const tmp = file + '.png';
  fs.renameSync(file, tmp);
  require('child_process').execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-filter_complex', '[0]split[a][b];[a]drawbox=c=0x15131d:t=fill[bg];[bg][b]overlay,format=yuvj420p', '-q:v', '4', '-f', 'mjpeg', file]);
  fs.unlinkSync(tmp);
}

(async () => {
  const out = PREVIEW || path.join(ROOT, 'web', 'img');
  fs.mkdirSync(out, { recursive: true });
  const meta = {}, errs = [];
  for (const [key, title] of Object.entries(SRC)) {
    if (ONLY.size && !ONLY.has(key)) continue;
    try {
      const i = await info(title);
      let res;
      for (let t = 0; t < 4; t++) { res = await fetch(i.url, { headers: { 'User-Agent': UA } }); if (res.status !== 429) break; await sleep(3000 * (t + 1)); }
      if (!res.ok) throw new Error('download ' + res.status);
      const file = path.join(out, key + '.jpg');
      fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
      if (fs.readFileSync(file).readUInt32BE(0) === 0x89504e47) toJpeg(file);
      const buf = fs.readFileSync(file);
      meta[key] = { f: 'img/' + key + '.jpg', by: i.by, lic: i.lic, src: i.src };
      console.log('ok   ' + key.padEnd(18) + (buf.length / 1024).toFixed(0).padStart(4) + ' KB  ' + i.lic.padEnd(14) + title);
    } catch (e) { errs.push(key); console.log('FAIL ' + key.padEnd(18) + e.message + '  (' + title + ')'); }
    await sleep(300);
  }
  if (!PREVIEW && !ONLY.size) {
    const keys = Object.keys(meta).sort();
    fs.writeFileSync(path.join(ROOT, 'web', 'js', 'images.js'), "'use strict';\n// Generato da tools/images/fetch.js: immagini da Wikimedia Commons con autore, licenza e pagina di origine\nconst IMAGES = {\n" +
      keys.map(k => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(meta[k]) + ',').join('\n') + '\n};\n');
  }
  console.log(errs.length ? errs.length + ' immagini non scaricate: ' + errs.join(', ') : 'immagini: tutte scaricate');
  process.exit(errs.length ? 1 : 0);
})();

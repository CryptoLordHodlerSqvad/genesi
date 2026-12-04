// Costruisce la musica del gioco dai brani scelti in tracks.json: un loop per era in web/music/eraNN.m4a
// e il loro elenco in web/js/music.js (file, punti di loop, crediti), caricato come gli altri script.
// Campi di un brano: tratto usato (start, dur in s o intervallo min-max, xf = dissolvenza della giuntura),
// lufs facoltativo (-20 se manca; più basso se il true peak supera -1 dBFS).
// Uso: node tools/music/build.js <cartella dei sorgenti scaricati> <cartella di lavoro>
// I sorgenti si scaricano a mano dalla pagina di ogni brano (campo "download"); nella cartella di lavoro
// restano i file con il .json dei punti di loop, da passare a metrics.js e decode-check.js.
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const [srcDir, work] = process.argv.slice(2);
const ROOT = path.join(__dirname, '..', '..'), OUT = path.join(ROOT, 'web', 'music');
const tracks = JSON.parse(fs.readFileSync(path.join(__dirname, 'tracks.json'), 'utf8'));
fs.mkdirSync(work, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
const list = [];
for (const t of tracks) {
  const name = 'era' + String(t.era).padStart(2, '0') + '.m4a', dst = path.join(work, name);
  // Un'era che riusa il brano di un'altra (stesso file sorgente e stessi tempi) riusa il file: niente doppioni nell'APK
  const same = list.find(x => x.t.source === t.source && x.t.start === t.start && String(x.t.dur) === String(t.dur));
  if (!same) {
    console.log(execFileSync('node', [path.join(__dirname, 'loop.js'), path.join(srcDir, t.source), dst, String(t.start), String(t.dur), String(t.xf), String(t.lufs || -20)]).toString().trim());
    fs.copyFileSync(dst, path.join(OUT, name));
  }
  const file = same ? same.file : name, lp = JSON.parse(fs.readFileSync(path.join(work, file) + '.json', 'utf8'));
  list.push({ t, file, lp });
}
const keep = new Set(list.map(x => x.file));
for (const f of fs.readdirSync(OUT)) if (!keep.has(f)) fs.unlinkSync(path.join(OUT, f));
const rows = list.map(({ t, file, lp }) => '  ' + JSON.stringify({ file: 'music/' + file, rate: lp.sampleRate, loopStart: lp.loopStart, loopEnd: lp.loopEnd, title: t.title, author: t.author, page: t.page }));
fs.writeFileSync(path.join(ROOT, 'web', 'js', 'music.js'), "'use strict';\n" +
  '// Generato da tools/music/build.js: musica di sottofondo di ogni era (indice = era), tutta CC0.\n' +
  '// loopStart/loopEnd sono campioni a rate Hz: il gioco ripete solo l\'interno, senza il padding dell\'encoder.\n' +
  'const MUSIC = [\n' + rows.join(',\n') + ',\n];\n');
console.log('web/music: ' + keep.size + ' file, ' + Math.round([...keep].reduce((s, f) => s + fs.statSync(path.join(OUT, f)).size, 0) / 1024) + ' KB');

// Genera il video introduttivo (web/intro.mp4): un unico montaggio procedurale disegnato da film.js.
// Ogni fotogramma è una funzione pura del tempo, quindi il video è identico a ogni esecuzione e non dipende dalla velocità della macchina.
// Il video ha la colonna sonora di soundtrack.js, montata dai brani CC0 delle ere sui tempi delle didascalie.
// Uso: node tools/intro/make-intro.js [uscita.mp4] [crf]            video completo con l'audio (serve ffmpeg)
//      node tools/intro/make-intro.js --audio [video.mp4]           rifà solo l'audio: il video è copiato identico
//      node tools/intro/make-intro.js --stills 1.5,7,20 [cartella]  solo alcuni fotogrammi in PNG, per controllare
const { chromium } = require('../pw/node_modules/playwright');
const fs = require('fs'), path = require('path'), { spawn, execFileSync } = require('child_process');
const { soundtrack } = require('./soundtrack.js');
const FPS = 30;

async function openStage() {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, 'stage.html'));
  await p.evaluate(() => window.FILM.ready);
  if (errs.length) throw new Error(errs.join('\n'));
  return { b, p, errs };
}
const shot = (p, t, type) => p.evaluate(([t, type]) => { window.FILM.render(t); return document.getElementById('cv').toDataURL(type, 0.95); }, [t, type]);
const bytes = url => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');

async function stills(times, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const { b, p, errs } = await openStage();
  for (const t of times) fs.writeFileSync(path.join(dir, 't' + t.toFixed(2).padStart(6, '0') + '.png'), bytes(await shot(p, t, 'image/png')));
  await b.close();
  if (errs.length) { console.log('ERRORI JS:', errs.join('\n')); process.exit(1); }
  console.log(times.length, 'fotogrammi in', dir);
}

// Monta la colonna sonora nel file: il flusso video è copiato così com'è (-c:v copy), un audio precedente è sostituito
async function addSound(p, out) {
  const [captions, dur] = await p.evaluate(() => [window.FILM.captions, window.FILM.duration]);
  const m4a = out + '.audio.m4a', tmp = out + '.tmp.mp4';
  const info = soundtrack(captions, dur, m4a);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', out, '-i', m4a, '-map', '0:v:0', '-map', '1:a:0', '-c', 'copy', '-movflags', '+faststart', tmp]);
  fs.renameSync(tmp, out); fs.unlinkSync(m4a);
  console.log(JSON.stringify(info, null, 1));
}

async function video(out, crf) {
  const { b, p, errs } = await openStage();
  const n = Math.round(await p.evaluate(() => window.FILM.duration) * FPS);
  // H.264 main, yuv420p, moov in testa: si avvia subito su WebView Android e Safari
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-profile:v', 'main', '-level', '3.1', '-pix_fmt', 'yuv420p', '-crf', String(crf), '-preset', 'slow', '-tune', 'animation',
    '-g', '120', '-movflags', '+faststart', '-an', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, ko) => ff.on('close', c => c ? ko(new Error('ffmpeg ' + c)) : ok()));
  for (let f = 0; f < n; f++) {
    const buf = bytes(await shot(p, f / FPS, 'image/jpeg'));
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (f % 150 === 0) console.log('fotogramma', f, '/', n);
  }
  ff.stdin.end();
  await done;
  await addSound(p, out);
  await b.close();
  if (errs.length) { console.log('ERRORI JS:', errs.join('\n')); process.exit(1); }
  console.log('video:', out, (fs.statSync(out).size / 1e6).toFixed(2), 'MB,', (n / FPS).toFixed(1), 's');
}

async function audioOnly(out) {
  const { b, p } = await openStage();
  await addSound(p, out);
  await b.close();
  console.log('audio:', out, (fs.statSync(out).size / 1e6).toFixed(2), 'MB');
}

const a = process.argv.slice(2), INTRO = path.join(__dirname, '..', '..', 'web', 'intro.mp4');
if (a[0] === '--audio') audioOnly(path.resolve(a[1] || INTRO));
else if (a[0] === '--stills') stills(a[1].split(',').map(Number), path.resolve(a[2] || 'intro-stills'));
else video(path.resolve(a[0] || INTRO), a[1] || 30);

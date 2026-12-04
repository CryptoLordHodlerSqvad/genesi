// Verifica che i motori dei browser decodifichino i file come ffmpeg: stessa lunghezza, stesso allineamento
// (quindi loopStart/loopEnd validi) e giuntura continua dopo fixSeam. Uso: node decode-check.js <file.m4a...>
const pw = require('../pw/node_modules/playwright');
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const files = process.argv.slice(2);
(async () => {
  for (const name of ['chromium', 'webkit']) {
    const b = await pw[name].launch(), p = await b.newPage();
    await p.route('http://music.test/**', r => {
      const f = decodeURIComponent(new URL(r.request().url()).pathname.slice(1));
      if (!f) return r.fulfill({ contentType: 'text/html', body: '<!doctype html>' });
      r.fulfill({ contentType: 'audio/mp4', body: fs.readFileSync(files.find(x => path.basename(x) === f)) });
    });
    await p.goto('http://music.test/');
    await p.addScriptTag({ content: fs.readFileSync(path.join(__dirname, '..', '..', 'web', 'js', 'audio.js'), 'utf8') });
    for (const f of files) {
      const lp = JSON.parse(fs.readFileSync(f + '.json', 'utf8'));
      const ref = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', '44100', '-'], { maxBuffer: 1 << 30 });
      const refHead = Array.from(new Float32Array(ref.buffer, ref.byteOffset + 20000 * 4, 4096));
      const r = await p.evaluate(async ({ url, lp, refHead }) => {
        try {
          const ac = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 44100 });
          const buf = await new Promise((ok, ko) => fetch(url).then(x => x.arrayBuffer()).then(a => ac.decodeAudioData(a, ok, ko)).catch(ko));
          const ch = [buf.getChannelData(0), buf.getChannelData(Math.min(1, buf.numberOfChannels - 1))];
          const mono = i => (ch[0][i] + ch[1][i]) / 2;
          let best = [1e9, 0]; // spostamento rispetto a ffmpeg cercato in ±4096 campioni
          for (let lag = -4096; lag <= 4096; lag += 1) { let s = 0; for (let i = 0; i < 4096; i += 4) s += (mono(20000 + i + lag) - refHead[i]) ** 2; if (s < best[0]) best = [s, lag]; }
          const steps = []; for (let i = lp.loopStart + 1; i < lp.loopEnd; i += 7) steps.push(Math.abs(ch[0][i] - ch[0][i - 1]));
          steps.sort((a, b) => a - b); const p999 = steps[Math.floor(steps.length * 0.999)];
          const raw = Math.abs(ch[0][lp.loopEnd - 1] - ch[0][lp.loopStart]);
          fixSeam(ch, lp.loopStart, lp.loopEnd);
          const fixed = Math.abs(ch[0][lp.loopEnd - 1] - ch[0][lp.loopStart]);
          return { length: buf.length, channels: buf.numberOfChannels, lagVsFfmpeg: best[1], seamRatioRaw: +(raw / p999).toFixed(2), seamRatioFixed: +(fixed / p999).toFixed(2) };
        } catch (e) { return { error: String(e && e.message || e) }; }
      }, { url: 'http://music.test/' + encodeURIComponent(path.basename(f)), lp, refHead });
      console.log(JSON.stringify({ engine: name, file: path.basename(f), ffmpegLength: ref.length / 4, ...r }));
    }
    await b.close();
  }
})();

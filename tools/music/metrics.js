// Controlli oggettivi su brani di musica di sottofondo. Uso: node metrics.js <cartella spettrogrammi> <file...>
// Per ogni file: durata, loudness integrata (EBU R128), true peak, picco campione, clipping, offset DC,
// salto alla giuntura del loop, quota di energia sopra 4 kHz, picco spettrale sopra 4 kHz rispetto al picco
// globale, quota sotto 150 Hz (che un altoparlante di telefono non riproduce), kbps e dimensione. Scrive uno spettrogramma PNG per file e stampa una tabella markdown e il JSON.
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs'), path = require('path'), { fixSeam } = require('../../web/js/audio.js'), { fft } = require('./dsp.js');
const [pngDir, ...files] = process.argv.slice(2);
const SR = 44100, N = 4096;
const LIMITS = { lufs: [-21.5, -18.5], truePeak: -1, dc: 1e-3, seamRatio: 1.5, hfShareDb: -15, hfPeakDb: -12 };

function analyse(f) {
  const b = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 30 });
  // Il loop in gioco usa loopEnd = durata del contenitore: si scarta il padding finale dell'encoder
  const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,bit_rate:stream=codec_name,channels,duration_ts,sample_rate', '-of', 'json', f]));
  const st = probe.streams[0], decoded = b.length / 8, want = st.duration_ts && st.sample_rate == SR ? Math.min(decoded, +st.duration_ts) : decoded;
  // Con il file .json di loop.js si analizza solo l'interno [loopStart, loopEnd), cioè ciò che il gioco ripete
  const lp = fs.existsSync(f + '.json') ? JSON.parse(fs.readFileSync(f + '.json', 'utf8')) : { loopStart: 0, loopEnd: want };
  const all = new Float32Array(b.buffer, b.byteOffset, decoded * 2);
  if (lp.loopStart) { // stessa correzione che fa il gioco dopo la decodifica (fixSeam in web/js/audio.js)
    const ch = [0, 1].map(c => Float32Array.from({ length: decoded }, (_, i) => all[2 * i + c]));
    fixSeam(ch, lp.loopStart, lp.loopEnd); for (let i = 0; i < decoded; i++) { all[2 * i] = ch[0][i]; all[2 * i + 1] = ch[1][i]; }
  }
  const x = all.subarray(lp.loopStart * 2, lp.loopEnd * 2), n = lp.loopEnd - lp.loopStart;
  let peak = 0, clip = 0; const dc = [0, 0];
  for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > peak) peak = a; if (a >= 0.999) clip++; dc[i & 1] += x[i] / n; }
  // Giuntura: salto tra ultimo e primo campione rispetto al 99,9° percentile dei salti tra campioni adiacenti
  const steps = new Float32Array(n - 1); for (let i = 1; i < n; i++) steps[i - 1] = Math.max(Math.abs(x[2 * i] - x[2 * i - 2]), Math.abs(x[2 * i + 1] - x[2 * i - 1]));
  const p999 = Float32Array.from(steps).sort()[Math.floor(steps.length * 0.999)];
  const seam = Math.max(Math.abs(x[0] - x[2 * n - 2]), Math.abs(x[1] - x[2 * n - 1]));
  // Livello RMS degli ultimi e primi 200 ms (un buco o un gradino di volume alla giuntura si vede qui)
  const rms = (a, z) => { let s = 0; for (let i = a; i < z; i++) s += x[2 * i] ** 2 + x[2 * i + 1] ** 2; return 10 * Math.log10(s / (2 * (z - a)) + 1e-20); };
  const w = Math.round(0.2 * SR), edgeDb = rms(n - w, n) - rms(0, w);
  // Spettro medio (Welch, Hann, 4096 punti) su 300 finestre distribuite su tutto il brano
  const pow = new Float64Array(N / 2), re = new Float64Array(N), im = new Float64Array(N), frames = 300;
  for (let k = 0; k < frames; k++) {
    const o = Math.floor((n - N) * k / (frames - 1));
    for (let i = 0; i < N; i++) { re[i] = (x[2 * (o + i)] + x[2 * (o + i) + 1]) * 0.5 * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); im[i] = 0; }
    fft(re, im); for (let i = 0; i < N / 2; i++) pow[i] += re[i] ** 2 + im[i] ** 2;
  }
  const bin = SR / N, k4 = Math.ceil(4000 / bin), k150 = Math.floor(150 / bin); let tot = 0, hf = 0, lf = 0, maxAll = 0, maxHf = 0, cen = 0;
  for (let i = 1; i < N / 2; i++) { tot += pow[i]; cen += pow[i] * i * bin; if (pow[i] > maxAll) maxAll = pow[i]; if (i <= k150) lf += pow[i]; if (i >= k4) { hf += pow[i]; if (pow[i] > maxHf) maxHf = pow[i]; } }
  const r128 = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr.toString();
  const sum = r128.slice(r128.lastIndexOf('Summary:'));
  const num = re => +sum.match(re)[1];
  const base = path.basename(f).replace(/\.[^.]+$/, '');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', f, '-lavfi', 'showspectrumpic=s=1200x480:mode=combined:legend=1:fscale=log:color=intensity', path.join(pngDir, base + '-spectrogram.png')]);
  return {
    file: path.basename(f), codec: st.codec_name, ch: st.channels, tailPad: decoded - lp.loopEnd,
    durS: +(+probe.format.duration).toFixed(2), samples: n, kbps: Math.round(probe.format.bit_rate / 1000), sizeKB: Math.round(fs.statSync(f).size / 1024),
    lufs: num(/I:\s+(-?[\d.]+) LUFS/), lra: num(/LRA:\s+([\d.]+) LU/), truePeak: num(/Peak:\s+(-?[\d.inf]+) dBFS/),
    samplePeakDb: +(20 * Math.log10(peak)).toFixed(2), clipped: clip, dc: dc.map(v => +v.toExponential(1)),
    seamJump: +seam.toFixed(5), seamP999: +p999.toFixed(5), seamRatio: +(seam / p999).toFixed(2), seamEdgeDb: +edgeDb.toFixed(2),
    hfShareDb: +(10 * Math.log10(hf / tot)).toFixed(1), hfPeakDb: +(10 * Math.log10(maxHf / maxAll)).toFixed(1), below150HzPct: Math.round(100 * lf / tot), centroidHz: Math.round(cen / tot),
  };
}
const rows = files.map(analyse);
const ok = r => [
  r.lufs >= LIMITS.lufs[0] && r.lufs <= LIMITS.lufs[1] ? '' : 'lufs', r.truePeak < LIMITS.truePeak ? '' : 'tp', r.clipped ? 'clip' : '',
  r.dc.every(v => Math.abs(v) < LIMITS.dc) ? '' : 'dc', r.seamRatio <= LIMITS.seamRatio && Math.abs(r.seamEdgeDb) < 3 ? '' : 'seam',
  r.hfShareDb < LIMITS.hfShareDb && r.hfPeakDb < LIMITS.hfPeakDb ? '' : 'harsh'].filter(Boolean).join(',') || 'PASS';
const cols = ['file', 'durS', 'lufs', 'lra', 'truePeak', 'samplePeakDb', 'clipped', 'dc', 'seamRatio', 'seamEdgeDb', 'hfShareDb', 'hfPeakDb', 'below150HzPct', 'centroidHz', 'tailPad', 'kbps', 'sizeKB'];
console.log('| ' + cols.join(' | ') + ' | verdict |\n|' + cols.map(() => '---').join('|') + '|---|');
for (const r of rows) console.log('| ' + cols.map(c => Array.isArray(r[c]) ? r[c].join(' ') : r[c]).join(' | ') + ' | ' + ok(r) + ' |');
console.log('\nlimits ' + JSON.stringify(LIMITS) + '\n\n' + JSON.stringify(rows, null, 1));

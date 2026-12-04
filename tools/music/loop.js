// Ritaglia un loop senza giunture, normalizza la loudness e codifica in AAC.
// Uso: node loop.js <ingresso> <uscita.m4a|.wav> <inizio s> <durata s | min-max> [dissolvenza s=5] [LUFS=-20] [kbps=64]
// Con min-max cerca nell'intervallo la durata il cui spettro alla fine somiglia di più a quello dell'inizio
// (stesso accordo e stessa densità ai due lati della dissolvenza).
// Il loop prende [inizio, inizio+durata) e dissolve i primi X secondi con i X secondi successivi alla fine
// (potenza costante), quindi l'ultimo campione prosegue naturalmente nel primo.
// L'AAC sbaglia i bordi del flusso (click di circa -26 dBFS misurato): si codificano PAD campioni di coda
// prima e di testa dopo, e il gioco suona solo l'interno con loopStart/loopEnd scritti in <uscita>.json.
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs'), path = require('path'), { fft } = require('./dsp.js');
const [inp, outp, start, dur, xf = 5, lufs = -20, kbps = 64] = process.argv.slice(2);
const SR = 44100, PAD = 4096;
const decode = f => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 30 }); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
// Durata e PAD multipli del frame AAC (1024): i due lati della giuntura cadono nella stessa fase di frame
const x = decode(inp), S = Math.round(start * SR), X = Math.round(xf * SR);
function bands(at) { // energia log in 32 bande logaritmiche 60 Hz-8 kHz, media di 8 finestre da 4096 su ~0,75 s
  const N = 4096, re = new Float64Array(N), im = new Float64Array(N), e = new Float64Array(32);
  for (let w = 0; w < 8; w++) {
    for (let i = 0; i < N; i++) { const j = at + w * 4096 + i; re[i] = (x[2 * j] + x[2 * j + 1]) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); im[i] = 0; }
    fft(re, im);
    for (let k = 1; k < N / 2; k++) { const fz = k * SR / N; if (fz < 60 || fz >= 8000) continue; e[Math.floor(32 * Math.log(fz / 60) / Math.log(8000 / 60))] += re[k] ** 2 + im[k] ** 2; }
  }
  return e.map(v => Math.log10(v + 1e-12));
}
let L, match = null;
if (String(dur).includes('-')) {
  const [lo, hi] = String(dur).split('-').map(Number), ref = bands(S); let best = Infinity;
  for (let d = lo; d <= hi; d += 0.25) {
    const c = bands(S + Math.round(d * SR)); if (S + Math.round(d * SR) + X > x.length / 2) break;
    const dist = c.reduce((s, v, i) => s + Math.abs(v - ref[i]), 0) / 32;
    if (dist < best) { best = dist; L = Math.ceil(d * SR / 1024) * 1024; }
  }
  match = +best.toFixed(3);
} else L = Math.ceil(dur * SR / 1024) * 1024;
if ((S + L + X) * 2 > x.length) throw new Error(`ingresso troppo corto: servono ${(S + L + X) / SR} s, ci sono ${x.length / 2 / SR} s`);
const y = new Float32Array(L * 2);
for (let i = 0; i < L; i++) for (let c = 0; c < 2; c++) {
  let v = x[(S + i) * 2 + c];
  if (i < X) { const a = (i + 0.5) / X; v = v * Math.sin(a * Math.PI / 2) + x[(S + L + i) * 2 + c] * Math.cos(a * Math.PI / 2); }
  y[i * 2 + c] = v;
}
let dc = [0, 0]; for (let i = 0; i < L; i++) for (let c = 0; c < 2; c++) dc[c] += y[i * 2 + c] / L;
for (let i = 0; i < L; i++) for (let c = 0; c < 2; c++) y[i * 2 + c] -= dc[c];
const z = new Float32Array((L + 2 * PAD) * 2);
z.set(y.subarray((L - PAD) * 2), 0); z.set(y, PAD * 2); z.set(y.subarray(0, PAD * 2), (PAD + L) * 2);
const tmp = path.join(path.dirname(outp), `.loop-${process.pid}.f32`); fs.writeFileSync(tmp, Buffer.from(z.buffer));
const raw = ['-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', tmp];
const meas = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...raw, '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr.toString();
const I = +meas.match(/I:\s+(-?[\d.]+) LUFS/g).pop().match(/-?[\d.]+/)[0];
const gain = lufs - I;
execFileSync('ffmpeg', ['-v', 'error', '-y', ...raw, '-af', `volume=${gain.toFixed(3)}dB`, ...(outp.endsWith('.wav') ? ['-c:a', 'pcm_f32le'] : ['-c:a', 'aac', '-b:a', `${kbps}k`, '-movflags', '+faststart']), outp]);
fs.unlinkSync(tmp);
fs.writeFileSync(outp + '.json', JSON.stringify({ sampleRate: SR, loopStart: PAD, loopEnd: PAD + L }));
console.log(JSON.stringify({ out: outp, spectralMatch: match, inputLufs: I, gainDb: +gain.toFixed(2), loopS: L / SR, crossfadeS: X / SR, dcRemoved: dc.map(v => +v.toExponential(2)) }));

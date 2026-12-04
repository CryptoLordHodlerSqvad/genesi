// Colonna sonora del video introduttivo: un montaggio dei brani CC0 delle ere (web/music/), niente di nuovo.
// I tagli seguono le didascalie di film.js: ogni voce di CUES entra con la prima didascalia che racconta quell'era
// (o una successiva) e finisce la dissolvenza incrociata (XF s, potenza costante) proprio quando la didascalia compare.
// Di ogni brano si sceglie il punto di partenza dentro il suo loop: durante la dissolvenza deve avere gli stessi
// accordi del brano che esce (somiglianza del cromagramma) e nel tratto suonato il volume non deve fare buchi o salti.
// Ogni tratto è portato alla stessa loudness, poi una curva di livello parte piano, sale verso il titolo finale e
// sfuma a zero esattamente alla fine; il tutto a TARGET LUFS integrati, true peak sotto -1 dBFS (verificato), AAC stereo.
// Uso: require('./soundtrack.js').soundtrack(captions, durata, uscita.m4a), con captions = window.FILM.captions
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const { fft } = require('../music/dsp.js'), { fixSeam } = require('../../web/js/audio.js');
const MUSIC = new Function(fs.readFileSync(path.join(__dirname, '..', '..', 'web', 'js', 'music.js'), 'utf8') + '; return MUSIC;')();

// [era della didascalia da cui parte, era del brano]. Sei capitoli di 8-13 s invece di 15 tagli da 3 s.
// Dove il brano dell'era stessa stona con quello che esce si usa il vicino con gli accordi più simili (confronto di
// novembre 2026, somiglianza alla dissolvenza): il mitocondrio con i procarioti (era 3: 0,93 invece di 0,57), da Homo
// a oggi la civiltà (era 12: 0,86 invece di 0,67, e senza i colpi di pianoforte di Tribute che superavano -1 dBTP),
// il futuro (segnale, rete di stelle, titolo) con "Lights at Night" (era 13: 0,86 invece di 0,69 di era 14).
const CUES = [[0, 0], [4, 3], [6, 6], [9, 9], [11, 12], [13, 13]];
const SR = 44100, HOP = SR / 4, WIN = 8192, XF = 2.5, FADE_IN = 3, TARGET = -19, KBPS = 80;

const decode = f => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 30 }); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
const lufs = x => { // loudness integrata EBU R128 e true peak di un tratto stereo interleaved
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', 'pipe:0', '-af', 'ebur128=peak=true', '-f', 'null', '-'], { input: Buffer.from(x.buffer, x.byteOffset, x.byteLength), maxBuffer: 1 << 26 }).stderr.toString();
  const s = r.slice(r.lastIndexOf('Summary:'));
  return { I: +s.match(/I:\s+(-?[\d.]+) LUFS/)[1], LRA: +s.match(/LRA:\s+([\d.]+) LU/)[1], TP: +s.match(/Peak:\s+(-?[\d.]+) dBFS/)[1] };
};

// Il loop di un brano come lo suona il gioco (giuntura corretta), letto in cerchio: sample(i, c)
function track(era) {
  const m = MUSIC[era], all = decode(path.join(__dirname, '..', '..', 'web', m.file)), n = all.length / 2;
  const ch = [0, 1].map(c => Float32Array.from({ length: n }, (_, i) => all[2 * i + c]));
  fixSeam(ch, m.loopStart, m.loopEnd);
  const L = m.loopEnd - m.loopStart, at = i => m.loopStart + ((i % L) + L) % L;
  const t = { era, title: m.title, L, sample: (i, c) => ch[c][at(i)], frames: Math.floor(L / HOP), chroma: [], db: [] };
  const re = new Float64Array(WIN), im = new Float64Array(WIN);
  for (let k = 0; k < t.frames; k++) { // un fotogramma ogni HOP: cromagramma (12 classi di altezza, 55 Hz-4 kHz) e livello RMS
    let e = 0;
    for (let i = 0; i < WIN; i++) { const v = (t.sample(k * HOP + i, 0) + t.sample(k * HOP + i, 1)) / 2; e += v * v; re[i] = v * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / WIN)); im[i] = 0; }
    fft(re, im);
    const c = new Float64Array(12);
    for (let b = 1; b < WIN / 2; b++) { const f = b * SR / WIN; if (f < 55 || f > 4000) continue; c[((Math.round(12 * Math.log2(f / 440)) % 12) + 12) % 12] += Math.hypot(re[b], im[b]); }
    t.chroma.push(c); t.db.push(10 * Math.log10(e / WIN + 1e-12));
  }
  return t;
}
const frameAt = (t, k) => ((k % t.frames) + t.frames) % t.frames;
function chromaOf(t, k0, n) { const c = new Float64Array(12); for (let k = 0; k < n; k++) t.chroma[frameAt(t, k0 + k)].forEach((v, i) => c[i] += v); return c; }
const cos = (a, b) => { let d = 0, na = 0, nb = 0; for (let i = 0; i < 12; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; } return d / Math.sqrt(na * nb + 1e-30); };
function spread(t, k0, n) { // escursione del livello (media mobile su 2 s) nel tratto: 90° - 10° percentile in dB
  const v = []; for (let k = 0; k < n; k++) { let s = 0; for (let j = 0; j < 8; j++) s += t.db[frameAt(t, k0 + k + j)]; v.push(s / 8); }
  v.sort((a, b) => a - b); return v[Math.floor(n * 0.9)] - v[Math.floor(n * 0.1)];
}

function soundtrack(captions, dur, out) {
  // tagli: ogni voce entra con la prima didascalia della sua era; la prima parte da 0
  const cues = CUES.map(([from, era], i) => {
    const cap = captions.find(c => c.era >= from);
    if (!cap) throw new Error('nessuna didascalia per l\'era ' + from);
    return { era, at: i ? cap.t0 : 0, caption: i ? cap.text : '(inizio)' };
  });
  cues.forEach((c, i) => { c.end = i + 1 < cues.length ? cues[i + 1].at : dur; c.from = Math.max(0, c.at - XF); });
  const last = captions[captions.length - 1];
  // curva di livello in dB (interpolata) e sfumature; il finale sale fino all'ultima didascalia e sfuma da quando si spegne
  const levels = [[0, -3], [cues[2].at, -1.5], [cues[3].at, 0], [cues[cues.length - 1].at, 0.5], [last.t0, 3]];
  const level = t => { let i = 0; while (i < levels.length - 1 && t > levels[i + 1][0]) i++; const [a, va] = levels[i], [b, vb] = levels[Math.min(i + 1, levels.length - 1)]; return b > a ? va + (vb - va) * Math.min(1, Math.max(0, (t - a) / (b - a))) : va; };
  const fade = t => Math.sin(Math.PI / 2 * Math.min(1, t / FADE_IN)) * (t <= last.t1 ? 1 : Math.cos(Math.PI / 2 * Math.min(1, (t - last.t1) / (dur - last.t1))));

  let prev = null;
  for (const c of cues) {
    const t = c.track = track(c.era), n = Math.ceil((c.end - c.from) / 0.25), nx = Math.round(XF / 0.25);
    let best = -Infinity;
    for (let k = 0; k < t.frames; k++) {
      const sp = spread(t, k, n), match = prev ? cos(chromaOf(t, k, nx), chromaOf(prev.track, prev.k + Math.round((c.from - prev.from) / 0.25), nx)) : 1;
      const score = match - 0.04 * Math.max(0, sp - 3);
      if (score > best) { best = score; Object.assign(c, { k, match: +match.toFixed(3), spreadDb: +sp.toFixed(1) }); }
    }
    // stessa loudness per ogni tratto prima della curva di livello
    const len = Math.round((c.end - c.from) * SR), x = new Float32Array(len * 2);
    for (let i = 0; i < len; i++) for (let ch = 0; ch < 2; ch++) x[2 * i + ch] = t.sample(c.k * HOP + i, ch);
    c.excerptLufs = lufs(x).I; c.gain = Math.pow(10, (-20 - c.excerptLufs) / 20);
    prev = c;
  }

  const N = Math.round(dur * SR), y = new Float32Array(N * 2);
  for (const c of cues) {
    const i0 = Math.round(c.from * SR), i1 = Math.round(c.end * SR), xin = Math.round((c.at - c.from) * SR), xout = Math.round(Math.min(XF, c.end - c.from) * SR);
    for (let i = i0; i < i1; i++) {
      let g = c.gain;
      if (i - i0 < xin) g *= Math.sin(Math.PI / 2 * (i - i0 + 0.5) / xin); // entra mentre il precedente esce (potenza costante)
      if (c.end < dur && i1 - i < xout) g *= Math.sin(Math.PI / 2 * (i1 - i - 0.5) / xout);
      for (let ch = 0; ch < 2; ch++) y[2 * i + ch] += g * c.track.sample(c.k * HOP + i - i0, ch);
    }
  }
  for (let i = 0; i < N; i++) { const t = i / SR, g = Math.pow(10, level(t) / 20) * fade(t); y[2 * i] *= g; y[2 * i + 1] *= g; }
  const pre = lufs(y), norm = Math.pow(10, (TARGET - pre.I) / 20);
  for (let i = 0; i < y.length; i++) y[i] *= norm;

  const tmp = out + '.f32'; fs.writeFileSync(tmp, Buffer.from(y.buffer));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', tmp, '-c:a', 'aac', '-b:a', KBPS + 'k', '-movflags', '+faststart', out]);
  fs.unlinkSync(tmp);
  const fin = lufs(decode(out));
  if (fin.TP >= -1 || Math.abs(fin.I - TARGET) > 1) throw new Error('colonna sonora fuori dai limiti: ' + JSON.stringify(fin));
  return {
    cues: cues.map(c => ({ track: 'era' + String(c.era).padStart(2, '0') + ' ' + c.track.title, from: c.from, in: c.at, to: c.end, caption: c.caption, startInLoopS: c.k / 4, chromaMatch: c.match, levelSpreadDb: c.spreadDb, excerptLufs: c.excerptLufs })),
    levels, fadeOut: [last.t1, dur], lufs: fin.I, lra: fin.LRA, truePeak: fin.TP, kbps: KBPS,
  };
}
module.exports = { soundtrack };

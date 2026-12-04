// Controlli del film d'apertura a fotogrammi veri (30 fps), senza codificare il video.
// Uso: node tools/intro/inspect.js strip <t0> [n=12] [passo=1] [uscita.png]    n fotogrammi consecutivi (passo in fotogrammi) in un'unica PNG
//      (strip accetta un sesto argomento w:h:x:y: ritaglio a piena risoluzione invece del fotogramma intero a metà)
//      node tools/intro/inspect.js focus <figura> <t0> [n=12] [passo=1] [png] [w:h=260:200]   ritagli centrati su hero, mammal o tribe0..4
//      node tools/intro/inspect.js sheet <t0,t1,...> [uscita.png]               foglio di provini: un fotogramma per ogni istante
//      node tools/intro/inspect.js motion [uscita.json] [t0] [t1]               movimento per fotogramma su tutto il film, con salti e fermi
//      node tools/intro/inspect.js joints [uscita.json] [t0=23.2] [t1=49]       articolazioni di testa e arti: salti, ginocchia che cambiano lato, piedi che scivolano
// INTRO_DIR=cartella usa lo stage.html di un'altra copia (per confrontare con la versione precedente).
// Movimento: ogni fotogramma ridotto a 135×240, d = media della differenza assoluta di luminanza (0..255) dal precedente.
// Salto: d più di 3 volte la mediana dei 9 vicini e sopra 1,5 (un cambio brusco di un solo fotogramma).
// Fermo: almeno 15 fotogrammi di fila con d sotto 0,03 (immagine immobile).
const { chromium } = require('../pw/node_modules/playwright');
const fs = require('fs'), path = require('path');
const FPS = 30, DIR = path.resolve(process.env.INTRO_DIR || __dirname);

async function open() {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(DIR, 'stage.html'));
  await p.evaluate(() => window.FILM.ready);
  return { b, p, errs };
}
const png = url => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');

// fotogrammi in griglia, ognuno a metà risoluzione con l'istante scritto sopra
async function grid(times, out, cols, box) {
  const { b, p, errs } = await open();
  const url = await p.evaluate(([times, cols, box]) => {
    const w = box ? box[0] : 270, h = box ? box[1] : 480, rows = Math.ceil(times.length / cols), s = document.createElement('canvas'); s.width = cols * w; s.height = rows * h;
    const x = s.getContext('2d'); x.fillStyle = '#222'; x.fillRect(0, 0, s.width, s.height);
    times.forEach((t, i) => {
      window.FILM.render(t);
      const px = (i % cols) * w, py = Math.floor(i / cols) * h;
      if (box) x.drawImage(document.getElementById('cv'), box[2], box[3], w - 2, h - 2, px, py, w - 2, h - 2); else x.drawImage(document.getElementById('cv'), px, py, w - 2, h - 2);
      x.font = '700 15px sans-serif'; x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillRect(px, py, 70, 20); x.fillStyle = '#ff0'; x.fillText(t.toFixed(2) + 's', px + 4, py + 15);
    });
    return s.toDataURL('image/png');
  }, [times, cols, box]);
  fs.writeFileSync(out, png(url));
  await b.close();
  if (errs.length) { console.log('ERRORI JS:', errs.join('\n')); process.exit(1); }
  console.log(times.length, 'fotogrammi in', out);
}

async function motion(out, t0, t1) {
  const { b, p, errs } = await open();
  const dur = await p.evaluate(() => window.FILM.duration);
  const f0 = Math.round((t0 || 0) * FPS), f1 = Math.round((t1 || dur) * FPS);
  const d = await p.evaluate(([f0, f1, FPS]) => {
    const s = document.createElement('canvas'); s.width = 135; s.height = 240;
    const x = s.getContext('2d', { willReadFrequently: true }), cv = document.getElementById('cv'), out = [];
    let prev = null;
    for (let f = f0; f < f1; f++) {
      window.FILM.render(f / FPS);
      x.drawImage(cv, 0, 0, 135, 240);
      const px = x.getImageData(0, 0, 135, 240).data, lum = new Float32Array(135 * 240);
      for (let i = 0; i < lum.length; i++) lum[i] = 0.299 * px[4 * i] + 0.587 * px[4 * i + 1] + 0.114 * px[4 * i + 2];
      if (prev) { let s2 = 0; for (let i = 0; i < lum.length; i++) s2 += Math.abs(lum[i] - prev[i]); out.push(s2 / lum.length); }
      prev = lum;
    }
    return out;
  }, [f0, f1, FPS]);
  await b.close();
  if (errs.length) { console.log('ERRORI JS:', errs.join('\n')); process.exit(1); }
  const med = a => { const s = [...a].sort((p, q) => p - q); return s[s.length >> 1]; };
  const spikes = [], frozen = [];
  d.forEach((v, i) => {
    const nb = d.slice(Math.max(0, i - 4), i).concat(d.slice(i + 1, i + 5)), m = med(nb);
    if (v > 1.5 && v > 3 * m) spikes.push({ t: +((f0 + i + 1) / FPS).toFixed(3), d: +v.toFixed(2), med: +m.toFixed(2) });
  });
  for (let i = 0; i < d.length;) { let j = i; while (j < d.length && d[j] < 0.03) j++; if (j - i >= 15) frozen.push([+((f0 + i + 1) / FPS).toFixed(2), +((f0 + j) / FPS).toFixed(2)]); i = j + 1; }
  // irregolarità: quanto il movimento cambia da un fotogramma all'altro rispetto a quanto si muove (0 = moto perfettamente regolare)
  let jerk = 0; for (let i = 1; i < d.length - 1; i++) jerk += Math.abs(d[i] - (d[i - 1] + d[i + 1]) / 2);
  const mean = d.reduce((a, v) => a + v, 0) / d.length;
  const res = { frames: d.length, mean: +mean.toFixed(3), max: +Math.max(...d).toFixed(2), jitter: +(jerk / (d.length - 2) / mean).toFixed(4), spikes, frozen };
  if (out) fs.writeFileSync(out, JSON.stringify({ ...res, d: d.map(v => +v.toFixed(3)) }));
  console.log(JSON.stringify(res, null, 1));
}

// articolazioni: film.js annota per ogni figura (hero, mammal, tribe0..4) e ogni fotogramma anca, collo, testa e i quattro arti.
// Per ogni arto: angolo di coscia, stinco e piede; lato del ginocchio; caviglia staccata dal bersaglio (arto troppo corto);
// piede in appoggio che scivola sul suolo. Per la testa: angolo e posizione rispetto alla fine del collo, testa staccata dal collo.
// Un difetto è un salto: seconda differenza (accelerazione) oltre soglia, o un cambio di lato del ginocchio.
// Per gli arti l'accelerazione angolare è moltiplicata per la lunghezza del segmento sullo schermo: pixel di scatto, così un arto appena spuntato non conta.
// Nelle statistiche i canali con soglia sono il rapporto massimo valore/soglia (1 = al limite).
const TH = { limbPx: 6, headAng: 0.06, headPos: 2.5, detach: 2, slide: 1.5, swing: 4 };
async function joints(out, t0, t1) {
  const { b, p, errs } = await open();
  const f0 = Math.round(t0 * FPS), f1 = Math.round(t1 * FPS), frames = [];
  for (let f = f0; f <= f1; f++) frames.push(await p.evaluate(t => window.FILM.joints(t), f / FPS));
  await b.close();
  if (errs.length) { console.log('ERRORI JS:', errs.join('\n')); process.exit(1); }
  const A = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]), wrapA = v => Math.atan2(Math.sin(v), Math.cos(v));
  const series = {}; // tag -> [{f, r}]
  // solo le figure inquadrate: anca entro lo schermo con un margine
  const onScreen = r => { const m = r.m, x = m[0] * r.hip[0] + m[2] * r.hip[1] + m[4], y = m[1] * r.hip[0] + m[3] * r.hip[1] + m[5]; return x > -100 && x < 640 && y > -100 && y < 1060; };
  frames.forEach((rs, i) => rs.forEach(r => { if (onScreen(r)) (series[r.tag] = series[r.tag] || []).push({ f: f0 + i, r }); }));
  const events = [], stats = {};
  const flag = (tag, f, kind, v, extra) => events.push({ t: +(f / FPS).toFixed(3), tag, kind, v: +v.toFixed(3), ...extra });
  for (const [tag, S] of Object.entries(series)) {
    const st = stats[tag] = {};
    const bump = (k, v) => { st[k] = Math.max(st[k] || 0, v); };
    // valori scalari per fotogramma; jerk = |x[n+1] - 2x[n] + x[n-1]| solo su fotogrammi consecutivi della stessa figura
    const chan = (name, get, isAng, th, scale) => {
      for (let i = 1; i < S.length - 1; i++) {
        if (S[i + 1].f - S[i - 1].f !== 2) continue;
        const v0 = get(S[i - 1].r), v1 = get(S[i].r), v2 = get(S[i + 1].r); if (v0 == null || v1 == null || v2 == null) continue;
        const d = isAng ? Math.abs(wrapA(v2 - v1) - wrapA(v1 - v0)) * (scale ? scale(S[i].r) * S[i].r.k : 1) : Math.abs(v2 - 2 * v1 + v0) * (scale ? S[i].r.k : 1);
        const lim = typeof th === 'function' ? th(S[i - 1].r, S[i].r, S[i + 1].r) : th;
        bump(name, d / lim); if (d > lim) flag(tag, S[i].f, name, d, { lim: +lim.toFixed(1) });
      }
    };
    chan('head.ang', r => r.ha, true, TH.headAng);
    chan('body.pitch', r => r.pitch, true, TH.limbPx, r => r.tl); // rotazione del corpo, in pixel di scatto sulla spalla
    chan('head.dx', r => (r.sk[0] - r.N0[0]), false, TH.headPos, true);
    chan('head.dy', r => (r.sk[1] - r.N0[1]), false, TH.headPos, true);
    chan('neck.ang', r => A(r.S0, r.N0), true, TH.headAng);
    // un passo veloce ha già di suo un'accelerazione: il piede percorre un passo C in volo, in 0,4 del ciclo, con velocità nulla agli estremi (≈ 6·C/T²).
    // Soglia per gli arti: 6 px più 1,5 volte quell'accelerazione, con la cadenza ricavata dalla velocità dell'anca (non dalla fase, che potrebbe essere proprio il difetto).
    const gaitLim = (p, r, n) => { const v = Math.abs(n.hip[0] - p.hip[0]) / 2, cyc = v / (r.C || 1) / 0.4; return TH.limbPx + 1.5 * 6 * (r.C || 0) * r.k * cyc * cyc; };
    // cadenza: fotogrammi che un piede impiega a riportarsi avanti (0,4 del ciclo); sotto TH.swing la gamba sfarfalla invece di camminare
    for (let i = 1; i < S.length - 1; i++) {
      const p = S[i - 1].r, r = S[i].r, n = S[i + 1].r; if (S[i + 1].f - S[i - 1].f !== 2 || r.sw > 0.5 || !r.limbs.some(l => l)) continue;
      const v = Math.abs(n.hip[0] - p.hip[0]) / 2, fr = v > 0.05 ? 0.4 * r.C / v : 1e9;
      st.minSwing = Math.min(st.minSwing || 1e9, fr); if (fr < TH.swing) flag(tag, S[i].f, 'gait.swingFrames', fr);
    }
    for (let j = 0; j < 4; j++) {
      const L = r => r.limbs[j], D2 = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]), nm = ['hindFar', 'frontFar', 'hindNear', 'frontNear'][j];
      if (!S.some(s => s.r.limbs[j])) continue;
      chan(nm + '.thigh', r => L(r) && A(L(r).root, L(r).k), true, gaitLim, r => D2(L(r).root, L(r).k));
      chan(nm + '.shin', r => L(r) && A(L(r).k, L(r).e), true, gaitLim, r => D2(L(r).k, L(r).e));
      chan(nm + '.foot', r => L(r) && Math.hypot(L(r).f[0] - L(r).e[0], L(r).f[1] - L(r).e[1]) > 1 ? A(L(r).e, L(r).f) : null, true, gaitLim, r => D2(L(r).e, L(r).f));
      chan(nm + '.footX', r => L(r) && (L(r).f[0] - r.hip[0]), false, gaitLim, true);
      chan(nm + '.footY', r => L(r) && (L(r).f[1] - r.hip[1]), false, gaitLim, true);
      for (let i = 0; i < S.length; i++) {
        const r = S[i].r, l = L(r); if (!l) continue;
        const fT = l.fT || l.f, a0 = l.ank0 || l.ank, det = Math.hypot(l.f[0] - l.e[0] - (fT[0] - a0[0]), l.f[1] - l.e[1] - (fT[1] - a0[1])) * r.k;
        bump(nm + '.detach', det); // piede staccato: la distanza caviglia-piede disegnata non è quella prevista
        if (det > TH.detach) flag(tag, S[i].f, nm + '.detach', det);
        const cr = (l.k[0] - l.root[0]) * (l.e[1] - l.k[1]) - (l.k[1] - l.root[1]) * (l.e[0] - l.k[0]), sn = cr / (Math.hypot(l.k[0] - l.root[0], l.k[1] - l.root[1]) * Math.hypot(l.e[0] - l.k[0], l.e[1] - l.k[1]) || 1);
        l.sn = sn;
        if (i && S[i - 1].f === S[i].f - 1) {
          const q = L(S[i - 1].r); if (!q) continue;
          if (q.sn * sn < 0 && Math.abs(q.sn) > 0.08 && Math.abs(sn) > 0.08) flag(tag, S[i].f, nm + '.kneeFlip', sn);
          const hov = l.fT ? Math.hypot(l.f[0] - l.fT[0], l.f[1] - l.fT[1]) * r.k : 0; // piede che non arriva al suo bersaglio (arto troppo corto o tenuto sotto l'anca)
          if (l.stance && r.sw < 0.01) { bump(nm + '.hover', hov); if (l.fT) bump(nm + '.sink', Math.max(0, l.f[1] - l.fT[1]) * r.k); } // sink: piede in appoggio spinto sotto il suolo
          if (q.stance && l.stance && r.sw < 0.01 && hov < 0.5) { // il piede in appoggio deve restare fermo nel mondo
            const wx = (rr, x) => rr.mir ? 2 * rr.hip[0] - x : x, sl = Math.hypot(wx(r, l.f[0]) - wx(S[i - 1].r, q.f[0]), l.f[1] - (l.gf || 0) - q.f[1] + (q.gf || 0)) * r.k; // rispetto al suolo sotto il piede (che può muoversi: il fondo della tana)
            bump(nm + '.slide', sl); if (sl > TH.slide) flag(tag, S[i].f, nm + '.slide', sl);
          }
        }
      }
    }
    // la testa deve coprire la fine del collo: distanza di N0 dal contorno della testa se N0 è fuori
    for (const { f, r } of S) {
      const P = r.headPts; let inside = false, dm = 1e9;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
        const [xi, yi] = P[i], [xj, yj] = P[j];
        if ((yi > r.N0[1]) !== (yj > r.N0[1]) && r.N0[0] < (xj - xi) * (r.N0[1] - yi) / (yj - yi) + xi) inside = !inside;
        const ex = xj - xi, ey = yj - yi, u = Math.max(0, Math.min(1, ((r.N0[0] - xi) * ex + (r.N0[1] - yi) * ey) / (ex * ex + ey * ey || 1)));
        dm = Math.min(dm, Math.hypot(xi + ex * u - r.N0[0], yi + ey * u - r.N0[1]));
      }
      const gap = inside ? 0 : dm * r.k; bump('head.gap', gap); if (gap > 1) flag(tag, f, 'head.gap', gap);
    }
    for (const k in st) st[k] = +Math.min(st[k], 999).toFixed(3);
  }
  // eventi vicini dello stesso tipo e della stessa figura diventano un intervallo
  const ranges = [];
  for (const e of events.sort((p, q) => (p.tag + p.kind).localeCompare(q.tag + q.kind) || p.t - q.t)) {
    const r = ranges[ranges.length - 1];
    if (r && r.tag === e.tag && r.kind === e.kind && e.t - r.t1 < 0.2) { r.t1 = e.t; r.n++; r.max = Math.max(r.max, e.v); }
    else ranges.push({ tag: e.tag, kind: e.kind, t0: e.t, t1: e.t, n: 1, max: e.v });
  }
  ranges.sort((p, q) => p.t0 - q.t0);
  const res = { frames: frames.length, thresholds: TH, defects: ranges.length, ranges, stats };
  if (out) fs.writeFileSync(out, JSON.stringify(res, null, 1));
  console.log('fotogrammi', frames.length, 'intervalli difettosi', ranges.length);
  for (const r of ranges) console.log(r.t0.toFixed(2).padStart(6), r.t1.toFixed(2).padStart(6), r.tag.padEnd(7), r.kind.padEnd(18), 'n=' + r.n, 'max=' + r.max.toFixed(2));
}

// ritagli a piena risoluzione centrati sulla figura (box dei punti annotati da film.js), uno per fotogramma
async function focus(tag, times, out, w, h) {
  const { b, p, errs } = await open();
  const url = await p.evaluate(([tag, times, w, h]) => {
    const cols = Math.min(6, times.length), rows = Math.ceil(times.length / cols), s = document.createElement('canvas'); s.width = cols * w; s.height = rows * h;
    const x = s.getContext('2d'); x.fillStyle = '#222'; x.fillRect(0, 0, s.width, s.height);
    times.forEach((t, i) => {
      const r = window.FILM.joints(t).find(q => q.tag === tag), px = (i % cols) * w, py = Math.floor(i / cols) * h;
      if (r) {
        const pts = [r.hip, r.N0, r.sk, ...r.limbs.map(l => l.f)], m = r.m, S = q => [m[0] * q[0] + m[2] * q[1] + m[4], m[1] * q[0] + m[3] * q[1] + m[5]];
        const sp = pts.map(S), cx = (Math.min(...sp.map(q => q[0])) + Math.max(...sp.map(q => q[0]))) / 2, cy = (Math.min(...sp.map(q => q[1])) + Math.max(...sp.map(q => q[1]))) / 2;
        x.drawImage(document.getElementById('cv'), cx - w / 2, cy - h / 2, w - 2, h - 2, px, py, w - 2, h - 2);
      }
      x.font = '700 15px sans-serif'; x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillRect(px, py, 70, 20); x.fillStyle = '#ff0'; x.fillText(t.toFixed(2) + 's', px + 4, py + 15);
    });
    return s.toDataURL('image/png');
  }, [tag, times, w, h]);
  fs.writeFileSync(out, png(url));
  await b.close();
  if (errs.length) { console.log('ERRORI JS:', errs.join('\n')); process.exit(1); }
  console.log(times.length, 'ritagli in', out);
}

const a = process.argv.slice(2);
if (a[0] === 'focus') { const [w, h] = (a[6] || '260:200').split(':').map(Number), t0 = +a[2], n = +(a[3] || 12), st = +(a[4] || 1); focus(a[1], Array.from({ length: n }, (_, i) => t0 + i * st / FPS), path.resolve(a[5] || 'focus.png'), w, h); }
else if (a[0] === 'joints') joints(a[1] && path.resolve(a[1]), +(a[2] || 23.2), +(a[3] || 49));
else if (a[0] === 'strip') {
  const t0 = +a[1], n = +(a[2] || 12), step = +(a[3] || 1);
  grid(Array.from({ length: n }, (_, i) => t0 + i * step / FPS), path.resolve(a[4] || 'strip-' + t0 + '.png'), Math.min(n, 6), a[5] && a[5].split(':').map(Number));
} else if (a[0] === 'sheet') grid(a[1].split(',').map(Number), path.resolve(a[2] || 'sheet.png'), 6);
else if (a[0] === 'motion') motion(a[1] && path.resolve(a[1]), +a[2] || 0, +a[3] || 0);
else { console.log('uso: strip <t0> [n] [passo] [png] | sheet <t,...> [png] | motion [json] [t0] [t1] | joints [json] [t0] [t1] | focus <figura> <t0> [n] [passo] [png] [w:h]'); process.exit(1); }

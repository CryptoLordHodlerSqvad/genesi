// GENESI, il film d'apertura: un unico montaggio dall'atomo alla galassia, disegnato a mano libera su canvas.
// Ogni fotogramma è una funzione pura del tempo t (secondi): nessuno stato si accumula tra un fotogramma e l'altro,
// quindi make-intro.js può disegnare qualsiasi istante in qualsiasi ordine e il risultato è sempre lo stesso.
// Lo stile riprende quello del gioco (web/js/sim.js): palette delle ere, rilievo lucido, contorni scuri morbidi.
(() => {
  const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
  const W = 540, H = 960, TAU = Math.PI * 2;

  // ---------- strumenti ----------
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, u) => a + (b - a) * u;
  const eio = u => { u = clamp(u); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
  const seg = (t, a, b) => eio((t - a) / (b - a)); // 0→1 con accelerazione e frenata tra a e b
  const lin = (t, a, b) => clamp((t - a) / (b - a));
  const zoomAt = (t, a, b, z0, z1) => z0 * Math.pow(z1 / z0, seg(t, a, b)); // zoom a velocità percepita costante
  // spline cubica monotona (Fritsch-Carlson) per le chiavi ts→vs: velocità continua, nessun rimbalzo oltre le chiavi, ferma agli estremi
  function mono(ts, vs) {
    const n = ts.length, d = [], m = [0];
    for (let i = 0; i < n - 1; i++) d.push((vs[i + 1] - vs[i]) / (ts[i + 1] - ts[i]));
    for (let i = 1; i < n - 1; i++) { const h0 = ts[i] - ts[i - 1], h1 = ts[i + 1] - ts[i]; m.push(d[i - 1] * d[i] <= 0 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i])); }
    m.push(0);
    return t => {
      if (t <= ts[0]) return vs[0]; if (t >= ts[n - 1]) return vs[n - 1];
      let i = 0; while (t > ts[i + 1]) i++;
      const h = ts[i + 1] - ts[i], u = (t - ts[i]) / h, u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * vs[i] + (u3 - 2 * u2 + u) * h * m[i] + (3 * u2 - 2 * u3) * vs[i + 1] + (u3 - u2) * h * m[i + 1];
    };
  }
  function rng(seed) { return () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
  const css = (c, a = 1) => 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')';
  const shade = (c, k) => k < 0 ? mix(c, [0, 0, 0], -k) : mix(c, [255, 255, 255], k);
  // mescola due valori: numeri, colori o oggetti di numeri e colori
  function blend(a, b, u) {
    if (typeof a === 'number') return lerp(a, b, u);
    if (Array.isArray(a)) return mix(a, b, u);
    const o = {}; for (const k in a) o[k] = blend(a[k], b[k] === undefined ? a[k] : b[k], u); return o;
  }
  function layer(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d'); }
  function radial(size, stops) {
    const x = layer(size, size), h = size / 2, g = x.createRadialGradient(h, h, 0, h, h, h);
    for (const s of stops) g.addColorStop(s[0], s[1]);
    x.fillStyle = g; x.fillRect(0, 0, size, size); return x.canvas;
  }
  function blobs(x, R, n, col, a, r0, r1, box) {
    for (let i = 0; i < n; i++) {
      const px = box[0] + R() * box[2], py = box[1] + R() * box[3], r = r0 + R() * (r1 - r0), g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, css(col, a)); g.addColorStop(1, css(col, 0));
      x.fillStyle = g; x.fillRect(px - r, py - r, 2 * r, 2 * r);
    }
  }
  function vgrad(x, y0, y1, stops) { const g = x.createLinearGradient(0, y0, 0, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; }

  // rilievo del gioco: luce in alto a sinistra, bordo in ombra (riempie di nuovo il tracciato corrente)
  function gloss(c, x, y, rx, ry, k = 1) {
    const g = c.createRadialGradient(x - rx * 0.3, y - ry * 0.4, 0, x, y, Math.max(rx, ry) * 1.05);
    g.addColorStop(0, 'rgba(255,255,255,' + 0.45 * k + ')'); g.addColorStop(0.35, 'rgba(255,255,255,' + 0.06 * k + ')'); g.addColorStop(0.7, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,' + 0.4 * k + ')');
    c.fillStyle = g; c.fill();
  }
  function edge(c, w) { c.strokeStyle = 'rgba(0,0,0,0.42)'; c.lineWidth = w; c.lineJoin = 'round'; c.stroke(); }
  // tracciato chiuso morbido per i punti P: Catmull-Rom convertita in Bézier cubiche, nessun angolo
  function smooth(c, P) {
    const n = P.length; c.moveTo(P[0][0], P[0][1]);
    for (let i = 0; i < n; i++) {
      const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
      c.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
    }
    c.closePath();
  }
  // foglia lanceolata dalla base (x0, y0) alla punta (x1, y1): due quadratiche, larghezza massima w, piegata di bend
  function leaf(c, x0, y0, x1, y1, w, bend) {
    const dx = x1 - x0, dy = y1 - y0, h = Math.hypot(dx, dy) || 1, nx = -dy / h, ny = dx / h, mx = x0 + dx * 0.45 + nx * bend, my = y0 + dy * 0.45 + ny * bend;
    c.moveTo(x0, y0); c.quadraticCurveTo(mx + nx * w * 2, my + ny * w * 2, x1, y1); c.quadraticCurveTo(mx - nx * w * 2, my - ny * w * 2, x0, y0);
  }
  function ball(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); gloss(c, x, y, r, r); }

  const ATOM = ['#9aa7b4', '#e8f2ff', '#ff6b6b', '#6b9dff', '#ffb347']; // C, H, O, N, P come nel gioco
  const PAL = { // fondo, alto, accento delle ere del gioco
    soup: ['#1a0906', '#3d150b', '#ff7a45'], luca: ['#061a16', '#0f3a31', '#4fe3c1'], euk: ['#1f0c12', '#4a1a2a', '#ff7a9c'],
    col: ['#0a1420', '#1d3246', '#cfe6ff'], cam: ['#05192a', '#0b3d5c', '#3fd0ff'],
  };

  // =====================================================================================
  // INQUADRATURA 1, al microscopio: atomi → catene → DNA → LUCA → cellula complessa → colonia
  // =====================================================================================
  const MC = [270, 400]; // centro della scena e del zoom
  const micro = (() => {
    const R = rng(11);
    const bgs = {};
    for (const k of ['soup', 'luca', 'euk', 'col']) {
      const p = PAL[k].map(hex), x = layer(W, H);
      x.fillStyle = vgrad(x, 0, H, [css(p[1]), css(p[0])]); x.fillRect(0, 0, W, H);
      blobs(x, R, 14, p[2], 0.07, 50, 170, [0, 0, W, H]);
      if (k === 'soup') { // vulcano e camini idrotermali sul fondo, come nel gioco
        x.fillStyle = '#1a0805'; x.beginPath(); x.moveTo(W * 0.48, H); x.bezierCurveTo(W * 0.62, H * 0.96, W * 0.7, H * 0.84, W * 0.735, H * 0.785); x.quadraticCurveTo(W * 0.8, H * 0.765, W * 0.865, H * 0.785); x.bezierCurveTo(W * 0.9, H * 0.84, W * 0.96, H * 0.95, W * 1.08, H); x.fill();
        blobs(x, R, 1, [255, 140, 60], 0.5, 90, 90, [W * 0.8, H * 0.78, 0, 0]);
        x.fillStyle = 'rgba(0,0,0,0.5)'; x.beginPath(); x.moveTo(0, H);
        const rim = []; for (let px = 0; px <= W; px += 36) rim.push([px, H - 30 - R() * 18 - (Math.sin(px * 0.012) + 1) * 14]); x.lineTo(rim[0][0], rim[0][1]); for (let i = 0; i < rim.length - 1; i++) { const m = [(rim[i][0] + rim[i + 1][0]) / 2, (rim[i][1] + rim[i + 1][1]) / 2]; x.quadraticCurveTo(rim[i][0], rim[i][1], m[0], m[1]); }
        x.lineTo(W, H); x.fill();
        for (let i = 0; i < 3; i++) {
          const vx = 50 + i * 90 + R() * 30, vy = H - 40, h = 30 + R() * 20;
          x.fillStyle = '#140805'; x.beginPath(); smooth(x, [[vx - 16, vy + 22], [vx - 8, vy - h * 0.4], [vx - 6, vy - h], [vx, vy - h - 3], [vx + 6, vy - h], [vx + 9, vy - h * 0.45], [vx + 16, vy + 22]]); x.fill();
          blobs(x, R, 1, [255, 170, 90], 0.35, 26, 26, [vx, vy - h, 0, 0]);
        }
      } else { // cellule lontane fuori fuoco
        for (let i = 0; i < 16; i++) {
          const px = R() * W, py = R() * H, r = 14 + R() * 30;
          x.beginPath(); x.ellipse(px, py, r * 1.2, r, R() * 3, 0, TAU);
          x.fillStyle = css(p[2], 0.035); x.fill(); x.strokeStyle = css(p[2], 0.09); x.lineWidth = 5; x.stroke();
        }
      }
      const g = x.createRadialGradient(W / 2, H * 0.45, W * 0.3, W / 2, H * 0.45, H * 0.65); g.addColorStop(0, css(p[0], 0)); g.addColorStop(1, css(p[0], 0.7));
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      bgs[k] = x.canvas;
    }
    const motes = Array.from({ length: 50 }, () => ({ x: R() * W, y: R() * H, s: 1.5 + R() * 3, k: 0.4 + R(), ph: R() * TAU }));

    // 24 atomi diventano i 2×12 nucleotidi del DNA; altri 8 restano liberi e si dissolvono
    const N = 12, atoms = [];
    for (let s = 0; s < 2; s++) for (let i = 0; i < N; i++) {
      const early = (s * N + i) % 3 === 0, a = R() * TAU;
      const home = [70 + R() * 400, 180 + R() * 480];
      atoms.push({ s, i, k: (s * 5 + i * 3) % 5, home, from: early ? home : [MC[0] + Math.cos(a) * 520, MC[1] + Math.sin(a) * 620], ph: R() * TAU, ta: 1.4 + i * 0.16 + s * 0.45 });
    }
    for (let j = 0; j < 8; j++) { const home = [40 + R() * 460, 140 + R() * 560]; atoms.push({ s: -1, i: j, k: j % 5, home, from: home, ph: R() * TAU }); }
    const bolts = [[1.25, 230, 330], [2.05, 330, 470], [2.9, 260, 560]].map(([t, x, y]) => {
      const pts = []; let px = x + (R() - 0.5) * 80, py = -10;
      while (py < y) { pts.push([px, py]); px += (R() - 0.5) * 40; py += 25 + R() * 30; }
      pts.push([x, y]); return { t, x, y, pts };
    });
    const BASES = [['#ffd166', '#06d6a0'], ['#ef476f', '#4cc9f0'], ['#06d6a0', '#ffd166'], ['#4cc9f0', '#ef476f']];
    const fib = Array.from({ length: 22 }, (_, k) => { // cellule della colonia su una sfera (spirale di Fibonacci), la prima di fronte
      if (!k) return [0, 0, 1];
      const z = 1 - 2 * (k - 0.5) / 21, r = Math.sqrt(1 - z * z), a = k * 2.39996;
      return [Math.cos(a) * r, Math.sin(a) * r, z * 0.999];
    });
    const loop = u => { const a = u * TAU; return [0.32 * (Math.sin(a) + 0.45 * Math.sin(3 * a + 1)), 0.3 * (0.8 * Math.cos(2 * a) + 0.4 * Math.cos(5 * a))]; };

    function atomPos(A, t) {
      const wob = [Math.sin(t * 0.9 + A.ph) * 14, Math.cos(t * 0.7 + A.ph * 1.3) * 12];
      const enter = seg(t, 0, 2.2), free = [lerp(A.from[0], A.home[0], enter) + wob[0], lerp(A.from[1], A.home[1], enter) + wob[1]];
      if (A.s < 0) return free;
      const y = 190 + A.i * 38;
      const chain = [270 + (A.s ? 62 : -62) + Math.sin(A.i * 1.1 + t * 1.3 + A.s * 2) * 16, y];
      const th = A.i * 0.62 + (t - 3.4) * 0.85 + A.s * Math.PI, hel = [270 + Math.sin(th) * 74, y + Math.cos(th) * 7];
      const arr = seg(t, A.ta, A.ta + 1.1), hx = seg(t, 3.4, 4.9);
      let p = [lerp(free[0], chain[0], arr), lerp(free[1], chain[1], arr)];
      p = [lerp(p[0], hel[0], hx), lerp(p[1], hel[1], hx)];
      const lu = seg(t, 6.0, 7.7); // il DNA si chiude ad anello: il nucleoide di LUCA
      if (lu > 0) {
        const u = A.s === 0 ? (A.i + 0.5) / 24 : (12 + (11 - A.i) + 0.5) / 24, l = loop(u), nu = seg(t, 11.2, 12.8), sc = lerp(150, 98, nu);
        const q = [lerp(MC[0], 284, nu) + l[0] * sc * 1.25, MC[1] + l[1] * sc * 1.25];
        p = [lerp(p[0], q[0], lu), lerp(p[1], q[1], lu)];
      }
      return p;
    }
    const zOf = (A, t) => A.s < 0 ? 0 : Math.cos(A.i * 0.62 + (t - 3.4) * 0.85 + A.s * Math.PI) * seg(t, 3.4, 4.9) * (1 - seg(t, 6.0, 7.2));

    // membrana: raggio con onde lente e un rigonfiamento che avvolge il batterio inglobato
    function membrane(c, cx, cy, R, t, bump, ba) {
      c.beginPath();
      for (let i = 0; i <= 72; i++) {
        const a = i / 72 * TAU; let d = a - ba; d = Math.atan2(Math.sin(d), Math.cos(d));
        const r = R * (1 + 0.035 * Math.sin(3 * a + t * 1.7) + 0.025 * Math.sin(5 * a - t * 2.3)) + bump * Math.exp(-d * d / 0.18);
        c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      c.closePath();
    }
    function cellFill(c, cx, cy, R, col) {
      const g = c.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R * 1.5);
      g.addColorStop(0, css(shade(col, 0.6), 0.6)); g.addColorStop(0.5, css(col, 0.32)); g.addColorStop(1, css(shade(col, -0.35), 0.6));
      return g;
    }
    function mito(c, x, y, len, wid, ang, col, cr) {
      c.save(); c.translate(x, y); c.rotate(ang);
      c.beginPath(); c.ellipse(0, 0, len / 2, wid / 2, 0, 0, TAU);
      c.fillStyle = css(col); c.fill(); gloss(c, 0, 0, len / 2, wid / 2, 0.8); edge(c, Math.max(1, wid * 0.08));
      if (cr > 0) { c.strokeStyle = 'rgba(120,40,15,' + 0.8 * cr + ')'; c.lineWidth = Math.max(1, wid * 0.08); c.beginPath(); for (let k = -2; k <= 2; k++) { c.moveTo(k * len * 0.14, -wid * 0.32); c.lineTo(k * len * 0.14 + len * 0.04, wid * 0.32); } c.stroke(); }
      c.restore();
    }
    // una cellula eucariote completa, usata anche come mattone della colonia
    function eukCell(c, cx, cy, R, t, col, ph, det) {
      membrane(c, cx, cy, R, t + ph, 0, 0);
      c.fillStyle = cellFill(c, cx, cy, R, col); c.fill();
      c.strokeStyle = css(shade(col, 0.2)); c.lineWidth = R * 0.05; c.stroke();
      c.beginPath(); c.arc(cx + R * 0.08, cy, R * 0.38, 0, TAU); c.fillStyle = css(shade(col, -0.45), 0.75); c.fill();
      c.strokeStyle = css(shade(col, 0.5), 0.6); c.lineWidth = R * 0.03; c.stroke();
      if (det) for (let i = 0; i < 3; i++) { const a = 1.2 + i * 2.1 + ph; mito(c, cx + Math.cos(a) * R * 0.66, cy + Math.sin(a) * R * 0.66, R * 0.22, R * 0.11, a + 1.6, [255, 138, 92], 0.7); }
    }

    return function (c, t) {
      // fondali dell'era che sfumano uno nell'altro
      const wts = [['soup', 1 - lin(t, 6.0, 7.6)], ['luca', lin(t, 6.0, 7.6) * (1 - lin(t, 9.6, 11))], ['euk', lin(t, 9.6, 11) * (1 - lin(t, 14.3, 16.3))], ['col', lin(t, 14.3, 16.3)]];
      let first = true;
      for (const [k, w] of wts) if (w > 0.001) { c.globalAlpha = first ? 1 : w; c.drawImage(bgs[k], 0, 0); first = false; }
      c.globalAlpha = 1;
      const z = t < 14 ? 1 + 0.12 * seg(t, 3.5, 6.5) - 0.12 * seg(t, 6.0, 7.6) : t < 15.3 ? zoomAt(t, 14.0, 15.3, 1, 0.45) : zoomAt(t, 15.3, 18.6, 0.45, 0.24);
      const acc = mix(mix(mix(hex(PAL.soup[2]), hex(PAL.luca[2]), seg(t, 6, 7.6)), hex(PAL.euk[2]), seg(t, 9.6, 11)), hex(PAL.col[2]), seg(t, 14.3, 16.3));
      c.fillStyle = css(shade(acc, 0.4), 0.35);
      for (const m of motes) { // pulviscolo che sale, ingrandito dallo zoom
        const x = (m.x + Math.sin(t * 0.5 + m.ph) * 8 - MC[0]) * Math.sqrt(z) + MC[0], y = ((m.y - t * 12 * m.k) % H + H) % H;
        c.beginPath(); c.arc(x, (y - MC[1]) * Math.sqrt(z) + MC[1], m.s * Math.sqrt(z), 0, TAU); c.fill();
      }
      c.save(); c.translate(MC[0], MC[1]); c.scale(z, z); c.translate(-MC[0], -MC[1]);

      // fulmini: lampo e scarica che legano gli atomi
      for (const b of bolts) {
        const a = lin(t, b.t, b.t + 0.05) * (1 - lin(t, b.t + 0.05, b.t + 0.5)); // attacco di due fotogrammi, poi si spegne
        if (t < b.t || a <= 0) continue;
        c.save(); c.globalCompositeOperation = 'lighter';
        c.fillStyle = 'rgba(255,240,200,' + 0.1 * a + ')'; c.fillRect(-W, -H, 3 * W, 3 * H);
        c.strokeStyle = 'rgba(255,250,210,' + a + ')'; c.lineWidth = 4; c.shadowColor = '#fff6a8'; c.shadowBlur = 18;
        c.beginPath(); b.pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.restore();
      }

      const lu = seg(t, 6.0, 7.7), nu = seg(t, 11.2, 12.8), col = seg(t, 14.0, 18.6);
      const cellR = lerp(lerp(40, 150, seg(t, 6.4, 8.0)), 172, seg(t, 9.5, 11));
      const hueCol = mix(hex('#4fe3c1'), hex('#ff7a9c'), seg(t, 9.4, 10.4));
      const fade = 1 - lin(t, 14.8, 15.2); // la cellula singola cede il posto alla sua copia nella colonia

      // --- la cellula (LUCA, poi eucariote) ---
      const ma = seg(t, 6.4, 7.8) * fade;
      if (ma > 0) {
        const bx = lerp(lerp(650, 452, seg(t, 9.6, 11.1)), 352, seg(t, 11.1, 12.3)), by = lerp(330, 360, seg(t, 10.5, 12.3));
        const bump = 48 * seg(t, 10.9, 11.6) * (1 - seg(t, 11.7, 12.5)), ba = Math.atan2(by - MC[1], bx - MC[0]);
        c.globalAlpha = ma;
        membrane(c, MC[0], MC[1], cellR, t, bump, ba);
        c.fillStyle = cellFill(c, MC[0], MC[1], cellR, hueCol); c.fill();
        c.strokeStyle = css(shade(hueCol, 0.15)); c.lineWidth = 7; c.stroke();
        c.strokeStyle = 'rgba(255,255,255,0.3)'; c.lineWidth = 2.5; membrane(c, MC[0], MC[1], cellR * 0.9, t + 0.4, bump * 0.9, ba); c.stroke();
        // ribosomi (puntini) attorno al DNA
        c.fillStyle = css(shade(hueCol, 0.7), 0.9 * seg(t, 7.2, 8.2)); c.beginPath();
        for (let i = 0; i < 22; i++) { const a = i * 2.4, d = cellR * (0.35 + 0.45 * (i * 0.618 % 1)); c.moveTo(MC[0] + Math.cos(a) * d + 4, MC[1] + Math.sin(a) * d); c.arc(MC[0] + Math.cos(a) * d, MC[1] + Math.sin(a) * d, 4, 0, TAU); }
        c.fill();
        // involucro del nucleo e reticolo endoplasmatico
        if (nu > 0) {
          const nr = 66 * nu;
          c.strokeStyle = css(shade(hueCol, 0.55), 0.5 * seg(t, 12.4, 13.4)); c.lineWidth = 3; c.beginPath();
          for (const [q, a0, a1] of [[1.45, 0.5, 2.3], [1.7, 0.7, 2], [1.45, 3.6, 5.4], [1.7, 3.8, 5.1]]) { c.moveTo(284 + Math.cos(a0) * nr * q, MC[1] + Math.sin(a0) * nr * q); c.arc(284, MC[1], nr * q, a0, a1); }
          c.stroke();
          c.beginPath(); c.arc(284, MC[1], nr, 0, TAU); c.fillStyle = 'rgba(70,40,110,' + 0.55 * nu + ')'; c.fill();
          c.strokeStyle = 'rgba(230,200,255,' + 0.7 * nu + ')'; c.lineWidth = 3; c.stroke();
          c.beginPath(); c.arc(284, MC[1], nr * 0.9, 0, TAU); c.lineWidth = 1.5; c.stroke();
        }
        // il batterio che viene inglobato e diventa mitocondrio, poi si divide
        if (t > 9.5) {
          const mo = seg(t, 12.2, 13.2), dv = seg(t, 13.1, 14.0);
          const len = lerp(66, 38, mo), wid = lerp(28, 19, mo), bcol = mix(hex('#b38cff'), hex('#ff8a5c'), mo);
          if (mo < 1) { // flagello che spinge da dietro
            c.strokeStyle = css(bcol, 1 - mo); c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(bx + len / 2, by);
            for (let i = 1; i <= 18; i++) { const s = i / 18; c.lineTo(bx + len / 2 + s * 60, by + Math.sin(s * 9 - t * 14) * 7 * Math.min(1, s * 3)); }
            c.stroke();
          }
          for (let j = 0; j < 3; j++) {
            if (j && dv <= 0) continue;
            const a = 2.6 + j * 2.1, tx = 284 + Math.cos(a) * cellR * 0.68, ty = MC[1] + Math.sin(a) * cellR * 0.68;
            const x = lerp(bx, tx, dv), y = lerp(by, ty, dv);
            c.globalAlpha = ma * (j ? dv : 1);
            mito(c, x, y, len, wid, lerp(0.15, a + 1.6, dv), bcol, mo);
          }
          c.globalAlpha = ma;
        }
        c.globalAlpha = 1;
      }

      // --- atomi, catene e DNA ---
      const hx = seg(t, 3.4, 4.9), dnaA = fade;
      if (dnaA > 0) {
        const P = atoms.map(A => atomPos(A, t)), Z = atoms.map(A => zOf(A, t));
        const node = (s, i) => s * N + i, items = [];
        const rungA = seg(t, 4.0, 5.0) * (1 - seg(t, 6.0, 6.9));
        const ribW = lerp(lerp(4, 11, hx), 8, lu), strand = [mix(hex('#ffd6a0'), hex('#7fdcff'), hx), mix(hex('#ffd6a0'), hex('#ff9ad5'), hx)].map(cc => mix(cc, mix(hex('#2a6f62'), hex('#5a2a6a'), nu), lu));
        for (let s = 0; s < 2; s++) for (let i = 0; i < N; i++) {
          const A = atoms[node(s, i)], a = A.ta;
          // legame verso il nucleotide successivo: compare quando entrambi sono arrivati
          if (i < N - 1) {
            const B = atoms[node(s, i + 1)], al = Math.min(seg(t, a + 0.7, a + 1.1), seg(t, B.ta + 0.7, B.ta + 1.1));
            if (al > 0) items.push({ z: (Z[node(s, i)] + Z[node(s, i + 1)]) / 2, f: () => {
              const p = P[node(s, i)], q = P[node(s, i + 1)], pm = i ? P[node(s, i - 1)] : p, qn = i < N - 2 ? P[node(s, i + 2)] : q;
              const zc = (Z[node(s, i)] + Z[node(s, i + 1)]) / 2;
              c.strokeStyle = css(shade(strand[s], zc * 0.25 - 0.1), al); c.lineWidth = ribW * (1 + zc * 0.15); c.lineCap = 'round';
              c.beginPath(); c.moveTo(p[0], p[1]);
              c.bezierCurveTo(p[0] + (q[0] - pm[0]) / 6, p[1] + (q[1] - pm[1]) / 6, q[0] - (qn[0] - p[0]) / 6, q[1] - (qn[1] - p[1]) / 6, q[0], q[1]); c.stroke();
            } });
          }
          if (s === 0 && rungA > 0) items.push({ z: 0, f: () => { // coppia di basi tra i due filamenti
            const p = P[node(0, i)], q = P[node(1, i)], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], b = BASES[i % 4];
            c.lineWidth = 9; c.lineCap = 'round';
            c.strokeStyle = css(hex(b[0]), rungA); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(m[0], m[1]); c.stroke();
            c.strokeStyle = css(hex(b[1]), rungA); c.beginPath(); c.moveTo(m[0], m[1]); c.lineTo(q[0], q[1]); c.stroke();
          } });
        }
        if (lu > 0) for (const [a, b] of [[node(0, 11), node(1, 11)], [node(1, 0), node(0, 0)]]) items.push({ z: 0, f: () => { // l'anello si chiude
          c.strokeStyle = css(strand[0], lu); c.lineWidth = ribW; c.beginPath(); c.moveTo(P[a][0], P[a][1]); c.lineTo(P[b][0], P[b][1]); c.stroke();
        } });
        atoms.forEach((A, k) => {
          const al = A.s < 0 ? 1 - lin(t, 3.6, 5.0) : 1;
          if (al <= 0) return;
          const r = (A.k === 1 ? 7 : 10) * lerp(1, 0.55, hx) * lerp(1, 0.7, lu) * (1 + Z[k] * 0.2);
          items.push({ z: Z[k] + 0.01, f: () => { c.globalAlpha = al * dnaA; ball(c, P[k][0], P[k][1], r, css(shade(hex(ATOM[A.k]), Z[k] * 0.2))); c.globalAlpha = dnaA; } });
        });
        items.sort((a, b) => a.z - b.z);
        c.globalAlpha = dnaA; for (const it of items) it.f(); c.globalAlpha = 1;
      }

      // --- la colonia: la cellula si divide, le figlie restano unite in una sfera ---
      if (t > 14.0) {
        const Rs = 470, rot = (t - 14) * 0.22, cr = lerp(172, 150, col), cells = [];
        fib.forEach((f, k) => {
          const x0 = f[0] * Math.cos(rot) + f[2] * Math.sin(rot), z0 = -f[0] * Math.sin(rot) + f[2] * Math.cos(rot);
          const te = 14.9 + k * 0.07, e = k ? seg(t, te, te + 1.0) : 1;
          if (e <= 0) return;
          const tx = MC[0] + x0 * Rs, ty = MC[1] + f[1] * Rs;
          cells.push({ z: z0, x: lerp(MC[0], tx, e * (k ? 1 : 0) + (k ? 0 : seg(t, 14.9, 15.9))), y: lerp(MC[1], ty, k ? e : seg(t, 14.9, 15.9)), a: k ? lin(t, te, te + 0.3) : 1, k });
        });
        const ja = seg(t, 15.6, 17.0);
        const ccol = mix(hex('#ff7a9c'), hex('#7fd99a'), seg(t, 14.6, 17));
        cells.sort((a, b) => a.z - b.z);
        const drawCell = q => {
          const dk = 0.55 + 0.45 * (q.z + 1) / 2;
          c.globalAlpha = q.k ? q.a : 1 - fade;
          eukCell(c, q.x, q.y, cr * (0.88 + 0.12 * q.z), t, shade(ccol, (dk - 1) * 0.9), q.k * 1.7, true);
          if (Math.abs(q.z) < 0.55 && ja > 0) { // flagelli sul bordo, verso l'esterno
            const a = Math.atan2(q.y - MC[1], q.x - MC[0]);
            c.strokeStyle = css(shade(ccol, 0.5), ja); c.lineWidth = 9; c.lineCap = 'round'; c.beginPath();
            for (const s of [-0.35, 0.35]) {
              const ox = q.x + Math.cos(a) * cr, oy = q.y + Math.sin(a) * cr, b = a + s + 0.35 * Math.sin(t * 6 + q.k);
              c.moveTo(ox, oy); c.quadraticCurveTo(ox + Math.cos(a) * 90, oy + Math.sin(a) * 90, ox + Math.cos(b) * 190, oy + Math.sin(b) * 190);
            }
            c.stroke();
          }
          c.globalAlpha = 1;
        };
        c.globalAlpha = 1;
        for (const q of cells) if (q.z < 0) drawCell(q);
        if (ja > 0) { // la sfera di gelatina che le tiene insieme
          c.beginPath(); c.arc(MC[0], MC[1], Rs + cr * 0.95, 0, TAU);
          c.fillStyle = css(ccol, 0.13 * ja); c.fill(); c.strokeStyle = css(shade(ccol, 0.5), 0.5 * ja); c.lineWidth = 12; c.stroke();
        }
        for (const q of cells) if (q.z >= 0) drawCell(q);
      }
      c.restore();
    };
  })();

  // =====================================================================================
  // pittori del gioco (da web/js/sim.js), visti dall'alto con la testa verso +x
  // =====================================================================================
  const gEdge = (c, L) => edge(c, Math.max(0.6, L * 0.045));
  function solid(c, col, L, x, y, rx, ry) { c.fillStyle = col; c.fill(); gloss(c, x, y, rx, ry); gEdge(c, L); }
  function taper(c, p, w0, w1) {
    const n = p.length / 2 - 1, Rr = -Math.PI / 2, w = i => (w0 + (w1 - w0) * i / n) / 2;
    const ang = i => Math.atan2(p[2 * Math.min(n, i + 1) + 1] - p[2 * Math.max(0, i - 1) + 1], p[2 * Math.min(n, i + 1)] - p[2 * Math.max(0, i - 1)]);
    const pt = (i, a) => c.lineTo(p[2 * i] + Math.cos(a) * w(i), p[2 * i + 1] + Math.sin(a) * w(i));
    c.moveTo(p[0] + Math.cos(ang(0) + Rr) * w(0), p[1] + Math.sin(ang(0) + Rr) * w(0));
    for (let i = 1; i < n; i++) pt(i, ang(i) + Rr);
    c.arc(p[2 * n], p[2 * n + 1], w(n), ang(n) + Rr, ang(n) - Rr);
    for (let i = n - 1; i > 0; i--) pt(i, ang(i) - Rr);
    c.arc(p[0], p[1], w(0), ang(0) - Rr, ang(0) + Rr);
    c.closePath();
  }
  function spine(c, x1, x0, w, y) {
    const N = 20; c.beginPath();
    for (let i = 0; i <= 2 * N + 1; i++) { const j = i <= N ? i : 2 * N + 1 - i, x = x1 + (x0 - x1) * j / N; c.lineTo(x, y(x) + (i <= N ? -w(j / N) : w(j / N))); }
    c.closePath();
  }
  const prof = (a, L) => t => {
    let i = 2; while (i < a.length - 2 && t > a[i]) i += 2;
    const h = a[i] - a[i - 2], u = clamp((t - a[i - 2]) / h, 0, 1), m = j => j > 0 && j < a.length - 2 ? (a[j + 3] - a[j - 1]) / (a[j + 2] - a[j - 2]) * h : 0;
    return L * ((2 * u * u * u - 3 * u * u + 1) * a[i - 1] + (u * u * u - 2 * u * u + u) * m(i - 2) + (3 * u * u - 2 * u * u * u) * a[i + 1] + (u * u * u - u * u) * m(i));
  };
  function dots(c, x, y, r) {
    c.fillStyle = '#140c08'; c.beginPath(); c.arc(x, -y, r, 0, TAU); c.arc(x, y, r, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.arc(x + r * 0.3, -y - r * 0.3, r * 0.4, 0, TAU); c.arc(x + r * 0.3, y - r * 0.3, r * 0.4, 0, TAU); c.fill();
  }
  function paintTrilobite(c, L, ph, T) {
    const n = 7, x0 = L * 0.4, x1 = -L * 0.6, d = (x0 - x1) / n, Wd = L * 0.62, w = x => Wd * (0.95 - 0.3 * (x0 - x) / (x0 - x1));
    c.fillStyle = T[1]; c.beginPath();
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const x = x0 - (i + 0.5) * d, m = Math.sin(ph + i * 0.9); taper(c, [x, s * w(x) * 0.8, x + m * d * 0.6 - d * 0.2, s * (w(x) + L * 0.24)], L * 0.08, L * 0.05); }
    taper(c, [L * 0.85, -L * 0.12, L * 1.2, -L * 0.3 - L * 0.04 * Math.sin(ph), L * 1.45, -L * 0.42], L * 0.06, L * 0.03);
    taper(c, [L * 0.85, L * 0.12, L * 1.2, L * 0.3 + L * 0.04 * Math.sin(ph), L * 1.45, L * 0.42], L * 0.06, L * 0.03);
    c.fill();
    const half = [[L * 0.96, Wd * 0.3], [L * 0.8, Wd * 0.78], [x0 + L * 0.12, Wd * 0.98], [x0 - L * 0.04, Wd * 1.02]];
    for (let i = 0; i < n; i++) { const x = x0 - i * d; half.push([x - d * 0.72, w(x) + L * 0.06], [x - d * 0.98, w(x - d) - L * 0.01]); }
    half.push([x1 - L * 0.18, w(x1) * 0.78], [x1 - L * 0.34, w(x1) * 0.3]);
    c.beginPath(); smooth(c, [[L, 0], ...half, [-L * 0.99, 0], ...half.slice().reverse().map(([px, py]) => [px, -py])]);
    solid(c, T[0], L, 0, 0, L, Wd);
    c.beginPath();
    for (const s of [-1, 1]) taper(c, [x0 + L * 0.05, s * Wd * 0.92, x0 - L * 0.25, s * Wd * 1.02, x0 - L * 0.55, s * Wd * 0.98], L * 0.1, L * 0.02);
    c.fillStyle = T[0]; c.fill(); gEdge(c, L);
    c.beginPath(); c.ellipse(L * 0.62, 0, L * 0.24, L * 0.17, 0, 0, TAU);
    smooth(c, [[x0 + L * 0.02, -L * 0.17], [(x0 + x1) / 2, -L * 0.13], [x1 - L * 0.12, -L * 0.08], [x1 - L * 0.26, 0], [x1 - L * 0.12, L * 0.08], [(x0 + x1) / 2, L * 0.13], [x0 + L * 0.02, L * 0.17]]);
    c.fillStyle = 'rgba(255,255,255,0.2)'; c.fill(); gEdge(c, L);
    c.beginPath(); c.moveTo(x0, -Wd); c.quadraticCurveTo(x0 + L * 0.06, 0, x0, Wd);
    for (let i = 1; i <= n; i++) { const x = x0 - i * d; c.moveTo(x, -w(x)); c.lineTo(x, w(x)); }
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = Math.max(0.5, L * 0.035); c.stroke();
    c.fillStyle = '#1a1408'; c.beginPath(); for (const s of [-1, 1]) c.ellipse(L * 0.58, s * L * 0.33, L * 0.1, L * 0.06, s * 0.5, 0, TAU); c.fill();
  }
  function paintAnomalocaris(c, L, ph, T) {
    const n = 9, y = x => L * 0.04 * Math.sin(ph) * x / L, ow = Math.max(0.8, L * 0.012), lc = 'rgba(70,12,10,0.6)', line = () => { c.strokeStyle = lc; c.lineWidth = ow; c.lineJoin = 'round'; c.stroke(); };
    c.beginPath(); // ventaglio della coda: tre paia di lobi
    for (const s of [-1, 1]) for (let j = 0; j < 3; j++) { const a = Math.PI + s * (0.35 + j * 0.3), bx = -L * 0.8, by = y(bx); leaf(c, bx, by, bx + Math.cos(a) * L * 0.42, y(-L) + Math.sin(a) * L * 0.42, L * 0.065, s * L * 0.03); }
    c.fillStyle = T[1]; c.fill(); line();
    for (let i = n - 1; i >= 0; i--) { // lobi laterali che ondeggiano in sequenza
      const x = L * 0.4 - i * L * 1.1 / n, m = Math.sin(ph * 2 - i * 0.9), ln = L * (0.4 + 0.06 * m), yy = y(x);
      c.beginPath();
      for (const s of [-1, 1]) { const a = s * (1.95 + 0.3 * m), ca = Math.cos(a), sa = Math.sin(a);
        smooth(c, [[x + L * 0.08, yy + s * L * 0.12], [x + ca * ln * 0.3 + L * 0.05, yy + s * L * 0.16 + sa * ln * 0.55], [x + ca * ln - L * 0.06, yy + sa * ln], [x + ca * ln * 0.75 - L * 0.13, yy + sa * ln * 0.85], [x - L * 0.1, yy + s * L * 0.13]]); }
      c.fillStyle = crossGrad(c, [x - L * 0.2, yy], [x + L * 0.2, yy], L * 0.45, [[0, css(shade(hex('#d84a36'), -0.25))], [0.5, T[0]], [1, css(shade(hex('#e8604a'), 0.15))]]); c.fill(); line();
    }
    const top = [], bot = []; // corpo affusolato con la testa arrotondata
    for (let i = 0; i <= 12; i++) { const x = lerp(L * 0.66, -L * 0.84, i / 12), u = i / 12, w = L * (0.2 * Math.sin(Math.PI * (0.18 + 0.82 * u)) + 0.06 * (1 - u)); top.push([x, y(x) - w]); bot.unshift([x, y(x) + w]); }
    c.beginPath(); smooth(c, [[L * 0.76, y(L * 0.76)], ...top, [-L * 0.9, y(-L * 0.9)], ...bot]);
    c.fillStyle = crossGrad(c, [-L, 0], [L, 0], L * 0.26, [[0, css(shade(hex('#d84a36'), -0.3))], [0.5, T[0]], [0.88, css(shade(hex('#e8604a'), 0.2))], [1, T[0]]]); c.fill(); line();
    c.strokeStyle = 'rgba(90,16,12,0.35)'; c.lineWidth = ow; c.beginPath(); // segmenti
    for (let i = 1; i < 10; i++) { const x = L * (0.5 - i * 0.13), w = L * 0.16 * Math.sin(Math.PI * (0.2 + 0.7 * i / 10)); c.moveTo(x, y(x) - w); c.quadraticCurveTo(x - L * 0.04, y(x), x, y(x) + w); }
    c.stroke();
    for (const s of [-1, 1]) { // appendici frontali che si arricciano, con le spine
      const p = [[L * 0.64, s * L * 0.1, L * 0.055, 0]]; let a = s * 0.25, x = L * 0.64, yy = s * L * 0.1;
      const curl = 0.38 + 0.18 * Math.sin(ph);
      for (let k = 0; k < 6; k++) { const l = L * 0.17 * (1 - k * 0.08); x += Math.cos(a) * l; yy += Math.sin(a) * l; p.push([x, yy, L * (0.05 - k * 0.006), 0]); a -= s * curl; }
      const part = limbPart(p, 5, T[1]); figure(c, [part], ow, lc);
      c.beginPath();
      for (let k = 2; k < p.length - 1; k++) { const dx = p[k + 1][0] - p[k - 1][0], dy = p[k + 1][1] - p[k - 1][1], h = Math.hypot(dx, dy) || 1; leaf(c, p[k][0], p[k][1], p[k][0] - s * dy / h * L * 0.1 + dx / h * L * 0.02, p[k][1] + s * dx / h * L * 0.1 + dy / h * L * 0.02, L * 0.012, 0); }
      c.fillStyle = '#f4dcc8'; c.fill();
    }
    c.strokeStyle = T[1]; c.lineWidth = Math.max(0.6, L * 0.045); c.lineCap = 'round'; c.beginPath();
    for (const s of [-1, 1]) { c.moveTo(L * 0.5, s * L * 0.14); c.quadraticCurveTo(L * 0.5, s * L * 0.3, L * 0.56, s * L * 0.36); }
    c.stroke();
    dots(c, L * 0.56, L * 0.38, L * 0.07 + 0.35);
  }
  // Pikaia vista dall'alto: corpo sottile che ondeggia, con una frangia di pinna
  function paintPikaia(c, L, ph, T) {
    const y = x => { const d = (L - x) / (2 * L); return L * 0.16 * d * Math.sin(ph - d * 6); };
    spine(c, L, -L, t => L * 0.11 * Math.sin(Math.PI * (0.06 + 0.9 * Math.pow(t, 0.8))) + L * 0.05, y);
    c.fillStyle = css(T[1], 0.5); c.fill();
    spine(c, L * 0.98, -L * 0.95, t => L * 0.08 * Math.sin(Math.PI * (0.06 + 0.9 * Math.pow(t, 0.8))), y);
    solid(c, css(T[0]), L, 0, 0, L, L * 0.12);
    c.strokeStyle = 'rgba(0,0,0,0.22)'; c.lineWidth = L * 0.015; c.beginPath(); // miomeri a V
    for (let i = 1; i < 14; i++) { const x = L * (0.8 - i * 0.12), h = L * 0.06; c.moveTo(x + L * 0.03, y(x) - h); c.lineTo(x, y(x)); c.lineTo(x + L * 0.03, y(x) + h); }
    c.stroke();
    dots(c, L * 0.88, L * 0.04, L * 0.025);
  }

  // =====================================================================================
  // INQUADRATURA 2, il fondale del Cambriano visto dall'alto (come nel gioco)
  // =====================================================================================
  const COL_AT = [270, 330]; // dove la colonia galleggia sul fondale
  const cambrian = (() => {
    const R = rng(23), S = 2, x = layer(W * S, H * S), p = PAL.cam.map(hex);
    x.scale(S, S);
    x.fillStyle = vgrad(x, 0, H, [css(p[1]), css(p[0])]); x.fillRect(0, 0, W, H);
    for (let i = 0; i < 420; i++) { // sedimenti
      x.fillStyle = 'rgba(' + (190 + R() * 50 | 0) + ',' + (180 + R() * 50 | 0) + ',150,' + (0.03 + R() * 0.05).toFixed(3) + ')';
      x.beginPath(); x.ellipse(R() * W, R() * H, 8 + R() * 40, 4 + R() * 12, R() * 3, 0, TAU); x.fill();
    }
    for (let i = 0; i < 14; i++) { // spugne
      const px = R() * W, py = R() * H, s = 12 + R() * 18;
      x.beginPath(); x.arc(px, py, s * 0.8, 0, TAU); x.fillStyle = 'rgba(215,170,120,0.35)'; x.fill(); gloss(x, px, py, s * 0.8, s * 0.8);
      x.fillStyle = 'rgba(0,0,0,0.35)'; x.beginPath(); x.arc(px, py, s * 0.35, 0, TAU); x.fill();
    }
    for (let i = 0; i < 10; i++) { // rocce
      const px = R() * W, py = R() * H, r = 10 + R() * 22, rot = R() * 3;
      x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.ellipse(px + r * 0.35, py + r * 0.45, r * 1.05, r * 0.75, rot, 0, TAU); x.fill();
      x.fillStyle = 'rgba(110,120,112,0.9)'; x.beginPath(); x.ellipse(px, py, r, r * 0.72, rot, 0, TAU); x.fill(); gloss(x, px, py, r, r * 0.72);
    }
    for (let i = 0; i < 4; i++) { // raggi di luce dalla superficie
      const x0 = W * (0.06 + i * 0.27), g = x.createLinearGradient(x0, 0, x0 + H * 0.3, H);
      g.addColorStop(0, 'rgba(200,240,255,0.12)'); g.addColorStop(1, 'rgba(200,240,255,0)');
      x.fillStyle = g; x.beginPath(); x.moveTo(x0, 0); x.lineTo(x0 + 50 + i * 10, 0); x.lineTo(x0 + H * 0.45 + 70, H); x.lineTo(x0 + H * 0.45 - 30, H); x.fill();
    }
    const vg = x.createRadialGradient(W / 2, H / 2, W * 0.3, W / 2, H / 2, H * 0.62); vg.addColorStop(0, css(p[0], 0)); vg.addColorStop(1, css(p[0], 0.6));
    x.fillStyle = vg; x.fillRect(0, 0, W, H);
    const bg = x.canvas;
    const trilo = Array.from({ length: 6 }, (_, i) => ({ x: [150, 400, 175, 385, 335, 160][i], y: [560, 590, 690, 700, 240, 250][i], a: [-0.3, 3.5, 0.4, 2.8, 1.9, -1.2][i], L: 22 + R() * 9, sp: 6 + R() * 5, hue: 25 + R() * 20 }));
    const tones = (h, l) => ['hsl(' + h + ',45%,' + l + '%)', 'hsl(' + h + ',45%,' + (l - 28) + '%)'];
    function body(c, px, py, a, sh, f) { // ombra sul fondale, poi il corpo
      c.save(); c.translate(px + sh, py + sh * 1.3); c.rotate(a); c.globalAlpha *= 0.3; c.filter = 'brightness(0)'; f(); c.restore();
      c.save(); c.translate(px, py); c.rotate(a); f(); c.restore();
    }
    const heroAt = t => { // la Pikaia sale dal basso e alla fine nuota verso destra, al centro
      const u = seg(t, 19.0, 23.6);
      const x0 = lerp(170, 270, u), y0 = lerp(780, 403, u) + Math.sin(u * 5) * 30 * (1 - u);
      return [x0, y0, lerp(-1.1, 0, seg(t, 21.4, 23.4))];
    };
    return function (c, t) {
      const z = zoomAt(t, 18.4, 20.6, 11, 1.6);
      const fc = [lerp(COL_AT[0], 270, seg(t, 18.4, 20.6)), lerp(COL_AT[1], 403, seg(t, 18.4, 20.6))]; // punto inquadrato
      c.save(); c.translate(270, 403); c.scale(z, z); c.translate(-fc[0], -fc[1]);
      c.drawImage(bg, 0, 0, W, H);
      // colonia di Volvox che va alla deriva
      const cx = COL_AT[0] + (t - 18.4) * 4, cy = COL_AT[1] - (t - 18.4) * 3;
      c.beginPath(); c.arc(cx, cy, 13, 0, TAU); c.fillStyle = 'rgba(127,217,154,0.25)'; c.fill(); c.strokeStyle = 'rgba(200,255,210,0.6)'; c.lineWidth = 0.6; c.stroke();
      for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + t * 0.2; ball(c, cx + Math.cos(a) * 8.5, cy + Math.sin(a) * 8.5, 2.6, '#7fd99a'); }
      ball(c, cx, cy, 3, '#6cc888');
      for (const q of trilo) {
        const d = (t - 18.4) * q.sp, px = q.x + Math.cos(q.a) * d, py = q.y + Math.sin(q.a) * d;
        body(c, px, py, q.a, 4, () => paintTrilobite(c, q.L, t * 5 + q.x, tones(q.hue, 58)));
      }
      const hp = heroAt(t);
      body(c, hp[0], hp[1], hp[2], 10, () => paintPikaia(c, 42, t * 7, [[240, 200, 170], [150, 100, 80]]));
      // Anomalocaris, il grande predatore, attraversa la scena
      const ax = lerp(760, -260, lin(t, 19.2, 24.5)), ay = lerp(250, 290, lin(t, 19.2, 24.5));
      body(c, ax, ay, Math.PI + 0.1, 18, () => paintAnomalocaris(c, 140, t * 4, ['hsl(8,80%,58%)', 'hsl(0,70%,30%)']));
      c.restore();
    };
  })();

  // =====================================================================================
  // l'animale di profilo: un unico scheletro parametrico, così ogni forma si trasforma nella successiva
  // misure in pixel del mondo; angoli in radianti verso l'alto; colori RGB
  // digi: zampe digitigrade (si cammina sulle dita, come i teropodi); tfin: frangia di pinna sulla coda (Ichthyostega)
  // =====================================================================================
  const F0 = { tl: 0, pitch: 0, hipW: 0, midW: 0, shW: 0, tailL: 0, tailW: 1, tailUp: 0, neckL: 0, neckA: 0, neckW: 0, headL: 0, headH: 0, snout: 0.5, teeth: 0, round: 0, ear: 0, hair: 0,
    hind: 0, hindW: 0, front: 0, frontW: 0, hang: 0, crouch: 0.9, legs: 0, fin: 0, dorsal: 0, pect: 0, hide: 0, digi: 0, tfin: 0, stripe: 0, spots: 0, fur: 0, whisk: 0, eyeUp: 0,
    hb: 0, mb: 0, cb: 0 }; // hb: glutei (anca più spessa sul dorso), mb: ventre, cb: petto (positivi = sporgono in avanti o in basso)
  const form = o => ({ ...F0, ...o });
  const FORMS = {
    pikaia: form({ tl: 70, hipW: 7, midW: 9, shW: 9, tailL: 70, tailW: 6, neckW: 8, headL: 20, headH: 8, hindW: 0, frontW: 0, fin: 0.45, dorsal: 0.25, col: [236, 196, 170], dark: [150, 96, 80], belly: [250, 225, 205] }),
    fish: form({ tl: 95, hipW: 22, midW: 38, shW: 37, tailL: 75, tailW: 15, neckW: 38, headL: 60, headH: 34, snout: 0.4, hindW: 10, frontW: 12, fin: 1, dorsal: 1, pect: 1, spots: 0.35, mb: 0.06,
      col: [96, 146, 196], dark: [36, 60, 104], belly: [222, 232, 238] }),
    // Tiktaalik: pesce con pinne-zampe robuste e testa piatta, nelle acque basse
    tikta: form({ tl: 108, hipW: 21, midW: 31, shW: 30, tailL: 92, tailW: 15, neckL: 4, neckW: 27, headL: 54, headH: 24, snout: 0.22, hind: 30, hindW: 13, front: 46, frontW: 17, crouch: 0.6, legs: 0.85,
      fin: 0.55, dorsal: 0.25, pect: 0.35, tfin: 0.8, spots: 0.55, eyeUp: 0.6, mb: 0.1, col: [100, 138, 132], dark: [44, 70, 70], belly: [210, 214, 186] }),
    // Ichthyostega: corpo robusto, testa larga e corta, zampe corte e divaricate, coda con la frangia della pinna
    tetra: form({ tl: 116, hipW: 21, midW: 29, shW: 27, tailL: 104, tailW: 16, tailUp: 0.04, neckL: 6, neckA: 0.1, neckW: 24, headL: 52, headH: 24, snout: 0.18, hind: 54, hindW: 17, front: 50, frontW: 16,
      crouch: 0.72, legs: 1, fin: 0.12, tfin: 1, spots: 0.8, eyeUp: 1, mb: 0.14, col: [112, 128, 72], dark: [52, 64, 34], belly: [204, 196, 140] }),
    // teropode: bacino alto, coda dritta che fa da contrappeso, collo a S, testa alta e corta, zampe digitigrade
    dino: form({ tl: 150, pitch: 0.1, hipW: 52, midW: 52, shW: 40, tailL: 285, tailW: 36, tailUp: 0.06, neckL: 72, neckA: 0.9, neckW: 29, headL: 104, headH: 44, snout: 0.38, teeth: 1, hind: 236, hindW: 50, front: 58, frontW: 12, hang: 1, crouch: 0.9, legs: 1,
      digi: 1, stripe: 1, mb: 0.14, cb: 0.1, col: [128, 126, 66], dark: [62, 60, 26], belly: [218, 200, 146] }),
    // piccolo mammifero del Cretaceo, simile a un toporagno: muso a punta, baffi, pelo, coda sottile
    mammal: form({ tl: 58, pitch: 0.04, hipW: 21, midW: 23, shW: 18, tailL: 64, tailW: 4.5, tailUp: 0.1, neckL: 9, neckA: 0.3, neckW: 15, headL: 42, headH: 15, snout: 0.95, ear: 0.55, hind: 38, hindW: 11, front: 33, frontW: 9,
      crouch: 0.82, legs: 1, digi: 0.35, fur: 1, whisk: 1, hb: -0.08, mb: 0.12, col: [146, 106, 70], dark: [80, 54, 36], belly: [222, 196, 160] }),
    ape: form({ tl: 120, pitch: 0.85, hipW: 27, midW: 31, shW: 32, tailL: 4, tailW: 4, neckL: 16, neckA: 1.0, neckW: 15, headL: 46, headH: 26, snout: 0.45, round: 0.5, ear: 0.35,
      hind: 120, hindW: 24, front: 128, frontW: 18, hang: 0.55, crouch: 0.85, legs: 1, fur: 0.6, hb: 0.08, mb: 0.14, cb: 0.04, col: [104, 76, 56], dark: [58, 40, 30], belly: [150, 116, 90] }),
    // Homo sapiens: testa circa 1/7,5 dell'altezza, spalle a 0,83, anca a 0,52, polso a 0,48 dell'altezza
    human: form({ tl: 132, pitch: 1.5708, hipW: 25, midW: 20, shW: 27, tailL: 0, tailW: 1, neckL: 30, neckA: 1.5708, neckW: 12.5, headL: 46, headH: 27, snout: 0.12, round: 1, ear: 0.25, hair: 1,
      hind: 205, hindW: 30, front: 150, frontW: 17, hang: 1, crouch: 1.05, legs: 1, hide: 1, hb: 0.24, mb: -0.04, cb: 0.14, col: [196, 140, 104], dark: [120, 80, 58], belly: [214, 164, 128] }),
  };
  const stride = F => Math.max(F.hind * 1.15, F.tl * 0.6, 1); // strada percorsa in un ciclo del passo (i tetrapodi bassi fanno passi lunghi quanto metà corpo: con passi più corti la cadenza sfarfalla)
  const rot = (v, a) => [v[0] * Math.cos(a) + v[1] * Math.sin(a), -v[0] * Math.sin(a) + v[1] * Math.cos(a)]; // a>0 ruota verso l'alto
  function catmull(P, n) { // curva morbida per i punti P [x, y, ...]: anche le larghezze seguono la spline, così il profilo non ha spigoli
    const out = [];
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      for (let k = 0; k < n; k++) {
        const u = k / n, u2 = u * u, u3 = u2 * u, f = j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * u + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * u2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * u3);
        const q = [f(0), f(1)]; for (let j = 2; j < p1.length; j++) q.push(j === 2 ? Math.max(0.3, f(j)) : f(j));
        out.push(q);
      }
    }
    out.push(P[P.length - 1].slice()); return out;
  }
  const normals = P => P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], h = Math.hypot(dx, dy) || 1; return [-dy / h, dx / h]; });
  // contorno di una linea mediana [x, y, w, wd]: w semilarghezza sul lato ventrale (a destra del verso di marcia), wd su quello dorsale; estremi arrotondati
  function tube(c, P) {
    const N = normals(P), wd = p => Math.max(0.3, p[3] === undefined ? p[2] : p[3]);
    const L = P.map((p, i) => [p[0] + N[i][0] * p[2], p[1] + N[i][1] * p[2]]), Rr = P.map((p, i) => [p[0] - N[i][0] * wd(p), p[1] - N[i][1] * wd(p)]);
    const cap = (a, b, p, q, s) => { const dx = (q[0] - p[0]) * s, dy = (q[1] - p[1]) * s, h = Math.hypot(dx, dy) || 1, ra = Math.hypot(a[0] - p[0], a[1] - p[1]) * 4 / 3, rb = Math.hypot(b[0] - p[0], b[1] - p[1]) * 4 / 3;
      c.bezierCurveTo(a[0] + dx / h * ra, a[1] + dy / h * ra, b[0] + dx / h * rb, b[1] + dy / h * rb, b[0], b[1]); };
    const n = P.length - 1;
    c.beginPath(); c.moveTo(L[0][0], L[0][1]); for (let i = 1; i <= n; i++) c.lineTo(L[i][0], L[i][1]);
    cap(L[n], Rr[n], P[n], [2 * P[n][0] - P[n - 1][0], 2 * P[n][1] - P[n - 1][1]], 1);
    for (let i = n; i >= 0; i--) c.lineTo(Rr[i][0], Rr[i][1]);
    cap(Rr[0], L[0], P[0], [2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]], 1);
    c.closePath();
  }
  // un arto come unione di dischi lungo una linea mediana morbida: ginocchia e gomiti restano tondi e il contorno non si annoda mai
  function discs(c, S, N, grow, from) {
    for (let i = Math.floor((from || 0) * S.length); i < S.length; i++) {
      const p = S[i], r = p[2] + grow; if (r < 0.3) continue;
      const x = p[0] + N[i][0] * (p[3] || 0), y = p[1] + N[i][1] * (p[3] || 0); c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU);
    }
  }
  // un gruppo di parti disegnato come un'unica figura: prima tutti i contorni (tono scuro del colore), poi i riempimenti, così le giunture restano senza linee
  function figure(c, parts, ow, lc) {
    c.fillStyle = lc; c.strokeStyle = lc; c.lineWidth = 2 * ow; c.lineJoin = 'round';
    for (const p of parts) { c.beginPath(); if (p.S) { discs(c, p.S, p.N, ow, p.from); c.fill(); } else { smooth(c, p.pts); c.fill(); c.stroke(); } }
    for (const p of parts) { c.beginPath(); if (p.S) discs(c, p.S, p.N, 0); else smooth(c, p.pts); c.fillStyle = p.fill; c.fill(); }
  }
  const limbPart = (P, n, fill, from) => { const S = catmull(P, n || 8); return { S, N: normals(S), fill, from }; };
  function ik(r, f, a, b, bend) { // ginocchio di un arto a due segmenti; bend=+1 ginocchio in avanti
    let dx = f[0] - r[0], dy = f[1] - r[1], d = Math.hypot(dx, dy);
    // estensione morbida: vicino all'arto teso la distanza si avvicina al massimo senza raggiungerlo, così il ginocchio non scatta quando l'arto si raddrizza
    const ds = (a + b) * 0.94, sf = (a + b) * 0.06, dm = Math.max(1, d < ds ? d : ds + sf * (1 - Math.exp(-(d - ds) / sf)));
    if (d > dm) { f = [r[0] + dx / d * dm, r[1] + dy / d * dm]; dx = f[0] - r[0]; dy = f[1] - r[1]; }
    const ca = clamp((a * a + dm * dm - b * b) / (2 * a * dm), -1, 1), base = Math.atan2(dy, dx), ang = base - bend * Math.acos(ca);
    return [[r[0] + Math.cos(ang) * a, r[1] + Math.sin(ang) * a], f];
  }
  // profili della testa nel riferimento del cranio (x in avanti, y verso il mento), in raggi r; stessi 13 punti per l'animale e per l'uomo, così una forma si trasforma nell'altra
  const HUMAN_HEAD = [[-0.97, 0.12], [-0.74, -0.7], [0.02, -1.0], [0.72, -0.72], [0.94, -0.22], [0.9, 0.12], [1.13, 0.42], [0.97, 0.58], [0.98, 0.8], [0.82, 1.05], [0.42, 1.02], [0.02, 0.72], [-0.6, 0.62]];
  const HAIR = [[-1.04, 0.42], [-1.07, -0.14], [-0.8, -0.82], [0.0, -1.1], [0.72, -0.88], [0.97, -0.42], [0.72, -0.52], [0.32, -0.56], [0.02, -0.3], [-0.16, 0.18], [-0.56, 0.64]];
  function animalHead(r, R, h, D) { // cranio, fronte, muso che si assottiglia fino al naso, mascella, gola
    const a5 = [lerp(0.7 * r, R, 0.78) - 0.1 * h, D - 0.95 * h], a3 = [0.7 * r, -0.88 * r];
    return [[-1.0 * r, -0.12 * r], [-0.74 * r, -0.9 * r], [0.02 * r, -r], a3, [(a3[0] + a5[0]) / 2, (a3[1] + a5[1]) / 2 - 0.05 * r], a5, [R + 0.32 * h, D - 0.12 * h],
      [R + 0.05 * h, D + 0.62 * h], [R - 0.65 * h, D + h], [lerp(0.5 * r, R, 0.45), lerp(0.95 * r, D + h, 0.5) + 0.04 * r], [0.3 * r, 0.98 * r], [-0.25 * r, 0.98 * r], [-0.72 * r, 0.72 * r]];
  }
  const LV = [-0.5, -0.866]; // luce dall'alto, un poco da sinistra
  // gradiente di volume attraverso una forma lunga: lato in luce chiaro, lato opposto in ombra, un filo di luce sul bordo illuminato
  function crossGrad(c, a, b, w, cols) {
    const ax = b[0] - a[0], ay = b[1] - a[1], h = Math.hypot(ax, ay) || 1; let n = [-ay / h, ax / h];
    if (n[0] * LV[0] + n[1] * LV[1] < 0) n = [-n[0], -n[1]];
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], g = c.createLinearGradient(m[0] - n[0] * w, m[1] - n[1] * w, m[0] + n[0] * w, m[1] + n[1] * w);
    cols.forEach(([s, col]) => g.addColorStop(s, col)); return g;
  }
  const limbCols = fc => [[0, css(shade(fc, -0.32))], [0.42, css(fc)], [0.78, css(shade(fc, 0.1))], [0.92, css(shade(fc, 0.22))], [1, css(shade(fc, 0.1))]];
  function contact(c, x, y, rx, a) { // ombra morbida sul suolo
    if (a <= 0.01 || rx < 1) return;
    c.save(); c.translate(x, y); c.scale(1, 0.2);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, 'rgba(20,14,8,' + a + ')'); g.addColorStop(0.6, 'rgba(20,14,8,' + a * 0.45 + ')'); g.addColorStop(1, 'rgba(20,14,8,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill(); c.restore();
  }
  // disegna l'animale con l'anca in (x, y) nel mondo; g(x) è il suolo, u la fase del passo in cicli (u cresce di 1 ogni stride(F) di strada), sw (0..1) quanto nuota
  // diagnostica: con probe attivo ogni creature() annota le sue articolazioni (coordinate locali e scala dello schermo), per inspect.js joints
  let probe = null, probeTag = '';
  function creature(c, F, x, y, u, sw, g, t) {
    const L = F.legs, walkK = L * (1 - sw), M = c.getTransform(), rec = probe && { tag: probeTag, k: Math.hypot(M.a, M.b), mir: M.a < 0, m: [M.a, M.b, M.c, M.d, M.e, M.f], sw, limbs: [] };
    y += walkK * F.hind * lerp(0.02, 0.035, F.round) * Math.cos(u * TAU * 2); // il bacino si alza a metà appoggio e scende a ogni passo
    const pitch = F.pitch + clamp(Math.atan2(g(x) - g(x + F.tl), F.tl), -0.8, 0.8) * walkK * (1 - Math.sin(F.pitch)); // su un pendio il corpo segue il suolo
    const d = [Math.cos(pitch), -Math.sin(pitch)], S0 = [x + d[0] * F.tl, y + d[1] * F.tl];
    const wave = k => Math.sin(t * 7 - k * 3) * sw + walkK * Math.sin(u * TAU * 2 - k * 1.2) * 0.25; // ondulazione a nuoto, coda che oscilla col passo
    const td = rot([-d[0], -d[1]], -F.tailUp), tm = [x + td[0] * F.tailL * 0.5, y + td[1] * F.tailL * 0.5 + wave(0.5) * F.tailL * 0.04];
    const tt = [x + td[0] * F.tailL, y + td[1] * F.tailL + wave(1) * F.tailL * 0.1];
    const nd = [Math.cos(F.neckA), -Math.sin(F.neckA)], N0 = [S0[0] + nd[0] * F.neckL, S0[1] + nd[1] * F.neckL];
    const nm = [(S0[0] + N0[0]) / 2 - nd[1] * F.neckL * 0.12 * F.digi, (S0[1] + N0[1]) / 2 + nd[0] * F.neckL * 0.12 * F.digi]; // collo a S del teropode
    const mid = [(x + S0[0]) / 2, (y + S0[1]) / 2], tw = F.tailW * 0.6 + 1, nw = (F.shW + F.neckW) / 2;
    const jw = lerp(F.neckW, F.headH * 0.8, F.legs * (1 - F.round)); // il collo dei quadrupedi arriva al cranio con la sua stessa altezza: nessun gradino tra collo e testa
    // linea mediana dalla punta della coda al collo, con il ventre e il dorso che possono sporgere in modo diverso
    const body = catmull([[tt[0], tt[1], 1.5, 1.5], [tm[0], tm[1], tw, tw], [x, y, F.hipW * (1 - F.hb), F.hipW * (1 + F.hb)], [mid[0], mid[1], F.midW * (1 + F.mb), F.midW * (1 - F.mb)],
      [S0[0], S0[1], F.shW * (1 + F.cb), F.shW * (1 - F.cb)], [nm[0], nm[1], nw, nw], [N0[0], N0[1], jw, jw]], 12);
    const col = css(F.col), dark = css(F.dark), nearCol = shade(F.col, -0.06), farCol = mix(shade(F.col, -0.34), F.dark, 0.15);
    const ow = clamp(F.tl * 0.011, 0.9, 2.4), lc = css(shade(F.dark, -0.45), 0.78); // contorno sottile, nel tono scuro dell'animale
    const C = stride(F);
    // ombra del corpo sul suolo
    if (walkK > 0.02) { const sx = x + d[0] * F.tl * 0.45; contact(c, sx, g(sx) + 2, Math.max(F.tl * Math.abs(d[0]) * 0.9 + F.hind * 0.45, F.hipW * 2.2), 0.26 * walkK); }
    // arti: posteriori (gambe) e anteriori (zampe o braccia che pendono)
    // camminata: in appoggio il piede resta fermo sul suolo mentre il corpo avanza (niente scivolamento), in volo si alza e torna avanti con un arco
    const limb = (root, len, wid, uu, front, far, draw) => {
      if (len * L < 2) { if (rec) rec.limbs.push(null); return null; }
      uu = ((uu % 1) + 1) % 1;
      const D = 0.6, s = D * C / 2, dg = front ? 0 : F.digi, ph = uu * TAU, sv = uu < D ? 0 : (uu - D) / (1 - D), hop = Math.sin(Math.PI * sv) ** 2;
      // in volo il piede parte e arriva con la stessa velocità che ha in appoggio rispetto al corpo (fermo nel mondo): niente scatti al distacco e all'appoggio
      const m = -2 * s * (1 - D) / D, sv2 = sv * sv, sv3 = sv2 * sv;
      let off, lift;
      if (uu < D) { off = s - 2 * s * uu / D; lift = 0; } else { off = s * (-4 * sv3 + 6 * sv2 - 1) + m * (2 * sv3 - 3 * sv2 + sv); lift = hop * len * 0.16; }
      const fx = root[0] + off + (front ? 0 : len * 0.04);
      const walk = [fx, g(fx) - lift];
      const paddle = front ? [root[0] + len * 0.15 * L + Math.cos(ph) * len * 0.3, root[1] + len * 0.8 * L + Math.sin(ph) * len * 0.12] : [root[0] - len * 0.5 * L + Math.cos(ph) * len * 0.2, root[1] + len * 0.6 * L + Math.sin(ph) * len * 0.2]; // a nuoto le zampe-pinne remano e puntellano il fondale
      const swing = Math.cos(ph) * 0.42, arm = [root[0] + Math.sin(swing) * len * 0.92, root[1] + Math.cos(swing) * len * 0.92];
      let f = [lerp(walk[0], paddle[0], sw), lerp(walk[1], paddle[1], sw)];
      const isArm = front ? F.hang : 0;
      if (front) f = [lerp(f[0], arm[0], F.hang), lerp(f[1], arm[1], F.hang)];
      const fl = len * lerp(0.26, 0.1, isArm) * L; // piede o mano
      const mt = len * 0.3 * dg * L, mta = 1.15 + 0.35 * hop;
      const ankH = lerp(wid * 0.8, 0, isArm) * (1 - dg) * L; // la caviglia cresce con l'arto: un arto appena spuntato non punta verso l'alto
      const a = len * lerp(0.5, 0.37, dg) * L, b = len * lerp(0.5, 0.4, dg) * L;
      // in volo la caviglia resta sotto l'attacco dell'arto di almeno 0,4 della sua lunghezza (massimo morbido, pesato dall'arco del passo):
      // un piede che si alza fino all'anca farebbe ribaltare il ginocchio; in appoggio il piede resta sul suolo
      const ay = f[1] - Math.sin(mta) * mt - ankH, ymin = root[1] + 0.4 * (a + b), sk2 = 0.12 * (a + b), ylo = (ay + ymin + Math.sqrt((ay - ymin) ** 2 + sk2 * sk2)) / 2;
      const ax = f[0] - Math.cos(mta) * mt - fl * 0.3 * (1 - dg) * (1 - isArm), ank = [ax, lerp(ay, ylo, Math.sin(Math.PI * sv))];
      const [k, e] = ik(root, ank, a, b, front ? -1 : 1);
      const fT = f; f = [f[0] + e[0] - ax, f[1] + e[1] - ay]; // la caviglia non arriva al bersaglio: il piede la segue invece di allungarsi
      if (rec) rec.limbs.push({ front, far, root, k, e, ank, ank0: [ax, ay], f, fT, gf: g(f[0]), lift, stance: uu < D && (front ? F.hang : 0) < 0.5, len: a + b });
      if (!draw) return e;
      const fc = far ? farCol : nearCol, w = wid * L, M = (p, q, v) => [lerp(p[0], q[0], v), lerp(p[1], q[1], v)];
      if (isArm < 0.5) contact(c, f[0] + fl * 0.25, g(f[0]) + 1, fl * 0.9 + w * 1.5, 0.3 * (1 - sw) * (1 - clamp(lift / (len * 0.12))));
      // linea mediana anca, coscia, ginocchio, polpaccio, caviglia, metatarso, piede: larghezze (in semilarghezze dell'arto) e sporgenze dei muscoli
      const wa = clamp(dg * 3), wArm = isArm, pos = [root, M(root, k, 0.42), M(root, k, 0.84), k, M(k, e, 0.3), M(k, e, 0.78), e, M(e, f, 0.5), f];
      const PL = [[1.34, 0.1], [1.28, -0.05], [0.92, 0], [0.78, 0], [0.92, 0.18], [0.6, 0.04], [0.5, 0], [0.42, 0], [0.36, 0]];
      const AR = [[1.45, -0.04], [1.18, -0.1], [0.88, 0], [0.82, 0], [0.98, 0.1], [0.66, 0], [0.58, 0], [0.5, 0], [0.45, 0]];
      const DG = [[1.65, 0.2], [1.72, 0.08], [1.0, 0], [0.6, 0], [0.7, 0.24], [0.38, 0.04], [0.3, 0], [0.25, 0], [0.24, 0]];
      const P = pos.map((p, i) => { const q = [lerp(lerp(PL[i][0], AR[i][0], wArm), DG[i][0], wa), lerp(lerp(PL[i][1], AR[i][1], wArm), DG[i][1], wa)]; return [p[0], p[1], Math.max(0.5, q[0] * w), q[1] * w]; });
      const parts = [limbPart(P, 8, crossGrad(c, root, e, w * 1.45, limbCols(fc)), far ? 0 : 0.14)];
      const gy = Math.min(f[1], g(f[0]) - lift);
      if (dg > 0.05) { // dita: due in avanti e lo sperone indietro, tubi che si assottigliano, con gli artigli
        const tl2 = len * 0.13 * dg * L, tc = css(shade(fc, -0.04));
        for (const [tx, ty, bow] of [[f[0] + tl2, gy + 1, 1], [f[0] + tl2 * 0.75, gy - w * 0.2, 0.7], [f[0] - tl2 * 0.35, gy, 0.4]]) {
          const m = [lerp(f[0], tx, 0.5), lerp(f[1], ty, 0.5) - Math.abs(tx - f[0]) * 0.12 * bow];
          parts.push(limbPart([[f[0], f[1], w * 0.24, 0], [m[0], m[1], w * 0.17, 0], [tx, ty, w * 0.1, 0]], 5, tc));
          const cl = Math.sign(tx - f[0]) || 1;
          parts.push(limbPart([[tx, ty, w * 0.1, 0], [tx + cl * w * 0.22, ty + w * 0.06, w * 0.06, 0], [tx + cl * w * 0.38, ty + w * 0.16, w * 0.015, 0]], 4, '#3a3024'));
        }
      }
      const hs = clamp((isArm - 0.3) / 0.4), fs = (1 - hs) * (1 - wa);
      if (fs > 0.03) { // piede piatto: tallone, arco, pianta, dita; in volo la punta scende un poco
        const ys = Math.min(f[1], e[1] + ankH + w * 0.3), fh = Math.max(w * 0.6, ys - e[1]), q = fl * fs, fa = 0.3 * hop;
        const pts = [[-0.45 * w, -0.1 * w], [-0.2 * q - 0.22 * w, fh * 0.55], [-0.12 * q, fh], [0.35 * q, fh * 0.94], [0.62 * q, fh], [0.86 * q, fh * 0.86], [0.74 * q, fh * 0.56], [0.32 * q, fh * 0.26], [0.42 * w, 0.06 * w]]
          .map(([px, py]) => [e[0] + px * Math.cos(fa) - py * Math.sin(fa), e[1] + px * Math.sin(fa) + py * Math.cos(fa)]);
        parts.push({ pts, fill: vgrad(c, e[1], ys, [css(shade(fc, 0.06)), css(shade(fc, -0.12))]) });
        if (F.tfin > 0.3 && isArm < 0.5) for (let j = 0; j < 4; j++) { // dita divaricate dei primi tetrapodi
          const bx = pts[5][0] - q * (0.24 - j * 0.07), by = pts[5][1] - fh * 0.1, tx = bx + q * (0.22 + j * 0.03), ty = Math.min(f[1], ys) + 0.5 - j * 0.4;
          parts.push(limbPart([[bx, by, w * 0.2, 0], [lerp(bx, tx, 0.5), lerp(by, ty, 0.5) - 1, w * 0.15, 0], [tx, ty, w * 0.1, 0]], 4, css(shade(fc, -0.08))));
        }
      }
      if (hs > 0.03) { // mano morbida: palmo, dita raccolte, pollice in avanti; artigli nei teropodi
        const v = [e[0] - k[0], e[1] - k[1]], vh = Math.hypot(v[0], v[1]) || 1, ca = 0.15, ax = [v[0] / vh * Math.cos(ca) - v[1] / vh * Math.sin(ca), v[0] / vh * Math.sin(ca) + v[1] / vh * Math.cos(ca)], nn = [-ax[1], ax[0]];
        const hl = len * 0.29 * L * hs, hw = w * 0.62 * Math.max(0.4, hs), H2 = (p, q2) => [e[0] + ax[0] * p + nn[0] * q2, e[1] + ax[1] * p + nn[1] * q2];
        const pts = [[0, 0.95], [0.32, 1.15], [0.74, 0.95], [1.0, 0.25], [0.9, -0.55], [0.6, -0.85], [0.44, -1.45], [0.2, -1.2], [0, -0.95]].map(([p, q2]) => H2(p * hl, q2 * hw));
        parts.push({ pts, fill: crossGrad(c, e, H2(hl, 0), hw * 1.6, limbCols(shade(fc, -0.03))) });
        if (F.teeth > 0.5) for (const j of [-0.5, 0.4]) { const p0 = H2(hl * 0.9, j * hw), p1 = H2(hl * 1.35, j * hw - hw * 0.5); parts.push(limbPart([[p0[0], p0[1], hw * 0.28, 0], [lerp(p0[0], p1[0], 0.55), lerp(p0[1], p1[1], 0.55), hw * 0.16, 0], [p1[0], p1[1], hw * 0.03, 0]], 4, '#3a3024')); }
      }
      figure(c, parts, ow * (far ? 0.9 : 1), lc);
      return e;
    };
    const hipR = [x, y + F.hipW * 0.35], shR = [S0[0], S0[1] + F.shW * 0.35 * (1 - F.hang)];
    limb(hipR, F.hind, F.hindW / 2, u + 0.5, false, true, true);
    limb(shR, F.front, F.frontW / 2, u + 0.25 - 0.25 * F.hang, true, true, true);
    const edgeFin = () => { c.strokeStyle = lc; c.lineWidth = ow * 1.3; c.lineJoin = 'round'; c.stroke(); };
    // pinna caudale biforcuta
    if (F.fin > 0.02) {
      const a = Math.atan2(tt[1] - tm[1], tt[0] - tm[0]), s = F.fin * F.tailW * 3.2;
      c.save(); c.translate(tt[0], tt[1]); c.rotate(a);
      c.beginPath(); c.moveTo(-s * 0.3, -s * 0.15); c.quadraticCurveTo(s * 0.4, -s * 0.3, s * 0.9, -s * 1.1 - wave(1.2) * s * 0.15); c.quadraticCurveTo(s * 0.55, -s * 0.2, s * 0.6, 0);
      c.quadraticCurveTo(s * 0.55, s * 0.2, s * 0.9, s * 1.1 - wave(1.2) * s * 0.15); c.quadraticCurveTo(s * 0.4, s * 0.3, -s * 0.3, s * 0.15); c.closePath();
      c.fillStyle = vgrad(c, -s, s, [css(shade(F.dark, 0.15)), dark]); c.fill(); edgeFin(); c.restore();
    }
    if (F.tfin > 0.02) { // frangia di pinna lungo la coda, sopra e sotto
      const n = 19, fr = body.slice(0, n).map((p, i) => { const e2 = F.tfin * F.tailW * 0.95 * Math.sin(Math.PI * Math.pow(i / (n - 1), 0.8)); return [p[0], p[1], p[2] + e2, p[3] + e2]; });
      tube(c, fr); c.fillStyle = css(F.dark, 0.8); c.fill(); edgeFin();
      c.save(); tube(c, fr); c.clip(); c.strokeStyle = css(shade(F.dark, 0.3), 0.5); c.lineWidth = 1; c.lineCap = 'round'; c.beginPath();
      const nn = normals(fr); for (let i = 1; i < n - 1; i++) for (const sg of [-1, 1]) { const p = fr[i]; c.moveTo(p[0] + nn[i][0] * sg * p[2] * 0.4, p[1] + nn[i][1] * sg * p[2] * 0.4); c.quadraticCurveTo(p[0] + nn[i][0] * sg * p[2] * 0.8 - 1, p[1] + nn[i][1] * sg * p[2] * 0.8, p[0] + nn[i][0] * sg * p[2] - 3, p[1] + nn[i][1] * sg * p[2]); }
      c.stroke(); c.restore();
    }
    if (F.dorsal > 0.02) { // pinna dorsale
      const m = [mid[0], mid[1] - F.midW * 0.9], h = F.midW * 0.9 * F.dorsal;
      c.beginPath(); c.moveTo(m[0] + F.tl * 0.25, m[1] + 6); c.quadraticCurveTo(m[0], m[1] - h * 0.6, m[0] - F.tl * 0.3, m[1] - h); c.quadraticCurveTo(m[0] - F.tl * 0.2, m[1], m[0] - F.tl * 0.45, m[1] + 8); c.closePath();
      c.fillStyle = dark; c.fill(); edgeFin();
    }
    // testa: un solo contorno morbido dal cranio al muso (animale) o al naso e al mento (uomo), orientata come il collo
    const ha = lerp(Math.min(F.neckA, 0.25) * 0.4, 0, F.round) - F.teeth * 0.12 + walkK * 0.03 * Math.sin(u * TAU * 2 + 0.6), hd = [Math.cos(ha), -Math.sin(ha)], dn = [-hd[1], hd[0]];
    const sk = [N0[0] + hd[0] * F.headH * 0.55, N0[1] + hd[1] * F.headH * 0.55 - F.round * F.headH * 0.4];
    const reach = lerp(F.headL - F.headH * 0.55, F.headH * 0.72, F.round); // un cranio rotondo ha solo naso e mento
    const r0 = F.headH, tipW = Math.max(3, F.headH * lerp(2 * (1 - F.snout * 0.75), 0.55, F.round)), tipDy = F.headH * lerp(0.25 - F.teeth * 0.15, 0.3, F.round);
    const HP = (px, py) => [sk[0] + hd[0] * px + dn[0] * py, sk[1] + hd[1] * px + dn[1] * py];
    const tip = HP(reach, tipDy);
    const AH = animalHead(r0, reach, tipW / 2, tipDy), headPts = AH.map((p, i) => HP(lerp(p[0], HUMAN_HEAD[i][0] * r0, F.round), lerp(p[1], HUMAN_HEAD[i][1] * r0, F.round)));
    const headPath = () => { c.beginPath(); smooth(c, headPts); };
    if (rec) Object.assign(rec, { hip: [x, y], C, pitch, S0, N0, sk, ha, headPts, neckW: F.neckW, headH: F.headH, tl: F.tl });
    // contorni di testa e corpo prima dei riempimenti: la testa si fonde col collo senza linee
    c.lineJoin = 'round'; c.strokeStyle = lc; c.lineWidth = ow * 2; headPath(); c.stroke();
    tube(c, body); c.stroke();
    // corpo: dorso scuro, fianchi, ventre chiaro; poi volume (luce sul dorso, ombra sotto il ventre)
    const bw = Math.max(F.hipW, F.midW, F.shW) * 1.15;
    c.fillStyle = crossGrad(c, [x, y], S0, bw, [[0, css(F.belly)], [0.55, col], [1, css(shade(F.col, -0.22))]]); c.fill();
    if (F.stripe + F.spots + F.fur > 0.02) { // disegno della pelle: strisce sul dorso, macchie, pelo
      const Nn = normals(body);
      c.save(); tube(c, body); c.clip();
      if (F.stripe > 0.02) {
        c.strokeStyle = css(F.dark, 0.4 * F.stripe); c.lineCap = 'round'; c.lineWidth = Math.max(2, F.hipW * 0.2); c.beginPath();
        for (let i = 9; i < body.length - 9; i += 4) { const p = body[i], q = Nn[i], s2 = p[3]; c.moveTo(p[0] - q[0] * s2 * 1.1, p[1] - q[1] * s2 * 1.1); c.quadraticCurveTo(p[0] - q[0] * s2 * 0.6 + 4, p[1] - q[1] * s2 * 0.6, p[0] - q[0] * s2 * 0.2 + 3, p[1] - q[1] * s2 * 0.2); }
        c.stroke();
      }
      if (F.spots > 0.02) {
        c.fillStyle = css(F.dark, 0.38 * F.spots); c.beginPath();
        for (let i = 4; i < body.length - 4; i += 3) { const p = body[i], q = Nn[i], k = Math.sin(i * 2.3) * 0.55 - 0.25, r = Math.max(1, p[2] * 0.16); c.moveTo(p[0] - q[0] * p[2] * k + r * 1.3, p[1] - q[1] * p[2] * k); c.ellipse(p[0] - q[0] * p[2] * k, p[1] - q[1] * p[2] * k, r * 1.3, r, Math.atan2(q[0], -q[1]), 0, TAU); }
        c.fill();
      }
      if (F.fur > 0.02) {
        c.strokeStyle = css(shade(F.col, -0.3), 0.32 * F.fur); c.lineWidth = 1; c.lineCap = 'round'; c.beginPath();
        for (let i = 13; i < body.length - 3; i++) { const p = body[i], q = Nn[i], k = 0.92 - 0.2 * ((i * 0.618) % 1), s2 = p[3]; c.moveTo(p[0] - q[0] * s2 * k, p[1] - q[1] * s2 * k); c.quadraticCurveTo(p[0] - q[0] * s2 * (k - 0.06) - 3, p[1] - q[1] * s2 * (k - 0.06), p[0] - q[0] * s2 * (k - 0.14) - 5, p[1] - q[1] * s2 * (k - 0.14)); }
        c.stroke();
      }
      c.restore();
    }
    tube(c, body);
    c.fillStyle = crossGrad(c, [x, y], S0, bw, [[0, 'rgba(0,0,0,0.3)'], [0.3, 'rgba(0,0,0,0.05)'], [0.55, 'rgba(0,0,0,0)'], [0.84, 'rgba(255,250,235,0.06)'], [0.95, 'rgba(255,250,235,0.26)'], [1, 'rgba(255,250,235,0.1)']]); c.fill();
    // testa
    headPath();
    c.fillStyle = crossGrad(c, HP(-r0, 0), HP(reach, 0), r0 * 1.1, [[0, css(F.belly)], [0.5, col], [0.9, css(shade(F.col, -0.12))], [1, css(shade(F.col, 0.12))]]); c.fill();
    c.fillStyle = crossGrad(c, HP(-r0, 0), HP(reach, 0), r0 * 1.1, [[0, 'rgba(0,0,0,0.22)'], [0.4, 'rgba(0,0,0,0)'], [0.85, 'rgba(255,250,235,0.05)'], [0.96, 'rgba(255,250,235,0.22)'], [1, 'rgba(255,250,235,0.08)']]); c.fill();
    if (F.stripe > 0.02 || F.spots > 0.3) { c.save(); headPath(); c.clip(); c.fillStyle = css(F.dark, 0.28 * Math.max(F.stripe, F.spots)); c.beginPath(); const hc = HP(reach * 0.3, -r0 * 0.9); c.ellipse(hc[0], hc[1], reach * 0.8, r0 * 0.35, -ha, 0, TAU); c.fill(); c.restore(); }
    if (F.hair > 0.02) { // capelli: una massa morbida sul cranio, con qualche ciocca
      const hp = HAIR.map(([px, py]) => HP(px * r0, py * r0));
      c.save(); c.globalAlpha *= F.hair; c.beginPath(); smooth(c, hp);
      c.fillStyle = crossGrad(c, HP(-r0, 0), HP(r0, 0), r0, [[0, '#1c120c'], [0.6, '#2e1e14'], [1, '#4a3222']]); c.fill(); c.strokeStyle = 'rgba(20,12,8,0.7)'; c.lineWidth = ow; c.stroke();
      c.strokeStyle = 'rgba(110,80,60,0.45)'; c.lineWidth = Math.max(0.8, r0 * 0.05); c.lineCap = 'round'; c.beginPath();
      for (const [a0, a1] of [[[-0.7, -0.55], [0.4, -0.85]], [[-0.85, -0.1], [-0.2, -0.75]], [[-0.9, 0.3], [-0.55, -0.4]]]) { const p = HP(a0[0] * r0, a0[1] * r0), q = HP(a1[0] * r0, a1[1] * r0), m = HP((a0[0] + a1[0]) / 2 * r0, ((a0[1] + a1[1]) / 2 - 0.12) * r0); c.moveTo(p[0], p[1]); c.quadraticCurveTo(m[0], m[1], q[0], q[1]); }
      c.stroke(); c.restore();
    }
    if (F.teeth > 0.02) { // bocca e denti solo nella metà anteriore, come un teropode e non un coccodrillo
      const j0 = [lerp(sk[0], tip[0], 0.12) + dn[0] * F.headH * 0.45, lerp(sk[1], tip[1], 0.12) + dn[1] * F.headH * 0.45], j1 = [tip[0] - tipW * 0.25, tip[1] + tipW * 0.18];
      c.strokeStyle = css(shade(F.dark, -0.2)); c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(j0[0], j0[1]); c.quadraticCurveTo(lerp(j0[0], j1[0], 0.5), lerp(j0[1], j1[1], 0.5) + F.headH * 0.12, j1[0], j1[1]); c.stroke();
      c.fillStyle = '#f2e8cc'; c.beginPath();
      for (let i = 0; i < 5; i++) { const v = 0.45 + i * 0.12, px = lerp(j0[0], j1[0], v), py = lerp(j0[1], j1[1], v) + Math.sin(v * Math.PI) * F.headH * 0.06; c.moveTo(px - 1.6, py); c.quadraticCurveTo(px - 0.6, py + 3, px + 0.8, py + 6.5); c.quadraticCurveTo(px + 1.2, py + 2.5, px + 1.8, py); c.closePath(); }
      c.fill();
      c.fillStyle = dark; c.beginPath(); c.ellipse(tip[0] - tipW * 0.2, tip[1] - tipW * 0.3, 2.6, 1.6, -ha - 0.3, 0, TAU); c.fill(); // narice
    }
    if (F.ear > 0.02) {
      const ep = HP(lerp(-0.45, -0.08, F.round) * r0, lerp(-0.75, 0.12, F.round) * r0), erx = r0 * lerp(0.32 * F.ear, 0.2, F.round) + 1, ery = r0 * lerp(0.5 * F.ear, 0.3, F.round) + 1;
      c.beginPath(); c.ellipse(ep[0], ep[1], erx, ery, -0.5 * (1 - F.round) - ha, 0, TAU); c.fillStyle = css(shade(F.col, -0.1)); c.fill(); c.strokeStyle = lc; c.lineWidth = ow; c.stroke();
      c.beginPath(); c.ellipse(ep[0] + erx * 0.1, ep[1] + ery * 0.05, erx * 0.5, ery * 0.6, -0.5 * (1 - F.round) - ha, 0, TAU); c.fillStyle = F.fur > 0.5 ? 'rgba(230,150,140,0.8)' : css(shade(F.col, -0.25), 0.6); c.fill();
    }
    if (F.headL > 30 && F.teeth < 0.5 && F.round < 0.5 && F.legs < 0.5) { c.strokeStyle = css(F.dark, 0.45); c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); const oc = HP(-r0 * 0.2, 0); c.arc(oc[0], oc[1], r0 * 0.8, -0.9 - ha, 0.9 - ha); c.stroke(); } // opercolo
    if (F.whisk > 0.02) { // naso rosa e baffi
      c.fillStyle = css([226, 140, 140], F.whisk); c.beginPath(); c.arc(tip[0] + 1, tip[1] - 1, Math.max(2, tipW * 0.55), 0, TAU); c.fill();
      c.strokeStyle = 'rgba(40,30,24,' + 0.55 * F.whisk + ')'; c.lineWidth = 0.8; c.beginPath();
      for (let j = -1; j <= 1; j++) { c.moveTo(tip[0] - 4, tip[1]); c.quadraticCurveTo(tip[0] + 4, tip[1] + j * 5, tip[0] + 14, tip[1] - 2 + j * 7); c.moveTo(tip[0] - 4, tip[1]); c.quadraticCurveTo(tip[0] - 7, tip[1] + 1 + j * 3, tip[0] - 12, tip[1] + 2 + j * 6); }
      c.stroke();
    }
    if (F.round > 0.5) { // sopracciglio e bocca dell'uomo
      const k2 = (F.round - 0.5) * 2, b0 = HP(0.52 * r0, -0.12 * r0), b1 = HP(0.86 * r0, -0.1 * r0), bm = HP(0.7 * r0, -0.2 * r0), m0 = HP(0.72 * r0, 0.72 * r0), m1 = HP(0.94 * r0, 0.7 * r0), mm = HP(0.84 * r0, 0.75 * r0);
      c.strokeStyle = css([40, 24, 16], 0.75 * k2); c.lineCap = 'round'; c.lineWidth = Math.max(1, r0 * 0.07); c.beginPath(); c.moveTo(b0[0], b0[1]); c.quadraticCurveTo(bm[0], bm[1], b1[0], b1[1]); c.stroke();
      c.strokeStyle = css(shade(F.col, -0.4), 0.7 * k2); c.lineWidth = Math.max(0.8, r0 * 0.045); c.beginPath(); c.moveTo(m0[0], m0[1]); c.quadraticCurveTo(mm[0], mm[1], m1[0], m1[1]); c.stroke();
    }
    const er = Math.max(2.2, F.headH * lerp(lerp(0.13, 0.11, F.whisk), 0.085, F.round)), eye = HP(F.headH * lerp(0.35 + F.whisk * 0.3, 0.62, F.round), -F.headH * lerp(lerp(0.35, 0.62, F.eyeUp), 0.02, F.round)), ex = eye[0], ey = eye[1];
    if (F.teeth > 0.02) { c.strokeStyle = css(shade(F.dark, -0.2)); c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(ex - er * 2, ey - er * 1.4); c.quadraticCurveTo(ex, ey - er * 2.3, ex + er * 2.2, ey - er * 1.3); c.stroke(); } // arcata sopra l'occhio
    c.fillStyle = '#140c08'; c.beginPath(); c.ellipse(ex, ey, er * lerp(1, 1.15, F.round), er * lerp(1, 0.8, F.round), -ha, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.arc(ex + er * 0.3, ey - er * 0.35, er * 0.38, 0, TAU); c.fill();
    // arti sul lato visibile, il perizoma di pelle sopra la gamba, poi il braccio e le pinne pettorali
    limb(hipR, F.hind, F.hindW / 2, u, false, false, true);
    if (F.hide > 0.02) { // pelle di animale avvolta sui fianchi: orlo irregolare, pieghe morbide, laccio in vita
      const h = F.hipW, sv = Math.sin(u * TAU * 2) * 0.06, dv = [d[1], -d[0]], Q = (sAlong, sSide) => [x + d[0] * sAlong * h - dv[0] * sSide * h, y + d[1] * sAlong * h - dv[1] * sSide * h];
      const pts = [[0.55, -1.12], [0.6, 0.84], [-0.1, 0.9], [-1.15, 1.06 + sv], [-1.5, 1.0 + sv], [-1.38, 0.55], [-1.62, 0.05 + sv], [-1.5, -0.4], [-1.75, -0.9 - sv], [-1.3, -1.32 - sv], [-0.2, -1.36]].map(([a2, b2]) => Q(a2, b2));
      c.save(); c.globalAlpha *= F.hide; c.beginPath(); smooth(c, pts);
      c.fillStyle = crossGrad(c, Q(0, 1), Q(0, -1), h * 1.4, [[0, '#4e3220'], [0.5, '#7a5232'], [0.9, '#9a6c44'], [1, '#86603c']]); c.fill(); c.strokeStyle = 'rgba(40,24,14,0.8)'; c.lineWidth = ow * 1.4; c.stroke();
      c.strokeStyle = 'rgba(50,30,18,0.5)'; c.lineWidth = Math.max(1, h * 0.06); c.lineCap = 'round'; c.beginPath();
      for (const [s0, s1, k3] of [[0.2, -1.35, 0.55], [0.1, -1.55, -0.6]]) { const p = Q(s0, k3 * 1.6), q = Q(s1, k3 * 1.4 + 0.1), m = Q((s0 + s1) / 2, k3 * 1.5 + 0.2); c.moveTo(p[0], p[1]); c.quadraticCurveTo(m[0], m[1], q[0], q[1]); }
      c.stroke();
      c.strokeStyle = '#3a2416'; c.lineWidth = Math.max(1.5, h * 0.1); c.beginPath(); const w0 = Q(0.5, -1.3), w1 = Q(0.54, 1.0), wm = Q(0.62, -0.1); c.moveTo(w0[0], w0[1]); c.quadraticCurveTo(wm[0], wm[1], w1[0], w1[1]); c.stroke();
      c.restore();
    }
    const hand = limb(shR, F.front, F.frontW / 2, u + 0.75 - 0.25 * F.hang, true, false, true);
    if (rec) probe.push(rec);
    if (F.pect > 0.02) { // la pinna pettorale: nei pesci dalla spalla, nei Tiktaalik in fondo alla zampa (pinna lobata)
      const base = [S0[0] - F.shW * 0.1, S0[1] + F.shW * 0.45], q0 = hand ? [lerp(base[0], hand[0], L), lerp(base[1], hand[1], L)] : base, s = F.shW * 1.2 * F.pect, a = 2.5 + 0.25 * Math.sin(t * 5);
      const tipP = [q0[0] + Math.cos(a) * s, q0[1] + Math.sin(a) * s * 0.6 + s * 0.3];
      c.beginPath(); smooth(c, [[q0[0] + 6, q0[1] - 4], [lerp(q0[0], tipP[0], 0.5), lerp(q0[1], tipP[1], 0.5) - s * 0.12], tipP, [lerp(q0[0], tipP[0], 0.45) + s * 0.08, lerp(q0[1], tipP[1], 0.45) + s * 0.1], [q0[0] + 8, q0[1] + 5]]);
      c.fillStyle = vgrad(c, q0[1] - 5, tipP[1], [css(shade(F.dark, 0.2)), dark]); c.fill(); edgeFin();
    }
  }

  // =====================================================================================
  // INQUADRATURA 3, di profilo: dal mare alla terraferma, ai dinosauri, all'asteroide, all'uomo, alla città
  // il paesaggio è una lunga striscia: più a destra si va, più si avanza nel tempo
  // =====================================================================================
  const side = (() => {
    const R = rng(37);
    const ground = x => {
      if (x < 500) return 640;
      if (x < 1300) return lerp(640, 60, eio((x - 500) / 800));
      if (x < 1560) return lerp(60, -50, eio((x - 1300) / 260));
      return -50 - 16 * Math.sin((x - 1560) / 210) - 7 * (Math.sin(x / 97 + 1) - Math.sin(1560 / 97 + 1) * (1 - eio((x - 1560) / 240))); // nessun gradino all'attacco con la salita
    };
    // colori del paesaggio per zona (x del mondo): cielo alto, cielo basso, colline, suolo, erba
    const ZONES = [
      [1300, { s0: [120, 176, 186], s1: [222, 232, 200], hill: [86, 120, 104], gr: [70, 66, 44], top: [92, 124, 60] }],
      [1900, { s0: [120, 176, 186], s1: [222, 232, 200], hill: [86, 120, 104], gr: [70, 66, 44], top: [92, 124, 60] }],
      [2250, { s0: [236, 160, 90], s1: [255, 224, 160], hill: [150, 104, 70], gr: [112, 82, 48], top: [110, 124, 50] }],
      [2560, { s0: [236, 160, 90], s1: [255, 224, 160], hill: [150, 104, 70], gr: [112, 82, 48], top: [110, 124, 50] }],
      [2800, { s0: [150, 128, 118], s1: [200, 170, 140], hill: [110, 96, 86], gr: [96, 84, 70], top: [120, 116, 80] }],
      [3050, { s0: [100, 168, 220], s1: [250, 222, 170], hill: [170, 150, 100], gr: [150, 116, 66], top: [196, 170, 90] }],
      [9000, { s0: [100, 168, 220], s1: [250, 222, 170], hill: [170, 150, 100], gr: [150, 116, 66], top: [196, 170, 90] }],
    ];
    const zone = x => { let i = 0; while (i < ZONES.length - 2 && x > ZONES[i + 1][0]) i++; return blend(ZONES[i][1], ZONES[i + 1][1], clamp((x - ZONES[i][0]) / (ZONES[i + 1][0] - ZONES[i][0]))); };
    const plants = [];
    for (let x = 80; x < 1260; x += 50 + R() * 70) plants.push({ x, k: 'kelp', h: 120 + R() * 180, ph: R() * TAU });
    for (let x = 1350; x < 3900; x += 55 + R() * 80) {
      const r = R(), k = x < 2000 ? (r < 0.6 ? 'horsetail' : 'fern') : x < 2620 ? (r < 0.35 ? 'conifer' : r < 0.7 ? 'cycad' : 'fern') : x < 2900 ? 'stump' : (r < 0.25 && Math.abs(x - 3380) > 750 ? 'acacia' : 'grass');
      plants.push({ x, k, h: k === 'conifer' ? 620 + R() * 320 : k === 'acacia' ? 900 + R() * 400 : k === 'horsetail' ? 70 + R() * 70 : 40 + R() * 40, ph: R() * TAU, back: R() < 0.5 });
    }
    const rocks = Array.from({ length: 26 }, () => ({ x: R() * 1350, r: 8 + R() * 22 }));
    const hills = (k, amp) => x => amp * (0.6 + 0.4 * Math.sin(x * 0.004 * k + k) + 0.3 * Math.sin(x * 0.011 * k + 2 * k));
    const far = hills(1, 220), mid = hills(1.7, 120);
    const ash = Array.from({ length: 90 }, () => ({ x: R() * W, y: R() * H, s: 1 + R() * 2.5, v: 30 + R() * 50 }));
    // il villaggio e la città, in scala con gli umani (un umano è alto circa 400 unità, cioè 240 unità al metro):
    // tende di pelli di 2 m, case di mattoni di 3-4 m, palazzi e torri da 10 a 25 m che crescono dal centro verso i bordi
    const CITY_X = 3380, cityT = (x, base, spread) => base + Math.abs(x - CITY_X) / 1000 * spread;
    const tents = [[2880, 1], [3690, -1], [3900, 1]].map(([x, s], i) => ({ x, s, t0: 44.5 + i * 0.22, w: 560 + i * 40, h: 500 + (i % 2) * 60 }));
    const houses = [], towers = [];
    for (let x = 2250; x < 4550; x += 330 + R() * 260) if (Math.abs(x - CITY_X) > 180) houses.push({ x, w: 380 + R() * 320, h: 520 + R() * 420, roof: R() < 0.5, win: R(), t0: cityT(x, 45.25, 0.5) + R() * 0.25 });
    for (let x = 2150; x < 4650; x += 190 + R() * 170) {
      const peak = Math.exp(-Math.pow((x - CITY_X) / 700, 2)), back = R() < 0.55;
      towers.push({ x, back, w: 300 + R() * 380, h: (back ? 1400 : 900) + (back ? 4200 : 2200) * peak * (0.6 + 0.4 * R()) + R() * 600, kind: R(), win: R(), t0: cityT(x, 45.85, 0.9) + R() * 0.3 });
    }
    towers.sort((p, q) => (q.back - p.back) || (p.h - q.h));
    for (let x = 4000; x < 5400; x += 160 + R() * 200) plants.push({ x, k: R() < 0.3 && x > 4300 ? 'acacia' : 'grass', h: 0, ph: R() * TAU, back: false });
    for (const p of plants) if (p.h === 0) p.h = p.k === 'acacia' ? 900 + R() * 400 : 40 + R() * 40;
    const tribe = [[-1, 3150, 44.0], [1, 3530, 44.15], [-1, 3010, 44.35], [1, 3660, 44.5], [-1, 2880, 44.65]].map(([s, x, t0], i) => ({ s, x, t0, sc: 0.82 + (i % 3) * 0.08 }));

    // il protagonista: dal mare al dinosauro. Le posizioni seguono una spline monotona: la velocità non si azzera a ogni chiave
    const HERO = [
      [23.0, { x: 300, y: 420, F: 'pikaia' }], [24.0, { x: 470, y: 400, F: 'pikaia' }], [25.4, { x: 680, y: 370, F: 'fish' }], [27.2, { x: 980, y: 250, F: 'fish' }],
      [28.6, { x: 1170, y: 34, F: 'tikta' }], [30.0, { x: 1390, y: 0, F: 'tetra' }], [31.6, { x: 1640, y: 0, F: 'tetra' }], [33.6, { x: 2140, y: 0, F: 'dino' }], [35.3, { x: 2400, y: 0, F: 'dino' }], [36.5, { x: 2462, y: 0, F: 'dino' }], [40, { x: 2462, y: 0, F: 'dino' }],
    ];
    const MAMMAL = [
      [37.9, { x: 2650, F: 'mammal' }], [38.9, { x: 2668, F: 'mammal' }], [40.1, { x: 2790, F: 'mammal' }], [41.5, { x: 2980, F: 'ape' }], [42.9, { x: 3190, F: 'human' }], [44.0, { x: 3300, F: 'human' }], [60, { x: 3300, F: 'human' }],
    ];
    const track = T => { const ts = T.map(k => k[0]); return { x: mono(ts, T.map(k => k[1].x)), y: mono(ts, T.map(k => k[1].y || 0)) }; };
    const HT = track(HERO), MT = track(MAMMAL);
    // a nuoto le pinne remano a 0,3 cicli al secondo, che si spengono mentre l'animale tocca terra (27,9-29,6 s): integrale di 0,3·(1 - onG)
    const paddle = t => { const u = lin(t, 27.9, 29.6), ie = u < 0.5 ? u ** 4 : 1 / 16 + (u - 0.5) + ((2 - 2 * u) ** 4 - 1) / 16; return 0.3 * (clamp(t, 23, 27.9) - 23 + 1.7 * (u - ie)); };
    // fase iniziale scelta perché, quando l'animale si ferma, i due piedi siano in appoggio (fase 0,05 o 0,55) e nessuno resti sospeso
    const settle = ph => ((0.05 - ph) % 0.5 + 0.5) % 0.5;
    function formAt(T, tr, t) {
      let i = 0; while (i < T.length - 2 && t > T[i + 1][0]) i++;
      const [t0, a] = T[i], [t1, b] = T[i + 1], u = seg(t, t0, t1);
      return { F: blend(FORMS[a.F], FORMS[b.F], u), x: tr.x(t), y: tr.y(t) };
    }
    // fase del passo: strada percorsa divisa per la lunghezza del passo della forma di quel momento, integrata nel tempo
    function gait(T, tr, t) {
      const t0 = T[0][0]; if (t <= t0) return 0;
      const n = Math.ceil((t - t0) * 60), h = (t - t0) / n; let s = 0, px = tr.x(t0);
      for (let k = 1; k <= n; k++) {
        const tt = t0 + k * h, x = tr.x(tt), tm = tt - h / 2;
        let i = 0; while (i < T.length - 2 && tm > T[i + 1][0]) i++;
        const u = seg(tm, T[i][0], T[i + 1][0]), A = FORMS[T[i][1].F], B = FORMS[T[i + 1][1].F];
        s += Math.abs(x - px) / stride({ hind: lerp(A.hind, B.hind, u), tl: lerp(A.tl, B.tl, u) }); px = x;
      }
      return s;
    }
    const HERO_PH = settle(gait(HERO, HT, 36.5) + paddle(36.5)), MAMMAL_PH = settle(gait(MAMMAL, MT, 44));
    // telecamera: punto del mondo al centro dell'inquadratura e zoom (lo zoom si interpola in scala logaritmica)
    const CAMK = [
      [23.0, { x: 300, y: 420, z: 1.6 }], [24.0, { x: 480, y: 400, z: 1.55 }], [25.4, { x: 700, y: 360, z: 1.2 }], [27.2, { x: 1000, y: 230, z: 1.08 }], [28.6, { x: 1200, y: 40, z: 1.08 }],
      [30.0, { x: 1430, y: -70, z: 1.1 }], [31.6, { x: 1700, y: -110, z: 0.98 }], [33.6, { x: 2200, y: -250, z: 0.58 }], [35.3, { x: 2390, y: -280, z: 0.5 }], [36.6, { x: 2420, y: -280, z: 0.5 }],
      [37.6, { x: 2620, y: -150, z: 0.85 }], [38.6, { x: 2672, y: -80, z: 1.7 }], [40.1, { x: 2800, y: -95, z: 1.45 }], [41.5, { x: 2985, y: -190, z: 0.95 }], [42.9, { x: 3170, y: -280, z: 0.72 }],
      [44.0, { x: 3300, y: -290, z: 0.66 }], [45.2, { x: 3340, y: -420, z: 0.5 }], [46.4, { x: 3370, y: -800, z: 0.28 }], [47.5, { x: 3380, y: -1300, z: 0.17 }], [49.0, { x: 3380, y: -1680, z: 0.13 }],
    ];
    const CAM = (() => { const ts = CAMK.map(k => k[0]), X = mono(ts, CAMK.map(k => k[1].x)), Y = mono(ts, CAMK.map(k => k[1].y)), Z = mono(ts, CAMK.map(k => Math.log(k[1].z))); return t => ({ x: X(t), y: Y(t), z: Math.exp(Z(t)) }); })();
    const IMPACT = 36.0;
    // fronda: rachide curva (quadratica) con foglioline alterne che si accorciano verso la punta
    function frond(c, x, y, ang, len, droop, n, ll, lw, col, sway) {
      const ex = x + Math.cos(ang) * len + sway, ey = y + Math.sin(ang) * len + droop * len, cx = x + Math.cos(ang) * len * 0.6, cy = y + Math.sin(ang) * len * 0.6 - droop * len * 0.15;
      const Q = u => [(1 - u) * (1 - u) * x + 2 * u * (1 - u) * cx + u * u * ex, (1 - u) * (1 - u) * y + 2 * u * (1 - u) * cy + u * u * ey];
      c.beginPath();
      for (let i = 1; i <= n; i++) {
        const u = i / (n + 1), p = Q(u), q = Q(Math.min(1, u + 0.02)), a = Math.atan2(q[1] - p[1], q[0] - p[0]), L = ll * (1 - 0.75 * u);
        for (const s of [-1, 1]) { const b = a + s * 1.0 - 0.15 * s * u; leaf(c, p[0], p[1], p[0] + Math.cos(b) * L, p[1] + Math.sin(b) * L, lw * (1 - 0.6 * u), s * L * 0.12); }
      }
      c.fillStyle = col; c.fill();
      c.strokeStyle = css(shade(hex(col.length === 7 ? col : '#4f8a3a'), -0.3)); c.lineWidth = Math.max(1, lw * 0.5); c.lineCap = 'round';
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(cx, cy, ex, ey); c.stroke();
    }
    const bark = (c, y0, y1) => vgrad(c, y0, y1, ['#6a4a2c', '#4a3220']);
    // tronco morbido: lati curvi che si assottigliano, piede che si allarga nel suolo, cima arrotondata
    function trunk(c, x, y, h, w0, w1, lean) {
      const L = [], Rt = [];
      for (let i = 0; i <= 6; i++) { const u = i / 6, cx = x + lean * h * u * u, w = lerp(w0, w1, Math.pow(u, 0.7)) * (1 + 0.5 * Math.pow(1 - u, 6)); L.push([cx - w, y - h * u]); Rt.unshift([cx + w, y - h * u]); }
      const top = [x + lean * h, y - h - w1 * 0.8];
      c.beginPath(); smooth(c, [...L, top, ...Rt, [x, y + w0 * 0.4]]);
    }
    function plant(c, p, t, g) {
      const y = g, h = p.h, R2 = rng(p.x | 0);
      c.lineCap = 'round'; c.lineJoin = 'round';
      if (p.k === 'kelp') { // laminaria: stipite che ondeggia e lamine a nastro
        const sw = Math.sin(t * 0.9 + p.ph) * 18, X = u => p.x + sw * 1.6 * u * u + Math.sin(t * 1.4 + p.ph + u * 5) * 5 * u;
        const P = []; for (let i = 0; i <= 8; i++) { const u = i / 8; P.push([X(u), y - h * u, lerp(3.2, 1.4, u), lerp(3.2, 1.4, u)]); }
        tube(c, catmull(P, 4)); c.fillStyle = 'rgba(52,112,64,0.95)'; c.fill();
        c.beginPath();
        for (let k = 1; k < 7; k++) { const u = k / 7, px = X(u), py = y - h * u, s = k % 2 ? 1 : -1, a = -Math.PI / 2 + s * (0.9 - 0.25 * u) + Math.sin(t * 1.6 + p.ph + k) * 0.18, L = 30 - u * 8; leaf(c, px, py, px + Math.cos(a) * L, py + Math.sin(a) * L, 5.5, s * 5); }
        const tl = [X(1), y - h]; leaf(c, tl[0], tl[1], tl[0] + sw * 0.4, tl[1] - 34, 6, 4);
        c.fillStyle = vgrad(c, y - h, y, ['rgba(110,176,96,0.92)', 'rgba(64,138,82,0.9)']); c.fill(); c.strokeStyle = 'rgba(30,80,50,0.5)'; c.lineWidth = 1; c.stroke();
      } else if (p.k === 'horsetail') { // equiseto: fusto a nodi, verticilli di rametti ricurvi, strobilo in cima
        const sway = Math.sin(t * 1.1 + p.ph) * 3, X = u => p.x + sway * u * u;
        const P = []; for (let i = 0; i <= 4; i++) { const u = i / 4; P.push([X(u), y - h * u, lerp(3.4, 2.2, u), lerp(3.4, 2.2, u)]); }
        tube(c, catmull(P, 4)); c.fillStyle = crossGrad(c, [p.x, y], [p.x, y - h], 3.5, [[0, '#3c6a2c'], [0.6, '#5a8e40'], [1, '#7aab52']]); c.fill();
        c.strokeStyle = '#6e9c48'; c.lineWidth = 1.6; c.beginPath();
        for (let k = 1; k < 7; k++) { const u = k / 7, px = X(u), py = y - h * u; for (const s of [-1, 1]) { c.moveTo(px, py); c.quadraticCurveTo(px + s * 9, py - 4, px + s * 13, py + 6); } }
        c.stroke();
        c.strokeStyle = 'rgba(40,60,26,0.7)'; c.lineWidth = 1.2; c.beginPath(); for (let k = 1; k < 7; k++) { const u = k / 7, px = X(u), py = y - h * u; c.moveTo(px - 3, py + 1); c.quadraticCurveTo(px, py + 2.5, px + 3, py + 1); } c.stroke();
        const cx = X(1), cy = y - h - 7; c.beginPath(); c.ellipse(cx, cy, 5, 8.5, sway * 0.03, 0, TAU); c.fillStyle = '#7a6a3a'; c.fill(); gloss(c, cx, cy, 5, 8.5, 0.6);
      } else if (p.k === 'fern' || p.k === 'cycad') {
        const cyc = p.k === 'cycad', base = cyc ? y - h * 0.8 : y, col = p.x < 2000 ? '#4f8a3a' : '#5f8a2f', sway = Math.sin(t * 0.8 + p.ph) * 2;
        if (cyc) { // tronco a botte con le cicatrici delle foglie
          trunk(c, p.x, y, h * 0.8, 10, 8, 0); c.fillStyle = crossGrad(c, [p.x, y], [p.x, base], 11, [[0, '#4a321e'], [0.6, '#6a4a2a'], [1, '#86603a']]); c.fill(); c.strokeStyle = 'rgba(40,26,14,0.6)'; c.lineWidth = 1.2; c.stroke();
          c.beginPath(); for (let j = 1; j < 6; j++) { const py = y - h * 0.8 * j / 6; c.moveTo(p.x - 8, py + 2); c.quadraticCurveTo(p.x, py - 3, p.x + 8, py + 2); } c.stroke();
        }
        for (let k = 0; k < 7; k++) {
          const a = -Math.PI / 2 + (k - 3) * 0.42, L = h * (1 - Math.abs(k - 3) * 0.12) * (cyc ? 0.55 : 1);
          frond(c, p.x, base, a, L, (cyc ? 0.35 : 0.22) * Math.abs(k - 3) / 3 + 0.05, 9, cyc ? 13 : 11, cyc ? 2.4 : 2.6, k % 2 ? col : css(shade(hex(col), 0.1)), sway * (k - 3) * 0.3);
        }
      } else if (p.k === 'conifer') {
        // araucaria: tronco alto e spoglio, chioma a palchi di rami ricadenti in cima; più alta di un teropode
        const tw = h * 0.026, lean = Math.sin(p.ph) * 0.02, TX = yy => p.x + lean * h * Math.pow((y - yy) / h, 2), wind = Math.sin(t * 0.7 + p.ph);
        trunk(c, p.x, y, h, tw * 1.5, tw * 0.45, lean); c.fillStyle = crossGrad(c, [p.x, y], [p.x, y - h], tw * 1.6, [[0, '#3e2a1a'], [0.55, '#5e4028'], [0.9, '#7a5634'], [1, '#6a4a2c']]); c.fill();
        c.strokeStyle = 'rgba(30,20,12,0.55)'; c.lineWidth = Math.max(1.2, tw * 0.08); c.stroke();
        c.strokeStyle = 'rgba(30,20,12,0.28)'; c.lineWidth = Math.max(1, tw * 0.12); c.beginPath(); // venature della corteccia
        for (let j = 0; j < 3; j++) { const ox = (j - 1) * tw * 0.5; c.moveTo(p.x + ox, y); for (let k = 1; k <= 6; k++) { const yy = y - h * 0.62 * k / 6; c.lineTo(TX(yy) + ox * (1 - k * 0.1) + Math.sin(k * 2.1 + j) * tw * 0.12, yy); } }
        c.stroke();
        const pad = (bx, by, s, bl, col, top) => { // un ramo ricadente con il fogliame: bordo superiore liscio, sotto ciuffi che pendono
          const sag = bl * 0.24 + wind * bl * 0.02, U = 7, up = [], dn = [];
          for (let i = 0; i <= U; i++) {
            const u = i / U, px = bx + s * bl * u, py = by - bl * 0.1 * Math.sin(Math.PI * u * 0.8) + sag * u * u, th = bl * (0.085 - 0.04 * u);
            up.push([px, py - th * 0.6]); dn.unshift([px - s * bl * 0.02, py + th * (1.1 + (i % 2 ? 0.45 : 0)) ]);
          }
          const tip = [bx + s * bl * 1.04, by + sag * 1.08 + bl * 0.02];
          c.beginPath(); smooth(c, [...up, tip, ...dn]);
          c.fillStyle = vgrad(c, by - bl * 0.15, by + sag + bl * 0.15, [css(shade(col, 0.22)), css(col), css(shade(col, -0.3))]); c.fill();
          c.strokeStyle = css(shade(col, -0.45), 0.6); c.lineWidth = Math.max(1, bl * 0.008); c.stroke();
          if (top) { c.strokeStyle = css(shade(col, 0.35), 0.5); c.lineWidth = Math.max(1, bl * 0.012); c.beginPath(); c.moveTo(up[1][0], up[1][1] + 1); for (let i = 2; i < U; i++) c.lineTo(up[i][0], up[i][1] + 1); c.stroke(); }
        };
        const n = 8, cr = h * 0.36;
        for (let k = n - 1; k >= 0; k--) { // palchi posteriori, più scuri, sfalsati
          const yy = y - h + cr * (k + 0.5) / n + h * 0.02, bl = h * (0.07 + k * 0.026);
          for (const s of [-1, 1]) pad(TX(yy), yy, s, bl * 0.8, [46, 72, 30], false);
        }
        for (let k = n - 1; k >= 0; k--) {
          const yy = y - h + cr * k / n + h * 0.03, bl = h * (0.06 + k * 0.028);
          for (const s of [-1, 1]) pad(TX(yy) + s * tw * 0.3, yy, s, bl, k % 2 ? [66, 102, 42] : [74, 112, 46], true);
        }
        const tx0 = TX(y - h); c.beginPath(); smooth(c, [[tx0 - h * 0.04, y - h + h * 0.05], [tx0 - h * 0.025, y - h - h * 0.01], [tx0, y - h - h * 0.035], [tx0 + h * 0.025, y - h - h * 0.01], [tx0 + h * 0.04, y - h + h * 0.05], [tx0, y - h + h * 0.07]]);
        c.fillStyle = vgrad(c, y - h - h * 0.04, y - h + h * 0.07, ['#7aa04a', '#4a6c2c']); c.fill(); c.strokeStyle = 'rgba(30,48,18,0.6)'; c.lineWidth = Math.max(1, h * 0.003); c.stroke();
      } else if (p.k === 'stump') { // tronco spezzato: bordi arrotondati, cima scheggiata ma morbida
        const w = 7, top = y - h * 0.8;
        c.beginPath(); smooth(c, [[p.x - w * 1.3, y + 2], [p.x - w, y - h * 0.4], [p.x - w * 0.9, top + 4], [p.x - w * 0.3, top - 3], [p.x + w * 0.2, top + 3], [p.x + w * 0.8, top - 5], [p.x + w, y - h * 0.4], [p.x + w * 1.3, y + 2]]);
        c.fillStyle = crossGrad(c, [p.x, y], [p.x, top], w * 1.2, [[0, '#241c18'], [0.6, '#3a302a'], [1, '#544640']]); c.fill(); c.strokeStyle = 'rgba(10,8,6,0.5)'; c.lineWidth = 1; c.stroke();
      } else if (p.k === 'acacia') {
        // acacia della savana: 4-5 m, tronco che si biforca in rami curvi, chioma piatta a ombrello fatta di ciuffi morbidi
        const sway = Math.sin(t * 0.6 + p.ph) * h * 0.004, ow = Math.max(1.5, h * 0.004);
        const br = [[[p.x, y, h * 0.024], [p.x - h * 0.02, y - h * 0.45, h * 0.019], [p.x + h * 0.05, y - h * 0.75, h * 0.012], [p.x + h * 0.13, y - h * 0.93, h * 0.006]],
          [[p.x - h * 0.015, y - h * 0.44, h * 0.014], [p.x - h * 0.1, y - h * 0.68, h * 0.01], [p.x - h * 0.2, y - h * 0.92, h * 0.005]],
          [[p.x + h * 0.02, y - h * 0.7, h * 0.009], [p.x + h * 0.15, y - h * 0.83, h * 0.006], [p.x + h * 0.26, y - h * 0.91, h * 0.004]],
          [[p.x - h * 0.08, y - h * 0.63, h * 0.007], [p.x - h * 0.02, y - h * 0.82, h * 0.005], [p.x + h * 0.0, y - h * 0.94, h * 0.004]]];
        const bp = br.map(b => { const S = catmull(b.map(q => [q[0], q[1], q[2], q[2]]), 6); return { S, N: normals(S), fill: crossGrad(c, [p.x, y], [p.x, y - h], h * 0.03, [[0, '#3e2a1a'], [0.6, '#5a3e26'], [1, '#7a5634']]) }; });
        bp[0].S[0][2] *= 1.6; bp[0].S[1][2] *= 1.25;
        figure(c, bp, ow, 'rgba(34,22,12,0.7)');
        const cx = p.x - h * 0.02, cy = y - h * 0.97, cw = h * 0.36, ch = h * 0.065, B = [];
        for (let i = 0; i < 30; i++) { const u = (i + R2() * 0.6) / 30 * 2 - 1, e2 = 1 - u * u; B.push([cx + u * cw + sway, cy + (R2() - 0.6) * ch * 0.9 * e2 - ch * 0.25 * e2, ch * (0.55 + 0.55 * e2) * (0.8 + R2() * 0.35)]); }
        const blobsAt = (dy, k, grow) => { c.beginPath(); for (const [bx, by, r] of B) { const rr = r * k + grow; c.moveTo(bx + rr, by + dy); c.arc(bx, by + dy, rr, 0, TAU); } };
        blobsAt(ch * 0.2, 1, ow); c.fillStyle = 'rgba(40,46,16,0.75)'; c.fill(); // contorno
        blobsAt(ch * 0.2, 1, 0); c.fillStyle = '#4c5a22'; c.fill(); // ombra sotto la chioma
        blobsAt(-ch * 0.05, 0.86, 0); c.fillStyle = '#6b7a30'; c.fill();
        c.beginPath(); for (const [bx, by, r] of B) { c.moveTo(bx - r * 0.15 + r * 0.5, by - r * 0.35); c.arc(bx - r * 0.15, by - r * 0.35, r * 0.5, 0, TAU); } c.fillStyle = 'rgba(150,168,80,0.45)'; c.fill(); // luce in cima ai ciuffi
      } else if (p.k === 'grass') { // ciuffo d'erba secca: fili affusolati e ricurvi
        c.beginPath();
        for (let j = -3; j <= 3; j++) { const bx = p.x + j * 4, tx = p.x + j * 9 + Math.sin(t + p.ph + j) * 4, ty = y - h * (0.6 + 0.4 * Math.cos(j)); leaf(c, bx, y + 2, tx, ty, 1.8, j * 2 + 2); }
        c.fillStyle = vgrad(c, y - h, y, ['#d4bc6a', '#a88e40']); c.fill();
      }
    }
    return function (c, t) {
      const cam = CAM(t), z = cam.z, ox = 270, oy = 430;
      const S = (wx, wy) => [ox + (wx - cam.x) * z, oy + (wy - cam.y) * z];
      const Z = zone(cam.x), dusk = seg(t, 45.0, 47.6), imp = t > IMPACT ? Math.max(0, 1 - lin(t, 38.6, 40.6)) * seg(t, IMPACT, IMPACT + 0.6) : 0;
      // cielo
      const s0 = mix(mix(Z.s0, [60, 30, 26], imp * 0.8), [16, 22, 52], dusk), s1 = mix(mix(Z.s1, [170, 70, 40], imp * 0.8), [120, 70, 110], dusk);
      c.fillStyle = vgrad(c, 0, H, [css(s0), css(s1)]); c.fillRect(0, 0, W, H);
      // colline lontane in parallasse
      for (const [f, k, sh] of [[far, 0.25, 0.18], [mid, 0.5, 0.32]]) {
        const hc = mix(mix(mix(Z.hill, s1, 0.5 - sh), [60, 40, 40], imp * 0.6), [30, 30, 60], dusk);
        c.fillStyle = css(hc); c.beginPath(); c.moveTo(0, H);
        const baseY = oy + (-30 - cam.y) * z * k;
        for (let sx = 0; sx <= W; sx += 3) { const wx = cam.x * k + (sx - ox) / z; c.lineTo(sx, baseY - f(wx) * z * (0.5 + k)); }
        c.lineTo(W, H); c.fill();
      }
      // vulcano lontano nel Mesozoico
      const vx = 270 + (2350 - cam.x) * z * 0.25, va = clamp(1 - Math.abs(cam.x - 2350) / 500);
      if (va > 0) { // cono con i fianchi concavi e il cratere arrotondato, fumo in sbuffi morbidi
        const [, vy] = S(0, -60); c.globalAlpha = va; const vc = mix([90, 60, 50], s1, 0.35);
        c.beginPath(); c.moveTo(vx - 300 * z, vy + 4); c.bezierCurveTo(vx - 160 * z, vy - 40 * z, vx - 90 * z, vy - 200 * z, vx - 58 * z, vy - 292 * z);
        c.quadraticCurveTo(vx - 45 * z, vy - 306 * z, vx - 30 * z, vy - 300 * z); c.quadraticCurveTo(vx - 5 * z, vy - 290 * z, vx + 22 * z, vy - 300 * z); c.quadraticCurveTo(vx + 40 * z, vy - 306 * z, vx + 50 * z, vy - 292 * z);
        c.bezierCurveTo(vx + 85 * z, vy - 200 * z, vx + 160 * z, vy - 40 * z, vx + 300 * z, vy + 4); c.closePath();
        c.fillStyle = vgrad(c, vy - 300 * z, vy, [css(shade(vc, 0.06)), css(vc), css(shade(vc, -0.08))]); c.fill();
        for (let k = 0; k < 5; k++) {
          const px = vx + k * 28 * z + Math.sin(t * 0.8 + k) * 6 * z, py = vy - 320 * z - k * 48 * z, r = (30 + k * 15) * z;
          for (const [dx, dy, kr] of [[0, 0, 1], [-0.45, 0.25, 0.7], [0.5, 0.2, 0.75]]) {
            const qx = px + dx * r, qy = py + dy * r, rr = r * kr, g2 = c.createRadialGradient(qx - rr * 0.2, qy - rr * 0.3, 0, qx, qy, rr);
            g2.addColorStop(0, 'rgba(150,140,138,0.42)'); g2.addColorStop(0.65, 'rgba(120,110,110,0.3)'); g2.addColorStop(1, 'rgba(120,110,110,0)');
            c.fillStyle = g2; c.beginPath(); c.arc(qx, qy, rr, 0, TAU); c.fill();
          }
        }
        c.globalAlpha = 1; }
      // città lontana sul profilo delle colline al crepuscolo
      c.save(); c.translate(ox, oy); c.scale(z, z); c.translate(-cam.x, -cam.y);
      const x0 = cam.x - ox / z - 40, x1 = cam.x + (W - ox) / z + 40;
      // suolo: i campioni stanno su una griglia fissa del mondo, così il profilo non tremola quando la telecamera si muove
      const st = 6, gx0 = Math.floor(x0 / st) * st, sx1 = Math.floor(Math.min(x1, 1560) / st) * st;
      c.beginPath(); c.moveTo(x0, 2000);
      for (let x = gx0; x <= x1 + st; x += st) c.lineTo(x, ground(x));
      c.lineTo(x1, 2000); c.closePath();
      const gr = mix(mix(Z.gr, [70, 64, 60], imp * 0.7), [30, 28, 40], dusk);
      c.fillStyle = vgrad(c, cam.y - 200, cam.y + 900, [css(shade(gr, 0.06)), css(gr), css(shade(gr, -0.35))]); c.fill();
      // strati del terreno e sassi: il suolo in primo piano non è più una campitura piatta
      c.lineCap = 'butt';
      for (let k = 1; k <= 5; k++) {
        c.strokeStyle = css(shade(gr, k % 2 ? -0.12 : 0.05), 0.5); c.lineWidth = 10 + k * 4; c.beginPath();
        for (let x = gx0; x <= x1 + st; x += st * 2) c.lineTo(x, ground(x) + 38 + k * 70 + 14 * Math.sin(x * 0.006 + k * 1.7) + 8 * Math.sin(x * 0.019 + k));
        c.stroke();
      }
      for (let gx = Math.floor(x0 / 70) * 70; gx < x1; gx += 70) {
        const h1 = Math.abs(Math.sin(gx * 12.9898) * 43758.5453) % 1, h2 = Math.abs(Math.sin(gx * 78.233) * 12345.678) % 1;
        if (h1 < 0.35) continue;
        const px = gx + h2 * 60, py = ground(px) + 22 + h1 * 300, rr = 5 + h2 * 12;
        c.beginPath(); c.ellipse(px, py, rr * 1.4, rr, 0, 0, TAU); c.fillStyle = css(shade(gr, 0.18 - h1 * 0.2)); c.fill(); gloss(c, px, py, rr * 1.4, rr, 0.5);
      }
      c.strokeStyle = css(mix(mix(Z.top, [90, 86, 80], imp * 0.8), [40, 40, 60], dusk)); c.lineWidth = 10; c.beginPath();
      for (let x = gx0; x <= x1 + st; x += st) c.lineTo(x, ground(x) + 4); c.stroke();
      // mare: dalla superficie (y=0) al fondale
      if (x0 < 1560) {
        c.beginPath(); c.moveTo(x0, 0); c.lineTo(Math.min(x1, 1560), 0);
        for (let x = sx1; x >= x0 - st; x -= st) c.lineTo(x, Math.max(0, ground(x)));
        c.closePath();
        c.fillStyle = vgrad(c, 0, 700, ['rgba(40,120,160,0.9)', 'rgba(10,52,92,0.96)', 'rgba(5,24,48,0.98)']); c.fill();
        for (const r of rocks) if (r.x > x0 - 40 && r.x < x1 + 40) { c.beginPath(); c.ellipse(r.x, ground(r.x) - r.r * 0.3, r.r * 1.3, r.r, 0, 0, TAU); c.fillStyle = 'rgba(70,90,100,0.95)'; c.fill(); gloss(c, r.x, ground(r.x), r.r, r.r, 0.7); }
        c.strokeStyle = 'rgba(220,245,255,0.7)'; c.lineWidth = 3 / z; c.beginPath();
        for (let x = gx0; x <= Math.min(x1, 1440); x += st) c.lineTo(x, Math.sin(x * 0.03 + t * 2) * 3); c.stroke();
        c.save(); c.beginPath(); c.moveTo(x0, 0); c.lineTo(Math.min(x1, 1560), 0);
        for (let x = sx1; x >= x0 - st; x -= st) c.lineTo(x, Math.max(0, ground(x)));
        c.closePath(); c.clip(); c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 5; i++) { const rx = Math.floor(x0 / 260) * 260 + i * 260; const g2 = c.createLinearGradient(0, 0, 0, 600); g2.addColorStop(0, 'rgba(160,220,255,0.12)'); g2.addColorStop(1, 'rgba(160,220,255,0)'); c.fillStyle = g2; c.beginPath(); c.moveTo(rx, 0); c.lineTo(rx + 60, 0); c.lineTo(rx + 260, 600); c.lineTo(rx + 160, 600); c.fill(); }
        c.restore();
      }
      for (const p of plants) if (p.x > x0 - 150 && p.x < x1 + 150 && (p.k !== 'kelp' || x0 < 1300)) plant(c, p, t, ground(p.x) + 4);
      // la tana da cui esce il mammifero
      const bx = 2650, by = ground(bx);
      if (x1 > bx - 100 && x0 < bx + 100) { c.beginPath(); c.ellipse(bx, by + 4, 78, 36, 0, Math.PI, TAU); c.fillStyle = css(shade(Z.gr, 0.1)); c.fill(); gEdge(c, 40); c.beginPath(); c.ellipse(bx, by + 4, 44, 40, 0, Math.PI, TAU); c.fillStyle = '#1a120c'; c.fill(); }
      // protagonista fino all'asteroide
      const hA = 1 - seg(t, IMPACT + 0.3, IMPACT + 1.2);
      if (hA > 0 && t < 38) {
        const h = formAt(HERO, HT, t), F = h.F, onG = seg(t, 27.9, 29.6), swim = 1 - seg(t, 27.6, 29.4);
        // a nuoto il corpo resta sopra il fondale: dalla punta della coda al muso, il ventre non scende sotto il terreno
        let floor = Infinity;
        for (let k = 0; k <= 10; k++) floor = Math.min(floor, ground(h.x + lerp(-F.tailL, F.tl + F.neckL + F.tl * 0.4, k / 10)));
        const swimY = Math.min(h.y, floor - Math.max(F.midW, F.hipW, F.shW) * 1.25 - 6);
        const hy = lerp(swimY, ground(h.x) - F.hind * F.crouch, onG), ph = gait(HERO, HT, t) + paddle(t) + HERO_PH;
        probeTag = 'hero'; c.globalAlpha = hA; creature(c, F, h.x, hy, ph, swim, ground, t); c.globalAlpha = 1;
      }
      // il mammifero esce dalla tana, poi si alza: primate, ominino, Homo sapiens
      if (t > 37.8) {
        const m = formAt(MAMMAL, MT, t), F = m.F, rise = seg(t, 38.0, 38.9), hy = ground(m.x) - F.hind * F.crouch + (1 - rise) * 80;
        c.save(); c.beginPath(); c.rect(x0, -3000, x1 - x0, 3000 + ground(bx) + 2 + (t > 39 ? 1000 : 0)); c.clip();
        probeTag = 'mammal'; creature(c, F, m.x, hy, gait(MAMMAL, MT, t) + MAMMAL_PH, 0, xx => ground(xx) + (1 - rise) * 80, t); // nella tana cammina sul fondo del cunicolo, che sale con lui
        c.restore();
        c.beginPath(); c.ellipse(bx, by + 4, 60, 12, 0, 0, Math.PI); c.fillStyle = css(shade(gr, -0.2)); c.fill(); // labbro della tana
      }
      // la tribù: altri umani arrivano, il fuoco, le capanne; poi la città cresce
      if (t > 43.5) {
        const skyC = mix(s0, s1, 0.6), lit = 0.2 + 0.8 * dusk;
        const winGrid = (bx, top, w, h, cw, ch, seed, k) => { // finestre: alcune accese, le altre vetro scuro che riflette il cielo
          const nc = Math.floor((w - cw) / (cw * 2)), nr = Math.floor((h - ch * 1.6) / (ch * 1.9)), gx = (w - nc * cw * 2) / 2 + cw * 0.5;
          for (let j = 0; j < nr; j++) for (let i = 0; i < nc; i++) {
            const hsh = Math.abs(Math.sin((i + 1) * 12.9898 + (j + 1) * 78.233 + seed * 437.58) * 43758.5453) % 1, on = hsh < 0.25 + 0.5 * lit;
            c.fillStyle = on ? css(mix([255, 214, 140], [255, 236, 190], hsh), (0.55 + 0.45 * lit) * k) : css(mix(skyC, [20, 26, 44], 0.55), 0.9 * k);
            c.fillRect(bx + gx + i * cw * 2, top + ch * 0.9 + j * ch * 1.9, cw, ch);
          }
        };
        for (const b of towers) { // palazzi e torri: dietro più velati dall'aria, davanti più contrastati
          const g = seg(t, b.t0, b.t0 + 1.3); if (g <= 0) continue;
          const hh = b.h * g, x0b = b.x - b.w / 2, gy = ground(b.x) + 12, haze = b.back ? 0.35 : 0.12;
          const base = mix(mix(b.kind < 0.5 ? [150, 160, 176] : [176, 158, 132], [52, 60, 92], dusk), skyC, haze);
          const body = (x, y, w, h) => { c.fillStyle = vgrad(c, y, y + h, [css(shade(base, 0.12)), css(base), css(shade(base, -0.25))]); c.fillRect(x, y, w, h); c.fillStyle = 'rgba(255,230,190,' + 0.12 * (1 - dusk) + ')'; c.fillRect(x, y, w * 0.18, h); c.fillStyle = 'rgba(0,0,20,0.18)'; c.fillRect(x + w * 0.8, y, w * 0.2, h); c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 8; c.strokeRect(x, y, w, h); };
          const step = b.kind > 0.35 && b.kind < 0.75 && hh > 2000, h1 = step ? hh * 0.68 : hh;
          body(x0b, gy - h1, b.w, h1);
          winGrid(x0b, gy - h1, b.w, h1, 46, 62, b.win, b.back ? 0.75 : 1);
          let topY = gy - h1, topW = b.w;
          if (step) { const w2 = b.w * 0.62; body(b.x - w2 / 2, gy - hh, w2, hh - h1); winGrid(b.x - w2 / 2, gy - hh, w2, hh - h1, 46, 62, b.win + 1, b.back ? 0.75 : 1); topY = gy - hh; topW = w2; }
          c.fillStyle = css(shade(base, -0.3)); c.fillRect(b.x - topW / 2 - 14, topY - 26, topW + 28, 30); // cornicione
          if (b.kind > 0.8 && hh > 1500) { c.beginPath(); c.ellipse(b.x, topY - 26, topW * 0.32, topW * 0.3, 0, Math.PI, TAU); c.fillStyle = css(shade(base, -0.1)); c.fill(); gEdge(c, 60); }
          if (b.kind < 0.3 && hh > 2500) { // antenna con la luce rossa che pulsa piano
            c.strokeStyle = css(shade(base, -0.35)); c.lineWidth = 16; c.beginPath(); c.moveTo(b.x, topY - 26); c.lineTo(b.x, topY - 420); c.stroke();
            c.save(); c.globalCompositeOperation = 'lighter'; const pa = (0.5 + 0.5 * Math.sin(t * 3 + b.win * 9)) * lit; c.globalAlpha = pa; c.drawImage(REDGLOW, b.x - 90, topY - 510, 180, 180); c.restore();
          }
        }
        for (const hs of houses) { // case di mattoni crudo con il tetto piatto o a falde, porte e finestrelle
          const g = seg(t, hs.t0, hs.t0 + 0.8); if (g <= 0) continue;
          const hh = hs.h * g, x0h = hs.x - hs.w / 2, gy = ground(hs.x) + 12, wc = mix(mix([214, 178, 128], [222, 196, 160], hs.win), [86, 80, 104], dusk * 0.85);
          c.fillStyle = vgrad(c, gy - hh, gy, [css(shade(wc, 0.08)), css(shade(wc, -0.15))]); c.beginPath(); c.roundRect(x0h, gy - hh, hs.w, hh + 12, [26, 26, 6, 6]); c.fill(); c.strokeStyle = 'rgba(40,24,14,0.45)'; c.lineWidth = 7; c.stroke();
          if (hs.roof) { // tetto di paglia: falde gonfie, colmo arrotondato, gronda sfrangiata
            const rt = gy - hh - hs.w * 0.42 * g, el = x0h - 50, er = x0h + hs.w + 50, ey = gy - hh + 14, rc = mix([178, 138, 76], [84, 60, 56], dusk);
            c.beginPath(); c.moveTo(el, ey); c.bezierCurveTo(el + hs.w * 0.12, ey - (ey - rt) * 0.55, hs.x - hs.w * 0.2, rt, hs.x, rt);
            c.bezierCurveTo(hs.x + hs.w * 0.2, rt, er - hs.w * 0.12, ey - (ey - rt) * 0.55, er, ey);
            const nf = 8; for (let i = nf; i > 0; i--) { const xa = lerp(el, er, i / nf), xb = lerp(el, er, (i - 1) / nf); c.quadraticCurveTo((xa + xb) / 2, ey + 22, xb, ey); }
            c.closePath(); c.fillStyle = vgrad(c, rt, ey + 20, [css(shade(rc, 0.12)), css(rc), css(shade(rc, -0.25))]); c.fill(); c.strokeStyle = css(shade(rc, -0.5), 0.7); c.lineWidth = 8; c.stroke();
            c.strokeStyle = css(shade(rc, -0.3), 0.45); c.lineWidth = 5; c.beginPath();
            for (let i = 1; i < 6; i++) { const k = i / 6, yy = lerp(rt, ey, k), half = (er - el) / 2 * Math.sqrt(k) * 0.94; c.moveTo(hs.x - half, yy + 6); c.quadraticCurveTo(hs.x, yy - 10, hs.x + half, yy + 6); }
            c.stroke(); }
          else { c.fillStyle = css(shade(wc, -0.2)); c.fillRect(x0h - 12, gy - hh - 28, hs.w + 24, 34); }
          c.fillStyle = css([40, 26, 20]); c.fillRect(hs.x - 55 + (hs.win - 0.5) * hs.w * 0.4, gy - 230 * g, 110, 230 * g); // porta
          c.fillStyle = css(mix([60, 44, 36], [255, 200, 110], lit * 0.9));
          for (const k of [-1, 1]) if (hs.w > 480 || k > 0) c.fillRect(hs.x + k * hs.w * 0.28 - 45, gy - hh * 0.72, 90, 100 * g);
        }
        for (const hu of tents) { // tende di pelli su pali: la pelle cede tra un palo e l'altro, l'orlo si solleva tra i picchetti
          const a = seg(t, hu.t0, hu.t0 + 0.6) * (1 - seg(t, 45.6, 46.4)); if (a <= 0) continue;
          const gy = ground(hu.x) + 10, th = hu.h * (0.85 + 0.15 * a), tw = hu.w, ax = hu.x, ay = gy - th;
          c.save(); c.globalAlpha = a; c.lineCap = 'round'; c.lineJoin = 'round';
          c.strokeStyle = '#4a3020'; c.lineWidth = 15; c.beginPath();
          for (const k of [-1, 0, 1]) { c.moveTo(ax + k * 40, ay + 60); c.quadraticCurveTo(ax - k * 30 + 6, ay - 20, ax - k * 70, ay - 90); } c.stroke();
          const hc = mix([176, 126, 80], [96, 70, 66], dusk * 0.7), xs = [-0.5, -0.2, 0.08, 0.32, 0.5].map(k => ax + k * tw);
          c.beginPath(); c.moveTo(xs[0], gy);
          c.quadraticCurveTo(ax - tw * 0.13, ay + th * 0.58, ax - 34, ay + 6); c.quadraticCurveTo(ax, ay - 22, ax + 34, ay + 6); c.quadraticCurveTo(ax + tw * 0.13, ay + th * 0.58, xs[4], gy);
          for (let i = 4; i > 0; i--) c.quadraticCurveTo((xs[i] + xs[i - 1]) / 2, gy - 26, xs[i - 1], gy);
          c.closePath();
          c.fillStyle = crossGrad(c, [ax, gy], [ax, ay], tw * 0.5, [[0, css(shade(hc, -0.3))], [0.5, css(hc)], [0.9, css(shade(hc, 0.14))], [1, css(shade(hc, 0.05))]]); c.fill();
          c.strokeStyle = css(shade(hc, -0.55), 0.7); c.lineWidth = 7; c.stroke();
          c.strokeStyle = css(shade(hc, -0.35), 0.55); c.lineWidth = 5; c.beginPath(); // cuciture tra le pelli, che seguono la stoffa
          for (const k of [-0.28, 0.02, 0.26]) { c.moveTo(ax + k * 70, ay + 14); c.quadraticCurveTo(ax + k * tw * 0.38 - k * 30, gy - th * 0.45, ax + k * tw * 0.75, gy - 14); }
          c.stroke();
          c.beginPath(); c.moveTo(ax - 100 * hu.s, gy - 4); c.bezierCurveTo(ax - 60 * hu.s, gy - th * 0.18, ax - 10 * hu.s, gy - th * 0.42, ax + 12 * hu.s, gy - th * 0.48);
          c.bezierCurveTo(ax + 40 * hu.s, gy - th * 0.3, ax + 70 * hu.s, gy - th * 0.12, ax + 120 * hu.s, gy - 4); c.quadraticCurveTo(ax + 10 * hu.s, gy + 6, ax - 100 * hu.s, gy - 4);
          c.fillStyle = '#2a1a10'; c.fill();
          c.restore();
        }
        const fa = seg(t, 44.4, 45.0) * (1 - seg(t, 46.6, 47.4)), fx = 3425, fy = ground(fx);
        if (fa > 0) {
          c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = fa;
          const g2 = c.createRadialGradient(fx, fy - 40, 0, fx, fy - 40, 420); g2.addColorStop(0, 'rgba(255,180,80,0.55)'); g2.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = g2; c.fillRect(fx - 420, fy - 460, 840, 840);
          for (let k = 0; k < 3; k++) { const fh = 95 + 22 * Math.sin(t * 9 + k * 2); c.fillStyle = ['#ff7a2a', '#ffb347', '#fff0a0'][k]; c.beginPath(); c.moveTo(fx - 48 + k * 14, fy); c.quadraticCurveTo(fx - 34 + k * 10, fy - fh * (1 - k * 0.25), fx + Math.sin(t * 7 + k) * 10, fy - fh * (1.1 - k * 0.3)); c.quadraticCurveTo(fx + 34 - k * 10, fy - fh * 0.5, fx + 48 - k * 14, fy); c.fill(); }
          c.restore();
          c.save(); c.globalAlpha = fa; c.strokeStyle = '#3a2416'; c.lineWidth = 22; c.lineCap = 'round'; c.beginPath(); c.moveTo(fx - 60, fy + 6); c.lineTo(fx + 50, fy - 14); c.moveTo(fx + 60, fy + 6); c.lineTo(fx - 50, fy - 14); c.stroke(); c.restore();
        }
        const ta = 1 - seg(t, 46.6, 47.4);
        if (ta > 0) for (const p of tribe) { // compagni che arrivano camminando
          // arrivano camminando a passo costante (260 al secondo) e frenano nell'ultimo 0,8 s, fermandosi al loro posto a t0 + 1,4
          const left = Math.max(0, p.t0 + 1.4 - t), x = p.x + p.s * (left > 0.8 ? 260 * (left - 0.4) : 260 * left * left / 1.6), F = { ...FORMS.human, col: shade(FORMS.human.col, -0.3 + p.sc * 0.25) };
          const F2 = { ...F, tl: F.tl * p.sc, hind: F.hind * p.sc, front: F.front * p.sc, headH: F.headH * p.sc, headL: F.headL * p.sc, neckL: F.neckL * p.sc };
          probeTag = 'tribe' + tribe.indexOf(p); c.globalAlpha = ta; c.save(); if (p.s > 0) { c.translate(2 * x, 0); c.scale(-1, 1); }
          creature(c, F2, x, ground(x) - F2.hind * F2.crouch, p.s * (p.x - x) / stride(F2) + 0.05, 0, xx => ground(p.s > 0 ? 2 * x - xx : xx), t); c.restore(); c.globalAlpha = 1;
        }
      }
      c.restore();
      // asteroide: scia nel cielo, lampo, palla di fuoco all'orizzonte, cenere
      if (t > IMPACT - 1.3 && t < 40.7) {
        const [hx0, hy0] = [70, S(0, -60)[1] - 10], u = lin(t, IMPACT - 1.3, IMPACT);
        if (u < 1) {
          const mx = lerp(640, hx0, u * u), my = lerp(-80, hy0, u * u), ang = Math.atan2(hy0 + 80, hx0 - 640);
          const g2 = c.createLinearGradient(mx, my, mx - Math.cos(ang) * 260, my - Math.sin(ang) * 260); g2.addColorStop(0, 'rgba(255,240,200,0.95)'); g2.addColorStop(0.3, 'rgba(255,150,60,0.6)'); g2.addColorStop(1, 'rgba(255,100,40,0)');
          c.strokeStyle = g2; c.lineCap = 'round'; c.lineWidth = 16; c.beginPath(); c.moveTo(mx, my); c.lineTo(mx - Math.cos(ang) * 260, my - Math.sin(ang) * 260); c.stroke();
          c.drawImage(GLOW, mx - 60, my - 60, 120, 120); ball(c, mx, my, 11, '#fff4d0');
        }
        const e = lin(t, IMPACT, IMPACT + 2.2);
        if (t > IMPACT) {
          c.save(); c.globalCompositeOperation = 'lighter';
          const fb = lin(t, IMPACT, IMPACT + 0.1) * (1 - seg(t, 38.4, 40.6)), rr = 60 + e * 420, g3 = c.createRadialGradient(hx0, hy0, 0, hx0, hy0, rr); g3.addColorStop(0, 'rgba(255,230,160,' + (0.9 * (1 - e * 0.7) * fb) + ')'); g3.addColorStop(0.4, 'rgba(255,120,40,' + (0.6 * (1 - e * 0.6) * fb) + ')'); g3.addColorStop(1, 'rgba(255,60,20,0)');
          c.fillStyle = g3; c.fillRect(0, 0, W, H);
          c.fillStyle = 'rgba(255,250,235,' + 0.92 * lin(t, IMPACT, IMPACT + 0.1) * (1 - seg(t, IMPACT + 0.1, IMPACT + 0.9)) + ')'; // lampo con un attacco di 3 fotogrammi, non un salto al bianco c.fillRect(0, 0, W, H);
          c.restore();
          c.fillStyle = 'rgba(120,110,105,' + 0.7 * imp + ')';
          c.beginPath(); for (const a of ash) { const y = (a.y + (t - IMPACT) * a.v) % H, ax = a.x + Math.sin(t + a.y) * 10; c.moveTo(ax + a.s * 0.6, y); c.arc(ax, y, a.s * 0.6, 0, TAU); } c.fill();
        }
      }
    };
  })();
  const REDGLOW = radial(32, [[0, 'rgba(255,90,80,1)'], [0.25, 'rgba(255,60,50,0.5)'], [1, 'rgba(255,40,40,0)']]);
  const GLOW = radial(64, [[0, 'rgba(255,240,200,1)'], [0.3, 'rgba(255,170,80,0.5)'], [1, 'rgba(255,120,40,0)']]);

  // =====================================================================================
  // INQUADRATURA 4, la città dall'alto, poi la mappa con tante città collegate (come l'era civiltà del gioco)
  // =====================================================================================
  const MAPW = 1600; // lato della mappa in unità del mondo, città principale al centro
  const mapWorld = (() => {
    const R = rng(51), land = [];
    const blob = (cx, cy, r, n) => { const p = []; for (let j = 0; j < n; j++) { const a = j / n * TAU, k = 0.75 + 0.35 * Math.sin(a * 3 + cx) + 0.15 * Math.sin(a * 7 + cy) + R() * 0.12; p.push([cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k * 0.85]); } return p; };
    land.push(blob(0, 30, 420, 48), blob(-430, -380, 260, 36), blob(520, -260, 300, 40), blob(-520, 420, 220, 32), blob(560, 460, 200, 30), blob(80, -640, 180, 28));
    const cities = [[0, 0, 70]];
    for (const [x, y] of [[-220, 160], [240, 120], [120, 300], [-260, -120], [-480, -380], [-380, -300], [540, -240], [430, -180], [-520, 430], [560, 470], [100, -620], [-140, -40]]) cities.push([x, y, 22 + R() * 18]);
    for (const q of cities) { q.lights = Array.from({ length: q === cities[0] ? 260 : 50 }, () => { const a = R() * TAU, d = Math.pow(R(), 0.7) * q[2]; return [q[0] + Math.cos(a) * d, q[1] + Math.sin(a) * d, R()]; }); }
    const roads = [];
    cities.forEach((q, i) => { if (!i) return; let best = 0, bd = 1e9; cities.forEach((o, j) => { if (j !== i && j < i) { const d = Math.hypot(o[0] - q[0], o[1] - q[1]); if (d < bd) { bd = d; best = j; } } }); roads.push([q, cities[best]]); });
    roads.push([cities[0], cities[7]], [cities[0], cities[9]], [cities[0], cities[11]]);
    // la città principale vista dall'alto: isolati di 11 unità divisi in lotti, un fiume, parchi; i palazzi sono più alti verso il centro
    const river = x => -14 + 16 * Math.sin(x / 34 + 0.6), lots = [], parks = [], STEP = 11;
    for (let i = -9; i < 9; i++) for (let j = -9; j < 9; j++) {
      const bx = i * STEP + 1.1, by = j * STEP + 1.1, bw = STEP - 2.2, mx = bx + bw / 2, my = by + bw / 2, dist = Math.hypot(mx, my * 1.1) * (1 + 0.12 * Math.sin(Math.atan2(my, mx) * 3));
      if (dist > 92 || Math.abs(my - river(mx)) < 7.5) continue;
      const dens = 1 - dist / 92;
      if (R() < 0.07) { parks.push([bx, by, bw]); continue; }
      const split = R(), cuts = split < 0.3 ? [[0, 0, 1, 1]] : split < 0.65 ? [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]] : [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]];
      for (const [u, v, uw, vh] of cuts) {
        if (R() < 0.12 * (1 - dens)) continue;
        const pad = 0.5;
        lots.push({ x: bx + u * bw + pad, y: by + v * bw + pad, w: uw * bw - 2 * pad, h: vh * bw - 2 * pad, hb: (0.35 + R()) * (0.25 + 3.2 * dens * dens), tone: R(), lit: R() });
      }
    }
    lots.sort((p, q) => p.hb - q.hb);
    return { land, cities, roads, river, lots, parks, STEP };
  })();
  function drawMap(c, cx, cy, z, t, glow) { // la mappa notturna, centro dello schermo (cx, cy) e zoom z
    const { land, cities, roads } = mapWorld, P = (x, y) => [cx + x * z, cy + y * z];
    c.fillStyle = vgrad(c, 0, H, ['#0d2747', '#081a33']); c.fillRect(0, 0, W, H);
    const path = p => { c.beginPath(); smooth(c, p.map(([x, y]) => P(x, y))); };
    for (const p of land) { path(p); c.strokeStyle = 'rgba(90,170,230,0.16)'; c.lineWidth = Math.max(3, 14 * z); c.stroke(); }
    for (const p of land) { path(p); c.fillStyle = '#1e2c22'; c.fill(); c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 1.5; c.stroke(); }
    // strade tra le città, con il traffico che scorre
    c.strokeStyle = 'rgba(255,211,107,0.4)'; c.lineWidth = Math.max(1.2, 2.5 * Math.sqrt(z)); c.beginPath();
    for (const [a, b] of roads) { const p = P(a[0], a[1]), q = P(b[0], b[1]); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); }
    c.stroke();
    c.fillStyle = '#fff2c2';
    roads.forEach(([a, b], i) => { for (let k = 0; k < 2; k++) { const u = ((t * 0.35 + i * 0.37 + k * 0.5) % 1), p = P(lerp(a[0], b[0], u), lerp(a[1], b[1], u)); c.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3); } });
    // la città principale da vicino: isolati, palazzi in prospettiva (il tetto si sposta dal centro della vista in proporzione all'altezza), fiume, strade illuminate
    const gz = clamp((z - 1.2) / 2.5);
    if (gz > 0) {
      const { lots, parks, river, STEP } = mapWorld, C = [cx, cy];
      c.save(); c.globalAlpha = gz;
      const disc = c.createRadialGradient(cx, cy, 60 * z, cx, cy, 110 * z); disc.addColorStop(0, '#24232c'); disc.addColorStop(1, 'rgba(30,44,34,0)');
      c.fillStyle = disc; c.beginPath(); c.arc(cx, cy, 110 * z, 0, TAU); c.fill();
      // fiume con i riflessi
      c.beginPath(); for (let x = -110; x <= 110; x += 4) { const q = P(x, river(x) - 6); c.lineTo(q[0], q[1]); } for (let x = 110; x >= -110; x -= 4) { const q = P(x, river(x) + 6); c.lineTo(q[0], q[1]); } c.closePath();
      c.fillStyle = '#0c2440'; c.fill(); c.strokeStyle = 'rgba(120,170,220,0.35)'; c.lineWidth = Math.max(1, 0.4 * z); c.stroke();
      c.strokeStyle = 'rgba(255,210,140,0.25)'; c.lineWidth = Math.max(1, 0.5 * z); c.beginPath();
      for (let k = 0; k < 14; k++) { const x = -100 + k * 15 + ((t * 2) % 15), q = P(x, river(x) + Math.sin(k * 2.1) * 3); c.moveTo(q[0] - 1.5 * z, q[1]); c.lineTo(q[0] + 1.5 * z, q[1]); } c.stroke();
      for (const [x, y, w] of parks) { const q = P(x, y); c.fillStyle = '#1d3a26'; c.fillRect(q[0], q[1], w * z, w * z); c.fillStyle = '#2c5a36'; for (let k = 0; k < 5; k++) { const tq = P(x + 1.5 + (k * 3.7) % (w - 3), y + 1.5 + (k * 5.3) % (w - 3)); c.beginPath(); c.arc(tq[0], tq[1], 1.1 * z, 0, TAU); c.fill(); } }
      // strade: luce dei lampioni lungo il reticolo, più fitta al centro
      c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
      c.strokeStyle = 'rgba(255,190,100,0.55)'; c.lineWidth = Math.max(1, 0.7 * z); c.beginPath();
      for (let k = -8; k <= 8; k++) { const L = Math.sqrt(Math.max(0, 92 * 92 - k * k * STEP * STEP)), a1 = P(k * STEP, -L), a2 = P(k * STEP, L), b1 = P(-L, k * STEP), b2 = P(L, k * STEP); c.moveTo(a1[0], a1[1]); c.lineTo(a2[0], a2[1]); c.moveTo(b1[0], b1[1]); c.lineTo(b2[0], b2[1]); }
      c.stroke();
      c.fillStyle = '#fff1c8';
      for (let k = -8; k <= 8; k += 2) for (let m = 0; m < 3; m++) { // fari delle auto che scorrono
        const u = ((t * 0.06 + k * 0.137 + m * 0.33) % 1) * 2 - 1, L = Math.sqrt(Math.max(0, 92 * 92 - k * k * STEP * STEP)), q = m % 2 ? P(k * STEP, u * L) : P(u * L, k * STEP);
        c.beginPath(); c.arc(q[0], q[1], Math.max(0.8, 0.45 * z), 0, TAU); c.fill();
      }
      c.restore();
      const kz = z / 75;
      for (const b of lots) {
        const base = [P(b.x, b.y), P(b.x + b.w, b.y), P(b.x + b.w, b.y + b.h), P(b.x, b.y + b.h)], k = b.hb * kz;
        const roof = base.map(q => [q[0] + (q[0] - C[0]) * k, q[1] + (q[1] - C[1]) * k]);
        const wall = mix(mix([58, 56, 72], [78, 66, 60], b.tone), [190, 150, 90], 0.25 * b.lit);
        for (let e = 0; e < 4; e++) { // pareti: quelle rivolte al centro della vista restano visibili
          const n = (e + 1) % 4; c.beginPath(); c.moveTo(base[e][0], base[e][1]); c.lineTo(base[n][0], base[n][1]); c.lineTo(roof[n][0], roof[n][1]); c.lineTo(roof[e][0], roof[e][1]); c.closePath();
          c.fillStyle = css(shade(wall, e % 2 ? -0.15 : 0.05)); c.fill();
        }
        if (k * z > 0.02) { // file di finestre accese sulle pareti alte
          c.strokeStyle = 'rgba(255,210,130,' + 0.5 * b.lit + ')'; c.lineWidth = 1; c.beginPath();
          for (let f = 1; f < 4; f++) for (let e = 0; e < 4; e++) { const n = (e + 1) % 4, u = f / 4, p1 = [lerp(base[e][0], roof[e][0], u), lerp(base[e][1], roof[e][1], u)], p2 = [lerp(base[n][0], roof[n][0], u), lerp(base[n][1], roof[n][1], u)]; c.moveTo(p1[0], p1[1]); c.lineTo(p2[0], p2[1]); }
          c.stroke();
        }
        c.beginPath(); roof.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath();
        const rc = mix(mix([70, 74, 92], [96, 84, 76], b.tone), [130, 140, 170], clamp(b.hb / 4) * 0.35);
        c.fillStyle = css(rc); c.fill();
        c.strokeStyle = css(shade(rc, 0.3)); c.lineWidth = 1; c.beginPath(); c.moveTo(roof[3][0], roof[3][1]); c.lineTo(roof[0][0], roof[0][1]); c.lineTo(roof[1][0], roof[1][1]); c.stroke();
        if (b.hb > 1.8) { const m = [(roof[0][0] + roof[2][0]) / 2, (roof[0][1] + roof[2][1]) / 2]; c.fillStyle = b.lit > 0.5 ? '#ff6a5a' : '#ffe2a0'; c.beginPath(); c.arc(m[0], m[1], Math.max(0.8, 0.3 * z), 0, TAU); c.fill(); }
      }
      c.restore();
    }
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const q of cities) { const p = P(q[0], q[1]), r = q[2] * z * 2.6 * glow * (q === cities[0] ? 1 - 0.75 * gz : 1); c.drawImage(CITYGLOW, p[0] - r, p[1] - r, 2 * r, 2 * r); }
    c.fillStyle = 'rgba(255,236,180,0.9)';
    const ds = Math.max(1.2, Math.min(4, z * 1.6));
    for (const q of cities) { c.globalAlpha = q === cities[0] ? 1 - gz : 1; for (const l of q.lights) { const p = P(l[0], l[1]); if (p[0] > -5 && p[0] < W + 5 && p[1] > -5 && p[1] < H + 5) c.fillRect(p[0] - ds / 2, p[1] - ds / 2, ds, ds * (0.6 + l[2] * 0.4)); } } c.globalAlpha = 1;
    c.restore();
  }
  const CITYGLOW = radial(64, [[0, 'rgba(255,214,120,0.55)'], [0.4, 'rgba(255,190,90,0.2)'], [1, 'rgba(255,170,60,0)']]);
  const mapShot = (c, t) => drawMap(c, 270, 400, zoomAt(t, 48.6, 51.4, 5, 0.33), t, 1);

  // =====================================================================================
  // INQUADRATURA 5, il pianeta che manda un segnale a un altro mondo, poi la galassia piena di segnali
  // =====================================================================================
  const STARS = (() => { const R = rng(71); return Array.from({ length: 220 }, () => [R() * W, R() * H, 0.5 + R() * 1.4, R() * TAU]); })();
  function starfield(c, t, a) {
    c.fillStyle = '#03040c'; c.fillRect(0, 0, W, H);
    const g = c.createRadialGradient(W * 0.7, H * 0.3, 0, W * 0.7, H * 0.3, W); g.addColorStop(0, '#0c1030'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = '#fff';
    for (const s of STARS) { c.globalAlpha = a * (0.35 + 0.5 * Math.abs(Math.sin(t * 1.3 + s[3]))); c.fillRect(s[0], s[1], s[2], s[2]); }
    c.globalAlpha = 1;
  }
  const EARTHTEX = (() => { // la mappa diventa la superficie del pianeta
    const x = layer(512, 512); x.save(); drawMap(x, 256, 256, 0.3, 0, 1.4); x.restore(); return x.canvas;
  })();
  function planet(c, cx, cy, r, t, earth, col) {
    c.save(); c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.clip();
    if (earth) { const s = r * 2.6, off = ((t * 0.04) % 1) * s * 0.3; c.drawImage(EARTHTEX, cx - s / 2 - off, cy - s / 2, s, s); }
    else { // Marte: ruggine con le zone scure e la calotta polare
      c.fillStyle = css(col); c.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      c.fillStyle = css(shade(col, -0.35), 0.55);
      for (const [u, v, a, b] of [[-0.3, -0.1, 0.45, 0.16], [0.25, 0.25, 0.35, 0.12], [0.1, -0.35, 0.3, 0.1], [-0.15, 0.45, 0.4, 0.1]]) { c.beginPath(); c.ellipse(cx + (u + ((t * 0.02) % 2)) * r - r * 0.0, cy + v * r, a * r, b * r, 0.2, 0, TAU); c.fill(); }
      c.fillStyle = 'rgba(250,245,240,0.9)'; c.beginPath(); c.ellipse(cx, cy - r * 0.93, r * 0.38, r * 0.14, 0, 0, TAU); c.fill();
    }
    const g = c.createRadialGradient(cx - r * 0.45, cy - r * 0.4, r * 0.1, cx, cy, r * 1.05); // giorno a sinistra in alto, notte a destra in basso
    g.addColorStop(0, 'rgba(255,255,255,0.18)'); g.addColorStop(0.55, 'rgba(0,0,10,0.05)'); g.addColorStop(1, 'rgba(0,0,10,0.75)');
    c.fillStyle = g; c.fillRect(cx - r, cy - r, 2 * r, 2 * r); c.restore();
    c.strokeStyle = earth ? 'rgba(120,200,255,0.55)' : css(shade(col, 0.4), 0.5); c.lineWidth = Math.max(1.5, r * 0.04); c.beginPath(); c.arc(cx, cy, r + c.lineWidth / 2, 0, TAU); c.stroke();
  }
  const E2 = [372, 560], P2 = [130, 200];
  function signals(c, from, to, t0, t, col, n) { // onde che partono da un mondo verso l'altro
    const dx = to[0] - from[0], dy = to[1] - from[1], D = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    for (let k = 0; k < n; k++) {
      const u = (t - t0 - k * 0.28) / 1.3; if (u < 0 || u > 1) continue;
      const r = u * D, al = Math.sin(u * Math.PI);
      c.strokeStyle = css(col, al); c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.arc(from[0], from[1], r, a - 0.22, a + 0.22); c.stroke();
    }
  }
  const spaceShot = (c, t) => {
    starfield(c, t, seg(t, 50.8, 52));
    const s = zoomAt(t, 50.6, 52.4, 2.2, 1); // il pianeta rimpicciolisce e appare il secondo mondo
    const er = 110 * s, ec = [lerp(270, E2[0], seg(t, 50.6, 52.4)), lerp(400, E2[1], seg(t, 50.6, 52.4))];
    const pa = seg(t, 51.6, 52.6);
    c.save(); c.globalCompositeOperation = 'lighter'; c.drawImage(ATMO, ec[0] - er * 1.4, ec[1] - er * 1.4, er * 2.8, er * 2.8); c.restore();
    planet(c, ec[0], ec[1], er, t, true);
    if (pa > 0) { c.globalAlpha = pa; planet(c, P2[0], P2[1], 58, t, false, [196, 104, 66]); c.globalAlpha = 1; }
    signals(c, E2, P2, 52.3, t, [122, 240, 255], 5);
    const hit = seg(t, 53.6, 53.9) * (1 - seg(t, 54.2, 55));
    if (hit > 0) { c.strokeStyle = 'rgba(255,200,150,' + hit + ')'; c.lineWidth = 3; c.beginPath(); c.arc(P2[0], P2[1], 66 + 30 * seg(t, 53.6, 54.6), 0, TAU); c.stroke(); }
    signals(c, P2, E2, 53.9, t, [255, 170, 130], 4);
  };

  const GAL = (() => { // la galassia a spirale, disegnata una volta sola
    // disegnata a risoluzione doppia e con una nebulosa sfocata sotto le stelle: ingrandita all'ingresso non mostra quadratini
    const R = rng(91), S = 1100, Q = 2, x = layer(S * Q, S * Q), h = S / 2;
    x.scale(Q, Q);
    const puffs = [radial(64, [[0, 'rgba(200,110,230,0.16)'], [1, 'rgba(200,110,230,0)']]), radial(64, [[0, 'rgba(130,170,255,0.16)'], [1, 'rgba(130,170,255,0)']])];
    for (let i = 0; i < 700; i++) {
      const arm = i % 2, d = 0.08 + Math.pow(R(), 0.9) * 0.9, th = d * 4.6 + arm * Math.PI + (R() - 0.5) * 0.7, rr = d * h * 0.95, px = h + Math.cos(th) * rr, py = h + Math.sin(th) * rr, sz = 40 + R() * 60;
      x.drawImage(puffs[R() < 0.4 ? 0 : 1], px - sz / 2, py - sz / 2, sz, sz);
    }
    const core = x.createRadialGradient(h, h, 0, h, h, h * 0.35); core.addColorStop(0, 'rgba(255,236,200,0.9)'); core.addColorStop(0.3, 'rgba(255,200,150,0.35)'); core.addColorStop(1, 'rgba(255,160,200,0)');
    x.fillStyle = core; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 12000; i++) {
      const arm = i % 2, d = Math.pow(R(), 0.8), th = d * 4.6 + arm * Math.PI + (R() - 0.5) * (1.1 - d * 0.5), rr = d * h * 0.95;
      const px = h + Math.cos(th) * rr + (R() - 0.5) * 30, py = h + Math.sin(th) * rr + (R() - 0.5) * 30;
      const cc = R() < 0.3 ? '255,122,245' : R() < 0.5 ? '160,200,255' : '255,240,220';
      x.fillStyle = 'rgba(' + cc + ',' + (0.25 + R() * 0.6) + ')'; const s = 0.45 + R() * 0.9; x.beginPath(); x.arc(px, py, s, 0, TAU); x.fill();
    }
    const nodes = [];
    for (let i = 0; i < 34; i++) { const arm = i % 2, d = 0.25 + R() * 0.68, th = d * 4.6 + arm * Math.PI + (R() - 0.5) * 0.4; nodes.push([Math.cos(th) * d * h * 0.95, Math.sin(th) * d * h * 0.95]); }
    // la casa: un nodo a metà di un braccio; ogni nodo si collega al più vicino già raggiunto, in ordine di distanza
    const home = nodes[0], order = nodes.map((p, i) => [Math.hypot(p[0] - home[0], p[1] - home[1]), i]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
    const links = [];
    order.forEach((i, k) => { if (!k) return; let bj = order[0], bd = 1e9; for (let m = 0; m < k; m++) { const j = order[m], dd = Math.hypot(nodes[i][0] - nodes[j][0], nodes[i][1] - nodes[j][1]); if (dd < bd) { bd = dd; bj = j; } } links.push([bj, i, k]); });
    return { img: x.canvas, S, nodes, links, home };
  })();
  const galaxyShot = (c, t) => {
    starfield(c, t, 1);
    const z = zoomAt(t, 54.0, 56.4, 2.6, 0.82), rot = -0.5 + t * 0.03, g = GAL;
    // il nodo di casa resta dov'era la Terra, poi la galassia si centra
    const u = seg(t, 54.0, 56.4), hp = [g.home[0] * Math.cos(rot) - g.home[1] * Math.sin(rot), g.home[0] * Math.sin(rot) + g.home[1] * Math.cos(rot)];
    const cx = lerp(E2[0] - hp[0] * z, 270, u), cy = lerp(E2[1] - hp[1] * z, 400, u);
    c.save(); c.translate(cx, cy); c.rotate(rot); c.scale(z, z * 0.92);
    c.globalAlpha = seg(t, 54.0, 55.0); c.imageSmoothingQuality = 'high'; c.drawImage(g.img, -g.S / 2, -g.S / 2, g.S, g.S); c.globalAlpha = 1;
    c.restore();
    const P = p => { const x = p[0] * Math.cos(rot) - p[1] * Math.sin(rot), y = p[0] * Math.sin(rot) + p[1] * Math.cos(rot); return [cx + x * z, cy + y * z * 0.92]; };
    c.lineCap = 'round';
    for (const [a, b, k] of g.links) {
      const t0 = 54.2 + k * 0.09, e = lin(t, t0, t0 + 0.6); if (e <= 0) continue;
      const p = P(g.nodes[a]), q = P(g.nodes[b]), m = [lerp(p[0], q[0], e), lerp(p[1], q[1], e)];
      c.strokeStyle = 'rgba(150,245,255,0.75)'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(m[0], m[1]); c.stroke();
      const v = ((t - t0) * 0.8) % 1, pv = [lerp(p[0], q[0], v * e), lerp(p[1], q[1], v * e)];
      c.fillStyle = '#d8fbff'; c.beginPath(); c.arc(pv[0], pv[1], 2.2, 0, TAU); c.fill();
    }
    c.save(); c.globalCompositeOperation = 'lighter';
    g.nodes.forEach((n, i) => { const p = P(n), lit = i === 0 || g.links.some(L => L[1] === i && t > 54.2 + L[2] * 0.09 + 0.6); const r = lit ? 16 : 9; c.globalAlpha = lit ? 1 : 0.5; c.drawImage(NODEGLOW, p[0] - r, p[1] - r, 2 * r, 2 * r); });
    c.restore(); c.globalAlpha = 1;
    // titolo finale
    const ta = seg(t, 56.6, 57.6);
    if (ta > 0) {
      c.fillStyle = 'rgba(0,0,0,' + 0.45 * ta + ')'; c.fillRect(0, 0, W, H);
      c.save(); c.globalAlpha = ta; c.textAlign = 'center';
      c.font = '900 92px Inter, sans-serif'; c.letterSpacing = '14px'; c.shadowColor = 'rgba(255,138,76,0.85)'; c.shadowBlur = 40; c.fillStyle = '#fff';
      c.translate(W / 2 + 7, 420); c.scale(lerp(0.92, 1, ta), lerp(0.92, 1, ta)); c.fillText('GENESI', 0, 0);
      c.shadowBlur = 0; c.letterSpacing = '0px'; c.font = '500 24px Inter, sans-serif'; c.fillStyle = '#e8eef5'; c.globalAlpha = seg(t, 57.2, 58.2); c.fillText('L\'evoluzione nelle tue mani', -7, 60);
      c.restore();
    }
  };
  const ATMO = radial(64, [[0, 'rgba(80,160,255,0)'], [0.66, 'rgba(80,160,255,0)'], [0.72, 'rgba(110,190,255,0.45)'], [1, 'rgba(80,160,255,0)']]);
  const NODEGLOW = radial(32, [[0, '#fff'], [0.2, '#7af0ff'], [0.45, 'rgba(122,240,255,0.3)'], [1, 'rgba(122,240,255,0)']]);

  // =====================================================================================
  // montaggio
  // =====================================================================================
  const SHOTS = [
    { t0: 0, t1: 19.3, draw: micro },
    { t0: 18.5, t1: 24.0, draw: cambrian },
    { t0: 23.2, t1: 49.0, draw: side },
    { t0: 48.2, t1: 51.4, draw: mapShot },
    { t0: 50.6, t1: 54.8, draw: spaceShot },
    { t0: 54.0, t1: 60, draw: galaxyShot },
  ];
  const CAPS = [ // tra una didascalia e la successiva restano pochi decimi di secondo: il fondo scuro resta, cambia solo il testo. L'ultimo numero è l'era del gioco che la didascalia racconta: la usa soundtrack.js
    [0.7, 5.8, 'Oltre 4 miliardi di anni fa', 'Nel brodo primordiale, gli atomi si legano in catene.', 0],
    [6.2, 9.9, 'Circa 4,2 miliardi di anni fa', 'LUCA: l\'ultimo antenato comune universale.', 2],
    [10.2, 14.4, 'Circa 2 miliardi di anni fa', 'Un batterio inglobato diventa il mitocondrio.', 4],
    [14.7, 19.1, 'Pluricellulari', 'Le cellule restano unite: nascono i pluricellulari.', 5],
    [19.4, 24.4, 'Circa 540 milioni di anni fa', 'Esplosione cambriana: compaiono molti nuovi animali.', 6],
    [24.7, 28.2, 'Età dei pesci', 'I pesci: i primi animali con la colonna vertebrale.', 7],
    [28.5, 31.9, 'Devoniano', 'I primi tetrapodi escono dall\'acqua.', 8],
    [32.2, 35.5, 'Circa 230 milioni di anni fa', 'Poi i dinosauri: oltre 160 milioni di anni sulla Terra.', 9],
    [35.8, 39.2, '66 milioni di anni fa', 'L\'asteroide: si estinguono i dinosauri, ma non gli uccelli.', 9],
    [39.5, 42.2, '', 'I piccoli mammiferi sopravvivono e si diversificano.', 10],
    [42.5, 45.1, 'Circa 300.000 anni fa', 'Dai primati, in milioni di anni: Homo sapiens.', 11],
    [45.4, 48.7, 'Circa 10.000 anni fa', 'Agricoltura e villaggi, poi le prime città.', 12],
    [49.0, 51.7, 'Oggi', 'Più di 8 miliardi di persone, città collegate.', 12],
    [52.0, 54.4, 'Forse, un giorno', 'Un segnale verso un altro mondo.', 13],
    [54.7, 56.8, 'Forse', 'Una rete di segnali tra le stelle.', 14],
  ];
  const DURATION = 60;

  function wrap(c, text, maxW) {
    const words = text.split(' '), lines = []; let cur = '';
    for (const w of words) { const n = cur ? cur + ' ' + w : w; if (c.measureText(n).width > maxW && cur) { lines.push(cur); cur = w; } else cur = n; }
    lines.push(cur); return lines;
  }
  function caption(c, t) {
    // il fondo scuro scavalca le pause brevi tra due didascalie, così non pulsa
    const back = Math.max(0, ...CAPS.map(([t0, t1]) => Math.min(lin(t, t0 - 0.5, t0), 1 - lin(t, t1, t1 + 0.5))));
    if (back > 0) {
      const g = c.createLinearGradient(0, H - 300, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.45, 'rgba(0,0,0,' + 0.6 * back + ')'); g.addColorStop(1, 'rgba(0,0,0,' + 0.85 * back + ')');
      c.fillStyle = g; c.fillRect(0, H - 300, W, 300);
    }
    for (const [t0, t1, label, text] of CAPS) {
      const a = Math.min(lin(t, t0, t0 + 0.45), 1 - lin(t, t1 - 0.4, t1));
      if (a <= 0) continue;
      c.save();
      c.globalAlpha = a;
      c.translate(0, (1 - eio(lin(t, t0, t0 + 0.6))) * 14);
      c.font = '600 31px Inter, sans-serif'; c.textAlign = 'center';
      const lines = wrap(c, text, W - 56), lh = 40, y0 = H - 70 - (lines.length - 1) * lh;
      if (label) { c.font = '800 21px Inter, sans-serif'; c.fillStyle = '#ff8a4c'; c.fillText(label.toUpperCase(), W / 2, y0 - 46); }
      c.font = '600 31px Inter, sans-serif'; c.fillStyle = '#fff'; c.shadowColor = 'rgba(0,0,0,0.8)'; c.shadowBlur = 8;
      lines.forEach((l, i) => c.fillText(l, W / 2, y0 + i * lh));
      c.restore();
    }
  }
  const off = layer(W, H);
  function render(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    let prev = null;
    for (const s of SHOTS) {
      if (t < s.t0 || t >= s.t1) continue;
      if (!prev) { ctx.save(); s.draw(ctx, t); ctx.restore(); }
      else { // dissolvenza incrociata durante la sovrapposizione con l'inquadratura precedente
        off.setTransform(1, 0, 0, 1, 0, 0); off.globalAlpha = 1; off.clearRect(0, 0, W, H);
        off.save(); s.draw(off, t); off.restore();
        ctx.globalAlpha = eio(lin(t, s.t0, prev.t1)); ctx.drawImage(off.canvas, 0, 0); ctx.globalAlpha = 1;
      }
      prev = s;
    }
    caption(ctx, t);
    const fin = Math.min(lin(t, 0, 0.6), 1 - lin(t, DURATION - 0.6, DURATION));
    if (fin < 1) { ctx.fillStyle = 'rgba(0,0,0,' + (1 - fin) + ')'; ctx.fillRect(0, 0, W, H); }
  }
  const joints = t => { probe = []; render(t); const r = probe; probe = null; return r; };
  window.FILM = { render, joints, duration: DURATION, captions: CAPS.map(([t0, t1, , text, era]) => ({ t0, t1, text, era })), ready: document.fonts.load('600 31px Inter').then(() => document.fonts.load('800 21px Inter')).then(() => document.fonts.load('900 80px Inter')) };
})();

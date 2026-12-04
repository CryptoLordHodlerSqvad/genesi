// Velocità e percezione si vedono nel corpo: per ogni piano corporeo e dieta disegna lo stesso organismo ai livelli
// 0 e 2 di velocità (percezione a 1) e di percezione (velocità a 1) e conta i pixel che cambiano; controlla anche che
// ogni livello, in tutti gli otto fotogrammi e con il massimo delle parti, resti dentro il riquadro dello sprite (ext: davanti, metà larghezza, dietro),
// altrimenti nell'atlante verrebbe tagliato.
// Uso: node forms.js   (esce con 1 se un controllo fallisce)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'web', 'js', 'sim.js'), 'utf8');
const body = src.slice(src.indexOf('  const PLANS = {'), src.indexOf('  function newAtlas()'));

(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setContent('<canvas id="c" width="200" height="200"></canvas>');
  await p.addScriptTag({ content: 'const TAU = Math.PI * 2; let plan = "", P = null; const clamp = (v, a, b) => Math.max(a, Math.min(b, v));\n' + body + '\nwindow.G = { PLANS, tones, set: k => { plan = k; P = PLANS[k]; } };' });
  const rows = await p.evaluate(() => {
    const c = document.getElementById('c').getContext('2d', { willReadFrequently: true }), out = [];
    // disegna in scala con lo sprite grande 180 px; restituisce i pixel e quanti cadono fuori da ext
    const draw = (k, diet, sp, se, ph = 1) => {
      const P = G.PLANS[k], L = P.L(1), e = P.ext(L, sp), eb = e.length > 2 ? e[2] : e[0], s = 90 / Math.max(e[0], e[1], eb) * 0.8;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 200, 200);
      c.setTransform(s, 0, 0, s, 100, 100); c.save();
      P.paint(c, L, diet ? 20 : 150, diet, 5, ph, G.tones(diet ? 20 : 150, diet, 1), sp, se); c.restore();
      const d = c.getImageData(0, 0, 200, 200).data, x0 = 100 - eb * s - 1, x1 = 100 + e[0] * s + 1, y0 = 100 - e[1] * s - 1, y1 = 100 + e[1] * s + 1;
      let outside = 0;
      for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) if (d[(y * 200 + x) * 4 + 3] > 40 && (x < x0 || x > x1 || y < y0 || y > y1)) outside++;
      return { d, outside };
    };
    const diff = (a, b) => { let n = 0; for (let i = 3; i < a.length; i += 4) if ((Math.abs(a[i] - b[i]) > 40 || Math.abs(a[i - 3] - b[i - 3]) + Math.abs(a[i - 2] - b[i - 2]) + Math.abs(a[i - 1] - b[i - 1]) > 90)) n++; return n; };
    // quota dei pixel oltre 1,4 raggi dal centro che cadono davanti (x > 0, la direzione del moto)
    const ahead = (k, diet) => {
      const P = G.PLANS[k], L = P.L(1), e = P.ext(L, 2), s = 90 / Math.max(e[0], e[1], e.length > 2 ? e[2] : e[0]) * 0.8, R = 1.4 * L * s, d = draw(k, diet, 2, 1).d;
      let f = 0, b = 0;
      for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) if (d[(y * 200 + x) * 4 + 3] > 40 && Math.abs(x - 100) > R) { if (x > 100) f++; else b++; }
      return f / Math.max(1, f + b);
    };
    for (const k of Object.keys(G.PLANS)) {
      G.set(k);
      for (const diet of [0, 1]) {
        const v = {}; let outside = 0;
        for (const [sp, se] of [[0, 1], [1, 1], [2, 1], [1, 0], [1, 2]]) { v[sp + '' + se] = draw(k, diet, sp, se).d; for (let f = 0; f < 8; f++) outside = Math.max(outside, draw(k, diet, sp, se, f / 8 * Math.PI * 2).outside); }
        // il flagello delle cellule spinge da dietro: davanti la cellula sembrerebbe andare all'indietro
        out.push({ k, diet, speed: diff(v['01'], v['21']), ahead: G.PLANS[k].paint.name === 'paintCell' ? ahead(k, diet) : 0, sense: G.PLANS[k].senseless ? null : diff(v['10'], v['12']), outside });
      }
    }
    return out;
  });
  let failed = 0;
  for (const r of rows) {
    const ok = r.speed >= 60 && (r.sense === null || r.sense >= 20) && r.outside === 0 && r.ahead < 0.1;
    if (!ok) failed++;
    console.log((ok ? 'PASS ' : 'FAIL ') + r.k.padEnd(10) + (r.diet ? 'predatore' : 'erbivoro ') + '  pixel cambiati velocità 0→2: ' + String(r.speed).padStart(5) + '  percezione 0→2: ' + String(r.sense === null ? '-' : r.sense).padStart(5) + '  fuori dallo sprite: ' + r.outside + (r.ahead >= 0.1 ? '  flagello davanti: ' + Math.round(r.ahead * 100) + '%' : ''));
  }
  console.log('ERRORI JS:', errs.length ? errs.join('\n') : 'nessuno');
  console.log(failed || errs.length ? 'forme: ' + failed + ' controlli falliti' : 'forme: ok');
  await b.close();
  process.exit(failed || errs.length ? 1 : 0);
})();

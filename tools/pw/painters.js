// Galleria dei pittori degli organismi, senza far girare la simulazione: per ogni piano corporeo, dieta e numero
// di arti disegna tutti i fotogrammi dell'atlante ingranditi, con il riquadro ext (rosso: lo sprite viene tagliato lì)
// e l'ombra fp (azzurra), più tre taglie a grandezza reale su un telefono (2,5 pixel per px CSS).
// Uso: node painters.js <cartella uscita> [piani, es. pesce,dino] [fotogrammi mostrati, per guardarli più da vicino]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [OUT, ONLY, SHOW] = process.argv.slice(2);
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'web', 'js', 'sim.js'), 'utf8');
const body = src.slice(src.indexOf('  const PLANS = {'), src.indexOf('  function newAtlas()'));
// righe: dieta e arti, poi i livelli di velocità e percezione (spLv e seLv in sim.js), uno alla volta, con l'altro a 1
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setContent('<body style="margin:0;background:#222"><canvas id="c"></canvas></body>');
  await p.addScriptTag({ content: 'const TAU = Math.PI * 2; let plan = "", P = null; const clamp = (v, a, b) => Math.max(a, Math.min(b, v));\n' + body + '\nwindow.G = { PLANS, tones, FR, set: k => { plan = k; P = PLANS[k]; } };' });
  for (const k of await p.evaluate(() => Object.keys(G.PLANS))) {
    if (ONLY && !ONLY.split(',').includes(k)) continue;
    await p.evaluate(([k, show]) => {
      const P = G.PLANS[k], FR = +show || G.FR, Z = 230, BG = { micro: '#0f3a31', sea: '#0b3d5c', land: '#4d4a22' }[P.env];
      G.set(k);
      const rows = []; for (const diet of [0, 1]) for (const l of P.parts ? (diet ? [2] : [1, 3, 5]) : [2]) rows.push([diet, l, 1, 1]);
      for (const diet of [0, 1]) for (const [sp, se] of [[0, 1], [2, 1], [1, 0], [1, 2]]) if (!(se !== 1 && P.senseless)) rows.push([diet, 2, sp, se]);
      const cv = document.getElementById('c'), c = cv.getContext('2d');
      cv.width = 200 + FR * Z + 420; cv.height = rows.length * Z + 30;
      c.fillStyle = '#222'; c.fillRect(0, 0, cv.width, cv.height);
      c.fillStyle = '#ddd'; c.font = '14px sans-serif'; c.fillText(k + '  FR=' + G.FR + '  rosso: ext, azzurro: ombra fp', 6, 18);
      rows.forEach(([diet, l, sp, se], r) => {
        const y0 = 30 + r * Z, hue = diet ? 20 : 150, T = G.tones(hue, diet), L = P.L(1), e = P.ext(L, sp), eb = e.length > 2 ? e[2] : e[0], s = (Z / 2 - 4) / Math.max(e[0], e[1], eb);
        c.fillStyle = '#ddd'; c.fillText((diet ? 'predatore' : 'erbivoro') + (P.parts ? '  ' + P.parts.key + '=' + P.parts.n(l) : ''), 6, y0 + Z / 2); c.fillText('velocità ' + sp + ' sensi ' + se, 6, y0 + Z / 2 + 18);
        for (let f = 0; f < FR; f++) {
          const x0 = 200 + f * Z;
          c.fillStyle = BG; c.fillRect(x0 + 1, y0 + 1, Z - 2, Z - 2);
          c.save(); c.translate(x0 + Z / 2, y0 + Z / 2); c.scale(s, s);
          c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(0, 0, L * P.fp[0], L * P.fp[1], 0, 0, TAU); c.fill();
          c.save(); c.beginPath(); c.rect(-eb, -e[1], eb + e[0], 2 * e[1]); c.clip();
          P.paint(c, L, hue, diet, l, f / G.FR * TAU, T, sp, se); c.restore();
          c.strokeStyle = '#f44'; c.lineWidth = 1 / s; c.strokeRect(-eb, -e[1], eb + e[0], 2 * e[1]);
          c.strokeStyle = '#6cf'; c.beginPath(); c.ellipse(0, 0, L * P.fp[0], L * P.fp[1], 0, 0, TAU); c.stroke();
          c.restore();
        }
        const x0 = 200 + FR * Z + 4; c.fillStyle = BG; c.fillRect(x0, y0 + 1, 412, Z - 2);
        [0.6, 1, 1.8].forEach((sz, i) => {
          const L = P.L(sz); c.save(); c.translate(x0 + 60 + i * 140, y0 + Z / 2); c.rotate(-0.5); c.scale(2.5, 2.5);
          P.paint(c, L, hue, diet, l, 1, T, sp, se); c.restore();
        });
      });
    }, [k, SHOW]);
    await (await p.$('#c')).screenshot({ path: path.join(OUT, 'paint-' + k + '.png') });
  }
  console.log('ERRORI JS:', errs.length ? errs.join('\n') : 'nessuno');
  await b.close();
})();

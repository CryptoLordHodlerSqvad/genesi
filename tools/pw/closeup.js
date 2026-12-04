// Primi piani degli organismi: per ogni era sceglie alcuni individui diversi (taglia, dieta, arti) e li ritaglia
// ingranditi dallo schermo vero, in più fotogrammi consecutivi, per giudicare forme e animazione come le vede il giocatore.
// Con uno zoom (es. 2.5) ingrandisce la camera al centro e ritaglia in proporzione: forme come al massimo ingrandimento.
// Uso: node closeup.js <url index.html> <cartella uscita> [ere, es. 2-11 | 6,9] [fotogrammi] [zoom]
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const [URL, OUT, RANGE = '2-11', FRAMES = 6, ZOOM = 1] = process.argv.slice(2);
const eras = RANGE.includes('-') ? (([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i))(RANGE.split('-').map(Number)) : RANGE.split(',').map(Number);
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await chromium.launch();
  const errs = [];
  for (const era of eras) {
    const ctx = await b.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 3 });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push('era ' + era + ': ' + e.message));
    await p.goto(URL);
    await p.waitForTimeout(400);
    await p.evaluate(to => {
      localStorage.clear();
      const s = Game.s;
      while (s.era < to) {
        for (const g of Game.eraGens()) s.owned[g] = Math.max(CFG.ADV_MIN, s.owned[g]);
        Game.advance();
        if (s.pendingEvent) { Game.resolveEvent(0); Game.advance(); }
        if (s.pendingMut) Game.chooseMutation(s.pendingMut[0]);
      }
    }, era);
    for (let i = 0; i < 8; i++) { const c = await p.$('#modal:not(.hidden) .mcard, #modal:not(.hidden) .choice, #modal:not(.hidden) [data-close], #disc:not(.hidden) button'); if (!c) break; await c.click().catch(() => {}); await p.waitForTimeout(120); }
    await p.waitForTimeout(20000);
    const box = await (await p.$('#cv')).boundingBox();
    // solo la scena: barre e pulsanti sopra il palco nascosti, per vedere gli organismi interi
    await p.addStyleTag({ content: '* { visibility: hidden !important; } #cv { visibility: visible !important; }' });
    if (+ZOOM !== 1) { await p.evaluate(z => Sim.zoomAt(Sim.W / 2, Sim.H / 2, z), +ZOOM); await p.waitForTimeout(1500); }
    // individui ben distinti: il più piccolo, il più grande, un predatore, arti minimi e massimi
    const picks = await p.evaluate(() => {
      const seen = new Map();
      for (let y = 6; y < Sim.H; y += 6) for (let x = 6; x < Sim.W; x += 6) { const w = Sim.toWorld(x, y), h = Sim.pick(w.x, w.y); if (h && h.kind === 'organism') seen.set(h.ref, Sim.inspect(h.ref)); }
      const all = [...seen.entries()].map(([ref, ins]) => ({ ref, ins, v: Object.fromEntries(ins.props.map(r => [r.key, r.value])) }));
      const by = (f, d) => all.slice().sort((a, b) => d * (f(a) - f(b)))[0];
      const out = [by(a => a.v.size, 1), by(a => a.v.size, -1), all.find(a => a.v.diet === 1), by(a => a.v.limbs || a.v.cells || a.v.legs || 0, 1), by(a => a.v.limbs || a.v.cells || a.v.legs || 0, -1)].filter(Boolean);
      window.__picks = [...new Set(out)].map(a => a.ref);
      return window.__picks.map(r => { const i = Sim.inspect(r); return i.props.map(x => x.key + '=' + x.text).join(' '); });
    });
    const rows = [];
    for (let f = 0; f < +FRAMES; f++) {
      const pos = await p.evaluate(() => window.__picks.map(r => { const i = Sim.inspect(r), q = i && Sim.toScreen(i.x, i.y); return q ? [q.x, q.y] : null; }));
      const shots = [];
      for (const q of pos) {
        if (!q) { shots.push(null); continue; }
        if (+ZOOM !== 1) { // ingrandito, la camera segue l'individuo: lo porta al centro e aspetta un fotogramma
          const c = await p.evaluate(([i, x, y]) => new Promise(ok => { const r = window.__picks[i], o = Sim.inspect(r); if (!o) return ok(null); const s = Sim.toScreen(o.x, o.y); Sim.panBy(Sim.W / 2 - s.x, Sim.H / 2 - s.y); requestAnimationFrame(() => requestAnimationFrame(() => { const o2 = Sim.inspect(r), s2 = o2 && Sim.toScreen(o2.x, o2.y); ok(s2 ? [s2.x, s2.y] : null); })); }), [pos.indexOf(q), q[0], q[1]]);
          if (c) { q[0] = c[0]; q[1] = c[1]; }
        }
        const R = 34 * +ZOOM, vp = p.viewportSize(), clip = { x: Math.min(Math.max(box.x, box.x + q[0] - R), Math.min(vp.width, box.x + box.width) - 2 * R), y: Math.min(Math.max(box.y, box.y + q[1] - R), Math.min(vp.height, box.y + box.height) - 2 * R), width: 2 * R, height: 2 * R };
        shots.push((await p.screenshot({ clip })).toString('base64'));
      }
      rows.push(shots);
      await p.waitForTimeout(90);
    }
    const name = await p.evaluate(() => ERAS[Game.s.era].name);
    const sp = await b.newPage({ viewport: { width: 1300, height: 900 } });
    await sp.setContent('<body style="margin:0;background:#222;color:#ddd;font:12px sans-serif"><div style="padding:4px">' + era + ' ' + name + '</div>' +
      picks.map((t, i) => '<div style="display:flex;align-items:center;gap:2px;margin:2px"><div style="width:250px;padding:2px">' + t + '</div>' + rows.map(r => r[i] ? '<img style="width:170px" src="data:image/png;base64,' + r[i] + '">' : '').join('') + '</div>').join('') + '</body>');
    await sp.screenshot({ path: path.join(OUT, 'close-era' + String(era).padStart(2, '0') + (+ZOOM !== 1 ? '-z' + ZOOM : '') + '.png'), fullPage: true });
    await sp.close(); await ctx.close();
    console.log('era', era, name, picks.length, 'individui');
  }
  console.log('ERRORI JS:', errs.length ? errs.join('\n') : 'nessuno');
  await b.close();
})();

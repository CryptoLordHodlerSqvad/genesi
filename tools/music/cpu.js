// Costo in tempo reale in Chromium headless. Uso: node cpu.js <secondi per scenario> <file.m4a ...>
// Ogni file viene decodificato e suonato in loop (loopStart/loopEnd dal .json accanto al file).
// Per ogni scenario due finestre: (1) senza rallentamento, CPU dell'albero di processi da /proc
// (il rallentamento CDP fa girare a vuoto il renderer e coprirebbe tutto); (2) con CPU rallentata 4×,
// tempo dei task del thread principale (CDP), cioè il costo che compete con il frame del gioco.
// L'albero parte da questo processo node. "silent" = AudioContext attivo senza musica: è la base da sottrarre.
const { chromium } = require('../pw/node_modules/playwright');
const fs = require('fs'), path = require('path');
const [secs, ...files] = process.argv.slice(2);
const HZ = 100;
function tree(root) {
  const kids = {}; for (const d of fs.readdirSync('/proc')) if (/^\d+$/.test(d)) {
    try { const st = fs.readFileSync(`/proc/${d}/stat`, 'utf8'), pp = +st.slice(st.lastIndexOf(')') + 2).split(' ')[1]; (kids[pp] = kids[pp] || []).push(+d); } catch (e) { }
  }
  const out = [], q = [root]; while (q.length) { const p = q.pop(); out.push(p); q.push(...(kids[p] || [])); } return out;
}
function usage(root) {
  let ticks = 0, rss = 0;
  for (const p of tree(root)) try {
    const f = fs.readFileSync(`/proc/${p}/stat`, 'utf8').slice(0).split(') ')[1].split(' ');
    ticks += +f[11] + +f[12]; rss += +f[21] * 4096;
  } catch (e) { }
  return { ticks, rss };
}
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const pid = process.pid, p = await b.newPage(), cdp = await p.context().newCDPSession(p);
  await p.route('http://music.test/**', r => { const f = decodeURIComponent(new URL(r.request().url()).pathname.slice(1)); r.fulfill(f ? { contentType: 'audio/mp4', body: fs.readFileSync(f) } : { contentType: 'text/html', body: '<!doctype html>' }); });
  await p.goto('http://music.test/');
  await p.addScriptTag({ content: fs.readFileSync(path.join(__dirname, '..', '..', 'web', 'js', 'audio.js'), 'utf8') });
  await cdp.send('Performance.enable');
  const metric = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  await p.evaluate(() => { window.ac = new AudioContext(); const g = ac.createGain(); g.gain.value = 0; const o = ac.createConstantSource(); o.connect(g); g.connect(ac.destination); o.start(); });
  await p.waitForTimeout(2000);
  const state = await p.evaluate(() => [ac.state, ac.currentTime.toFixed(2), ac.sampleRate, ac.baseLatency]);
  console.log('context', JSON.stringify(state));
  for (const sc of ['silent', ...files]) {
    if (sc !== 'silent') {
      const lp = JSON.parse(fs.readFileSync(sc + '.json', 'utf8'));
      await p.evaluate(async ({ url, lp }) => {
        window.an = window.an || ac.createAnalyser(); an.connect(ac.destination);
        const buf = await ac.decodeAudioData(await (await fetch(url)).arrayBuffer());
        fixSeam([...Array(buf.numberOfChannels)].map((_, c) => buf.getChannelData(c)), lp.loopStart, lp.loopEnd);
        const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = lp.loopStart / buf.sampleRate; s.loopEnd = lp.loopEnd / buf.sampleRate;
        s.connect(an); s.start(0, s.loopStart); window.src = s;
      }, { url: 'http://music.test/' + encodeURIComponent(sc), lp });
      await p.waitForTimeout(3000);
    }
    await cdp.send('HeapProfiler.collectGarbage');
    const u0 = usage(pid), t0 = Date.now(), c0 = await p.evaluate(() => ac.currentTime);
    await p.waitForTimeout(Number(secs) * 1000);
    const u1 = usage(pid), wall = (Date.now() - t0) / 1000, c1 = await p.evaluate(() => ac.currentTime);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const m0 = await metric(), t1 = Date.now();
    await p.waitForTimeout(Number(secs) * 1000);
    const m1 = await metric(), wall4 = (Date.now() - t1) / 1000;
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    const level = await p.evaluate(() => { if (!window.an) return null; const d = new Float32Array(an.fftSize); an.getFloatTimeDomainData(d); return Math.sqrt(d.reduce((s, x) => s + x * x, 0) / d.length); });
    console.log(JSON.stringify({
      scenario: path.basename(sc), wallS: +wall.toFixed(1), audioClockS: +(c1 - c0).toFixed(1),
      treeCpuPctOfOneCore: +(100 * (u1.ticks - u0.ticks) / HZ / wall).toFixed(1),
      mainThreadMsPerS_at4x: +(1000 * (m1.TaskDuration - m0.TaskDuration) / wall4).toFixed(2),
      scriptMsPerS_at4x: +(1000 * (m1.ScriptDuration - m0.ScriptDuration) / wall4).toFixed(2),
      jsHeapMB: +(m1.JSHeapUsedSize / 1e6).toFixed(2), treeRssMB: +(u1.rss / 1e6).toFixed(0), outRms: level && +level.toFixed(4),
    }));
    if (sc !== 'silent') { await p.evaluate(() => { src.stop(); src.disconnect(); window.src = null; }); await p.waitForTimeout(2000); }
  }
  await b.close();
})();

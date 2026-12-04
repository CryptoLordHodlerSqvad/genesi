// Presentazione al primo avvio: parte da sola a schermo intero, "Salta" e la fine del video portano al benvenuto,
// si rivede da Altro, il tasto indietro la chiude, e con un salvataggio non ricompare.
// Audio: il video ha la sua colonna sonora; se il browser rifiuta l'audio senza un gesto (come iPhone al primo avvio)
// parte muto e un tocco lo accende; dove l'audio è permesso (APK) parte con il suono. Mentre suona la musica dell'era
// tace e torna dopo "Salta" o la fine; con "Musica" spenta il video resta muto.
// Uso: node intro.js <url index.html> [cartella]
const { chromium } = require('playwright');
const URL = process.argv[2];
let bad = 0; const check = (n, ok, d) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (d === undefined ? '' : '  ' + JSON.stringify(d))); if (!ok) bad++; };
async function open(args) {
  const b = await chromium.launch({ args }); const p = await b.newPage({ viewport: { width: 390, height: 800 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const st = () => p.evaluate(() => {
    const v = document.getElementById('introVid'), pill = document.getElementById('introSound'), m = Sfx.state();
    return { film: document.getElementById('modal').classList.contains('film'), video: !!v, playing: !!v && !v.paused && v.currentTime > 0, muted: !!v && v.muted, pill: !!pill && !pill.classList.contains('hidden'), audioBytes: v ? v.webkitAudioDecodedByteCount : 0, welcome: (document.getElementById('modalCard').textContent || '').indexOf('Comincia') >= 0, voices: m.voices, track: m.track, musicRms: +m.musicRms.toFixed(5) };
  });
  const until = async (fn, ms) => { const t = Date.now(); let s; do { s = await st(); if (fn(s)) return s; await p.waitForTimeout(200); } while (Date.now() - t < ms); return s; };
  const started = () => p.waitForFunction(() => { const v = document.getElementById('introVid'); return v && v.currentTime > 0.3; }, null, { timeout: 15000 }).catch(() => {});
  await p.goto(URL);
  await started();
  return { b, p, errs, st, until, started };
}
const silent = s => s.voices === 0 && s.musicRms < 1e-4;

(async () => {
  // Chromium di Playwright, come Safari su iPhone, rifiuta l'audio senza un gesto
  const { b, p, errs, st, until, started } = await open([]);
  const eraTrack = await p.evaluate(() => MUSIC[Game.s.era].file);
  let s = await st();
  check('primo avvio: presentazione a schermo intero che parte da sola', s.film && s.playing, s);
  check('audio rifiutato senza gesto: parte muta con "Tocca per l\'audio"', s.muted && s.pill, s);
  s = await until(x => x.audioBytes > 0, 5000);
  check('il video ha una traccia audio (il browser la decodifica)', s.audioBytes > 0, s.audioBytes);
  await p.click('#introVid'); await p.waitForTimeout(800); s = await st();
  check('un tocco accende l\'audio e il video continua', s.playing && !s.muted && !s.pill, s);
  check('il tocco sblocca l\'audio ma la musica dell\'era tace durante la presentazione', silent(s) && await p.evaluate(() => Sfx.state().ctx === 'running'), s);
  await p.click('#introSkip'); await p.waitForTimeout(300); s = await st();
  check('"Salta" porta al benvenuto', !s.film && !s.video && s.welcome, s);
  s = await until(x => x.voices === 1 && x.musicRms > 1e-3, 8000);
  check('dopo "Salta" torna la musica dell\'era, una sola voce', s.track === eraTrack && s.voices === 1 && s.musicRms > 1e-3, s);
  await p.click('#modalCard [data-close]'); await p.waitForTimeout(300);
  await p.click('[data-tab=more]'); await p.click('#bIntro');
  await started();
  s = await until(x => silent(x), 3000);
  check('Altro → "Rivedi la presentazione" la fa ripartire, con l\'audio (il clic è un gesto)', s.film && s.playing && !s.muted && !s.pill, s);
  check('durante la presentazione la musica dell\'era sfuma e tace', silent(s), s);
  // il server di prova non serve i video a pezzi, quindi non si può saltare alla fine: si simula l'evento
  await p.evaluate(() => document.getElementById('introVid').dispatchEvent(new Event('ended'))); await p.waitForTimeout(300); s = await st();
  check('a fine video si chiude da sola', !s.film && !s.video, s);
  s = await until(x => x.voices === 1 && x.musicRms > 1e-3, 8000);
  check('a fine video torna la musica dell\'era', s.track === eraTrack && s.voices === 1 && s.musicRms > 1e-3, s);
  await p.click('#bIntro'); await p.waitForTimeout(500);
  const back = await p.evaluate(() => window.onBackButton()); s = await st();
  check('tasto indietro: chiude la presentazione', back === true && !s.film && !s.video, s);
  await p.click('[data-set=music]'); await until(x => x.voices === 0, 3000);
  await p.click('#bIntro'); await started(); s = await st();
  check('"Musica" spenta: la presentazione resta muta', s.film && s.playing && s.muted && !s.pill, s);
  await p.click('#introSkip'); await p.waitForTimeout(1500); s = await st();
  check('"Musica" spenta: dopo la presentazione la musica resta spenta', !s.video && silent(s), s);
  await p.evaluate(() => Game.save()); await p.reload(); await p.waitForTimeout(1500); s = await st();
  check('con un salvataggio la presentazione non ricompare', !s.film && !s.video, s);
  check('nessun errore JS', errs.length === 0, errs);
  await b.close();

  // Dove l'audio senza gesto è permesso (l'APK: setMediaPlaybackRequiresUserGesture(false)) parte subito con il suono
  const a = await open(['--autoplay-policy=no-user-gesture-required']);
  s = await a.st();
  check('audio permesso: la presentazione parte con il suono, senza "Tocca per l\'audio"', s.film && s.playing && !s.muted && !s.pill, s);
  check('audio permesso: nessun errore JS', a.errs.length === 0, a.errs);
  await a.b.close();
  process.exit(bad ? 1 : 0);
})();

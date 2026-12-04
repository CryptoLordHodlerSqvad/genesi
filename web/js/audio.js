'use strict';
// Audio del gioco: effetti sintetizzati con WebAudio e musica di sottofondo per era (file in music/, elenco in music.js).
// Un solo AudioContext: effetti e musica hanno ciascuno un guadagno sul master, così si accendono e spengono a parte.
// Della musica si tiene decodificata solo l'era sul palco (e la successiva durante la dissolvenza): ~35 MB a brano.

// L'AAC ricostruisce in modo un po' diverso i due lati della giuntura del loop: i campioni dopo loopEnd sono la
// continuazione naturale della fine, quindi si dissolvono nei primi f campioni dopo loopStart. La usano anche i tools.
function fixSeam(channels, loopStart, loopEnd, f = 1024) {
  for (const d of channels) for (let k = 0; k < f; k++) { const w = (k + 0.5) / f; d[loopStart + k] = d[loopStart + k] * w + d[loopEnd + k] * (1 - w); }
}

const Sfx = (() => {
  const XF = 3.5, MUSIC_VOL = 0.5, SFX_VOL = 0.35;
  let ac = null, master = null, sfx = null, mus = null, meters = null;
  let sfxOn = true, musicOn = true, unlocked = false, paused = false, held = false;
  let want = -1, cur = null;            // era la cui musica deve suonare; voce che suona ora {era, s, g}
  const bufs = {}, loading = {}, live = []; // brani decodificati per era, richieste in corso, voci non ancora finite
  function ensure() {
    // WebKit mette il contesto in 'interrupted' (chiamata, app in background): va ripreso come 'suspended'
    if (ac) { if (ac.state !== 'running' && !paused) ac.resume(); return true; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.connect(ac.destination);
      sfx = ac.createGain(); sfx.gain.value = SFX_VOL; sfx.connect(master);
      mus = ac.createGain(); mus.gain.value = MUSIC_VOL; mus.connect(master);
      return true;
    } catch (e) { return false; }
  }
  function tone(f, d, type, vol, slide) {
    if (!sfxOn || !unlocked || !ensure()) return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(sfx); o.start(t); o.stop(t + d + 0.05);
  }
  function noise(d, vol, freq) {
    if (!sfxOn || !unlocked || !ensure()) return;
    const len = Math.floor(ac.sampleRate * d), buf = ac.createBuffer(1, len, ac.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq || 1200; g.gain.value = vol || 0.3;
    src.connect(f); f.connect(g); g.connect(sfx); src.start();
  }

  // ---------- musica ----------
  // Porta la musica allo stato voluto: il brano di `want` se la musica è accesa, l'audio sbloccato da un gesto e
  // nessun'altra musica in corso (la presentazione ha la sua colonna sonora)
  function sync() {
    if (!musicOn || !unlocked || held || want < 0 || !ensure() || (cur && cur.era === want)) return;
    if (bufs[want]) play(want, bufs[want]); else load(want);
  }
  // XHR e non fetch: nell'APK la pagina è file:///android_asset/ e la WebView (Chrome 69) carica i file locali solo
  // con XHR (MainActivity abilita setAllowFileAccessFromFileURLs). Da file:// lo stato è 0 anche se riesce.
  function load(era) {
    if (loading[era]) return;
    loading[era] = true;
    const m = MUSIC[era], x = new XMLHttpRequest();
    x.open('GET', m.file); x.responseType = 'arraybuffer';
    x.onerror = () => { delete loading[era]; };
    x.onload = () => {
      if (!x.response || x.status > 299) { delete loading[era]; return; }
      ac.decodeAudioData(x.response, b => {
        delete loading[era];
        const k = b.sampleRate / m.rate, ch = [];
        for (let c = 0; c < b.numberOfChannels; c++) ch.push(b.getChannelData(c));
        fixSeam(ch, Math.round(m.loopStart * k), Math.round(m.loopEnd * k));
        bufs[era] = b; prune(); sync();
      }, () => { delete loading[era]; });
    };
    x.send();
  }
  // Libera i brani che non servono più: restano quello voluto e quello che suona
  function prune() {
    for (const k in bufs) if (!musicOn || (+k !== want && !live.some(v => v.era === +k))) delete bufs[k];
  }
  // Nuova voce in dissolvenza incrociata con quella che suonava
  function play(era, b) {
    const m = MUSIC[era], t = ac.currentTime, s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = b; s.loop = true; s.loopStart = m.loopStart / m.rate; s.loopEnd = m.loopEnd / m.rate;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + XF);
    s.connect(g); g.connect(mus); s.start(t, s.loopStart);
    fadeOut(XF);
    cur = { era, s, g }; live.push(cur);
  }
  function fadeOut(d) {
    const v = cur; cur = null;
    if (!v) return;
    const t = ac.currentTime;
    v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t + d);
    v.s.onended = () => { live.splice(live.indexOf(v), 1); v.g.disconnect(); prune(); };
    v.s.stop(t + d);
  }
  function rms(a) {
    const d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d);
    let s = 0; for (let i = 0; i < d.length; i++) s += d[i] * d[i];
    return Math.sqrt(s / d.length);
  }

  return {
    setSfx(v) { sfxOn = v; },
    setMusic(v) {
      if (v === musicOn) return;
      musicOn = v;
      if (v) sync(); else if (ac) { fadeOut(1); prune(); }
    },
    // Mentre suona la presentazione la musica dell'era sfuma e resta ferma; al rilascio riparte con la sua dissolvenza
    hold(v) {
      if (v === held) return;
      held = v;
      if (!v) sync(); else if (ac) fadeOut(0.5);
    },
    // L'era sul palco: la musica la segue (prima del primo gesto resta in attesa)
    music(era) { want = era; sync(); },
    // Richiamato a ogni gesto: WebKit riprende l'audio solo dentro un gesto dell'utente
    unlock() { ensure(); if (unlocked) return; unlocked = true; sync(); },
    // Pagina nascosta o app in pausa: il contesto si ferma e riprende dallo stesso punto
    pause() { paused = true; if (ac) ac.suspend(); },
    resume() { paused = false; if (ac && unlocked) ac.resume(); },
    // Stato osservabile (per i test): contesto, brano in corso, voci vive, brani in memoria, livello RMS di musica ed effetti
    state() {
      if (ac && !meters) meters = [mus, sfx].map(n => { const a = ac.createAnalyser(); a.fftSize = 2048; n.connect(a); return a; });
      let mb = 0; for (const k in bufs) mb += bufs[k].length * bufs[k].numberOfChannels * 4 / 1e6;
      return {
        ctx: ac ? ac.state : 'none', era: cur ? cur.era : -1, track: cur ? MUSIC[cur.era].file : null, voices: live.length,
        decoded: Object.keys(bufs).map(Number), decodedMB: Math.round(mb * 10) / 10,
        musicRms: meters ? rms(meters[0]) : 0, sfxRms: meters ? rms(meters[1]) : 0,
      };
    },
    tap(era) { if (era <= 1) { noise(0.15, 0.25, 2500); } else tone(420 + Math.random() * 120, 0.08, 'sine', 0.15, 1.6); },
    buy() { tone(660, 0.07, 'triangle', 0.18); setTimeout(() => tone(990, 0.08, 'triangle', 0.14), 50); },
    up() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.15, 'triangle', 0.18), i * 60)); },
    era() { [262, 330, 392, 523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.6, 'sine', 0.2), i * 110)); },
    comet() { tone(1400, 0.5, 'sine', 0.2, 0.4); noise(0.4, 0.15, 3000); },
    bad() { tone(200, 0.5, 'sawtooth', 0.15, 0.5); },
    good() { tone(880, 0.12, 'sine', 0.2); setTimeout(() => tone(1320, 0.2, 'sine', 0.2), 90); },
  };
})();
if (typeof module !== 'undefined') module.exports = { fixSeam };

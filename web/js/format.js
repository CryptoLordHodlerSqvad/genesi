'use strict';
// Formattazione di numeri, tempi e date geologiche (in italiano)
const FMT = (() => {
  // Oltre i decilioni si passa alla notazione scientifica (più leggibile delle sigle composte)
  const SUF = ['', 'K', 'M', 'Mld', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

  function num(n, dec) {
    if (!isFinite(n)) return '∞';
    if (n < 0) return '-' + num(-n, dec);
    if (n < 1000) {
      if (dec === undefined) dec = n < 10 ? 1 : 0;
      const s = n.toFixed(dec);
      return dec > 0 ? s.replace(/\.0+$/, '').replace('.', ',') : s;
    }
    const e = Math.floor(Math.log10(n) / 3);
    if (e < SUF.length) {
      const v = n / Math.pow(1000, e);
      const d = v < 10 ? 2 : v < 100 ? 1 : 0;
      return v.toFixed(d).replace('.', ',') + ' ' + SUF[e];
    }
    const ex = Math.floor(Math.log10(n));
    return (n / Math.pow(10, ex)).toFixed(2).replace('.', ',') + 'e' + ex;
  }

  function time(sec) {
    sec = Math.max(0, Math.floor(sec));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (h > 0) return h + 'h ' + m + 'm';
    if (m > 0) return m + 'm ' + s + 's';
    return s + 's';
  }

  function intIt(n) {
    return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  // y = anni rispetto a oggi (negativo = passato, positivo = futuro). Oggi = 2025.
  function date(y) {
    const NOW = 2025;
    if (y <= -1e9) return (-y / 1e9).toFixed(2).replace('.', ',') + ' miliardi di anni fa';
    if (y <= -1e7) return intIt(-y / 1e6) + ' milioni di anni fa';
    if (y <= -1e6) { const m = (-y / 1e6).toFixed(1).replace('.', ','); return m === '1,0' ? '1 milione di anni fa' : m + ' milioni di anni fa'; }
    if (y <= -12000) return intIt(Math.round(-y / 1000) * 1000) + ' anni fa';
    if (y < 0) {
      const cal = Math.round(NOW + y);
      return cal <= 0 ? (1 - cal) + ' a.C.' : 'Anno ' + cal + ' d.C.';
    }
    if (y < 8000) return 'Anno ' + Math.round(NOW + y);
    if (y < 1e6) return '+' + intIt(y) + ' anni nel futuro';
    const m = Math.round(y / 1e6);
    return '+' + intIt(m) + (m === 1 ? ' milione di anni' : ' milioni di anni');
  }

  return { num, time, date, intIt };
})();

'use strict';
// Verifica i testi didattici di web/js/codex.js contro le ere di web/js/data.js.
// Uso: node tools/check-codex.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const js = f => fs.readFileSync(path.join(__dirname, '..', 'web', 'js', f), 'utf8');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(js('data.js') + '\n' + js('codex.js') + '\nthis.ERAS = ERAS; this.CODEX = CODEX;', ctx);
const { ERAS, CODEX } = ctx;

const errors = [];
const MAX = 260;
const EMOJI = /\p{Extended_Pictographic}/u;
let strings = 0;

function text(where, s) {
  if (typeof s !== 'string' || !s.trim()) { errors.push(where + ': stringa mancante o vuota'); return; }
  strings++;
  if (s.length > MAX) errors.push(where + ': ' + s.length + ' caratteri (max ' + MAX + ')');
  if (s.includes('!')) errors.push(where + ': contiene "!"');
  if (EMOJI.test(s)) errors.push(where + ': contiene emoji');
  if (/[‘’]/.test(s)) errors.push(where + ': apostrofo tipografico');
}
function fields(where, obj, keys) {
  if (!obj || typeof obj !== 'object') { errors.push(where + ': voce mancante'); return; }
  for (const k of keys) text(where + '.' + k, obj[k]);
}

const genKeys = new Set();
ERAS.forEach(e => e.gens.forEach((g, t) => {
  const key = e.id + '-' + t;
  genKeys.add(key);
  fields('gens.' + key, CODEX.gens[key], ['info', 'fact']);
  const card = CODEX.gens[key];
  if (card && typeof card.info === 'string' && card.info.includes(g[2])) errors.push('gens.' + key + ': ripete la descrizione breve di data.js');
}));
for (const k of Object.keys(CODEX.gens)) if (!genKeys.has(k)) errors.push('gens.' + k + ': chiave sconosciuta in data.js');
if (genKeys.size !== 75) errors.push('attese 75 schede generatore, trovate ' + genKeys.size);

for (const k of ['speed', 'size', 'sense', 'diet', 'cells', 'legs', 'energy', 'age', 'gen']) fields('traits.' + k, CODEX.traits[k], ['label', 'desc']);
for (const [k, v] of Object.entries(CODEX.traits)) fields('traits.' + k, v, ['label', 'desc']);

const E = CODEX.entities;
const nd = ['name', 'desc'];
const expect = {
  atom: ['C', 'H', 'O', 'N', 'P'],
  chain: ['brodo', 'rna'],
  organism: ['proto', 'batterio', 'eucariote', 'colonia', 'artropode', 'pesce', 'tetrapode', 'dino', 'mammifero', 'ominide'],
  food: ['cellule', 'mare', 'terra', 'ominide'],
  settlement: ['villaggio', 'citta', 'metropoli'],
  body: ['Sole', 'Terra', 'Luna', 'Marte', 'Cerere', 'Giove', 'Titano', 'stella', 'stellaColonizzata'],
  ship: ['sistema', 'galassia'],
};
for (const [group, keys] of Object.entries(expect)) {
  if (!E[group]) { errors.push('entities.' + group + ': gruppo mancante'); continue; }
  for (const k of keys) fields('entities.' + group + '.' + k, E[group][k], nd);
}
// I piani con predatori (ere 6-11, diet = 1) hanno la variante `pred`.
for (const k of ['artropode', 'pesce', 'tetrapode', 'dino', 'mammifero', 'ominide']) fields('entities.organism.' + k + '.pred', E.organism[k] && E.organism[k].pred, nd);
// I piani in data.js devono avere una scheda organismo.
for (const e of ERAS) if (['cellule', 'creature'].includes(e.style) && !E.organism[e.plan]) errors.push('entities.organism.' + e.plan + ': manca per l\'era ' + e.id);

// Immagini: ogni era e ogni generatore ne ha una (web/js/images.js), il file esiste e i crediti sono completi
vm.runInContext(js('images.js') + '\nthis.IMAGES = IMAGES;', ctx);
const IMAGES = ctx.IMAGES, imgKeys = new Set(ERAS.flatMap(e => ['era-' + e.id, ...e.gens.map((g, t) => e.id + '-' + t)]));
for (const k of imgKeys) {
  const I = IMAGES[k];
  if (!I) { errors.push('images.' + k + ': manca l\'immagine'); continue; }
  if (!fs.existsSync(path.join(__dirname, '..', 'web', I.f))) errors.push('images.' + k + ': file assente ' + I.f);
  if (!I.by || !I.lic || !/^https:\/\/commons\.wikimedia\.org\//.test(I.src)) errors.push('images.' + k + ': crediti incompleti');
}
for (const k of Object.keys(IMAGES)) if (!imgKeys.has(k)) errors.push('images.' + k + ': chiave senza era o generatore');

if (errors.length) {
  console.error(errors.join('\n'));
  console.error('\nFALLITO: ' + errors.length + ' errori');
  process.exit(1);
}
console.log('OK: ' + genKeys.size + ' schede generatore, ' + imgKeys.size + ' immagini, ' + strings + ' stringhe controllate, tutte <= ' + MAX + ' caratteri, senza "!" ne emoji.');

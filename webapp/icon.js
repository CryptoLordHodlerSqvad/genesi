'use strict';
// Disegna l'icona di Genesi (la stessa di android/res/drawable/ic_launcher.xml) in PNG, senza dipendenze.
// Fondo pieno fino ai bordi: iOS arrotonda da sé gli angoli e riempirebbe di nero la trasparenza.
const zlib = require('zlib');

const BG = [0x0b, 0x1a, 0x2e], DISC = [0x12, 0x3e, 0x5c];
// Coordinate nel riquadro 108×108 del vettore Android
const cubic = (p0, p1, p2, p3) => Array.from({ length: 49 }, (_, i) => {
  const t = i / 48, u = 1 - t;
  return [0, 1].map(k => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]);
});
const STROKES = [
  { color: [0x4f, 0xe3, 0xc1], w: 5, lines: [cubic([38, 24], [70, 40], [38, 68], [70, 84])] },
  { color: [0xff, 0xb3, 0x47], w: 5, lines: [cubic([70, 24], [38, 40], [70, 68], [38, 84])] },
  { color: [0xe8, 0xf6, 0xff], w: 3, lines: [[[45, 34], [63, 34]], [[47, 54], [61, 54]], [[45, 74], [63, 74]]] },
];

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
function polyDist(px, py, pts) {
  let d = Infinity;
  for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(px, py, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]));
  return d;
}

function pixels(size) {
  const k = 108 / size, out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const ux = (x + 0.5) * k, uy = (y + 0.5) * k;
    let c = BG.slice();
    // copertura antialias: distanza dal bordo in pixel, limitata a [0, 1]
    const over = (col, a) => { a = Math.max(0, Math.min(1, a)); c = c.map((v, i) => v + (col[i] - v) * a); };
    over(DISC, (40 - Math.hypot(ux - 54, uy - 54)) / k + 0.5);
    for (const s of STROKES) for (const pts of s.lines) over(s.color, (s.w / 2 - polyDist(ux, uy, pts)) / k + 0.5);
    const o = (y * size + x) * 4;
    out[o] = Math.round(c[0]); out[o + 1] = Math.round(c[1]); out[o + 2] = Math.round(c[2]); out[o + 3] = 255;
  }
  return out;
}

const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function crc32(buf) { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4), crc = Buffer.alloc(4), td = Buffer.concat([Buffer.from(type), data]);
  len.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size) {
  const px = pixels(size), raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

module.exports = { png };

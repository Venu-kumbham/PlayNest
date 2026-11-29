// Generates PlayNest app icons (PNG) without any image dependency.
// Draws: purple→pink gradient, three eggs peeking out of a white nest.
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';

const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// Shapes in a 1024 design space; `scale` shrinks the artwork (for adaptive-icon safe zone)
const eggs = [
  { cx: 380, cy: 520, rx: 118, ry: 150, color: '#ffd43b' },
  { cx: 650, cy: 500, rx: 118, ry: 150, color: '#4dabf7' },
  { cx: 512, cy: 400, rx: 128, ry: 160, color: '#ff8787' },
];
const nest = [
  { cx: 512, cy: 700, rx: 350, ry: 160, color: '#ffffff' },
  { cx: 512, cy: 672, rx: 290, ry: 110, color: '#ffe8cc' },
];
const inside = (s, x, y) => ((x - s.cx) / s.rx) ** 2 + ((y - s.cy) / s.ry) ** 2 <= 1;

function render(size, { background = true, foreground = true, art = 1 } = {}) {
  const buf = Buffer.alloc(size * size * 4);
  const SS = 3;
  const c1 = hex('#845ef7'), c2 = hex('#ff6b9d');
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
        const px = ((x + (sx + 0.5) / SS) / size) * 1024;
        const py = ((y + (sy + 0.5) / SS) / size) * 1024;
        let col = null;
        if (background) col = lerp(c1, c2, (px + py) / 2048);
        // map to art space (scaled around center)
        const ax = (px - 512) / art + 512, ay = (py - 512) / art + 512;
        if (foreground) {
          for (const e of eggs) if (inside(e, ax, ay)) col = hex(e.color);
          for (const n of nest) if (inside(n, ax, ay)) col = hex(n.color);
          // sparkle star at top-right
          if (Math.abs(ax - 790) + Math.abs(ay - 250) < 70 * (1 - 0) && (Math.abs(ax - 790) < 22 || Math.abs(ay - 250) < 22)) col = hex('#ffffff');
        }
        if (col) { r += col[0]; g += col[1]; b += col[2]; a += 255; }
      }
      const n = SS * SS, o = (y * size + x) * 4;
      const cnt = a / 255;
      buf[o] = cnt ? r / cnt : 0; buf[o + 1] = cnt ? g / cnt : 0; buf[o + 2] = cnt ? b / cnt : 0; buf[o + 3] = Math.round(a / n);
    }
  }
  return png(size, size, buf);
}

const out = (p, data) => {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, data);
  console.log('wrote', p);
};
const root = path.resolve(import.meta.dirname, '..');
out(path.join(root, 'public/icon-512.png'), render(512));
out(path.join(root, 'public/icon-192.png'), render(192));
out(path.join(root, 'public/icon-180.png'), render(180));
// Source art for @capacitor/assets (native icons + splash)
out(path.join(root, 'assets/icon-only.png'), render(1024));
out(path.join(root, 'assets/icon-background.png'), render(1024, { foreground: false }));
out(path.join(root, 'assets/icon-foreground.png'), render(1024, { background: false, art: 0.62 }));
// Splash: gradient with the nest centered, smaller
{
  const S = 2732, buf = Buffer.alloc(S * S * 4);
  const c1 = hex('#845ef7'), c2 = hex('#ff6b9d');
  const art = 0.38;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let col = lerp(c1, c2, (x + y) / (2 * S));
    const ax = ((x / S) * 1024 - 512) / art + 512, ay = ((y / S) * 1024 - 512) / art + 512;
    for (const e of eggs) if (inside(e, ax, ay)) col = hex(e.color);
    for (const n of nest) if (inside(n, ax, ay)) col = hex(n.color);
    const o = (y * S + x) * 4;
    buf[o] = col[0]; buf[o + 1] = col[1]; buf[o + 2] = col[2]; buf[o + 3] = 255;
  }
  const p = png(S, S, buf);
  out(path.join(root, 'assets/splash.png'), p);
  out(path.join(root, 'assets/splash-dark.png'), p);
}

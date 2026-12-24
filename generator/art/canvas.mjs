// 依存なしのPNG書き出しと、ドット絵用のピクセルバッファ
import zlib from 'zlib';
import fs from 'fs';
import path from 'path';
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = b => {
  let c = 0xffffffff;
  for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
export function encodePng(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++)
    Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  const ch = (t, d) => {
    const o = Buffer.alloc(12 + d.length);
    o.writeUInt32BE(d.length, 0);
    o.write(t, 4, 'latin1');
    d.copy(o, 8);
    o.writeUInt32BE(crc(o.subarray(4, 8 + d.length)), 8 + d.length);
    return o;
  };
  const ih = Buffer.alloc(13);
  ih.writeUInt32BE(w, 0);
  ih.writeUInt32BE(h, 4);
  ih[8] = 8;
  ih[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    ch('IHDR', ih),
    ch('IDAT', zlib.deflateSync(raw, { level: 9 })),
    ch('IEND', Buffer.alloc(0)),
  ]);
}
export const hex = c => {
  if (Array.isArray(c)) return c;
  let s = c.replace('#', '');
  if (s.length === 3) s = [...s].map(x => x + x).join('');
  return [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16)).concat(s.length === 8 ? parseInt(s.slice(6, 8), 16) : 255);
};
export const shade = (c, f) => {
  c = hex(c);
  return [0, 1, 2].map(i => Math.max(0, Math.min(255, Math.round(c[i] * f)))).concat(c[3] ?? 255);
};
export const blend = (a, b, t) => {
  a = hex(a);
  b = hex(b);
  return [0, 1, 2, 3].map(i => Math.round((a[i] ?? 255) + ((b[i] ?? 255) - (a[i] ?? 255)) * t));
};
export class Canvas {
  constructor(w, h = w) {
    this.w = w;
    this.h = h;
    this.d = new Uint8Array(w * h * 4);
  }
  set(x, y, c) {
    x |= 0;
    y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this;
    c = hex(c);
    const i = (y * this.w + x) * 4;
    this.d[i] = c[0];
    this.d[i + 1] = c[1];
    this.d[i + 2] = c[2];
    this.d[i + 3] = c[3] ?? 255;
    return this;
  }
  get(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return [0, 0, 0, 0];
    const i = (y * this.w + x) * 4;
    return [...this.d.subarray(i, i + 4)];
  }
  rect(x, y, w, h, c) {
    for (let a = 0; a < w; a++)
      for (let b = 0; b < h; b++) this.set(x + a, y + b, typeof c === 'function' ? c(a, b) : c);
    return this;
  }
  line(x0, y0, x1, y1, c, t = 1) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 || 1;
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n,
        y = y0 + ((y1 - y0) * i) / n;
      if (t <= 1) this.set(Math.round(x), Math.round(y), c);
      else
        for (let a = -t / 2; a < t / 2; a++)
          for (let b = -t / 2; b < t / 2; b++)
            if (Math.hypot(a + 0.5, b + 0.5) <= t / 2 + 0.2)
              this.set(Math.round(x + a + 0.5), Math.round(y + b + 0.5), c);
    }
    return this;
  }
  disc(cx, cy, r, c, r0 = -1) {
    for (let y = Math.floor(cy - r); y <= cy + r; y++)
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d <= r && d > r0) this.set(x, y, typeof c === 'function' ? c(x, y, d) : c);
      }
    return this;
  }
  poly(pts, c) {
    const ys = pts.map(p => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [x0, y0] = pts[i],
          [x1, y1] = pts[(i + 1) % pts.length];
        const Y = y + 0.5;
        if (y0 <= Y !== y1 <= Y) xs.push(x0 + ((Y - y0) / (y1 - y0)) * (x1 - x0));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2)
        for (let x = Math.ceil(xs[i] - 0.5); x < xs[i + 1] - 0.5 + 1e-6; x++)
          this.set(x, y, typeof c === 'function' ? c(x, y) : c);
    }
    return this;
  }
  /** 文字列のドット絵を描く。pal={文字:色} '.'は透明 */
  art(x, y, rows, pal) {
    rows.forEach((r, j) =>
      [...r].forEach((ch, i) => {
        if (ch !== '.' && ch !== ' ') {
          if (!(ch in pal)) throw new Error('パレット未定義: ' + ch);
          this.set(x + i, y + j, pal[ch]);
        }
      }),
    );
    return this;
  }
  blit(src, x, y) {
    for (let j = 0; j < src.h; j++)
      for (let i = 0; i < src.w; i++) {
        const c = src.get(i, j);
        if (c[3]) this.set(x + i, y + j, c);
      }
    return this;
  }
  /** 輪郭線を付ける */
  outline(c) {
    const s = this.d.slice();
    const a = (x, y) => x >= 0 && y >= 0 && x < this.w && y < this.h && s[(y * this.w + x) * 4 + 3] > 0;
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++)
        if (!a(x, y) && (a(x + 1, y) || a(x - 1, y) || a(x, y + 1) || a(x, y - 1))) this.set(x, y, c);
    return this;
  }
  scale(k) {
    const o = new Canvas(this.w * k, this.h * k);
    for (let y = 0; y < o.h; y++)
      for (let x = 0; x < o.w; x++) o.set(x, y, this.get(Math.floor(x / k), Math.floor(y / k)));
    return o;
  }
  save(f) {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, encodePng(this.w, this.h, this.d));
    return this;
  }
}

// 乱数とノイズ(シード固定・再現可能)
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.int = (a, b) => a + Math.floor(f() * (b - a + 1));
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.chance = p => f() < p;
  return f;
}
export function hash3(x, y, z, s = 0) {
  let h =
    Math.imul(x | 0, 374761393) ^
    Math.imul(y | 0, 668265263) ^
    Math.imul(z | 0, 2147483647) ^
    Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  h = Math.imul(h, 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
const fade = t => t * t * t * (t * (t * 6 - 15) + 10),
  lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const mix = lerp;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export function makeNoise(seed) {
  const r = rng(seed),
    p = new Uint8Array(512),
    q = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [q[i], q[j]] = [q[j], q[i]];
  }
  for (let i = 0; i < 512; i++) p[i] = q[i & 255];
  const g2 = (h, x, y) => {
    switch (h & 7) {
      case 0:
        return x + y;
      case 1:
        return -x + y;
      case 2:
        return x - y;
      case 3:
        return -x - y;
      case 4:
        return 1.4142 * x;
      case 5:
        return -1.4142 * x;
      case 6:
        return 1.4142 * y;
      default:
        return -1.4142 * y;
    }
  };
  const g3 = (h, x, y, z) => {
    h &= 15;
    const u = h < 8 ? x : y,
      v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return (h & 1 ? -u : u) + (h & 2 ? -v : v);
  };
  const n2 = (x, y) => {
    const X = Math.floor(x),
      Y = Math.floor(y);
    x -= X;
    y -= Y;
    const u = fade(x),
      v = fade(y),
      A = p[X & 255] + (Y & 255),
      Bb = p[(X + 1) & 255] + (Y & 255);
    return (
      lerp(
        lerp(g2(p[A & 511], x, y), g2(p[Bb & 511], x - 1, y), u),
        lerp(g2(p[(A + 1) & 511], x, y - 1), g2(p[(Bb + 1) & 511], x - 1, y - 1), u),
        v,
      ) * 0.75
    );
  };
  const n3 = (x, y, z) => {
    const X = Math.floor(x) & 255,
      Y = Math.floor(y) & 255,
      Z = Math.floor(z) & 255;
    x -= Math.floor(x);
    y -= Math.floor(y);
    z -= Math.floor(z);
    const u = fade(x),
      v = fade(y),
      w = fade(z),
      A = p[X] + Y,
      AA = p[A & 511] + Z,
      AB = p[(A + 1) & 511] + Z,
      Bb = p[X + 1] + Y,
      BA = p[Bb & 511] + Z,
      BB = p[(Bb + 1) & 511] + Z;
    return lerp(
      lerp(
        lerp(g3(p[AA & 511], x, y, z), g3(p[BA & 511], x - 1, y, z), u),
        lerp(g3(p[AB & 511], x, y - 1, z), g3(p[BB & 511], x - 1, y - 1, z), u),
        v,
      ),
      lerp(
        lerp(g3(p[(AA + 1) & 511], x, y, z - 1), g3(p[(BA + 1) & 511], x - 1, y, z - 1), u),
        lerp(g3(p[(AB + 1) & 511], x, y - 1, z - 1), g3(p[(BB + 1) & 511], x - 1, y - 1, z - 1), u),
        v,
      ),
      w,
    );
  };
  const fbm = (x, y, o = 4, g = 0.5) => {
    let s = 0,
      a = 1,
      t = 0;
    for (let i = 0; i < o; i++) {
      s += a * n2(x, y);
      t += a;
      a *= g;
      x = x * 2 + 17.3;
      y = y * 2 - 9.7;
    }
    return s / t;
  };
  const ridge = (x, y, o = 4) => {
    let s = 0,
      a = 1,
      t = 0,
      w = 1;
    for (let i = 0; i < o; i++) {
      let v = 1 - Math.abs(n2(x, y)) * 1.6;
      v = v * v * w;
      w = clamp(v * 1.6, 0, 1);
      s += v * a;
      t += a;
      a *= 0.5;
      x = x * 2.05 + 31;
      y = y * 2.05 + 11;
    }
    return s / t;
  };
  return { n2, n3, fbm, ridge };
}
/** 折れ線をなめらかな点列(約1ブロック間隔)に変換 (Catmull-Rom) */
export function spline(pts, step = 1) {
  const out = [];
  const P = i => pts[clamp(i, 0, pts.length - 1)];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n,
        t2 = t * t,
        t3 = t2 * t;
      const f = j =>
        0.5 *
        (2 * b[j] +
          (c[j] - a[j]) * t +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 +
          (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(pts[pts.length - 1].slice(0, 2));
  return out;
}

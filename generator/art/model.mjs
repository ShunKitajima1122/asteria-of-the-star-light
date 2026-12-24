// モデル記述DSL: ボーンと箱から geometry JSON とテクスチャを同時に生成する
import { Canvas, hex, shade, blend } from './canvas.mjs';
import { hash3, makeNoise } from '../lib/noise.mjs';
const N = makeNoise(909);
export const GLOW = 3; // 発光マテリアルでは alpha=3 が「自ら光る画素」
export const glow = c => {
  const h = hex(c);
  return [h[0], h[1], h[2], GLOW];
};
const FS = { up: 1.12, down: 0.62, north: 1, south: 0.9, east: 0.94, west: 0.94 };
// 質感: (u,v)=面内の位置, (w,h)=面の大きさ, s=種 → 明るさ係数または色
export const MAT = {
  plain: (c, o) => shade(c, o.k * (0.97 + o.r * 0.06)),
  fur: (c, o) => shade(c, o.k * (0.86 + hash3(o.u, o.v >> 1, o.s) * 0.24) * (o.v > o.h - 2 && o.h > 3 ? 0.9 : 1)),
  skin: (c, o) => shade(c, o.k * (0.95 + N.n2(o.u / 3 + o.s, o.v / 3) * 0.1 + o.r * 0.04)),
  bark: (c, o) =>
    shade(
      c,
      o.k *
        (0.74 + hash3(o.u, (o.v + hash3(o.u, 0, o.s) * 7) >> 2, o.s) * 0.34) *
        (hash3(o.u, 5, o.s) < 0.24 ? 0.74 : 1),
    ),
  leaf: (c, o) => shade(c, o.k * (0.7 + o.r * 0.5)),
  metal: (c, o) => {
    const e = o.u === 0 || o.v === 0 ? 1.28 : o.u === o.w - 1 || o.v === o.h - 1 ? 0.66 : 1;
    return shade(c, o.k * e * (0.94 + N.n2(o.u / 4 + o.s, o.v / 3) * 0.16 + o.r * 0.05));
  },
  cloth: (c, o) =>
    shade(
      c,
      o.k * (0.9 + ((o.u + (o.v & 1)) & 1) * 0.06 + N.n2(o.u / 3 + o.s, o.v / 5) * 0.16) * (o.v >= o.h - 1 ? 0.78 : 1),
    ),
  rock: (c, o) => {
    const n = N.n2(o.u / 2.6 + o.s * 3, o.v / 2.6);
    return shade(c, o.k * (n > 0.22 ? 1.18 : n < -0.25 ? 0.7 : 0.95) * (0.94 + o.r * 0.12));
  },
  ice: (c, o) => {
    const d = (o.u * 2 + o.v + o.s * 5) % 9;
    return blend(shade(c, o.k * (0.92 + o.r * 0.1)), '#ffffff', d < 1.5 ? 0.55 : d < 3 ? 0.2 : 0);
  },
  scale: (c, o) =>
    shade(
      c,
      o.k *
        ((o.u + (o.v % 4 < 2 ? 0 : 1)) % 3 === 0 || (o.v % 2 === 1 && (o.u + (o.v % 4 < 2 ? 0 : 1)) % 3 === 0)
          ? 0.72
          : 1) *
        (0.93 + o.r * 0.14),
    ),
  bone: (c, o) => shade(c, o.k * (0.88 + o.r * 0.16) * (hash3(o.u, o.v, o.s + 9) < 0.06 ? 0.7 : 1)),
  glow: (c, o) => glow(shade(c, 0.86 + N.n2(o.u / 2 + o.s, o.v / 2) * 0.3 + o.r * 0.1)),
  magma: (c, o) => {
    const n = N.n2(o.u / 2.4 + o.s * 3, o.v / 2.4);
    return Math.abs(n) < 0.11 ? glow(blend('#ff7a18', '#ffe27a', o.r)) : shade(c, o.k * (0.8 + o.r * 0.3));
  },
  frost: (c, o) => {
    const n = N.n2(o.u / 2.4 + o.s * 3, o.v / 2.4);
    return Math.abs(n) < 0.09 ? glow('#bff4ff') : MAT.ice(c, o);
  },
  shadow: (c, o) => {
    const n = N.n2(o.u / 2.8 + o.s * 3, o.v / 3.4);
    return n > 0.34 ? glow(blend(c, '#a45cff', 0.75)) : shade(c, o.k * (0.72 + o.r * 0.3));
  },
};
export class Model {
  constructor(id, { tex = 64, w = 2, h = 2, off = 1, scale = 1 } = {}) {
    this.id = id;
    this.bones = [];
    this.cubes = [];
    this.tex = tex;
    this.vis = [w, h, off];
    this.scale = scale;
    this.pal = {};
  }
  bone(name, pivot, parent, rot) {
    this.bones.push({ name, pivot, parent, rot, cubes: [] });
    this.cur = this.bones[this.bones.length - 1];
    return this;
  }
  /** 箱を追加。o=最小角, s=大きさ, m=質感, c=色, faces={面:[ドット絵, パレット, x, y]} */
  box(o, s, m, c, { rot, pivot, inflate, faces, mirror, tint } = {}) {
    const k = { bone: this.cur, o, s, m, c, rot, pivot, inflate, faces, tint, seed: this.cubes.length + 1 };
    this.cur.cubes.push(k);
    this.cubes.push(k);
    return this;
  }
  /** 左右対称に2つ */
  pair(o, s, m, c, opt = {}) {
    this.box(o, s, m, c, opt);
    const r = opt.rot,
      p = opt.pivot;
    return this.box([-o[0] - s[0], o[1], o[2]], s, m, c, {
      ...opt,
      rot: r && [r[0], -r[1], -r[2]],
      pivot: p && [-p[0], p[1], p[2]],
    });
  }
  /** UV配置とテクスチャ描画 */
  build() {
    const sz = k => k.s.map(v => Math.max(1, Math.ceil(v)));
    const list = [...this.cubes].sort((a, b) => {
      const A = sz(a),
        B = sz(b);
      return B[1] + B[2] - (A[1] + A[2]) || B[0] - A[0];
    });
    let T = this.tex;
    for (;;) {
      let x = 0,
        y = 0,
        row = 0,
        ok = true;
      for (const k of list) {
        const [w, h, d] = sz(k),
          W = 2 * (w + d),
          Hh = h + d;
        if (W > T) {
          ok = false;
          break;
        }
        if (x + W > T) {
          x = 0;
          y += row;
          row = 0;
        }
        if (y + Hh > T) {
          ok = false;
          break;
        }
        k.uv = [x, y];
        x += W;
        row = Math.max(row, Hh);
      }
      if (ok) break;
      T *= 2;
      if (T > 512) throw new Error('テクスチャが大きすぎます: ' + this.id);
    }
    this.T = T;
    const cv = (this.canvas = new Canvas(T, T));
    for (const k of this.cubes) {
      const [w, h, d] = sz(k),
        [u, v] = k.uv;
      const F = {
        up: [u + d, v, w, d],
        down: [u + d + w, v, w, d],
        east: [u, v + d, d, h],
        north: [u + d, v + d, w, h],
        west: [u + d + w, v + d, d, h],
        south: [u + d + w + d, v + d, w, h],
      };
      for (const f in F) {
        const [X, Y, W, Hh] = F[f];
        for (let a = 0; a < W; a++)
          for (let b = 0; b < Hh; b++) {
            const mat = typeof k.m === 'function' ? k.m : MAT[k.m];
            if (!mat) throw new Error('質感 ' + k.m);
            let c = mat(k.c, { u: a, v: b, w: W, h: Hh, s: k.seed, r: hash3(X + a, Y + b, k.seed), k: FS[f], f });
            if (k.tint) c = k.tint(c, a, b, W, Hh, f) ?? c;
            cv.set(X + a, Y + b, c);
          }
        const dec = k.faces?.[f];
        if (dec) {
          const [rows, pal, ox = 0, oy = 0] = dec;
          cv.art(X + ox, Y + oy, rows, { ...this.pal, ...pal });
        }
      }
    }
    return this;
  }
  geometry() {
    return {
      format_version: '1.12.0',
      'minecraft:geometry': [
        {
          description: {
            identifier: 'geometry.aster.' + this.id,
            texture_width: this.T,
            texture_height: this.T,
            visible_bounds_width: this.vis[0],
            visible_bounds_height: this.vis[1],
            visible_bounds_offset: [0, this.vis[2], 0],
          },
          bones: this.bones.map(b => ({
            name: b.name,
            ...(b.parent ? { parent: b.parent } : {}),
            pivot: b.pivot,
            ...(b.rot ? { rotation: b.rot } : {}),
            ...(b.cubes.length
              ? {
                  cubes: b.cubes.map(k => ({
                    origin: k.o,
                    size: k.s,
                    uv: k.uv,
                    ...(k.inflate ? { inflate: k.inflate } : {}),
                    ...(k.rot ? { rotation: k.rot, pivot: k.pivot ?? k.o.map((v, i) => v + k.s[i] / 2) } : {}),
                  })),
                }
              : {}),
          })),
        },
      ],
    };
  }
}

// 洞窟型の迷宮ビルダー: 部屋と通路を掘り、内壁を塗り、扉(封印)の位置を算出する
import { P, AIR } from './lib/world.mjs';
import { M } from './kit.mjs';
import { hash3, makeNoise, rng, mix, spline } from './lib/noise.mjs';
const D6 = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 0, 1],
  [0, 0, -1],
  [0, 1, 0],
  [0, -1, 0],
];
export class Cave {
  constructor(w, theme, seed) {
    this.w = w;
    this.t = theme;
    this.n = makeNoise(seed);
    this.r = rng(seed + 5);
    this.cells = new Map();
    this.rooms = [];
    this.paths = [];
    this.gates = [];
    this.seed = seed;
  }
  key(x, y, z) {
    return this.w.idx(x, y, z);
  }
  dig(x, y, z, floor) {
    this.w.set(x, y, z, AIR);
    this.cells.set(this.key(x, y, z), [x, y, z, floor]);
  }
  has(x, y, z) {
    return this.cells.has(this.key(x, y, z));
  }
  /** 部屋: なめらかに歪んだ円形のドーム */
  room({ x, z, r, f, h, rough = 1.6 }) {
    const i = this.rooms.length;
    this.rooms.push({ x, z, r, f, h });
    const R = r + 4;
    for (let a = -R; a <= R; a++)
      for (let b = -R; b <= R; b++) {
        const d = Math.hypot(a, b),
          an = Math.atan2(b, a);
        const rr = r + 0.6 + this.n.fbm(Math.cos(an) * 1.7 + i * 9, Math.sin(an) * 1.7, 2) * rough;
        if (d > rr) continue;
        const X = x + a,
          Z = z + b,
          k = d / rr;
        const top = f + 3 + (h - 3) * Math.pow(1 - k * k, 0.55) + this.n.fbm(X / 5, Z / 5, 2) * 1.6;
        for (let y = f + 1; y <= Math.max(f + 3, top); y++) this.dig(X, y, Z, f);
        for (let y = f; y > f - 3; y--) if (!this.w.info(X, y, Z).full) this.w.set(X, y, Z, P('stone'));
      }
    return this;
  }
  /** 通路。pts=[x,z]の折れ線、y0→y1へ半ブロック刻みで変化 */
  tunnel(pts, y0, y1, { r = 1.9, h = 4, inset0 = 0, inset1 = 0, slab = this.t.slab, base = this.t.frame } = {}) {
    const c = spline(pts, 0.5),
      len = [0];
    for (let i = 1; i < c.length; i++) len.push(len[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]));
    const L = len[len.length - 1];
    const S = len.map(l => {
      const t = Math.max(0, Math.min(1, (l - inset0) / Math.max(1, L - inset0 - inset1)));
      return Math.round(2 * mix(y0 + 1, y1 + 1, t));
    });
    const best = new Map();
    c.forEach(([cx, cz], i) => {
      for (let a = -4; a <= 4; a++)
        for (let b = -4; b <= 4; b++) {
          const X = Math.round(cx) + a,
            Z = Math.round(cz) + b,
            d = Math.hypot(X - cx, Z - cz);
          if (d > r + 0.35) continue;
          const k = X + ',' + Z,
            o = best.get(k);
          if (!o || d < o.d) best.set(k, { d, i, X, Z });
        }
    });
    for (const { d, i, X, Z } of best.values()) {
      const s = S[i],
        odd = s & 1,
        fl = odd ? (s - 3) / 2 : s / 2 - 1;
      if (this.has(X, fl + 1, Z) && this.has(X, fl + 2, Z) && !odd) continue;
      const inRoom = this.rooms.some(q => Math.hypot(X - q.x, Z - q.z) < q.r - 1.2 && Math.abs(fl - q.f) < 3);
      if (inRoom) continue;
      const top = fl + (d > r - 0.7 ? h - 1 : h) + odd;
      for (let y = fl + 1; y <= top; y++) this.dig(X, y, Z, fl);
      this.w.set(X, fl, Z, M(base, X, fl, Z));
      if (!this.w.info(X, fl - 1, Z).full) this.w.set(X, fl - 1, Z, P('stone'));
      if (odd) this.w.set(X, fl + 1, Z, P(slab));
    }
    const path = { c, len, L, S };
    this.paths.push(path);
    return path;
  }
  /** 通路のs地点(始点からの距離)の断面を扉のセルとして取得し、周囲を枠材で囲む */
  gate(path, s, id) {
    let i = path.len.findIndex(l => l >= s);
    if (i < 0) i = path.len.length - 1;
    const [px, pz] = path.c[i],
      a = path.c[Math.max(0, i - 3)],
      b = path.c[Math.min(path.c.length - 1, i + 3)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      dx = (b[0] - a[0]) / l,
      dz = (b[1] - a[1]) / l;
    const y = path.S[i] / 2;
    const cells = [];
    for (let X = Math.floor(px - 6); X <= px + 6; X++)
      for (let Z = Math.floor(pz - 6); Z <= pz + 6; Z++) {
        const q = (X - px) * dx + (Z - pz) * dz,
          lat = Math.abs(-(X - px) * dz + (Z - pz) * dx);
        if (Math.abs(q) > 0.72 || lat > 4.2) continue;
        for (let Y = Math.floor(y) - 2; Y < y + 7; Y++)
          if (this.has(X, Y, Z) && this.w.isAir(X, Y, Z)) cells.push([X, Y, Z]);
      }
    const F = this.t.frame;
    for (const [X, Y, Z] of cells)
      for (const [u, v, q] of D6) {
        const nx = X + u,
          ny = Y + v,
          nz = Z + q;
        const dd = Math.abs((nx - px) * dx + (nz - pz) * dz);
        if (dd > 1.1 || this.has(nx, ny, nz)) continue;
        this.w.set(nx, ny, nz, M(v === -1 ? (this.t.gateFloor ?? F) : F, nx, ny, nz));
        this.framed ??= new Set();
        this.framed.add(this.key(nx, ny, nz));
      }
    const g = { id, cells, x: px, y: Math.floor(y), z: pz, dx, dz };
    this.gates.push(g);
    return g;
  }
  /** 掘った空間に接する面を素材で塗る。入口(外からの通路 door の端)の近く以外は、外に面した穴もふさぐ */
  paint(door) {
    const { w, t } = this,
      mouth = door.c[0];
    for (const [x, y, z, f] of this.cells.values())
      for (const [a, b, c] of D6) {
        const X = x + a,
          Y = y + b,
          Z = z + c;
        if (this.has(X, Y, Z) || !w.inside(X, Y, Z)) continue;
        const i = w.info(X, Y, Z);
        if (!i.solid && !i.liquid && Math.hypot(X - mouth[0], Z - mouth[1]) < 11) {
          if (!i.air || b === 1) continue;
          if (w.top(X, Z, Math.min(w.y1, Y + 60)) < Y) continue;
        }
        if (this.keep?.has(this.key(X, Y, Z))) continue;
        const v = this.n.n3(X / 5, Y / 5, Z / 5);
        w.set(
          X,
          Y,
          Z,
          this.pick(b === -1 ? t.floor : b === 1 ? t.ceil : v > 0.28 && t.wall2 ? t.wall2 : t.wall, X, Y, Z),
        );
      }
    return this;
  }
  /** 連続的なノイズで素材を選ぶ(まだらになりすぎないように) */
  pick(m, x, y, z) {
    if (!Array.isArray(m)) return M(m, x, y, z);
    let t = 0;
    for (const e of m) t += e[1];
    let v = 0.5 + this.n.n3(x / 4.3 + 40, y / 3.4, z / 4.3) * 0.85 + (hash3(x, y, z, 6) - 0.5) * 0.34;
    v = Math.max(0, Math.min(0.9999, v)) * t;
    for (const e of m) {
      v -= e[1];
      if (v < 0) return P(e[0]);
    }
    return P(m[0][0]);
  }
  /** 天井・床・壁の各セルに装飾関数を適用 */
  each(kind, fn) {
    for (const [x, y, z, f] of [...this.cells.values()]) {
      if (!this.w.isAir(x, y, z)) continue;
      if (
        kind === 'ceil'
          ? !this.has(x, y + 1, z) && this.w.info(x, y + 1, z).full
          : kind === 'floor'
            ? !this.has(x, y - 1, z) && this.w.info(x, y - 1, z).full
            : false
      )
        fn(x, y, z, hash3(x, y, z, this.seed + (kind === 'ceil' ? 1 : 2)));
      else if (kind === 'wall')
        for (const [a, , c, d] of [
          [1, 0, 0, 'e'],
          [-1, 0, 0, 'w'],
          [0, 0, 1, 's'],
          [0, 0, -1, 'n'],
        ])
          if (!this.has(x + a, y, z + c) && this.w.info(x + a, y, z + c).full) {
            fn(x, y, z, hash3(x, y, z, this.seed + 3), d, y - f);
            break;
          }
    }
    return this;
  }
  /** 見えない光源を等間隔に置き、真っ暗な場所を無くす。low = [強さ, 間隔] を渡すと、床にいちばん近い段だけを変えられる */
  ambient(level = 9, step = 6, low = [level, step]) {
    const on = (v, s) => ((v % s) + s) % s === 0;
    for (const [x, y, z, f] of this.cells.values()) {
      const [l, s] = y - f === 3 ? low : [level, step];
      if ((y - f) % 5 === 3 && on(x - 2, s) && on(z - 3, s) && this.w.isAir(x, y, z))
        this.w.set(x, y, z, P('light_block_' + l));
    }
    return this;
  }
  /** 床のすぐ上のマス */
  ground() {
    return [...this.cells.values()].filter(([, y, , f]) => y === f + 1);
  }
  /** 部屋の床から、互いに離れた湧き位置を選ぶ */
  spots(i, n, { inner = 0, outer = 2.6, avoid = [], gap = 3.2 } = {}) {
    const q = this.rooms[i],
      out = [];
    for (let k = 0; k < 900 && out.length < n; k++) {
      const an = this.r() * 6.283,
        d = inner + Math.sqrt(this.r()) * (q.r - outer - inner);
      const x = Math.round(q.x + Math.cos(an) * d),
        z = Math.round(q.z + Math.sin(an) * d);
      const y = q.f + 1;
      if (
        !this.w.info(x, y - 1, z).full ||
        this.w.info(x, y, z).solid ||
        this.w.info(x, y, z).liquid ||
        this.w.info(x, y + 1, z).solid ||
        this.w.info(x, y + 2, z).solid
      )
        continue;
      if (/magma|lava|campfire/.test(this.w.name(x, y - 1, z))) continue;
      if (
        out.some(o => Math.hypot(o[0] - x, o[2] - z) < gap) ||
        avoid.some(o => Math.hypot(o[0] - x, o[1] - z) < (o[2] ?? 4))
      )
        continue;
      out.push([x, y, z]);
    }
    return out;
  }
  /** 小部屋(宝箱用)の中心。部屋の縁から、角度angの方向へ len だけ離れた所 */
  nookAt(i, ang, len = 6) {
    const q = this.rooms[i],
      dx = Math.cos(ang),
      dz = Math.sin(ang),
      b = q.r + len;
    return {
      x: Math.round(q.x + dx * b),
      y: q.f + 1,
      z: Math.round(q.z + dz * b),
      yaw: (Math.atan2(dx, -dz) * 180) / Math.PI,
    };
  }
  /** 部屋の縁から伸びる小部屋を掘る */
  nook(i, ang, len = 6, r = 2.6) {
    const q = this.rooms[i],
      dx = Math.cos(ang),
      dz = Math.sin(ang),
      a = q.r - 1,
      b = q.r + len;
    this.tunnel(
      [
        [q.x + dx * a, q.z + dz * a],
        [q.x + dx * b, q.z + dz * b],
      ],
      q.f,
      q.f,
      { r: 1.2, h: 3 },
    );
    const c = this.nookAt(i, ang, len),
      { x: cx, z: cz } = c;
    for (let u = -4; u <= 4; u++)
      for (let v = -4; v <= 4; v++) {
        const d = Math.hypot(u, v);
        if (d <= r + 0.3) {
          for (let y = 1; y <= (d < r - 1 ? 4 : 3); y++) this.dig(cx + u, q.f + y, cz + v, q.f);
          if (!this.w.info(cx + u, q.f, cz + v).full) this.w.set(cx + u, q.f, cz + v, P('stone'));
        }
      }
    return c;
  }
}
/** 隣り合う部屋どうしを通路と扉でつなぐ */
export function link(cave, i, j, id, bend = 0) {
  const a = cave.rooms[i],
    b = cave.rooms[j];
  const mx = (a.x + b.x) / 2 - (b.z - a.z) * bend,
    mz = (a.z + b.z) / 2 + (b.x - a.x) * bend;
  const p = cave.tunnel(
    bend
      ? [
          [a.x, a.z],
          [mx, mz],
          [b.x, b.z],
        ]
      : [
          [a.x, a.z],
          [b.x, b.z],
        ],
    a.f,
    b.f,
    { inset0: a.r - 0.5, inset1: b.r - 0.5 },
  );
  p.id = id;
  p.from = i;
  p.to = j;
  return p;
}

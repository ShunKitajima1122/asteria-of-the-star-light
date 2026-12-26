// 道の舗装・橋・樹木・草花・岩。T.mask に占有を記録し、建物や道と重ならないようにする
import { P, AIR, PAL } from './lib/world.mjs';
import { hash3, smooth, clamp, rng, mix } from './lib/noise.mjs';
import {
  BOUNDS as BB,
  SEA,
  TOWN,
  SHRINE,
  CAPE,
  CAMPS,
  GATES,
  VOLCANO,
  OASIS,
  REGION,
  LAKE,
  PYRAMID,
} from './layout.mjs';
import { N, N2, N3, pickW } from './terrain.mjs';
import { dam, stream } from './flow.mjs';
const leaf = n => P(n, { persistent_bit: true });
export function put(w, x, y, z, id) {
  if (w.isAir(x, y, z)) w.set(x, y, z, id);
}
const soft = (w, x, y, z) => {
  const i = w.info(x, y, z);
  return i.air || !i.solid || i.leaves;
};

// ---------- 樹木 ----------
export function oak(w, x, y, z, r, { log = 'oak_log', leaves = 'oak_leaves', h = r.int(4, 6), rad = 2.4 } = {}) {
  const L = P(log),
    F = leaf(leaves);
  for (let i = -1; i < h; i++) w.set(x, y + i, z, L);
  const cy = y + h - 0.4;
  for (let a = -4; a <= 4; a++)
    for (let b = -2; b <= 3; b++)
      for (let c = -4; c <= 4; c++) {
        const d = Math.hypot(a, b * 1.25, c) + (hash3(x + a, y + b, z + c) - 0.5) * 0.9;
        if (d < rad) put(w, x + a, Math.round(cy + b), z + c, F);
      }
}
export function poplar(w, x, y, z, r, color, h = r.int(8, 13)) {
  const L = P('poplar_log'),
    F = leaf(color + '_poplar_leaves');
  for (let i = -1; i < h; i++) w.set(x, y + i, z, L);
  for (let j = 2; j <= h + 2; j++) {
    const t = (j - 2) / h,
      rr = Math.sin(Math.min(1, t * 1.05 + 0.08) * Math.PI) ** 0.7 * 1.95 + 0.35;
    for (let a = -3; a <= 3; a++)
      for (let c = -3; c <= 3; c++)
        if (Math.hypot(a, c) + (hash3(x + a, y + j, z + c) - 0.5) * 0.8 < rr) put(w, x + a, y + j, z + c, F);
  }
}
export function spruce(
  w,
  x,
  y,
  z,
  r,
  { h = r.int(8, 14), snow = false, log = 'spruce_log', leaves = 'spruce_leaves' } = {},
) {
  const L = P(log),
    F = leaf(leaves),
    S = P('snow_layer', { height: r.int(0, 1) });
  for (let i = -1; i < h; i++) w.set(x, y + i, z, L);
  let rad = 0.4;
  for (let j = h + 1; j >= 2; j--) {
    const k = h + 1 - j;
    rad = k === 0 ? 0.4 : (k % 3) * 0.62 + 0.75 + k * 0.16;
    const R = Math.min(rad, 3.6);
    for (let a = -4; a <= 4; a++)
      for (let c = -4; c <= 4; c++)
        if (Math.hypot(a, c) + (hash3(x + a, y + j, z + c) - 0.5) * 0.5 < R) {
          put(w, x + a, y + j, z + c, F);
        }
  }
  if (snow)
    for (let a = -4; a <= 4; a++)
      for (let c = -4; c <= 4; c++)
        for (let j = h + 3; j > 1; j--)
          if (w.get(x + a, y + j, z + c) === F) {
            if (hash3(x + a, j, z + c, 3) < 0.8) put(w, x + a, y + j + 1, z + c, S);
            break;
          }
}
export function darkOak(
  w,
  x,
  y,
  z,
  r,
  { h = r.int(7, 11), log = 'dark_oak_log', leaves = 'dark_oak_leaves', rad = r.int(4, 5) + 0.6 } = {},
) {
  const L = P(log),
    F = leaf(leaves),
    W = P(log.replace('_log', '_wood'));
  for (let i = -2; i < h; i++)
    for (const [a, c] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ])
      w.set(x + a, y + i, z + c, L);
  for (const [a, c] of [
    [-1, 0],
    [2, 1],
    [0, 2],
    [1, -1],
  ]) {
    const q = r.int(0, 2);
    for (let i = -2; i < q; i++) put(w, x + a, y + i, z + c, W);
  }
  for (let k = 0; k < 4; k++) {
    const an = r() * 6.28,
      len = r.int(2, 4);
    for (let i = 1; i <= len; i++)
      w.set(
        Math.round(x + 0.5 + Math.cos(an) * i),
        y + h - 3 + Math.floor(i * 0.7),
        Math.round(z + 0.5 + Math.sin(an) * i),
        W,
      );
  }
  for (let a = -7; a <= 8; a++)
    for (let c = -7; c <= 8; c++)
      for (let b = -2; b <= 3; b++) {
        const d = Math.hypot(a - 0.5, (b - 0.2) * 2.1, c - 0.5) + (hash3(x + a, y + b, z + c) - 0.5) * 1.5;
        if (d < rad) put(w, x + a, y + h - 1 + b, z + c, F);
      }
}
export function palm(w, x, y, z, r) {
  const L = P('jungle_log'),
    F = leaf('jungle_leaves'),
    h = r.int(6, 9),
    an = r() * 6.28;
  let px = x,
    pz = z;
  for (let i = -1; i < h; i++) {
    const t = Math.max(0, i / h);
    px = Math.round(x + Math.cos(an) * t * t * 2.4);
    pz = Math.round(z + Math.sin(an) * t * t * 2.4);
    w.set(px, y + i, pz, L);
  }
  const ty = y + h;
  put(w, px, ty, pz, F);
  for (let k = 0; k < 6; k++) {
    const q = (k / 6) * 6.28 + r() * 0.4;
    for (let i = 1; i <= 4; i++)
      put(
        w,
        Math.round(px + Math.cos(q) * i),
        ty + (i < 3 ? 0 : i === 3 ? -1 : -2) + (i === 2 ? 0 : 0),
        Math.round(pz + Math.sin(q) * i),
        F,
      );
  }
}
export function deadTree(w, x, y, z, r, log = 'stripped_dark_oak_log') {
  const L = P(log),
    h = r.int(4, 8);
  for (let i = -1; i < h; i++) w.set(x, y + i, z, L);
  for (let k = 0; k < r.int(2, 4); k++) {
    const [a, c] = r.pick([
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]),
      b = r.int(2, h - 1),
      n = r.int(1, 3);
    for (let i = 1; i <= n; i++) w.set(x + a * i, y + b + (i > 1 ? 1 : 0), z + c * i, P(log, { axis: a ? 'x' : 'z' }));
  }
}
export function boulder(w, x, y, z, r, rad, mats) {
  for (let a = -5; a <= 5; a++)
    for (let b = -4; b <= 4; b++)
      for (let c = -5; c <= 5; c++)
        if (Math.hypot(a, b * 1.25, c) + (hash3(x + a, y + b, z + c) - 0.5) * 1.1 < rad)
          w.set(x + a, y + b, z + c, P(pickW(mats, hash3(x + a, y + b, z + c, 2))));
}
export function bigMushroom(w, x, y, z, r, red = true) {
  const h = r.int(5, 8),
    S = P('mushroom_stem', { huge_mushroom_bits: 15 }),
    C = P(red ? 'red_mushroom_block' : 'brown_mushroom_block', { huge_mushroom_bits: 14 });
  for (let i = 0; i < h; i++) w.set(x, y + i, z, S);
  const R = red ? 2 : 3;
  for (let a = -R; a <= R; a++)
    for (let c = -R; c <= R; c++) {
      if (Math.abs(a) === R && Math.abs(c) === R) continue;
      if (red) {
        if (Math.max(Math.abs(a), Math.abs(c)) === R) {
          put(w, x + a, y + h - 1, z + c, C);
          put(w, x + a, y + h - 2, z + c, C);
        } else put(w, x + a, y + h, z + c, C);
      } else put(w, x + a, y + h, z + c, C);
    }
}

export function buildFlora(w, T) {
  const { H, RG, W, roadD, riverD, at, hi, mask, slope } = T;
  const r = rng(99117);
  const { x0, x1, z0, z1 } = BB;
  const GRASS = P('grass_block');
  const reserve = (x, z, rad) => {
    for (let a = -rad; a <= rad; a++)
      for (let b = -rad; b <= rad; b++)
        if (a * a + b * b <= rad * rad) {
          const X = x + a,
            Z = z + b;
          if (X >= x0 && X <= x1 && Z >= z0 && Z <= z1) mask[at(X, Z)] = 1;
        }
  };
  reserve(TOWN.x, TOWN.z, TOWN.r + 7);
  reserve(SHRINE.x, SHRINE.z, 11);
  reserve(CAPE.x, CAPE.z, 11);
  for (const k in CAMPS) reserve(CAMPS[k].x, CAMPS[k].z, 14);
  for (const k in GATES) reserve(GATES[k].x, GATES[k].z, 11);
  reserve(-194, -158, 21);
  reserve(PYRAMID.x, PYRAMID.z, 31);
  reserve(VOLCANO.x, VOLCANO.z, 34);
  for (const p of T.extraReserve ?? []) reserve(p[0], p[1], p[2]);
  // ---- 道の舗装 ----
  const mats = {
    [REGION.PLAINS]: [
      ['grass_path', 6],
      ['gravel', 2],
      ['coarse_dirt', 2],
      ['cobblestone', 1],
    ],
    [REGION.FOREST]: [
      ['grass_path', 4],
      ['podzol', 2],
      ['mossy_cobblestone', 1.4],
      ['coarse_dirt', 2],
    ],
    [REGION.DESERT]: [
      ['smooth_sandstone', 4],
      ['sandstone', 3],
      ['cut_sandstone', 1],
      ['packed_mud', 1],
    ],
    [REGION.SNOW]: [
      ['gravel', 3],
      ['cobblestone', 2],
      ['packed_mud', 2],
      ['snow', 1.2],
    ],
    [REGION.VOLCANO]: [
      ['polished_blackstone_bricks', 2.4],
      ['cracked_polished_blackstone_bricks', 2],
      ['blackstone', 2],
      ['gravel', 1.6],
    ],
    [REGION.SEA]: [['gravel', 1]],
  };
  for (let x = x0; x <= x1; x++)
    for (let z = z0; z <= z1; z++) {
      const i = at(x, z),
        d = roadD[i];
      if (d > 1.5) continue;
      const y = hi(x, z);
      if (y < SEA) {
        if (d < 1.5) mask[i] = 1;
        continue;
      }
      const h = hash3(x, 3, z);
      mask[i] = 1;
      if (d < 0.1 || h < smooth(1.4, 0.1, d)) {
        w.set(x, y, z, P(pickW(mats[RG[i]] ?? mats[0], hash3(x, 4, z))));
        if (!w.info(x, y - 1, z).full) w.set(x, y - 1, z, P('dirt'));
        for (let k = 1; k < 4; k++) w.set(x, y + k, z, AIR);
      }
    }
  // ---- 橋 ----
  const bridges = [];
  for (const R of T.roads) {
    let run = [];
    const flush = () => {
      if (run.length > 3) bridges.push({ R, run });
      run = [];
    };
    R.c.forEach(([x, z], k) => {
      const i = at(Math.round(x), Math.round(z));
      if (riverD[i] < 40 && hi(Math.round(x), Math.round(z)) < Math.round(R.prof[k]) - 0.5) run.push(k);
      else flush();
    });
    flush();
  }
  for (const { R, run } of bridges) {
    const a = Math.max(0, run[0] - 3),
      b = Math.min(R.c.length - 1, run[run.length - 1] + 3),
      n = b - a;
    const done = new Map();
    const hw = 3;
    for (let k = a; k <= b; k++) {
      const t = (k - a) / n,
        arch = Math.sin(t * Math.PI) * 1.6;
      const y = Math.round(R.prof[k] + arch);
      const [cx, cz] = R.c[k],
        [nx, nz] = R.c[Math.min(k + 1, R.c.length - 1)],
        [px, pz] = R.c[Math.max(k - 1, 0)];
      const l = Math.hypot(nx - px, nz - pz) || 1,
        ox = -(nz - pz) / l,
        oz = (nx - px) / l;
      for (let s = -hw; s <= hw; s += 0.5) {
        const X = Math.round(cx + ox * s),
          Z = Math.round(cz + oz * s),
          key = X + ',' + Z;
        const e = Math.abs(s) >= hw - 0.3;
        const o = done.get(key);
        if (!o) done.set(key, { y, e, t, k });
        else {
          if (!e) o.e = false;
        }
      }
    }
    for (const [key, o] of done) {
      const [X, Z] = key.split(',').map(Number);
      const h = hash3(X, 1, Z);
      w.set(
        X,
        o.y,
        Z,
        P(
          h < 0.55
            ? 'stone_bricks'
            : h < 0.75
              ? 'mossy_stone_bricks'
              : h < 0.87
                ? 'cracked_stone_bricks'
                : 'polished_andesite',
        ),
      );
      w.set(X, o.y - 1, Z, P('stone_bricks'));
      mask[at(X, Z)] = 1;
      for (let k = 1; k < 5; k++) w.set(X, o.y + k, Z, AIR);
      if (o.e) {
        w.set(X, o.y + 1, Z, P('stone_brick_wall'));
        if ((o.k - a) % 7 === 3) {
          w.set(X, o.y + 2, Z, P('lantern'));
        }
      }
      const pier = Math.abs(((o.k - a) % 8) - 4) < 1;
      if (pier) for (let y = o.y - 2; y > 52 && !w.info(X, y, Z).solid; y--) w.set(X, y, Z, P('stone_bricks'));
    }
  }
  // ---- 街道灯 ----
  const lamps = {
    0: ['oak_fence', 'lantern'],
    1: ['dark_oak_fence', 'lantern'],
    2: ['sandstone_wall', 'lantern'],
    3: ['spruce_fence', 'lantern'],
    4: ['blackstone_wall', 'soul_lantern'],
  };
  for (const R of T.roads)
    for (let k = 12; k < R.c.length - 8; k += 22) {
      const [cx, cz] = R.c[k],
        [nx, nz] = R.c[k + 1];
      const l = Math.hypot(nx - cx, nz - cz) || 1,
        sd = ((k / 22) | 0) % 2 ? 1 : -1;
      const X = Math.round(cx - ((nz - cz) / l) * (R.w + 2) * sd),
        Z = Math.round(cz + ((nx - cx) / l) * (R.w + 2) * sd);
      const i = at(X, Z);
      if (Math.hypot(X, Z) < TOWN.r + 4 || riverD[i] < 11) continue;
      const y = hi(X, Z);
      if (y < SEA) continue;
      const [f, lt] = lamps[RG[i]] ?? lamps[0];
      w.set(X, y + 1, Z, P('cobblestone_wall'));
      w.set(X, y + 2, Z, P(f));
      w.set(X, y + 3, Z, P(f));
      w.set(X, y + 4, Z, P(lt));
      reserve(X, Z, 1);
    }

  // ---- 樹木の散布 ----
  const free = (x, z, rad) => {
    if (x - rad < x0 + 4 || x + rad > x1 - 4 || z - rad < z0 || z + rad > z1 - 4) return false;
    for (let a = -rad; a <= rad; a++) for (let b = -rad; b <= rad; b++) if (mask[at(x + a, z + b)]) return false;
    return true;
  };
  const tryTree = (x, z, spacing, fn, maxSlope = 2) => {
    const i = at(x, z);
    if (!free(x, z, 2) || slope[i] > maxSlope || roadD[i] < 3.4) return false;
    const y = hi(x, z);
    if (y <= SEA) return false;
    for (const q of placed)
      if (Math.abs(q[0] - x) < 9 && Math.abs(q[1] - z) < 9 && Math.hypot(q[0] - x, q[1] - z) < Math.max(spacing, q[2]))
        return false;
    fn(x, y + 1, z);
    placed.push([x, z, spacing]);
    reserve(x, z, 1);
    return true;
  };
  let placed = [];
  const inRegion = (rg, n, fn) => {
    for (let k = 0; k < n; k++) {
      const x = r.int(x0 + 8, x1 - 8),
        z = r.int(-262, z1 - 8);
      if (RG[at(x, z)] === rg) fn(x, z);
    }
  };
  // 森
  placed = [];
  inRegion(REGION.FOREST, 9000, (x, z) => {
    const m = N2.fbm(x / 36, z / 36, 2);
    if (m > 0.02) tryTree(x, z, 5, (a, y, c) => darkOak(w, a, y, c, r));
    else if (r.chance(0.6)) tryTree(x, z, 4.2, (a, y, c) => spruce(w, a, y, c, r, { h: r.int(10, 17) }));
    else if (r.chance(0.35)) tryTree(x, z, 5, (a, y, c) => oak(w, a, y, c, r, { h: r.int(6, 8), rad: 3.2 }));
  });
  inRegion(REGION.FOREST, 160, (x, z) => {
    if (N2.fbm(x / 36, z / 36, 2) < 0) tryTree(x, z, 5, (a, y, c) => bigMushroom(w, a, y, c, r, r.chance(0.5)));
  });
  inRegion(REGION.FOREST, 130, (x, z) =>
    tryTree(x, z, 4, (a, y, c) => {
      const ax = r.chance(0.5),
        n = r.int(4, 7),
        L = P(r.pick(['dark_oak_log', 'spruce_log']), { axis: ax ? 'x' : 'z' });
      for (let i = 0; i < n; i++) {
        const X = a + (ax ? i : 0),
          Z = c + (ax ? 0 : i);
        w.set(X, y, Z, L);
        if (r.chance(0.6)) put(w, X, y + 1, Z, P('moss_carpet'));
        else if (r.chance(0.3)) put(w, X, y + 1, Z, P('brown_mushroom'));
      }
    }),
  );
  inRegion(REGION.FOREST, 140, (x, z) =>
    tryTree(x, z, 4, (a, y, c) =>
      boulder(w, a, y, c, r, r() * 1.4 + 1.4, [
        ['mossy_cobblestone', 4],
        ['stone', 2],
        ['moss_block', 2],
        ['cobblestone', 1],
      ]),
    ),
  );
  // 平原
  placed = [];
  inRegion(REGION.PLAINS, 1500, (x, z) => {
    const g = N3.fbm(x / 48, z / 48, 2);
    if (g > 0.02)
      tryTree(x, z, 5, (a, y, c) =>
        poplar(w, a, y, c, r, g > 0.22 ? 'red' : N.fbm(x / 30, z / 30, 1) > 0 ? 'orange' : 'yellow'),
      );
    else if (r.chance(0.1)) tryTree(x, z, 11, (a, y, c) => oak(w, a, y, c, r, { h: r.int(4, 6), rad: 2.9 }));
  });
  inRegion(REGION.PLAINS, 70, (x, z) =>
    tryTree(x, z, 10, (a, y, c) =>
      boulder(w, a, y, c, r, r() * 1.3 + 1.2, [
        ['stone', 3],
        ['andesite', 2],
        ['mossy_cobblestone', 2],
      ]),
    ),
  );
  // 雪原
  placed = [];
  inRegion(REGION.SNOW, 1500, (x, z) => {
    const y = hi(x, z);
    if (y < 118 && N2.fbm(x / 34, z / 34, 2) > -0.12)
      tryTree(x, z, 5.2, (a, yy, c) => spruce(w, a, yy, c, r, { h: r.int(7, 14), snow: true }), 3);
  });
  inRegion(REGION.SNOW, 90, (x, z) =>
    tryTree(
      x,
      z,
      12,
      (a, y, c) => {
        const h = r.int(6, 13),
          R = 1.5 + h * 0.11;
        for (let j = -2; j < h; j++) {
          const q = R * (1 - j / h);
          for (let p = -3; p <= 3; p++)
            for (let s = -3; s <= 3; s++)
              if (Math.hypot(p, s) + (hash3(a + p, j, c + s) - 0.5) * 0.5 < q)
                w.set(a + p, y + j, c + s, P(hash3(a + p, j, c + s, 7) < 0.14 ? 'blue_ice' : 'packed_ice'));
        }
      },
      3,
    ),
  );
  // 砂漠
  placed = [];
  inRegion(REGION.DESERT, 420, (x, z) => {
    const y = hi(x, z);
    if (w.name(x, y, z) !== 'sand') return;
    tryTree(
      x,
      z,
      7,
      (a, yy, c) => {
        const h = r.int(2, 4);
        for (const [p, q] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ])
          if (!w.isAir(a + p, yy, c + q)) return;
        for (let i = 0; i < h; i++) w.set(a, yy + i, c, P('cactus'));
        if (r.chance(0.4)) w.set(a, yy + h, c, P('cactus_flower'));
      },
      0,
    );
  });
  inRegion(REGION.DESERT, 90, (x, z) =>
    tryTree(x, z, 12, (a, y, c) =>
      boulder(w, a, y, c, r, r() * 1.6 + 1.2, [
        ['sandstone', 5],
        ['smooth_sandstone', 2],
        ['red_sandstone', 1],
      ]),
    ),
  );
  for (let k = 0; k < 90; k++) {
    const an = r() * 6.28,
      d = OASIS.r + 2 + r() * 7,
      x = Math.round(OASIS.x + Math.cos(an) * d),
      z = Math.round(OASIS.z + Math.sin(an) * d);
    if (RG[at(x, z)] === REGION.DESERT && !mask[at(x, z)]) tryTree(x, z, 4.4, (a, y, c) => palm(w, a, y, c, r));
  }
  // 火山
  placed = [];
  inRegion(REGION.VOLCANO, 420, (x, z) => {
    const y = hi(x, z);
    if (y < 96)
      tryTree(x, z, 8, (a, yy, c) =>
        deadTree(w, a, yy, c, r, r.pick(['stripped_dark_oak_log', 'polished_basalt', 'basalt'])),
      );
  });
  inRegion(REGION.VOLCANO, 130, (x, z) =>
    tryTree(
      x,
      z,
      7,
      (a, y, c) => {
        for (let p = -2; p <= 2; p++)
          for (let q = -2; q <= 2; q++) {
            if (Math.hypot(p, q) > 2.3) continue;
            const h = Math.max(0, Math.round(r.int(3, 8) - Math.hypot(p, q) * 1.7));
            for (let j = -3; j < h; j++) w.set(a + p, y + j, c + q, P('polished_basalt'));
          }
      },
      4,
    ),
  );
  inRegion(REGION.VOLCANO, 60, (x, z) =>
    tryTree(
      x,
      z,
      8,
      (a, y, c) => {
        for (let p = -2; p <= 2; p++)
          for (let q = -2; q <= 2; q++) {
            const d = Math.hypot(p, q) + (hash3(a + p, 0, c + q) - 0.5) * 0.8;
            const yy = hi(a + p, c + q);
            if (Math.abs(yy + 1 - y) > 1) continue;
            if (d < 1.7) {
              w.set(a + p, y - 1, c + q, P('lava'));
              w.set(a + p, y - 2, c + q, P('blackstone'));
              for (let k = 0; k < 2; k++) w.set(a + p, y + k, c + q, AIR);
            } else if (d < 2.9) w.set(a + p, y - 1, c + q, P(r.chance(0.5) ? 'magma' : 'sulfur'));
          }
        const nine = [];
        for (let p = -2; p <= 2; p++) for (let q = -2; q <= 2; q++) nine.push([a + p, y - 1, c + q]);
        dam(w, nine);
      },
      1,
    ),
  );
  // ---- 下草 ----
  const FL = { plains: ['poppy', 'dandelion', 'cornflower', 'oxeye_daisy', 'azure_bluet', 'allium'] };
  for (let x = x0 + 1; x < x1; x++)
    for (let z = -262; z < z1; z++) {
      const i = at(x, z);
      const inTown = Math.hypot(x, z) < TOWN.r + 1;
      if (roadD[i] < 1.5 || inTown) continue;
      const y = hi(x, z);
      if (!w.isAir(x, y + 1, z)) {
        // 水草・睡蓮
        if (y < SEA - 1 && w.name(x, y + 1, z) === 'water' && riverD[i] < 20) {
          const q = hash3(x, 7, z);
          if (q < 0.16 && y < SEA - 1) (w.set(x, y + 1, z, P('seagrass')), w.setWater(x, y + 1, z));
          if (q > 0.975 && w.isAir(x, SEA + 1, z)) w.set(x, SEA + 1, z, P('waterlily'));
        }
        continue;
      }
      const s = w.name(x, y, z),
        q = hash3(x, 11, z),
        p = N3.fbm(x / 10, z / 10, 2);
      let id = null;
      const rg = RG[i];
      if (s === 'grass_block' || s === 'moss_block' || s === 'podzol') {
        if (rg === REGION.PLAINS || rg === REGION.DESERT)
          id =
            q < 0.2
              ? P('short_grass')
              : q < 0.225
                ? null
                : p > 0.22 && q < 0.36
                  ? P(FL.plains[Math.floor(hash3(x >> 3, 5, z >> 3) * 6)])
                  : q > 0.985
                    ? P('bush')
                    : q > 0.965
                      ? P('leaf_litter', { growth: Math.floor(hash3(x, 2, z) * 4) })
                      : p < -0.3 && q > 0.8
                        ? P('wildflowers', { growth: Math.floor(hash3(x, 2, z) * 4) })
                        : null;
        else if (rg === REGION.FOREST)
          id =
            q < 0.16
              ? P('fern')
              : q < 0.27
                ? P('short_grass')
                : q < 0.285
                  ? P('brown_mushroom')
                  : q < 0.295
                    ? P('red_mushroom')
                    : q < 0.33
                      ? P('leaf_litter', { growth: Math.floor(hash3(x, 2, z) * 4) })
                      : q < 0.36
                        ? P('moss_carpet')
                        : q > 0.993
                          ? P('firefly_bush')
                          : null;
        else if (rg === REGION.SNOW) id = P('snow_layer', { height: q < 0.6 ? 0 : 1 });
        else if (rg === REGION.VOLCANO) id = q < 0.06 ? P('tall_dry_grass') : null;
      } else if (s === 'sand' && rg === REGION.DESERT)
        id = q < 0.006 ? P('deadbush') : q < 0.014 ? P('short_dry_grass') : q < 0.018 ? P('tall_dry_grass') : null;
      else if (
        rg === REGION.SNOW &&
        (s === 'snow' || s === 'stone' || s === 'calcite' || s === 'andesite') &&
        q < 0.5 &&
        slope[i] < 3
      )
        id = P('snow_layer', { height: Math.floor(hash3(x, 2, z) * 3) });
      else if (rg === REGION.VOLCANO && q < 0.004) id = P('fire');
      if (s === 'podzol' && id === P('short_grass')) id = P('fern');
      if (id && !(id === P('fire'))) w.set(x, y + 1, z, id);
    }
  // 背の高い草
  for (let k = 0; k < 2600; k++) {
    const x = r.int(x0 + 8, x1 - 8),
      z = r.int(-250, z1 - 8),
      i = at(x, z),
      y = hi(x, z);
    if (
      mask[i] ||
      roadD[i] < 2 ||
      Math.hypot(x, z) < TOWN.r + 2 ||
      w.name(x, y, z) !== 'grass_block' ||
      !w.isAir(x, y + 2, z) ||
      (!w.isAir(x, y + 1, z) && w.info(x, y + 1, z).solid)
    )
      continue;
    const n =
      RG[i] === REGION.FOREST
        ? 'large_fern'
        : RG[i] === REGION.PLAINS
          ? r.pick(['tall_grass', 'tall_grass', 'tall_grass', 'rose_bush', 'peony', 'lilac', 'sunflower'])
          : null;
    if (!n) continue;
    w.set(x, y + 1, z, P(n));
    w.set(x, y + 2, z, P(n, { upper_block_bit: true }));
  }
  // ---- 火口と溶岩流 ----
  {
    const V = VOLCANO;
    T.craterY = 0;
    const lv = 110;
    for (let a = -30; a <= 30; a++)
      for (let b = -30; b <= 30; b++) {
        const x = V.x + a,
          z = V.z + b,
          y = hi(x, z);
        if (Math.hypot(a, b) < 26 && y < lv) for (let k = y + 1; k <= lv; k++) w.set(x, k, z, P('lava'));
      }
    for (const an of [2.4, 4.45, 0.55]) {
      let x = V.x + Math.cos(an) * 24,
        z = V.z + Math.sin(an) * 24,
        aa = an;
      const path = [];
      for (let k = 0; k < 74; k++) {
        aa += (hash3(k, 1, (an * 10) | 0) - 0.5) * 0.3;
        aa = mix(aa, an, 0.08);
        x += Math.cos(aa);
        z += Math.sin(aa);
        const X = Math.round(x),
          Z = Math.round(z);
        if (
          X > x1 - 3 ||
          Z > z1 - 3 ||
          X < x0 ||
          Z < z0 ||
          roadD[at(X, Z)] < 9 ||
          (k > 14 && mask[at(X, Z)]) ||
          hi(X, Z) < SEA + 2
        )
          break;
        path.push([x, z]);
        // 固まりかけた岩の帯。このまん中を、溶岩が流れる
        for (let p = -2; p <= 2; p++)
          for (let q = -2; q <= 2; q++) {
            const d = Math.hypot(p, q);
            if (d > 2.4) continue;
            const y = hi(X + p, Z + q);
            if (y < lv && Math.hypot(X + p - V.x, Z + q - V.z) < 26) continue;
            /* 溶岩湖の中は削らない */ for (let j = 1; j < 12; j++)
              if (w.info(X + p, y + j, Z + q).solid || !w.isAir(X + p, y + j, Z + q)) w.set(X + p, y + j, Z + q, AIR);
            w.set(X + p, y, Z + q, P(hash3(X + p, 0, Z + q) < 0.6 ? 'magma' : 'blackstone'));
          }
      }
      // 火口のふちのいちばん高い所で湧き、外の斜面を流れ下る
      const tops = path.slice(0, 14).map(([a, c]) => hi(Math.round(a), Math.round(c)));
      stream(w, path.slice(tops.lastIndexOf(Math.max(...tops))), hi);
    }
  }
  return { bridges: bridges.length };
}

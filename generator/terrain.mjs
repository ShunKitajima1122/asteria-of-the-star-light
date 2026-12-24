// 地形: 高さマップ→地層→水→地表。プレイ導線(道・広場)を先に決め、地形をそれに馴染ませる
import { P, AIR } from './lib/world.mjs';
import { makeNoise, hash3, smooth, mix, clamp, spline, rng } from './lib/noise.mjs';
import {
  BOUNDS as BB,
  SEA,
  FLOOR,
  TOWN,
  SHRINE,
  CAPE,
  CASTLE,
  VOLCANO,
  PEAK,
  CAMPS,
  GATES,
  ROADS,
  RIVER,
  LAKE,
  OASIS,
  REGION,
  PYRAMID,
} from './layout.mjs';
export const N = makeNoise(20261223),
  N2 = makeNoise(777),
  N3 = makeNoise(4242);
export const pickW = (list, r) => {
  let t = 0;
  for (const e of list) t += e[1];
  r *= t;
  for (const e of list) {
    r -= e[1];
    if (r < 0) return e[0];
  }
  return list[list.length - 1][0];
};

export function buildTerrain(w) {
  const { x0, x1, z0, z1 } = BB,
    sx = x1 - x0 + 1,
    sz = z1 - z0 + 1,
    at = (x, z) => (x - x0) * sz + (z - z0);
  const H = new Float32Array(sx * sz),
    RG = new Uint8Array(sx * sz),
    GR = new Uint8Array(sx * sz),
    W = new Float32Array(sx * sz),
    roadD = new Float32Array(sx * sz).fill(99),
    roadY = new Float32Array(sx * sz),
    riverD = new Float32Array(sx * sz).fill(99),
    coastD = new Float32Array(sx * sz);
  // 1) 素の高さ
  for (let x = x0; x <= x1; x++)
    for (let z = z0; z <= z1; z++) {
      const i = at(x, z),
        ax = Math.abs(x),
        az = Math.abs(z);
      let d = Math.pow(Math.pow(ax / 240, 2.5) + Math.pow(az / 238, 2.5), 1 / 2.5) + N.fbm(x / 66, z / 66, 5) * 0.17;
      if (x > 0 && z > 0) d *= 1 - 0.16 * smooth(30, 110, Math.min(x, z));
      d = Math.max(d, 1.13 - Math.min(271 - ax, 271 - Math.max(z, -999)) / 95);
      const calm = smooth(46, 20, ax) * (z > 0 ? 1 : 0.6);
      d = mix(d, Math.max(ax / 238, az / 236) + 0.01, calm);
      coastD[i] = d;
      const nz = N.fbm(x / 78 + 90, z / 78, 3) * 62 + N.fbm(x / 21 + 9, z / 21, 2) * 9;
      const q = Math.min(Math.min(ax - 46, az - 20) + nz, Math.hypot(x, z) - 96 + nz * 0.35);
      const wt = smooth(0, 30, q);
      W[i] = wt;
      const plains = 67.6 + 6.4 * N.fbm(x / 68, z / 68, 3) + 1.3 * N.fbm(x / 21, z / 21, 2);
      let r = plains;
      let reg = REGION.PLAINS;
      const rad = Math.hypot(x, z);
      if (wt > 0) {
        if (x < 0 && z < 0) {
          reg = REGION.FOREST;
          r = 70.5 + 9 * N2.fbm(x / 56, z / 56, 3) + 2.6 * N2.fbm(x / 17, z / 17, 2) + 6 * smooth(120, 230, rad);
        } else if (x < 0) {
          reg = REGION.DESERT;
          const u = x * 0.8 + z * 0.6 + 20 * N2.fbm(x / 58, z / 58, 2);
          const dune = 4.6 * Math.pow(1 - Math.abs(Math.sin(u / 12)), 1.4) * (0.5 + N2.fbm(x / 40, z / 40, 2) + 0.3);
          const m = N3.fbm(x / 72 + 50, z / 72 + 50, 3) + smooth(190, 235, rad) * 0.16;
          r = 66.4 + dune + smooth(0.13, 0.19, m) * 10 + smooth(0.25, 0.3, m) * 9 + smooth(0.36, 0.4, m) * 7;
        } else if (z < 0) {
          reg = REGION.SNOW;
          const p = Math.hypot(x - PEAK.x, z - PEAK.z);
          r =
            72 +
            60 * Math.exp(-Math.pow(p / 58, 2)) +
            34 * N2.ridge(x / 62, z / 62, 4) * smooth(165, 40, p) +
            24 * Math.exp(-Math.pow(Math.hypot(x - 128, z + 212) / 34, 2)) +
            20 * Math.exp(-Math.pow(Math.hypot(x - 226, z + 104) / 34, 2)) +
            3 * N2.fbm(x / 18, z / 18, 2);
        } else {
          reg = REGION.VOLCANO;
          const p = Math.hypot(x - VOLCANO.x, z - VOLCANO.z),
            ang = Math.atan2(z - VOLCANO.z, x - VOLCANO.x);
          const pr = p + 5 * N2.fbm(x / 22, z / 22, 3) + 3 * Math.sin(ang * 7 + 1);
          r =
            68 +
            3 * N2.fbm(x / 30, z / 30, 3) +
            80 * Math.pow(clamp(1 - pr / 92, 0, 1), 1.3) +
            2.2 * N3.ridge(x / 20, z / 20, 2) * smooth(110, 60, p);
          if (pr < VOLCANO.crater + 5) {
            const rim = 68 + 80 * Math.pow(1 - (VOLCANO.crater + 5) / 92, 1.3);
            r = Math.max(101, rim - (VOLCANO.crater + 5 - pr) * 2.4);
          }
        }
      }
      let land = mix(plains, r, wt);
      const t = smooth(1.09, 0.9, d);
      let h = mix(FLOOR, land, t);
      if (h > SEA - 3 && h < SEA + 5 && d > 0.86) h = SEA + (h - SEA) * mix(1, 0.55, smooth(0.86, 0.95, d));
      if (z < -262) h = FLOOR;
      H[i] = Math.max(FLOOR, h);
      RG[i] = t < 0.35 ? REGION.SEA : wt > 0.5 ? reg : REGION.PLAINS;
      GR[i] = t < 0.35 ? REGION.SEA : wt > 0.5 + (hash3(x, 9, z) - 0.5) * 0.55 ? reg : REGION.PLAINS;
    }
  // 2) 広場(平坦化)
  const pads = [];
  const pad = (x, z, r, blend, y) => {
    let s = 0,
      n = 0;
    if (y === undefined) {
      for (let a = -r; a <= r; a += 2)
        for (let b = -r; b <= r; b += 2)
          if (a * a + b * b <= r * r) {
            s += H[at(x + a, z + b)];
            n++;
          }
      y = Math.round(s / n);
    }
    pads.push({ x, z, r, blend, y });
    for (let a = -(r + blend); a <= r + blend; a++)
      for (let b = -(r + blend); b <= r + blend; b++) {
        const X = x + a,
          Z = z + b;
        if (X < x0 || X > x1 || Z < z0 || Z > z1) continue;
        const d = Math.hypot(a, b);
        if (d > r + blend) continue;
        const i = at(X, Z);
        H[i] = mix(y, H[i], smooth(r, r + blend, d));
      }
    return y;
  };
  pad(TOWN.x, TOWN.z, TOWN.r + 3, 26, TOWN.y);
  SHRINE.y = pad(SHRINE.x, SHRINE.z, 9, 12, 66);
  CAPE.y = pad(CAPE.x, CAPE.z, 9, 12, 70);
  for (const k in CAMPS) CAMPS[k].y = pad(CAMPS[k].x, CAMPS[k].z, 12, 14);
  PYRAMID.y = pad(PYRAMID.x, PYRAMID.z, 31, 14, 67);
  for (const k in GATES) GATES[k].y = pad(GATES[k].x, GATES[k].z, 8, 12, { volcano: 78, snow: 84, desert: 67 }[k]);
  // 3) 道
  const roads = ROADS.map(R => {
    const c = spline(R.pts);
    let prof = c.map(([x, z]) => H[at(Math.round(x), Math.round(z))]);
    for (let k = 0; k < 3; k++)
      prof = prof.map((_, i) => {
        let s = 0,
          n = 0;
        const win = Math.min(12, i, prof.length - 1 - i);
        for (let j = i - win; j <= i + win; j++) {
          s += prof[j];
          n++;
        }
        return s / n;
      });
    return { ...R, c, prof };
  });
  for (const R of roads)
    R.c.forEach(([cx, cz], k) => {
      for (let a = -13; a <= 13; a++)
        for (let b = -13; b <= 13; b++) {
          const X = Math.round(cx) + a,
            Z = Math.round(cz) + b;
          if (X < x0 || X > x1 || Z < z0 || Z > z1) continue;
          const d = Math.hypot(X - cx, Z - cz) - R.w;
          const i = at(X, Z);
          if (d < roadD[i]) {
            roadD[i] = d;
            roadY[i] = R.prof[k];
          }
        }
    });
  for (let i = 0; i < H.length; i++) if (roadD[i] < 10) H[i] = mix(roadY[i], H[i], smooth(0.5, 10, roadD[i]));
  // 4) 川と湖(海面と同じ水位)
  for (const [cx, cz] of spline(RIVER))
    for (let a = -26; a <= 26; a++)
      for (let b = -26; b <= 26; b++) {
        const X = Math.round(cx) + a,
          Z = Math.round(cz) + b;
        if (X < x0 || X > x1 || Z < z0 || Z > z1) continue;
        const i = at(X, Z),
          d = Math.hypot(X - cx, Z - cz);
        if (d < riverD[i]) riverD[i] = d;
      }
  for (let x = x0; x <= x1; x++)
    for (let z = z0; z <= z1; z++) {
      const i = at(x, z);
      const j = N.fbm(x / 16, z / 16, 2) * 2.2;
      if (riverD[i] < 40) {
        const d = riverD[i] + j;
        const v = d < 4.2 ? 58.2 + d * 0.35 : 59.7 + (d - 4.2) * 1.05 + Math.pow(Math.max(0, d - 8), 1.5) * 0.22;
        const town = smooth(TOWN.r + 2, TOWN.r + 8, Math.hypot(x, z));
        if (v < H[i]) H[i] = mix(H[i], v, town);
      }
      for (const [L, dp] of [
        [LAKE, 6],
        [OASIS, 4],
      ]) {
        const d = Math.hypot(x - L.x, z - L.z) + j * 1.4;
        if (d < L.r + 14) {
          const lv = L === OASIS ? null : SEA;
          if (lv !== null) {
            const v = lv - dp * (1 - Math.pow(d / L.r, 2)) + 1;
            const b = d < L.r ? v : lv + 1 + (d - L.r) * 0.55;
            if (b < H[i]) H[i] = b;
          }
        }
      }
    }
  // オアシスは砂丘のくぼ地に水位を合わせる
  {
    const y = CAMPS.desert.y;
    OASIS.y = y - 1;
    for (let a = -26; a <= 26; a++)
      for (let b = -26; b <= 26; b++) {
        const X = OASIS.x + a,
          Z = OASIS.z + b,
          i = at(X, Z),
          d = Math.hypot(a, b) + N.fbm(X / 9, Z / 9, 2) * 3;
        const t = d < OASIS.r ? y - 1 - 3.4 * (1 - Math.pow(d / OASIS.r, 2)) : y;
        H[i] = mix(t, H[i], smooth(OASIS.r + 3, OASIS.r + 14, d));
      }
  }
  // 5) 地層を敷く
  const S = P('stone'),
    BR = P('bedrock'),
    WATER = P('water'),
    GRASS = P('grass_block'),
    DIRT = P('dirt'),
    COARSE = P('coarse_dirt'),
    SAND = P('sand'),
    SANDST = P('sandstone'),
    GRAVEL = P('gravel'),
    CLAY = P('clay');
  const rockOf = {
    0: [
      ['stone', 6],
      ['andesite', 2],
      ['cobblestone', 1],
      ['tuff', 1],
    ],
    1: [
      ['stone', 5],
      ['mossy_cobblestone', 2],
      ['andesite', 2],
      ['tuff', 1],
    ],
    2: [['sandstone', 1]],
    3: [
      ['stone', 5],
      ['calcite', 2],
      ['andesite', 2],
      ['diorite', 1],
    ],
    4: [
      ['basalt', 4],
      ['blackstone', 4],
      ['smooth_basalt', 2],
      ['tuff', 1],
    ],
    6: [['stone', 1]],
  };
  for (const k in rockOf) rockOf[k] = rockOf[k].map(([n, v]) => [P(n), v]);
  const strata = [
    'orange_terracotta',
    'terracotta',
    'orange_terracotta',
    'yellow_terracotta',
    'sandstone',
    'brown_terracotta',
    'orange_terracotta',
    'red_sandstone',
    'white_terracotta',
    'orange_terracotta',
    'sandstone',
    'terracotta',
  ].map(n => P(n === 'terracotta' ? 'hardened_clay' : n));
  const hi = (x, z) => (x < x0 || x > x1 || z < z0 || z > z1 ? FLOOR : Math.floor(H[at(x, z)] + 0.5));
  const slope = new Uint8Array(sx * sz);
  for (let x = x0; x <= x1; x++)
    for (let z = z0; z <= z1; z++) {
      const i = at(x, z),
        y = hi(x, z),
        rg = GR[i],
        base = w.idx(x, w.y0, z) - w.y0;
      const sl = Math.max(
        Math.abs(hi(x + 1, z) - y),
        Math.abs(hi(x - 1, z) - y),
        Math.abs(hi(x, z + 1) - y),
        Math.abs(hi(x, z - 1) - y),
      );
      slope[i] = Math.min(255, sl);
      w.b[base + w.y0] = BR;
      w.b.fill(S, base + w.y0 + 1, base + y + 1);
      const r1 = hash3(x, 0, z, 1),
        patch = N.fbm(x / 13, z / 13, 2),
        rock = yy =>
          pickW(
            rockOf[rg] ?? rockOf[0],
            clamp(0.5 + N3.n3(x / 9, yy / 6, z / 9) * 0.9 + (hash3(x, yy, z, 5) - 0.5) * 0.25, 0, 0.999),
          );
      const put = (yy, id) => {
        w.b[base + yy] = id;
      };
      const depth = 5 + sl;
      if (rg === REGION.DESERT) {
        for (let k = 0; k < depth + 6; k++) {
          const yy = y - k;
          put(
            yy,
            yy > 70 && sl >= 3
              ? strata[(((yy + Math.round(N.fbm(x / 40, z / 40, 2) * 3)) % 12) + 12) % 12]
              : k < 3
                ? SAND
                : SANDST,
          );
        }
        if (sl >= 3) {
          put(y, strata[(((y + Math.round(N.fbm(x / 40, z / 40, 2) * 3)) % 12) + 12) % 12]);
        } else if (y > 77) put(y, patch > 0.1 ? P('red_sand') : P('hardened_clay'));
        if (sl < 3 && y > 77) put(y - 1, P('hardened_clay'));
      } else {
        for (let k = 0; k < depth + 3; k++) put(y - k, rock(y - k));
        if (sl < 3) {
          for (let k = 1; k < 4; k++) put(y - k, rg === REGION.VOLCANO ? P('tuff') : DIRT);
          if (rg === REGION.PLAINS) put(y, patch > 0.34 ? COARSE : GRASS);
          else if (rg === REGION.FOREST)
            put(
              y,
              patch > 0.3
                ? P('podzol')
                : patch < -0.32
                  ? P('moss_block')
                  : r1 < 0.03
                    ? COARSE
                    : r1 < 0.05
                      ? P('dirt_with_roots')
                      : GRASS,
            );
          else if (rg === REGION.SNOW) {
            const deep = y > 96 ? 1 : W[i];
            put(y, deep > 0.55 + r1 * 0.3 ? P('snow') : GRASS);
            if (y > 92) for (let k = 1; k < 3; k++) put(y - k, P('snow'));
          } else if (rg === REGION.VOLCANO) {
            const m = N2.fbm(x / 26, z / 26, 3) + (r1 - 0.5) * 0.1,
              m2 = N3.fbm(x / 11 + 40, z / 11, 2) + (r1 - 0.5) * 0.12;
            put(
              y,
              m2 > 0.36
                ? P('gravel')
                : m2 < -0.42
                  ? P('magma')
                  : m > 0.22
                    ? P('smooth_basalt')
                    : m > 0.04
                      ? P('tuff')
                      : m > -0.16
                        ? P('blackstone')
                        : m > -0.3
                          ? P('basalt')
                          : P('gray_concrete_powder'),
            );
            if (m2 < -0.42 && r1 < 0.5) put(y, P('blackstone'));
          }
        } else if (rg === REGION.SNOW && r1 < 0.55) put(y, P('snow'));
      }
      // 海岸・水底
      if (
        y <= SEA + 2 &&
        rg !== REGION.VOLCANO &&
        (coastD[i] > 0.84 || y < SEA) &&
        !(rg === REGION.PLAINS && riverD[i] < 16 && coastD[i] < 0.9 && y > SEA)
      ) {
        const m = y < SEA - 3 && patch > 0.15 ? GRAVEL : riverD[i] < 14 && r1 < 0.25 ? CLAY : SAND;
        for (let k = 0; k < 4; k++) put(y - k, m);
        put(y - 4, SANDST);
      }
      if (z < -262 || rg === REGION.SEA)
        for (let k = 0; k < 3; k++) put(y - k, y <= FLOOR ? SAND : patch > 0.1 ? GRAVEL : SAND);
      if (y < SEA) w.b.fill(WATER, base + y + 1, base + SEA + 1);
      w.setBiome(x, z, y < SEA - 2 && coastD[i] > 0.9 ? 0 : [1, 29, 2, 184, 181, 193, 0][rg]);
      if (rg === REGION.PLAINS && patch > 0.05 && y >= SEA) w.setBiome(x, z, 132);
    }
  // オアシスの水
  for (let a = -16; a <= 16; a++)
    for (let b = -16; b <= 16; b++) {
      const X = OASIS.x + a,
        Z = OASIS.z + b;
      for (let y = OASIS.y; y > OASIS.y - 6; y--) if (w.isAir(X, y, Z)) w.set(X, y, Z, WATER);
      const g = hi(X, Z),
        d = Math.hypot(a, b);
      if (d < 15 && g >= OASIS.y - 1 && hash3(X, 1, Z) < smooth(15, 9, d))
        (w.set(X, g, Z, GRASS), w.set(X, g - 1, Z, DIRT));
    }
  return { H, RG, W, roadD, riverD, coastD, slope, at, hi, pads, roads, mask: new Uint8Array(sx * sz) };
}

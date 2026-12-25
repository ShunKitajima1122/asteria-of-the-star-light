// 常夜の城: 浮島・城門・中庭・大広間・両翼・玉座の天守・屋上の決戦場
import { P, AIR } from './lib/world.mjs';
import { Site, M, MIX, OPP } from './kit.mjs';
import { hash3, makeNoise, rng, smooth, mix } from './lib/noise.mjs';
import { CASTLE, CAPE } from './layout.mjs';
import { ROOF } from './timber.mjs';
import { darkOak, put } from './flora.mjs';
import { pedestal } from './dungeons.mjs';
const DK = [
    ['polished_blackstone_bricks', 6],
    ['deepslate_bricks', 3],
    ['cracked_polished_blackstone_bricks', 2],
    ['deepslate_tiles', 1],
  ],
  FL = [
    ['polished_deepslate', 4],
    ['deepslate_tiles', 3],
    ['polished_blackstone', 2],
  ];
export function buildCastle(w, T, MD) {
  const { x: X, y: Y, z: Z, r: R } = CASTLE,
    n = makeNoise(1313),
    r = rng(1314),
    s = new Site(w, X, Y, Z);
  // 浮島
  for (let a = -R - 6; a <= R + 6; a++)
    for (let b = -R - 6; b <= R + 6; b++) {
      const an = Math.atan2(b, a),
        d = Math.hypot(a, b),
        e = R + n.fbm(Math.cos(an) * 2.2, Math.sin(an) * 2.2, 3) * 11;
      if (d > e) continue;
      const k = d / e;
      const depth = 4 + 46 * Math.pow(1 - k, 0.72) + n.fbm(a / 9, b / 9, 3) * 12 * (1 - k * 0.6);
      const y = 0;
      for (let j = 0; j < depth; j++)
        s.set(
          a,
          y - j,
          b,
          j === 0
            ? hash3(a, 1, b) < 0.2
              ? 'pale_moss_block'
              : 'grass_block'
            : j < 4
              ? 'dirt'
              : M(
                  [
                    ['deepslate', 4],
                    ['stone', 2],
                    ['tuff', 2],
                    ['cobbled_deepslate', 1],
                  ],
                  a,
                  j,
                  b,
                ),
        );
      if (hash3(a, 7, b) < 0.012 && k < 0.85)
        for (let j = 0; j < 5 + hash3(a, 8, b) * 9; j++)
          s.set(a, Math.round(y - depth) - j, b, j % 3 === 1 ? 'crying_obsidian' : 'obsidian');
    }
  for (let a = -96; a <= 96; a++)
    for (let b = -96; b <= 96; b++) if (Math.hypot(a, b) < 92) w.setBiome(X + a, Z + b, 193);
  // 庭木
  for (let k = 0; k < 260; k++) {
    const an = r() * 6.283,
      d = 30 + r() * 27,
      a = Math.round(Math.cos(an) * d),
      b = Math.round(Math.sin(an) * d);
    if ((Math.abs(a) < 48 && b < 50 && b > -46) || (Math.abs(a) < 11 && b > 0)) continue;
    if (
      w.name(X + a, Y, Z + b).match(/grass|moss/) &&
      w.isAir(X + a, Y + 1, Z + b) &&
      w.isAir(X + a + 2, Y + 3, Z + b) &&
      w.isAir(X + a, Y + 3, Z + b + 2) &&
      w.isAir(X + a - 2, Y + 3, Z + b - 1)
    )
      darkOak(w, X + a, Y + 1, Z + b, r, { log: 'pale_oak_log', leaves: 'pale_oak_leaves', h: r.int(6, 8), rad: 4 });
  }
  // 参道
  for (let b = 40; b <= 62; b++)
    for (let a = -3; a <= 3; a++)
      if (!s.isAir(a, 0, b) || b < 58) {
        s.set(a, 0, b, Math.abs(a) === 3 ? 'polished_blackstone' : FL);
        s.clear(a, 1, b, a, 6, b);
      }
  for (const b of [46, 52, 57])
    for (const a of [-5, 5])
      if (!s.isAir(a, 0, b)) {
        s.box(a, 1, b, a, 3, b, 'polished_blackstone_wall');
        s.set(a, 4, b, 'soul_lantern');
      }
  const wallOf = (x0, z0, x1, z1, h, m = DK) => {
    s.walls(x0, 1, z0, x1, h, z1, m);
    for (let x = x0; x <= x1; x++) for (const z of [z0, z1]) if ((x - x0) % 3 !== 2) s.set(x, h + 1, z, m);
    for (let z = z0; z <= z1; z++) for (const x of [x0, x1]) if ((z - z0) % 3 !== 2) s.set(x, h + 1, z, m);
  };
  const tower = (x, z, rad, h, roof = 9) => {
    s.cyl(x, z, rad + 0.4, -5, h, DK);
    s.cyl(x, z, rad - 0.9, 1, h - 1, AIR);
    s.cyl(x, z, rad + 1.4, h, h + 1, 'polished_blackstone_bricks');
    s.cone(x, z, rad + 1.7, h + 2, roof + rad, 'dark_prismarine', 'end_rod');
    for (let y = 5; y < h - 2; y += 7)
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        s.set(x + a * Math.round(rad), y, z + b * Math.round(rad), 'purple_stained_glass');
        s.set(x + a * Math.round(rad), y + 1, z + b * Math.round(rad), 'purple_stained_glass');
      }
  };
  // 外郭と中庭 (z 22..42)
  for (let a = -30; a <= 30; a++)
    for (let b = 20; b <= 42; b++) {
      s.set(
        a,
        0,
        b,
        Math.abs(a) <= 3 || Math.abs(b - 31) < 2 ? FL : hash3(a, 2, b) < 0.3 ? 'pale_moss_block' : 'grass_block',
      );
      for (let y = 1; y < 26; y++) s.set(a, y, b, AIR);
    }
  wallOf(-30, 20, 30, 42, 9);
  tower(-30, 42, 5, 17);
  tower(30, 42, 5, 17);
  for (const a of [-6, 6]) tower(a, 42, 3, 15, 7);
  s.box(-3, 1, 41, 3, 11, 43, DK);
  s.clear(-2, 1, 40, 2, 5, 44);
  s.clear(-1, 6, 40, 1, 6, 44);
  s.box(-2, 0, 40, 2, 0, 44, FL);
  for (let a = -2; a <= 2; a++) s.set(a, 7, 43, 'iron_bars');
  s.banner(-3, 9, 44, 's', 5);
  s.banner(3, 9, 44, 's', 5);
  s.box(-1, 9, 44, 1, 10, 44, 'crying_obsidian');
  for (const a of [-14, 14]) {
    s.cyl(a, 31, 4.3, 0, 0, 'polished_deepslate');
    s.cyl(a, 31, 4.3, 1, 1, 'polished_deepslate_wall', 3.4);
    s.cyl(a, 31, 3.3, 0, 0, 'water');
    s.box(a, 0, 31, a, 3, 31, 'polished_blackstone');
    s.set(a, 4, 31, 'soul_lantern');
  }
  for (const a of [-24, 24, -8, 8])
    for (const b of [24, 38]) {
      s.box(a, 1, b, a, 2, b, 'polished_blackstone_wall');
      s.set(a, 3, b, 'soul_lantern');
    }
  // 大広間 (x -12..12, z -2..20)
  s.box(-13, 0, -3, 13, 0, 20, FL);
  s.box(-13, 1, -3, 13, 16, 20, DK);
  s.clear(-12, 1, -2, 12, 15, 19);
  s.gable(-13, -3, 13, 20, 17, { ...ROOF.black, wall: 'polished_blackstone_bricks', ridge: 'z' });
  s.box(-12, 16, -2, 12, 16, 19, 'deepslate_tiles');
  for (const a of [-8, 8])
    for (const b of [1, 6, 11, 16]) {
      s.box(a, 1, b, a, 15, b, 'polished_basalt');
      s.set(a, 1, b, 'chiseled_polished_blackstone');
      s.set(a, 8, b, 'gilded_blackstone');
      s.set(a, 15, b, 'chiseled_polished_blackstone');
    }
  s.box(-2, 1, -2, 2, 1, 19, 'purple_carpet');
  for (const b of [3, 9, 15]) s.hang(0, 15, b, 4, 'soul_lantern');
  for (const b of [3, 8, 13, 17]) for (const a of [-13, 13]) s.box(a, 7, b, a, 11, b, 'purple_stained_glass');
  s.clear(-2, 1, 20, 2, 5, 20);
  s.set(-3, 6, 21, 'soul_lantern');
  s.set(3, 6, 21, 'soul_lantern');
  s.set(-3, 5, 21, 'polished_blackstone_wall');
  s.set(3, 5, 21, 'polished_blackstone_wall');
  s.box(-1, 8, 20, 1, 11, 20, 'purple_stained_glass');
  // 両翼 (左右対称)
  for (const q of [-1, 1]) {
    const x0 = q < 0 ? -39 : 14,
      x1 = q < 0 ? -14 : 39;
    s.footing(x0, -1, x1, 17, 0, DK);
    s.box(x0, 0, -1, x1, 0, 17, FL);
    s.box(x0, 1, -1, x1, 11, 17, DK);
    s.clear(x0 + 1, 1, 0, x1 - 1, 10, 16);
    s.box(x0, 12, -1, x1, 12, 17, 'deepslate_tiles');
    s.gable(x0, -1, x1, 17, 13, { ...ROOF.black, wall: 'polished_blackstone_bricks', ridge: 'x' });
    for (let b = 7; b <= 9; b++) s.clear(q * 13, 1, b, q * 14, 4, b);
    const cx = q * 27;
    s.cyl(cx, 8, 5.2, 0, 0, 'crying_obsidian', 4.2);
    s.cyl(cx, 8, 2.2, 0, 0, 'polished_blackstone');
    for (const a of [-7, 7])
      for (const b of [2, 14]) {
        s.box(cx + a, 1, b, cx + a, 10, b, 'polished_basalt');
        s.set(cx + a, 5, b, 'gilded_blackstone');
      }
    for (const a of [-9, 0, 9]) {
      s.set(cx + a, 10, 3, 'soul_lantern' && P('soul_lantern', { hanging: true }));
      s.set(cx + a, 10, 13, P('soul_lantern', { hanging: true }));
      for (const b of [-1, 17]) s.box(cx + a, 4, b, cx + a, 8, b, 'purple_stained_glass');
    }
    tower(q * 39, 17, 4, 16, 8);
    tower(q * 39, -1, 4, 20, 8);
  }
  // 天守 (円塔。1階=玉座の間、屋上=決戦場)
  const kz = -24,
    TR = 21,
    top = 40;
  s.cyl(0, kz, TR + 1.4, -8, 0, DK);
  for (let a = -TR - 3; a <= TR + 3; a++)
    for (let b = -TR - 3; b <= TR + 3; b++) {
      const d = Math.hypot(a, b);
      if (d > TR + 1.4) continue;
      for (let y = 1; y <= top; y++) {
        const wall = d > TR - 1.2;
        if (wall) {
          const an = Math.atan2(b, a),
            rib = Math.abs(Math.sin(an * 8)) > 0.93;
          s.set(
            a,
            y,
            kz + b,
            rib
              ? 'polished_basalt'
              : y % 10 === 0
                ? 'gilded_blackstone'
                : y > 6 && y % 10 > 2 && y % 10 < 8 && Math.abs(Math.sin(an * 8)) < 0.16 && y < 34
                  ? 'purple_stained_glass'
                  : DK,
          );
        } else if (y >= 24) s.set(a, y, kz + b, y === top ? FL : y === 24 ? 'deepslate_tiles' : 'blackstone');
        else s.set(a, y, kz + b, AIR);
      }
      s.set(a, 0, kz + b, Math.abs(d - 14) < 0.7 ? 'gilded_blackstone' : d < 3 ? 'crying_obsidian' : FL);
      s.set(
        a,
        top,
        kz + b,
        d > TR - 0.6
          ? 'polished_blackstone'
          : Math.abs(d - 15) < 0.6 || Math.abs(d - 7) < 0.6
            ? 'purpur_block'
            : d < 2.4
              ? 'crying_obsidian'
              : FL,
      );
      if (d > TR + 0.2) {
        s.set(a, top + 1, kz + b, 'polished_blackstone_brick_wall');
      }
    }
  for (let k = 0; k < 8; k++) {
    const an = (k / 8) * 6.283 + 0.39,
      a = Math.round(Math.cos(an) * (TR + 1)),
      b = kz + Math.round(Math.sin(an) * (TR + 1));
    s.cyl(a, b, 1.6, top - 8, top + 6, 'polished_blackstone_bricks');
    s.set(a, top + 7, b, 'polished_blackstone');
    s.set(a, top + 8, b, 'soul_lantern');
    for (let j = 0; j < 8; j++)
      s.set(
        a + Math.round(Math.cos(an) * ((j * j) / 26)),
        top + 7 + j,
        b + Math.round(Math.sin(an) * ((j * j) / 26)),
        'polished_basalt',
      );
  }
  // 玉座
  s.clear(-2, 1, -5, 2, 5, -2);
  s.box(-2, 0, -5, 2, 0, -2, FL);
  s.box(-1, 1, -4, 1, 1, kz - 10, 'purple_carpet');
  s.box(-5, 1, kz - 16, 5, 1, kz - 11, 'polished_blackstone');
  s.box(-4, 2, kz - 16, 4, 2, kz - 13, 'polished_blackstone');
  for (let a = -5; a <= 5; a++) s.stair(a, 1, kz - 10, 'polished_blackstone_stairs', 'n');
  for (let a = -4; a <= 4; a++) s.stair(a, 2, kz - 12, 'polished_blackstone_stairs', 'n');
  s.box(-2, 3, kz - 16, 2, 9, kz - 16, 'gilded_blackstone');
  s.box(-2, 3, kz - 15, 2, 3, kz - 15, 'polished_blackstone');
  s.box(-1, 4, kz - 16, 1, 8, kz - 16, 'crying_obsidian');
  s.set(-2, 4, kz - 15, 'soul_lantern');
  s.set(2, 4, kz - 15, 'soul_lantern');
  for (let k = 0; k < 8; k++) {
    const an = (k / 8) * 6.283 + 0.39,
      a = Math.round(Math.cos(an) * 16),
      b = kz + Math.round(Math.sin(an) * 16);
    s.box(a, 1, b, a, 23, b, 'polished_basalt');
    s.set(a, 1, b, 'chiseled_polished_blackstone');
    s.set(a, 6, b, 'shroomlight');
    s.set(a, 14, b, 'gilded_blackstone');
    s.set(a, 23, b, 'chiseled_polished_blackstone');
  }
  for (let k = 0; k < 4; k++) {
    const an = (k / 4) * 6.283;
    s.hang(Math.round(Math.cos(an) * 8), 23, kz + Math.round(Math.sin(an) * 8), 9, 'soul_lantern');
  }
  s.box(-1, 1, kz + 9, 1, 1, kz + 9, 'purple_carpet');
  // 見えない灯り
  const L = (a, y, b, l) => {
    if (s.isAir(a, y, b)) s.set(a, y, b, P('light_block_' + l));
  };
  for (let a = -10; a <= 10; a += 5) for (let b = 0; b <= 18; b += 6) L(a, 6, b, 13);
  for (const q of [-1, 1]) for (let a = 17; a <= 37; a += 5) for (const b of [4, 8, 12]) L(q * a, 6, b, 13);
  for (let a = -15; a <= 15; a += 5)
    for (let b = -15; b <= 15; b += 5)
      if (Math.hypot(a, b) < 18) {
        L(a, 7, kz + b, 13);
        L(a, top + 6, kz + b, 12);
      }
  for (let a = -25; a <= 25; a += 10) for (const b of [25, 31, 37]) L(a, 6, b, 11);
  for (let b = 44; b <= 58; b += 5) L(0, 5, b, 9);
  // ワープ台座・休息
  pedestal(s, -7, 1, 50, ['polished_blackstone', 'chiseled_polished_blackstone']);
  pedestal(s, 9, 1, 24, ['polished_blackstone', 'chiseled_polished_blackstone']);
  pedestal(s, 0, 1, kz + 12, ['polished_blackstone', 'chiseled_polished_blackstone']);
  const C = (a, y, b) => ({ x: X + a + 0.5, y: Y + y, z: Z + b + 0.5 });
  const box = (kind, x0, z0, x1, z1, h, extra) => ({
    kind,
    shape: 'box',
    x: X + (x0 + x1 + 1) / 2,
    z: Z + (z0 + z1 + 1) / 2,
    x0: X + x0,
    z0: Z + z0,
    x1: X + x1 + 1,
    z1: Z + z1 + 1,
    y0: Y,
    y1: Y + h,
    ...extra,
  });
  const cells = (x0, y0, z0, x1, y1, z1) => {
    const o = [];
    for (let a = x0; a <= x1; a++)
      for (let y = y0; y <= y1; y++) for (let b = z0; b <= z1; b++) if (s.isAir(a, y, b)) o.push([X + a, Y + y, Z + b]);
    return o;
  };
  const gate = (from, c, a, y, b, dx, dz) => ({ from, cells: c, x: X + a + 0.5, y: Y + y, z: Z + b + 0.5, dx, dz });
  MD.warps.castle = { ...C(-7, 1, 53), yaw: 180, name: '常夜の城・門前', crystal: C(-7, 1, 50) };
  MD.dungeons.castle = {
    entry: { ...C(0, 1, 56), yaw: 180 },
    exit: { ...C(0, 1, 56), yaw: 0 },
    rooms: [
      box('fight', -29, 21, 29, 41, 12, {
        spots: [
          [-12, 36],
          [12, 36],
          [-20, 28],
          [20, 28],
          [-5, 27],
          [5, 27],
          [-25, 34],
          [25, 34],
          [0, 34],
        ].map(p => C(p[0], 1, p[1])),
        rest: C(9, 1, 24),
      }),
      box('fight', -12, -2, 12, 19, 14, {
        spots: [
          [-5, 14],
          [5, 14],
          [-5, 8],
          [5, 8],
          [0, 4],
          [-10, 3],
          [10, 3],
        ].map(p => C(p[0], 1, p[1])),
      }),
      box('crystal', -38, 0, -15, 16, 10, {
        crystal: C(-27, 1, 8),
        spots: [
          [-20, 4],
          [-20, 12],
          [-33, 4],
          [-33, 12],
          [-27, 13],
        ].map(p => C(p[0], 1, p[1])),
      }),
      box('crystal', 15, 0, 38, 16, 10, {
        crystal: C(27, 1, 8),
        spots: [
          [20, 4],
          [20, 12],
          [33, 4],
          [33, 12],
          [27, 13],
        ].map(p => C(p[0], 1, p[1])),
      }),
      {
        kind: 'miniboss',
        shape: 'cyl',
        x: X + 0.5,
        z: Z + kz + 0.5,
        r: 19,
        y0: Y,
        y1: Y + 23,
        boss: C(0, 1, kz - 5),
        portal: C(0, 1, kz + 12),
        spots: [
          [-9, 0],
          [9, 0],
          [0, 7],
          [-7, 8],
          [7, 8],
        ].map(p => C(p[0], 1, kz + p[1])),
      },
      {
        kind: 'boss',
        shape: 'cyl',
        x: X + 0.5,
        z: Z + kz + 0.5,
        r: 20,
        y0: Y + top - 2,
        y1: Y + top + 40,
        boss: C(0, top + 1, kz),
        arrive: { ...C(0, top + 1, kz + 16), yaw: 180 },
        lamps: [0, 1, 2, 3].map(k =>
          C(
            Math.round(Math.cos((k / 4) * 6.283 + 0.785) * 14),
            top + 1,
            kz + Math.round(Math.sin((k / 4) * 6.283 + 0.785) * 14),
          ),
        ),
        spots: [0, 1, 2, 3, 4, 5, 6, 7].map(k =>
          C(Math.round(Math.cos((k / 8) * 6.283) * 11), top + 1, kz + Math.round(Math.sin((k / 8) * 6.283) * 11)),
        ),
      },
    ],
    gates: [
      gate(0, cells(-2, 1, 20, 2, 5, 20), 0, 1, 20, 0, -1),
      { ...gate(3, cells(-2, 1, -3, 2, 5, -3), 0, 1, -3, 0, -1), in: C(0, 1, -7) },
    ],
  };
  // 宝箱は、左右の水晶の間に1つずつ。中身はふつうの2個分
  [
    [-37, 12, -90],
    [37, 4, 90],
  ].forEach(([a, b, yaw], i) =>
    MD.chests.push({ id: 'castle_d' + i, area: 'castle', tier: 5, n: 2, ...C(a, 1, b), yaw }),
  );
  // 光の橋: 岬の石畳の端から浮島の縁まで、1マスごとに半ブロックずつ上る(steps = [z, 立つ高さ×2])。スクリプトが順に出現させる
  const z0 = CAPE.z - 8,
    S0 = 2 * (CAPE.y + 1),
    br = [];
  for (let S = S0; S <= 2 * (Y + 1); S++) br.push([z0 - (S - S0), S]);
  MD.bridge = { x: 0, w: 2, steps: br };
  return { bridge: br.length };
}

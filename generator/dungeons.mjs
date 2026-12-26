// 四つの迷宮: 森(大樹の根) / 砂漠(ピラミッド) / 雪(氷晶洞) / 火山(炉心)
import { P, AIR } from './lib/world.mjs';
import { Site, M, MIX, OPP, RIGHT, LEFT, VEC } from './kit.mjs';
import { Cave, link } from './cave.mjs';
import { hash3, rng, makeNoise, smooth, mix } from './lib/noise.mjs';
import { DUNGEON, GATES, PYRAMID, SEA, VOLCANO } from './layout.mjs';
import { bigMushroom, put } from './flora.mjs';
const leaf = n => P(n, { persistent_bit: true });
const C = p => ({ x: p[0] + 0.5, y: p[1], z: p[2] + 0.5 });
const roomOut = (q, kind, extra = {}) => ({
  kind,
  shape: 'cyl',
  x: q.x + 0.5,
  z: q.z + 0.5,
  r: q.r,
  y0: q.f,
  y1: q.f + q.h + 2,
  ...extra,
});
const plaza = (w, G, r = 8) => {
  for (let a = -r; a <= r; a++)
    for (let b = -r; b <= r; b++)
      if (Math.hypot(a, b) <= r + 0.2)
        for (let y = 1; y < 4; y++) {
          const i = w.info(G.x + a, G.y + y, G.z + b);
          if (!i.air && !i.solid) w.set(G.x + a, G.y + y, G.z + b, AIR);
        }
};
const gateOut = (g, from) => ({ from, cells: g.cells, x: g.x + 0.5, y: g.y, z: g.z + 0.5, dx: g.dx, dz: g.dz });
/** ボスの間の扉は、部屋の入口ぎわに置く(戦いのあいだ閉じるので、手前に置くと「部屋の外」扱いのくぼみが残る) */
const doorAt = (R, boss) => (p, i) => (i === boss - 1 ? p.L - R[boss].r - 2.2 : R[i].r + 1.6);
/** 迷宮の宝箱。1つの迷宮に2つまでにして、そのぶん中身を多くする(n は、ふつうの宝箱の何個分か) */
const chest = (MD, area, tier, id, n, c) =>
  MD.chests.push({ id: `${area}_${id}`, area, tier, n, x: c.x + 0.5, y: c.y, z: c.z + 0.5, yaw: c.yaw });
/** 扉の外から来た人を招き入れる位置。扉の内側で、立てて四方が空いている所 */
export function inside(w, g, y) {
  const ok = (X, Z) =>
    w.info(X, y - 1, Z).full && [0, 1, 2].every(j => !w.info(X, y + j, Z).solid && !w.info(X, y + j, Z).liquid);
  for (const q of [3.2, 3.7, 2.8, 4.2, 4.8])
    for (const s of [0, 0.8, -0.8, 1.6, -1.6]) {
      const X = Math.floor(g.x + g.dx * q - g.dz * s),
        Z = Math.floor(g.z + g.dz * q + g.dx * s);
      if (
        ok(X, Z) &&
        [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].filter(([a, b]) => ok(X + a, Z + b)).length >= 3
      )
        return { x: X + 0.5, y, z: Z + 0.5 };
    }
  throw new Error('扉の内側に立てる場所がない ' + JSON.stringify([g.x, y, g.z]));
}
/** 灯の台座(中間地点・ワープ用の足場) */
export function pedestal(s, x, y, z, mats = ['polished_deepslate', 'chiseled_deepslate', 'polished_deepslate_stairs']) {
  s.set(x, y - 1, z, mats[1]);
  for (const [a, b, d] of [
    [1, 0, 'w'],
    [-1, 0, 'e'],
    [0, 1, 'n'],
    [0, -1, 's'],
  ])
    s.set(x + a, y - 1, z + b, mats[0]);
}

/** 休む部屋の常設の出口。中心から少し離れた、平らで空いていて、扉や仕掛けから最も遠い所に作る。入口側の扉が閉じていても必ず外へ出られるようにするためのもの */
function leaveAt(w, MD, id, mats) {
  const D = MD.dungeons[id],
    i = D.rooms.findIndex(q => q.kind === 'rest'),
    R = D.rooms[i],
    y = Math.round(R.rest.y),
    cx = Math.floor(R.rest.x),
    cz = Math.floor(R.rest.z),
    s = new Site(w, 0, 0, 0);
  let best = null;
  const avoid = [
    ...D.gates.filter(g => g.from === i || g.from === i - 1),
    ...(R.portal ? [R.portal] : []),
    ...MD.chests.filter(c => c.id.startsWith(id + '_d') && Math.abs(c.y - y) < 4),
  ];
  for (let a = -8; a <= 8; a++)
    for (let b = -8; b <= 8; b++) {
      const d = Math.hypot(a, b),
        X = cx + a,
        Z = cz + b;
      if (d < 4.4 || d > 7.6) continue;
      let ok = true;
      for (let u = -1; u <= 1 && ok; u++)
        for (let v = -1; v <= 1 && ok; v++) {
          const g = w.info(X + u, y - 1, Z + v);
          if (!g.full || /magma/.test(g.name)) ok = false;
          for (let k = 0; k <= 3 && ok; k++) {
            const c = w.info(X + u, y + k, Z + v);
            if ((c.solid && !/snow_layer/.test(c.name)) || c.liquid || /fire/.test(c.name)) ok = false;
          }
        }
      if (!ok) continue;
      const far = Math.min(9, ...avoid.map(p => Math.hypot(p.x - X - 0.5, p.z - Z - 0.5))) - Math.abs(d - 5.5) * 0.2;
      if (!best || far > best.far) best = { far, X, Z };
    }
  if (!best || best.far < 3.4) throw new Error('出口を置ける場所がない ' + id);
  const { X, Z } = best;
  for (let u = -1; u <= 1; u++)
    for (let v = -1; v <= 1; v++)
      for (let k = 0; k <= 3; k++) if (!w.isAir(X + u, y + k, Z + v)) w.set(X + u, y + k, Z + v, AIR);
  pedestal(s, X, y, Z, mats);
  R.leave = { x: X + 0.5, y, z: Z + 0.5 };
}

// ------------------------------------------------------------------ 森
export function buildForest(w, T, MD) {
  const R = DUNGEON.forest,
    G = GATES.forest,
    r = rng(6161),
    n = makeNoise(6162),
    g = new Site(w, 0, 0, 0);
  const tx = R[0].x,
    tz = R[0].z,
    ty = T.hi(tx, tz);
  // 大樹の外形
  const bark = [
      ['dark_oak_wood', 6],
      ['spruce_wood', 2],
      ['mangrove_roots', 0.6],
    ],
    roots = [
      ['dark_oak_wood', 5],
      ['moss_block', 2],
      ['spruce_wood', 2],
    ];
  for (let a = -20; a <= 20; a++)
    for (let b = -20; b <= 20; b++) {
      const d = Math.hypot(a, b),
        an = Math.atan2(b, a);
      for (let k = -8; k <= 50; k++) {
        const ridge = 1 + 0.13 * Math.sin(an * 6 + k * 0.045) + 0.05 * Math.sin(an * 13 - k * 0.1);
        const rr =
          (7.1 - k * 0.052 + 8.5 * Math.exp(-Math.max(0, k + 2) / 4.2) * (0.55 + 0.45 * Math.sin(an * 6 + 1.2))) *
          ridge;
        if (d < rr) w.set(tx + a, ty + k, tz + b, M(k < 5 && d > rr - 1.6 ? roots : bark, tx + a, ty + k, tz + b));
      }
    }
  const blobs = [[0, 54, 0, 13]];
  for (let k = 0; k < 9; k++) {
    const an = (k / 9) * 6.283 + 0.3,
      d = 13 + (k % 3) * 3.4;
    blobs.push([Math.cos(an) * d, 41 + ((k * 5) % 11), Math.sin(an) * d, 8 + ((k * 7) % 4)]);
  }
  for (const [bx, by, bz, br] of blobs.slice(1)) {
    for (let t = 0; t <= 1; t += 0.02) {
      const X = mix(0, bx, t),
        Y = mix(30 + (by - 41) * 0.4, by, Math.pow(t, 0.8)),
        Z = mix(0, bz, t),
        q = 2.4 - t * 1.5;
      for (let a = -2; a <= 2; a++)
        for (let b = -2; b <= 2; b++)
          for (let c = -2; c <= 2; c++)
            if (Math.hypot(a, b, c) < q)
              w.set(tx + Math.round(X) + a, ty + Math.round(Y) + b, tz + Math.round(Z) + c, P('dark_oak_wood'));
    }
  }
  const L1 = leaf('dark_oak_leaves'),
    L2 = leaf('azalea_leaves_flowered'),
    L3 = leaf('oak_leaves');
  for (const [bx, by, bz, br] of blobs)
    for (let a = -br - 1; a <= br + 1; a++)
      for (let b = -br; b <= br; b++)
        for (let c = -br - 1; c <= br + 1; c++) {
          const X = Math.round(tx + bx + a),
            Y = Math.round(ty + by + b),
            Z = Math.round(tz + bz + c);
          const d = Math.hypot(a, b * (b < 0 ? 1.9 : 1.35), c) + n.n3(X / 4, Y / 4, Z / 4) * 3;
          if (d < br && d > br - 3.4)
            put(w, X, Y, Z, hash3(X, Y, Z) < 0.05 ? L2 : hash3(X >> 2, Y >> 2, Z >> 2) < 0.25 ? L3 : L1);
        }
  for (let k = 0; k < 150; k++) {
    const an = r() * 6.283,
      d = 4 + r() * 21,
      X = Math.round(tx + Math.cos(an) * d),
      Z = Math.round(tz + Math.sin(an) * d);
    let Y = ty + 60;
    while (Y > ty + 12 && !w.info(X, Y, Z).leaves) Y--;
    while (Y > ty + 12 && w.info(X, Y - 1, Z).leaves) Y--;
    if (!w.isAir(X, Y - 1, Z)) continue;
    if (!w.info(X, Y, Z).leaves) {
      if (k % 5) r.int(2, 7);
      continue;
    }
    if (k % 5 === 0) {
      w.set(X, Y, Z, P('shroomlight'));
      continue;
    }
    const len = r.int(2, 7);
    for (let j = 1; j <= len; j++) {
      if (!w.isAir(X, Y - j, Z)) break;
      w.set(
        X,
        Y - j,
        Z,
        P(j === len ? 'cave_vines_head_with_berries' : j % 2 ? 'cave_vines' : 'cave_vines_body_with_berries'),
      );
    }
  }
  // 前庭
  plaza(w, G);
  for (let a = -9; a <= 9; a++)
    for (let b = -9; b <= 9; b++) {
      const d = Math.hypot(a, b);
      if (d < 7.6 && hash3(a, 3, b) > d / 14)
        g.set(G.x + a, G.y, G.z + b, [
          ['mossy_stone_bricks', 4],
          ['mossy_cobblestone', 3],
          ['moss_block', 2],
          ['stone_bricks', 1],
        ]);
    }
  for (let k = 0; k < 7; k++) {
    const an = (k / 7) * 6.283 + 0.6;
    if (Math.abs(an - 3.93) < 0.5 || Math.abs(an - 0.78) < 0.5) continue;
    const X = Math.round(G.x + Math.cos(an) * 8),
      Z = Math.round(G.z + Math.sin(an) * 8),
      h = [5, 3, 6, 4, 2, 5, 3][k],
      y = T.hi(X, Z);
    for (let j = 0; j <= h; j++) w.set(X, y + j, Z, M(MIX.oldBrick, X, y + j, Z));
    if (h > 3) w.set(X, y + h + 1, Z, P('lantern'));
  }
  // 地下
  const cave = new Cave(
    w,
    {
      floor: [
        ['moss_block', 5],
        ['podzol', 3],
        ['dirt_with_roots', 2],
        ['coarse_dirt', 1],
      ],
      wall: [
        ['mossy_cobblestone', 3],
        ['stone', 3],
        ['dirt_with_roots', 3],
        ['moss_block', 1],
      ],
      wall2: [
        ['dark_oak_wood', 4],
        ['spruce_wood', 1],
      ],
      ceil: [
        ['dirt_with_roots', 5],
        ['moss_block', 3],
        ['dark_oak_wood', 2],
      ],
      frame: [
        ['mossy_stone_bricks', 3],
        ['stone_bricks', 2],
        ['cracked_stone_bricks', 1],
      ],
      slab: 'mossy_stone_brick_slab',
    },
    6163,
  );
  R.forEach(q => cave.room(q));
  const links = [0, 1, 2, 3].map(i => link(cave, i, i + 1, 'f' + i, i === 0 ? 0.12 : 0));
  // 縦穴とらせん路
  for (let a = -6; a <= 6; a++)
    for (let b = -6; b <= 6; b++)
      if (Math.hypot(a, b) <= 5.7) for (let y = 45; y <= ty + 9; y++) cave.dig(tx + a, y, tz + b, 44);
  const e = cave.tunnel(
    [
      [G.x - 3, G.z - 3],
      [tx + 3, tz + 3],
    ],
    G.y,
    ty,
    { r: 1.9, h: 4 },
  );
  const entry = { x: G.x + 0.5, y: G.y + 1, z: G.z + 0.5, yaw: 135 };
  const nk = [cave.nook(1, -1.9, 6), cave.nook(3, 0.5, 7)];
  cave.paint(e);
  // 幹のうすい所では、縦穴の壁の石と土が、外から見える。樹皮で包みなおす
  for (let a = -9; a <= 9; a++)
    for (let b = -9; b <= 9; b++) {
      const d = Math.hypot(a, b);
      if (d <= 5.7 || d > 9) continue;
      for (let y = SEA + 1; y <= ty + 16; y++) {
        const [X, Z] = [tx + a, tz + b];
        if (!/^(stone|mossy_cobblestone|dirt_with_roots)$/.test(w.name(X, y, Z))) continue;
        const bare = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([p, q]) => Math.hypot(a + p, b + q) > d && !w.info(X + p, y, Z + q).solid);
        if (bare) w.set(X, y, Z, M(bark, X, y, Z));
      }
    }
  const H0 = ty + 1,
    top = 45;
  for (let a = -6; a <= 6; a++)
    for (let b = -6; b <= 6; b++) {
      const d = Math.hypot(a, b);
      if (d > 5.7) continue;
      if (d < 1.6) {
        for (let y = 45; y <= ty + 9; y++)
          w.set(tx + a, y, tz + b, P(y % 6 === 0 ? 'shroomlight' : 'stripped_dark_oak_wood'));
        continue;
      }
      let t = (Math.atan2(b, a) - 0.55) / 6.283;
      t -= Math.floor(t);
      const turns = 3;
      for (let k = 0; k < turns; k++) {
        const S = Math.round(2 * (H0 - Math.max(0, (k + t) / turns) * (H0 - top)));
        const y = S / 2;
        if (y <= 45) continue;
        if (S & 1) {
          w.set(tx + a, (S - 3) / 2, tz + b, P('dark_oak_planks'));
          w.set(tx + a, (S - 1) / 2, tz + b, P('dark_oak_slab'));
        } else w.set(tx + a, S / 2 - 1, tz + b, P('dark_oak_planks'));
      }
      if (t > 0.985 || t < 0.1) {
        w.set(tx + a, ty, tz + b, P('dark_oak_planks'));
        for (let y = ty + 1; y < ty + 5; y++) w.set(tx + a, y, tz + b, AIR);
      }
    }
  const at = doorAt(R, 4),
    gates = links.map((p, i) => cave.gate(p, at(p, i), i));
  // 大樹の入口: 根のアーチ
  {
    const c = e.c,
      k = c.findIndex(([x, z]) => Math.hypot(x - tx, z - tz) < 11.6),
      [ax, az] = c[k],
      q = Math.SQRT1_2,
      fl = Math.round(e.S[k] / 2);
    /* その場所の床の高さ */ for (let u = -4; u <= 4; u++)
      for (let v = 0; v <= 7; v++) {
        const d = Math.hypot(u / 3.4, (v - 0.5) / 5.6);
        if (d < 0.78 || d > 1.22) continue;
        for (const t of [0, 1]) {
          const X = Math.round(ax - q * u + q * t),
            Z = Math.round(az + q * u + q * t),
            Y = fl + v;
          w.set(X, Y, Z, P(v === 5 && u === 0 ? 'shroomlight' : 'dark_oak_wood'));
          if (v === 0)
            for (let j = 1; j < 4; j++) if (!w.info(X, Y - j, Z).full) w.set(X, Y - j, Z, P('dark_oak_wood'));
        }
      }
    for (const sd of [-5, 5]) {
      const X = Math.round(ax - q * sd + 2 * q),
        Z = Math.round(az + q * sd + 2 * q),
        y = w.top(X, Z, ty + 5);
      w.set(X, y + 1, Z, P('mossy_cobblestone_wall'));
      w.set(X, y + 2, Z, P('lantern'));
    }
  }
  // 装飾
  cave.each('ceil', (x, y, z, h) => {
    if (h < 0.1) {
      const len = 1 + Math.floor(h * 40);
      for (let j = 0; j < len; j++)
        put(w, x, y - j, z, P(j === len - 1 ? 'cave_vines_head_with_berries' : 'cave_vines_body_with_berries'));
    } else if (h < 0.22) put(w, x, y, z, P('hanging_roots'));
    else if (h > 0.992) put(w, x, y, z, P('spore_blossom'));
  });
  cave.each('wall', (x, y, z, h, d) => {
    if (h < 0.1) g.lichen(x, y, z, d);
    else if (h > 0.95) g.vine(x, y, z, d);
  });
  cave.each('floor', (x, y, z, h) => {
    const s = w.name(x, y - 1, z);
    if (!/moss|podzol|dirt/.test(s)) return;
    if (h < 0.05) put(w, x, y, z, P('brown_mushroom'));
    else if (h < 0.08) put(w, x, y, z, P('red_mushroom'));
    else if (h < 0.16) put(w, x, y, z, P('moss_carpet'));
    else if (h < 0.23) put(w, x, y, z, P('fern'));
  });
  for (const [i, k] of [
    [0, 1],
    [1, 3],
    [3, 3],
    [4, 0],
  ])
    for (const p of cave.spots(i, k, { inner: R[i].r - 5, outer: 2.6 })) {
      bigMushroom(w, p[0], p[1], p[2], r, r.chance(0.5));
    }
  for (let k = 0; k < 12; k++) {
    const an = (k / 12) * 6.283 + 0.2,
      q = R[4];
    const X = Math.round(q.x + Math.cos(an) * (q.r - 0.6)),
      Z = Math.round(q.z + Math.sin(an) * (q.r - 0.6));
    if (Math.hypot(X - gates[3].x, Z - gates[3].z) < 4.6) continue;
    for (let j = 0; j < 9 + ((k * 5) % 6); j++) {
      const o = Math.round((j * j) / 28);
      w.set(
        X - Math.round(Math.cos(an) * o * 0.7),
        q.f + 1 + j,
        Z - Math.round(Math.sin(an) * o * 0.7),
        P('dark_oak_wood'),
      );
    }
    if (k % 3 === 0)
      w.set(
        Math.round(q.x + Math.cos(an) * (q.r - 2)),
        q.f,
        Math.round(q.z + Math.sin(an) * (q.r - 2)),
        P('shroomlight'),
      );
  }
  cave.ambient(8, 6);
  const dev = [];
  for (let k = 0; k < 4; k++) {
    const an = -Math.PI / 2 + (k * Math.PI) / 2 + 0.4;
    dev.push([Math.round(R[2].x + Math.cos(an) * 6), R[2].f + 1, Math.round(R[2].z + Math.sin(an) * 6)]);
  }
  for (const p of [...dev, [R[2].x, R[2].f + 1, R[2].z], [R[3].x, R[3].f + 1, R[3].z]]) {
    for (let y = 0; y < 5; y++)
      for (const [a, b] of [
        [0, 0],
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        if (y || w.info(p[0] + a, p[1], p[2] + b).solid || !w.isAir(p[0] + a, p[1], p[2] + b))
          w.set(p[0] + a, p[1] + y, p[2] + b, AIR);
    pedestal(g, p[0], p[1], p[2], ['mossy_stone_bricks', 'chiseled_stone_bricks']);
  }
  MD.dungeons.forest = {
    entry,
    exit: { ...entry, yaw: -45 },
    rooms: [
      roomOut(R[0], 'fight', { spots: cave.spots(0, 6, { inner: 6.6, outer: 1.8 }).map(C) }),
      roomOut(R[1], 'fight', { spots: cave.spots(1, 9).map(C) }),
      roomOut(R[2], 'puzzle', {
        puzzle: 'simon',
        devices: dev.map(C),
        hint: C([R[2].x, R[2].f + 1, R[2].z]),
        spots: cave.spots(2, 5).map(C),
      }),
      roomOut(R[3], 'rest', { rest: C([R[3].x, R[3].f + 1, R[3].z]), spots: cave.spots(3, 6, { inner: 5 }).map(C) }),
      roomOut(R[4], 'boss', { boss: C([R[4].x, R[4].f + 1, R[4].z]), spots: cave.spots(4, 8, { inner: 6 }).map(C) }),
    ],
    gates: gates.map((q, i) => {
      const o = gateOut(q, i);
      if (i === 3) o.in = inside(w, o, R[4].f + 1);
      return o;
    }),
  };
  chest(MD, 'forest', 1, 'd0', 2, nk[0]);
  chest(MD, 'forest', 1, 'd2', 2, nk[1]);
  leaveAt(w, MD, 'forest', ['mossy_stone_bricks', 'chiseled_stone_bricks']);
}

// ------------------------------------------------------------------ 雪
export function buildSnow(w, T, MD) {
  const R = DUNGEON.snow,
    G = GATES.snow,
    r = rng(7171),
    g = new Site(w, 0, 0, 0);
  const cave = new Cave(
    w,
    {
      floor: [
        ['snow', 5],
        ['packed_ice', 3],
        ['gravel', 1],
      ],
      wall: [
        ['packed_ice', 5],
        ['snow', 2],
        ['calcite', 1],
      ],
      wall2: [
        ['blue_ice', 3],
        ['packed_ice', 1],
      ],
      ceil: [
        ['packed_ice', 4],
        ['blue_ice', 1],
        ['stone', 1],
      ],
      frame: [
        ['polished_diorite', 2],
        ['calcite', 2],
        ['packed_ice', 1],
      ],
      slab: 'polished_diorite_slab',
    },
    7173,
  );
  R.forEach(q => cave.room(q));
  const e = cave.tunnel(
    [
      [G.x, G.z - 3],
      [R[0].x, R[0].z],
    ],
    G.y,
    R[0].f,
    { r: 2, h: 5, inset1: R[0].r },
  );
  const links = [0, 1, 2, 3].map(i => link(cave, i, i + 1, 's' + i, 0));
  const nk = [cave.nook(1, 0.2, 6), cave.nook(3, 1.2, 6)],
    // 氷晶を立てない所。小部屋をやめた2か所も残す(氷晶が増えると乱数の順がずれ、あとに作る飾りが全部変わる)
    bare = [...nk, cave.nookAt(2, 0.4, 5), cave.nookAt(4, 2.6, 6)];
  cave.paint(e);
  const at = doorAt(R, 4),
    gates = links.map((p, i) => cave.gate(p, at(p, i), i));
  cave.each('ceil', (x, y, z, h) => {
    if (h < 0.16) {
      const len = 1 + Math.floor(h * 22);
      for (let j = 0; j < len; j++)
        if (w.isAir(x, y - j, z) && w.isAir(x, y - j - 3, z))
          w.set(x, y - j, z, P(j < len - 1 || h < 0.05 ? 'packed_ice' : 'blue_ice'));
    }
  });
  cave.each('floor', (x, y, z, h) => {
    if (h < 0.18) put(w, x, y, z, P('snow_layer', { height: Math.floor(h * 16) }));
  });
  // 光る氷晶
  const crystal = (x, y, z, h, tilt) => {
    for (let j = -1; j < h; j++) {
      const X = Math.round(x + tilt[0] * j * 0.35),
        Z = Math.round(z + tilt[1] * j * 0.35);
      w.set(X, y + j, Z, P(j % 4 === 1 ? 'sea_lantern' : 'blue_ice'));
      if (j < h * 0.55)
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ])
          if (hash3(X + a, y + j, Z + b) < 0.62)
            w.set(X + a, y + j, Z + b, P(hash3(X + a, j, Z + b, 2) < 0.35 ? 'light_blue_stained_glass' : 'packed_ice'));
    }
  };
  R.forEach((q, i) => {
    const m = [3, 6, 4, 5, 10][i];
    for (let k = 0; k < m; k++) {
      const an = (k / m) * 6.283 + i + 0.5,
        d = q.r - 1.1;
      const X = q.x + Math.cos(an) * d,
        Z = q.z + Math.sin(an) * d;
      if (
        gates.some(u => Math.hypot(u.x - X, u.z - Z) < 5) ||
        bare.some(u => Math.hypot(u.x - X, u.z - Z) < 7) ||
        (i === 0 && Z > q.z + 4)
      )
        continue;
      crystal(X, q.f + 1, Z, r.int(4, Math.min(9, q.h - 4)), [-Math.cos(an), -Math.sin(an)]);
    }
  });
  for (let a = -14; a <= 14; a++)
    for (let b = -14; b <= 14; b++) {
      const d = Math.hypot(a, b),
        an = Math.atan2(b, a);
      if (d < 13.4)
        w.set(
          R[4].x + a,
          R[4].f,
          R[4].z + b,
          P(
            d > 12 || Math.abs(Math.sin(an * 3)) < 1.1 / Math.max(1, d)
              ? 'blue_ice'
              : d < 3
                ? 'polished_diorite'
                : hash3(a, 1, b) < 0.4
                  ? 'snow'
                  : 'packed_ice',
          ),
        );
    }
  // 入口の氷門
  plaza(w, G);
  const X = G.x,
    Z = G.z - 7,
    y = G.y;
  for (let a = -7; a <= 7; a++)
    for (let b = -1; b <= 1; b++)
      for (let k = 0; k <= 11 - Math.floor(Math.abs(a) * 0.5); k++) {
        const open = Math.abs(a) <= 2 && k >= 1 && k <= (Math.abs(a) === 2 ? 4 : 5);
        if (open) {
          w.set(X + a, y + k, Z + b, AIR);
          continue;
        }
        w.set(
          X + a,
          y + k,
          Z + b,
          M(
            Math.abs(a) === 3 || k > 9
              ? 'blue_ice'
              : [
                  ['packed_ice', 4],
                  ['calcite', 2],
                  ['snow', 1],
                ],
            X + a,
            y + k,
            Z + b,
          ),
        );
      }
  for (const a of [-5, 5]) {
    w.set(X + a, y + 4, Z + 1, P('sea_lantern'));
    w.set(X + a, y + 7, Z + 1, P('sea_lantern'));
  }
  w.set(X, y + 8, Z + 1, P('sea_lantern'));
  for (let a = -9; a <= 9; a++)
    for (let b = -9; b <= 9; b++) {
      const d = Math.hypot(a, b);
      if (d < 7.4 && b > -7 && hash3(a, 5, b) > d / 15)
        g.set(X + a, y, G.z + b, [
          ['polished_diorite', 3],
          ['calcite', 2],
          ['packed_ice', 2],
          ['snow', 2],
        ]);
    }
  for (const [a, b] of [
    [-6, 3],
    [6, 3],
    [-7, -2],
    [7, -2],
  ]) {
    for (let j = 1; j <= 4; j++) w.set(X + a, y + j, G.z + b, P(j === 4 ? 'sea_lantern' : 'packed_ice'));
    w.set(X + a, y + 5, G.z + b, P('blue_ice'));
  }
  // 雪は、明かりが弱いと茶色く見える。床の近くは、どこも白く見える強さにし、天井へ向かって少し暗くする。氷門が光源を消すので、そのあとに置く
  cave.ambient(14, 4, [15, 3]);
  w.bright.push(...cave.ground());
  const dev = [];
  for (let k = 0; k < 5; k++) {
    const an = (k / 5) * 6.283 - 1.2;
    dev.push([Math.round(R[2].x + Math.cos(an) * 5.4), R[2].f + 1, Math.round(R[2].z + Math.sin(an) * 5.4)]);
  }
  for (const p of [...dev, [R[2].x, R[2].f + 1, R[2].z], [R[3].x, R[3].f + 1, R[3].z]]) {
    for (let j = 0; j < 5; j++)
      for (const [a, b] of [
        [0, 0],
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        w.set(p[0] + a, p[1] + j, p[2] + b, AIR);
    pedestal(g, p[0], p[1], p[2], ['polished_diorite', 'chiseled_quartz_block']);
  }
  for (const q of [R[3], R[4]])
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 3; b++)
        if (w.name(q.x + a, q.f + 1, q.z + b) === 'snow_layer') w.set(q.x + a, q.f + 1, q.z + b, AIR); // 復帰する所・ボスの立つ所の雪はどけておく
  const entry = { x: G.x + 0.5, y: G.y + 1, z: G.z + 2.5, yaw: 180 };
  MD.dungeons.snow = {
    entry,
    exit: { ...entry, yaw: 0 },
    rooms: [
      roomOut(R[0], 'fight', { spots: cave.spots(0, 5, { outer: 2.4 }).map(C) }),
      roomOut(R[1], 'fight', { spots: cave.spots(1, 9).map(C) }),
      roomOut(R[2], 'puzzle', {
        puzzle: 'lights',
        devices: dev.map(C),
        hint: C([R[2].x, R[2].f + 1, R[2].z]),
        spots: cave.spots(2, 5).map(C),
      }),
      roomOut(R[3], 'rest', { rest: C([R[3].x, R[3].f + 1, R[3].z]), spots: cave.spots(3, 6, { inner: 5 }).map(C) }),
      roomOut(R[4], 'boss', { boss: C([R[4].x, R[4].f + 1, R[4].z]), spots: cave.spots(4, 8, { inner: 6 }).map(C) }),
    ],
    gates: gates.map((q, i) => {
      const o = gateOut(q, i);
      if (i === 3) o.in = inside(w, o, R[4].f + 1);
      return o;
    }),
  };
  chest(MD, 'snow', 3, 'd0', 2, nk[0]);
  chest(MD, 'snow', 3, 'd2', 2, nk[1]);
  leaveAt(w, MD, 'snow', ['polished_diorite', 'chiseled_quartz_block']);
}

// ------------------------------------------------------------------ 火山
export function buildVolcano(w, T, MD) {
  const R = DUNGEON.volcano,
    G = GATES.volcano,
    r = rng(8181),
    g = new Site(w, 0, 0, 0);
  const cave = new Cave(
    w,
    {
      floor: [
        ['blackstone', 5],
        ['basalt', 2],
        ['smooth_basalt', 2],
        ['gravel', 1],
      ],
      wall: [
        ['blackstone', 5],
        ['basalt', 3],
        ['netherrack', 1],
      ],
      wall2: [
        ['netherrack', 3],
        ['magma', 2],
        ['blackstone', 1],
      ],
      ceil: [
        ['blackstone', 5],
        ['smooth_basalt', 2],
        ['magma', 0.5],
      ],
      frame: [
        ['polished_blackstone_bricks', 4],
        ['cracked_polished_blackstone_bricks', 2],
        ['chiseled_polished_blackstone', 0.5],
      ],
      slab: 'polished_blackstone_brick_slab',
    },
    8183,
  );
  const under = R.slice(0, 4);
  under.forEach(q => cave.room(q));
  const e = cave.tunnel(
    [
      [G.x + 1, G.z + 3],
      [R[0].x, R[0].z],
    ],
    G.y,
    R[0].f,
    { r: 2, h: 5, inset1: R[0].r },
  );
  const links = [0, 1, 2].map(i => link(cave, i, i + 1, 'v' + i, 0));
  const nk = [cave.nook(1, -1.2, 6), cave.nook(3, 2.5, 6)],
    bare = [...nk, cave.nookAt(2, 0.1, 5)]; // 柱を立てない所(雪の洞と同じ)
  // 溶岩だまり(中央を避けた外周側に配置し、必ず歩ける幅を残す)
  const pools = [
    [1, 5, 5, 3.6],
    [1, -6, 5, 3.2],
    [1, 2, -7, 3],
    [2, 4, -4, 2.8],
    [2, -4, 5, 2.8],
    [3, -6, -4, 2.8],
    [3, 6, 4, 2.6],
  ];
  for (const [i, a0, b0, q] of pools)
    for (let a = -5; a <= 5; a++)
      for (let b = -5; b <= 5; b++) {
        const X = R[i].x + a0 + a,
          Z = R[i].z + b0 + b,
          d = Math.hypot(a, b) + hash3(X, 3, Z) * 0.9;
        if (d < q && cave.has(X, R[i].f + 1, Z)) {
          w.set(X, R[i].f, Z, P('lava'));
          w.set(X, R[i].f - 1, Z, P('blackstone'));
        }
      }
  cave.paint(e);
  const gates = links.map((p, i) => cave.gate(p, R[i].r + 1.6, i));
  cave.each('ceil', (x, y, z, h) => {
    const down = (len, m) => {
      let j = 0;
      while (j < len && w.isAir(x, y - j, z) && w.isAir(x, y - j - 3, z)) w.set(x, y - j++, z, P(m));
      return j;
    };
    if (h < 0.07) down(1 + Math.floor(h * 60), 'basalt');
    else if (h > 0.985) {
      const n = down(2 + Math.floor((h - 0.985) * 200), 'iron_chain');
      if (n) w.set(x, y - n, z, P('lantern', { hanging: true }));
    }
  });
  cave.each('floor', (x, y, z, h) => {
    if (h > 0.992 && w.name(x, y - 1, z) === 'blackstone') w.set(x, y - 1, z, P('shroomlight'));
  });
  R.slice(0, 4).forEach((q, i) => {
    for (let k = 0; k < 5; k++) {
      const an = (k / 5) * 6.283 + i * 1.3;
      const X = Math.round(q.x + Math.cos(an) * (q.r - 0.8)),
        Z = Math.round(q.z + Math.sin(an) * (q.r - 0.8));
      if (
        gates.some(u => Math.hypot(u.x - X, u.z - Z) < 5) ||
        bare.some(u => Math.hypot(u.x - X, u.z - Z) < 7) ||
        (i === 0 && Z < q.z)
      )
        continue;
      const h = r.int(3, 7);
      for (let j = 0; j < h; j++) w.set(X, q.f + 1 + j, Z, P('polished_basalt'));
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        for (let j = 0; j < h - 2; j++)
          if (hash3(X + a, j, Z + b) < 0.6) put(w, X + a, q.f + 1 + j, Z + b, P('polished_basalt'));
    }
  });
  cave.ambient(8, 6);
  // 入口
  plaza(w, G);
  {
    const X = G.x + 1,
      Z = G.z + 7,
      y = G.y;
    for (let a = -7; a <= 7; a++)
      for (let b = -1; b <= 1; b++)
        for (let k = 0; k <= 12 - Math.floor(Math.abs(a) * 0.6); k++) {
          const open = Math.abs(a) <= 2 && k >= 1 && k <= (Math.abs(a) === 2 ? 4 : 5);
          if (open) {
            w.set(X + a, y + k, Z + b, AIR);
            continue;
          }
          w.set(
            X + a,
            y + k,
            Z + b,
            M(Math.abs(a) === 3 ? 'polished_basalt' : k > 10 ? 'gilded_blackstone' : MIX.dark, X + a, y + k, Z + b),
          );
        }
    for (const a of [-5, 5]) {
      w.set(X + a, y + 5, Z - 1, P('shroomlight'));
    }
    w.set(X, y + 8, Z - 1, P('shroomlight'));
    for (let a = -9; a <= 9; a++)
      for (let b = -9; b <= 9; b++) {
        const d = Math.hypot(a, b);
        if (d < 7.4 && b < 7 && hash3(a, 5, b) > d / 15)
          g.set(G.x + a, y, G.z + b, [
            ['polished_blackstone_bricks', 4],
            ['cracked_polished_blackstone_bricks', 3],
            ['blackstone', 2],
          ]);
      }
    for (const [a, b] of [
      [-6, -3],
      [6, -3],
      [-7, 2],
      [7, 2],
    ]) {
      for (let j = 1; j <= 3; j++) w.set(G.x + a, y + j, G.z + b, P('polished_basalt'));
      w.set(G.x + a, y + 4, G.z + b, P('magma'));
      w.set(G.x + a, y + 5, G.z + b, P('fire'));
    }
  }
  // 火口の円形舞台
  const V = R[4];
  for (let a = -21; a <= 21; a++)
    for (let b = -21; b <= 21; b++) {
      const d = Math.hypot(a, b),
        an = Math.atan2(b, a),
        X = V.x + a,
        Z = V.z + b;
      if (d > 17.4) continue;
      for (let y = V.f; y > V.f - (d > 15.5 ? 6 : 4 + Math.round((17 - d) * 0.5)); y--)
        if (y > 101)
          w.set(
            X,
            y,
            Z,
            M(
              d > 15.5
                ? MIX.dark
                : [
                    ['blackstone', 3],
                    ['basalt', 1],
                  ],
              X,
              y,
              Z,
            ),
          );
      w.set(
        X,
        V.f,
        Z,
        M(
          Math.abs(d - 11) < 0.7 || Math.abs(d - 4.5) < 0.6
            ? 'gilded_blackstone'
            : d > 15.6
              ? 'polished_blackstone'
              : Math.abs(Math.sin(an * 4)) < 1.2 / Math.max(1.5, d) && d > 5
                ? 'chiseled_polished_blackstone'
                : MIX.dark,
          X,
          V.f,
          Z,
        ),
      );
      for (let y = V.f + 1; y < V.f + 30; y++) if (!w.isAir(X, y, Z)) w.set(X, y, Z, AIR);
    }
  for (let a = -18; a <= 18; a++)
    for (let b = -18; b <= 18; b++) {
      const d = Math.hypot(a, b);
      if (d > 16.35 && d <= 17.4) w.set(V.x + a, V.f + 1, V.z + b, P('polished_blackstone_brick_wall'));
    } // 溶岩に落ちないための低い壁
  for (let k = 0; k < 8; k++) {
    const an = (k / 8) * 6.283 + 0.39,
      X = Math.round(V.x + Math.cos(an) * 16),
      Z = Math.round(V.z + Math.sin(an) * 16);
    for (let j = 1; j <= 5; j++) w.set(X, V.f + j, Z, P(j === 5 ? 'shroomlight' : 'polished_basalt'));
    w.set(X, V.f + 6, Z, P('polished_blackstone_brick_slab'));
  }
  const dev = [];
  for (let k = 0; k < 4; k++) {
    const an = (k / 4) * 6.283 + 0.78;
    dev.push([Math.round(R[2].x + Math.cos(an) * 8.4), R[2].f + 1, Math.round(R[2].z + Math.sin(an) * 8.4)]);
  }
  const clearP = [
    ...dev,
    [R[2].x, R[2].f + 1, R[2].z],
    [R[3].x, R[3].f + 1, R[3].z],
    [R[3].x - 1, R[3].f + 1, R[3].z + 7],
  ];
  for (const p of clearP) {
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        if (w.info(p[0] + a, p[1] - 1, p[2] + b).liquid)
          w.set(p[0] + a, p[1] - 1, p[2] + b, P('polished_blackstone_bricks'));
        for (let j = 0; j < 5; j++) if (Math.abs(a) + Math.abs(b) < 2) w.set(p[0] + a, p[1] + j, p[2] + b, AIR);
      }
    pedestal(g, p[0], p[1], p[2], ['polished_blackstone_bricks', 'chiseled_polished_blackstone']);
  }
  const entry = { x: G.x + 0.5, y: G.y + 1, z: G.z - 1.5, yaw: 0 };
  const bs = [];
  for (let k = 0; k < 8; k++)
    bs.push({
      x: V.x + 0.5 + Math.cos((k / 8) * 6.283) * 11,
      y: V.f + 1,
      z: V.z + 0.5 + Math.sin((k / 8) * 6.283) * 11,
    });
  MD.dungeons.volcano = {
    entry,
    exit: { ...entry, yaw: 180 },
    rooms: [
      roomOut(R[0], 'fight', { spots: cave.spots(0, 5, { outer: 2.4 }).map(C) }),
      roomOut(R[1], 'fight', { spots: cave.spots(1, 9).map(C) }),
      roomOut(R[2], 'puzzle', {
        puzzle: 'rush',
        devices: dev.map(C),
        hint: C([R[2].x, R[2].f + 1, R[2].z]),
        spots: cave.spots(2, 6).map(C),
      }),
      roomOut(R[3], 'rest', {
        rest: C([R[3].x, R[3].f + 1, R[3].z]),
        portal: C([R[3].x - 1, R[3].f + 1, R[3].z + 7]),
        spots: cave.spots(3, 5, { inner: 5 }).map(C),
      }),
      {
        kind: 'boss',
        shape: 'cyl',
        x: V.x + 0.5,
        z: V.z + 0.5,
        r: 17,
        y0: V.f - 2,
        y1: V.f + 26,
        boss: { x: V.x + 0.5, y: V.f + 1, z: V.z + 0.5 },
        arrive: { x: V.x + 0.5, y: V.f + 1, z: V.z - 13.5, yaw: 0 },
        spots: bs,
      },
    ],
    gates: gates.map((q, i) => gateOut(q, i)),
  };
  chest(MD, 'volcano', 4, 'd0', 2, nk[0]);
  chest(MD, 'volcano', 4, 'd2', 1, nk[1]);
  leaveAt(w, MD, 'volcano', ['polished_blackstone_bricks', 'chiseled_polished_blackstone']);
}

// ------------------------------------------------------------------ 砂漠
export function buildDesert(w, T, MD) {
  const G = GATES.desert,
    y = PYRAMID.y,
    px = PYRAMID.x,
    pz = PYRAMID.z,
    H = PYRAMID.half,
    g = new Site(w, 0, 0, 0),
    r = rng(9191);
  const SM = [
      ['smooth_sandstone', 4],
      ['cut_sandstone', 3],
      ['sandstone', 3],
    ],
    IN = [
      ['cut_sandstone', 5],
      ['smooth_sandstone', 3],
      ['chiseled_sandstone', 0.5],
    ],
    FL = [
      ['smooth_sandstone', 4],
      ['cut_red_sandstone', 1.4],
      ['cut_sandstone', 2],
    ];
  // 外形
  for (let k = 0; k <= H; k++) {
    const h = H - k;
    for (let a = -h; a <= h; a++)
      for (let b = -h; b <= h; b++) {
        const e = Math.max(Math.abs(a), Math.abs(b));
        const m = k >= H - 2 ? 'gold_block' : e === h ? (k % 6 === 5 ? 'cut_red_sandstone' : SM) : 'sandstone';
        g.set(px + a, y + 1 + k, pz + b, m);
      }
    if (k < H - 2)
      for (let a = -h; a <= h; a++) {
        const wear = hash3(a, k, 1) < 0.06;
        if (!wear) {
          g.stair(px + a, y + 1 + k, pz - h, 'sandstone_stairs', 's');
          g.stair(px + a, y + 1 + k, pz + h, 'sandstone_stairs', 'n');
          g.stair(px - h, y + 1 + k, pz + a, 'sandstone_stairs', 'e');
          g.stair(px + h, y + 1 + k, pz + a, 'sandstone_stairs', 'w');
        }
      }
  }
  const roomBox = (x0, z0, x1, z1, f, h, m = IN, fl = FL, ce = 'cut_sandstone') => {
    g.box(x0 - 1, f, z0 - 1, x1 + 1, f + h + 1, z1 + 1, m);
    g.box(x0, f, z0, x1, f, z1, fl);
    g.box(x0, f + h + 1, z0, x1, f + h + 1, z1, ce);
    g.clear(x0, f + 1, z0, x1, f + h, z1);
    g.box(x0 - 1, f + 2, z0 - 1, x1 + 1, f + 2, z0 - 1, 'chiseled_sandstone');
    g.box(x0 - 1, f + 2, z1 + 1, x1 + 1, f + 2, z1 + 1, 'chiseled_sandstone');
    g.box(x0 - 1, f + 2, z0, x0 - 1, f + 2, z1, 'chiseled_sandstone');
    g.box(x1 + 1, f + 2, z0, x1 + 1, f + 2, z1, 'chiseled_sandstone');
  };
  const pillar = (x, z, f, h, m = 'sandstone') => {
    for (let j = 1; j <= h; j++)
      g.set(x, f + j, z, j === 1 || j === h ? 'chiseled_red_sandstone' : j === 4 ? 'gold_block' : 'cut_sandstone');
  };
  // 各部屋 (内寸)
  roomBox(-166, 144, -146, 164, 67, 9);
  roomBox(-127, 147, -113, 161, 50, 8);
  roomBox(-129, 173, -111, 189, 48, 9);
  roomBox(-157, 174, -143, 188, 42, 7);
  roomBox(-173, 130, -137, 164, 34, 15);
  // 入口の通路と門
  g.box(px - 3, y + 1, pz - H - 2, px + 3, y + 8, 143, SM);
  g.clear(px - 1, y + 1, pz - H - 3, px + 1, y + 4, 143);
  g.box(px - 1, y, pz - H - 3, px + 1, y, 143, FL);
  for (const a of [-1, 1]) {
    g.box(px + a * 6, y + 1, 131, px + a * 9, y + 12, 134, SM);
    g.box(px + a * 6, y + 9, 131, px + a * 9, y + 9, 134, 'cut_red_sandstone');
    g.box(px + a * 6, y + 13, 131, px + a * 9, y + 13, 134, 'smooth_sandstone_slab');
    g.box(px + a * 4, y + 1, 133, px + a * 5, y + 8, 134, SM);
    g.set(px + a * 7, y + 6, 130, 'gold_block');
    g.set(px + a * 8, y + 6, 130, 'gold_block');
    g.set(px + a * 2, y + 4, 133, 'torch' && P('lantern'));
  }
  g.box(px - 5, y + 9, 132, px + 5, y + 10, 134, 'cut_red_sandstone');
  g.box(px - 1, y + 10, 131, px + 1, y + 12, 131, 'gold_block');
  g.clear(px - 3, y + 1, 131, px + 3, y + 7, 132);
  g.clear(px - 2, y + 1, 133, px + 2, y + 6, 134);
  g.clear(px - 1, y + 1, 135, px + 1, y + 4, 143);
  for (let z = 118; z <= 131; z++) for (let a = -3; a <= 3; a++) if (hash3(a, 1, z) > 0.15) g.set(px + a, y, z, FL);
  for (const z of [120, 125, 130])
    for (const a of [-5, 5]) {
      g.box(px + a, y + 1, z, px + a, y + 5, z, 'cut_sandstone');
      g.set(px + a, y + 6, z, 'gold_block');
      g.set(px + a, y + 1, z, 'chiseled_sandstone');
      g.lantern(px + a, y + 7, z);
    }
  // 前室
  for (const x of [-162, -156, -150])
    for (const z of [148, 154, 160])
      if (x !== -156 || z === 160) {
        pillar(x, z, 67, 9);
      }
  for (const [x, z] of [
    [-165, 145],
    [-147, 145],
    [-165, 163],
    [-147, 163],
  ]) {
    g.set(x, 68, z, 'chiseled_sandstone');
    g.campfire(x, 69, z);
  }
  for (const x of [-159, -153]) for (const z of [151, 157]) g.hang(x, 76, z, 3);
  // 下り階段1 (東へ)
  const stairs = (x, z, y0, n, dir, W = 1, m = IN, tail = 0) => {
    const v = { e: [1, 0], w: [-1, 0], n: [0, -1], s: [0, 1] }[dir],
      t = v[0] ? [0, 1] : [1, 0];
    for (let k = 0; k < n + tail; k++) {
      const X = x + v[0] * k,
        Z = z + v[1] * k,
        f = y0 - Math.min(k + 1, n);
      for (let a = -W - 1; a <= W + 1; a++)
        for (let j = -1; j <= 6; j++) {
          const edge = Math.abs(a) > W;
          g.set(X + t[0] * a, f + j, Z + t[1] * a, edge || j <= 0 || j === 6 ? M(m, X, f + j, Z) : AIR);
        }
      if (k < n) for (let a = -W; a <= W; a++) g.stair(X + t[0] * a, f + 1, Z + t[1] * a, 'sandstone_stairs', OPP[dir]);
      if (k % 5 === 2) for (const a of [-W - 1, W + 1]) g.set(X + t[0] * a, f + 4, Z + t[1] * a, 'glowstone');
    }
  };
  stairs(-145, 154, 67, 17, 'e', 1, IN, 0);
  g.clear(-146, 68, 153, -146, 71, 155);
  g.clear(-145, 68, 153, -145, 71, 155);
  g.clear(-128, 51, 153, -128, 54, 155);
  g.clear(-129, 52, 153, -128, 54, 155);
  g.box(-128, 50, 153, -128, 50, 155, FL);
  // 火鉢の間
  for (const [x, z] of [
    [-126, 148],
    [-114, 148],
    [-126, 160],
    [-114, 160],
  ])
    pillar(x, z, 50, 8);
  g.hang(-120, 58, 154, 2);
  for (const [x, z] of [
    [-123, 148],
    [-117, 148],
    [-123, 160],
    [-117, 160],
  ])
    g.set(x, 58, z, 'glowstone');
  g.box(-122, 50, 152, -118, 50, 156, 'cut_red_sandstone');
  g.set(-120, 50, 154, 'chiseled_red_sandstone');
  const br = [
    [-120, 51, 149],
    [-115, 51, 154],
    [-120, 51, 159],
    [-125, 51, 157],
  ]; // 北・東・南・西
  // 炎の回廊 (南へ)
  g.box(-122, 48, 162, -118, 55, 172, IN);
  g.clear(-121, 51, 162, -119, 54, 172);
  g.box(-121, 50, 162, -119, 50, 172, FL);
  for (const [z, f] of [
    [171, 49],
    [172, 48],
  ]) {
    g.box(-121, f + 1, z, -119, 54, z, AIR);
    g.box(-121, f, z, -119, f, z, FL);
    for (let a = -121; a <= -119; a++) g.stair(a, f + 1, z, 'sandstone_stairs', 'n');
  }
  for (const z of [164, 167, 170])
    for (const x of [-122, -118]) {
      g.set(x, 52, z, 'chiseled_red_sandstone');
      g.set(x, 53, z, 'magma');
    }
  g.set(-120, 55, 165, 'glowstone');
  g.set(-120, 55, 169, 'glowstone');
  MD.traps.push(
    ...[164, 167, 170].map((z, i) => ({
      kind: 'flame',
      x0: -121,
      x1: -118,
      y0: 50,
      y1: 54,
      z0: z,
      z1: z + 1,
      period: 60,
      on: 24,
      phase: i * 20,
    })),
  );
  // 石棺の間
  for (const [x, z] of [
    [-126, 176],
    [-114, 176],
    [-126, 186],
    [-114, 186],
  ])
    pillar(x, z, 48, 9);
  for (const x of [-123, -117])
    for (const z of [178, 184]) {
      g.box(x - 1, 49, z, x + 1, 49, z, 'cut_sandstone');
      g.box(x - 1, 50, z, x + 1, 50, z, 'smooth_sandstone_slab');
    }
  g.hang(-120, 57, 181, 2);
  g.set(-128, 57, 174, 'glowstone');
  g.set(-112, 57, 174, 'glowstone');
  g.set(-112, 57, 188, 'glowstone');
  g.set(-128, 57, 188, 'glowstone');
  stairs(-130, 181, 48, 6, 'w', 1, IN, 7);
  g.clear(-130, 49, 180, -130, 52, 182);
  g.clear(-142, 43, 180, -142, 46, 182);
  g.box(-142, 42, 180, -142, 42, 182, FL);
  // 封印の間
  for (const [x, z] of [
    [-156, 175],
    [-144, 175],
    [-156, 187],
    [-144, 187],
  ])
    pillar(x, z, 42, 7);
  g.set(-150, 50, 181, 'glowstone');
  g.set(-154, 50, 178, 'glowstone');
  g.set(-146, 50, 184, 'glowstone');
  g.set(-154, 50, 184, 'glowstone');
  g.set(-146, 50, 178, 'glowstone');
  stairs(-150, 173, 42, 8, 'n', 1, IN, 0);
  g.clear(-151, 43, 173, -149, 46, 173);
  g.clear(-151, 35, 165, -149, 39, 165);
  g.box(-151, 34, 165, -149, 34, 165, FL);
  g.clear(-151, 36, 166, -149, 39, 166);
  // 玉座の広間
  for (const x of [-168, -160, -150, -142])
    for (const z of [135, 143, 151, 159])
      if (x === -168 || x === -142 || z === 135) {
        for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) pillar(x + a, z + b, 34, 15);
      }
  g.box(-161, 35, 130, -149, 35, 133, 'cut_red_sandstone');
  g.box(-159, 36, 130, -151, 36, 132, 'cut_red_sandstone');
  for (let x = -161; x <= -149; x++) g.stair(x, 35, 134, 'red_sandstone_stairs', 'n');
  g.box(-156, 37, 130, -154, 40, 130, 'gold_block');
  g.stair(-155, 37, 131, 'red_sandstone_stairs', 'n');
  g.box(-157, 37, 131, -157, 38, 131, 'gold_block');
  g.box(-153, 37, 131, -153, 38, 131, 'gold_block');
  for (const x of [-172, -138])
    for (const z of [131, 139, 147, 155, 163]) {
      g.set(x, 35, z, 'chiseled_sandstone');
      g.campfire(x, 36, z);
    }
  for (const x of [-164, -146]) for (const z of [139, 149, 159]) g.hang(x, 49, z, 4);
  for (let x = -173; x <= -137; x++)
    for (let z = 130; z <= 164; z++) {
      const d = Math.hypot(x + 155, z - 149);
      if (Math.abs(d - 12) < 0.7 || Math.abs(d - 5) < 0.6) g.set(x, 34, z, 'gold_block');
      else if (d < 5) g.set(x, 34, z, 'cut_red_sandstone');
    }
  for (const [x, z, a, b] of [[-155, 34, 1, 0]]) {
  }
  for (let x = -170; x <= -140; x += 5)
    for (let z = 133; z <= 163; z += 6) if (w.isAir(x, 48, z)) w.set(x, 48, z, P('light_block_11'));
  for (let x = -164; x <= -148; x += 4)
    for (let z = 146; z <= 162; z += 4) if (w.isAir(x, 74, z)) w.set(x, 74, z, P('light_block_10'));
  for (const [x, y2, z] of [
    [-120, 55, 151],
    [-120, 55, 157],
    [-125, 54, 154],
    [-115, 54, 151],
    [-122, 54, 180],
    [-118, 54, 185],
    [-125, 54, 183],
    [-150, 47, 178],
    [-150, 47, 184],
    [-136, 45, 181],
    [-156, 71, 138],
    [-156, 71, 142],
  ])
    if (w.isAir(x, y2, z)) w.set(x, y2, z, P('light_block_11'));
  // 隠し部屋
  const alcove = (x0, z0, x1, z1, f, cx, cz, yaw, id) => {
    g.box(x0 - 1, f, z0 - 1, x1 + 1, f + 4, z1 + 1, IN);
    g.clear(x0, f + 1, z0, x1, f + 3, z1);
    chest(MD, 'desert', 2, id, 2, { x: cx, y: f + 1, z: cz, yaw });
    if (w.isAir(x0, f + 3, z0)) w.set(x0, f + 3, z0, P('light_block_10'));
  };
  alcove(-171, 152, -168, 156, 67, -170, 154, -90, 'd0');
  g.clear(-167, 68, 154, -167, 70, 154);
  alcove(-109, 179, -106, 183, 48, -107, 181, 90, 'd2');
  g.clear(-110, 49, 181, -110, 51, 181);
  const cells = (x0, y0, z0, x1, y1, z1) => {
    const o = [];
    for (let x = x0; x <= x1; x++)
      for (let yy = y0; yy <= y1; yy++)
        for (let z = z0; z <= z1; z++)
          if (w.isAir(x, yy, z) || w.info(x, yy, z).name.startsWith('light_block')) o.push([x, yy, z]);
    return o;
  };
  const box = (kind, x0, z0, x1, z1, f, h, extra) => ({
    kind,
    shape: 'box',
    x: (x0 + x1 + 1) / 2,
    z: (z0 + z1 + 1) / 2,
    x0,
    z0,
    x1: x1 + 1,
    z1: z1 + 1,
    y0: f,
    y1: f + h + 1,
    ...extra,
  });
  const pts = (f, ...a) => a.map(([x, z]) => ({ x: x + 0.5, y: f + 1, z: z + 0.5 }));
  for (const p of [...br, [-150, 43, 181]])
    pedestal(g, p[0], p[1], p[2], ['cut_red_sandstone', 'chiseled_red_sandstone']);
  const entry = { x: G.x + 0.5, y: G.y + 1, z: G.z - 0.5, yaw: 0 };
  MD.dungeons.desert = {
    entry,
    exit: { ...entry, yaw: 180 },
    rooms: [
      box('fight', -166, 144, -146, 164, 67, 9, {
        spots: pts(67, [-159, 150], [-153, 150], [-159, 156], [-153, 156], [-164, 162], [-148, 158]),
      }),
      box('puzzle', -127, 147, -113, 161, 50, 8, {
        puzzle: 'riddle',
        devices: br.map(C),
        hint: { x: -119.5, y: 51, z: 154.5 },
        spots: pts(50, [-124, 152], [-116, 157], [-123, 157], [-117, 151]),
      }),
      box('fight', -129, 173, -111, 189, 48, 9, {
        spots: pts(48, [-126, 179], [-114, 179], [-120, 184], [-125, 183], [-115, 183], [-120, 187], [-120, 178]),
      }),
      box('rest', -157, 174, -143, 188, 42, 7, {
        rest: { x: -149.5, y: 43, z: 181.5 },
        spots: pts(42, [-153, 177], [-147, 185]),
      }),
      box('boss', -173, 130, -137, 164, 34, 15, {
        boss: { x: -154.5, y: 35, z: 144.5 },
        spots: pts(
          34,
          [-165, 140],
          [-145, 140],
          [-165, 156],
          [-145, 156],
          [-155, 137],
          [-155, 158],
          [-163, 148],
          [-147, 148],
        ),
      }),
    ],
    gates: [
      { from: 0, cells: cells(-145, 68, 153, -145, 71, 155), x: -144.5, y: 68, z: 154.5, dx: 1, dz: 0 },
      { from: 1, cells: cells(-121, 51, 162, -119, 54, 162), x: -119.5, y: 51, z: 162.5, dx: 0, dz: 1 },
      { from: 2, cells: cells(-130, 49, 180, -130, 52, 182), x: -129.5, y: 49, z: 181.5, dx: -1, dz: 0 },
      {
        from: 3,
        cells: cells(-151, 35, 165, -149, 39, 165),
        x: -149.5,
        y: 35,
        z: 165.5,
        dx: 0,
        dz: -1,
        in: inside(w, { x: -149.5, z: 165.5, dx: 0, dz: -1 }, 35),
      },
    ],
  };
  leaveAt(w, MD, 'desert', ['cut_red_sandstone', 'chiseled_red_sandstone']);
}

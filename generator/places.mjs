// 四つのキャンプ・北の岬・野外の見どころ・宝箱・星のかけら
import { P, AIR } from './lib/world.mjs';
import { Site, M, MIX } from './kit.mjs';
import { hash3, rng } from './lib/noise.mjs';
import { CAMPS, CAPE, GATES, TOWN, SHRINE, SEA, REGION, BOUNDS, LAKE } from './layout.mjs';
import { ROOF, timber, furnish, crop } from './timber.mjs';
import { Room } from './rooms.mjs';
import { pedestal } from './dungeons.mjs';
/** ワープ水晶の祭壇 */
export function warpAltar(s, x, z, mats, dir = 1) {
  const [base, edge, stair] = mats;
  for (let a = -1; a <= 1; a++)
    for (const b of [3 * dir, 4 * dir]) {
      if (!s.w.info(...s.at(x + a, 0, z + b)).full) s.footing(x + a, z + b, x + a, z + b, 0, edge);
      s.clear(x + a, 1, z + b, x + a, 3, z + b);
    } // 着地する側は必ず平らな足場にする
  for (let a = -2; a <= 2; a++)
    for (let b = -2; b <= 2; b++) {
      const m = Math.max(Math.abs(a), Math.abs(b));
      s.set(x + a, 0, z + b, m === 2 ? edge : base);
      s.clear(x + a, 1, z + b, x + a, 5, z + b);
    }
  for (const [a, b, d] of [
    [1, 0, 'w'],
    [-1, 0, 'e'],
    [0, 1, 'n'],
    [0, -1, 's'],
  ])
    for (let k = -1; k <= 1; k++) s.stair(x + a + (a ? 0 : k), 1, z + b + (b ? 0 : k), stair, d);
  s.set(x, 1, z, base);
  return { ...s.pt(x, 2, z) };
}
/** テント */
function tent(s, x, z, color, rot = 0) {
  const t = s.sub(x, 0, z, rot);
  for (let c = 0; c < 5; c++)
    for (let k = 0; k <= 3; k++) {
      for (const sx of [-1, 1]) {
        const a = sx * (3 - k);
        t.set(a, k + 1, -c, k % 2 ? 'white_wool' : color);
        if (k === 3) t.set(0, 4, -c, color);
      }
      if (c === 4) for (let a = -(2 - k); a <= 2 - k; a++) t.set(a, k + 1, -c, 'white_wool');
    }
  t.bed(-1, 1, -2, 'n', 14);
  t.barrel(1, 1, -3);
  t.set(0, 1, -3, 'lantern');
  return t;
}
function fire(s, x, z) {
  s.campfire(x, 1, z);
  for (const [a, b, d] of [
    [2, 0, 'e'],
    [-2, 0, 'w'],
    [0, 2, 's'],
  ])
    s.stair(x + a, 1, z + b, 'spruce_stairs', d);
}
/** たき火のそばの、なべ */
const pot = (s, x, z) => s.set(x, 1, z, P('cauldron', { fill_level: 4 }));

export function buildPlaces(w, T, MD) {
  const hi = (x, z) => T.hi(x, z);
  // ---- 森: 隠者の庵 ----
  {
    const c = CAMPS.forest,
      s = new Site(w, c.x, c.y, c.z),
      h = new Site(w, c.x - 3, c.y, c.z - 4, 0),
      o = timber(h, {
        w: 9,
        d: 8,
        h: 4,
        infill: 'spruce_planks',
        frame: 'mangrove_log',
        base: MIX.cobble,
        roof: { stairs: 'mossy_cobblestone_stairs', slab: 'mossy_cobblestone_slab', block: 'mossy_cobblestone' },
        chimney: 1,
        seed: 41,
      });
    furnish(h, o);
    h.set(3, 2, -5, 'brewing_stand'); // 暖炉の肩の上
    h.set(-3, 1, -4, 'bookshelf');
    for (let k = 0; k < 6; k++) h.set(-4 + k, 1, 2 + (k & 1), k % 2 ? 'red_mushroom' : 'fern');
    fire(s, 5, 2);
    for (let a = -2; a <= 2; a++)
      for (let b = 0; b < 3; b++) {
        s.set(-9 + a, 0, 4 + b, b === 1 ? 'water' : 'aster:field');
        if (b !== 1) s.set(-9 + a, 1, 4 + b, crop('beetroot', 7));
      }
    s.pot(1, 1, -3, 'red_mushroom');
    s.sign(6, 1, -5, 's', '§l隠者の庵\n§r北西 ￫ 大樹の根', 'dark_oak');
    pot(s, 4, 2);
    new Room(MD, h, '隠者の庵').bed('hermit_bed', -3, 1, -5, 'n').seat('hermit_table', 3, 1, -3, 's', 'write', 'pen');
    new Room(MD, s, '庵のまわり')
      .seat('hermit_fire', 3, 1, 2, 'e', 'stir', 'ladle')
      .kneel('hermit_field', -8, 1, 3, 's', 'pick', 'basket')
      .spot('hermit_tree', 9, 1, -12, 'e', 'think');
    const p = warpAltar(s, 7, 7, ['mossy_stone_bricks', 'stone_bricks', 'mossy_stone_brick_stairs']);
    MD.warps.forest = { x: p.x, y: p.y - 1, z: p.z + 2.6, yaw: 180, name: c.name, crystal: p };
    MD.rests.push({ id: 'forest', ...s.pt(5, 1, 2) });
  }
  // ---- 砂漠: オアシス ----
  {
    const c = CAMPS.desert,
      s = new Site(w, c.x, c.y, c.z);
    tent(s, -7, 2, 'orange_wool', 3);
    tent(s, 7, -4, 'red_wool', 1);
    tent(s, -4, -7, 'yellow_wool', 0);
    fire(s, 1, 2);
    s.box(-1, 1, 6, 1, 1, 6, 'smooth_sandstone_slab');
    s.set(0, 1, 6, 'decorated_pot');
    s.barrel(-4, 1, 6).barrel(-5, 1, 6).barrel(-4, 2, 6);
    new Room(MD, s, 'オアシス')
      .spot('salim_desk', 0, 1, 7, 'n', 'write', 'pen')
      .kneel('salim_well', 5, 1, 10, 'e', 'work')
      .seat('salim_fire', -1, 1, 2, 'e', 'drink', 'mug')
      .spot('salim_load', -4, 1, 5, 's', 'carry', 'sack')
      .bed('salim_bed', -5, 1, -9, 'n', 14);
    for (const [a, b] of [
      [4, 6],
      [-10, -3],
    ]) {
      s.set(a, 1, b, 'hay_block');
      s.set(a, 2, b, P('jungle_fence'));
      s.set(a, 3, b, P('lantern'));
    }
    s.box(-10, 1, 6, -10, 4, 6, 'cut_sandstone');
    s.box(-6, 1, 10, -6, 4, 10, 'cut_sandstone');
    s.sign(4, 1, 9, 's', '§lサフラ・オアシス\n§r南西 ￫ ピラミッド', 'jungle');
    const p = warpAltar(s, 8, 5, ['chiseled_sandstone', 'smooth_sandstone', 'smooth_sandstone_stairs']);
    MD.warps.desert = { x: p.x, y: p.y - 1, z: p.z + 2.6, yaw: 180, name: c.name, crystal: p };
    MD.rests.push({ id: 'desert', ...s.pt(1, 1, 2) });
  }
  // ---- 雪: 山小屋 ----
  {
    const c = CAMPS.snow,
      s = new Site(w, c.x, c.y, c.z),
      h = new Site(w, c.x - 4, c.y, c.z - 3, 0),
      o = timber(h, {
        w: 11,
        d: 8,
        h: 4,
        infill: 'stripped_spruce_wood',
        frame: 'spruce_log',
        roof: ROOF.spruce,
        chimney: 1,
        seed: 43,
      });
    furnish(h, o);
    h.box(-2, 1, -5, 1, 1, -5, P('spruce_slab', { half: 'top' }));
    h.set(0, 2, -5, 'candle');
    for (let a = -7; a <= 7; a++)
      for (let b = -10; b <= 2; b++)
        for (let y = 3; y < 14; y++)
          if (
            /stairs|slab/.test(w.name(...h.at(a, y, b))) &&
            h.isAir(a, y + 1, b) &&
            w.name(...h.at(a, y, b)).startsWith('spruce_slab') === false &&
            hash3(a, y, b) < 0.0
          )
            h.set(a, y + 1, b, 'snow_layer');
    fire(s, 6, 2);
    // まん中は、まきを割る台
    s.box(3, 1, -6, 5, 2, -6, 'spruce_log').set(4, 2, -6, AIR);
    s.box(3, 1, -7, 5, 1, -7, 'spruce_log');
    s.sign(7, 1, -4, 's', '§l白銀の山小屋\n§r北東 ￫ 氷晶洞', 'spruce');
    pot(s, 7, 2);
    new Room(MD, h, '山小屋').bed('yuki_bed', -4, 1, -5, 'n').seat('yuki_table', 4, 1, -3, 's', 'write', 'pen');
    new Room(MD, s, '山小屋のまわり')
      .seat('yuki_fire', 8, 1, 2, 'w', 'stir', 'ladle')
      .spot('yuki_wood', 4, 1, -5, 'n', 'chop', 'axe', { dz: 0.3 })
      .spot('yuki_look', 8, 1, -1, 'e', 'peer');
    const p = warpAltar(s, -6, 7, ['polished_diorite', 'calcite', 'polished_diorite_stairs']);
    MD.warps.snow = { x: p.x, y: p.y - 1, z: p.z + 2.6, yaw: 180, name: c.name, crystal: p };
    MD.rests.push({ id: 'snow', ...s.pt(6, 1, 2) });
  }
  // ---- 火山: 観測所 ----
  {
    const c = CAMPS.volcano,
      s = new Site(w, c.x, c.y, c.z);
    const t = s.sub(-5, 0, -4);
    t.cyl(0, 0, 4.4, -4, 0, MIX.dark);
    t.cyl(0, 0, 4.4, 1, 11, MIX.dark, 3.4);
    t.cyl(0, 0, 3.4, 1, 11, AIR);
    t.cyl(0, 0, 3.4, 6, 6, 'polished_blackstone');
    t.cyl(0, 0, 5.4, 12, 12, 'polished_blackstone');
    t.cyl(0, 0, 5.4, 13, 13, 'polished_blackstone_wall', 4.6);
    t.cone(0, 0, 4.2, 16, 5, 'waxed_oxidized_cut_copper', 'lightning_rod');
    for (const [a, b] of [
      [3, 0],
      [-3, 0],
      [0, 3],
      [0, -3],
    ])
      t.box(a, 13, b, a, 16, b, 'polished_basalt');
    t.set(0, 13, 0, 'lodestone');
    t.hang(0, 11, 0, 1);
    t.hang(0, 5, 0, 0);
    t.clear(0, 1, 4, 0, 2, 4);
    t.door(0, 1, 4, 'crimson_door', 's');
    for (const a of [-4, 4]) {
      t.set(a, 3, 0, 'iron_bars');
      t.set(a, 9, 0, 'iron_bars');
    }
    t.set(-2, 1, -1, 'cartography_table');
    t.set(2, 1, -1, 'bookshelf');
    t.set(2, 2, -1, 'lantern');
    fire(s, 5, 1);
    tent(s, 8, -4, 'gray_wool', 0);
    for (const [a, b] of [
      [-10, 3],
      [9, 7],
    ]) {
      s.box(a, 1, b, a, 3, b, 'polished_basalt');
      s.set(a, 4, b, 'shroomlight');
    }
    s.sign(1, 1, 8, 'n', '§l灰かぶり観測所\n§r南東 ￫ 灼熱洞', 'crimson');
    s.barrel(11, 1, -2).barrel(11, 2, -2).barrel(10, 1, -2);
    new Room(MD, t, '観測所').spot('igna_desk', -1, 1, -1, 'w', 'write', 'pen');
    new Room(MD, s, '観測所のまわり')
      .spot('igna_look', 9, 1, 3, 'e', 'write', 'paper')
      .seat('igna_fire', 3, 1, 1, 'e', 'eat', 'spoon')
      .spot('igna_tent', 10, 1, -1, 'n', 'carry', 'sack')
      .bed('igna_bed', 7, 1, -6, 'n', 14);
    const p = warpAltar(
      s,
      -7,
      7,
      ['polished_blackstone_bricks', 'polished_blackstone', 'polished_blackstone_brick_stairs'],
      -1,
    );
    MD.warps.volcano = { x: p.x, y: p.y - 1, z: p.z - 2.6, yaw: 0, name: c.name, crystal: p };
    MD.rests.push({ id: 'volcano', ...s.pt(5, 1, 1) });
  }
  // ---- 北の岬 ----
  {
    const c = CAPE,
      s = new Site(w, c.x, c.y, c.z);
    s.clear(-9, 1, -9, 9, 14, 9);
    s.cyl(0, 0, 8.4, 0, 0, MIX.oldBrick);
    s.cyl(0, 0, 8.4, -4, -1, 'stone');
    s.cyl(0, 0, 5.3, 0, 0, 'polished_deepslate', 4.2);
    s.cyl(0, 0, 2.2, 0, 0, 'calcite');
    for (const a of [-4, 4]) {
      for (let y = 1; y <= 9; y++)
        for (const b of [-7, -6]) s.set(a, y, b, y === 1 || y === 9 ? 'chiseled_quartz_block' : 'quartz_pillar');
      s.set(a, 10, -6, 'sea_lantern');
      s.set(a, 10, -7, 'sea_lantern');
      s.set(a, 11, -6, 'smooth_quartz_slab');
      s.set(a, 11, -7, 'smooth_quartz_slab');
    }
    for (const [a, b, h] of [
      [-7, 2, 4],
      [7, 2, 5],
      [-6, 5, 2],
      [6, 5, 3],
    ])
      for (let y = 1; y <= h; y++) s.set(a, y, b, MIX.oldBrick);
    s.sign(3, 1, 7, 's', '§l星わたりの岬\n§r四つの灯が\n橋を架ける', 'dark_oak');
    const p = warpAltar(s, -4, 3, ['calcite', 'polished_deepslate', 'smooth_quartz_stairs']);
    MD.warps.cape = { x: p.x, y: p.y - 1, z: p.z + 2.6, yaw: 180, name: '星わたりの岬', crystal: p };
    MD.cape = { ...s.pt(0, 1, -6) };
    for (const [z, S] of MD.bridge.steps)
      for (let a = -MD.bridge.w; a <= MD.bridge.w; a++)
        for (let k = 0; k <= 4; k++) {
          const q = [MD.bridge.x + a, Math.ceil(S / 2) - 1 + k, z],
            i = w.info(...q);
          if (!i.air && (!i.solid || i.leaves)) w.set(...q, AIR);
        }
  } // 橋が架かる場所の草花・落ち葉を片付けておく
  // ワープ水晶(街・祠)
  {
    const s = new Site(w, 0, TOWN.y, 0);
    const p = warpAltar(s, 0, 11, ['calcite', 'polished_andesite', 'smooth_quartz_stairs']);
    MD.warps.town = { x: 0.5, y: TOWN.y + 1, z: 14.5, yaw: 180, name: '灯の街ルーメン', crystal: p };
    const q = new Site(w, SHRINE.x, SHRINE.y, SHRINE.z);
    MD.warps.shrine.crystal = q.pt(-5, 1, -1);
    MD.warps.shrine.x = SHRINE.x - 3.5;
    MD.warps.shrine.z = SHRINE.z - 0.5;
    MD.warps.shrine.yaw = 90;
  }
  // ---- 野外の宝箱・遺構・星のかけら ----
  const r = rng(4711),
    used = [];
  const okAt = (x, z, rad = 3) => {
    const i = T.at(x, z);
    if (T.mask[i] || T.roadD[i] < 4 || T.slope[i] > 1) return false;
    const y = hi(x, z);
    if (y <= SEA + 1) return false;
    for (let a = -rad; a <= rad; a++)
      for (let b = -rad; b <= rad; b++) {
        if (T.mask[T.at(x + a, z + b)] || Math.abs(hi(x + a, z + b) - y) > 1) return false;
      }
    return !used.some(q => Math.hypot(q[0] - x, q[1] - z) < 34);
  };
  const find = (cx, cz, rad, size = 3) => {
    for (let k = 0; k < 400; k++) {
      const x = Math.round(cx + (r() - 0.5) * 2 * rad),
        z = Math.round(cz + (r() - 0.5) * 2 * rad);
      if (x < BOUNDS.x0 + 12 || x > BOUNDS.x1 - 12 || z > BOUNDS.z1 - 12) continue;
      if (okAt(x, z, size)) {
        used.push([x, z]);
        return [x, hi(x, z), z];
      }
    }
    return null;
  };
  const clearAt = (x, y, z, rad, h = 7) => {
    for (let a = -rad; a <= rad; a++)
      for (let b = -rad; b <= rad; b++) {
        const g = hi(x + a, z + b);
        for (let k = g + 1; k < y + h; k++) {
          const i = w.info(x + a, k, z + b);
          if (!i.air) w.set(x + a, k, z + b, AIR);
        }
      }
  };
  const ruin = (x, y, z, kind) => {
    const s = new Site(w, x, y, z, r.int(0, 3));
    clearAt(x, y, z, 3);
    const mats = {
      0: MIX.oldBrick,
      1: [
        ['mossy_cobblestone', 3],
        ['mossy_stone_bricks', 3],
        ['dark_oak_wood', 1],
      ],
      2: [
        ['cut_sandstone', 3],
        ['smooth_sandstone', 2],
        ['chiseled_sandstone', 1],
      ],
      3: [
        ['packed_ice', 2],
        ['stone_bricks', 3],
        ['calcite', 2],
      ],
      4: MIX.dark,
    }[kind];
    for (let a = -3; a <= 3; a++)
      for (let b = -3; b <= 3; b++) {
        if (Math.hypot(a, b) < 3.4 && hash3(x + a, 1, z + b) < 0.8) s.set(a, 0, b, mats);
        const e = Math.max(Math.abs(a), Math.abs(b)) === 3;
        if (e && Math.abs(a) !== Math.abs(b) && b !== 3 && hash3(x + a, 2, z + b) < 0.62) {
          const h = 1 + Math.floor(hash3(x + a, 3, z + b) * 3);
          for (let k = 1; k <= h; k++) s.set(a, k, b, mats);
        }
        if (Math.abs(a) === 3 && Math.abs(b) === 3) for (let k = 1; k <= 3 + ((a + b) & 1); k++) s.set(a, k, b, mats);
      }
    s.set(-2, 0, -2, mats);
    s.set(-2, 1, -2, kind === 4 ? 'shroomlight' : 'lantern');
    return { ...s.pt(0, 1, -1), yaw: s.yaw('s') };
  };
  const spots = [
    ['plains', 0, 52, 92, 34],
    ['plains', 0, -58, 176, 30],
    ['plains', 0, 64, 196, 34],
    ['plains', 0, -34, -156, 26],
    ['plains', 0, 44, -170, 26],
    ['plains', 0, 84, 60, 22],
    ['forest', 1, -96, -56, 24],
    ['forest', 1, -170, -72, 28],
    ['forest', 1, -88, -170, 28],
    ['forest', 1, -126, -190, 20],
    ['desert', 2, -84, 84, 26],
    ['desert', 2, -100, 178, 30],
    ['desert', 2, -186, 62, 26],
    ['desert', 2, -128, 222, 20],
    ['snow', 3, 150, -58, 26],
    ['snow', 3, 92, -70, 24],
    ['snow', 3, 196, -84, 24],
    ['volcano', 4, 160, 72, 26],
    ['volcano', 4, 86, 150, 28],
    ['volcano', 4, 96, 196, 28],
  ];
  spots.forEach(([area, k, x, z, rad], i) => {
    const p = find(x, z, rad);
    if (!p) return;
    const c = ruin(...p, k);
    MD.chests.push({ id: area + '_f' + i, area, tier: k, x: c.x, y: c.y, z: c.z, yaw: c.yaw });
  });
  const stars = [];
  const star = (x, y, z) => stars.push({ x: x + 0.5, y, z: z + 0.5 });
  for (const [x, z, rad] of [
    [24, 74, 14],
    [-30, 118, 18],
    [40, 158, 18],
    [-24, 214, 14],
    [30, -92, 16],
    [-26, -196, 14],
    [-150, -40, 24],
    [-104, -128, 24],
    [-206, -96, 20],
    [-92, 128, 20],
    [-160, 92, 20],
    [-118, 200, 22],
    [96, -118, 20],
    [180, -70, 24],
    [186, 84, 24],
    [90, 116, 20],
  ]) {
    const p = find(x, z, rad, 1);
    if (p) star(p[0], p[1] + 1, p[2]);
  }
  star(-17, TOWN.y + 22, -46);
  star(-40, TOWN.y + 13, 40);
  star(LAKE.x, 63, LAKE.z);
  star(-156, 67 + 23, 156);
  MD.stars = stars;
  return { chests: MD.chests.length, stars: stars.length };
}

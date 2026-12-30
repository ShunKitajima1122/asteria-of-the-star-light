// 灯の街ルーメン と はじまりの祠
import { P, AIR } from './lib/world.mjs';
import { Site, MIX, M } from './kit.mjs';
import { ROOF, timber } from './timber.mjs';
import { buildHomes } from './homes.mjs';
import { buildSquares } from './squares.mjs';
import { buildYards } from './yards.mjs';
import { Room } from './rooms.mjs';
import { TOWN, SHRINE, SEA } from './layout.mjs';
import { rng, hash3 } from './lib/noise.mjs';
import { poplar, oak } from './flora.mjs';
export function buildTown(w, T, MD) {
  const Y = TOWN.y,
    t = new Site(w, 0, Y, 0),
    r = rng(5150);
  // 整地
  for (let x = -62; x <= 62; x++)
    for (let z = -62; z <= 62; z++) {
      const d = Math.hypot(x, z);
      if (d > 61) continue;
      for (let y = Y + 1; y < Y + 40; y++) if (!w.isAir(x, y, z)) w.set(x, y, z, AIR);
      if (d < 58) {
        for (let y = Y; y > Y - 5; y--) w.set(x, y, z, P(y === Y ? 'grass_block' : 'dirt'));
      }
    }
  // 街路と広場
  for (let x = -58; x <= 58; x++)
    for (let z = -58; z <= 58; z++) {
      const d = Math.hypot(x, z),
        ax = Math.abs(x),
        az = Math.abs(z);
      const h = hash3(x, 0, z, 9);
      if (d <= 15.6) {
        const an = Math.atan2(z, x),
          star = 7.5 + 4.6 * Math.cos(an * 8),
          ring = Math.abs(d - 14.6) < 0.7 || Math.abs(d - 12.6) < 0.5;
        t.set(
          x,
          0,
          z,
          ring
            ? 'polished_deepslate'
            : d < star && d > 3
              ? Math.cos(an * 8) > 0.2
                ? 'calcite'
                : 'smooth_stone'
              : M(MIX.pave, x, Y, z),
        );
      } else if (d < 60 && (ax <= 3 || az <= 3))
        t.set(x, 0, z, (ax === 3 || az === 3) && Math.min(ax, az) === 3 ? 'polished_andesite' : M(MIX.pave, x, Y, z));
      else if (Math.abs(d - 37) < 2.2 && h > 0.08)
        t.set(x, 0, z, h < 0.7 ? 'grass_path' : h < 0.85 ? 'gravel' : 'coarse_dirt');
    }
  // 城壁
  const top = 8;
  for (let x = -60; x <= 60; x++)
    for (let z = -60; z <= 60; z++) {
      const d = Math.hypot(x, z);
      if (d < 54.3 || d > 58.2) continue;
      const gate = Math.min(Math.abs(x), Math.abs(z)) <= 3;
      for (let y = -3; y <= top; y++) {
        if (gate && y >= 1 && y <= 6) continue;
        const outer = d > 57.1,
          inner = d < 55.3;
        if (y <= 0 && gate) {
          if (y < 0) t.set(x, y, z, MIX.brick);
          continue;
        }
        t.set(
          x,
          y,
          z,
          y === top
            ? inner || outer
              ? 'stone_bricks'
              : 'spruce_planks'
            : y === 1 || y === top - 1
              ? 'polished_andesite'
              : MIX.brick,
        );
      }
      const an = Math.atan2(z, x);
      if (d > 57.1) {
        t.set(x, top + 1, z, MIX.brick);
        if (Math.floor((an * 57) / 1.6) & 1) t.set(x, top + 2, z, 'stone_brick_wall');
      } else if (d < 55.3) t.set(x, top + 1, z, 'stone_brick_wall');
    }
  // 城門と塔
  for (let q = 0; q < 4; q++) {
    const g = new Site(w, 0, Y, 0, q).sub(0, 0, 56);
    for (const sx of [-1, 1]) {
      const c = sx * 7;
      g.footing(c - 3, -3, c + 3, 3, 0, MIX.brick);
      g.box(c - 3, 1, -3, c + 3, 13, 3, MIX.brick);
      g.clear(c - 2, 1, -2, c + 2, 12, 2);
      g.box(c - 2, 8, -2, c + 2, 8, 2, 'spruce_planks');
      for (const [a, b2] of [
        [-3, -3],
        [3, -3],
        [-3, 3],
        [3, 3],
      ])
        g.box(c + a, 1, b2, c + a, 13, b2, 'polished_andesite');
      for (const y of [4, 10]) {
        g.set(c, y, 3, 'iron_bars');
        g.set(c, y + 1, 3, 'iron_bars');
        g.set(c, y, -3, 'iron_bars');
        g.set(c, y + 1, -3, 'iron_bars');
      }
      g.box(c - 3, 14, -3, c + 3, 14, 3, 'spruce_planks');
      g.pyramidRoof(c - 3, -3, c + 3, 3, 14, ROOF.teal, 1);
      g.set(c, 18, 0, 'dark_prismarine');
      g.set(c, 19, 0, 'lightning_rod');
      g.banner(c, 7, 4, 's', 4, [
        ['flo', 11],
        ['bo', 11],
      ]);
      g.clear(c - sx * 3, 9, -1, c - sx * 3, 11, 1);
      g.clear(c + sx * 3, 9, -1, c + sx * 3, 11, 1);
      g.clear(c, 1, -3, c, 2, -3);
      for (let y = 1; y <= 8; y++) g.ladder(c + 1, y, 2, 's');
      g.set(c - 1, 1, 2, 'lantern');
      g.set(c - 1, 9, 2, 'lantern');
      g.box(c - sx * 3, 8, -1, c - sx * 3, 8, 1, 'spruce_planks');
    }
    g.box(-3, 7, -2, 3, 9, 2, MIX.brick);
    g.clear(-3, 1, -3, 3, 5, 3);
    for (const z of [-2, -1, 0, 1, 2]) {
      g.stair(-3, 6, z, 'stone_brick_stairs', 'w', true);
      g.stair(3, 6, z, 'stone_brick_stairs', 'e', true);
      g.clear(-2, 6, z, 2, 6, z);
    }
    g.box(-3, 10, 2, 3, 10, 2, 'stone_brick_wall');
    g.box(-3, 10, -2, 3, 10, -2, 'stone_brick_wall');
    g.hang(0, 6, 0, 1);
    for (let x = -2; x <= 2; x++) g.set(x, 6, 2, P('iron_bars'));
    g.box(-3, 0, -4, 3, 0, 5, MIX.pave);
    const a = Math.PI / 4 + (q * Math.PI) / 2,
      cx = Math.round(Math.cos(a) * 56),
      cz = Math.round(Math.sin(a) * 56);
    t.cyl(cx, cz, 5.4, -4, 12, MIX.brick);
    t.cyl(cx, cz, 4.2, 1, 11, AIR);
    t.cyl(cx, cz, 4.2, 8, 8, 'spruce_planks');
    t.cyl(cx, cz, 6.3, 12, 12, 'polished_andesite');
    t.cyl(cx, cz, 6.3, 13, 13, MIX.brick, 5.2);
    t.cone(cx, cz, 6.6, 14, 9, 'dark_prismarine', 'lightning_rod');
    t.cyl(cx, cz, 4.4, 13, 13, 'sea_lantern', 3.4);
    for (let k = 0; k < 4; k++) {
      const b2 = (k * Math.PI) / 2 + a;
      for (const y of [4, 10])
        t.set(Math.round(cx + Math.cos(b2) * 5), y, Math.round(cz + Math.sin(b2) * 5), 'iron_bars');
    }
    const ix = cx - Math.sign(cx) * 4,
      iz = cz - Math.sign(cz) * 4;
    t.clear(ix - 1, 9, iz - 1, ix + 1, 10, iz + 1);
    t.clear(ix, 1, iz, ix, 2, iz);
    const px = -Math.sign(cx),
      pz = -Math.sign(cz);
    for (const [e, f] of [
      [3, 3],
      [4, 3],
      [3, 4],
      [4, 4],
    ])
      t.clear(cx + px * e, 1, cz + pz * f, cx + px * e, 2, cz + pz * f);
    for (let e = -6; e <= 6; e++)
      for (let f = -6; f <= 6; f++) {
        const h = Math.hypot(e, f),
          d = Math.hypot(cx + e, cz + f);
        if (h > 4.1 && h < 6.4 && d > 55.2 && d < 57.2) {
          t.set(cx + e, 8, cz + f, 'spruce_planks');
          t.clear(cx + e, 9, cz + f, cx + e, 10, cz + f);
        }
      }
    for (let y = 1; y <= 12; y++) t.ladder(cx, y, cz + 4, 's');
    t.clear(cx, 13, cz + 4, cx, 14, cz + 4);
    t.set(cx + 2, 1, cz + 3, 'lantern');
    t.set(cx + 2, 9, cz + 3, 'lantern');
  }
  // 中央の大星灯
  t.cyl(0, 0, 5.4, 1, 1, 'polished_andesite');
  t.cyl(0, 0, 4.4, 2, 2, 'stone_bricks');
  t.cyl(0, 0, 3.4, 3, 3, 'calcite');
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4 + Math.PI / 8,
      x = Math.round(Math.cos(a) * 3.2),
      z = Math.round(Math.sin(a) * 3.2);
    for (let y = 3; y <= 13; y++) t.set(x, y, z, y === 3 || y === 13 ? 'chiseled_quartz_block' : 'quartz_pillar');
  }
  t.cyl(0, 0, 4.4, 14, 14, 'smooth_quartz');
  t.cyl(0, 0, 3.6, 15, 15, 'calcite');
  t.cyl(0, 0, 4.6, 14, 14, 'polished_andesite', 3.9);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4,
      x = Math.round(Math.cos(a) * 2.6),
      z = Math.round(Math.sin(a) * 2.6);
    t.box(x, 16, z, x, 20, z, 'quartz_pillar');
  }
  t.cyl(0, 0, 1.5, 16, 16, 'gold_block');
  t.box(-1, 17, -1, 1, 19, 1, 'glass');
  t.set(0, 17, 0, 'glowstone');
  t.set(0, 18, 0, 'glowstone');
  t.set(0, 19, 0, 'glowstone');
  t.cyl(0, 0, 3.8, 21, 21, 'smooth_quartz');
  t.cone(0, 0, 4.4, 22, 7, 'waxed_oxidized_cut_copper', 'gold_block');
  t.set(0, 31, 0, 'end_rod');
  t.hang(0, 13, 0, 3);
  // 結末で日の出を見る所。てっぺんの上に浮かんで、東を向く。日は、雪山と火山の間の海から昇る
  //   いっしょに見る人の姿が日の前に来ないように、3人分を南北に並べる。見出しの裏に日が重ならないように、少し上を向く
  MD.sunrise = { at: [t.pt(0, 32, 0), t.pt(0, 32, 2), t.pt(0, 32, -2)], yaw: t.yaw('e'), pitch: -16 };
  for (const [x, z, d] of [
    [0, 5, 's'],
    [0, -5, 'n'],
    [5, 0, 'e'],
    [-5, 0, 'w'],
  ]) {
    const o = { s: 'n', n: 's', e: 'w', w: 'e' }[d];
    for (let k = -1; k <= 1; k++) {
      const X = x ? x : k,
        Z = z ? z : k;
      t.stair(X, 1, Z, 'stone_brick_stairs', o);
    }
  }
  // 四方の星台(物語の進行で灯る)
  MD.beacons = {};
  for (const [k, x, z, g] of [
    ['forest', -9, -9, 'green'],
    ['desert', -9, 9, 'yellow'],
    ['snow', 9, -9, 'light_blue'],
    ['volcano', 9, 9, 'red'],
  ]) {
    t.box(x - 1, 1, z - 1, x + 1, 1, z + 1, 'polished_deepslate');
    t.set(x, 2, z, 'chiseled_deepslate');
    t.set(x, 3, z, 'polished_deepslate_wall');
    t.set(x, 4, z, 'gray_stained_glass');
    t.set(x, 5, z, 'polished_deepslate_slab');
    for (const [a, c, d] of [
      [1, 0, 'w'],
      [-1, 0, 'e'],
      [0, 1, 'n'],
      [0, -1, 's'],
    ])
      t.stair(x + a, 1, z + c, 'polished_deepslate_stairs', d);
    MD.beacons[k] = { x, y: Y + 4, z, glass: g };
  }
  buildHomes(w, MD);
  // 井戸
  {
    const x = 19,
      z = -13;
    t.cyl(x, z, 2.4, 0, 0, 'cobblestone');
    t.walls(x - 1, 1, z - 1, x + 1, 1, z + 1, 'mossy_cobblestone');
    t.box(x, -3, z, x, 1, z, 'water');
    /* 水面はふちまで。低いと、落ちた人が上がれない */ for (const [a, b] of [
      [-1, -1],
      [1, 1],
      [-1, 1],
      [1, -1],
    ]) {
      t.set(x + a, 2, z + b, 'spruce_fence');
      t.set(x + a, 3, z + b, 'spruce_fence');
    }
    t.pyramidRoof(x - 1, z - 1, x + 1, z + 1, 4, ROOF.spruce, 0);
  }
  buildSquares(w, MD, r);
  MD.warps.town = { x: 0.5, y: Y + 1, z: 9.5, yaw: 180, name: '灯の街ルーメン' };
  MD.townCenter = { x: 0, y: Y + 1, z: 0, r: 60 };
  const spots = [];
  for (let k = 0; k < 500 && spots.length < 34; k++) {
    const x = r.int(-50, 50),
      z = r.int(-50, 50),
      d = Math.hypot(x, z);
    if (d > 50 || d < 18 || Math.abs(d - 37) < 5) continue;
    let ok = Math.abs(x) > 6 && Math.abs(z) > 6;
    for (let a = -3; a <= 3 && ok; a++)
      for (let b = -3; b <= 3 && ok; b++)
        if (w.name(x + a, Y, z + b) !== 'grass_block' || !w.isAir(x + a, Y + 1, z + b) || !w.isAir(x + a, Y + 5, z + b))
          ok = false;
    if (!ok || spots.some(q => Math.hypot(q[0] - x, q[1] - z) < 6)) continue;
    spots.push([x, z]);
    if (r.chance(0.6)) poplar(w, x, Y + 1, z, r, r.pick(['yellow', 'orange', 'red']), r.int(6, 9));
    else oak(w, x, Y + 1, z, r, { h: r.int(4, 5), rad: 2.6 });
  }
  buildYards(w, MD);
  for (let x = -53; x <= 53; x++)
    for (let z = -53; z <= 53; z++)
      if (Math.hypot(x, z) < 53.5 && w.name(x, Y, z) === 'grass_block' && w.isAir(x, Y + 1, z)) {
        const q = hash3(x, 21, z);
        const p = hash3(x >> 2, 22, z >> 2);
        const id =
          q < 0.14
            ? 'short_grass'
            : p > 0.8 && q > 0.45 && q < 0.75
              ? ['poppy', 'cornflower', 'oxeye_daisy', 'dandelion', 'allium'][Math.floor(hash3(x >> 2, 23, z >> 2) * 5)]
              : null;
        if (id) t.set(x, 1, z, id);
      }
}

/** 桟橋。浜(z0)から南へ len マス、幅3。床の高さは浜の砂と同じ */
function pier(w, x, y, z0, len) {
  const s = new Site(w, x, y, z0);
  for (let b = 0; b < len; b++) {
    s.clear(-1, 1, b, 1, 4, b);
    for (let a = -1; a <= 1; a++) s.set(a, 0, b, a ? 'spruce_planks' : 'stripped_spruce_wood');
  }
  for (const b of [1, 4, len - 1])
    for (const a of [-1, 1])
      for (let k = 1; k < 24; k++) {
        const i = w.info(...s.at(a, -k, b));
        if (i.solid && i.full) break;
        s.log(a, -k, b, 'spruce_log');
      }
  for (const [a, b] of [
    [-1, len - 1],
    [1, len - 1],
    [-1, 1],
  ]) {
    s.set(a, 1, b, 'spruce_fence');
    s.lantern(a, 2, b);
  }
  s.barrel(1, 1, len - 3);
}

export function buildShrine(w, T, MD) {
  // 海辺の「はじまりの祠」
  const { x, z, y } = SHRINE,
    s = new Site(w, x, y, z),
    r = rng(31);
  s.clear(-10, 1, -10, 10, 14, 10);
  s.cyl(0, 0, 8.4, 0, 0, MIX.oldBrick);
  s.cyl(0, 0, 8.4, -3, -1, 'stone');
  s.cyl(0, 0, 5.4, 0, 0, 'polished_andesite', 4.2);
  s.cyl(0, 0, 2.3, 0, 0, 'calcite');
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4 + Math.PI / 8,
      X = Math.round(Math.cos(a) * 7),
      Z = Math.round(Math.sin(a) * 7),
      h = [6, 6, 3, 6, 5, 2, 6, 6][k];
    for (let j = 1; j <= h; j++) s.set(X, j, Z, j === 1 ? 'chiseled_stone_bricks' : MIX.oldBrick);
    if (h === 6) s.slab(X, 7, Z, 'stone_brick_slab');
    else s.set(X, h + 1, Z, 'moss_carpet');
    if (k % 2)
      for (let j = h; j > h - 2; j--)
        for (const [a2, b2, d] of [
          [1, 0, 'w'],
          [0, 1, 'n'],
          [-1, 0, 'e'],
          [0, -1, 's'],
        ])
          if (r.chance(0.4)) s.vine(X + a2, j, Z + b2, d);
  }
  s.box(-1, 1, 4, 1, 1, 5, 'polished_deepslate');
  s.set(0, 2, 5, 'chiseled_deepslate');
  s.campfire(0, 3, 5, true, true);
  s.set(-1, 2, 5, 'candle');
  s.set(1, 2, 5, P('candle', { candles: 2, lit: true }));
  s.set(-1, 2, 5, P('candle', { candles: 1, lit: true }));
  s.wallSign(0, 2, 4, 'n', '{灯火}は\n消えず');
  for (const [a, b] of [
    [-3, -7],
    [3, -7],
  ]) {
    s.box(a, 1, b, a, 2, b, 'stone_brick_wall');
    s.lantern(a, 3, b);
  }
  s.sign(4, 1, -9, 's', '§l￪ 北\n灯の街\nルーメン', 'oak');
  MD.start = { ...s.pt(0, 1, 1), yaw: 180 };
  MD.npcs.tomori = { ...s.pt(0, 1, -4), yaw: 0 };
  MD.warps.shrine = { ...s.pt(5, 1, 0), yaw: 90, name: 'はじまりの祠' };
  pier(w, x + 12, SEA + 1, z + 11, 8);
  buildHut(w, MD, x + 21, z + 3);
}

/** 桟橋の釣り人ゲンの小屋。街のハンナとは夫婦で、弁当をはさんだ手紙のやりとりが続いている */
function buildHut(w, MD, x, z) {
  const s = new Site(w, x, 64, z),
    R = new Room(MD, s, 'ゲンの小屋');
  timber(s, {
    w: 9,
    d: 7,
    h: 3,
    infill: 'spruce_planks',
    frame: 'stripped_spruce_log',
    roof: ROOF.spruce,
    chimney: 1,
    seed: 51,
  });
  R.bed('hut_bed', -3, 1, -4, 'n', 9).table(0, 1, -3).chair(-1, 1, -3, 'e');
  R.sit('hut_table', -1, 1, -3, 'e', 'eat', 'spoon').seat('hut_fire', 2, 1, -2, 'n', 'mend', 'cloth');
  s.barrel(-2, 1, -5)
    .set(-2, 2, -5, P('candle', { candles: 0, lit: true }))
    .barrel(3, 1, -1);
  R.shelf(0, 1, -5, 's').shelf(0, 2, -5, 's');
  s.wallSign(-1, 4, 1, 's', '§lゲン');
  R.spot('hut_front', 1, 0, 2, 's', 'gaze', 'rod');
  const p = new Room(MD, new Site(w, SHRINE.x + 12, SEA + 1, SHRINE.z + 11), '桟橋');
  p.spot('pier_fish', 0, 1, 6, 's', 'fish', 'rod').spot('pier_barrel', 0, 1, 5, 'e', 'work', 'cloth');
}

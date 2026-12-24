// 灯の街ルーメン と はじまりの祠
import { P, AIR } from './lib/world.mjs';
import { Site, MIX, M } from './kit.mjs';
import { TOWN, SHRINE, SEA } from './layout.mjs';
import { rng, hash3 } from './lib/noise.mjs';
import { poplar, oak } from './flora.mjs';
export const ROOF = {
  slate: { stairs: 'deepslate_tile_stairs', slab: 'deepslate_tile_slab', block: 'deepslate_tiles' },
  teal: { stairs: 'dark_prismarine_stairs', slab: 'dark_prismarine_slab', block: 'dark_prismarine' },
  spruce: { stairs: 'spruce_stairs', slab: 'spruce_slab', block: 'spruce_planks' },
  dark: { stairs: 'dark_oak_stairs', slab: 'dark_oak_slab', block: 'dark_oak_planks' },
  brick: { stairs: 'brick_stairs', slab: 'brick_slab', block: 'brick_block' },
  copper: {
    stairs: 'waxed_oxidized_cut_copper_stairs',
    slab: 'waxed_oxidized_cut_copper_slab',
    block: 'waxed_oxidized_cut_copper',
  },
  black: {
    stairs: 'polished_blackstone_brick_stairs',
    slab: 'polished_blackstone_brick_slab',
    block: 'polished_blackstone_bricks',
  },
  sand: { stairs: 'smooth_sandstone_stairs', slab: 'smooth_sandstone_slab', block: 'smooth_sandstone' },
};
/** 木組みの家。正面=+z。x:-hw..hw, z:0..-(d-1)。戻り値に室内情報 */
export function timber(
  s,
  {
    w = 9,
    d = 8,
    h = 4,
    floors = 1,
    frame = 'dark_oak_log',
    infill = 'white_terracotta',
    base = MIX.cobble,
    roof = ROOF.slate,
    ridge = 'x',
    door = 'spruce_door',
    shutter = 'spruce_trapdoor',
    floor = 'spruce_planks',
    open = false,
    jetty = 0,
    chimney = 0,
    seed = 1,
  } = {},
) {
  const hw = w >> 1,
    b = -(d - 1),
    r = rng(seed * 7919 + 13);
  s.footing(-hw, b, hw, 0, 0, base);
  s.box(-hw + 1, 0, b + 1, hw - 1, 0, -1, floor);
  let y = 1,
    fz = 0;
  for (let f = 0; f < floors; f++) {
    const z1 = fz;
    const top = y + h;
    s.clear(-hw, y, b, hw, top, z1);
    s.walls(-hw, y, b, hw, top - 1, z1, f === 0 ? (X, Y, Z) => (Y === s.oy + 1 ? 'stone_bricks' : infill) : infill);
    for (const x of [-hw, hw]) for (const z of [b, z1]) s.beam(x, y, z, x, top - 1, z, frame);
    const px = [];
    for (let x = -hw + 4; x <= hw - 4; x += 4) px.push(x);
    for (const x of px) s.beam(x, y, b, x, top - 1, b, frame);
    if (f > 0 || !open) for (const x of [-2, 2]) if (hw > 3) s.beam(x, y, z1, x, top - 1, z1, frame);
    s.beam(-hw, top, z1, hw, top, z1, frame);
    s.beam(-hw, top, b, hw, top, b, frame);
    s.beam(-hw, top, b + 1, -hw, top, z1 - 1, frame);
    s.beam(hw, top, b + 1, hw, top, z1 - 1, frame);
    s.box(-hw + 1, top, b + 1, hw - 1, top, z1 - 1, floor);
    const win = (x, z, side) => {
      for (let k = 1; k <= 2; k++) s.set(x, y + k, z, 'glass_pane');
      const o = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[side],
        t = side === 'n' || side === 's' ? [1, 0] : [0, 1],
        op = { n: 's', s: 'n', e: 'w', w: 'e' }[side];
      for (const q of [-1, 1])
        for (let k = 1; k <= 2; k++)
          if (s.isAir(x + o[0] + t[0] * q, y + k, z + o[1] + t[1] * q))
            s.trap(x + o[0] + t[0] * q, y + k, z + o[1] + t[1] * q, shutter, op);
      if (f === 0 && s.isAir(x + o[0], y, z + o[1]))
        s.set(x + o[0], y, z + o[1], P('azalea_leaves_flowered', { persistent_bit: true }));
    };
    if (!(open && f === 0)) {
      if (hw >= 4) for (const x of [-(hw - 1) + (hw > 4 ? 1 : 0), hw - 1 - (hw > 4 ? 1 : 0)]) win(x, z1, 's');
      if (f > 0) win(0, z1, 's');
    }
    for (const z of d > 9 ? [b + 3, z1 - 3] : [Math.round((b + z1) / 2)]) {
      win(-hw, z, 'w');
      win(hw, z, 'e');
    }
    if (hw >= 4) for (const x of [-2, 2]) win(x, b, 'n');
    s.hang(0, top - 1, Math.round((b + z1) / 2), h > 4 ? 1 : 0);
    y = top + 1;
    if (f + 1 < floors && jetty) {
      fz += jetty;
      for (const x of [-hw, hw, ...(open ? [] : [-2, 2])]) s.stair(x, top - 1, fz, 'dark_oak_stairs', 'n', true);
      s.box(-hw, top, fz, hw, top, fz, floor);
    }
  }
  if (!open) {
    s.door(0, 1, 0, door, 's');
    s.stair(0, 0, 1, 'stone_brick_stairs', 'n');
    for (const x of [-1, 1])
      (s.put(x, 3, 1, P('lantern', { hanging: false })), s.trap(x, 2, 1, shutter, 'n', { open: false, up: true }));
  }
  const ry = y - 1;
  s.gable(-hw, b, hw, fz, ry, { ...roof, wall: infill, ridge, window: 'glass_pane' });
  if (chimney) {
    const cx = chimney > 0 ? hw - 2 : -hw + 2,
      cz = b + 1,
      top = ry + ((ridge === 'x' ? d : w) >> 1) + 2;
    for (let k = 1; k <= top; k++) s.set(cx, k, cz, 'brick_block');
    s.campfire(cx, top + 1, cz);
    for (const [a, c, sd] of [
      [1, 0, 'w'],
      [-1, 0, 'e'],
      [0, 1, 'n'],
      [0, -1, 's'],
    ])
      s.trap(cx + a, top + 1, cz + c, shutter, sd);
    s.set(cx, 1, cz, 'brick_block');
    s.set(cx, 1, cz + 1, P('campfire', { extinguished: false }));
    s.set(cx, 2, cz + 1, AIR);
  }
  return { hw, b, h, fz, r, roofY: ry };
}
/** 家具をざっと配置 */
export function furnish(s, o, kind = 'home') {
  const { hw, b } = o;
  const y = 1;
  if (kind === 'home') {
    s.bed(-hw + 1, y, b + 2, 'n', 11);
    s.set(-hw + 2, y, b + 1, 'bookshelf');
    s.barrel(-hw + 1, y, -1);
    s.set(hw - 1, y, -1, 'crafting_table');
    s.set(hw - 1, y, -2, P('spruce_fence'));
    s.set(hw - 1, y + 1, -2, P('brown_carpet'));
    s.stair(hw - 1, y, -3, 'spruce_stairs', 'n');
    s.box(-1, y, -3, 1, y, -4, 'red_carpet');
  }
}
/** 露店風の商店(正面が開いている) */
export function shop(s, o, stripe, accent) {
  const { hw } = o;
  s.box(-hw + 1, 1, -1, hw - 1, 1, -1, 'spruce_planks');
  for (let x = -hw + 1; x < hw; x++) s.trap(x, 1, 0, 'spruce_trapdoor', 'n');
  s.clear(-hw + 1, 2, 0, hw - 1, 4, 0);
  for (let x = -hw; x <= hw; x++) {
    const c = x & 1 ? stripe : 'white_wool';
    s.set(x, 4, 1, c);
    s.set(x, 4, 2, c);
    if (s.isAir(x, 3, 3)) s.set(x, 3, 3, c);
  }
  for (const x of [-hw, hw]) {
    s.set(x, 1, 3, 'spruce_fence');
    s.set(x, 2, 3, 'spruce_fence');
  }
  s.lantern(-hw + 1, 3, 2, true);
  s.lantern(hw - 1, 3, 2, true);
  s.set(-hw + 1, 2, -1, accent[0]);
  s.set(hw - 1, 2, -1, accent[1]);
}
export function lamp(s, x, z, y = 0) {
  s.set(x, y + 1, z, 'polished_andesite');
  s.set(x, y + 2, z, 'stone_brick_wall');
  s.set(x, y + 3, z, 'spruce_fence');
  s.set(x, y + 4, z, 'spruce_fence');
  s.set(x, y + 5, z, 'spruce_planks');
  for (const [a, c, d] of [
    [1, 0, 'w'],
    [-1, 0, 'e'],
    [0, 1, 'n'],
    [0, -1, 's'],
  ]) {
    s.trap(x + a, y + 5, z + c, 'spruce_trapdoor', d, { open: false, up: false });
    s.lantern(x + a, y + 4, z + c, true);
  }
  s.slab(x, y + 6, z, 'spruce_slab');
}

/** 畑の作物(自作ブロック)。段階は本体の作物と同じ 0〜7 */
export const crop = (name, growth) =>
  P('aster:crop', {
    'aster:kind':
      name === 'wheat'
        ? Math.max(0, growth - 4)
        : name === 'beetroot'
          ? 8
          : (name === 'carrots' ? 4 : 6) + (growth > 6 ? 1 : 0),
  });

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
    MD.npcs['guard_' + ['s', 'w', 'n', 'e'][q]] = { ...g.pt(-3, 1, 6), yaw: g.yaw('s') };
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
  // 建物: [x,z,rot,オプション]
  const S = (x, z, rot) => new Site(w, x, Y, z, rot);
  const npc = (id, s, x, y, z, dir = 's') => {
    MD.npcs[id] = { ...s.pt(x, y, z), yaw: s.yaw(dir) };
  };
  {
    const s = S(-6, -27, 3),
      o = timber(s, {
        w: 15,
        d: 13,
        h: 5,
        floors: 2,
        infill: 'calcite',
        frame: 'dark_oak_log',
        roof: ROOF.teal,
        ridge: 'x',
        jetty: 1,
        chimney: 1,
        seed: 3,
      });
    s.box(-3, 1, -4, 3, 1, -10, 'blue_carpet');
    s.set(0, 1, -11, 'lectern');
    s.box(-6, 1, -12 + 1, -2, 3, -11, 'bookshelf');
    s.box(2, 1, -11, 3, 3, -11, 'bookshelf');
    s.wallSign(-1, 4, 1, 's', '§l長老の館');
    npc('elder', s, 2, 1, 2);
    s.flagpole(-4, 1, 3, 's', 4, [['flo', 11]]);
    s.flagpole(4, 1, 3, 's', 4, [['flo', 11]]);
  }
  {
    const s = S(6, -28, 1),
      o = timber(s, {
        w: 17,
        d: 15,
        h: 5,
        floors: 2,
        infill: 'birch_planks',
        frame: 'stripped_dark_oak_log',
        base: MIX.brick,
        roof: ROOF.brick,
        chimney: -1,
        jetty: 1,
        seed: 4,
        open: false,
      });
    s.box(-4, 1, -9, 4, 1, -9, 'spruce_planks');
    s.box(-4, 2, -9, 4, 2, -9, 'dark_oak_slab');
    for (const x of [-4, 4]) s.set(x, 2, -9, 'dark_oak_planks');
    s.set(-4, 3, -9, 'lantern');
    s.set(4, 3, -9, 'lantern');
    npc('guild', s, 0, 1, -10);
    for (const x of [-6, -3, 3, 6]) {
      s.set(x, 1, -4, 'spruce_fence');
      s.set(x, 2, -4, 'spruce_pressure_plate');
      s.stair(x, 1, -5, 'spruce_stairs', 'n');
      s.stair(x, 1, -3, 'spruce_stairs', 's');
    }
    s.box(-7, 1, -13, 7, 1, -13, 'barrel');
    s.box(-7, 2, -13, 7, 4, -13, 'bookshelf');
    s.clear(-1, 2, -13, 1, 4, -13);
    s.banner(0, 4, -13, 's', 1, [['cr', 15]]);
    s.wallSign(-1, 4, 1, 's', '§l冒険者ギルド');
    s.box(5, 2, 2, 7, 3, 2, 'dark_oak_planks');
    s.box(5, 1, 2, 5, 1, 2, 'dark_oak_fence');
    s.box(7, 1, 2, 7, 1, 2, 'dark_oak_fence');
    s.wallSign(5, 3, 3, 's', '§l依頼\n§r魔物討伐');
    s.wallSign(6, 3, 3, 's', '§l依頼\n§r素材回収');
    s.wallSign(7, 3, 3, 's', '§l受付は\n中へどうぞ');
  }
  {
    const s = S(37, -6, 0),
      o = timber(s, {
        w: 17,
        d: 13,
        h: 4,
        floors: 2,
        infill: 'white_terracotta',
        roof: ROOF.spruce,
        frame: 'spruce_log',
        chimney: 1,
        jetty: 1,
        seed: 5,
      });
    s.box(-2, 1, -7, 2, 1, -7, 'spruce_planks');
    npc('inn', s, 0, 1, -8);
    for (const x of [-7, -5]) s.bed(x, 1, -10, 'n', 14);
    s.wallSign(-1, 4, 1, 's', '§l宿屋\n§rひだまり亭');
    s.box(4, 1, -4, 6, 1, -4, P('spruce_slab', { half: 'top' }));
    s.set(5, 2, -4, 'candle');
    s.barrel(7, 1, -8);
    s.barrel(7, 2, -8);
    s.barrel(7, 1, -9);
  }
  {
    const s = S(24, 6, 2),
      o = timber(s, {
        w: 13,
        d: 10,
        h: 5,
        infill: MIX.brick,
        base: MIX.brick,
        frame: 'spruce_log',
        roof: ROOF.slate,
        open: true,
        chimney: 1,
        seed: 6,
      });
    shop(s, o, 'red_wool', ['anvil', 'lantern']);
    npc('smith', s, 0, 1, -2);
    s.box(-5, 1, -8, -3, 3, -8, 'brick_block');
    s.set(-4, 1, -7, P('blast_furnace', { cardinal: 'north' }));
    s.set(-5, 1, -7, 'lava');
    s.box(-6, 1, -7, -6, 1, -7, 'stone_bricks');
    s.set(-5, 1, -6, 'polished_blackstone_wall');
    s.set(-2, 1, -5, 'smithing_table');
    s.set(2, 1, -5, 'grindstone');
    s.set(4, 1, -8, 'cauldron');
    s.wallSign(0, 5, 1, 's', '§l鍛冶屋 ガンド');
  }
  {
    const s = S(41, 6, 2),
      o = timber(s, { w: 11, d: 9, h: 4, infill: 'light_gray_terracotta', roof: ROOF.slate, open: true, seed: 7 });
    shop(s, o, 'light_blue_wool', ['chiseled_stone_bricks', 'lantern']);
    npc('armorer', s, 0, 1, -2);
    s.box(-4, 1, -7, 4, 1, -7, 'barrel');
    s.set(-3, 1, -5, 'loom');
    s.wallSign(0, 5, 1, 's', '§l防具屋 リゼ');
  }
  {
    const s = S(6, 25, 1),
      o = timber(s, {
        w: 11,
        d: 9,
        h: 4,
        infill: 'yellow_terracotta',
        roof: ROOF.brick,
        open: true,
        frame: 'oak_log',
        seed: 8,
        chimney: -1,
      });
    shop(s, o, 'green_wool', ['lit_pumpkin', 'lantern']);
    npc('item', s, 0, 1, -2);
    s.box(-3, 1, -7, 4, 2, -7, 'barrel');
    s.set(3, 1, -5, 'brewing_stand');
    s.wallSign(0, 5, 1, 's', '§l道具屋 ポポ');
  }
  // 導きの神殿
  {
    const s = S(-6, 26, 3);
    s.footing(-9, -17, 9, 0, 0, MIX.brick);
    s.box(-9, 0, -17, 9, 0, 0, 'polished_andesite');
    s.box(-8, 1, -16, 8, 1, -1, 'smooth_quartz');
    s.box(-3, 1, 0, 3, 1, 0, 'polished_andesite');
    for (let x = -3; x <= 3; x++) {
      s.stair(x, 1, 0, 'smooth_quartz_stairs', 'n');
      s.stair(x, 0, 1, 'stone_brick_stairs', 'n');
    }
    for (const x of [-8, -4, 4, 8])
      for (const z of [-1, -16])
        for (let y = 2; y <= 8; y++) s.set(x, y, z, y === 2 || y === 8 ? 'chiseled_quartz_block' : 'quartz_pillar');
    for (const z of [-6, -11])
      for (const x of [-8, 8])
        for (let y = 2; y <= 8; y++) s.set(x, y, z, y === 2 || y === 8 ? 'chiseled_quartz_block' : 'quartz_pillar');
    s.box(-6, 2, -16, 6, 8, -16, 'calcite');
    s.box(-8, 9, -16, 8, 9, -1, 'smooth_quartz');
    s.gable(-8, -16, 8, -1, 10, { ...ROOF.copper, wall: 'calcite', ridge: 'z' });
    s.box(-1, 2, -14, 1, 2, -2, 'light_blue_carpet');
    s.box(-2, 2, -15, 2, 2, -14, 'chiseled_quartz_block');
    s.set(0, 3, -14, 'enchanting_table');
    s.set(-2, 3, -14, 'soul_lantern');
    s.set(2, 3, -14, 'soul_lantern');
    for (const x of [-4, 0, 4]) s.box(x - 1, 4, -16, x + 1, 7, -16, x ? 'blue_stained_glass' : 'yellow_stained_glass');
    for (const [x, z] of [
      [-5, -5],
      [5, -5],
      [-5, -11],
      [5, -11],
    ])
      s.hang(x, 8, z, 2);
    npc('class', s, 0, 2, -11);
    s.wallSign(-4, 4, 0, 's', '§l導きの神殿\n§r職業の祭壇');
    s.wallSign(4, 4, 0, 's', '§l導きの神殿\n§r職業の祭壇');
  }
  // 星読みの塔
  {
    const c = [-15, -46];
    t.cyl(c[0], c[1], 6.3, -3, 0, MIX.brick);
    t.cyl(c[0], c[1], 5.4, 1, 21, (x, y, z) => ((y - Y) % 7 === 0 ? 'polished_deepslate' : 'calcite'));
    t.cyl(c[0], c[1], 4.3, 1, 21, AIR);
    for (const y of [7, 14]) t.cyl(c[0], c[1], 4.3, y, y, 'spruce_planks');
    t.cyl(c[0], c[1], 6.4, 21, 21, 'polished_deepslate');
    t.cyl(c[0], c[1], 6.4, 22, 22, 'polished_deepslate_wall', 5.6);
    t.cyl(c[0], c[1], 5, 22, 25, 'tinted_glass', 4);
    t.cone(c[0], c[1], 5.6, 26, 9, 'deepslate_tiles', 'gold_block');
    t.set(c[0], 22, c[1], 'sea_lantern');
    for (let y = 1; y <= 21; y++) t.ladder(c[0] + 3, y, c[1] + 3, 's');
    t.clear(c[0] + 3, 22, c[1] + 3, c[0] + 3, 23, c[1] + 3);
    for (const y of [8, 15]) t.set(c[0] - 3, y, c[1] + 2, 'lantern');
    for (const y of [3, 4, 10, 11, 17, 18])
      for (const [a, b] of [
        [0, 5],
        [0, -5],
        [-5, 0],
      ])
        t.set(c[0] + a, y, c[1] + b, 'glass_pane');
    const s = S(c[0] + 5, c[1], 3);
    s.clear(0, 1, -1, 0, 2, 1);
    s.door(0, 1, 0, 'dark_oak_door', 's');
    s.box(0, 1, -0, 0, 1, 0, s.get(0, 1, 0));
    for (const x of [-1, 1]) {
      s.box(x, 1, 0, x, 2, 0, 'calcite');
    }
    s.wallSign(-1, 3, 1, 's', '§l星読みの塔');
    t.set(c[0] - 3, 1, c[1], 'cartography_table');
    t.box(c[0] - 2, 1, c[1] - 4, c[0] + 2, 3, c[1] - 4, 'bookshelf');
    npc('astro', s, 2, 1, 3);
  }
  // 図書館
  {
    const s = S(6, -46, 1),
      o = timber(s, { w: 11, d: 10, h: 4, floors: 1, infill: 'calcite', roof: ROOF.dark, seed: 10 });
    s.box(-4, 1, -8, 4, 3, -8, 'bookshelf');
    s.box(-4, 1, -7, -4, 3, -4, 'bookshelf');
    s.set(2, 1, -4, 'lectern');
    s.wallSign(-1, 4, 1, 's', '§l小さな図書館');
    npc('library', s, 2, 1, 2);
  }
  // 民家と畑
  const homes = [
    [-27, -6, 0, { w: 9, d: 9, floors: 1, infill: 'white_terracotta', roof: ROOF.brick, chimney: 1, seed: 21 }],
    [
      -42,
      -7,
      0,
      {
        w: 9,
        d: 9,
        floors: 2,
        jetty: 1,
        infill: 'light_gray_terracotta',
        roof: ROOF.dark,
        frame: 'spruce_log',
        seed: 22,
      },
    ],
    [-24, 6, 2, { w: 9, d: 8, floors: 2, jetty: 1, infill: 'calcite', roof: ROOF.slate, chimney: -1, seed: 23 }],
    [-41, 7, 2, { w: 11, d: 9, infill: 'birch_planks', frame: 'oak_log', roof: ROOF.spruce, chimney: 1, seed: 24 }],
    [6, 45, 1, { w: 9, d: 9, floors: 1, infill: 'white_terracotta', roof: ROOF.slate, chimney: 1, seed: 25 }],
    [-6, 45, 3, { w: 9, d: 9, floors: 2, jetty: 1, infill: 'yellow_terracotta', roof: ROOF.dark, seed: 26 }],
    [24, 27, 0, { w: 9, d: 8, infill: 'calcite', roof: ROOF.spruce, frame: 'spruce_log', chimney: -1, seed: 27 }],
    [28, -29, 2, { w: 9, d: 9, floors: 1, infill: 'white_terracotta', roof: ROOF.teal, seed: 28 }],
  ];
  for (const [x, z, rot, o] of homes) {
    const s = S(x, z, rot);
    furnish(s, timber(s, o));
  }
  {
    for (let x = -46; x <= -34; x++)
      for (let z = 22; z <= 31; z++) {
        if (Math.hypot(x, z) > 52) continue;
        const e = x === -46 || x === -34 || z === 22 || z === 31;
        if (e) {
          if (!(z === 22 && x === -40)) t.set(x, 1, z, 'spruce_fence');
          else t.card(x, 1, z, 'spruce_fence_gate', 's');
          continue;
        }
        if (x === -40) {
          t.set(x, 0, z, 'water');
          continue;
        }
        t.set(x, 0, z, 'aster:field');
        t.set(x, 1, z, crop(z % 4 < 2 ? 'wheat' : z % 8 < 5 ? 'carrots' : 'potatoes', r.int(4, 7)));
      }
    t.box(-32, 1, 24, -31, 2, 25, 'hay_block');
    t.set(-32, 3, 24, 'hay_block');
    t.set(-33, 1, 28, 'composter');
    t.set(-40, 1, 26, 'spruce_fence');
    t.set(-40, 2, 26, P('carved_pumpkin', { cardinal: 'south' }));
    MD.npcs.farmer = { x: -37.5, y: Y + 1, z: 20.5, yaw: 0 };
  }
  // 井戸・ベンチ・灯り・緑
  {
    const s = S(20, 14, 0);
  }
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
  for (const [x, z] of [
    [-5, 17],
    [5, 17],
    [-5, -17],
    [5, -17],
    [17, 5],
    [17, -5],
    [-17, 5],
    [-17, -5],
    [5, 34],
    [-5, 35],
    [-5, -37],
    [5, -38],
    [33, 4],
    [-33, 4],
    [-34, -4],
    [48, 5],
    [-49, 5],
    [49, -5],
    [-50, -5],
    [5, 51],
    [-5, 51],
    [5, -51],
    [-5, -51],
  ])
    lamp(t, x, z);
  for (const [x, z, d] of [
    [-11, -4, 'w'],
    [-11, 4, 'w'],
    [11, -4, 'e'],
    [11, 4, 'e'],
    [-4, 11, 's'],
    [4, 11, 's'],
    [-4, -11, 'n'],
    [4, -11, 'n'],
  ]) {
    const sd = d === 'w' || d === 'e';
    for (const k of [0, 1]) t.stair(x + (sd ? 0 : k), 1, z + (sd ? k : 0), 'spruce_stairs', d);
  }
  MD.npcs.kid = { x: 7.5, y: Y + 1, z: 12.5, yaw: 150 };
  MD.npcs.oldman = { x: -11.5, y: Y + 1, z: 2.5, yaw: -90 };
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
  s.wallSign(0, 2, 4, 'n', '灯火は\n消えず');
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
  MD.npcs.fisher = { x: x + 12.5, y: SEA + 2, z: z + 17.5, yaw: 0 };
}

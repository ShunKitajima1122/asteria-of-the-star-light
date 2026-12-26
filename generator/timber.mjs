// 木組みの家と店の形、街灯、作物
import { P, AIR } from './lib/world.mjs';
import { MIX } from './kit.mjs';
import { rng } from './lib/noise.mjs';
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
/** 暖炉。煙突の根元をくりぬいて火を入れ、左右をれんがで囲い、手前に鉄の柵を立てる。
 *  幅3・奥行き2マス(cx-1〜cx+1, cz〜cz+1)を使うので、ここに家具を置かない(audit.mjs が、火の四方と上がふさがっているかを調べる) */
function hearth(s, cx, cz) {
  s.box(cx - 1, 0, cz, cx + 1, 0, cz + 1, 'brick_block');
  s.box(cx - 1, 1, cz, cx + 1, 1, cz + 1, 'brick_block');
  s.set(cx, 1, cz, P('campfire', { extinguished: false }));
  s.set(cx, 1, cz + 1, 'iron_bars');
  // 煙突へ向かってすぼまる肩
  s.stair(cx - 1, 2, cz, 'brick_stairs', 'e').stair(cx + 1, 2, cz, 'brick_stairs', 'w');
}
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
    hearth(s, cx, cz);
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
/** 露店風の商店(正面が開いている)。カウンターの右はしは、店主が出入りする戸 */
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
  s.set(hw - 2, 2, -1, accent[1]);
  s.card(hw - 1, 1, -1, 'spruce_fence_gate', 's');
  s.set(hw - 1, 1, 0, AIR);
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

/** 洗濯ひも(自作ブロック)。axis は 'x' か 'z'、hang は下がる物の番号(art/icons.mjs の LINE) */
export const line = (axis, hang) => P('aster:line', { 'aster:axis': axis === 'x' ? 0 : 1, 'aster:hang': hang });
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

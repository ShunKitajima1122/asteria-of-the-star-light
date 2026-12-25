// ブロックの形と色。絵を描く world.mjs のための、おおよその見た目
//   本体の画像は再配布できないので、面ごとの平均の色だけを block-colors.json に控えてある
//   書き方: "上 下 横 正面"。1つしかなければ全部の面が同じ。それぞれ「色,明るさのばらつき,絵のある割合」
import { readJson, ROOT } from '../lib/files.mjs';
import { BLOCKS } from '../../generator/art/icons.mjs';
const COLORS = readJson(ROOT + '/tools/preview/block-colors.json');
/** 自作のブロック */
Object.assign(COLORS, {
  'aster:field': `4a3020,12,1 866043,22,1 866043,22,1`,
  'aster:crop': '9aa04a,28,0.5',
  'aster:seal': '3a2a66,30,1',
  'aster:bridge': 'f2dc8c,20,1',
  'aster:unlit_lantern': '505664,16,1',
});
/** 面の番号: 0=下 1=上 2=北 3=南 4=西 5=東 */
const FACE = { north: 2, south: 3, west: 4, east: 5 };
export const KIND = { air: 0, cube: 1, holes: 2, boxes: 3, cross: 4, water: 5 };

const hash = (s, a, b) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (a * 374761393 + b * 668265263), 1274126177);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};
/** 平均の色から、16×16の絵を作る */
function paint(name, spec) {
  const [hex, dev, cover] = spec.split(','),
    rgb = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16)),
    d = new Uint8Array(1024),
    glass = /glass/.test(name),
    plant = +cover < 0.75 && !/leaves|glass/.test(name);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const k = (y * 16 + x) * 4,
        l = (hash(name, x, y) - 0.5) * 2.4 * dev;
      for (let c = 0; c < 3; c++) d[k + c] = Math.max(0, Math.min(255, rgb[c] + l));
      const on = glass
        ? +cover > 0.9 || x === 0 || y === 0 || x === 15 || y === 15
        : hash(name + '#', x, plant ? y >> 2 : y) < +cover * (plant ? 1.2 : 1);
      d[k + 3] = on ? 255 : 0;
    }
  return d;
}
const TINT = n =>
  /^(grass_block|short_grass|tall_grass|fern|large_fern|bush)$/.test(n)
    ? 1
    : /^(oak|jungle|acacia|dark_oak|mangrove)_leaves|^vine$/.test(n)
      ? 2
      : ({ spruce_leaves: 3, birch_leaves: 4, waterlily: 5 }[n] ?? 0);
const LIGHT = {
  sea_lantern: 15,
  glowstone: 15,
  lantern: 15,
  torch: 14,
  campfire: 15,
  shroomlight: 15,
  lava: 15,
  flowing_lava: 15,
  end_rod: 14,
  soul_lantern: 10,
  soul_torch: 10,
  soul_campfire: 10,
  lit_pumpkin: 15,
  crying_obsidian: 10,
  magma: 3,
  glow_lichen: 7,
  ochre_froglight: 15,
  verdant_froglight: 15,
  pearlescent_froglight: 15,
  beacon: 15,
  fire: 15,
  soul_fire: 10,
  copper_lantern: 15,
  copper_torch: 14,
  amethyst_cluster: 5,
  firefly_bush: 2,
  redstone_torch: 7,
  enchanting_table: 7,
  conduit: 15,
  lit_furnace: 13,
  lit_blast_furnace: 13,
  lit_smoker: 13,
};
const PLANTS =
  /short_grass|tall_grass|fern|dandelion|poppy|orchid|allium|bluet|tulip|daisy|cornflower|lily_of|wither_rose|sunflower|lilac|rose_bush|peony|deadbush|dry_grass|bush$|wildflowers|torchflower|pitcher|eyeblossom|cactus_flower|wheat|carrots|potatoes|beetroot|^brown_mushroom$|^red_mushroom$|roots$|sprouts|fungus$|sapling|reeds|fire$|seagrass|kelp|vines|moss_hang|hanging_moss|spore_blossom|coral|propagule|resin_clump|sculk_vein|pointed_dripstone|amethyst_(cluster|bud)|^bamboo$|^aster:crop$/;
/** 16分の1ブロック単位の箱 */
const box = (...v) => v.map(n => n / 16);

/** 立方体でないブロックの箱。立方体なら null */
function boxesOf(n, s) {
  const turn = s['minecraft:cardinal_direction'],
    joined = k => s['minecraft:connection_' + k];
  if (/slab$/.test(n) && !/double/.test(n))
    return [s['minecraft:vertical_half'] === 'top' ? box(0, 8, 0, 16, 16, 16) : box(0, 0, 0, 16, 8, 16)];
  if (/stairs$/.test(n)) {
    // 段の高いほう [x0, z0, x1, z1]。向き 0=東 1=西 2=南 3=北
    const half = [
        [8, 0, 16, 16],
        [0, 0, 8, 16],
        [0, 8, 16, 16],
        [0, 0, 16, 8],
      ],
      d = s.weirdo_direction,
      up = s.upside_down_bit,
      [y0, y1] = up ? [0, 8] : [8, 16],
      high = ([a, b, c, e]) => box(a, y0, b, c, y1, e),
      corner = s['minecraft:corner'] ?? 'none',
      side = half[[3, 2, 0, 1][d] ^ (corner.endsWith('left') ? 0 : 1)],
      main = half[d],
      out = [box(0, up ? 8 : 0, 0, 16, up ? 16 : 8, 16)];
    if (corner.startsWith('outer'))
      out.push(
        high([
          Math.max(main[0], side[0]),
          Math.max(main[1], side[1]),
          Math.min(main[2], side[2]),
          Math.min(main[3], side[3]),
        ]),
      );
    else out.push(high(main));
    if (corner.startsWith('inner')) out.push(high(side));
    return out;
  }
  if (/fence$/.test(n)) {
    const out = [box(6, 0, 6, 10, 16, 10)];
    for (const [k, a, b, c, d] of [
      ['north', 7, 0, 9, 6],
      ['south', 7, 10, 9, 16],
      ['west', 0, 7, 6, 9],
      ['east', 10, 7, 16, 9],
    ])
      if (joined(k)) out.push(box(a, 6, b, c, 9, d), box(a, 12, b, c, 15, d));
    return out;
  }
  if (/pane$|_bars$/.test(n)) {
    const out = [box(7, 0, 7, 9, 16, 9)];
    for (const [k, a, b, c, d] of [
      ['north', 7, 0, 9, 7],
      ['south', 7, 9, 9, 16],
      ['west', 0, 7, 7, 9],
      ['east', 9, 7, 16, 9],
    ])
      if (joined(k)) out.push(box(a, 0, b, c, 16, d));
    return out;
  }
  if (/_wall$/.test(n)) {
    const out = s.wall_post_bit ? [box(4, 0, 4, 12, 16, 12)] : [];
    for (const [k, a, b, c, d] of [
      ['north', 5, 0, 11, 8],
      ['south', 5, 8, 11, 16],
      ['west', 0, 5, 8, 11],
      ['east', 8, 5, 16, 11],
    ]) {
      const h = s['wall_connection_type_' + k];
      if (h && h !== 'none') out.push(box(a, 0, b, c, h === 'tall' ? 16 : 14, d));
    }
    return out;
  }
  if (/fence_gate$/.test(n)) return [/north|south/.test(turn) ? box(0, 5, 7, 16, 16, 9) : box(7, 5, 0, 9, 16, 16)];
  if (/trapdoor$/.test(n)) {
    if (s.open_bit)
      return [
        [box(0, 0, 0, 3, 16, 16), box(13, 0, 0, 16, 16, 16), box(0, 0, 0, 16, 16, 3), box(0, 0, 13, 16, 16, 16)][
          s.direction
        ],
      ];
    return [s.upside_down_bit ? box(0, 13, 0, 16, 16, 16) : box(0, 0, 0, 16, 3, 16)];
  }
  if (/door$/.test(n)) {
    const d = { south: 0, west: 1, north: 2, east: 3 }[turn] ?? 0;
    return [
      [box(0, 0, 0, 3, 16, 16), box(0, 0, 0, 16, 16, 3), box(13, 0, 0, 16, 16, 16), box(0, 0, 13, 16, 16, 16)][
        s.open_bit ? (d + (s.door_hinge_bit ? 3 : 1)) & 3 : d
      ],
    ];
  }
  if (/carpet$/.test(n) || n === 'leaf_litter' || n === 'pink_petals') return [box(0, 0, 0, 16, 1, 16)];
  if (n === 'waterlily') return [box(1, 0, 1, 15, 0.5, 15)];
  if (n === 'snow_layer') return [box(0, 0, 0, 16, 2 * (s.height + 1), 16)];
  if (/grass_path|farmland|^aster:field$/.test(n)) return [box(0, 0, 0, 16, 15, 16)];
  if (/pressure_plate/.test(n)) return [box(1, 0, 1, 15, 1, 15)];
  if (/torch$/.test(n)) {
    const o = { west: [-5, 0], east: [5, 0], north: [0, -5], south: [0, 5] }[s.torch_facing_direction];
    return [o ? box(7 + o[0], 3, 7 + o[1], 9 + o[0], 13, 9 + o[1]) : box(7, 0, 7, 9, 10, 9)];
  }
  if (/lantern$/.test(n) && !/sea_/.test(n))
    return [s.hanging || n === 'aster:unlit_lantern' ? box(5, 1, 5, 11, 8, 11) : box(5, 0, 5, 11, 7, 11)];
  if (/chain$|^lightning_rod|end_rod/.test(n)) {
    const a = s.pillar_axis ?? ['y', 'y', 'z', 'z', 'x', 'x'][s.facing_direction] ?? 'y';
    return [a === 'x' ? box(0, 7, 7, 16, 9, 9) : a === 'z' ? box(7, 7, 0, 9, 9, 16) : box(7, 0, 7, 9, 16, 9)];
  }
  if (/chest$/.test(n)) return [box(1, 0, 1, 15, 14, 15)];
  if (n === 'bed') return [box(0, 3, 0, 16, 9, 16)];
  if (/campfire$/.test(n)) return [box(0, 0, 0, 16, 7, 16)];
  if (n === 'cactus') return [box(1, 0, 1, 15, 16, 15)];
  if (/candle$/.test(n)) return [box(6, 0, 6, 10, 6, 10)];
  if (n === 'flower_pot') return [box(5, 0, 5, 11, 6, 11)];
  if (/anvil$/.test(n)) return [box(2, 0, 2, 14, 4, 14), box(4, 4, 4, 12, 10, 12), box(3, 10, 0, 13, 16, 16)];
  if (n === 'vine') {
    const b = s.vine_direction_bits,
      out = [box(0, 0, 15, 16, 16, 16), box(0, 0, 0, 1, 16, 16), box(0, 0, 0, 16, 16, 1), box(15, 0, 0, 16, 16, 16)];
    return b ? out.filter((_, i) => (b >> i) & 1) : [box(0, 15, 0, 16, 16, 16)];
  }
  if (/ladder|wall_sign|wall_banner/.test(n))
    return [
      {
        2: box(0, 0, 14, 16, 16, 16),
        3: box(0, 0, 0, 16, 16, 2),
        4: box(14, 0, 0, 16, 16, 16),
        5: box(0, 0, 0, 2, 16, 16),
      }[s.facing_direction] ?? box(0, 0, 0, 16, 1, 16),
    ];
  if (n === 'glow_lichen') return [box(0, 0, 0, 16, 0.4, 16)];
  if (/standing_sign|standing_banner|hanging_sign/.test(n)) return [box(7, 0, 7, 9, 8, 9), box(1, 8, 7, 15, 16, 9)];
  if (
    /decorated_pot|lectern|enchanting|stonecutter|cauldron|composter|bell|grindstone|brewing|hopper|skull|head$|conduit/.test(
      n,
    )
  )
    return [box(2, 0, 2, 14, 12, 14)];
  if (/lever|button/.test(n)) return [box(6, 5, 6, 10, 9, 10)];
  if (/big_dripleaf/.test(n)) return [box(0, 13, 0, 16, 15, 16)];
  return null;
}

/** 使っているブロックの一覧を、絵を描くための形と色にする */
export function shapesOf(palette) {
  const pictures = [],
    index = new Map(),
    unknown = new Set();
  const picture = (name, spec) => {
    const key = name + spec;
    if (!index.has(key)) {
      index.set(key, pictures.length);
      pictures.push(paint(name, spec));
    }
    return index.get(key);
  };
  /** 洗濯ひも。自分で描いた絵を、そのまま使う(ゆれる絵の、はじめのコマ) */
  const line = s => {
    const first = c => pictures.push(new Uint8Array(c.d.subarray(0, 1024))) - 1,
      side = first(BLOCKS['line_' + s['aster:hang']] ?? BLOCKS.line_0),
      rope = first(BLOCKS.line_0);
    return {
      kind: KIND.boxes,
      tex: s['aster:axis'] ? [rope, rope, rope, rope, side, side] : [rope, rope, side, side, rope, rope],
      tint: 0,
      light: 0,
      see: true,
      boxes: [s['aster:axis'] ? box(7.6, 0, 0, 8.4, 16, 16) : box(0, 0, 7.6, 16, 16, 8.4)],
    };
  };
  const blocks = palette.map(({ name: n, states: s }) => {
    if (n === 'aster:line') return line(s);
    const level = /^light_block_(\d+)$/.exec(n)?.[1],
      b = {
        kind: KIND.cube,
        tex: [0, 0, 0, 0, 0, 0],
        tint: TINT(n),
        light: n === 'candle' && s.lit ? 3 * (s.candles + 1) : +(level ?? LIGHT[n] ?? 0),
        boxes: null,
      };
    if (n === 'air' || level || /structure_void|barrier/.test(n)) return { ...b, kind: KIND.air };
    if (!COLORS[n]) unknown.add(n);
    const [top, bottom = top, side = top, front = side] = (COLORS[n] ?? 'c040c0,30,1')
      .split(' ')
      .map(c => picture(n, c));
    b.tex = [bottom, top, side, side, side, side];
    const face = s['minecraft:cardinal_direction'];
    if (front !== side && face) b.tex[FACE[face]] = front;
    if (s.pillar_axis === 'x') b.tex = [side, side, side, side, bottom, top];
    if (s.pillar_axis === 'z') b.tex = [side, side, bottom, top, side, side];
    if (/water$/.test(n)) return { ...b, kind: KIND.water };
    if (/lava$/.test(n)) return b;
    if (/leaves|glass$|^ice$|^web$|copper_grate/.test(n)) return { ...b, kind: KIND.holes };
    const boxes = boxesOf(n, s);
    if (boxes) return { ...b, kind: KIND.boxes, boxes };
    if (PLANTS.test(n) && !/block|mangrove_roots/.test(n)) return { ...b, kind: KIND.cross };
    return b;
  });
  return { blocks, pictures, unknown: [...unknown] };
}

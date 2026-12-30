// できあがった世界の検査: 宙に浮いた物・支えのない物・立てない位置を全数調べる
//   settle(w)    … 支えを失った自然物(ベリー・ツタ・草花・こけ・雪・浮いた葉など)を片付ける。建物の部品には触らない
//   audit(w, md) … 残った問題を { 種類: ['x,y,z 説明', …] } で返す。build.mjs が最後に呼び、1件でもあれば作成を止める
import { P, PAL, info, AIR } from './lib/world.mjs';
import { TOWN } from './layout.mjs';
import { strand, leaks } from './walk.mjs';
import { restless } from './flow.mjs';
import { glow, spreadLight } from './lib/light.mjs';
import { DISC, sunAt } from './lib/sun.mjs';
import { CHEST_FIXED, SUNRISE, MORNING } from '../src/scripts/data/world.js';
import { TRAVELERS } from '../src/scripts/data/travelers.js';

/** 白い物が、茶色く見えない明かりの強さ */
const PALE = 9;
const FACE = { 0: [0, -1, 0], 1: [0, 1, 0], 2: [0, 0, -1], 3: [0, 0, 1], 4: [-1, 0, 0], 5: [1, 0, 0] };
const VINE = [
  [1, 0, 1],
  [2, -1, 0],
  [4, 0, -1],
  [8, 1, 0],
];
const LICHEN = [
  [1, 0, -1, 0],
  [2, 0, 1, 0],
  [4, 0, 0, 1],
  [8, -1, 0, 0],
  [16, 0, 0, -1],
  [32, 1, 0, 0],
];
const HANG = /^(cave_vines.*|hanging_roots|spore_blossom)$/,
  DOUBLE = /^(tall_grass|large_fern|sunflower|lilac|rose_bush|peony)$/;
const PLANT =
  /^(short_grass|fern|poppy|dandelion|cornflower|oxeye_daisy|.*_tulip|azure_bluet|allium|bush|firefly_bush|leaf_litter|wildflowers|deadbush|short_dry_grass|tall_dry_grass|brown_mushroom|red_mushroom)$/;
const ON_TOP =
  /^(snow_layer|.*carpet|candle|flower_pot|.*pressure_plate|.*standing_sign|standing_banner|brewing_stand|decorated_pot|bed|campfire|soul_campfire|lectern|.*fence_gate|cauldron|anvil|grindstone|enchanting_table)$/;
const CROP = /^(aster:crop|wheat|carrots|potatoes|beetroot)$/,
  FALLS = /^(sand|red_sand|gravel|.*concrete_powder|anvil)$/;
const SOIL =
  /^(grass_block|dirt|coarse_dirt|podzol|dirt_with_roots|moss_block|pale_moss_block|mud|muddy_mangrove_roots|sand|red_sand|suspicious_sand|clay|.*hardened_clay|.*terracotta|gravel)$/;
const WATER = /^(water|flowing_water|seagrass|kelp)$/;
/** 片付けてよい自然物 */
const WILD = p =>
  HANG.test(p.name) ||
  DOUBLE.test(p.name) ||
  PLANT.test(p.name) ||
  /^(moss_carpet|pale_moss_carpet|snow_layer|vine|glow_lichen|waterlily|cactus_flower|seagrass)$/.test(p.name);
const WILD_LUMP =
  /leaves|_log$|_wood$|vine|lichen|moss|mushroom|basalt$|^(stone|andesite|diorite|granite|tuff|deepslate|blackstone|netherrack|magma|dirt|coarse_dirt|grass_block|podzol|sand|red_sand|gravel|sandstone|red_sandstone|snow|snow_layer|ice|packed_ice|blue_ice|shroomlight|hanging_roots|dirt_with_roots)$/;

/** 下の面がふさがっていて、物を吊るせるか */
const ceiling = id => {
  const i = info(id),
    p = PAL[id];
  if (!i.solid) return false;
  if (i.full || i.leaves) return true;
  if (/slab/.test(p.name)) return p.states['minecraft:vertical_half'] === 'bottom';
  if (/stairs/.test(p.name)) return !p.states.upside_down_bit;
  if (/trapdoor$/.test(p.name)) return !p.states.open_bit && !p.states.upside_down_bit;
  return /(fence|wall|chain|bars|pane|lightning_rod)$/.test(p.name);
};
/** 上の面がふさがっていて、物を置けるか */
const floor = id => {
  const i = info(id),
    p = PAL[id];
  if (!i.solid) return false;
  if (i.full || i.leaves) return true;
  if (/slab/.test(p.name)) return p.states['minecraft:vertical_half'] === 'top';
  if (/stairs/.test(p.name)) return !!p.states.upside_down_bit;
  if (/trapdoor$/.test(p.name)) return !p.states.open_bit && !!p.states.upside_down_bit;
  return /(fence|wall|farmland|grass_path|hopper|barrel|composter|cauldron|anvil|lightning_rod|chain)$/.test(p.name);
};
/** 足場としての上面の高さ(0〜1.5)。立てない物は null */
const topOf = id => {
  const i = info(id),
    p = PAL[id];
  if (!i.solid) return null;
  if (i.full || i.leaves) return 1;
  if (/slab/.test(p.name)) return p.states['minecraft:vertical_half'] === 'top' ? 1 : 0.5;
  if (/stairs/.test(p.name)) return 1;
  if (/farmland|grass_path/.test(p.name)) return 0.94;
  if (/snow_layer/.test(p.name)) return 0.125 * (p.states.height + 1);
  return null;
};

const kindOf = p => {
  const n = p.name;
  return HANG.test(n)
    ? 1
    : n === 'lantern' || n === 'soul_lantern'
      ? 2
      : n === 'iron_chain'
        ? 3
        : DOUBLE.test(n)
          ? 4
          : PLANT.test(n)
            ? 5
            : ON_TOP.test(n)
              ? 6
              : CROP.test(n)
                ? 7
                : n === 'vine'
                  ? 8
                  : n === 'glow_lichen'
                    ? 9
                    : /^(ladder|.*wall_sign|wall_banner)$/.test(n)
                      ? 10
                      : n === 'waterlily'
                        ? 11
                        : n === 'cactus'
                          ? 12
                          : n === 'cactus_flower'
                            ? 13
                            : FALLS.test(n)
                              ? 14
                              : /torch$/.test(n)
                                ? 15
                                : n === 'seagrass'
                                  ? 16
                                  : /_door$/.test(n)
                                    ? 17
                                    : /_button$/.test(n)
                                      ? 18
                                      : n === 'aster:line'
                                        ? 19
                                        : 0;
};
/** その場所の物に支えがあるか。問題があれば [種類, 説明] */
function flaw(w, x, y, z, id, k) {
  const p = PAL[id],
    up = w.get(x, y + 1, z),
    dn = w.get(x, y - 1, z),
    U = PAL[up].name,
    D = PAL[dn].name;
  switch (k) {
    case 1:
      return (
        p.name.startsWith('cave_vines')
          ? U.startsWith('cave_vines') || (ceiling(up) && !/fence|wall|chain|bars|pane/.test(U))
          : info(up).full || info(up).leaves
      )
        ? null
        : ['吊り下げ物の上に支えがない', `${p.name} ← ${U}`];
    case 2:
      return (p.states.hanging ? ceiling(up) : floor(dn))
        ? null
        : ['灯りの支えがない', p.states.hanging ? '吊り ← ' + U : '置き ← ' + D];
    case 3:
      return p.states.pillar_axis !== 'y' || ceiling(up) ? null : ['鎖の支えがない', U];
    case 4:
      return (
        p.states.upper_block_bit
          ? D === p.name && !PAL[dn].states.upper_block_bit
          : U === p.name && PAL[up].states.upper_block_bit && SOIL.test(D)
      )
        ? null
        : ['背の高い草花の上下・土が合わない', `${p.name} 上=${U} 下=${D}`];
    case 5:
      return SOIL.test(D) ||
        (/mushroom$|leaf_litter|dry_grass|deadbush/.test(p.name) && info(dn).full && !info(dn).leaves)
        ? null
        : ['草花の下が土でない', `${p.name} ← ${D}`];
    case 6:
      return floor(dn) || (/carpet/.test(p.name) && info(dn).solid)
        ? null
        : ['置き物の下に支えがない', `${p.name} ← ${D}`];
    case 7:
      return D === (p.name === 'aster:crop' ? 'aster:field' : 'farmland')
        ? null
        : ['作物の下が畑でない', `${p.name} ← ${D}`];
    case 8: {
      const m = p.states.vine_direction_bits;
      return VINE.some(
        ([b, a, c]) => m & b && (info(w.get(x + a, y, z + c)).full || info(w.get(x + a, y, z + c)).leaves),
      ) || U === 'vine'
        ? null
        : ['ツタの支えがない', ''];
    }
    case 9: {
      const m = p.states.multi_face_direction_bits;
      return LICHEN.some(
        ([b, a, q, c]) => m & b && (info(w.get(x + a, y + q, z + c)).full || info(w.get(x + a, y + q, z + c)).leaves),
      )
        ? null
        : ['ヒカリゴケの支えがない', ''];
    }
    case 10: {
      const [a, , c] = FACE[p.states.facing_direction];
      return info(w.get(x - a, y, z - c)).solid ? null : ['壁付けの支えがない', p.name];
    }
    case 11:
      return WATER.test(D) || w.wet.has(`${x},${y - 1},${z}`) ? null : ['スイレンの下が水でない', D];
    case 12:
      return !/^(sand|red_sand|cactus)$/.test(D)
        ? ['サボテンの下が砂でない', D]
        : [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ].some(([a, c]) => info(w.get(x + a, y, z + c)).solid)
          ? ['サボテンの横がふさがっている', '']
          : null;
    case 13:
      return D === 'cactus' ? null : ['サボテンの花の下がサボテンでない', D];
    case 14:
      return info(dn).solid || y === w.y0 ? null : ['落ちるブロックの下が空いている', `${p.name} ← ${D}`];
    case 15:
      return p.states.torch_facing_direction !== 'top' || floor(dn) ? null : ['松明の支えがない', D];
    case 16:
      return info(dn).full ? null : ['海草の下に支えがない', D];
    case 17:
      return (p.states.upper_block_bit ? D === p.name : U === p.name && floor(dn))
        ? null
        : ['ドアの上下・床が合わない', `${p.name} 上=${U} 下=${D}`];
    case 18: {
      const [a, b, c] = FACE[p.states.facing_direction];
      return info(w.get(x - a, y - b, z - c)).full
        ? null
        : ['ボタンの支えがない', PAL[w.get(x - a, y - b, z - c)].name];
    }
    case 19: {
      const s = p.states['aster:axis'];
      for (const d of [-1, 1]) {
        const i = s ? w.get(x, y, z + d) : w.get(x + d, y, z);
        if (PAL[i].name === 'aster:line' ? PAL[i].states['aster:axis'] !== s : !info(i).solid)
          return ['洗濯ひもの端が結ばれていない', PAL[i].name];
      }
      return null;
    }
  }
  return null;
}
/** 地面(と城の浮島などの大きな固まり)から、斜めも含めてたどれないブロックの固まりを集める */
function lumpsOf(w) {
  const seen = new Uint8Array(w.b.length),
    Q = 1 << 24,
    q = new Int32Array(Q),
    solid = PAL.map((p, i) => (i !== AIR && !info(i).liquid && !/^(light_block.*|waterlily)$/.test(p.name) ? 1 : 0)),
    D6 = [w.wall, -w.wall, w.sy, -w.sy, 1, -1],
    N = w.b.length;
  const flood = s => {
    let h = 0,
      n = 0;
    q[n++] = s;
    seen[s] = 1;
    while (h < n) {
      const c = q[h++ & (Q - 1)],
        yy = c % w.sy,
        zz = ((c / w.sy) | 0) % w.sz;
      for (let i = 0; i < 6; i++) {
        if (
          (i === 4 && yy === w.sy - 1) ||
          (i === 5 && yy === 0) ||
          (i === 2 && zz === w.sz - 1) ||
          (i === 3 && zz === 0)
        )
          continue;
        const t = c + D6[i];
        if (t < 0 || t >= N || seen[t] || !solid[w.b[t]]) continue;
        seen[t] = 1;
        q[n++ & (Q - 1)] = t;
        if (n - h > Q) throw new Error('探索の待ち行列があふれた');
      }
    }
    return n;
  };
  const lumps = [],
    owner = new Map();
  flood(w.idx(w.x0, w.y0, w.z0));
  for (let s = 0; s < N; s++) {
    if (seen[s] || !solid[w.b[s]]) continue;
    const c = flood(s);
    if (c >= 4000) continue;
    const cells = Array.from(q.subarray(0, c));
    cells.forEach(t => owner.set(t, lumps.length));
    lumps.push(cells);
  }
  const par = lumps.map((_, i) => i),
    find = a => {
      while (par[a] !== a) a = par[a] = par[par[a]];
      return a;
    },
    held = new Set();
  lumps.forEach((cells, i) => {
    for (const c of cells) {
      const yy = c % w.sy,
        zz = ((c / w.sy) | 0) % w.sz;
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++)
          for (let k = -1; k <= 1; k++) {
            if (yy + k < 0 || yy + k >= w.sy || zz + b < 0 || zz + b >= w.sz) continue;
            const t = c + a * w.wall + b * w.sy + k;
            if (t < 0 || t >= N || !solid[w.b[t]]) continue;
            const o = owner.get(t);
            if (o === undefined) held.add(i);
            else if (o !== i) par[find(o)] = find(i);
          }
    }
  });
  const ok = new Set([...held].map(find)),
    group = {};
  lumps.forEach((cells, i) => {
    const r = find(i);
    if (!ok.has(r)) (group[r] ??= []).push(...cells);
  });
  return Object.values(group).map(cells => ({
    cells,
    names: [...new Set(cells.map(c => PAL[w.b[c]].name))],
    at: [((cells[0] / w.wall) | 0) + w.x0, (cells[0] % w.sy) + w.y0, (((cells[0] / w.sy) | 0) % w.sz) + w.z0],
  }));
}
const each = (w, kinds, f) => {
  for (let x = w.x0; x <= w.x1; x++)
    for (let z = w.z0; z <= w.z1; z++) {
      const base = w.idx(x, w.y0, z);
      for (let y = w.y0; y <= w.y1; y++) {
        const id = w.b[base + y - w.y0];
        if (id !== AIR && kinds[id]) f(x, y, z, id, kinds[id]);
      }
    }
};

export function settle(w) {
  const n = {},
    water = P('water'),
    kinds = PAL.map(p => (WILD(p) ? kindOf(p) : 0)),
    list = [];
  each(w, kinds, (x, y, z) => list.push([x, y, z]));
  const drop = (x, y, z) => {
    const m = PAL[w.get(x, y, z)].name;
    // 街は手で置いた物ばかりなので、だまって消さない。audit が作成を止める
    if (Math.hypot(x, z) < TOWN.r && y > TOWN.y)
      (w.lost ??= []).push([x, y, z, `${m} 上=${w.name(x, y + 1, z)} 下=${w.name(x, y - 1, z)}`]);
    w.set(x, y, z, m === 'seagrass' || w.wet.has(`${x},${y},${z}`) ? water : AIR);
    n[m] = (n[m] ?? 0) + 1;
  };
  for (let again = true; again;) {
    again = false;
    for (let more = true; more;) {
      more = false;
      for (const [x, y, z] of list) {
        const id = w.get(x, y, z),
          k = kinds[id];
        if (k && flaw(w, x, y, z, id, k)) {
          drop(x, y, z);
          more = true;
        }
      }
    }
    for (const g of lumpsOf(w))
      if (g.cells.length <= 60 && g.names.every(m => WILD_LUMP.test(m))) {
        for (const c of g.cells) drop(((c / w.wall) | 0) + w.x0, (c % w.sy) + w.y0, (((c / w.sy) | 0) % w.sz) + w.z0);
        again = true;
      }
  }
  return n;
}

export function audit(w, MD) {
  const bad = {},
    hit = (k, x, y, z, extra = '') => (bad[k] ??= []).push(`${x},${y},${z}${extra ? ' ' + extra : ''}`);
  each(w, PAL.map(kindOf), (x, y, z, id, k) => {
    const f = flaw(w, x, y, z, id, k);
    if (f) hit(f[0], x, y, z, f[1]);
  });
  for (const l of w.lost ?? []) hit('街に置いた物が、支えがなくて消えた', ...l);
  for (const g of lumpsOf(w)) hit('宙に浮いた固まり', ...g.at, `${g.cells.length}個 ${g.names.slice(0, 5).join('/')}`);
  for (const [x, y, z, why] of restless(w)) hit('水か溶岩が流れ出す', x, y, z, why);
  // ---- 家の中の火: 上と左右と奥がふさがり、手前は、鉄の柵か、奥まった窯の口であること(外のたき火と、天井の高い広間の火は別) ----
  const shut = (x, y, z) => w.info(x, y, z).solid,
    ROOM = 6; // 家の天井の高さ
  each(
    w,
    PAL.map(p => (p.name === 'campfire' ? 1 : 0)),
    (x, y, z) => {
      let up = 1;
      while (up <= ROOM && !shut(x, y + up, z)) up++;
      if (up > ROOM) return;
      const gaps = [2, 3, 4, 5].map(k => FACE[k]).filter(([a, , c]) => !shut(x + a, y, z + c)),
        mouth = ([a, , c]) =>
          shut(x + a, y + 1, z + c) && shut(x + a + c, y, z + c + a) && shut(x + a - c, y, z + c - a);
      if (up > 1 || gaps.length > 1 || !gaps.every(mouth))
        hit('家の中の火がむき出し', x, y, z, `上まで${up}マス、空いた側${gaps.length}`);
    },
  );
  // ---- 明るくしておくマス: 明かりが弱いと、白い雪も、淡い色の敵も、茶色く見える(docs/bedrock-notes.md の「明かりの色」) ----
  {
    const lamp = PAL.map(glow),
      clear = PAL.map((_, i) => !info(i).opaque || lamp[i] > 0),
      L = spreadLight(w.b, lamp, clear, w);
    for (const [x, y, z] of w.bright) {
      const l = L[w.idx(x, y, z)];
      if (l < PALE && clear[w.get(x, y, z)]) hit('明るくしておく所が暗い', x, y, z, `明かり${l}(${PALE}以上にする)`);
    }
  }
  // ---- 人が立つ位置: 足もとの高さが合い、体(幅0.6・高さ1.8)がふさがれず、水や火の中でもないこと ----
  const stand = (k, o, { h = 1.8, r = 0.3 } = {}) => {
    const X = Math.floor(o.x),
      Z = Math.floor(o.z);
    let why = null,
      y = Math.floor(o.y - 0.01),
      t = topOf(w.get(X, y, Z));
    if (t === null && /carpet/.test(w.name(X, y, Z))) t = topOf(w.get(X, --y, Z));
    if (t === null) why = '足もとが ' + w.name(X, y, Z);
    else if (Math.abs(y + t - o.y) > 0.13) why = `足もとの高さが合わない (${(y + t).toFixed(2)} と ${o.y})`;
    for (let a = Math.floor(o.x - r); a <= Math.floor(o.x + r) && !why; a++)
      for (let c = Math.floor(o.z - r); c <= Math.floor(o.z + r) && !why; c++)
        for (let b = Math.floor(o.y + 0.1); b <= Math.floor(o.y + h) && !why; b++) {
          const i = w.info(a, b, c);
          if (i.solid) why = `ふさがっている ${a},${b},${c} ${i.name}`;
          else if (i.liquid || /fire/.test(i.name) || w.wet.has(`${a},${b},${c}`)) why = '水や火の中 ' + i.name;
        }
    if (why) hit('立てない位置', o.x, o.y, o.z, `${k}: ${why}`);
  };
  for (const [k, n] of Object.entries(MD.npcs)) stand('住人 ' + k, n);
  for (const a of Object.values(TRAVELERS)) stand('旅人 ' + a.who, a.loc, { h: 2.3, r: 0.49 });
  for (const [k, n] of Object.entries(MD.warps)) stand('星門の行き先 ' + k, n);
  stand('開始地点', MD.start);
  stand('岬', MD.cape);
  // ---- 結末: 日の出を見る所にいられて、そこから日の円が見えること ----
  /** 目から、真東から南へ az 度、上へ el 度の向きに、はじめに当たる物。海か、世界の外まで届けば null */
  const sight = (o, az, el) => {
    const [a, e] = [az, el].map(v => (v * Math.PI) / 180);
    for (let s = 0.5; ; s += 0.2) {
      const h = s * Math.cos(e),
        q = [o.x + h * Math.cos(a), o.y + 1.62 + s * Math.sin(e), o.z + h * Math.sin(a)].map(Math.floor);
      if (!w.inside(...q) || w.info(...q).liquid) return null;
      if (!/^(air|light_block.*)$/.test(w.name(...q))) return `${q} ${w.name(...q)}`;
    }
  };
  /** from から to までの間、日の円の、地平線から上のうち、少なくとも least の割合が見えるか */
  const sunny = (k, o, from, to, least) => {
    for (let t = from; t <= to; t += 100) {
      const disc = [0.35, 0.7, 1].flatMap(r =>
          Array.from({ length: 12 }, (_, i) => [
            r * DISC * Math.cos((i * Math.PI) / 6),
            sunAt(t) + r * DISC * Math.sin((i * Math.PI) / 6),
          ]).filter(([, el]) => el > 0),
        ),
        off = disc.map(p => sight(o, ...p)).filter(Boolean);
      if (off.length > disc.length * (1 - least))
        hit('日の出が隠れる', o.x, o.y, o.z, `${k}: 時刻${t}に${off.length}/${disc.length} (${off[0]})`);
    }
  };
  for (const o of MD.sunrise.at) {
    // 塔の上に浮かんで見る。体がブロックの中にあると、画面が真っ暗になる
    for (const y of [o.y, o.y + 1]) {
      const n = w.name(Math.floor(o.x), y, Math.floor(o.z));
      if (n !== 'air') hit('立てない位置', o.x, o.y, o.z, `日の出を見る所: ${n}の中`);
    }
    sunny('日の出を見る所', o, SUNRISE, MORNING, 0.95);
  }
  // 街では、東門の屋根の上に、日が出てくるところ
  for (const i of [0, 1, -1]) {
    const o = { ...MD.dawn, z: MD.dawn.z + i };
    stand('夜明けの街', o);
    sunny('夜明けの街', o, MORNING, MORNING, 0.6);
  }
  for (const c of MD.chests) {
    stand('宝箱 ' + c.id, c, { h: 0.8 });
    const a = (c.yaw * Math.PI) / 180,
      q = { x: Math.floor(c.x - Math.sin(a) + 1e-6) + 0.5, y: c.y, z: Math.floor(c.z + Math.cos(a) + 1e-6) + 0.5 };
    stand('宝箱の前 ' + c.id, q);
  }
  for (const [k, D] of Object.entries(MD.dungeons)) {
    const n = MD.chests.filter(c => c.id.startsWith(k + '_d')).length;
    if (n < 1 || n > 2) hit('迷宮の宝箱は、1つか2つ', D.entry.x, D.entry.y, D.entry.z, `${k}に${n}個`);
    for (const id of Object.keys(CHEST_FIXED))
      if (id.startsWith(k + '_') && !MD.chests.some(c => c.id === id))
        hit('決まった装飾品の入る宝箱がない', D.entry.x, D.entry.y, D.entry.z, id);
    stand(k + ' 入口', D.entry);
    stand(k + ' 出口の先', D.exit);
    D.gates.forEach((g, i) => g.in && stand(`${k} 扉${i} の内側`, g.in));
    D.rooms.forEach((r, i) => {
      for (const f of ['rest', 'leave', 'portal', 'arrive', 'boss', 'crystal', 'hint'])
        if (r[f]) stand(`${k} 部屋${i} ${f}`, r[f]);
      if (r.rest) stand(`${k} 部屋${i} 復帰地点`, { ...r.rest, z: r.rest.z + 1.8 });
      for (const s of [...(r.spots ?? []), ...(r.devices ?? []), ...(r.lamps ?? [])])
        stand(`${k} 部屋${i} 敵や仕掛けの位置`, s);
      if (r.kind === 'boss') {
        const c = { x: r.x, y: r.boss.y, z: r.z };
        stand(`${k} 星灯の位置`, c);
        stand(`${k} 倒したあとの出口`, { ...c, z: c.z + (k === 'castle' ? 6 : 5) });
      }
      if (r.kind === 'rest' && !r.leave) hit('休む部屋に出口がない', Math.floor(r.x), r.y0, Math.floor(r.z), k);
    });
  }
  // ---- 光の橋: 全部のマスが空いていて、両端まで段差なく歩けること ----
  {
    const { x: X, w: W, steps } = MD.bridge;
    for (const [z, S] of steps)
      for (let a = -W; a <= W; a++) {
        const y = Math.ceil(S / 2) - 1,
          t = topOf(w.get(X + a, y, z)),
          same = t !== null && y + t === S / 2;
        /* もとの地面が同じ高さなら、それが床になる */ for (let k = same ? 1 : 0; k <= 3; k++)
          if (!w.isAir(X + a, y + k, z)) hit('橋のマスか上がふさがっている', X + a, y + k, z, w.name(X + a, y + k, z));
      }
    steps.forEach(([z, S], i) => {
      if (i && (steps[i - 1][0] !== z + 1 || Math.abs(steps[i - 1][1] - S) > 1))
        hit('橋がつながっていない', X, S / 2, z);
    });
    for (const [[z, S], d] of [
      [steps[0], 1],
      [steps[steps.length - 1], -1],
    ])
      for (let a = -W; a <= W; a++) {
        const y = Math.floor(S / 2) - 1;
        let t = null;
        for (let k = 2; k >= -1 && t === null; k--) {
          const v = topOf(w.get(X + a, y + k, z + d));
          if (v !== null) t = y + k + v;
        }
        if (t === null || Math.abs(t - S / 2) > 0.56) hit('橋の端に段差がある', X + a, S / 2, z + d, `足場の高さ ${t}`);
      }
  }
  return Object.assign(bad, strand(w, MD), leaks(w, MD)); // 歩いて行けない所・戻れない所と、扉の抜け道
}

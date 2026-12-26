// ワールド本体(ボクセル配列)・ブロック指定の検証・接続状態の計算・Bedrock形式への書き出し
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { writeDb } from './leveldb.mjs';
import { NbtWriter, C, Str, I, B, writeNbt, Tag, T } from './nbt.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const DATA = JSON.parse(fs.readFileSync(path.join(here, '../data/blocks.json'), 'utf8'));
// 自作ブロック(定義は packs.mjs)。本体のブロックと同じ手順で検証・書き出しができるよう、名前と状態を登録する
Object.assign(DATA.blocks, {
  'aster:field': {},
  'aster:crop': { 'aster:kind': 0 },
  'aster:line': { 'aster:axis': 0, 'aster:hang': 0 },
});
DATA.states['aster:kind'] = ['i', [0, 1, 2, 3, 4, 5, 6, 7, 8]];
DATA.states['aster:axis'] = ['i', [0, 1]];
DATA.states['aster:hang'] = ['i', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]];
const BLOCK_VERSION = 18168865; // 1.21.60.33 (現行クライアントが保存する値)
// 1.26.71のサーバーが平坦ワールド(シード1)のチャンクに付けるメタデータと同一のもの
const META_HASH = Buffer.from('f667eaef3d2a0e7d', 'hex');

// ASTER_LINT=1 のとき、誤ったブロック指定を例外にせず一覧として集める(開発用)
const LINT = process.env.ASTER_LINT === '1';
export const lintErrors = new Set();
// ---------------- パレット ----------------
export const PAL = [];
const palIndex = new Map();
const ALIAS = {
  cardinal: 'minecraft:cardinal_direction',
  half: 'minecraft:vertical_half',
  corner: 'minecraft:corner',
  dir: 'weirdo_direction',
  up: 'upside_down_bit',
  axis: 'pillar_axis',
  face: 'minecraft:block_face',
  facing: 'facing_direction',
  open: 'open_bit',
};

/** ブロックを指定してパレット番号を得る。存在しない名前・状態・値は即エラーにする */
export function P(name, states) {
  if (typeof name === 'number') return name;
  if (name.startsWith('minecraft:')) name = name.slice(10);
  const def = DATA.blocks[name];
  if (!def) {
    if (LINT) {
      lintErrors.add('未知のブロック: ' + name);
      return P('stone');
    }
    throw new Error('未知のブロック: ' + name);
  }
  const st = { ...def };
  if (states)
    for (let k in states) {
      const v0 = states[k];
      k = ALIAS[k] ?? k;
      if (!(k in def)) {
        const msg = `${name} に状態 ${k} はありません (有効: ${Object.keys(def).join(', ')})`;
        if (LINT) {
          lintErrors.add(msg);
          continue;
        }
        throw new Error(msg);
      }
      const [type, vals] = DATA.states[k];
      const v = type === 'b' ? (v0 ? 1 : 0) : v0;
      if (type !== 'b' && vals && !vals.includes(v)) {
        const msg = `${name}.${k}=${v} は無効 (有効: ${vals.join(',')})`;
        if (LINT) {
          lintErrors.add(msg);
          continue;
        }
        throw new Error(msg);
      }
      st[k] = v;
    }
  const key = name + JSON.stringify(st);
  let i = palIndex.get(key);
  if (i === undefined) {
    i = PAL.length;
    PAL.push({ name, states: st, key });
    palIndex.set(key, i);
  }
  return i;
}
export const AIR = P('air');
const withState = (id, changes) => {
  const p = PAL[id];
  return P(p.name, { ...p.states, ...changes });
};
export { withState };

// ブロック分類 (パレット番号ごとに遅延計算)
const cls = [];
const NONSOLID =
  /^(air|light_block.*|structure_void|short_grass|tall_grass|fern|large_fern|.*torch|vine|glow_lichen|dandelion|poppy|blue_orchid|allium|azure_bluet|.*_tulip|oxeye_daisy|cornflower|lily_of_the_valley|wither_rose|sunflower|lilac|rose_bush|peony|deadbush|short_dry_grass|tall_dry_grass|bush|firefly_bush|leaf_litter|wildflowers|pink_petals|torchflower.*|pitcher.*|open_eyeblossom|closed_eyeblossom|cactus_flower|wheat|carrots|potatoes|beetroot|brown_mushroom|red_mushroom|crimson_roots|warped_roots|nether_sprouts|crimson_fungus|warped_fungus|hanging_roots|spore_blossom|.*sapling|sweet_berry_bush|reeds|web|fire|soul_fire|.*button|lever|.*pressure_plate|.*sign|.*banner|.*carpet|waterlily|seagrass|kelp|aster:crop|aster:line|.*rail|ladder|cave_vines.*|twisting_vines|weeping_vines|.*wire.*|pale_hanging_moss|resin_clump|sculk_vein|mangrove_propagule)$/;
const PARTIAL =
  /(slab|stairs|fence|wall|pane|bars|door|chest|bed$|campfire|candle|lantern$|chain$|end_rod|lightning_rod|anvil|cauldron|hopper|bell|lectern|grindstone|brewing_stand|enchanting_table|flower_pot|skull|head$|decorated_pot|azalea$|cactus|bamboo$|dripleaf|dripstone|amethyst_cluster|amethyst_bud|snow_layer|composter|farmland|grass_path|conduit|coral|shelf|scaffolding|sea_pickle|turtle_egg|stonecutter|heavy_core|soul_sand|honey_block|mud$|chorus)/;
export function info(id) {
  let c = cls[id];
  if (c) return c;
  const n = PAL[id].name;
  const liquid = /^(flowing_)?(water|lava)$/.test(n);
  const nonsolid = NONSOLID.test(n) || liquid;
  const leaves = /leaves/.test(n);
  const partial =
    !nonsolid &&
    PARTIAL.test(n) &&
    !/double_slab|bricks$|pumpkin|sea_lantern|bookshelf|packed_mud|muddy|mud_bricks/.test(n);
  const double = /double.*slab/.test(n);
  const glass = /glass$|^ice$|slime|barrier/.test(n);
  c = cls[id] = {
    name: n,
    air: n === 'air',
    liquid,
    solid: !nonsolid,
    full: !nonsolid && (!partial || double),
    leaves,
    glass,
    opaque: !nonsolid && (!partial || double) && !leaves && !glass,
    conn: DATA.conn[n] ?? 0,
  };
  return c;
}

// ---------------- ワールド ----------------
export class World {
  constructor({ x0, x1, z0, z1, y0 = -64, y1 = 191 }) {
    Object.assign(this, { x0, x1, z0, z1, y0, y1 });
    this.sx = x1 - x0 + 1;
    this.sz = z1 - z0 + 1;
    this.sy = y1 - y0 + 1;
    this.b = new Uint16Array(this.sx * this.sz * this.sy); // [x][z][y]
    this.biome = new Uint8Array(this.sx * this.sz);
    this.wet = new Map();
    this.be = new Map();
    this.bright = []; // 明るくしておくマス [x, y, z]。audit.mjs が調べる
    this.wall = this.sz * this.sy;
  }
  idx(x, y, z) {
    return ((x - this.x0) * this.sz + (z - this.z0)) * this.sy + (y - this.y0);
  }
  inside(x, y, z) {
    return x >= this.x0 && x <= this.x1 && z >= this.z0 && z <= this.z1 && y >= this.y0 && y <= this.y1;
  }
  get(x, y, z) {
    return this.inside(x, y, z) ? this.b[this.idx(x, y, z)] : AIR;
  }
  set(x, y, z, id) {
    if (!this.inside(x, y, z)) return;
    this.b[this.idx(x, y, z)] = id;
    if (this.be.size) this.be.delete(x + ',' + y + ',' + z);
    if (this.wet.size) this.wet.delete(x + ',' + y + ',' + z);
  }
  name(x, y, z) {
    return PAL[this.get(x, y, z)].name;
  }
  info(x, y, z) {
    return info(this.get(x, y, z));
  }
  isAir(x, y, z) {
    return this.get(x, y, z) === AIR;
  }
  setBiome(x, z, id) {
    if (x >= this.x0 && x <= this.x1 && z >= this.z0 && z <= this.z1)
      this.biome[(x - this.x0) * this.sz + z - this.z0] = id;
  }
  getBiome(x, z) {
    return this.biome[(x - this.x0) * this.sz + z - this.z0];
  }
  setWater(x, y, z) {
    if (this.inside(x, y, z)) this.wet.set(x + ',' + y + ',' + z, true);
  } // 水没(第2レイヤー)
  setBE(x, y, z, id, tags) {
    this.be.set(x + ',' + y + ',' + z, { x, y, z, id, tags });
  }
  /** 一番上の固体の高さ(葉・水を除く) */
  top(x, z, from = this.y1, pred = c => c.solid && !c.leaves) {
    for (let y = from; y >= this.y0; y--) if (pred(this.info(x, y, z))) return y;
    return this.y0;
  }

  /** フェンス・板ガラス・壁・階段角の接続状態を確定する(実エンジンで実測した規則) */
  connect() {
    const N = [
      ['north', 0, -1],
      ['south', 0, 1],
      ['east', 1, 0],
      ['west', -1, 0],
    ];
    let n = 0;
    const isWoodFence = m => /fence$/.test(m) && m !== 'nether_brick_fence',
      isPane = m => /(glass_pane$|_bars$)/.test(m),
      isWall = m => /_wall$/.test(m),
      isGate = m => /fence_gate$/.test(m),
      isStair = m => /stairs$/.test(m);
    const CORNER = {
      '0E2': 'outer_right',
      '0E3': 'outer_left',
      '0W2': 'inner_right',
      '0W3': 'inner_left',
      '1E2': 'inner_left',
      '1E3': 'inner_right',
      '1W2': 'outer_left',
      '1W3': 'outer_right',
      '2S0': 'outer_left',
      '2S1': 'outer_right',
      '2N0': 'inner_left',
      '2N1': 'inner_right',
      '3S0': 'inner_right',
      '3S1': 'inner_left',
      '3N0': 'outer_right',
      '3N1': 'outer_left',
    };
    const FRONT = { 0: ['E', 1, 0], 1: ['W', -1, 0], 2: ['S', 0, 1], 3: ['N', 0, -1] };
    const kinds = [];
    const kind = id => {
      let k = kinds[id];
      if (k === undefined) {
        const m = PAL[id].name;
        k = kinds[id] = isStair(m) ? 4 : isPane(m) ? 2 : isWall(m) ? 3 : /fence$/.test(m) ? 1 : 0;
      }
      return k;
    };
    for (let x = this.x0; x <= this.x1; x++)
      for (let z = this.z0; z <= this.z1; z++) {
        const base = this.idx(x, this.y0, z);
        for (let y = this.y0; y <= this.y1; y++) {
          const id = this.b[base + y - this.y0];
          if (id === AIR) continue;
          const k = kind(id);
          if (!k) continue;
          const m = PAL[id].name;
          let st = null;
          if (k === 1 || k === 2) {
            st = {};
            for (const [d, dx, dz] of N) {
              const q = this.get(x + dx, y, z + dz),
                qm = PAL[q].name,
                ci = info(q);
              let on;
              if (k === 1)
                on =
                  isGate(qm) ||
                  (/fence$/.test(qm)
                    ? isWoodFence(m) === isWoodFence(qm)
                    : !!(ci.conn & 1) && !isWall(qm) && !isPane(qm));
              else on = isPane(qm) || isWall(qm) || (!!(ci.conn & 2) && !/fence/.test(qm));
              st['minecraft:connection_' + d] = on;
            }
          } else if (k === 3) {
            const above = this.info(x, y + 1, z),
              aw = isWall(PAL[this.get(x, y + 1, z)].name);
            const on = {};
            for (const [d, dx, dz] of N) {
              const qm = PAL[this.get(x + dx, y, z + dz)].name;
              on[d] =
                isWall(qm) ||
                isPane(qm) ||
                isGate(qm) ||
                (!!(info(this.get(x + dx, y, z + dz)).conn & 4) && !/fence$/.test(qm));
            }
            st = {};
            for (const [d, dx, dz] of N) {
              let v = 'none';
              if (on[d]) {
                let tall = above.full || /slab/.test(above.name);
                if (aw) {
                  const qm = PAL[this.get(x + dx, y + 1, z + dz)].name;
                  tall = isWall(qm) || !!(info(this.get(x + dx, y + 1, z + dz)).conn & 4);
                }
                v = tall ? 'tall' : 'short';
              }
              st['wall_connection_type_' + d] = v;
            }
            const straight =
              (on.north && on.south && !on.east && !on.west) || (on.east && on.west && !on.north && !on.south);
            let post = !straight;
            if (!post && above.solid && !above.full && !/slab/.test(above.name)) {
              post = true;
              if (aw) {
                const u = N.map(([d, dx, dz]) => {
                  const qi = this.get(x + dx, y + 1, z + dz);
                  return isWall(PAL[qi].name) || !!(info(qi).conn & 4);
                });
                post = !((u[0] && u[1] && !u[2] && !u[3]) || (u[2] && u[3] && !u[0] && !u[1]));
              }
            }
            st.wall_post_bit = post;
          } else {
            const p = PAL[id].states,
              a = p.weirdo_direction;
            const [fd, fx, fz] = FRONT[a];
            const same = (i, up) => {
              const q = PAL[i];
              return isStair(q.name) && q.states.upside_down_bit === up ? q.states.weirdo_direction : -1;
            };
            const OP = { E: 'W', W: 'E', S: 'N', N: 'S' };
            let c = 'none';
            const f = same(this.get(x + fx, y, z + fz), p.upside_down_bit),
              r = same(this.get(x - fx, y, z - fz), p.upside_down_bit);
            // 外角: 正面側に直交する階段があり、同じ向きの隣が続いていない場合 / 内角: 背面側
            const tryC = (nb, letter, sideSign) => {
              const key = a + letter + nb;
              const cand = CORNER[key];
              if (!cand) return null;
              const [, sx, sz] = FRONT[nb];
              const nx = x + sx * sideSign,
                nz = z + sz * sideSign;
              if (same(this.get(nx, y, nz), p.upside_down_bit) === a) return null;
              return cand;
            };
            if (f >= 0 && f >> 1 !== a >> 1) c = tryC(f, fd, -1) ?? c;
            if (c === 'none' && r >= 0 && r >> 1 !== a >> 1) c = tryC(r, OP[fd], 1) ?? c;
            st = { 'minecraft:corner': c };
          }
          const nid = withState(id, st);
          if (nid !== id) {
            this.b[base + y - this.y0] = nid;
            n++;
          }
        }
      }
    return n;
  }

  /** 付帯データが必要なのに未設定のブロックへ最小限のデータを補う */
  autoBE() {
    const items = () => new Tag(T.List, [], 0),
      Sh = v => new Tag(T.Short, v);
    const furnace = id => [
      id,
      () => ({ BurnDuration: Sh(0), BurnTime: Sh(0), CookTime: Sh(0), Items: items(), StoredXPInt: I(0) }),
    ];
    const need = PAL.map(p => {
      const n = p.name;
      if (/^(soul_)?campfire$/.test(n))
        return ['Campfire', () => ({ ItemTime1: I(0), ItemTime2: I(0), ItemTime3: I(0), ItemTime4: I(0) })];
      if (n === 'chest') return ['Chest', () => ({ Findable: B(0), Items: items() })];
      if (n === 'barrel') return ['Barrel', () => ({ Findable: B(0), Items: items() })];
      if (/^(lit_)?furnace$/.test(n)) return furnace('Furnace');
      if (/^(lit_)?blast_furnace$/.test(n)) return furnace('BlastFurnace');
      if (/^(lit_)?smoker$/.test(n)) return furnace('Smoker');
      if (n === 'lectern') return ['Lectern', () => ({})];
      if (n === 'bell') return ['Bell', () => ({ Direction: I(255), Ringing: B(0), Ticks: I(0) })];
      if (n === 'enchanting_table') return ['EnchantTable', () => ({ rott: new Tag(T.Float, 0) })];
      if (n === 'beacon') return ['Beacon', () => ({ primary: I(0), secondary: I(0) })];
      if (n === 'chiseled_bookshelf') return ['ChiseledBookshelf', () => ({})];
      if (n === 'conduit') return ['Conduit', () => ({ Active: B(0), Target: new Tag(T.Long, -1n) })];
      if (n === 'decorated_pot') return ['DecoratedPot', () => ({ animation: B(0) })];
      if (n === 'brewing_stand')
        return ['BrewingStand', () => ({ CookTime: Sh(0), FuelAmount: Sh(0), FuelTotal: Sh(0), Items: items() })];
      if (n === 'cauldron') return ['Cauldron', () => ({ Items: items(), PotionId: Sh(-1), PotionType: Sh(-1) })];
      if (n === 'sculk_catalyst') return ['SculkCatalyst', () => ({})];
      if (/_shelf$/.test(n)) return ['Shelf', () => ({})];
      if (/_sign$|^bed$|_banner$|flower_pot|skull|_head$/.test(n)) return ['!', null];
      return null;
    });
    let n = 0;
    for (let x = this.x0; x <= this.x1; x++)
      for (let z = this.z0; z <= this.z1; z++) {
        const base = this.idx(x, this.y0, z);
        for (let y = 0; y < this.sy; y++) {
          const d = need[this.b[base + y]];
          if (!d) continue;
          const k = x + ',' + (y + this.y0) + ',' + z;
          if (this.be.has(k)) continue;
          if (d[0] === '!') throw new Error('付帯データ未設定: ' + PAL[this.b[base + y]].name + ' @' + k);
          this.setBE(x, y + this.y0, z, d[0], d[1]());
          n++;
        }
      }
    return n;
  }

  // ---------------- 書き出し ----------------
  /** 変更のあった全チャンクを [key,value][] に変換 */
  *chunks() {
    for (let cx = this.x0 >> 4; cx <= this.x1 >> 4; cx++)
      for (let cz = this.z0 >> 4; cz <= this.z1 >> 4; cz++) yield [cx, cz];
  }
  entries() {
    const out = [];
    const key = (cx, cz, tag, sub) => {
      const k = Buffer.alloc(sub === undefined ? 9 : 10);
      k.writeInt32LE(cx, 0);
      k.writeInt32LE(cz, 4);
      k[8] = tag;
      if (sub !== undefined) k.writeInt8(sub, 9);
      return k;
    };
    const palNbt = PAL.map(p => {
      const w = new NbtWriter(256);
      const st = {};
      for (const k of Object.keys(p.states).sort()) {
        const t = DATA.states[k][0];
        st[k] = t === 's' ? Str(p.states[k]) : t === 'b' ? B(p.states[k] ? 1 : 0) : I(p.states[k]);
      }
      w.root(
        C({
          name: Str(p.name.includes(':') ? p.name : 'minecraft:' + p.name),
          states: C(st),
          version: I(BLOCK_VERSION),
        }),
      );
      return w.done();
    });
    const water = palNbt[P('water')] ?? null;
    const waterNbt =
      water ??
      (() => {
        throw new Error('water');
      })();
    const airNbt = palNbt[AIR];
    const beByChunk = new Map();
    for (const e of this.be.values()) {
      const k = (e.x >> 4) + ',' + (e.z >> 4);
      (beByChunk.get(k) ?? beByChunk.set(k, []).get(k)).push(e);
    }
    const wetByChunk = new Map();
    for (const k of this.wet.keys()) {
      const [x, y, z] = k.split(',').map(Number);
      const ck = (x >> 4) + ',' + (y >> 4) + ',' + (z >> 4);
      (wetByChunk.get(ck) ?? wetByChunk.set(ck, []).get(ck)).push([x & 15, y & 15, z & 15]);
    }
    const local = new Int32Array(PAL.length).fill(-1);
    const cells = new Uint16Array(4096);
    const storage = (w, idx, pal) => {
      const n = pal.length;
      const bits = n <= 2 ? 1 : n <= 4 ? 2 : n <= 8 ? 3 : n <= 16 ? 4 : n <= 32 ? 5 : n <= 64 ? 6 : n <= 256 ? 8 : 16;
      w.u8(bits << 1);
      const per = Math.floor(32 / bits),
        words = Math.ceil(4096 / per);
      for (let i = 0, c = 0; i < words; i++) {
        let v = 0;
        for (let j = 0; j < per && c < 4096; j++, c++) v = (v | (idx[c] << (j * bits))) >>> 0;
        w.i32(v | 0);
      }
      w.i32(n);
      for (const p of pal) w.bytes(p);
    };
    for (const [cx, cz] of this.chunks()) {
      const heights = new Int16Array(256);
      let maxSub = -100;
      const bx = cx * 16,
        bz = cz * 16;
      for (let sy = this.y0 >> 4; sy <= this.y1 >> 4; sy++) {
        const pal = [];
        const used = [];
        let any = false;
        for (let x = 0, c = 0; x < 16; x++)
          for (let z = 0; z < 16; z++) {
            const base = this.idx(bx + x, sy * 16, bz + z);
            for (let y = 0; y < 16; y++, c++) {
              const id = this.b[base + y];
              let l = local[id];
              if (l < 0) {
                l = local[id] = pal.length;
                pal.push(palNbt[id]);
                used.push(id);
              }
              cells[c] = l;
              if (id !== AIR) {
                any = true;
                heights[z * 16 + x] = sy * 16 + y + 1 - this.y0;
              }
            }
          }
        for (const u of used) local[u] = -1;
        if (!any) continue;
        maxSub = sy;
        const wet = wetByChunk.get(cx + ',' + sy + ',' + cz);
        const w = new NbtWriter(4096);
        w.u8(9);
        w.u8(wet ? 2 : 1);
        w.u8(sy & 255);
        storage(w, cells, pal);
        if (wet) {
          const wi = new Uint16Array(4096);
          for (const [x, y, z] of wet) wi[(x << 8) | (z << 4) | y] = 1;
          storage(w, wi, [airNbt, waterNbt]);
        }
        out.push([key(cx, cz, 47, sy), w.done()]);
      }
      // Data3D: 高さマップ + バイオーム(縦方向は一様)
      const w = new NbtWriter(1024);
      for (let i = 0; i < 256; i++) w.i16(heights[i]);
      const ids = [],
        bi = new Uint16Array(4096);
      for (let x = 0; x < 16; x++)
        for (let z = 0; z < 16; z++) {
          const b = this.getBiome(bx + x, bz + z);
          let l = ids.indexOf(b);
          if (l < 0) {
            l = ids.length;
            ids.push(b);
          }
          for (let y = 0; y < 16; y++) bi[(x << 8) | (z << 4) | y] = l;
        }
      if (ids.length === 1) {
        w.u8(1);
        w.i32(ids[0]);
      } else {
        const n = ids.length,
          bits = n <= 2 ? 1 : n <= 4 ? 2 : n <= 8 ? 3 : 4;
        w.u8((bits << 1) | 1);
        const per = Math.floor(32 / bits),
          words = Math.ceil(4096 / per);
        for (let i = 0, c = 0; i < words; i++) {
          let v = 0;
          for (let j = 0; j < per && c < 4096; j++, c++) v = (v | (bi[c] << (j * bits))) >>> 0;
          w.i32(v | 0);
        }
        w.i32(n);
        for (const b of ids) w.i32(b);
      }
      for (let i = 0; i < 23; i++) w.u8(255);
      out.push([key(cx, cz, 43), w.done()]);
      out.push(
        [key(cx, cz, 44), Buffer.from([42])],
        [key(cx, cz, 54), Buffer.from([2, 0, 0, 0])],
        [key(cx, cz, 63), META_HASH],
        [key(cx, cz, 65), Buffer.from([0])],
      );
      const bes = beByChunk.get(cx + ',' + cz);
      if (bes)
        out.push([
          key(cx, cz, 49),
          Buffer.concat(
            bes.map(e =>
              writeNbt(C({ id: Str(e.id), x: I(e.x), y: I(e.y), z: I(e.z), BlockEntityVersion: I(0), ...e.tags })),
            ),
          ),
        ]);
    }
    const metaNbt = fs.readFileSync(path.join(here, '../data/chunkmeta.bin'));
    const n = Buffer.alloc(4);
    n.writeUInt32LE(1);
    out.push([Buffer.from('LevelChunkMetaDataDictionary'), Buffer.concat([n, META_HASH, metaNbt])]);
    return out;
  }
  save(dir, extra = []) {
    return writeDb(dir, [...this.entries(), ...extra]);
  }
}
export function levelDat(root) {
  const n = writeNbt(root),
    h = Buffer.alloc(8);
  h.writeInt32LE(10, 0);
  h.writeInt32LE(n.length, 4);
  return Buffer.concat([h, n]);
}
P('water');

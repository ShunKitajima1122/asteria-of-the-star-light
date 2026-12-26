// 建築DSL。ローカル座標(正面=+z=南)で描き、rotで向きを変えて配置する
// 向きの対応表は公式サーバー1.26.71で実測した値
import { P, AIR, PAL } from './lib/world.mjs';
import { hash3 } from './lib/noise.mjs';
import { B, I, Str, C, F, List, T, Tag } from './lib/nbt.mjs';
import { hidden } from './textcheck.mjs';
import { plain, ruby } from '../src/scripts/core/ruby.js';

const DIRS = ['n', 'e', 's', 'w'];
const VEC = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
const STAIR = { e: 0, w: 1, s: 2, n: 3 },
  FACE = { d: 0, u: 1, n: 2, s: 3, w: 4, e: 5 },
  CARD = { n: 'north', s: 'south', e: 'east', w: 'west' };
const DOOR = { s: 'east', n: 'west', e: 'north', w: 'south' }; // 外側の面 → cardinal_direction
const TRAP = { w: 0, e: 1, n: 2, s: 3 }; // 板が付く側
const VINE = { s: 1, w: 2, n: 4, e: 8 },
  LICH = { d: 1, u: 2, s: 4, w: 8, n: 16, e: 32 };
const BEDD = { s: 0, w: 1, n: 2, e: 3 },
  SIGN = { s: 0, w: 4, n: 8, e: 12 };
export const OPP = { n: 's', s: 'n', e: 'w', w: 'e' },
  RIGHT = { n: 'e', e: 's', s: 'w', w: 'n' },
  LEFT = { n: 'w', w: 's', s: 'e', e: 'n' };
/** 看板の文。{ } で囲んだ言葉には、フリガナが付く */
const signText = t => {
  const x = hidden(plain(t));
  if (x.length) throw new Error(`看板「${t}」の ${x.join(' ')} は、画面のフォントにありません`);
  return C({
    FilteredText: Str(''),
    HideGlowOutline: B(0),
    IgnoreLighting: B(1),
    PersistFormatting: B(1),
    SignTextColor: I(-16777216),
    Text: Str(ruby(t, true)),
    TextOwner: Str(''),
  });
};

const SG = wood => (wood === 'oak' ? '' : wood === 'dark_oak' ? 'darkoak_' : wood + '_'); // 看板のブロック名は木材ごとに命名が異なる
/** 素材: 文字列 / [名前,重み][] / パレット番号 / 関数 を世界座標に応じて1つに決める */
export function M(m, x, y, z, seed = 0) {
  if (typeof m === 'number') return m;
  if (typeof m === 'string') return P(m);
  if (typeof m === 'function') return M(m(x, y, z), x, y, z, seed);
  let t = 0;
  for (const e of m) t += e[1];
  let r = hash3(x, y, z, 77 + seed) * t;
  for (const e of m) {
    r -= e[1];
    if (r < 0) return typeof e[0] === 'number' ? e[0] : P(e[0]);
  }
  return P(m[0][0]);
}

export class Site {
  constructor(w, ox, oy, oz, rot = 0) {
    Object.assign(this, { w, ox, oy, oz, rot });
  }
  at(x, y, z) {
    let a = x,
      b = z;
    if (this.rot === 1) {
      a = -z;
      b = x;
    } else if (this.rot === 2) {
      a = -x;
      b = -z;
    } else if (this.rot === 3) {
      a = z;
      b = -x;
    }
    return [this.ox + a, this.oy + y, this.oz + b];
  }
  d(dir) {
    return DIRS.includes(dir) ? DIRS[(DIRS.indexOf(dir) + this.rot) & 3] : dir;
  }
  sub(x, y, z, rot = 0) {
    const [a, b, c] = this.at(x, y, z);
    return new Site(this.w, a, b, c, (this.rot + rot) & 3);
  }
  /** ローカル座標 → {x,y,z} (スクリプトへ渡す座標用。ブロック中心) */
  pt(x, y, z) {
    const [a, b, c] = this.at(x, y, z);
    return { x: a + 0.5, y: b, z: c + 0.5 };
  }
  yaw(dir) {
    return { s: 0, w: 90, n: 180, e: -90 }[this.d(dir)];
  }
  set(x, y, z, m) {
    const [a, b, c] = this.at(x, y, z);
    this.w.set(a, b, c, M(m, a, b, c));
    return this;
  }
  get(x, y, z) {
    return this.w.get(...this.at(x, y, z));
  }
  isAir(x, y, z) {
    return this.get(x, y, z) === AIR;
  }
  put(x, y, z, m) {
    if (this.isAir(x, y, z)) this.set(x, y, z, m);
    return this;
  }
  box(x0, y0, z0, x1, y1, z1, m) {
    if (x0 > x1) [x0, x1] = [x1, x0];
    if (y0 > y1) [y0, y1] = [y1, y0];
    if (z0 > z1) [z0, z1] = [z1, z0];
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) this.set(x, y, z, m);
    return this;
  }
  clear(x0, y0, z0, x1, y1, z1) {
    return this.box(x0, y0, z0, x1, y1, z1, AIR);
  }
  /** 四方の壁だけ */
  walls(x0, y0, z0, x1, y1, z1, m) {
    this.box(x0, y0, z0, x1, y1, z0, m);
    this.box(x0, y0, z1, x1, y1, z1, m);
    this.box(x0, y0, z0, x0, y1, z1, m);
    this.box(x1, y0, z0, x1, y1, z1, m);
    return this;
  }
  /** 円柱 (r0=内径で中空) */
  cyl(cx, cz, r, y0, y1, m, r0 = -1) {
    const R = Math.ceil(r);
    for (let a = -R; a <= R; a++)
      for (let b = -R; b <= R; b++) {
        const d = Math.hypot(a, b);
        if (d <= r && d > r0) for (let y = y0; y <= y1; y++) this.set(cx + a, y, cz + b, m);
      }
    return this;
  }
  /** なだらかな地盤: 指定範囲の下を固体まで埋める */
  footing(x0, z0, x1, z1, y, m) {
    if (x0 > x1) [x0, x1] = [x1, x0];
    if (z0 > z1) [z0, z1] = [z1, z0];
    for (let x = x0; x <= x1; x++)
      for (let z = z0; z <= z1; z++)
        for (let k = y; k > y - 24; k--) {
          const [a, b, c] = this.at(x, k, z);
          const i = this.w.info(a, b, c);
          if (i.solid && i.full && k < y) break;
          this.w.set(a, b, c, M(m, a, b, c));
        }
    return this;
  }
  stair(x, y, z, name, dir, up = false) {
    return this.set(x, y, z, P(name, { dir: STAIR[this.d(dir)], up }));
  }
  slab(x, y, z, name, top = false) {
    return this.set(x, y, z, P(name, { half: top ? 'top' : 'bottom' }));
  }
  log(x, y, z, name, axis = 'y') {
    return this.set(x, y, z, P(name, { axis: axis === 'y' ? 'y' : (axis === 'x') === !(this.rot & 1) ? 'x' : 'z' }));
  }
  beam(x0, y0, z0, x1, y1, z1, name) {
    const ax = x0 !== x1 ? 'x' : z0 !== z1 ? 'z' : 'y';
    const [a, b] = ax === 'x' ? [x0, x1] : ax === 'z' ? [z0, z1] : [y0, y1];
    for (let i = Math.min(a, b); i <= Math.max(a, b); i++)
      this.log(ax === 'x' ? i : x0, ax === 'y' ? i : y0, ax === 'z' ? i : z0, name, ax);
    return this;
  }
  door(x, y, z, name, ext, { hinge = false, open = false } = {}) {
    const st = { cardinal: DOOR[this.d(ext)], open, door_hinge_bit: hinge };
    this.set(x, y, z, P(name, { ...st, upper_block_bit: false }));
    return this.set(x, y + 1, z, P(name, { ...st, upper_block_bit: true }));
  }
  trap(x, y, z, name, side, { open = true, up = false } = {}) {
    return this.set(x, y, z, P(name, { direction: TRAP[this.d(side)], open, up }));
  }
  torch(x, y, z, side, name = 'torch') {
    return this.set(x, y, z, P(name, { torch_facing_direction: side ? CARD[this.d(side)] : 'top' }));
  }
  ladder(x, y, z, side) {
    return this.set(x, y, z, P('ladder', { facing: FACE[this.d(OPP[side])] }));
  }
  vine(x, y, z, side) {
    return this.put(x, y, z, P('vine', { vine_direction_bits: VINE[this.d(side)] }));
  }
  lichen(x, y, z, side) {
    return this.put(
      x,
      y,
      z,
      P('glow_lichen', { multi_face_direction_bits: LICH[side === 'u' || side === 'd' ? side : this.d(side)] }),
    );
  }
  card(x, y, z, name, dir, extra = {}) {
    return this.set(x, y, z, P(name, { cardinal: CARD[this.d(dir)], ...extra }));
  }
  facing(x, y, z, name, dir, extra = {}) {
    return this.set(x, y, z, P(name, { facing: FACE[dir === 'u' || dir === 'd' ? dir : this.d(dir)], ...extra }));
  }
  lantern(x, y, z, hanging = false, name = 'lantern') {
    return this.set(x, y, z, P(name, { hanging }));
  }
  /** 天井から鎖で吊るす灯り */
  hang(x, yTop, z, len, name = 'lantern') {
    for (let i = 0; i < len; i++) this.set(x, yTop - i, z, P('iron_chain'));
    return this.lantern(x, yTop - len, z, true, name);
  }
  be(x, y, z, id, tags = {}) {
    const [a, b, c] = this.at(x, y, z);
    this.w.setBE(a, b, c, id, tags);
    return this;
  }
  chest(x, y, z, dir) {
    this.card(x, y, z, 'chest', dir);
    return this.be(x, y, z, 'Chest', { Findable: B(0), Items: List(T.Compound, []) });
  }
  sign(x, y, z, dir, text, wood = 'spruce') {
    this.set(x, y, z, P(SG(wood) + 'standing_sign', { ground_sign_direction: SIGN[this.d(dir)] }));
    return this.be(x, y, z, 'Sign', { FrontText: signText(text), BackText: signText(''), IsWaxed: B(1) });
  }
  wallSign(x, y, z, dir, text, wood = 'spruce') {
    this.facing(x, y, z, SG(wood) + 'wall_sign', dir);
    return this.be(x, y, z, 'Sign', { FrontText: signText(text), BackText: signText(''), IsWaxed: B(1) });
  }
  bed(x, y, z, headDir, color = 11) {
    const v = VEC[headDir];
    const st = o => P('bed', { direction: BEDD[this.d(headDir)], head_piece_bit: o });
    this.set(x, y, z, st(false));
    this.be(x, y, z, 'Bed', { color: B(color) });
    this.set(x + v[0], y, z + v[1], st(true));
    return this.be(x + v[0], y, z + v[1], 'Bed', { color: B(color) });
  }
  banner(x, y, z, dir, base, patterns = []) {
    this.facing(x, y, z, 'wall_banner', dir);
    return this.be(x, y, z, 'Banner', {
      Base: I(base),
      Type: I(0),
      Patterns: List(
        T.Compound,
        patterns.map(([p, c]) => C({ Color: I(c), Pattern: Str(p) })),
      ),
    });
  }
  flagpole(x, y, z, dir, base, patterns = []) {
    this.set(x, y, z, P('standing_banner', { ground_sign_direction: SIGN[this.d(dir)] }));
    return this.be(x, y, z, 'Banner', {
      Base: I(base),
      Type: I(0),
      Patterns: List(
        T.Compound,
        patterns.map(([p, c]) => C({ Color: I(c), Pattern: Str(p) })),
      ),
    });
  }
  pot(x, y, z, plant) {
    this.set(x, y, z, 'flower_pot');
    const p = PAL[P(plant)];
    return this.be(x, y, z, 'FlowerPot', {
      PlantBlock: C({ name: Str('minecraft:' + p.name), states: C({}), version: I(18168865) }),
    });
  }
  campfire(x, y, z, lit = true, soul = false) {
    this.set(x, y, z, P(soul ? 'soul_campfire' : 'campfire', { extinguished: !lit }));
    return this;
  }
  barrel(x, y, z, dir = 'u') {
    this.facing(x, y, z, 'barrel', dir);
    return this.be(x, y, z, 'Barrel', { Findable: B(0), Items: List(T.Compound, []) });
  }

  // ---------- 屋根 ----------
  /** 切妻屋根。ridge='x'なら棟がx方向 */
  gable(x0, z0, x1, z1, y, { stairs, slab, block, wall, over = 1, ridge = 'x', window = null }) {
    const along = ridge === 'x';
    const [a0, a1, b0, b1] = along ? [x0, x1, z0, z1] : [z0, z1, x0, x1];
    const S = (a, yy, b, fn) => (along ? fn(a, yy, b) : fn(b, yy, a));
    const lo = along ? 's' : 'e',
      hi = along ? 'n' : 'w';
    const half = Math.floor((b1 - b0) / 2),
      odd = (b1 - b0) % 2 === 0;
    for (let k = -over; k <= half; k++) {
      const yy = y + k;
      const lb = b0 + k,
        hb = b1 - k;
      if (lb > hb) break;
      for (let a = a0 - over; a <= a1 + over; a++) {
        if (lb === hb) {
          S(a, yy, lb, (X, Y, Z) => this.slab(X, Y, Z, slab));
          S(a, yy - 1, lb, (X, Y, Z) => this.put(X, Y, Z, block));
        } else {
          S(a, yy, lb, (X, Y, Z) => this.stair(X, Y, Z, stairs, lo));
          S(a, yy, hb, (X, Y, Z) => this.stair(X, Y, Z, stairs, hi));
          if (k > -over && (a < a0 || a > a1)) {
            S(a, yy - 1, lb, (X, Y, Z) => this.stair(X, Y, Z, stairs, hi, true));
            S(a, yy - 1, hb, (X, Y, Z) => this.stair(X, Y, Z, stairs, lo, true));
          }
        }
      }
      if (k >= 0)
        for (const a of [a0, a1]) for (let b = lb + 1; b < hb; b++) S(a, yy, b, (X, Y, Z) => this.set(X, Y, Z, wall));
    }
    if (!odd) {
      const yy = y + half + 1;
      const m = b0 + half;
      for (let a = a0 - over; a <= a1 + over; a++)
        for (const b of [m, m + 1]) S(a, yy, b, (X, Y, Z) => this.slab(X, Y, Z, slab));
    }
    if (window && half >= 3)
      for (const [a, dir] of [
        [a0, along ? 'w' : 'n'],
        [a1, along ? 'e' : 's'],
      ]) {
        const m = (b0 + b1) >> 1;
        for (let k = 1; k <= Math.min(2, half - 2); k++) S(a, y + k, m, (X, Y, Z) => this.set(X, Y, Z, window));
      }
    return y + half + 1;
  }
  /** 円錐屋根 */
  cone(cx, cz, r, y, h, m, tip) {
    for (let k = 0; k <= h; k++) {
      const rr = r * Math.pow(1 - k / (h + 0.5), 0.82);
      const R = Math.ceil(rr);
      for (let a = -R; a <= R; a++)
        for (let b = -R; b <= R; b++) {
          const d = Math.hypot(a, b);
          if (d <= rr && d > rr - 1.6) this.set(cx + a, y + k, cz + b, m);
        }
    }
    if (tip) this.set(cx, y + h + 1, cz, tip);
    return this;
  }
  pyramidRoof(x0, z0, x1, z1, y, { stairs, block, slab }, over = 1) {
    let k = -over;
    for (; ; k++) {
      const a0 = x0 + k,
        a1 = x1 - k,
        b0 = z0 + k,
        b1 = z1 - k;
      if (a0 > a1 || b0 > b1) break;
      const yy = y + k;
      if (a1 - a0 < 1 || b1 - b0 < 1) {
        this.box(a0, yy, b0, a1, yy, b1, P(slab));
        k++;
        break;
      }
      for (let a = a0; a <= a1; a++) {
        this.stair(a, yy, b0, stairs, 's');
        this.stair(a, yy, b1, stairs, 'n');
      }
      for (let b = b0 + 1; b < b1; b++) {
        this.stair(a0, yy, b, stairs, 'e');
        this.stair(a1, yy, b, stairs, 'w');
      }
    }
    return y + k;
  }
}
export { VEC, DIRS, CARD };

// 共通の素材セット
export const MIX = {
  brick: [
    ['stone_bricks', 8],
    ['cracked_stone_bricks', 2],
    ['mossy_stone_bricks', 1.3],
    ['andesite', 1],
  ],
  oldBrick: [
    ['stone_bricks', 5],
    ['cracked_stone_bricks', 3],
    ['mossy_stone_bricks', 3],
    ['mossy_cobblestone', 1],
  ],
  cobble: [
    ['cobblestone', 5],
    ['mossy_cobblestone', 2],
    ['stone', 2],
    ['andesite', 1],
  ],
  pave: [
    ['stone_bricks', 4],
    ['polished_andesite', 3],
    ['smooth_stone', 2],
    ['andesite', 2],
    ['gravel', 0.5],
  ],
  dark: [
    ['polished_blackstone_bricks', 6],
    ['cracked_polished_blackstone_bricks', 2.5],
    ['blackstone', 1.6],
    ['deepslate_bricks', 1.2],
  ],
  deep: [
    ['deepslate_bricks', 5],
    ['cracked_deepslate_bricks', 2],
    ['deepslate_tiles', 2],
    ['cracked_deepslate_tiles', 1],
  ],
  sand: [
    ['smooth_sandstone', 5],
    ['cut_sandstone', 3],
    ['sandstone', 3],
    ['chiseled_sandstone', 0.3],
  ],
  ice: [
    ['packed_ice', 6],
    ['blue_ice', 2],
    ['snow', 2],
  ],
};

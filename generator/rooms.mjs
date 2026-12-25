// 暮らしの道具: 家具と、住人の居場所を描く
//   居場所(MD.spots)は、住人が立つ・座る・眠る場所。だれがいつ使うかは src/scripts/data/life.js の表で決め、そこまでの道は life.mjs が作る
//   建物と同じ向き(正面=+z)で書く。dir は、住人が向く方向
import { P, AIR } from './lib/world.mjs';
import { OPP, VEC } from './kit.mjs';
/** 姿勢の番号。aster:pose と同じ(src/scripts/data/life.js の POSE) */
const SIT = 2,
  SLEEP = 3,
  KNEEL = 4;

export class Room {
  constructor(MD, s, place) {
    this.MD = MD;
    this.s = s;
    this.place = place;
  }
  /** 立つ居場所。o: act=していること hold=手に持つ物 pose=姿勢 dx,dz=マスの中でのずれ */
  spot(id, x, y, z, dir, act = '', hold = '', { pose = 0, dx = 0, dz = 0, dy = 0, on = '' } = {}) {
    const { MD, s } = this;
    if (MD.spots[id]) throw new Error('居場所の名前が重なっている ' + id);
    const a = s.pt(x, y, z),
      [vx, vz] = VEC[s.d('e')],
      [wx, wz] = VEC[s.d('s')];
    MD.spots[id] = {
      x: a.x + vx * dx + wx * dz,
      y: a.y + dy,
      z: a.z + vz * dx + wz * dz,
      yaw: s.yaw(dir),
      place: this.place,
      ...(pose ? { pose } : {}),
      ...(act ? { act } : {}),
      ...(hold ? { hold } : {}),
      cell: s.at(x, y, z),
      on,
      front: VEC[s.d(dir)],
    };
    return this;
  }
  kneel(id, x, y, z, dir, act, hold) {
    return this.spot(id, x, y, z, dir, act, hold, { pose: KNEEL });
  }
  /** いす。背もたれは、座る人の後ろ */
  chair(x, y, z, dir, wood = 'spruce_stairs') {
    this.s.stair(x, y, z, wood, OPP[dir]);
    this.MD.chairs.push(this.s.at(x, y, z));
    return this;
  }
  /** いすと、そこに座る居場所 */
  seat(id, x, y, z, dir, act = '', hold = '', wood) {
    return this.chair(x, y, z, dir, wood).sit(id, x, y, z, dir, act, hold);
  }
  /** もうある段差に座る居場所。体の後ろが、背もたれに付く */
  sit(id, x, y, z, dir, act = '', hold = '', o = {}) {
    const [a, b] = VEC[dir];
    return this.spot(id, x, y, z, dir, act, hold, { pose: SIT, dx: a * 0.125, dz: b * 0.125, on: 'chair', ...o });
  }
  /** 地べたに座る */
  ground(id, x, y, z, dir, act = '', hold = '') {
    return this.spot(id, x, y, z, dir, act, hold, { pose: SIT, dy: -0.5, on: 'floor' });
  }
  /** ベッド。(x,z)が足もと、head がまくらの方向。id を付けると、眠る居場所になる */
  bed(id, x, y, z, head, color = 11) {
    this.s.bed(x, y, z, head, color);
    const [a, b] = VEC[head];
    if (id) this.spot(id, x, y, z, OPP[head], '', 'blanket', { pose: SLEEP, dx: a / 2, dz: b / 2, on: 'bed' });
    return this;
  }
  /** 天板だけの机。上に物を置ける */
  table(x, y, z, on, wood = 'spruce_slab') {
    this.s.slab(x, y, z, wood, true);
    if (on) this.s.set(x, y + 1, z, on);
    return this;
  }
  /** 上の階への階段。(x,z)が1段目で、dir へのぼる。n=段の数(天井の高さ+1)。上の階の床に穴をあけ、open の側に手すりを付ける */
  up(x, y, z, dir, n, { wood = 'spruce', open = null, rail = 'spruce_fence' } = {}) {
    const { s } = this,
      [a, b] = VEC[dir];
    for (let k = 0; k < n; k++) {
      const X = x + a * k,
        Z = z + b * k;
      s.stair(X, y + k, Z, wood + '_stairs', dir);
      // 頭がつかえないように、上の3マスをあける
      for (let h = 1; h <= 3; h++) if (y + k + h <= y + n + 1) s.set(X, y + k + h, Z, AIR);
      if (k && k < n - 1) s.stair(X, y + k - 1, Z, wood + '_stairs', OPP[dir], true);
    }
    if (open) {
      const [c, d] = VEC[open];
      for (let k = n - 4; k < n; k++) s.set(x + a * k + c, y + n, z + b * k + d, rail);
      s.set(x + a * (n - 5) + c, y + n, z + b * (n - 5) + d, rail);
      s.set(x + a * (n - 5), y + n, z + b * (n - 5), rail);
    }
    return this;
  }
  /** たな。向きの前に、つぼや本が並んで見える */
  shelf(x, y, z, dir, wood = 'spruce') {
    this.s.card(x, y, z, wood + '_shelf', dir);
    return this;
  }
  candle(x, y, z, n = 1, name = 'candle') {
    this.s.set(x, y, z, P(name, { candles: n - 1, lit: true }));
    return this;
  }
}
/** 物語が進むと置きかわるマス。key の出来事のあとに after になる(src/scripts/systems/town.js)。いま置いてある物は、書き出すときに読む */
export const turn = (MD, key, s, x, y, z, after) =>
  (MD.turns[key] ??= []).push([...s.at(x, y, z), typeof after === 'number' ? after : P(after)]);

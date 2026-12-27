// 技で舞台に出てくる物(根・石柱・氷の柱など)の出し入れ。一覧は data/scenery.js、形と動きは generator/art/scenery.mjs
//   見た目だけの物で、人を傷つけない。傷は combat.js の hazard で与え、当たる時(at)を合わせて出す
import { SCENERY, SOLID } from '../data/scenery.js';
import { dim, players, later, rnd, hd, up, yawOf } from './util.js';
import { fx, snd } from './fx.js';
const KINDS = Object.keys(SCENERY);
/** @typedef {{ kind: string, l: any, e: any, yaw: number, solid: boolean, over: boolean, drop: () => void, shatter: () => void, topple: (d: any) => number, remove: () => void }} Prop */
/**
 * 1つ出す。
 *   at … 出きる時(ティック)。予兆の光が消える時に合わせる。run では、走りだす時
 *   stay … 出きってから引っこむまで。Infinity なら、drop を呼ぶまで残る
 *   d … 向き  len … 進む長さ(マス)  size … 大きさ  solid … 通りぬけられない物にする
 * @returns {Prop}
 */
export function raise(kind, l, { at = 0, stay = 10, d = null, len = 0, size = 1, solid = false } = {}) {
  const K = SCENERY[kind],
    wait = Math.max(0, Math.round(at - (K.in ?? 0))),
    rest = K.speed ? len / K.speed : stay;
  const s = {
    kind,
    l: { x: l.x, y: l.y, z: l.z },
    yaw: d ? yawOf(d) : rnd(360),
    e: null,
    solid: false,
    over: false,
    drop() {
      if (s.over) return;
      s.over = true;
      if (!s.e?.isValid) return;
      if (s.solid) s.e.triggerEvent('aster:soft');
      s.e.setProperty('aster:up', 2);
      later((K.out ?? 0) + 2, s.remove, 'scenery');
    },
    /** その場で砕く */
    shatter() {
      if (s.over) return;
      const [id, pitch, dust, c] = K.crack;
      s.remove();
      snd(id, s.l, 1, pitch);
      for (const y of [0.6, 1.6, 2.6]) fx.burst(dust, up(s.l, y), c, 10, 0.7);
    },
    /** 向き d へ倒す。倒れきるまでの長さ(ティック)を返す */
    topple(d) {
      if (s.over || !s.e?.isValid) return K.fall ?? 0;
      s.over = true;
      if (s.solid) s.e.triggerEvent('aster:soft');
      s.e.setProperty('aster:len', Math.round((((yawOf(d) - s.yaw) % 360) + 360) / 6) % 60);
      s.e.setProperty('aster:up', 3);
      later((K.fall ?? 0) + 10, s.remove, 'scenery');
      return K.fall ?? 0;
    },
    remove() {
      s.over = true;
      if (s.e?.isValid) s.e.remove();
    },
  };
  const show = wait => {
    if (s.over) return;
    const e = dim().spawnEntity('aster:scenery', s.l, { initialRotation: s.yaw });
    e.setProperty('aster:v', KINDS.indexOf(kind));
    e.setProperty('aster:wait', Math.min(200, wait));
    e.setProperty('aster:len', Math.min(60, Math.round(len)));
    e.setProperty('aster:size', Math.min(60, Math.round(size * 10)));
    e.setProperty('aster:up', 1);
    s.e = e;
  };
  // 中に人がいるうちは、固くしない。はさまって動けなくなるため
  const settle = () => {
    if (s.over || !s.e?.isValid) return;
    if (players().some(p => hd(p.location, s.l) < SOLID[0] / 2 + 0.4 && Math.abs(p.location.y - s.l.y) < SOLID[1]))
      return void later(2, settle, 'scenery');
    s.e.triggerEvent('aster:solid');
    s.solid = true;
  };
  if (K.late && wait) later(wait, () => show(0), 'scenery');
  else show(wait);
  if (solid) later(at, settle, 'scenery');
  if (rest < Infinity) later(at + rest, s.drop, 'scenery');
  return s;
}

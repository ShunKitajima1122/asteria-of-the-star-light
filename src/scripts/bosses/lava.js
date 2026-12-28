// 溶岩に変わる床。炎竜ヴォルガの舞台で使う
//   絵は、マス目に合わせた板(generator/art/scenery.mjs の magma・rim・rim2)。どこが溶岩かも、同じマス目で決める
//   本物の溶岩のブロックは置かない。戦いの途中でワールドを閉じると、床が元に戻らないため
import { circle, edge, fl, fx, hd, hurtPlayer, inA, later, now, P, prop, props, ring, up } from './common.js';
import { LAVA } from '../data/scenery.js';
const RIMS = ['rim', 'rim2'],
  /** 板の向き。マス目に合わせる */
  SOUTH = { x: 0, y: 0, z: 1 },
  /** ここまでなら、溶岩を踏んでも傷つかない(ティック)。よけたはずみで踏んだだけでは、倒れないように */
  GRACE = 10,
  /** 溶岩だまりの予兆の半径。マス目の角のぶんだけ、板は円からはみ出すので、少し広く光らせる */
  GLOW = 3.7,
  /** もう溶岩に変わっている、溶岩だまり */
  hot = new WeakSet();
/** 溶岩の床に立ち続けたときに、10ティックごとに受ける傷 */
export const BURN = 0.8;
const tile = l => ({ x: Math.floor(l.x) + 0.5, y: l.y, z: Math.floor(l.z) + 0.5 });
/** 場所 l の床が、溶岩になっているか */
export function molten(B, l) {
  const c = tile(l);
  return (
    Math.abs(l.y - B.y) < 1.6 &&
    ((B.rim > 0 && hd(c, B.A) >= edge(B)) || props(B, 'magma').some(s => hot.has(s) && hd(c, s.l) < LAVA.magma + 0.1))
  );
}
/** 溶岩だまり: 場所 l のまわりの床が、t ティック後に溶岩に変わり、stay ティックで元に戻る */
export function lake(B, l, t, stay, m, o) {
  const c = fl(B, tile(l)),
    s = prop(B, 'magma', c, { at: t, stay, d: SOUTH });
  circle(B, c, GLOW, t, m, { ...o, tag: { lava: true }, then: () => hot.add(s) });
}
/** ふちの n 段めが、t ティック後に溶岩に変わり、足場が狭くなる。戦いが終わるまで、元に戻らない */
export function shrink(B, n, t, m, o) {
  B.rim = n - 1;
  const out = edge(B) + 1;
  B.brim[n - 1] = { s: prop(B, RIMS[n - 1], B.A, { at: t, stay: Infinity, d: SOUTH }), t: now() };
  ring(B, B.A, LAVA[RIMS[n - 1]][0] - 0.8, out, t, m, { ...o, tag: { lava: true }, then: () => (B.rim = n) });
}
/** 2ティックごとに呼ぶ。溶岩の床に立っている人を焼く */
export function scorch(B) {
  // 出した物は120秒で消えるので(generator/packs.mjs の timer)、その前に、同じ物と入れかえる
  B.brim.forEach((b, i) => {
    if (now() - b.t < 2000) return;
    later(6, b.s.remove);
    B.brim[i] = { s: prop(B, RIMS[i], B.A, { stay: Infinity, d: SOUTH, len: 1 }), t: now() };
  });
  for (const p of inA(B)) {
    const r = P(p);
    if (r.invul > now() || !molten(B, p.location)) {
      r.heat = 0;
      continue;
    }
    r.heat = (r.heat ?? 0) + 2;
    if (r.heat % 6 === 2) fx.burst('flames', up(p.location, 0.2), 'orange', 5, 0.4);
    if (r.heat < GRACE || (r.heat - GRACE) % 10) continue;
    // 焼かれている間に、ほかの攻撃が効かなくならないように、傷のあとの無敵は付けない
    const m = r.mercy;
    hurtPlayer(p, B.f, BURN, { floor: true });
    r.mercy = m;
  }
}

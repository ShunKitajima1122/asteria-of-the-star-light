// 観戦の手足と仕掛けが、なめらかに動くか。npm run check から使う
//   再生の時刻は、1秒に20回だけ、性質の値で届く。画面はその3倍ほど描き直すので、間を画面の側の式がつなぐ
import * as REPLAY from '../../generator/art/replay.mjs';
import * as STAGE from '../../generator/art/scenery.mjs';
import { SCENERY } from '../../src/scripts/data/scenery.js';
import { film } from '../preview/pose.mjs';

/** 1ティックに描き直す回数(1秒に60コマ) */
const N = 3;
const flat = ({ bones }) => Object.values(bones).flatMap(b => [...b.rotation, ...b.position, ...b.scale]);
/** 2つの姿勢の、いちばん大きいちがい */
const gap = (a, b) => Math.max(...flat(a).map((x, i) => Math.abs(x - flat(b)[i])));
const shoot = (shots, n) => Array.from({ length: n }, () => shots.next().value());

export function checkGlide() {
  const bad = [];
  // 手足。歩いて止まるまでの値を1ティックずつ送り、画面の1コマごとの動きを見る
  const swing = t => (t < 40 ? Math.round(38 * Math.sin(t * 0.58)) : 0),
    p = { stride: 0, raise: 0 };
  const walk = shoot(
    film(
      { INIT: REPLAY.LIMBS.initialize, SETUP: REPLAY.LIMBS.pre_animation, ANIMATE: ['replay'] },
      REPLAY.walk.animations,
      p,
      {
        n: N,
        each: t => {
          p.stride = swing(t);
          p.raise = t < 20 ? 0 : Math.max(0, 78 - (t - 20) * 11);
        },
      },
    ),
    N * 60,
  );
  for (const bone of ['rightLeg', 'rightArm']) {
    const a = walk.map(s => s.bones[bone].rotation[0]),
      most = l => Math.max(...l.map(Math.abs)),
      step = most(a.slice(1).map((x, i) => x - a[i])),
      tick = most(a.slice(N).map((x, i) => x - a[i]));
    if (step > tick / N + 0.5)
      bad.push(`${bone}: 1ティックに${tick.toFixed(0)}度動くうち、${step.toFixed(0)}度を、画面の1コマで動いている`);
  }
  if (Math.abs(walk.at(-1).bones.rightLeg.rotation[0]) > 0.01) bad.push('rightLeg: 止まっても、足がそろわない');
  // 仕掛け。本編の式と同じ形で動き、止めている間は動かない
  for (const [v, kind] of Object.keys(SCENERY).entries()) {
    const q = { v, up: 1, wait: 10, len: 8, size: 10, age: 0 },
      total = 40,
      main = shoot(film(STAGE, STAGE.ANIMATIONS.animations, q, { n: N }), N * total),
      replay = shoot(
        film(
          { ...STAGE, INIT: REPLAY.SCENERY.initialize, SETUP: REPLAY.SCENERY.pre_animation },
          STAGE.ANIMATIONS.animations,
          q,
          { n: N, each: t => (q.age = Math.min(t, total - 8) * 4) },
        ),
        N * total,
      );
    // 届いた値へ1ティックかけて向かうので、そのぶんだけ遅れる
    const late = N - 1,
      off = Math.max(...replay.slice(late, N * (total - 8)).map((s, i) => gap(s, main[i]))),
      rest = gap(replay[N * (total - 6)], replay.at(-1));
    if (off > 0.01) bad.push(`${kind}: 本編と違う動き方をする(ちがい ${off.toFixed(2)})`);
    if (rest > 0.01) bad.push(`${kind}: 一時停止しても動く(ちがい ${rest.toFixed(2)})`);
  }
  return bad;
}

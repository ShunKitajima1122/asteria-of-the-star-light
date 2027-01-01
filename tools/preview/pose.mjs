// 動きの式を計算して、ある時刻の姿勢を作る。式の書きまちがいを、ゲームを開かずに目で見つけるための物
//   ゲームの式(Molang)のうち、gestures.mjs と scenery.mjs で使っている書き方だけが分かる
import * as FOLK from '../../generator/art/gestures.mjs';
import * as STAGE from '../../generator/art/scenery.mjs';
import { SCENERY } from '../../src/scripts/data/scenery.js';
const RAD = Math.PI / 180;
const math = {
  ...Object.fromEntries(['abs', 'min', 'max', 'sqrt', 'pow', 'floor'].map(k => [k, Math[k]])),
  sin: d => Math.sin(d * RAD),
  cos: d => Math.cos(d * RAD),
  mod: (a, b) => a % b,
  clamp: (x, a, b) => Math.max(a, Math.min(b, x)),
};
const cache = new Map();
/** 式の値。文字でなければ、そのまま返す */
const value = (e, q, v) => {
  if (typeof e !== 'string') return e;
  if (!cache.has(e)) cache.set(e, new Function('math', 'q', 'v', `return +(${e.trim() || '1'})`));
  const n = cache.get(e)(math, q, v);
  if (!Number.isFinite(n)) throw new Error(`式の値が数にならない: ${e}`);
  return n;
};
const run = (l, q, v) => {
  for (const line of l) {
    if (!cache.has(line)) cache.set(line, new Function('math', 'q', 'v', line.replace(/ = (.*);$/, ' = +($1);')));
    cache.get(line)(math, q, v);
  }
};
/**
 * 式の組 set を、性質 p で動かす。1ティックに n 回、画面が描かれるたびに、そのときの姿勢(下の pose)を返す関数を渡す。
 *   each は、1ティックごとに p を変える関数。late は、画面の側の時計のずれ(秒)
 */
export function* film({ INIT, SETUP, ANIMATE, SCALE = 1 }, animations, p, { n = 1, late = 0, each } = {}) {
  const q = { property: k => p[k.replace('aster:', '')], life_time: 0, delta_time: 0.05 / n },
    v = {};
  run(INIT, q, v);
  for (let i = 0; ; i++) {
    q.life_time = i / n / 20 + late;
    if (i % n === 0) each?.(i / n);
    run(SETUP, q, v);
    yield () => pose({ ANIMATE, SCALE }, animations, q, v);
  }
}
/** 骨ごとの回転・位置・大きさ */
function pose({ ANIMATE, SCALE }, animations, q, v) {
  const out = {};
  for (const e of ANIMATE) {
    const [id, when] = typeof e === 'string' ? [e, '1'] : Object.entries(e)[0],
      w = value(when, q, v);
    if (!w) continue;
    for (const [b, o] of Object.entries(animations['animation.aster.' + id].bones)) {
      const t = (out[b] ??= { rotation: [0, 0, 0], position: [0, 0, 0], scale: [1, 1, 1] });
      for (const k of ['rotation', 'position']) o[k]?.forEach((x, i) => (t[k][i] += value(x, q, v) * w));
      o.scale?.forEach((x, i) => (t.scale[i] *= 1 + (value(x, q, v) - 1) * w));
    }
  }
  return { bones: out, size: value(SCALE, q, v) };
}
/** ticks ティックたったときの姿勢 */
function play(set, animations, p, ticks, late, each) {
  const shots = film(set, animations, p, { late, each });
  for (let t = 0; t < ticks; t++) shots.next();
  return shots.next().value();
}
/** 住人が、性質 props のまま seconds 秒たったときの姿勢。every は、仕事の音が鳴る間(ティック)
 *  late は、画面の側の時計のずれ(秒) */
export function poseOf({ every = 0, late = 0, ...props }, seconds = 3) {
  const p = { v: 0, pose: 0, act: 0, hold: 0, look: 0, beat: 0, ...props };
  return play(FOLK, FOLK.GESTURES.animations, p, Math.round(seconds * 20), late, t => {
    if (every) p.beat = Math.floor(t / every) % 2;
  });
}
/** 技で出てくる物 kind が、現れてから ticks ティックたったときの姿勢。wait で動きだし、drop で引っこみ、fall で倒れ始める */
export function stageOf(kind, ticks, { wait = 10, len = 0, size = 10, drop = Infinity, fall = Infinity } = {}) {
  const p = { v: Object.keys(SCENERY).indexOf(kind), up: 1, wait, len, size };
  return play(STAGE, STAGE.ANIMATIONS.animations, p, ticks, 0, t => {
    if (t >= drop) p.up = 2;
    if (t >= fall) p.up = 3;
  });
}

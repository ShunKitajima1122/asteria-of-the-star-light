// 住人の動きの式を計算して、ある時刻の姿勢を作る。gestures.mjs の書きまちがいを、ゲームを開かずに目で見つけるための物
//   ゲームの式(Molang)のうち、gestures.mjs で使っている書き方だけが分かる
import { INIT, SETUP, ANIMATE, GESTURES, SCALE } from '../../generator/art/gestures.mjs';
const RAD = Math.PI / 180;
const math = {
  ...Object.fromEntries(['abs', 'min', 'max', 'sqrt', 'pow'].map(k => [k, Math[k]])),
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
/** 性質 props のまま seconds 秒たったときの、骨ごとの回転・位置・大きさ。every は、仕事の音が鳴る間(ティック)
 *  late は、画面の側の時計のずれ(秒) */
export function poseOf({ every = 0, late = 0, ...props }, seconds = 3) {
  const p = { v: 0, pose: 0, act: 0, hold: 0, look: 0, beat: 0, ...props },
    q = { property: k => p[k.replace('aster:', '')], life_time: 0, delta_time: 0.05 },
    v = {};
  run(INIT, q, v);
  for (let t = 0; t <= Math.round(seconds * 20); t++) {
    q.life_time = t / 20 + late;
    if (every) p.beat = Math.floor(t / every) % 2;
    run(SETUP, q, v);
  }
  const out = {};
  for (const e of ANIMATE) {
    const [id, when] = typeof e === 'string' ? [e, '1'] : Object.entries(e)[0],
      w = value(when, q, v);
    if (!w) continue;
    for (const [b, o] of Object.entries(GESTURES.animations['animation.aster.' + id].bones)) {
      const t = (out[b] ??= { rotation: [0, 0, 0], position: [0, 0, 0], scale: [1, 1, 1] });
      for (const k of ['rotation', 'position']) o[k]?.forEach((x, i) => (t[k][i] += value(x, q, v) * w));
      o.scale?.forEach((x, i) => (t.scale[i] *= 1 + (value(x, q, v) - 1) * w));
    }
  }
  return { bones: out, size: value(SCALE, q, v) };
}

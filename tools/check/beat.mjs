// 仕事の音と、手の動きがそろうか。npm run check から使う
//   音はサーバーが鳴らし、動きは画面の側が作る。一振りの始まり(aster:beat)が届いてからの腕の形を計算して、調べる
import { ACT, BEAT, SNAP } from '../../src/scripts/data/life.js';
import { poseOf } from '../preview/pose.mjs';

const SWAY = 4, // 息づかいなど、ほかの動きによるゆれ(度)
  JUST = 8, // 音の鳴る前後の、これだけの間(ティック)には、腕が動いている
  // 画面の側の時計は、住人がその画面に現れたときに始まる。どこから始まっても、そろわなければならない
  LATE = [0, 0.35, 0.8],
  // ときどきするしぐさの、いちばん短い間(ティック)。拍子木の続けざまの打ち方と、食堂での速い曲
  SHORT = { clap: 9, strum: 4 };

export function checkBeat() {
  const bad = new Set();
  /** gap ティックごとに始まり、hit ティック後に音が鳴るしぐさ */
  const look = (act, gap, hit) => {
    for (const late of LATE) {
      // 動きがなじんだあとの一振りを、始まりの瞬間から1ティックずつ
      const arm = Array.from(
          { length: gap + 1 },
          (_, i) => poseOf({ act: ACT[act], every: gap, late }, (gap * 9 + i) / 20).bones.arm_r.rotation,
        ),
        range = [0, 1, 2].map(k => {
          const l = arm.map(a => a[k]);
          return { lo: Math.min(...l), hi: Math.max(...l) };
        }),
        wide = range.map(r => r.hi - r.lo),
        k = wide.indexOf(Math.max(...wide)),
        a = arm.map(r => r[k]),
        moved = (i, j) => Math.abs(a[Math.min(gap, i)] - a[Math.max(0, j)]) >= SWAY,
        far = hit
          ? // ときどきするしぐさは、始まりの形からいちばん離れたところで鳴る
            wide[k] - Math.abs(a[hit] - a[0])
          : // くり返すしぐさのうち、上げ下げする動きは、いちばん下で鳴る。左右に振る動きは、どちらかの端で鳴る
            k === 0
            ? range[k].hi - a[0]
            : Math.min(range[k].hi - a[0], a[0] - range[k].lo);
      if (wide[k] < 15) bad.add(`${act}: 腕がほとんど動いていない`);
      if (far > SWAY) bad.add(`${act}: 音の鳴るときに、手が音の出る形になっていない`);
      if (hit ? !moved(hit, hit - JUST) && !moved(hit + JUST, hit) : !moved(gap, gap - JUST))
        bad.add(`${act}: 音の鳴るところで、腕が止まっている`);
      const steps = arm.slice(1).map((r, i) => Math.max(...r.map((x, j) => Math.abs(x - arm[i][j])))),
        last = steps.pop();
      if (last > Math.max(...steps) + SWAY) bad.add(`${act}: 次の一振りへ移るときに、動きが飛ぶ`);
    }
  };
  for (const [act, gap] of Object.entries(BEAT)) look(act, gap, 0);
  for (const [act, hit] of Object.entries(SNAP)) look(act, SHORT[act] ?? 48, hit);
  return [...bad];
}

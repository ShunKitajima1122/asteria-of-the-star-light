// よけられるかの点検: node tools/check/dodge.mjs [ボスの鍵の一部] [--seeds 数]  (npm run check の中でも動く)
//   予兆を見てから走りだす人を、代用品の世界で動かし、ボスの範囲攻撃を、どれもよけきれるかを見る
//   HPが1の「灯火モード」では、防ぎようのない攻撃が1つでもあると、先へ進めなくなる
//   剣士の受け流しや、スキルの無敵は、使えない職業があるので数えない
//   見ているのは、床に予兆の出る攻撃だけ。弾と、跳んでよける衝撃波は数えない
//   --seeds 5 なら、乱数を変えて5とおり調べる。技の予兆や間を変えたときに使う
//   最後のボス(boss_nox・boss_nox2)は、跳びながらよける技が多く、この調べ方に合わないので、鍵を書いたときだけ見る
import { BOSS, DATA, arena, live, perform, player, reseed } from '../docs/game.mjs';
import { SOLID } from '../../src/scripts/data/scenery.js';
const { hd } = await import('../../src/scripts/core/util.js'),
  { inside } = await import('../../src/scripts/core/combat.js'),
  { inRoom } = await import('../../src/scripts/systems/place.js');
import { args } from '../lib/files.mjs';
const opt = args(process.argv.slice(2)),
  [only] = opt._,
  /** 予兆に気づいて動きだすまで(ティック) */
  REACT = 8,
  /** 走る速さ(1ティックに進むマス)。本体で測ると、走って0.28、歩いて0.22 */
  SPEED = 0.28,
  /** 道を選ぶ細かさ。STEP ティックごとに、CELL マスの升目を2つまで進む */
  STEP = 3,
  CELL = 0.42,
  /** 升目の数。いまの場所から、どの向きへも12マス */
  HALF = 28,
  SIDE = HALF * 2 + 1,
  WAYS = [
    [0, 0],
    [1, 0],
    [2, 0],
    [1, 1],
  ].flatMap(([a, b], n) =>
    [
      [a, b],
      [-b, a],
      [-a, -b],
      [b, -a],
    ]
      .slice(0, n ? 4 : 1)
      .map(([x, z]) => ({ x, z, go: z * SIDE + x, cost: Math.hypot(x, z) })),
  );
const SHAPES = ['circle', 'ring', 'line', 'cone'];
/** 舞台 A の場所 p から、分かっている攻撃 hits([当たる時, 範囲]の並び)をすべてよける、いちばん短い道。1つに STEP ティックかかる場所の並びを返す。
 *  当たる時の前後 slack ティックは、範囲の外にいるようにする。壁ぎわは、次の攻撃をよけにくいので、なるべく終わりにしない */
function route(A, p, now, hits, open, slack = 3) {
  const at = c => ({ x: p.x + ((c % SIDE) - HALF) * CELL, z: p.z + (Math.floor(c / SIDE) - HALF) * CELL }),
    mid = HALF * SIDE + HALF,
    steps = Math.ceil((Math.max(...hits.map(h => h[0])) - now) / STEP) + 1,
    near = s => hits.filter(([t]) => t > now + (s - 1) * STEP - slack && t < now + (s + 1) * STEP + slack - STEP),
    out = (c, l) => {
      const q = at(c);
      return l.every(([, shape]) => !inside(shape, { ...q, y: shape.l.y }));
    };
  const free = Uint8Array.from({ length: SIDE * SIDE }, (_, c) => {
    const x = c % SIDE;
    // ふちは、はみ出さないように空けておく
    return c >= SIDE * 2 && c < SIDE * (SIDE - 2) && x > 1 && x < SIDE - 2 && open(at(c)) ? 1 : 0;
  });
  let cost = new Float32Array(SIDE * SIDE).fill(Infinity);
  cost[mid] = 0;
  const from = [];
  for (let s = 1; s <= steps; s++) {
    const l = near(s),
      next = new Float32Array(SIDE * SIDE).fill(Infinity),
      back = new Int16Array(SIDE * SIDE);
    let any = false;
    for (let c = 0; c < next.length; c++) {
      if (!free[c]) continue;
      for (const w of WAYS) {
        const v = cost[c - w.go] + w.cost;
        if (v < next[c]) [next[c], back[c]] = [v, w.go];
      }
      if (next[c] < Infinity && l.length && !out(c, l)) next[c] = Infinity;
      any ||= next[c] < Infinity;
    }
    // 逃げ場がなければ、ぎりぎりでよける。それもだめなら、行ける所まで
    if (!any) {
      if (slack > 1) return route(A, p, now, hits, open, 1);
      break;
    }
    cost = next;
    from.push(back);
  }
  const end = cost.map((v, c) => v + Math.max(0, hd(at(c), A) - A.r + 5));
  let c = end.indexOf(Math.min(...end));
  const way = [];
  for (const back of from.reverse()) {
    way.unshift(at(c));
    c -= back[c];
  }
  return way;
}
/** 地面のすべりぐあい。1ティックごとに、いきおいがこの割合になる */
const SLIP = 0.546;
/** 舞台 A で、手順 f を、よけながら受けたときに、当たってしまった攻撃 */
function dodge(A, f, phase, d, room) {
  const log = [],
    failed = [],
    // 立っている石柱や氷の柱は、通りぬけられない
    open = p =>
      room(p) &&
      [...A.B.props].every(
        s => !s.solid || Math.max(Math.abs(s.l.x - p.x), Math.abs(s.l.z - p.z)) > SOLID[0] / 2 + 0.3,
      );
  let t0 = null,
    seen = 0, // 気づいた予兆の数
    way = [],
    since = 0, // 道を選んだ時
    run = 1; // 走るいきおい。1で、いちばん速い
  const push = { x: 0, z: 0 };
  // 押すと、それまでのいきおいが半分になり、強さの0.4倍の速さが足される(npm test -- measure-push で測った)
  player.applyKnockback = h => {
    run /= 2;
    push.x = push.x / 2 + h.x * 0.4;
    push.z = push.z / 2 + h.z * 0.4;
  };
  live.step = tick => {
    t0 ??= tick - 1;
    const t = tick - t0,
      known = log.filter(o => SHAPES.includes(o.k) && o.mult && o.t + REACT <= t),
      l = player.location;
    // 新しい予兆に気づいたら、道を選び直す
    if (known.length > seen) {
      const hits = known.map(o => [o.t + o.delay, o]).filter(([at]) => at >= t);
      seen = known.length;
      since = t;
      way = hits.length ? route(A.B.A, l, t, hits, open) : [];
    }
    const q = { x: l.x + push.x, z: l.z + push.z };
    run = run * SLIP + 1 - SLIP;
    push.x *= SLIP;
    push.z *= SLIP;
    if (way.length) {
      const g = way[Math.min(way.length - 1, Math.floor((t - since) / STEP))],
        k = Math.min(1, (SPEED * run) / (Math.hypot(g.x - q.x, g.z - q.z) || 1));
      q.x += (g.x - q.x) * k;
      q.z += (g.z - q.z) * k;
    }
    if (open(q)) player.location = { x: q.x, y: l.y, z: q.z };
    for (const o of log)
      if (SHAPES.includes(o.k) && o.mult && o.t + o.delay === t && inside(o, player.location)) failed.push(o);
  };
  try {
    perform(A, f, phase, d, { hit: true, book: log });
  } finally {
    live.step = null;
    delete player.applyKnockback;
  }
  return failed;
}
const bad = [];
let n = 0;
for (let seed = 1; seed <= +(opt.seeds ?? 1); seed++)
  for (const type in BOSS) {
    if (only ? !type.includes(only) : type.startsWith('boss_nox')) continue;
    reseed(seed);
    const A = arena(type),
      { moves, phases, gap } = BOSS[type],
      ids = Object.keys(moves),
      R = A.D.R[A.i],
      room = p => inRoom(R, { ...p, y: R.y0 + 1 }, -0.4),
      all = [
        ...Object.entries(moves).map(([id, m]) => [id, m, [...Array(phases.length + 1).keys()]]),
        ...phases.map((p, i) => [`${i + 1}つめの変わり目`, p, [i + 1]]),
      ];
    for (const [id, m, on] of all) {
      let k = seed;
      for (const phase of on)
        for (const d of [2, 5, 9, 13]) {
          if (m.when && !m.when(d, { phase })) continue;
          // 前の技の残り(石柱・流砂・種など)と重なることがあるので、ほかの技に続けて受ける
          const can = ids.filter(k => k !== id && !moves[k].needs && moves[k].when(d, { phase })),
            first = m.needs?.[2] ?? can[k++ % can.length],
            [o] = dodge(
              A,
              function* (B) {
                yield* moves[first].run(B);
                yield gap[phase];
                yield* m.run(B);
              },
              phase,
              d,
              room,
            );
          n++;
          if (o)
            bad.push(
              `${DATA.BOSSES[type].name}の ${id}: 予兆${Math.round(o.delay)}の ${o.k} をよけきれない(${first} に続けて受けたとき。段階${phase + 1}、${d}マス先)`,
            );
        }
    }
  }
console.log(bad.join('\n') || `ボスの技は、${n}回とも、予兆を見てから走ってよけられます`);
process.exitCode = bad.length ? 1 : 0;

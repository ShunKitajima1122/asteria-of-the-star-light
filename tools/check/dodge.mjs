// よけられるかの点検: node tools/check/dodge.mjs [ボスの鍵か、その一部] [--seeds 数]  (npm run check の中でも、ボスごとに分けて動く)
//   予兆を見てから走りだす人を、代用品の世界で動かし、ボスの範囲攻撃を、どれもよけきれるかを見る
//   当たると、かならず倒れる大技もある。防ぎようのない攻撃が1つでもあると、先へ進めなくなる
//   剣士の受け流しや、スキルの無敵は、使えない職業があるので数えない
//   見ているのは、床に予兆の出る攻撃と、溶岩に変わった床だけ。弾・跳んでよける衝撃波・手下の攻撃は数えない
//   --seeds 5 なら、乱数を変えて5とおり調べる。技の予兆や間を変えたときに使う。--seeds 6-10 なら、その番号だけ(分けて同時に動かせる)
//   --why なら、よけきれなかったときの足どりと、まわりの攻撃も書き出す
//   最後のボス(boss_nox・boss_nox2)では、逆のことも見る。同じ道を歩いてよけると、間に合わないこと。壁に背を付けていても、楽にならないこと
//   --walk なら、最後のボスの技ごとに、歩いて当たった回数も書き出す
import { BOSS, DATA, arena, live, perform, player, reseed } from '../docs/game.mjs';
import { SOLID } from '../../src/scripts/data/scenery.js';
const { hd } = await import('../../src/scripts/core/util.js'),
  { FATAL, inside } = await import('../../src/scripts/core/combat.js'),
  { inRoom } = await import('../../src/scripts/systems/place.js'),
  { RUN, WALK, SEE, START, LAND, just, props, settle } = await import('../../src/scripts/bosses/common.js'),
  { BURN, molten } = await import('../../src/scripts/bosses/lava.js');
import { args } from '../lib/files.mjs';
const opt = args(process.argv.slice(2), ['why', 'walk']),
  [only] = opt._,
  /** 予兆に気づいて動きだすまで(ティック) */
  REACT = SEE,
  SPEED = RUN,
  /** 最後のボスの技を、歩いてよけようとしたときに、少なくともこの割合は当たるようにする。はじめから範囲の外にいる場合もあるので、すべてではない */
  HARD = 0.5,
  /** 道を選ぶ細かさ。STEP ティックごとに、CELL マスの升目を進む。桂馬の動きまで入れて、どの向きへも、走る速さの9割を出せるようにする */
  STEP = 3,
  CELL = 0.375,
  /** 攻撃の範囲から、これだけ離れてよける(マス)。間に合わないときは、ぎりぎりまで近づく */
  MARGIN = 0.2,
  /** 決戦の間の床は、舞台の広さ(A.r)より、これだけ外まである(generator/castle.mjs の TR)。壁に背を付けた人は、ここに立つ */
  LEDGE = 0.9,
  /** 升目の数。いまの場所から、どの向きへも16マス。いちばん長く走る技(ノクスの星喰い)で、壁ぎわから、まん中の安全な所まで届く広さ */
  HALF = 44,
  SIDE = HALF * 2 + 1,
  WAYS = [
    [0, 0],
    [1, 0],
    [2, 0],
    [1, 1],
    [2, 1],
    [1, 2],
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
const SHAPES = ['circle', 'ring', 'line', 'cone'],
  /** 予兆 o が当たる時刻。走りぬける物の予兆には端数があり、本体では、四捨五入したティックに当たる(core/util.js の later) */
  due = o => o.t + Math.max(1, Math.round(o.delay));
/** 攻撃の範囲を、m マス広げた形 */
const grow = (o, m) =>
  o.k === 'circle'
    ? { ...o, r: o.r + m }
    : o.k === 'ring'
      ? { ...o, r0: o.r0 - m, r1: o.r1 + m }
      : o.k === 'line'
        ? { ...o, w: o.w + m, len: o.len + m }
        : { ...o, r: o.r + m, ang: o.ang + m * 25 };
/** 升目の道では間に合わないときに、まっすぐ走ってよけられるかを、1ティックごとの場所で細かく調べる。
 *  升目の道は、走る速さの9割までしか出せず、余裕が2、3ティックしかないときに、よけられる攻撃を見落とすため。少し待ってから走る道も見る */
function sprint(A, p, now, hits, open, lava) {
  const end = Math.max(...hits.map(h => h[0])) - now + 1,
    dry = q => !lava(q) && !hits.some(([, o]) => o.lava && inside(o, q));
  for (const wait of [0, STEP, STEP * 2, STEP * 3, STEP * 4])
    for (let a = 0; a < 360; a += 7.5) {
      const x = Math.cos((a * Math.PI) / 180),
        z = Math.sin((a * Math.PI) / 180);
      for (let len = 0.8; len < 9; len += 0.8) {
        const at = n => {
            const q = Math.min(len, Math.max(0, n - wait) * SPEED);
            return { x: p.x + x * q, y: A.y, z: p.z + z * q };
          },
          far = Math.min(end, wait + len / SPEED);
        // 壁や溶岩に入るなら、これより長く走る道もだめ
        if (!open(at(Infinity)) || !dry(at(Infinity))) break;
        if (far < wait + len / SPEED) break;
        if (hits.every(([t, o]) => !inside(o, at(t - now)) && !inside(o, at(t - now + 1))))
          return Array.from({ length: Math.ceil(end / STEP) + 1 }, (_, i) => at((i + 1) * STEP));
      }
    }
  return null;
}
/** 舞台 A の場所 p から、分かっている攻撃 hits([当たる時, 範囲]の並び)をすべてよける、いちばん短い道。1つに STEP ティックかかる場所の並びを返す。
 *  当たる時の前後3ティックは、範囲から MARGIN マス離れているようにする。それでは道がないとき(tight)は、当たる時に外にいるだけでよい
 *  予兆の中には、なるべく長くいない(気づいたら、すぐ走りだす)。壁ぎわは、次の攻撃をよけにくいので、なるべく終わりにしない
 *  lava(場所) が真の所は、溶岩の床。印 lava のある攻撃が当たったあとの床も、溶岩に変わる
 *  溶岩は、踏んでもすぐに出れば傷つかないので、2歩続けては踏まないようにする */
function route(A, p, now, hits, open, lava, tight = false) {
  const at = c => ({ x: p.x + ((c % SIDE) - HALF) * CELL, y: A.y, z: p.z + (Math.floor(c / SIDE) - HALF) * CELL }),
    mid = HALF * SIDE + HALF,
    steps = Math.ceil((Math.max(...hits.map(h => h[0])) - now) / STEP) + 1,
    slack = tight ? 0 : 3,
    // 升目が、いつから溶岩か。いま溶岩なら0、ずっとふつうの床なら Infinity、通れない所は -1。はじめて通るときに調べる
    floor = new Float32Array(SIDE * SIDE).fill(NaN),
    look = c => {
      const x = c % SIDE,
        // ふちは、はみ出さないように空けておく
        within = c >= SIDE * 2 && c < SIDE * (SIDE - 2) && x > 1 && x < SIDE - 2,
        q = at(c);
      if (!within || !open(q)) return (floor[c] = -1);
      if (lava(q)) return (floor[c] = 0);
      return (floor[c] = Math.min(Infinity, ...hits.filter(([, o]) => o.lava && inside(o, q)).map(([t]) => t)));
    },
    since = c => (floor[c] === floor[c] ? floor[c] : look(c)),
    near = tight ? hits : hits.map(([t, o]) => [t, grow(o, MARGIN)]),
    // 升目ごとの、攻撃が当たる時刻。これも、はじめて通るときに調べる
    hitAt = [],
    hitsAt = c => {
      if (hitAt[c]) return hitAt[c];
      const q = at(c);
      return (hitAt[c] = near.filter(([, shape]) => inside(shape, q)).map(([t]) => t));
    },
    // はじめから溶岩の上にいるときは、もう1歩だけ踏める
    sunk = look(mid) === 0,
    from = [];
  let cost = new Float32Array(SIDE * SIDE).fill(Infinity),
    live = [mid]; // いま行ける升目
  cost[mid] = 0;
  for (let s = 1; s <= steps; s++) {
    const t0 = now + (s - 1) * STEP,
      t1 = t0 + STEP,
      // 升目から升目へ動いている途中で、範囲の角を横ぎらないように
      moving = hits.filter(([t]) => t > t0 && t < t1),
      next = new Float32Array(SIDE * SIDE).fill(Infinity),
      back = new Int32Array(SIDE * SIDE),
      seen = [];
    for (const c of live) {
      const o = at(c),
        burnt = since(c) <= t0 && !(sunk && s === 1),
        k = CELL / STEP;
      for (const w of WAYS) {
        const to = c + w.go,
          kind = since(to),
          burn = kind <= t1;
        if (kind < 0 || (burn && burnt)) continue;
        // 光の中で待ってから走る道より、回り道でも、すぐに走りだす道を選ぶ。待ったあとの走りだしは遅いので、間に合わないことがある
        const idle = !w.cost && hitsAt(c).some(t => t >= t1),
          v = cost[c] + w.cost * (1 + s / 1000) + (burn ? 3 : 0) + (idle ? 1 : 0);
        if (v >= next[to]) continue;
        if (
          moving.some(([t, shape]) =>
            inside(shape, { x: o.x + w.x * k * (t - t0), y: A.y, z: o.z + w.z * k * (t - t0) }),
          )
        )
          continue;
        if (next[to] === Infinity) seen.push(to);
        next[to] = v;
        back[to] = c;
      }
    }
    live = seen.filter(c => {
      const l = hitsAt(c);
      if (l.some(t => t > t0 - slack && t < t1 + slack + (tight ? 1 : 0))) next[c] = Infinity;
      else if (l.some(t => t >= t1)) next[c] += 0.4;
      return next[c] < Infinity;
    });
    // 逃げ場がなければ、ぎりぎりでよける。それもだめなら、行ける所まで
    if (!live.length) {
      const way = tight ? sprint(A, p, now, hits, open, lava) : route(A, p, now, hits, open, lava, true);
      if (way) return way;
      live = [...cost.keys()].filter(c => cost[c] < Infinity);
      break;
    }
    cost = next;
    from.push(back);
  }
  const end = c => cost[c] + Math.max(0, hd(at(c), A) - A.r + 5) + (floor[c] < Infinity ? 40 : 0);
  let c = live.reduce((a, b) => (end(b) < end(a) ? b : a));
  const way = [];
  for (const back of from.reverse()) {
    way.unshift(at(c));
    c = back[c];
  }
  return way;
}
/** 地面のすべりぐあい。1ティックごとに、いきおいがこの割合になる */
const SLIP = 0.546;
const isLast = type => type.startsWith('boss_nox');
/** 舞台 A で、手順 f を、speed の速さでよけながら受けたときに、当たってしまった攻撃。床の攻撃が1つもなければ null
 *  drink を渡すと、始まってからそのティックに、薬を使う。最後のボスは、薬を使った人に喰らいつく */
function dodge(A, f, phase, d, room, { speed = SPEED, drink = 0 } = {}) {
  const log = [],
    failed = [],
    // 最後のボスは、当たったときの傷が重いので、立ち止まっていた人の、走りだしの遅れも数える
    STAND = isLast(A.B.type) ? 0 : 1,
    // 舞台の広さの外、壁の手前にいるときは、道を選んだ時の所(rim)より外へは出られない。立っている石柱や氷の柱は、通りぬけられない
    open = p =>
      (room(p) || hd(p, A.B.A) <= rim) &&
      [...A.B.props].every(
        s => !s.solid || Math.max(Math.abs(s.l.x - p.x), Math.abs(s.l.z - p.z)) > SOLID[0] / 2 + 0.3,
      ),
    lava = p => molten(A.B, { ...p, y: A.B.y });
  let t0 = null,
    seen = 0, // 気づいた予兆の数
    walls = 0, // 立っている柱の数
    rim = 0,
    way = [],
    since = 0, // 道を選んだ時
    // 走るいきおい run は、止まっていれば0、1で、いちばん速い。push は、風で押される速さ
    body = { run: STAND, push: { x: 0, z: 0 } };
  const trail = [],
    /** 場所 l の人が、道 way を選んでから k ティックめに、1ティック動いた先 { l, run, push } */
    walk = (l, { run, push }, way, k) => {
      const q = { x: l.x + push.x, z: l.z + push.z },
        g = way[Math.min(way.length - 1, Math.floor(k / STEP))],
        far = g ? Math.hypot(g.x - q.x, g.z - q.z) : 0,
        on = run * SLIP + (far > 0.01 || STAND ? 1 - SLIP : 0);
      if (g) {
        // 短い1歩は、選んだ道のとおり、STEP ティックに分けて進む。急いで先に着くと、まだ当たる所に入ってしまう
        const step = Math.min(1 / (STEP - (k % STEP)), (speed * on) / (far || 1));
        q.x += (g.x - q.x) * step;
        q.z += (g.z - q.z) * step;
      }
      // 柱にぶつかったら、柱にそって滑る
      const to = [q, { x: q.x, z: l.z }, { x: l.x, z: q.z }].find(open) ?? l;
      return { l: { x: to.x, y: l.y, z: to.z }, run: on, push: { x: push.x * SLIP, z: push.z * SLIP } };
    },
    /** いまから道 way を走ったとき、攻撃 known のどれにも当たらないか。升目の道は、走りだしの遅れなどで、わずかに足りないことがある */
    safe = (way, t, known) => {
      let at = { l: player.location, ...body };
      for (let k = 0, end = Math.max(...known.map(due)) - t; k <= end; k++) {
        at = walk(at.l, at, way, k);
        if (known.some(o => due(o) === t + k && inside(o, at.l))) return false;
      }
      return true;
    };
  // 押すと、それまでのいきおいが半分になり、強さの0.4倍の速さが足される(npm test -- measure-push で測った)
  // 上へも飛ばすのは、当たったときの押し。衝撃波や手下の攻撃は、よけたことにしているので、風で押す物(上へ0)だけを数える
  player.applyKnockback = (h, lift) => {
    if (lift) return;
    const { run, push } = body;
    body = { run: run / 2, push: { x: push.x / 2 + h.x * 0.4, z: push.z / 2 + h.z * 0.4 } };
  };
  /** 当たった時の、まわりのようす。まん中からの位置と、まだ終わっていない攻撃(出た時刻→当たる時刻) */
  const around = (t, known, bad) => {
    const at = l => `${(l.x - A.B.A.x).toFixed(1)},${(l.z - A.B.A.z).toFixed(1)}`;
    return [
      `  ${t}: 人 ${at(player.location)} ボス ${at(A.B.f.e.location)} 気づいた数 ${known.length}`,
      `    足どり ${trail.slice(-24).map(at).join(' ')}`,
      ...log
        .filter(o => SHAPES.includes(o.k) && o.mult && due(o) >= t - 12 && o.t <= t)
        .map(
          o =>
            `    ${o === bad ? '×' : ' '}${o.k} ${at(o.l)} ${['r', 'r0', 'r1', 'len', 'w', 'ang'].map(k => (o[k] ? k + '=' + (+o[k]).toFixed(1) : '')).join(' ')} ${o.t}→${due(o)}`,
        ),
    ].join('\n');
  };
  live.step = tick => {
    t0 ??= tick - 1;
    const t = tick - t0,
      known = log.filter(o => SHAPES.includes(o.k) && o.mult && o.t + REACT <= t),
      l = player.location,
      stood = [...A.B.props].filter(s => s.solid).length;
    if (drink && t === drink) A.B.sip?.(player);
    // 新しい予兆に気づいたときと、柱が立って道がふさがったかもしれないときに、道を選び直す
    if (known.length > seen || stood !== walls) {
      // 止まっている所から走りだすときは、いきおいがつくまでの分だけ、早く当たると見て、道を選ぶ
      const late = Math.round((1 - body.run) * START),
        hits = known
          .map(o => [due(o), o])
          .filter(([at]) => at >= t)
          .map(([at, o]) => [Math.max(t, at - late), o]);
      seen = known.length;
      walls = stood;
      rim = room(l) ? 0 : hd(l, A.B.A) + 0.05;
      since = t;
      // l は、1つ前のティックが終わったときの場所
      way = hits.length ? route(A.B.A, l, t - 1, hits, open, lava) : [];
      const soon = known.filter(o => due(o) >= t);
      if (soon.length && !safe(way, t, soon)) {
        const other = sprint(A.B.A, l, t - 1, hits, open, lava);
        if (other && safe(other, t, soon)) way = other;
      }
    }
    const next = walk(l, body, way, t - since);
    player.location = next.l;
    body = next;
    if (opt.why) trail.push(player.location);
    for (const o of log)
      if (
        (SHAPES.includes(o.k) && o.mult && due(o) === t && inside(o, player.location)) ||
        (o.k === 'hit' && o.mult === BURN && o.t === t - 1)
      )
        failed.push({ ...o, why: opt.why && around(t, known, o) });
  };
  try {
    perform(A, f, phase, d, { hit: true, book: log });
  } finally {
    live.step = null;
    delete player.applyKnockback;
  }
  // 大技の赤い床が光る少し前から、当たり終わるまでは、ほかの攻撃が当たらないようにする。弾かれると、見てすぐに走っても、逃げきれない
  const hits = log.filter(o => SHAPES.includes(o.k) && o.mult);
  for (const doom of hits.filter(o => o.mult === FATAL))
    for (const o of hits)
      if (o.mult !== FATAL && due(o) > doom.t - LAND && due(o) <= due(doom))
        failed.push({ ...o, early: due(o) - doom.t });
  return hits.length ? failed : null;
}
const bad = [],
  slow = new Map(); // 最後のボスの技ごとの、歩いてよけたときの [当たった回数, 回数]
let n = 0;
const [last, first] = `${opt.seeds ?? 1}`.split('-').reverse().map(Number);
for (let seed = first ?? 1; seed <= last; seed++)
  for (const type in BOSS) {
    if (only && (only in BOSS ? type !== only : !type.includes(only))) continue;
    reseed(seed);
    const A = arena(type);
    A.B.solo = false; // 技の間も続く攻撃も、いっしょに受ける
    const { moves, phases, gap } = BOSS[type],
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
        for (const d of [2, 5, 9, 13, ...(isLast(type) ? [R.r + LEDGE] : [])]) {
          if (m.when && !m.when(d, { phase })) continue;
          // 前の技の残り(石柱・流砂・種など)と重なることがあるので、ほかの技に続けて受ける
          const can = ids.filter(k => k !== id && !moves[k].needs && !moves[k].many && moves[k].when(d, { phase })),
            first = m.needs?.[2] ?? m.many?.[1] ?? can[k++ % can.length],
            [o] =
              dodge(
                A,
                function* (B) {
                  yield* moves[first].run(B);
                  settle(B);
                  yield gap[phase];
                  // 物がそろっている間は使わない技は、本体(bosses/index.js の ready)でも、ここで選ばれない
                  if (m.fill && props(B, m.fill[0]).length >= m.fill[1]) return;
                  yield* m.run(B);
                },
                phase,
                d,
                room,
                // 2回に1回は、途中で薬を使う
                { drink: (n + seed) % 2 && 5 + ((n * 37) % 130) },
              ) ?? [];
          n++;
          if (o)
            bad.push(
              `${DATA.BOSSES[type].name}の ${id}: ${o.k === 'hit' ? '溶岩の床' : `予兆${Math.round(o.delay)}の ${o.k}`} ${
                o.early === undefined ? 'をよけきれない' : `が、大技の赤い床が光ってから${o.early}ティックめに当たる`
              }(${first} に続けて受けたとき。段階${phase + 1}、${d}マス先)${o.why ? '\n' + o.why : ''}`,
            );
          if (!isLast(type) || !moves[id]) continue;
          // 技の間も続く攻撃は、止めておく。それだけで当たると、技がやさしすぎるのを、見落としてしまう
          A.B.solo = true;
          const hit = dodge(A, m.run, phase, d, room, { speed: WALK });
          A.B.solo = false;
          if (!hit) continue;
          const who = `${DATA.BOSSES[type].name}の ${id}`,
            [a, b] = slow.get(who) ?? [0, 0];
          slow.set(who, [a + hit.some(o => o.early === undefined), b + 1]);
        }
    }
  }
for (const [who, [a, b]] of slow) {
  if (opt.walk) console.log(`${who}: 歩いて当たったのは、${b}回のうち${a}回`);
  if (a < b * HARD) bad.push(`${who}: 走らなくても、よけられる(歩いて当たるのは、${b}回のうち${a}回)`);
}
// 足もとの円の予兆は、壁に背を付けた人にも、まん中の人と同じ長さにする。長いと、壁ぎわにいるだけで、楽によけられてしまう
if (!only || 'boss_nox'.includes(only)) {
  const { B } = arena('boss_nox'),
    [mid, wall] = [0, B.A.r + LEDGE].map(d => {
      player.location = { x: B.A.x + d, y: B.y, z: B.A.z };
      return just(B, { k: 'circle', l: player.location, r: 9 });
    });
  if (Math.abs(wall - mid) > 2)
    bad.push(`壁に背を付けた人への予兆の長さが、まん中の人と違う(まん中${mid}、壁ぎわ${wall})`);
}
console.log(bad.join('\n') || `ボスの技は、${n}回とも、予兆を見てから走ってよけられます`);
process.exitCode = bad.length ? 1 : 0;

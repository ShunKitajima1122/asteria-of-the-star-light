// 星喰いノクス(第一形態と真体)
//   ふつうの技は、見てすぐに走りださないと、間に合わない。予兆の長さは、そのときの人の場所から決める(common.js の just)
//   赤い予兆は、当たればかならず倒れる大技(FATAL)だけに使う。大技は、見出しと声で知らせてから出し、あとに攻めどきを作る
//   ほかのボスにはない、しつこさを持たせる。技の間も鼓動が続き(beat)、当てるたびに体力を取りもどし(feed)、薬を使うと喰らいつく(snatch)
import {
  EAST,
  loc,
  anim,
  act,
  hold,
  go,
  pose,
  voice,
  inA,
  fl,
  tgt,
  face,
  spot,
  clampA,
  reach,
  prop,
  circle,
  line,
  cone,
  ring,
  wave,
  beams,
  fire,
  fan,
  burst,
  blink,
  ahead,
  just,
  mouths,
  crowd,
  summon,
  tired,
  alarm,
  say,
  clampV,
  shake,
  hazard,
  fx,
  snd,
  later,
  rnd,
  pick,
  hd,
  dirTo,
  rotY,
  add,
  up,
  now,
  clamp,
  hurtPlayer,
  pull,
  PULLED,
  LAND,
  alive,
  foeR,
} from './common.js';
import { FATAL, clearShots, setFoeR } from '../core/combat.js';
import { tell } from '../core/screen.js';
import { MAW } from '../data/scenery.js';
import G from '../data/glyph.js';
const DARK = {
  color: 'purple',
  fx: 'purple',
  dust: 'burst',
  snd: 'mob.evocation_illager.cast_spell',
  vol: 0.5,
  kb: 0.5,
};
/** 大技の予兆の余り(ティック)。当たれば倒れるので、ふつうの技(4)より長くする。出口まで9マスほど走る広さにして、歩いては間に合わないようにする */
const GRACE = 9;
/** 大技を使いはじめるまで(ティック)。はじめて戦う人が、ふつうの技のよけ方をつかむ前に倒れないようにする */
const LATE = 140;
/** 同じ大技を、また使えるようになるまで(ティック) */
const COOL = 360;
/** 大技のあとの、攻めどきの長さ(ティック)。よけるために10マスほど走った人が、もどって斬りかかれるようにする */
const REST = 50;
/** 大技の見た目 */
const DOOM = { color: 'red', fx: 'purple', dust: 'burst', snd: 'mob.wither.break_block', vol: 1, kb: 1.4, up: 0.5 };
/** くだけた星のかけら */
const PIECE = { color: 'gold', speed: 0.38, size: 0.45, mult: 1.4, life: 48, ghost: true };
const either = () => (Math.random() < 0.5 ? 1 : -1);
/** 人 p のいる所と、走っていく先を、代わるがわるねらう。立ち止まっても、まっすぐ走り続けても当たる */
const aim = (B, p, i, lead = 14) => (i % 2 ? ahead(B, p, lead) : fl(B, p.location));
/** 場所 o から q への向き。足もとから現れた真体と、動いていない人のように、ぴったり重なっているときも、向きを決める。向きのない線は、どこにいても当たる */
const toward = (o, q) => (hd(o, q) > 0.1 ? dirTo(o, q) : EAST);
/** 大技の間は、ほかの攻撃をすべて止める。なぐられたり、弾が当たったりして押しもどされると、見てすぐに走っても、逃げきれなくなる */
function hush(B) {
  B.quiet = true;
  clearShots(B.f);
  for (const f of [B.f, ...crowd(B)]) f.away = true;
}
/** いま光っている攻撃がすべて当たり終わり、弾かれた人が足をつくまでの長さ(ティック)。大技の赤い床は、このあとで光らせる */
const landed = B => Math.max(0, ...[B.f, ...crowd(B)].map(f => (f.due ?? 0) - now() + LAND));
// ---- しつこさ ----
/** 最大HPの丸ごと1本分の傷を与えたときに、取りもどす体力(最大の体力に対する割合)。仲間がいるときは、人数で割る */
const EAT = 0.025;
/** 人 p に、最大HPの k 倍の傷を与えたとき: 灯を喰らって、体力を取りもどす。いまの段階の、はじまりの体力までで止まる */
function feed(B, p, k) {
  const { f, K } = B,
    r = foeR(f),
    top = B.phase ? K.phases[B.phase - 1].at : 1,
    from = up(p.location, 1),
    mouth = () => up(loc(B), f.def.box[1] * 0.6);
  if (r < top) setFoeR(f, Math.min(top, r + (EAT * k) / f.n));
  // 人から流れこむ光
  for (let i = 1; i <= 10; i++)
    later(
      i,
      () => {
        if (!alive(f)) return;
        const to = mouth(),
          at = k => from[k] + ((to[k] - from[k]) * i) / 10;
        fx.trail({ x: at('x'), y: at('y'), z: at('z') }, 'gold', 0.35, 0.4);
        if (i < 10) return;
        fx.burst('gather', to, 'gold', 12, 0.8);
        snd('random.eat', to, 0.9, 0.5);
      },
      'feed',
    );
  if (B.told) return;
  B.told = true;
  for (const q of inA(B)) tell(q, '§5攻撃を受けるたびに、ノクスは灯を喰らい、傷をいやす!');
}
/** 人 p の足もとに口が開き、牙がかみ合う。まだ閉じていない口があれば、そのすべてから出られる長さに、more を足す */
function bite(B, p, r, m, more = 0) {
  const s = { k: 'circle', l: fl(B, p.location), r },
    T = just(B, [s, ...mouths(B)]) + more;
  B.bites.push({ ...s, t: now() + T });
  prop(B, 'fang', s.l, { at: T, stay: 6, size: r * 0.42 });
  circle(B, s.l, r, T, m, { ...DARK, snd: 'mob.evocation_fangs.attack', vol: 0.8 });
}
/**
 * 壁ぎわの人 p をねらう攻撃の、予兆の長さに足す分(ティック)。逃げられる向きが半分しかなく、壁のでこぼこにも引っかかる
 *   壁ぎわが楽な場所にならないように、当たれば倒れる物と、ほかの技に重ねる物にだけ使う
 */
const cramped = (B, p) => (hd(p.location, B.A) > B.A.r - 3 ? 6 : 0);
/** 鼓動や技に重ねて、人 p の足もとに開く口。まだ閉じていない口のそばには開かない。口が並ぶと、ほかの技と重なったときに、逃げ道がなくなる */
const nip = (B, p) => mouths(B).every(s => hd(s.l, p.location) > s.r + 4) && bite(B, p, 3.4, 2, cramped(B, p));
/** 足もとの口が、すべて閉じるまでの長さ(ティック)。逃げ道のせまい技は、これを待ってから始める */
const shut = B => Math.max(0, ...mouths(B).map(s => s.t - now()));
/** 人 p が薬を使ったとき: 強まった灯の匂いに、喰らいつく。12秒のうちに続けて使うほど、大きな口が開き、追う弾も飛んでくる */
function snatch(B, p) {
  B.sips ??= new Map();
  const l = (B.sips.get(p.id) ?? []).filter(t => now() - t < 240),
    n = Math.min(2, l.length);
  B.sips.set(p.id, [...l, now()]);
  // 逃げ道のせまい技の間に口を開くと、出られない所ができる。その技が終わるのを待つ
  const open = () => {
    if (!alive(B.f) || B.quiet || !p.isValid) return;
    if (B.apart) later(1, open, 'bite');
    // ほかの技をよけている途中でも開くので、少し長くする
    else bite(B, p, 4.2 + n, 2, 8);
  };
  open();
  // すぐそばから撃つと、よけられない
  if (hd(loc(B), p.location) > 8)
    for (let i = 0; i < n; i++) later(4 + i * 9, () => alive(B.f) && !B.quiet && p.isValid && orb(B, p, 1.8), 'orb');
  if (B.warned) return;
  B.warned = true;
  tell(p, '§5薬で灯が強まると、ノクスが喰らいついてくる!');
}
/** 逃げ道のせまい技のはじめ。足もとの口が閉じるのを待ち、技が終わるまで開かない */
function* narrow(B) {
  B.apart = true;
  yield shut(B);
}
/**
 * 夜の鼓動: 技の間も、決まった間で打つ。みんなの足もとに口が開き、続けて、ノクスから影の波が広がる
 *   口は、いま立っている所にだけ開く。走っていく先に開くと、ほかの技からの逃げ道をふさいでしまう。逃げ道のせまい技の間(B.apart)は、開かない
 */
const beat = every => ({
  every: B => every[B.phase],
  run(B) {
    if (B.f.invul) return;
    const o = fl(B, loc(B));
    fx.burst('gather', up(o, 1.4), 'purple', 16, 1.6);
    snd('mob.enderdragon.flap', o, 1, 0.5);
    if (!B.apart) for (const p of inA(B)) nip(B, p);
    // すぐそばの人も、跳ぶのが間に合うように、少しおくれて広がる
    later(12, () => alive(B.f) && !B.quiet && surge(B), 'beat');
  },
});
/** 舞台の外まで広がる、影の波。大技が始まると消える */
const surge = (B, m = 1.4) =>
  wave(B, loc(B), B.A.r + hd(loc(B), B.A) + 3, m, { color: 'purple', sp: 0.5, stop: () => B.quiet });

// ---- 大技の部品 ----
/** 大技の前ぶれ。見出しと声で知らせる */
function* omen(B, t, sub) {
  hush(B);
  B.tipT = sub;
  alarm(B, t, sub);
  voice(B, 1, 0.6);
  yield Math.max(12, landed(B));
}
/** 場所 o から d の向きの側を、まるごとうめる。扇の予兆では、さかいめがぼやけるので、同じ大きさの円をしきつめて描く */
function side(B, o, d, t, opt) {
  hazard(B.f, { k: 'cone', l: o, d, r: 44, ang: 180, side: true }, t, FATAL, { ...opt, hidden: true });
  sideMarks(B.A, o, d, (q, r) => fx.tele(q, r, t, opt.color));
}
export function sideMarks(arena, o, d, draw) {
  const n = rotY(d, 90),
    dot = (u, v, r) => {
      const q = add(add(o, d, u), n, v);
      if (hd(q, arena) < arena.r + 1.6) draw(q, r);
    };
  for (let u = 2.7, k = 0; u < 40; u += 4.4, k++) for (let v = -42 + (k % 2) * 2.2; v < 42; v += 4.4) dot(u, v, 3);
  for (let v = -42; v < 42; v += 1) dot(0.35, v, 0.4);
}
/**
 * 大技「夜の牙」: 床から巨大な牙が突き出て、舞台の片側をかみくだく。n 回目までは、続けて反対の側も
 *   さかいめは、いちばん奥にいる人から9.5マスの所に引く(壁ぎわにいると、もっと遠い)。見てすぐに、線の向こうまで走らないと間に合わない
 */
function* fangs(B, n) {
  yield* omen(B, '夜の牙', '赤い床から走り出ろ!');
  const p = tgt(B, true);
  if (!p) return;
  const c = fl(B, B.A);
  // はじめは、まん中のほうへ逃げられる向きにする
  let d = hd(p.location, c) > 3 ? rotY(dirTo(c, p.location), rnd(-35, 35)) : rotY(EAST, rnd(360));
  for (let i = 0; i < n; i++) {
    const deep = Math.max(...inA(B).map(q => (q.location.x - c.x) * d.x + (q.location.z - c.z) * d.z));
    if (deep === -Infinity) return;
    const o = add(c, d, clamp(deep - 9.5, -9.5, 9.5)),
      T = just(B, { k: 'cone', l: o, d, r: 44, ang: 180 }, GRACE, 30);
    act(B, 'slam', T);
    snd('mob.wither.ambient', o, 1, 0.5);
    side(B, o, d, T, {
      ...DOOM,
      then: () => {
        shake(o, 0.8, 0.7);
        snd('mob.wither.break_block', o, 1, 0.6);
        snd('mob.evocation_fangs.attack', o, 1, 0.5);
      },
    });
    for (let u = 3; u < 34; u += 6)
      for (let v = -18; v <= 18; v += 6) {
        const q = add(add(o, d, u + rnd(-1.2, 1.2)), rotY(d, 90), v + rnd(-1.6, 1.6));
        if (hd(q, c) < B.A.r - 1.5)
          prop(B, 'fang', q, { at: T, stay: 12, d: { x: -d.x, z: -d.z }, size: rnd(1.5, 2.3) });
      }
    yield T + 3;
    d = { x: -d.x, y: 0, z: -d.z };
  }
  yield 8;
  yield* tired(B, REST);
}
/** 星喰いの、口の広さと、吐きだすときに安全な、まん中の広さ(半径) */
const GULP = 9.5,
  CORE = 6;
/** 口のまわりの風。n ティックの間、k が1なら吸いこみ、-1なら吐きだす */
function draw(B, o, n, k) {
  pull(B, o, 40, n - 2, 0.35 * k);
  for (let i = 0; i < n - 4; i += 4)
    later(
      i,
      () => {
        if (!alive(B.f)) return;
        if (i % 12 === 0) snd('mob.enderdragon.flap', o, 1, k > 0 ? 0.5 + i / n / 2 : 1 - i / n / 2);
        // 吸いこまれていく、星の光
        const a = rnd(360);
        for (let s = 0; s < 5; s++) {
          const d = rotY(EAST, a + s * 72);
          for (let j = 0; j < 7; j++)
            later(
              j + 1,
              () => fx.trail(up(add(o, rotY(d, j * 9 * k), k > 0 ? 17 - j * 2.4 : 3 + j * 2.4), 0.7), 'gold', 0.4, 0.3),
              'star',
            );
        }
      },
      'draw',
    );
}
/**
 * 大技「星喰い」: 足もとに大きな口を開き、まわりの物をすべて吸いこんで、かみくだく。逆らって、外へ走り続けないと、間に合わない
 *   spew が真なら、続けて、喰らった物を吐きだす。こんどは、ノクスのそばだけが安全で、押しのけられながら、中へ走りこむ
 */
function* feast(B, spew) {
  yield* omen(B, '星喰い', '吸いこまれるな! 外へ走れ!');
  const o = fl(B, loc(B)),
    T = just(B, { k: 'circle', l: o, r: GULP }, GRACE, 40, PULLED);
  act(B, 'slam', T);
  prop(B, 'maw', o, { at: 12, stay: T, len: T / 2, size: GULP / MAW });
  draw(B, o, T, 1);
  circle(B, o, GULP, T, FATAL, {
    ...DOOM,
    then: () => {
      shake(o, 0.9, 0.8);
      snd('mob.evocation_fangs.attack', o, 1, 0.5);
    },
  });
  yield T + 3;
  if (spew) {
    alarm(B, '喰らった星を吐きだす', 'ノクスのそばへ走れ!');
    B.tipT = 'ノクスのそばへ走れ!';
    voice(B, 1, 0.8);
    const s = { k: 'ring', l: o, r0: CORE, r1: B.A.r + hd(o, B.A) + 2 },
      T = just(B, s, GRACE, 34, PULLED);
    act(B, 'slam', T);
    draw(B, o, T, -1);
    ring(B, o, s.r0, s.r1, T, FATAL, { ...DOOM, then: () => shake(o, 0.9, 0.8) });
    yield T + 3;
  }
  yield 6;
  yield* tired(B, REST);
}
export const nox = {
  gap: [4, 2, 0],
  fed: feed,
  sip: snatch,
  always: beat([128, 104, 84]),
  intro: [
    'おや。ひときわ甘い匂いがする。',
    '星は冷たくて甘い。灯守の灯は……もっと甘い。',
    'さあ、小さな灯よ。夜の底へおいで。',
  ],
  tip: '床が光ったら、すぐ走れ! 赤い光は、当たれば倒れる',
  // 離れた所から攻撃してくる人へ、撃ち返す
  chase: {
    when: d => d > 10,
    every: B => 52 - B.phase * 8,
    run: (B, p) => orb(B, p, 1.8),
  },
  phases: [
    {
      at: 0.7,
      *run(B) {
        yield* dark(B, 'ふっ……ほら、もう暗い。');
      },
    },
    {
      at: 0.35,
      *run(B) {
        yield* dark(B, 'まだともすのか。何度でも喰ってやる。');
      },
    },
  ],
  moves: {
    spiral: {
      w: 4,
      when: d => d < 10,
      *run(B) {
        hold(B);
        anim(B, 'cast');
        yield* swell(B, 9, 2.6);
        const s = either();
        for (let i = 0; i < 8 + B.phase * 4; i++) {
          burst(B, 3 + (B.phase > 1 ? 1 : 0), i * 0.3 * s, {
            color: 'purple',
            speed: 0.46,
            size: 0.5,
            mult: 1.2,
            life: 50,
          });
          if (i % 4 === 0) snd('mob.blaze.shoot', loc(B), 0.4, 0.7);
          yield 4;
        }
        go(B);
      },
    },
    curse: {
      w: 4,
      when: () => true,
      *run(B) {
        hold(B);
        yield* narrow(B);
        anim(B, 'cast');
        snd('mob.wither.ambient', loc(B), 0.5, 1.2);
        for (let i = 0; i < 6 + B.phase * 2; i++) {
          for (const p of inA(B)) circle(B, aim(B, p, i), 4.2, 28, 2.2, DARK);
          yield 16;
        }
        yield 8;
        go(B);
      },
    },
    hands: {
      w: 4,
      when: () => true,
      *run(B) {
        hold(B);
        yield* narrow(B);
        anim(B, 'cast');
        for (let k = 0; k < 3 + B.phase; k++) {
          const t = tgt(B);
          if (!t) break;
          const c = aim(B, t, k, 8),
            d = rotY(EAST, rnd(180)),
            n = rotY(d, 90),
            l = [-1, 0, 1].map(o => ({ k: 'line', l: add(add(c, n, o * 12), d, -20), d, len: 40, w: 4.2 })),
            T = just(B, l);
          for (const s of l) line(B, s.l, d, s.len, s.w, T, 2.3, { ...DARK, vol: 0.3 });
          yield T - 6;
        }
        yield 6;
        go(B);
      },
    },
    swap: {
      w: 5,
      when: () => true,
      *run(B) {
        hold(B);
        yield* narrow(B);
        const t = tgt(B, true);
        if (!t) return go(B);
        blink(B, add(t.location, rotY(EAST, rnd(360)), 3.5));
        const o = fl(B, loc(B));
        face(B, t.location);
        // 外へ出た人を、中へ呼びもどす。段階2からは、もう一度、外へ
        let T = just(B, { k: 'circle', l: o, r: 8.5 });
        act(B, 'swing', T);
        circle(B, o, 8.5, T, 2.4, DARK);
        yield T - 6;
        T = just(B, { k: 'ring', l: o, r0: 4, r1: 17 });
        ring(B, o, 4, 17, T, 2.4, { ...DARK, vol: 0.8 });
        yield T - 6;
        if (B.phase) {
          T = just(B, { k: 'circle', l: o, r: 8.5 });
          act(B, 'slam', T);
          circle(B, o, 8.5, T, 2.6, { ...DARK, vol: 1, kb: 1.2, up: 0.4 });
          yield T;
        }
        yield 4;
        go(B);
      },
    },
    rift: {
      w: 6,
      when: d => d > 4,
      *run(B) {
        hold(B);
        for (let i = 0; i < 3 + B.phase; i++) {
          const t = tgt(B, i % 2 === 0);
          if (!t) break;
          // 去った所の影が、あとから破裂する
          const o = { k: 'circle', l: fl(B, loc(B)), r: 3.8 };
          circle(B, o.l, o.r, 33, 2, DARK);
          // 近すぎたり、扇を広げすぎたりすると、わきへ出る人が、ボスの体に引っかかる
          blink(B, add(t.location, rotY(toward(t.location, o.l), rnd(-60, 60)), 5.5));
          face(B, t.location);
          const d = toward(loc(B), t.location),
            // 影のほうへは逃げられないので、いっしょに数える
            T = just(B, [{ k: 'cone', l: fl(B, loc(B)), d, r: 10.5, ang: 120 }, o]);
          act(B, 'swing', T);
          cone(B, d, 10.5, 120, T, 2.3, { fx: 'purple', color: 'purple', kb: 0.6 });
          yield T;
        }
        const l = fl(B, loc(B)),
          T = just(B, { k: 'circle', l, r: 9 }, 4, 24);
        act(B, 'slam', T);
        circle(B, l, 9, T, 2.8, { ...DARK, vol: 1, kb: 1.2, up: 0.4 });
        yield T + 3;
        go(B);
      },
    },
    cleave: {
      w: 5,
      when: d => d < 13,
      *run(B) {
        hold(B);
        const s = either();
        for (let i = 0; i < 2 + B.phase; i++) {
          const t = tgt(B);
          if (!t) break;
          // 相手から近いほうのふちまでは28度。向きを左右に入れかえるので、反対がわへ回りこむ
          //   すぐそばの相手には、ボスの後ろまでかかるようにして、少なくとも5.5マスは走らせる
          const o = fl(B, loc(B)),
            d = rotY(toward(o, t.location), (i % 2 ? s : -s) * 62),
            deep = (t.location.x - o.x) * d.x + (t.location.z - o.z) * d.z,
            at = add(o, d, Math.min(0, deep - 5.5)),
            T = just(B, { k: 'cone', l: at, d, r: 16, ang: 180 }, 5);
          face(B, t.location);
          act(B, 'swing', T);
          cone(B, d, 16, 180, T, 2.5, { at, fx: 'purple', color: 'purple', kb: 1 });
          yield T - 5;
        }
        yield 8;
        go(B);
      },
    },
    // ---- 大技 ----
    cage: {
      w: 6,
      cool: COOL,
      late: LATE,
      when: d => d > 4,
      *run(B) {
        hold(B);
        hush(B);
        yield shut(B);
        const t = tgt(B, true);
        if (!t) return go(B);
        B.tipT = '輪から出ずに、弾をかわせ!';
        const c = clampA(B, fl(B, t.location), 7),
          n = 2 + B.phase;
        // 近くから撃つと、せまい檻の中ではよけきれない
        blink(B, add(c, rotY(hd(c, B.A) > 1 ? dirTo(c, B.A) : EAST, rnd(-50, 50)), 11));
        face(B, c);
        anim(B, 'cast');
        snd('mob.evocation_illager.prepare_attack', c, 0.8, 0.7);
        // まわりの輪は、弾が通りすぎるまで、くり返し光る。出ようとすると当たる
        //   はじめの1つは、壁ぎわの人も中へ入れる長さにする。あとは、中にいる人が、出なければよい
        for (let i = 0; i < n + 2; i++) {
          ring(B, c, 3.6, 8.6, i ? 24 : just(B, { k: 'ring', l: c, r0: 3.6, r1: 8.6 }, 4, 24), 2.2, DARK);
          if (i > 0 && i <= n) {
            face(B, t.location);
            // 1発なら横へ動き、2発なら間に立つ
            fan(B, t, 1 + (i % 2), 30, { color: 'purple', size: 0.5, speed: 0.5, mult: 1.8, life: 60 });
            snd('mob.wither.shoot', loc(B), 0.5, 1.3);
          }
          yield 14;
        }
        // さいごの輪が消えてから、檻ごとにぎりつぶす。輪が残っていると、すぐに走りだした人が、輪に当たってしまう
        yield landed(B);
        const T = just(B, { k: 'circle', l: c, r: 12 }, GRACE, 32);
        alarm(B, '影の檻が閉じる', '赤い床から走り出ろ!');
        B.tipT = '赤い床から走り出ろ!';
        voice(B, 1, 0.6);
        act(B, 'slam', T);
        circle(B, c, 12, T, FATAL, { ...DOOM, then: () => shake(c, 0.7, 0.6) });
        yield T + 8;
        yield* tired(B, REST);
        go(B);
      },
    },
    fangs: {
      w: 6,
      cool: COOL,
      late: LATE,
      when: () => true,
      *run(B) {
        hold(B);
        yield* fangs(B, B.phase ? 2 : 1);
        go(B);
      },
    },
    feast: {
      w: 7,
      cool: COOL,
      late: LATE,
      when: () => true,
      *run(B) {
        hold(B);
        blink(B, B.A);
        yield* feast(B, B.phase > 0);
        go(B);
      },
    },
  },
};
export const nox2 = {
  gap: [4, 3, 2, 1],
  fed: feed,
  sip: snatch,
  always: beat([120, 102, 86, 72]),
  intro: ['見えるか? 私が喰らった星々だ!', '最後のひとつまで、喰らい尽くしてやろう!'],
  tip: '波と光は跳び越えろ! 赤い光は、当たれば倒れる',
  still: true,
  // 離れた所から攻撃してくる人へ、撃ち返す。歩かないので、これがないと、遠くから楽に勝てる
  chase: {
    when: d => d > 8,
    every: B => 44 - B.phase * 6,
    run: (B, p) => orb(B, p, 2),
  },
  phases: [
    {
      at: 0.75,
      *run(B) {
        yield* devour(B, 'まずは、灯籠の火からだ。');
      },
    },
    {
      at: 0.5,
      *run(B) {
        yield* devour(B, '足りぬ……もっと、もっとだ!');
      },
    },
    {
      at: 0.25,
      *run(B) {
        yield* devour(B, 'なぜだ……なぜ、その灯だけが消えぬ!');
      },
    },
  ],
  moves: {
    waves: {
      w: 3,
      when: () => true,
      *run(B) {
        yield* swell(B, 8, 2.6, 'slam');
        for (let i = 0; i < 4 + B.phase; i++) {
          if (B.phase && i % 3 === 1) drip(B);
          surge(B, 1.6);
          shake(loc(B), 0.3, 0.3);
          snd('random.explode', loc(B), 0.7, 0.6);
          yield 20 - B.phase * 2;
        }
      },
    },
    stars: {
      w: 5,
      when: () => true,
      *run(B) {
        yield* narrow(B);
        anim(B, 'cast');
        snd('mob.wither.ambient', loc(B), 0.6, 0.8);
        for (let i = 0; i < 10 + B.phase * 4; i++) {
          const t = pick(inA(B));
          if (!t) return;
          // 足もと、走っていく先、離れた所の順に落とす。離れた所の分は、逃げ道をふさがない
          //   壁ぎわの人の、走っていく先へ落とすと、足もとの分との間にはさまれて、出られなくなる
          const edge = hd(t.location, B.A) > B.A.r - 4,
            l =
              i % 3 === 2
                ? clampA(B, add(t.location, rotY(EAST, rnd(360)), rnd(9, 13)))
                : aim(B, t, edge ? 0 : i % 3, 16);
          fx.fall(fl(B, l), 'purple', 14, 0.8, 1.2);
          circle(B, l, 3.4, 24, 2.3, DARK);
          // これより早く落とすと、壁ぎわの人が、輪の中に取り残される
          yield 8;
        }
        yield 14;
      },
    },
    rays: {
      w: 5,
      when: () => true,
      *run(B) {
        yield* narrow(B);
        anim(B, 'cast');
        const o = fl(B, loc(B));
        for (let i = 0; i < 4 + B.phase; i++) {
          const t = tgt(B, i % 2 === 0);
          if (!t) return;
          // 毎回、だれかのいる所か、走っていく先へ、1本を向け直す
          const v = toward(o, aim(B, t, i, 10)),
            l = [0, 1, 2, 3, 4].map(k => {
              const d = rotY(v, k * 72);
              return { k: 'line', l: o, d, len: reach(B, o, d), w: 3.2 };
            }),
            T = just(B, l);
          for (const s of l) line(B, o, s.d, s.len, s.w, T, 2.4, { ...DARK, vol: 0.2 });
          if (i % 2) spit(B);
          yield T - 5;
        }
        yield 6;
      },
    },
    storm: {
      w: 3,
      when: d => d < 10,
      *run(B) {
        anim(B, 'cast');
        yield* swell(B, 9.5, 2.6);
        for (let i = 0; i < 4 + B.phase * 2; i++) {
          burst(B, 12, i * 0.26, { color: 'purple', speed: 0.42, size: 0.5, mult: 1.1, life: 54 });
          snd('mob.wither.shoot', loc(B), 0.3, 1);
          if (i % 2) drip(B);
          yield 13;
        }
      },
    },
    claws: {
      w: 7,
      when: d => d > 5,
      *run(B) {
        for (let i = 0; i < 3 + (B.phase > 1 ? 1 : 0); i++) {
          const t = tgt(B);
          if (!t) return;
          yield* claw(B, aim(B, t, i, 10));
        }
      },
    },
    servants: {
      w: 2,
      when: (d, B) => B.phase > 0,
      *run(B) {
        anim(B, 'roar');
        voice(B, 0.8, 1);
        yield 10;
        summon(B, 'night_soldier', 3, { max: 3 + B.phase, hp: 0.4 });
        yield 14;
      },
    },
    dive: {
      w: 7,
      when: d => d > 4,
      *run(B) {
        const t = tgt(B, true);
        if (!t) return;
        yield* sink(B, t, l => {
          shake(l, 0.6, 0.6);
          surge(B, 1.6);
        });
        yield 2;
        // 離れた人へ、続けて爪をのばす
        const q = tgt(B);
        if (q) yield* claw(B, q.location);
      },
    },
    beams: {
      w: 3,
      when: () => true,
      *run(B) {
        anim(B, 'cast');
        voice(B, 0.8, 1.2);
        beams(B, B.phase > 1 ? 4 : 3, either() * 2, 26, 90, 2.2);
        yield 26;
        for (let i = 0; i < 4; i++) {
          snd('beacon.ambient', loc(B), 1, 0.6);
          // 光を追って歩くだけでは、すまないようにする
          drip(B);
          yield 22;
        }
      },
    },
    ripples: {
      w: 5,
      when: () => true,
      *run(B) {
        yield* narrow(B);
        anim(B, 'slam');
        const o = fl(B, loc(B)),
          far = B.A.r + hd(o, B.A) + 1;
        for (let i = 0; i < 4 + B.phase; i++) {
          const t = tgt(B, i % 2 === 0);
          if (!t) return;
          // 幅8.4マスの輪が、4マスおきに光る。ねらった人が、光る所のまん中に来るようにそろえる
          const l = [];
          for (let m = (hd(t.location, o) % 12.4) - 12.4; m - 4.2 < far; m += 12.4)
            if (m > 4.2) l.push({ k: 'ring', l: o, r0: m - 4.2, r1: m + 4.2 });
            else if (m > -3.6) l.push({ k: 'circle', l: o, r: m + 4.2 });
          const T = just(B, l);
          l.forEach((s, k) => {
            // 音は、1度に1つだけ
            const q = { ...DARK, vol: k ? 0 : 0.8, tag: { band: 8.4, part: k } };
            if (s.k === 'ring') ring(B, o, s.r0, s.r1, T, 2.3, q);
            else circle(B, o, s.r, T, 2.3, q);
          });
          if (B.phase && i % 2 === 0) spit(B);
          yield T - 5;
        }
        yield 6;
      },
    },
    // ---- 大技 ----
    comet: {
      w: 6,
      cool: COOL,
      late: LATE,
      when: () => true,
      *run(B) {
        anim(B, 'roar');
        yield* omen(B, '喰らった星', '赤い床から走り出ろ!');
        // 段階2からは、もう1つ落とす。波とかけらは、走り出る人を押しもどさないように、さいごの1つだけが出す
        const n = B.phase ? 2 : 1;
        for (let i = 0; i < n; i++) {
          const t = tgt(B, i % 2 === 0);
          if (!t) break;
          const l = clampV(B, t.location),
            T = just(B, { k: 'circle', l, r: 10 }, GRACE, 36) + cramped(B, t);
          fx.fall(l, 'gold', 26, 3, T / 20);
          fx.rune(l, 10, 'gold', T / 20);
          snd('mob.enderdragon.flap', l, 1, 0.5);
          circle(B, l, 10, T, FATAL, {
            ...DOOM,
            fx: 'gold',
            dust: 'sparks',
            then: () => {
              shake(l, 0.9, 0.8);
              fx.beam(l, 'gold', 14, 4, 0.8);
              if (i < n - 1) return;
              wave(B, l, 24, 1.6, { color: 'gold' });
              // くだけた星のかけらが飛び散る
              const a = rnd(6.283);
              for (let k = 0; k < 7 + B.phase; k++) {
                const q = a + (k / (7 + B.phase)) * 6.283;
                fire(B, { x: Math.cos(q), y: 0, z: Math.sin(q) }, { ...PIECE, pos: up(l, 1) });
              }
            },
          });
          yield T + 12;
        }
        yield 10;
        yield* tired(B, REST);
      },
    },
    fangs: {
      w: 6,
      cool: COOL,
      late: LATE,
      when: () => true,
      *run(B) {
        yield* fangs(B, B.phase > 1 ? 3 : 2);
      },
    },
    feast: {
      w: 7,
      cool: COOL,
      late: LATE,
      when: () => true,
      *run(B) {
        if (hd(loc(B), B.A) > 2) yield* sink(B);
        yield* feast(B, true);
      },
    },
  },
};
/** まわりの影を吸いこんでから、半径 r で大きくはじける */
function* swell(B, r, m, a) {
  const o = fl(B, loc(B)),
    T = just(B, { k: 'circle', l: o, r }, 4, 26);
  if (a) act(B, a, T);
  for (let i = 0; i < T - 4; i += 6) later(i, () => fx.burst('gather', up(o, 1.4), 'purple', 10, r * 0.3), 'swell');
  snd('mob.evocation_illager.prepare_attack', o, 0.8, 0.6);
  circle(B, o, r, T, m, { ...DARK, vol: 1, kb: 1.2, up: 0.4 });
  yield T;
}
/** 歩けないノクス真体が、床へ沈み、人 t の足もとから現れる。t がなければ、まん中へ戻る。沈んでいる間は、攻撃が当たらない */
function* sink(B, t, then) {
  const o = { ...loc(B) };
  B.f.invul = true;
  anim(B, 'sink');
  snd('mob.wither.ambient', o, 0.8, 0.5);
  fx.burst('gather', up(o, 1.5), 'purple', 24, 3);
  fx.wave(o, 4, 'purple', 0.7);
  yield 14;
  fx.burst('smoke', up(o, 0.4), 'gray', 14, 1.6);
  let q = clampA(B, fl(B, t?.isValid ? t.location : B.A), 4);
  // 灯籠と重なる所には、現れない
  for (const m of B.R.lamps) if (hd(m, q) < 3.4) q = add(fl(B, m), hd(m, q) > 0.1 ? dirTo(m, q) : dirTo(m, B.A), 3.4);
  B.home = q;
  B.f.e.teleport(q);
  fx.rune(q, 6, 'purple', 1.8);
  // 沈む動き(generator/art/anims.mjs の sink)が、ちょうど突き出る時に当たる
  if (then) circle(B, q, 6, 36, 3, { ...DARK, vol: 1, kb: 1.3, up: 0.5, then: () => then(q) });
  yield 36;
  B.f.invul = false;
  fx.beam(q, 'purple', 8, 2.6, 0.7);
  voice(B, 0.9, 0.9);
}
/** ノクス真体の爪。場所 l のほうを、舞台の端まで裂く */
function* claw(B, l) {
  const o = fl(B, loc(B)),
    d = toward(o, l),
    // 近い相手にも、わきへ4マスほど走らせるため、扇のかなめを、ボスの後ろへずらす
    at = add(o, d, Math.min(0, hd(o, l) - 9)),
    T = just(B, { k: 'cone', l: at, d, r: 32, ang: 60 });
  face(B, l);
  act(B, 'swing', T);
  cone(B, d, 32, 60, T, 2.8, { at, fx: 'purple', color: 'purple', kb: 1.4 });
  yield T - 2;
}
/** 相手 t を追い続ける弾。長く飛ばすと、よけたあとで戻ってくる。横へ動けば、かならずよけられる長さにする */
function orb(B, t, mult) {
  fan(B, t, 1, 0, { color: 'purple', size: 0.6, r: 0.5, speed: 0.5, homing: 0.07, target: t, life: 44, mult });
  snd('mob.wither.shoot', loc(B), 0.5, 1.2);
}
// ノクス真体は、段階が進むと、床の技に次の2つを重ねる
/** 足もとの口 */
const drip = B => {
  for (const p of inA(B)) nip(B, p);
};
/** 相手をねらう弾 */
function spit(B) {
  const t = tgt(B);
  if (!t) return;
  fan(B, t, 1, 0, { color: 'purple', size: 0.5, speed: 0.5, mult: 1.3, life: 60 });
  snd('mob.wither.shoot', loc(B), 0.4, 1.2);
}
/** 夜に呑まれる。safe(人) が真の人のほかは、みな倒れる */
function swallow(B, safe) {
  fx.wave(fl(B, B.A), B.A.r + 4, 'purple', 0.8);
  shake(loc(B), 1, 0.8);
  snd('mob.wither.death', loc(B), 0.9, 1.2);
  for (const p of inA(B))
    if (safe(p)) {
      fx.burst('rise', up(p.location, 0.3), 'gold', 16, 0.8);
      snd('beacon.activate', p.location, 0.8, 1.5);
    } else hurtPlayer(p, B.f, FATAL, { kb: 1.2, from: B.A });
}
/** 灯籠が消えてから、夜が満ちるまで(ティック)。4つの灯籠を走って回ると、およそ300 */
const NIGHTFALL = 600;
/** ノクス第一形態: 灯籠が消え、すべてともすまで攻撃がほとんど通らない。夜が満ちるまでにともせなければ、みな倒れる */
function* dark(B, t) {
  hold(B);
  say(B, t);
  anim(B, 'roar');
  blink(B, B.A);
  pose(B, 1);
  B.lampsOff();
  B.f.mod = 0.12;
  B.quiet = true;
  const end = now() + NIGHTFALL,
    off = () => B.lamps.some(v => !v);
  for (const p of inA(B)) tell(p, `§6${G.quest} 灯籠が消えた! 夜が満ちる前に、四つすべてに火をともせ!`);
  alarm(B, '灯籠が消えた', '四つすべてに火をともせ!');
  snd('mob.wither.break_block', loc(B), 0.7, 0.7);
  for (let i = 0; off() && now() < end; i++) {
    const left = end - now();
    B.tipT = `四つの灯籠すべてに火をともせ! あと${Math.ceil(left / 20)}秒`;
    if (left <= 200 && left > 186) {
      alarm(B, '夜が満ちる', '灯籠を急いでともせ!');
      voice(B, 1, 0.6);
    }
    if (left < 200) fx.rune(fl(B, B.A), B.A.r * (0.5 + left / 400), 'red', 0.8);
    if (i % 3 === 0) {
      const q = tgt(B);
      if (q) {
        face(B, q.location);
        fan(B, q, 3, 40, { color: 'purple', speed: 0.42, mult: 1.3, life: 60 });
        snd('mob.wither.shoot', loc(B), 0.4, 1.3);
      }
    } else if (i % 3 === 1) {
      const q = tgt(B);
      circle(B, q ? ahead(B, q, 18) : spot(B), 3.6, 26, 2, DARK);
    } else {
      // 灯籠へ走る人を、線でさえぎる
      const q = tgt(B, true);
      if (q) for (const a of [-15, 15]) lane(B, rotY(toward(loc(B), q.location), a));
    }
    yield 14;
  }
  B.quiet = false;
  B.tipT = null;
  if (off()) {
    swallow(B, () => false);
    B.lampsOn();
    B.f.mod = 1;
    pose(B, 0);
    yield 30;
    go(B);
    return;
  }
  say(B, 'ぐっ……その光を消せ……!');
  for (const p of inA(B)) tell(p, `§e${G.quest} 闇の守りが消えた! 今だ、攻めこめ!`);
  snd('random.glass', loc(B), 1, 0.5);
  fx.wave(loc(B), 10, 'gold', 0.8);
  shake(loc(B), 0.4, 0.6);
  yield* tired(B, 80, 1.35);
  go(B);
}
/** ボスから舞台の端までの線 */
const lane = (B, d) => line(B, loc(B), d, reach(B, loc(B), d), 1.8, 24, 2, { ...DARK, vol: 0.3 });
/** ノクス真体: 世界を呑む闇。ともっている灯籠のそばだけが安全 */
function* devour(B, t) {
  say(B, t);
  if (hd(loc(B), B.A) > 1) yield* sink(B);
  anim(B, 'roar');
  voice(B, 1, 0.6);
  shake(loc(B), 0.6, 1.2);
  B.lampsOff();
  B.f.mod = 0.4;
  // 灯籠までは、舞台のどこからでも、走って50ティックほど
  const T = 170 - B.phase * 20;
  B.tipT = '灯籠を一つともせ! そばを離れるな!';
  for (const p of inA(B)) tell(p, `§c${G.quest} 闇が来る! 灯籠に触れて火をともし、その場にとどまれ!`);
  alarm(B, '灯籠を一つともせ!', '光の中から出るな!');
  for (let i = 0; i < T; i += 10) {
    fx.rune(fl(B, B.A), B.A.r * (1 - (i / T) * 0.5), 'red', 0.6);
    B.R.lamps.forEach((l, j) => {
      if (B.lamps[j]) fx.wave(fl(B, l), 4.5, 'gold', 0.5);
    });
    if (i % 30 === 0) snd('mob.wither.ambient', loc(B), 0.7, 0.5 + (i / T) * 0.5);
    // 灯籠の光の中でも、足もとの円はよける。闇が落ちる時には、光の中へ戻っていられるようにする
    if (i >= T - 80) B.quiet = true; // 追う弾を、攻めどきが終わるまで止める
    if (B.phase > 1 && i % 30 === 10 && i > 30 && i < T - 40)
      for (const p of inA(B)) circle(B, p.location, 2.6, 24, 2, { ...DARK, vol: 0.3 });
    yield 10;
  }
  swallow(B, p => B.R.lamps.some((l, j) => B.lamps[j] && hd(l, p.location) < 4.8));
  B.lampsOn();
  yield* tired(B, 70, 1.25);
}

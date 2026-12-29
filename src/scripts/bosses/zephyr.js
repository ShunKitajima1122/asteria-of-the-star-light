// 常夜の騎士ゼフィル。もとは灯守の、剣の使い手。型と間合いで攻め、残影と、宙を飛ぶ剣を操り、騎士を召集する。
//   よけ方は、拍を読むこと。受けの構えには手を出さず、大振りのあとに攻める
//   舞台が広い(半径19)ので、どの技も、その場で少し動くだけではよけられない広さにする
import {
  EAST,
  loc,
  anim,
  act,
  hold,
  go,
  pose,
  fl,
  tgt,
  face,
  clampA,
  clampV,
  reach,
  across,
  prop,
  circle,
  line,
  track,
  cone,
  wave,
  fan,
  slide,
  blink,
  vanish,
  around,
  through,
  clearOf,
  just,
  lack,
  minion,
  tired,
  say,
  shake,
  alive,
  safe,
  later,
  script,
  now,
  fx,
  snd,
  P,
  rnd,
  irnd,
  hd,
  dirTo,
  rotY,
  add,
  up,
  clamp,
} from './common.js';
import { glide } from '../systems/ai.js';
import { SCENERY } from '../data/scenery.js';
const NIGHT = { fx: 'purple', snd: 'item.trident.throw', vol: 0.6 },
  /** 剣の陣の、まん中から剣までの長さ */
  STAR = 12.5;
/** 騎士の召集: 人を囲んで床から起き上がり、いっせいに突きかかる。そのあとは、手下として戦う。全部で n 体になるまで */
function muster(B, n) {
  const p = fl(B, tgt(B, true)?.location ?? B.A),
    T = 34;
  snd('mob.vindicator.idle', p, 1, 0.5);
  snd('mob.endermen.portal', p, 0.8, 0.6);
  const m = lack(B, n),
    // 突きの幅。人数が多いときは細くして、騎士と騎士の間を通れるようにする
    w = Math.min(1.6, 20 / m - 0.65);
  around(B, clampA(B, p, 10), 8, m).forEach((l, i) => {
    const q = clearOf(B, l),
      d = dirTo(q, p),
      // 相手を通りすぎて、向かいの騎士のすぐ前まで突く
      len = hd(q, p) + 5.5,
      f = minion(B, 'black_knight', q, { d, hp: 0.22, wait: T + 8, special: 'squad' });
    fx.burst('gather', up(q, 0.8), 'purple', 12, 1);
    f.next = now() + T + irnd(60, 160);
    later(T - 17, () => alive(f) && safe(() => f.e.playAnimation('animation.aster.thrust', { blendOutTime: 0.2 })));
    line(B, q, d, len, w, T, 2, {
      ...NIGHT,
      vol: i ? 0 : 0.8,
      kb: 0.7,
      cancel: () => !alive(f),
      then: () => glide(f, d, Math.max(1, len - 3.5), 5),
    });
  });
}
/** 飛んでいる剣と残影が、だいたい過ぎるまで待つ。広い技の、前に入れる */
function* calm(B) {
  B.quiet = true;
  const n = (B.alwaysAt ?? 0) - now() - 10;
  if (n > 0) yield n;
}
/** 飛剣: まわりに浮かんだ剣が、1本ずつ、そのときの人の場所へ飛ぶ。ほかの技をくり出す間も続く。広い技の間だけは待つ */
const flight = (B, n) =>
  script(
    (function* () {
      for (let i = 0; i < n; i++) {
        while (B.quiet) yield 4;
        const t = tgt(B, i % 2);
        if (!t) return;
        // 残影まで重なると逃げ場がなくなるので、剣が飛び終わるまで待たせる
        B.alwaysAt = now() + 24;
        const c = fl(B, loc(B)),
          q = fl(B, t.location),
          inn = dirTo(q, B.A),
          near = add(c, rotY(dirTo(q, c), (((i * 2) % 5) - 2) * 36), 2.4),
          v = dirTo(q, near),
          // 壁ぎわの人へ、壁にそって何本も飛ぶと、逃げ道がなくなる。そのときは、舞台のまん中のほうから飛ばす
          along = hd(q, B.A) > B.A.r * 0.6 && v.x * inn.x + v.z * inn.z < 0.6,
          o = along ? add(q, rotY(inn, rnd(-45, 45)), clamp(hd(q, near), 4, 9)) : near,
          d = dirTo(o, q),
          len = Math.max(2, reach(B, o, d) - 1.5);
        prop(B, 'blade', o, { at: 22, stay: 3, d, len });
        line(B, o, d, len, 1.2, 22, 1.6, { ...NIGHT, vol: 0.3, dust: 'sparks', kb: 0.4 });
        yield 7;
      }
    })(),
    () => alive(B.f),
  );
/** 残影。場所 o から d の向きへ、t ティック後に斬りぬける */
const shade = (B, o, d, len, t, m) => {
  prop(B, 'shade', o, { at: t, stay: 3, d, len });
  line(B, o, d, len, 1.8, t, m, { ...NIGHT, kb: 0.8 });
};
/** 残影が、人のいる所を、でたらめな向きから、舞台の端から端まで斬りぬける */
function haunt(B, far, t, m) {
  const q = fl(B, tgt(B, far)?.location ?? B.A),
    d = through(B, q),
    { o, len } = across(B, q, d);
  shade(B, o, d, len, t, m);
}
/**
 * 剣の陣: 舞台いっぱいに5本の剣が落ち、光の線が星の形に結ぶ。続けて、星のまん中がはじける
 *   線の間に残る、星のまん中がいちばん広いので、そこへ逃げた人を、外へ走らせる
 *   まん中は人 p のほうへ寄せる。剣が壁にめりこまない所まで
 */
function* star(B, p) {
  const a = rnd(72),
    c = fl(B, clampA(B, p?.location ?? B.A, STAR)),
    tips = [0, 1, 2, 3, 4].map(i => add(c, rotY(EAST, a + i * 72), STAR)),
    join = (n, t) =>
      tips.forEach((o, i) => {
        const e = tips[(i + n) % 5];
        line(B, o, dirTo(o, e), hd(o, e), 1.5, t, 2.2, {
          ...NIGHT,
          color: 'purple',
          dust: 'sparks',
          vol: i ? 0 : 0.8,
        });
      });
  anim(B, 'cast');
  snd('beacon.power', c, 0.8, 1.5);
  for (const o of tips) {
    prop(B, 'sword', o, { at: 20, stay: B.phase ? 96 : 70, size: 1.8 });
    circle(B, o, 2.6, 20, 2, { ...NIGHT, snd: 'random.anvil_land', vol: 0.25 });
  }
  yield 16;
  join(2, 26);
  yield 26;
  fx.rune(c, 6.6, 'purple', 1.7);
  circle(B, c, 6.6, 34, 2.6, { ...NIGHT, vol: 0.9, kb: 1.1, up: 0.4, then: () => shake(c, 0.4) });
  // 段階2からは、続けて、剣のとなりどうしも結ぶ
  if (B.phase) {
    yield 28;
    join(1, 26);
  }
  yield 36;
}
export const zephyr = {
  gap: [8, 4, 2],
  intro: [
    '……懐かしいな。その灯の色は。',
    '私は捨てた。守るものを、すべて失ってな。',
    '見せてみろ。お前の灯で、夜が明けるか。',
  ],
  tip: '構えには手を出すな。大振りのあとが反撃のチャンス',
  // 段階2からは、技の間も、残影が斬りかかる
  always: {
    every: B => [0, 44, 30][B.phase],
    run: B => haunt(B, rnd() < 0.5, 28, 1.4),
  },
  phases: [
    {
      at: 0.6,
      *run(B) {
        say(B, 'まだだ。私にも、そこまではできた。');
        hold(B);
        yield 12;
        muster(B, 7);
        yield 40;
        for (let i = 0; i < 2; i++) yield* star(B, tgt(B, i));
        yield* tired(B, 32);
        go(B);
      },
    },
    {
      at: 0.3,
      *run(B) {
        say(B, '……何がお前を立たせる?');
        hold(B);
        anim(B, 'roar');
        shake(loc(B), 0.4, 0.6);
        yield 14;
        // 姿を消し、残影が代わるがわる斬りぬける。さいごに、4方から一度に
        fx.burst('gather', up(loc(B), 1.4), 'purple', 20, 1.2);
        snd('mob.endermen.portal', loc(B), 1, 0.7);
        vanish(B, true);
        B.quiet = true;
        muster(B, 9);
        yield 34;
        for (let i = 0; i < 7; i++) {
          haunt(B, i % 2, 21, 1.8);
          yield 12;
        }
        yield 16;
        const l = clampV(B, tgt(B)?.location ?? B.A),
          a = rnd(90);
        B.f.e.teleport(l);
        for (let k = 0; k < 4; k++) {
          const d = rotY(EAST, a + k * 90),
            far = Math.max(4, reach(B, l, d) - 1.5);
          shade(B, add(l, d, far), { x: -d.x, y: 0, z: -d.z }, far, 38, 2.1);
        }
        circle(B, l, 6.5, 38, 2.6, { fx: 'purple', kb: 1.2, up: 0.5, then: () => shake(l, 0.4) });
        yield 35;
        fx.burst('burst', up(l, 1.4), 'purple', 20, 1);
        vanish(B, false);
        B.quiet = false;
        anim(B, 'surface');
        yield 16;
        yield* tired(B, 40);
        go(B);
      },
    },
  ],
  moves: {
    combo: {
      w: 7,
      when: d => d < 7,
      *run(B) {
        hold(B);
        B.quiet = true;
        for (let i = 0; i < 3; i++) {
          const t = tgt(B);
          if (!t) break;
          const d = dirTo(loc(B), t.location);
          face(B, t.location);
          if (i < 2) {
            act(B, 'swing', 23);
            cone(B, d, 7.6, 140, 23, 2.6, { kb: 0.2 });
            yield 24;
          } else {
            // 段階2からは、3段目をためることがある
            const n = B.phase && Math.random() < 0.5 ? 44 : 31;
            circle(B, add(loc(B), d, 3), 6, n, 3.2, { kb: 1.3, color: 'red', fx: 'purple' });
            anim(B, 'cast');
            yield n - 22;
            anim(B, 'slam');
            yield 23;
          }
        }
        yield 20;
        go(B);
      },
    },
    rush: {
      w: 4,
      when: d => d > 4,
      *run(B) {
        hold(B);
        // 残影は、この技でも出すので、技の間のほうは止める
        B.quiet = true;
        for (let i = 0; i < 1 + B.phase; i++) {
          const t = tgt(B, true);
          if (!t) break;
          const o = { ...loc(B) },
            d = dirTo(o, t.location),
            // 舞台の向こうの端まで、駆けぬける
            L = Math.max(4, reach(B, o, d) - 2.5);
          face(B, t.location);
          anim(B, 'thrust');
          line(B, o, d, L, 2.2, 18, 2.5, { fx: 'purple', kb: 1 });
          yield 17;
          yield* slide(B, d, L, 5, l => fx.slash(up(l, 1.2), 'purple', 2.4));
          // 段階2からは、残影が同じ線を、もう一度斬る
          if (B.phase) shade(B, o, d, Math.max(3, hd(o, loc(B))), 15, 2);
          yield 9;
        }
        go(B);
      },
    },
    blades: {
      w: 3,
      when: d => d > 3,
      *run(B) {
        hold(B);
        for (let i = 0; i < 3; i++) {
          const t = tgt(B);
          if (!t) break;
          face(B, t.location);
          anim(B, 'swing');
          fan(B, t, i === 2 ? 11 : 5, i === 2 ? 150 : 64, {
            color: 'purple',
            speed: 0.8,
            mult: 1.5,
            size: 0.55,
            r: 0.5,
          });
          snd('item.trident.throw', loc(B), 1, 1.2);
          yield 13;
        }
        go(B);
      },
    },
    muster: {
      w: 6,
      few: 3,
      cool: 300,
      when: () => true,
      *run(B) {
        hold(B);
        anim(B, 'roar');
        muster(B, 5 + B.phase * 2);
        yield 44;
        go(B);
      },
    },
    // 投げた剣は、壁まで飛んで刺さり、場所を変えたゼフィルの手もとへ、人をつらぬいて戻ってくる
    toss: {
      w: 5,
      when: d => d > 3,
      *run(B) {
        const t = tgt(B, true);
        if (!t) return;
        hold(B);
        yield* calm(B);
        const o = fl(B, loc(B)),
          d = dirTo(o, t.location),
          T = 22,
          V = SCENERY.whirl.speed,
          stuck = [];
        let far = 0;
        face(B, t.location);
        act(B, 'swing', T);
        snd('item.trident.return', o, 1, 0.7);
        for (const a of [
          [-30, 0, 30],
          [-30, 0, 30],
          [-60, -30, 0, 30, 60],
        ][B.phase]) {
          const v = rotY(d, a),
            len = Math.max(2, reach(B, o, v) - 1.8),
            e = add(o, v, len);
          far = Math.max(far, len / V);
          prop(B, 'whirl', o, { at: T, d: v, len });
          track(B, o, v, len, 1.6, T, V, 2.3, { ...NIGHT, vol: a ? 0 : 0.6 });
          later(T + len / V, () => {
            if (!alive(B.f)) return;
            stuck.push(prop(B, 'blade', e, { d: v, stay: 80 }));
            fx.burst('sparks', up(e, 1.1), 'cyan', 10, 0.4);
            snd('item.trident.hit_ground', e, 0.7, 0.8);
          });
        }
        yield T + 10;
        B.quiet = false;
        // 人をはさんで、剣の反対がわへ回る
        const q = tgt(B, true)?.location ?? t.location,
          to = clampV(B, add(q, dirTo(add(o, d, reach(B, o, d)), q), 6));
        blink(B, to);
        face(B, q);
        anim(B, 'cast');
        yield Math.max(12, far - 8);
        snd('item.trident.return', to, 1, 1.1);
        for (const s of stuck) {
          const v = dirTo(s.l, to),
            len = hd(s.l, to);
          s.remove();
          prop(B, 'whirl', s.l, { at: 24, d: v, len });
          track(B, s.l, v, len, 1.6, 24, V, 2.1, { ...NIGHT, vol: s === stuck[0] ? 0.6 : 0 });
        }
        yield 34;
        go(B);
      },
    },
    flight: {
      w: 5,
      cool: 170,
      when: () => true,
      *run(B) {
        hold(B);
        anim(B, 'cast');
        snd('beacon.power', loc(B), 0.8, 1.7);
        flight(B, 9 + B.phase * 3);
        // 段階2からは、剣が飛ぶ間に、つぎの技へ移る
        yield B.phase ? 16 : 40;
        go(B);
      },
    },
    fall: {
      w: 3,
      when: () => true,
      *run(B) {
        const t = tgt(B, true);
        if (!t) return;
        hold(B);
        const l = clampV(B, t.location),
          T = 42;
        circle(B, l, 8, T, 2.8, { fx: 'purple', kb: 1.2, up: 0.5, then: () => shake(l, 0.4) });
        for (let i = 0; i < 10; i++)
          prop(B, 'sword', add(l, rotY(EAST, i * 72 + (i > 4 ? 36 : 0)), i > 4 ? 6.6 : 3.4), {
            at: 24 + i * 1.6,
            stay: 14,
            size: 1.4,
          });
        // 剣を振りかぶったまま消え、頭の上から落ちてくる
        act(B, 'slam', T);
        yield T - 9;
        B.air = true;
        blink(B, l, 'purple', 9);
        for (let i = 1; i <= 8; i++) {
          yield 1;
          B.f.e.teleport({ x: l.x, y: B.y + 9 * (1 - (i / 8) ** 2), z: l.z });
        }
        B.air = false;
        // 波は、舞台の端まで届く
        wave(B, l, B.A.r + hd(l, B.A) + 1, 1.6, { color: 'purple' });
        yield 26;
        go(B);
      },
    },
    step: {
      w: 4,
      when: (d, B) => B.phase > 0,
      *run(B) {
        hold(B);
        yield* calm(B);
        for (let i = 0; i < 3; i++) {
          const t = tgt(B);
          if (!t) break;
          blink(B, add(t.location, rotY(EAST, rnd(360)), 3));
          const d = dirTo(loc(B), t.location),
            // 壁ぎわでは、外へ出るまでが遠くなる
            T = just(B, { k: 'cone', l: fl(B, loc(B)), d, r: 8, ang: 140 }, 3, 22);
          face(B, t.location);
          act(B, 'swing', T);
          cone(B, d, 8, 140, T, 2.4, { kb: 0.5 });
          yield T + 2;
        }
        go(B);
      },
    },
    ward: {
      w: 3,
      when: d => d < 9,
      *run(B) {
        const { f } = B;
        let by = null;
        hold(B);
        pose(B, 3);
        snd('item.shield.block', loc(B), 1, 0.6);
        fx.rune(loc(B), 2.4, 'cyan', 1.8);
        B.tipT = '構えている間は、手を出すな!';
        f.mod = 0.1;
        // はじめは待つ。もう振りだしていた剣で、返されないように
        yield 12;
        f.onHit = p => (by ??= p);
        for (let i = 0; i < 26 && !by; i++) yield 1;
        f.onHit = null;
        f.mod = 1;
        B.tipT = null;
        pose(B, 0);
        const t = by?.isValid && !P(by).ko ? by : null;
        if (t) {
          // 斬ってきた人の背後へ回りこんで、返す
          fx.burst('sparks', up(loc(B), 1.6), 'cyan', 16, 0.6);
          snd('item.shield.block', loc(B), 1, 1.2);
          const v = t.getViewDirection();
          blink(B, add(t.location, dirTo({ x: 0, z: 0 }, v), -2.8), 'cyan');
          face(B, t.location);
          act(B, 'swing', 20);
          cone(B, dirTo(loc(B), t.location), 8, 160, 20, 3, { fx: 'purple', kb: 1.2 });
          yield 30;
          // 誘いに乗らなければ、構えがくずれる
        } else yield* tired(B, 36);
        go(B);
      },
    },
    array: {
      w: 3,
      when: () => true,
      *run(B) {
        hold(B);
        yield* calm(B);
        yield* star(B, tgt(B, true));
        go(B);
      },
    },
  },
};

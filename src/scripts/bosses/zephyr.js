// 常夜の騎士ゼフィル。もとは灯守の、剣の使い手。型と間合いで攻め、残影と、宙を飛ぶ剣を操り、騎士を召集する。
//   よけ方は、拍を読むこと。受けの構えには手を出さず、大振りのあとに攻める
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
} from './common.js';
import { glide } from '../systems/ai.js';
import { SCENERY } from '../data/scenery.js';
const NIGHT = { fx: 'purple', snd: 'item.trident.throw', vol: 0.6 };
/** 騎士の召集: 人を囲んで床から起き上がり、いっせいに突きかかる。そのあとは、手下として戦う。全部で n 体になるまで */
function muster(B, n) {
  const p = fl(B, tgt(B, true)?.location ?? B.A),
    T = 32;
  snd('mob.vindicator.idle', p, 1, 0.5);
  snd('mob.endermen.portal', p, 0.8, 0.6);
  around(B, clampA(B, p, 10), 8, lack(B, n)).forEach((l, i) => {
    const q = clearOf(B, l),
      d = dirTo(q, p),
      len = hd(q, p) + 2.5,
      f = minion(B, 'black_knight', q, { d, hp: 0.22, wait: T + 8 });
    fx.burst('gather', up(q, 0.8), 'purple', 12, 1);
    f.next = now() + T + irnd(60, 160);
    later(T - 17, () => alive(f) && safe(() => f.e.playAnimation('animation.aster.thrust', { blendOutTime: 0.2 })));
    line(B, q, d, len, 1, T, 2, {
      ...NIGHT,
      vol: i ? 0 : 0.8,
      kb: 0.7,
      cancel: () => !alive(f),
      then: () => glide(f, d, Math.max(1, len - 3.5), 5),
    });
  });
}
/** 飛剣: まわりに浮かんだ剣が、1本ずつ、そのときの人の場所へ飛ぶ。ほかの技をくり出す間も続く。斬りかかる間だけは待つ */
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
          back = dirTo(t.location, c),
          o = add(c, rotY(back, (((i * 2) % 5) - 2) * 36), 2.4),
          d = dirTo(o, t.location),
          len = Math.min(26, hd(o, t.location) + 5, Math.max(2, reach(B, o, d) - 1.5));
        prop(B, 'blade', o, { at: 21, stay: 3, d, len });
        line(B, o, d, len, 0.7, 21, 1.5, { ...NIGHT, vol: 0.3, dust: 'sparks', kb: 0.4 });
        yield 6;
      }
    })(),
    () => alive(B.f),
  );
/** 残影。場所 o から d の向きへ、t ティック後に斬りぬける */
const shade = (B, o, d, len, t, m) => {
  prop(B, 'shade', o, { at: t, stay: 3, d, len });
  line(B, o, d, len, 1.3, t, m, { ...NIGHT, kb: 0.8 });
};
/** 残影が、人のいる所を、でたらめな向きから斬りぬける */
function haunt(B, far, t, m) {
  const q = fl(B, tgt(B, far)?.location ?? B.A),
    d = through(B, q),
    back = Math.min(8, reach(B, q, { x: -d.x, z: -d.z }) - 1.5);
  shade(B, add(q, d, -back), d, back + 6, t, m);
}
/** 剣の陣: 場所 l のまわりに5本の剣が落ち、光の線が星の形に結ぶ */
function* star(B, l) {
  const a = rnd(72),
    p = [0, 1, 2, 3, 4].map(i => add(fl(B, l), rotY(EAST, a + i * 72), 8)),
    join = (n, t) =>
      p.forEach((o, i) => {
        const e = p[(i + n) % 5];
        line(B, o, dirTo(o, e), hd(o, e), 1, t, 2.2, { ...NIGHT, color: 'purple', dust: 'sparks', vol: i ? 0 : 0.8 });
      });
  anim(B, 'cast');
  snd('beacon.power', l, 0.8, 1.5);
  for (const o of p) {
    prop(B, 'sword', o, { at: 20, stay: B.phase ? 56 : 34, size: 1.3 });
    circle(B, o, 1.5, 20, 1.9, { ...NIGHT, snd: 'random.anvil_land', vol: 0.25 });
  }
  yield 20;
  join(2, 28);
  // 段階2からは、続けて、剣のとなりどうしも結ぶ
  if (B.phase) {
    yield 22;
    join(1, 28);
  }
  yield 32;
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
        for (let i = 0; i < 2; i++) yield* star(B, clampA(B, tgt(B, i)?.location ?? B.A, 9));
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
          haunt(B, i % 2, 19, 1.8);
          yield 11;
        }
        yield 16;
        const l = clampV(B, tgt(B)?.location ?? B.A),
          a = rnd(90);
        B.f.e.teleport(l);
        for (let k = 0; k < 4; k++)
          shade(B, add(l, rotY(EAST, a + k * 90), 9), rotY(EAST, a + k * 90 + 180), 9, 30, 2.1);
        circle(B, l, 3.6, 30, 2.5, { fx: 'purple', kb: 1.2, up: 0.5, then: () => shake(l, 0.4) });
        yield 27;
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
            act(B, 'swing', 19);
            cone(B, d, 5.2, 100, 19, 2.6, { kb: 0.2 });
            yield 20;
          } else {
            // 段階2からは、3段目をためることがある
            const n = B.phase && Math.random() < 0.5 ? 38 : 25;
            circle(B, add(loc(B), d, 2.6), 4, n, 3.2, { kb: 1.3, color: 'red', fx: 'purple' });
            if (n > 25) {
              anim(B, 'cast');
              yield n - 22;
            } else yield 3;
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
        for (let i = 0; i < 1 + B.phase; i++) {
          const t = tgt(B, true);
          if (!t) break;
          const o = { ...loc(B) },
            d = dirTo(o, t.location),
            L = Math.min(18, hd(o, t.location) + 5);
          face(B, t.location);
          anim(B, 'thrust');
          line(B, o, d, L, 1.3, 17, 2.5, { fx: 'purple', kb: 1 });
          yield 16;
          yield* slide(B, d, L, 5, l => fx.slash(up(l, 1.2), 'purple', 1.6));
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
          fan(B, t, 3 + (i === 2 ? 4 : 0), i === 2 ? 90 : 36, { color: 'purple', speed: 0.8, mult: 1.4, size: 0.4 });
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
        const o = fl(B, loc(B)),
          d = dirTo(o, t.location),
          T = 22,
          V = SCENERY.whirl.speed,
          stuck = [];
        let far = 0;
        hold(B);
        B.quiet = true;
        face(B, t.location);
        act(B, 'swing', T);
        snd('item.trident.return', o, 1, 0.7);
        for (const a of [[0], [-26, 0, 26], [-52, -26, 0, 26, 52]][B.phase]) {
          const v = rotY(d, a),
            len = Math.max(2, reach(B, o, v) - 1.8),
            e = add(o, v, len);
          far = Math.max(far, len / V);
          prop(B, 'whirl', o, { at: T, d: v, len });
          track(B, o, v, len, 1.2, T, V, 2.3, { ...NIGHT, vol: a ? 0 : 0.6 });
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
          track(B, s.l, v, len, 1.2, 24, V, 2.1, { ...NIGHT, vol: s === stuck[0] ? 0.6 : 0 });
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
          T = 30;
        circle(B, l, 4.6, T, 2.8, { fx: 'purple', kb: 1.2, up: 0.5, then: () => shake(l, 0.4) });
        for (let i = 0; i < 6; i++)
          prop(B, 'sword', add(l, rotY(EAST, i * 60), i % 2 ? 2 : 3.8), { at: 18 + i * 2, stay: 14, size: 1.1 });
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
        wave(B, l, 12, 1.6, { color: 'purple' });
        yield 26;
        go(B);
      },
    },
    step: {
      w: 4,
      when: (d, B) => B.phase > 0,
      *run(B) {
        hold(B);
        for (let i = 0; i < 3; i++) {
          const t = tgt(B);
          if (!t) break;
          blink(B, add(t.location, rotY(EAST, rnd(360)), 3));
          const d = dirTo(loc(B), t.location);
          face(B, t.location);
          act(B, 'swing', 18);
          cone(B, d, 5, 90, 18, 2.4, { kb: 0.5 });
          yield 22;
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
          act(B, 'swing', 19);
          cone(B, dirTo(loc(B), t.location), 5, 120, 19, 3, { fx: 'purple', kb: 1.2 });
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
        yield* star(B, clampA(B, tgt(B, true)?.location ?? B.A, 9));
        go(B);
      },
    },
  },
};

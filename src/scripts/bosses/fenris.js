// 氷狼フェンリス。群れを率いる狼の、速さと吹雪で攻める。オオカミを大勢呼び、吹雪にまぎれて駆けぬける。
//   よけ方は、突進を横へかわすこと。降らせた氷の柱はしばらく残り、突進をぶつけさせることも、吹雪をさえぎることもできる
import {
  EAST,
  loc,
  anim,
  act,
  hold,
  go,
  voice,
  fl,
  tgt,
  face,
  spot,
  gapFor,
  falling,
  clampV,
  reach,
  across,
  prop,
  props,
  circle,
  line,
  track,
  cone,
  ring,
  slide,
  leap,
  vanish,
  around,
  through,
  clearOf,
  lack,
  minion,
  tired,
  alarm,
  say,
  shake,
  fx,
  snd,
  rnd,
  hd,
  dirTo,
  rotY,
  add,
  up,
} from './common.js';
const ICE = { color: 'cyan', fx: 'cyan', dust: 'snow', snd: 'random.glass', pitch2: 0.8 },
  /** 立てておく氷の柱の数 */
  MAX = 4;
const pillars = B => props(B, 'ice');
/** つらら。keep なら、固い氷の柱になって残る */
const icicle = (B, l, r, t, m, keep = false) => {
  const all = pillars(B);
  if (keep && all.length < MAX && all.every(s => hd(s.l, l) > 3)) prop(B, 'ice', l, { at: t, stay: 400, solid: true });
  else prop(B, 'icicle', l, { at: t, stay: 4, size: r * 0.6 });
  circle(B, l, r, t, m, { ...ICE, vol: 0.4 });
};
/** 人 t へ突進する。間に氷の柱があると、そこで止まって砕き、真を返す */
function* charge(B, t) {
  const o = { ...loc(B) },
    d = dirTo(o, t.location);
  let len = Math.min(16, hd(o, t.location) + 5),
    wall = null;
  for (const s of pillars(B)) {
    const x = s.l.x - o.x,
      z = s.l.z - o.z,
      q = x * d.x + z * d.z;
    if (q > 1.5 && q < len + 1 && Math.abs(x * d.z - z * d.x) < 2) [len, wall] = [q, s];
  }
  if (wall) len = Math.max(1.5, len - 0.8);
  face(B, t.location);
  act(B, 'lunge', 17);
  line(B, o, d, len, 1.6, 19, 2, { fx: 'cyan', kb: 1.1, dust: 'snow' });
  yield 17;
  // 段階2からは、走った跡にとげが突き出る。次の突進より先に突き出て、逃げ場を残す
  if (B.phase && !wall) {
    for (let q = 1.2; q < len; q += 2.3) prop(B, 'spike', add(o, d, q), { at: 23, stay: 8, size: 0.6 });
    line(B, o, d, len, 1.3, 23, 1.3, { ...ICE, vol: 0.5, up: 0.4, kb: 0.2 });
  }
  yield* slide(B, d, wall ? Math.max(0, len - 1) : len, 6, l => fx.trail(up(l, 1), 'cyan', 1, 0.3));
  if (wall && !wall.over) {
    wall.shatter();
    shake(loc(B), 0.4);
    voice(B, 1, 1.5);
    return true;
  }
  return false;
}
/** 群れを呼ぶ: 舞台のふちの雪から、オオカミが起き上がる。全部で n 頭になるまで */
function call(B, n) {
  anim(B, 'roar');
  snd('mob.wolf.growl', loc(B), 1, 0.6);
  for (const l of around(B, B.A, B.A.r - 3.5, lack(B, n))) {
    const q = clearOf(B, l);
    fx.burst('snow', up(q, 0.6), 'white', 14, 1);
    minion(B, 'frost_wolf', q, { d: dirTo(q, B.A), hp: 0.35 });
  }
}
/** 群れの幻が1頭、t ティック後に、人のそばを走りぬける。run は走る長さで、書かなければ、舞台の端から端まで */
function ghost(B, far, t, m, run = Infinity) {
  const p = fl(B, tgt(B, far)?.location ?? B.A),
    d = through(B, p),
    c = add(p, rotY(d, 90), rnd(-1.4, 1.4)),
    whole = across(B, c, d),
    cut = Math.max(0, hd(whole.o, c) - run / 2),
    o = add(whole.o, d, cut),
    len = Math.min(whole.len - cut, run);
  prop(B, 'wolf', o, { at: t, d, len });
  track(B, o, d, len, 1.2, t, 1.25, m, { ...ICE, kb: 0.9, vol: 0.25 });
  return o;
}
/** 群れの幻が、向きを変えながら、続けて走る */
function* pack(B, n) {
  anim(B, 'roar');
  B.quiet = true;
  for (let i = 0; i < n; i++) {
    const o = ghost(B, i % 2, 23, 1.5);
    if (i % 2 === 0) snd('mob.wolf.growl', o, 1, 0.9);
    yield 10;
  }
  B.quiet = false;
}
export const fenris = {
  gap: [12, 7, 4],
  intro: ['グルル……人ノ、ニオイ……。', '寒イ……ドウシテ、コンナニ……。'],
  tip: '突進は氷の柱にぶつけよう。吹雪は柱の陰でしのげる',
  // 段階2からは、技の間も、群れの幻が1頭ずつ走りぬける
  always: {
    every: B => [0, 52, 38][B.phase],
    run: B => snd('mob.wolf.growl', ghost(B, rnd() < 0.5, 28, 1.3, 13), 0.6, 1.1),
  },
  phases: [
    {
      at: 0.6,
      *run(B) {
        say(B, '仲間タチヨ……来イ!');
        hold(B);
        anim(B, 'roar');
        snd('mob.wolf.growl', loc(B), 1, 0.5);
        shake(loc(B), 0.4, 0.7);
        yield 14;
        call(B, 8);
        yield 14;
        yield* pack(B, 6);
        yield 24;
        yield* tired(B, 32);
        go(B);
      },
    },
    {
      at: 0.3,
      *run(B) {
        say(B, '吹雪ヨ……スベテヲ隠セ!');
        hold(B);
        // 柱の陰に隠れている人を、幻が追い出さないように
        B.quiet = true;
        for (const s of pillars(B)) s.shatter();
        anim(B, 'lunge');
        yield* leap(B, B.A, 16);
        anim(B, 'roar');
        snd('mob.wolf.growl', loc(B), 1, 0.4);
        const a = rnd(90),
          c = { ...B.A },
          walls = [0, 1, 2, 3].map(i => {
            const l = add(c, rotY(EAST, a + i * 90), 8);
            circle(B, l, 2, 22, 1.4, { ...ICE, vol: 0.5 });
            return prop(B, 'ice', l, { at: 22, stay: Infinity, solid: true });
          });
        yield 26;
        alarm(B, '氷の柱の陰に隠れろ!', '柱の外がわだけは、吹雪が届かない');
        B.tipT = '氷の柱の陰に隠れろ!';
        // 氷の柱の陰だけが残るように、まん中の円と、氷の柱の間の扇で、舞台をうめる
        const T = 72,
          gale = { ...ICE, blow: 'snow', fx: 'white', kb: 1.4 };
        circle(B, c, 8.4, T, 2.8, gale);
        for (let i = 0; i < 4; i++) {
          cone(B, rotY(EAST, a + 45 + i * 90), 18.5, 70, T, 2.8, { ...gale, at: c, vol: 0 });
          fx.rune(add(fl(B, c), rotY(EAST, a + i * 90), 10.4), 1.7, 'gold', T / 20);
        }
        for (let t = 0; t < T; t += 6) {
          for (let i = 0; i < 4; i++) fx.burst('snow', up(spot(B), rnd(1, 4)), 'white', 8, 2.5);
          if (t % 12 === 0) snd('mob.breeze.shoot', loc(B), 0.6 + t / 180, 0.5 + t / 180);
          if (t === 36) anim(B, 'roar');
          yield 6;
        }
        shake(loc(B), 0.7, 0.8);
        for (const s of walls) s.shatter();
        B.quiet = false;
        yield* tired(B, 54);
        call(B, 10);
        yield 20;
        go(B);
      },
    },
  ],
  moves: {
    dash: {
      w: 5,
      when: () => true,
      *run(B) {
        B.quiet = true;
        hold(B);
        for (let i = 0; i < 2 + B.phase; i++) {
          const t = tgt(B, i % 2);
          if (!t) break;
          if (yield* charge(B, t)) {
            yield* tired(B, 50, 1.25);
            break;
          }
          yield 5;
        }
        yield 16;
        go(B);
      },
    },
    icicle: {
      w: 4,
      when: () => true,
      *run(B) {
        hold(B);
        anim(B, 'roar');
        snd('random.glass', loc(B), 1, 0.6);
        // 足もとに落ちる分が、氷の柱になって残る
        for (let i = 0; i < 8 + B.phase * 3; i++) {
          const t = i % 2 ? null : tgt(B, i % 4),
            l = t?.location ?? gapFor(B, 1.9);
          if (l) {
            falling(B, { ...l }, 1.9, 19);
            icicle(B, l, 1.9, 19, 1.2, !!t);
          }
          yield 5;
        }
        yield 12;
        go(B);
      },
    },
    howl: {
      w: 3,
      when: () => true,
      *run(B) {
        B.quiet = true;
        const o = { ...loc(B) };
        hold(B);
        anim(B, 'roar');
        snd('mob.wolf.growl', o, 1, 0.6);
        // 遠吠えのひびきで、立っている氷の柱も砕ける
        for (const s of pillars(B)) circle(B, s.l, 3, 30, 1.5, { ...ICE, then: s.shatter });
        const inn = Math.random() < 0.5;
        if (inn) circle(B, o, 6, 32, 2.2, ICE);
        else ring(B, o, 4, 14, 32, 2.2, ICE);
        if (B.phase) {
          yield 25;
          if (inn) ring(B, o, 6, 14, 26, 2.1, ICE);
          else circle(B, o, 5, 26, 2.1, ICE);
        }
        yield 38;
        go(B);
      },
    },
    pounce: {
      w: 3,
      when: d => d > 5,
      *run(B) {
        hold(B);
        for (let i = 0; i < 1 + B.phase; i++) {
          const t = tgt(B, i % 2 === 0);
          if (!t) break;
          const l = clampV(B, t.location);
          face(B, l);
          anim(B, 'lunge');
          snd('mob.wolf.growl', loc(B), 1, 1.2);
          circle(B, l, 3.4, 26, 2.1, { ...ICE, kb: 1.2, up: 0.4, then: () => shake(l, 0.3) });
          yield 11;
          yield* leap(B, l, 15, 3.6);
          // 段階2からは、降りたまわりに、とげの輪が突き出る。すぐそばは安全
          if (B.phase) {
            for (let k = 0; k < 8; k++)
              prop(B, 'spike', add(l, rotY(EAST, k * 45), 4.9), { at: 18, stay: 8, size: 0.75 });
            ring(B, l, 3.6, 6.2, 18, 1.5, { ...ICE, vol: 0.5 });
          }
          yield 14;
        }
        yield 20;
        go(B);
      },
    },
    breath: {
      w: 3,
      when: d => d < 10,
      *run(B) {
        const t = tgt(B);
        if (!t) return;
        const o = { ...loc(B) },
          d = dirTo(o, t.location),
          s = Math.random() < 0.5 ? 1 : -1,
          // 段階2からは、首を振って、横へ吹きわたす
          l = B.phase ? [-44, 0, 44] : [0];
        hold(B);
        face(B, t.location);
        act(B, 'breath', 24);
        snd('mob.wolf.growl', o, 1, 0.8);
        l.forEach((a, i) =>
          cone(B, rotY(d, a * s), 10, 60, 24 + i * 10, 1.8, {
            ...ICE,
            blow: 'snow',
            each: p => p.addEffect('slowness', 50, { amplifier: 1, showParticles: false }),
          }),
        );
        yield 24;
        for (const a of l) {
          face(B, add(o, rotY(d, a * s), 5));
          for (let q = 2; q < 10; q += 2)
            fx.burst('snow', up(add(o, rotY(d, a * s + rnd(-22, 22)), q), 1), 'white', 6, q * 0.2);
          yield 10;
        }
        yield 4;
        go(B);
      },
    },
    claw: {
      w: 4,
      when: d => d < 5,
      *run(B) {
        B.quiet = true;
        hold(B);
        // 段階2からは、先に出ていた幻と重なることがあるので、少しおそい
        const T = B.phase ? 18 : 16;
        for (let i = 0; i < 3; i++) {
          const t = tgt(B);
          if (!t) break;
          const d = dirTo(loc(B), t.location);
          face(B, t.location);
          act(B, 'swing', T);
          cone(B, d, 4.9, 100, T, 1.5, { fx: 'cyan', kb: 0.3 });
          yield T + 1;
        }
        // 段階2からは、斬りつけたあと、間合いをとる
        const t = B.phase && tgt(B);
        if (t) yield* leap(B, add(loc(B), dirTo(t.location, loc(B)), 7), 10, 1.6);
        go(B);
      },
    },
    hunt: {
      w: 5,
      few: 3,
      cool: 280,
      when: () => true,
      *run(B) {
        hold(B);
        call(B, 5 + B.phase * 2);
        yield 24;
        go(B);
      },
    },
    // 吹雪にまぎれて姿を消し、舞台の端から端へ、何度も駆けぬける
    gale: {
      w: 4,
      cool: 240,
      when: () => true,
      *run(B) {
        hold(B);
        anim(B, 'roar');
        snd('mob.breeze.shoot', loc(B), 1, 0.6);
        fx.burst('snow', up(loc(B), 1), 'white', 30, 2);
        yield 10;
        B.quiet = true;
        vanish(B, true);
        const n = 3 + B.phase,
          T = 23,
          NEXT = 20, // 次の駆けぬけの予兆を出すまで。前の駆けぬけと、少し重なる
          DASH = 7;
        let last = null;
        for (let i = 0; i <= n; i++) {
          const t = i < n && tgt(B, i % 2),
            d = through(B, t ? t.location : B.A),
            next = t ? { d, ...across(B, t.location, d) } : null;
          if (next) {
            track(B, next.o, d, next.len, 1.6, T, next.len / DASH, 2, { fx: 'cyan', dust: 'snow', kb: 1.1 });
            snd('mob.wolf.growl', next.o, 1, 1.1);
            // 段階2からは、両わきを、群れの幻が並んで走る
            for (const s of B.phase ? [-5.5, 5.5] : []) {
              const { o, len } = across(B, add(t.location, rotY(d, 90), s), d);
              prop(B, 'wolf', o, { at: T, d, len });
              track(B, o, d, len, 1.2, T, 1.25, 1.4, { ...ICE, kb: 0.9, vol: 0 });
            }
          }
          yield T - NEXT;
          if (last) {
            B.f.e.teleport(last.o);
            vanish(B, false);
            anim(B, 'lunge');
            yield* slide(B, last.d, last.len, DASH, l => fx.burst('snow', up(l, 1), 'white', 6, 0.8));
            vanish(B, true);
          } else yield DASH;
          yield NEXT - DASH - (T - NEXT);
          last = next;
        }
        vanish(B, false);
        go(B);
      },
    },
    // 床をふみ鳴らし、氷のとげを、6つの向きへ走らせる。次は、すき間の向きへ
    rake: {
      w: 3,
      when: d => d < 12,
      *run(B) {
        const o = { ...loc(B) },
          a = rnd(60);
        hold(B);
        for (let k = 0; k < 2 + (B.phase > 1 ? 1 : 0); k++) {
          anim(B, k ? 'lunge' : 'roar');
          for (let i = 0; i < 6; i++) {
            const d = rotY(EAST, a + i * 60 + (k % 2) * 30),
              len = Math.min(13, reach(B, o, d) - 1);
            line(B, add(o, d, 0.6), d, len, 1.1, 24, 1.8, { ...ICE, vol: i ? 0 : 0.7, up: 0.5, kb: 0.3 });
            for (let q = 2; q < len; q += 3.2) prop(B, 'spike', add(o, d, q), { at: 24, stay: 8, size: 0.75 });
          }
          yield 21;
        }
        yield 14;
        go(B);
      },
    },
    pack: {
      w: 3,
      when: (d, B) => B.phase > 0,
      *run(B) {
        hold(B);
        yield* pack(B, 5 + B.phase * 2);
        yield 16;
        go(B);
      },
    },
  },
};

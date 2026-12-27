// 氷狼フェンリス。群れを率いる狼の、速さと吹雪で攻める。降らせた氷の柱は、しばらく残る。
//   よけ方は、突進を横へかわすこと。氷の柱は、突進をぶつけさせることも、吹雪をさえぎることもできる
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
  clampV,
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
  summon,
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
  line(B, o, d, len, 1.6, 19, 1.8, { fx: 'cyan', kb: 1.1, dust: 'snow' });
  yield 17;
  yield* slide(B, d, wall ? Math.max(0, len - 1) : len, 6, l => fx.trail(up(l, 1), 'cyan', 1, 0.3));
  if (wall && !wall.over) {
    wall.shatter();
    shake(loc(B), 0.4);
    voice(B, 1, 1.5);
    return true;
  }
  // 段階2からは、走った跡にとげが突き出る
  if (B.phase) {
    for (let q = 1.2; q < len; q += 2.3) prop(B, 'spike', add(o, d, q), { at: 22, stay: 8, size: 0.6 });
    line(B, o, d, len, 1.3, 22, 1.3, { ...ICE, vol: 0.5, up: 0.4, kb: 0.2 });
  }
  return false;
}
/** 群れの幻。向きを変えながら、1頭ずつ走りぬける */
function* pack(B, n) {
  anim(B, 'roar');
  for (let i = 0; i < n; i++) {
    const d = rotY(EAST, rnd(360)),
      { o, len } = across(B, add(tgt(B, i % 2)?.location ?? B.A, rotY(d, 90), rnd(-1.4, 1.4)), d);
    if (i % 2 === 0) snd('mob.wolf.growl', o, 1, 0.9);
    prop(B, 'wolf', o, { at: 21, d, len });
    track(B, o, d, len, 1.2, 21, 1.25, 1.3, { ...ICE, kb: 0.9, vol: 0.25 });
    yield 10;
  }
}
export const fenris = {
  gap: [18, 12, 6],
  intro: ['グルル……人ノ、ニオイ……。', '寒イ……ドウシテ、コンナニ……。'],
  tip: '突進は氷の柱にぶつけよう。吹雪は柱の陰でしのげる',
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
        summon(B, 'frost_wolf', 2, { max: 3 });
        yield 14;
        yield* pack(B, 6);
        yield 24;
        yield* tired(B, 36);
        go(B);
      },
    },
    {
      at: 0.3,
      *run(B) {
        say(B, '吹雪ヨ……スベテヲ隠セ!');
        hold(B);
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
        yield* tired(B, 70);
        go(B);
      },
    },
  ],
  moves: {
    dash: {
      w: 5,
      when: () => true,
      *run(B) {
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
          const t = i % 2 ? null : tgt(B, i % 4);
          icicle(B, t?.location ?? spot(B), 1.9, 19, 1.15, !!t);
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
        const o = { ...loc(B) };
        hold(B);
        anim(B, 'roar');
        snd('mob.wolf.growl', o, 1, 0.6);
        // 遠吠えのひびきで、立っている氷の柱も砕ける
        for (const s of pillars(B)) circle(B, s.l, 3, 30, 1.5, { ...ICE, then: s.shatter });
        const inn = Math.random() < 0.5;
        if (inn) circle(B, o, 6, 32, 2, ICE);
        else ring(B, o, 4, 14, 32, 2, ICE);
        if (B.phase) {
          yield 25;
          if (inn) ring(B, o, 6, 14, 26, 1.9, ICE);
          else circle(B, o, 5, 26, 1.9, ICE);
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
          circle(B, l, 3.4, 26, 1.9, { ...ICE, kb: 1.2, up: 0.4, then: () => shake(l, 0.3) });
          yield 11;
          yield* leap(B, l, 15, 3.6);
          // 段階2からは、降りたまわりに、とげの輪が突き出る。すぐそばは安全
          if (B.phase) {
            for (let k = 0; k < 8; k++)
              prop(B, 'spike', add(l, rotY(EAST, k * 45), 4.9), { at: 18, stay: 8, size: 0.75 });
            ring(B, l, 3.6, 6.2, 18, 1.3, { ...ICE, vol: 0.5 });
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
          cone(B, rotY(d, a * s), 10, 60, 24 + i * 10, 1.6, {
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
        hold(B);
        for (let i = 0; i < 3; i++) {
          const t = tgt(B);
          if (!t) break;
          const d = dirTo(loc(B), t.location);
          face(B, t.location);
          anim(B, 'swing');
          cone(B, d, 5.2, 100, 16, 1.2, { fx: 'cyan', kb: 0.3 });
          yield 17;
        }
        // 段階2からは、斬りつけたあと、間合いをとる
        const t = B.phase && tgt(B);
        if (t) yield* leap(B, add(loc(B), dirTo(t.location, loc(B)), 7), 10, 1.6);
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

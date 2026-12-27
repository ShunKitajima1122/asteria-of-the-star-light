// 氷狼フェンリス
import {
  loc,
  anim,
  hold,
  go,
  fl,
  tgt,
  face,
  spot,
  circle,
  line,
  cone,
  ring,
  slide,
  summon,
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
const ICE = { color: 'cyan', fx: 'cyan', dust: 'snow', snd: 'random.glass', pitch2: 0.8 };
export const fenris = {
  gap: [26, 18, 12],
  intro: ['グルル……人ノ、ニオイ……。', '寒イ……ドウシテ、コンナニ……。'],
  tip: '突進は横へ。遠吠えは光る範囲の外へ',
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
        go(B);
      },
    },
    {
      at: 0.3,
      *run(B) {
        say(B, '吹雪ヨ……スベテヲ隠セ!');
        hold(B);
        anim(B, 'roar');
        snd('mob.wolf.growl', loc(B), 1, 0.4);
        shake(loc(B), 0.5, 1);
        for (let i = 0; i < 14; i++) {
          circle(B, i % 3 ? spot(B) : (tgt(B)?.location ?? spot(B)), 2.2, 20, 1.2, ICE);
          yield 4;
        }
        yield 16;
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
          const o = { ...loc(B) },
            d = dirTo(o, t.location),
            L = Math.min(15, hd(o, t.location) + 5);
          face(B, t.location);
          anim(B, 'lunge');
          line(B, o, d, L, 1.7, 14, 1.35, { fx: 'cyan', kb: 1.1, dust: 'snow' });
          yield 12;
          yield* slide(B, d, L, 6, l => fx.trail(up(l, 1), 'cyan', 1, 0.3));
          yield 5;
        }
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
        const inn = Math.random() < 0.5;
        if (inn) {
          circle(B, o, 7, 28, 1.6, ICE);
          if (B.phase) {
            yield 22;
            ring(B, o, 7, 14, 22, 1.5, ICE);
          }
        } else {
          ring(B, o, 4, 14, 28, 1.6, ICE);
          if (B.phase) {
            yield 22;
            circle(B, o, 5, 22, 1.5, ICE);
          }
        }
        yield 38;
        go(B);
      },
    },
    icicle: {
      w: 3,
      when: () => true,
      *run(B) {
        hold(B);
        anim(B, 'roar');
        snd('random.glass', loc(B), 1, 0.6);
        for (let i = 0; i < 8 + B.phase * 3; i++) {
          const l = i % 2 ? spot(B) : (tgt(B)?.location ?? spot(B));
          fx.fall(fl(B, l), 'cyan', 10, 0.5, 0.9);
          circle(B, l, 1.9, 19, 1.1, ICE);
          yield 5;
        }
        yield 12;
        go(B);
      },
    },
    breath: {
      w: 3,
      when: d => d < 10,
      *run(B) {
        const t = tgt(B);
        if (!t) return;
        const d = dirTo(loc(B), t.location);
        hold(B);
        face(B, t.location);
        anim(B, 'breath');
        snd('mob.wolf.growl', loc(B), 1, 0.8);
        cone(B, d, 10, 60, 20, 1.2, {
          ...ICE,
          each: p => p.addEffect('slowness', 50, { amplifier: 1, showParticles: false }),
        });
        yield 20;
        for (let i = 0; i < 4; i++) {
          for (let q = 2; q < 10; q += 2)
            fx.burst('snow', up(add(loc(B), rotY(d, rnd(-22, 22)), q), 1), 'white', 6, q * 0.2);
          yield 4;
        }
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
          cone(B, d, 5.5, 100, 11, 0.95, { fx: 'cyan', kb: 0.3 });
          yield 13;
        }
        go(B);
      },
    },
  },
};

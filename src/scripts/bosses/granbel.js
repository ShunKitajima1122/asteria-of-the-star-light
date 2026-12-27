// 樹王グランベル
import {
  loc,
  anim,
  hold,
  go,
  voice,
  inA,
  tgt,
  face,
  circle,
  cone,
  ring,
  wave,
  fan,
  summon,
  say,
  shake,
  snd,
  dirTo,
  add,
} from './common.js';
export const granbel = {
  gap: [36, 24, 18],
  intro: ['……夜ガ来ル……。', 'コノ森ハ……ワタサヌ。'],
  tip: '赤い円が光ったら、すぐ外へ',
  phases: [
    {
      at: 0.6,
      *run(B) {
        say(B, '根ヨ……森ノ道ヲ閉ザセ!');
        hold(B);
        anim(B, 'roar');
        voice(B, 1, 0.7);
        shake(loc(B), 0.4, 0.8);
        yield 20;
        summon(B, 'mushroom', 2, { max: 3 });
        wave(B, loc(B), B.A.r, 1.1, { color: 'brown' });
        yield 24;
        go(B);
      },
    },
    {
      at: 0.3,
      *run(B) {
        say(B, 'アア……ソノ灯ハ……。');
        hold(B);
        anim(B, 'roar');
        voice(B, 1, 0.6);
        yield 16;
        for (let i = 0; i < 3; i++) {
          wave(B, loc(B), B.A.r, 1, { color: 'green' });
          shake(loc(B), 0.3, 0.4);
          yield 22;
        }
        go(B);
      },
    },
  ],
  moves: {
    slam: {
      w: 4,
      when: d => d < 7,
      *run(B) {
        const t = tgt(B);
        if (!t) return;
        const o = loc(B),
          d = dirTo(o, t.location),
          l = add(o, d, 3);
        hold(B);
        face(B, t.location);
        anim(B, 'slam');
        circle(B, l, 4, 22, 1.55, {
          kb: 1.3,
          up: 0.45,
          fx: 'brown',
          then: () => {
            shake(l, 0.4);
            if (B.phase) wave(B, l, 9, 0.8, { color: 'brown' });
          },
        });
        yield 34;
        go(B);
      },
    },
    sweep: {
      w: 3,
      when: d => d < 6,
      *run(B) {
        const t = tgt(B);
        if (!t) return;
        const d = dirTo(loc(B), t.location);
        hold(B);
        face(B, t.location);
        anim(B, 'swing');
        cone(B, d, 7, 130, 18, 1.3, { kb: 1.6, fx: 'green' });
        yield 28;
        go(B);
      },
    },
    roots: {
      w: 4,
      when: d => d > 3,
      *run(B) {
        hold(B);
        anim(B, 'cast');
        snd('dig.wood', loc(B), 1, 0.5);
        for (let i = 0; i < 3 + B.phase; i++) {
          for (const p of inA(B))
            circle(B, p.location, 2.1, 18, 1.15, {
              fx: 'brown',
              dust: 'leaves',
              snd: 'dig.roots',
              vol: 1,
              up: 0.5,
              kb: 0.2,
            });
          yield 13;
        }
        yield 12;
        go(B);
      },
    },
    seeds: {
      w: 2,
      when: d => d > 5,
      *run(B) {
        hold(B);
        anim(B, 'cast');
        yield 8;
        for (let i = 0; i < 2 + B.phase; i++) {
          const t = tgt(B, true);
          if (!t) break;
          face(B, t.location);
          fan(B, t, 5, 56, { color: 'green', speed: 0.5, mult: 0.75 });
          snd('mob.slime.squish', loc(B), 1, 0.6);
          yield 14;
        }
        go(B);
      },
    },
    thorns: {
      w: 2,
      when: (d, B) => B.phase > 0,
      *run(B) {
        const o = { ...loc(B) };
        hold(B);
        anim(B, 'cast');
        circle(B, o, 4.5, 24, 1.3, { fx: 'green', dust: 'leaves' });
        yield 16;
        ring(B, o, 5, 9, 24, 1.3, { fx: 'green' });
        yield 34;
        go(B);
      },
    },
  },
};

// 砂皇アヌビル
import {
  loc,
  anim,
  hold,
  go,
  pose,
  voice,
  inA,
  tgt,
  face,
  spot,
  circle,
  line,
  ring,
  fan,
  blink,
  summon,
  say,
  clampV,
  shake,
  fx,
  snd,
  rnd,
  dirTo,
  rotY,
  up,
} from './common.js';
export const anubir = {
  gap: [32, 22, 16],
  intro: ['誰ぞ。余の眠りを破るのは。', '小さき灯よ、砂に還れ。'],
  tip: '砂の柱が立つ場所から離れよう',
  phases: [
    {
      at: 0.6,
      *run(B) {
        say(B, '目覚めよ、わが兵よ!');
        hold(B);
        anim(B, 'roar');
        voice(B, 1, 0.8);
        yield 14;
        summon(B, 'mummy', 2, { max: 3 });
        yield 18;
        go(B);
      },
    },
    {
      at: 0.3,
      *run(B) {
        say(B, 'わが都は、まだ滅びておらぬ!');
        hold(B);
        anim(B, 'roar');
        shake(loc(B), 0.4, 0.8);
        yield 12;
        for (let i = 0; i < 2; i++) {
          const o = { ...loc(B) };
          circle(B, o, 5, 22, 1.5, { fx: 'sand' });
          yield 20;
          ring(B, o, 5, 11, 22, 1.4, { fx: 'sand' });
          yield 26;
        }
        go(B);
      },
    },
  ],
  moves: {
    thrust: {
      w: 4,
      when: d => d < 12,
      *run(B) {
        hold(B);
        for (let i = 0; i < 2 + B.phase; i++) {
          const t = tgt(B);
          if (!t) break;
          const o = { ...loc(B) },
            d = dirTo(o, t.location);
          face(B, t.location);
          anim(B, 'thrust');
          line(B, o, d, 13, 1.3, 16, 1.3, { fx: 'sand' });
          yield 20;
        }
        go(B);
      },
    },
    cross: {
      w: 3,
      when: () => true,
      *run(B) {
        hold(B);
        anim(B, 'cast');
        const o = { ...loc(B) },
          a = rnd(90);
        for (let k = 0; k < 2 + (B.phase > 1 ? 1 : 0); k++) {
          for (let i = 0; i < 4; i++)
            line(B, o, rotY({ x: 1, z: 0 }, a + i * 90 + k * 45), 16, 1.5, 24, 1.35, {
              fx: 'sand',
              snd: 'random.explode',
              vol: 0.35,
            });
          snd('mob.husk.ambient', o, 0.6, 0.5);
          yield 24;
        }
        yield 10;
        go(B);
      },
    },
    curse: {
      w: 3,
      when: () => true,
      *run(B) {
        hold(B);
        anim(B, 'cast');
        snd('mob.evocation_illager.prepare_attack', loc(B), 1, 0.8);
        for (let i = 0; i < 3; i++) {
          for (const p of inA(B))
            circle(B, p.location, 2.5, 22, 1.25, {
              color: 'purple',
              snd: 'mob.evocation_illager.cast_spell',
              kb: 0.2,
            });
          for (let j = 0; j < 2 + B.phase; j++) circle(B, spot(B), 2.5, 22, 1.25, { color: 'purple', boom: 0 });
          yield 15;
        }
        yield 12;
        go(B);
      },
    },
    orbs: {
      w: 3,
      when: d => d > 4,
      *run(B) {
        hold(B);
        anim(B, 'cast');
        yield 8;
        for (let i = 0; i < 2 + B.phase; i++) {
          const t = tgt(B, i % 2);
          if (!t) break;
          face(B, t.location);
          fan(B, t, i % 2 ? 6 : 5, 70, { color: 'gold', speed: 0.6, mult: 0.8 });
          snd('mob.blaze.shoot', loc(B), 0.6, 0.8);
          yield 13;
        }
        go(B);
      },
    },
    dive: {
      w: 3,
      when: (d, B) => d > 6 || B.phase > 0,
      *run(B) {
        const t = tgt(B, true);
        if (!t) return;
        hold(B);
        fx.burst('smoke', up(loc(B), 1), 'sand', 20, 1.2);
        snd('dig.sand', loc(B), 1, 0.6);
        yield 6;
        const l = clampV(B, t.location);
        circle(B, l, 4, 20, 1.6, { fx: 'sand', kb: 1.2, up: 0.5 });
        pose(B, 1);
        yield 17;
        blink(B, l, 'gold');
        pose(B, 0);
        anim(B, 'slam');
        shake(l, 0.35);
        yield 16;
        go(B);
      },
    },
  },
};

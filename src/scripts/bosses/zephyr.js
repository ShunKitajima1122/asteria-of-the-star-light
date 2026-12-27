// 常夜の騎士ゼフィル
import {
  loc,
  anim,
  hold,
  go,
  tgt,
  face,
  circle,
  line,
  cone,
  wave,
  fan,
  burst,
  slide,
  blink,
  say,
  clampV,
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
export const zephyr = {
  gap: [24, 16, 11],
  intro: [
    '……懐かしいな。その灯の色は。',
    '私は捨てた。守るものを、すべて失ってな。',
    '見せてみろ。お前の灯で、夜が明けるか。',
  ],
  tip: '三段斬りの直後が反撃のチャンス',
  phases: [
    {
      at: 0.6,
      *run(B) {
        say(B, 'まだだ。私にも、そこまではできた。');
        hold(B);
        anim(B, 'cast');
        yield 12;
        for (let i = 0; i < 2; i++) {
          const o = { ...loc(B) };
          for (let k = 0; k < 6; k++)
            line(B, o, rotY({ x: 1, z: 0 }, k * 60 + i * 30), 18, 1.1, 22, 1.3, { color: 'purple', vol: 0.3 });
          yield 22;
        }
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
        burst(B, 16, 0, { color: 'purple', speed: 0.45 });
        yield 12;
        burst(B, 16, 0.2, { color: 'purple', speed: 0.45 });
        yield 14;
        go(B);
      },
    },
  ],
  moves: {
    combo: {
      w: 5,
      when: d => d < 7,
      *run(B) {
        hold(B);
        for (let i = 0; i < 3; i++) {
          const t = tgt(B);
          if (!t) break;
          const d = dirTo(loc(B), t.location);
          face(B, t.location);
          anim(B, i === 2 ? 'slam' : 'swing');
          if (i < 2) {
            cone(B, d, 5.5, 110, 12, 1, { kb: 0.2 });
            yield 13;
          } else {
            circle(B, add(loc(B), d, 2.6), 4, 21, 1.6, { kb: 1.3, color: 'red', fx: 'purple' });
            yield 22;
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
          line(B, o, d, L, 1.3, 14, 1.5, { fx: 'purple', kb: 1 });
          yield 13;
          yield* slide(B, d, L, 5, l => fx.slash(up(l, 1.2), 'purple', 1.6));
          yield 7;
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
          fan(B, t, 3 + (i === 2 ? 4 : 0), i === 2 ? 90 : 36, { color: 'purple', speed: 0.8, mult: 0.85, size: 0.4 });
          snd('item.trident.throw', loc(B), 1, 1.2);
          yield 13;
        }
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
        anim(B, 'cast');
        yield 8;
        const l = clampV(B, t.location);
        circle(B, l, 5, 21, 1.8, { fx: 'purple', kb: 1.2, up: 0.5 });
        for (let i = 0; i < 4; i++) fx.fall(add(l, rotY({ x: 1, z: 0 }, i * 90), 2), 'purple', 10, 0.4, 1);
        yield 19;
        blink(B, l);
        anim(B, 'slam');
        wave(B, l, 12, 0.9, { color: 'purple' });
        yield 26;
        go(B);
      },
    },
    step: {
      w: 2,
      when: (d, B) => B.phase > 0,
      *run(B) {
        hold(B);
        for (let i = 0; i < 3; i++) {
          const t = tgt(B);
          if (!t) break;
          const v = rotY({ x: 1, z: 0 }, rnd(360));
          blink(B, add(t.location, v, 3));
          const d = dirTo(loc(B), t.location);
          face(B, t.location);
          anim(B, 'swing');
          cone(B, d, 5, 90, 12, 1.1, { kb: 0.5 });
          yield 18;
        }
        go(B);
      },
    },
  },
};

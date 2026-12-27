// 炎竜ヴォルガ
import {
  loc,
  anim,
  hold,
  go,
  pose,
  voice,
  fl,
  tgt,
  face,
  circle,
  cone,
  wave,
  fan,
  summon,
  say,
  clampV,
  pool,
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
export const volga = {
  gap: [34, 24, 16],
  intro: ['グオオオオ……!', '灰ニナレ……何モカモ!'],
  tip: '炎を避け、衝撃波は跳び越そう',
  phases: [
    {
      at: 0.6,
      *run(B) {
        hold(B);
        anim(B, 'roar');
        voice(B, 1, 0.8);
        shake(loc(B), 0.6, 1);
        say(B, '燃エロ……モット、燃エロ!');
        yield 20;
        yield* erupt(B, 3);
        go(B);
      },
    },
    {
      at: 0.3,
      *run(B) {
        hold(B);
        anim(B, 'roar');
        voice(B, 1, 0.6);
        shake(loc(B), 0.7, 1.2);
        say(B, '星灯ニ……触レルナ!');
        yield 18;
        summon(B, 'salamander', 2, { max: 2 });
        yield* erupt(B, 4);
        go(B);
      },
    },
  ],
  moves: {
    breath: {
      w: 4,
      when: d => d < 15,
      *run(B) {
        const t = tgt(B);
        if (!t) return;
        const d = dirTo(loc(B), t.location);
        hold(B);
        face(B, t.location);
        anim(B, 'breath');
        voice(B, 0.8, 1.2);
        cone(B, d, 14, 55, 24, 1.3, { fx: 'orange', kb: 0.4 });
        yield 24;
        for (let i = 0; i < 5; i++) {
          for (let q = 2; q < 14; q += 2.4)
            fx.burst('flames', up(add(loc(B), rotY(d, rnd(-20, 20)), q), 0.8), 'orange', 5, q * 0.16);
          if (i % 2 === 0) snd('mob.ghast.fireball', loc(B), 0.6, 0.7);
          yield 4;
        }
        for (const q of [5, 9, 13].slice(0, 1 + B.phase)) pool(B, add(loc(B), d, q), 2.4);
        go(B);
      },
    },
    fireball: {
      w: 4,
      when: d => d > 4,
      *run(B) {
        hold(B);
        anim(B, 'cast');
        yield 6;
        for (let i = 0; i < 3 + B.phase; i++) {
          const t = tgt(B, i % 2);
          if (!t) break;
          face(B, t.location);
          fan(B, t, 1, 0, {
            color: 'orange',
            size: 0.7,
            r: 0.6,
            speed: 0.62,
            homing: 0.035,
            target: t,
            mult: 1.1,
            onEnd: l => {
              const g = fl(B, l);
              fx.wave(g, 3.2, 'orange', 0.4);
              fx.burst('flames', up(g, 0.5), 'orange', 16, 1);
              snd('random.explode', g, 0.6, 1.2);
              if (B.phase) pool(B, g, 1.8);
            },
          });
          snd('mob.ghast.fireball', loc(B), 1, 0.7);
          yield 13;
        }
        go(B);
      },
    },
    tail: {
      w: 4,
      when: d => d < 7,
      *run(B) {
        const o = { ...loc(B) };
        hold(B);
        anim(B, 'swing');
        circle(B, o, 6, 20, 1.45, { fx: 'orange', kb: 1.6 });
        yield 20;
        if (B.phase) wave(B, o, B.A.r, 1, { color: 'orange' });
        yield 14;
        go(B);
      },
    },
    dive: {
      w: 3,
      when: () => true,
      *run(B) {
        const t = tgt(B, true);
        if (!t) return;
        hold(B);
        anim(B, 'roar');
        pose(B, 1);
        snd('mob.enderdragon.flap', loc(B), 1, 0.7);
        yield 12;
        const l = clampV(B, t.location);
        B.air = true;
        const o = { ...loc(B) };
        for (let i = 1; i <= 8; i++) {
          B.f.e.teleport({ x: o.x, y: B.y + i * 1.1, z: o.z });
          yield 1;
        }
        circle(B, l, 6.5, 26, 1.9, { fx: 'orange', kb: 1.4, up: 0.5 });
        snd('mob.enderdragon.flap', l, 1, 0.5);
        for (let i = 1; i <= 26; i++) {
          const k = i / 26,
            h = i < 18 ? 8.8 : 8.8 * (1 - (i - 18) / 8);
          B.f.e.teleport({
            x: o.x + (l.x - o.x) * Math.min(1, k * 1.4),
            y: B.y + h,
            z: o.z + (l.z - o.z) * Math.min(1, k * 1.4),
          });
          yield 1;
        }
        B.air = false;
        pose(B, 0);
        shake(l, 0.6, 0.6);
        wave(B, l, B.A.r + 4, 1.1, { color: 'orange' });
        if (B.phase > 1) {
          yield 14;
          wave(B, l, B.A.r + 4, 1.1, { color: 'orange' });
        }
        yield 22;
        go(B);
      },
    },
    erupt: {
      w: 2,
      when: (d, B) => B.phase > 0,
      *run(B) {
        hold(B);
        anim(B, 'cast');
        yield* erupt(B, 2);
        go(B);
      },
    },
  },
};
/** 火口の噴火: 市松もように順番に噴き上がる */
function* erupt(B, n) {
  for (let k = 0; k < n; k++) {
    snd('random.fizz', loc(B), 1, 0.5);
    const S = 5.4;
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++) {
        if ((i + j + k) % 2) continue;
        const l = { x: B.A.x + i * S, y: B.y, z: B.A.z + j * S };
        if (hd(l, B.A) > B.A.r - 0.5) continue;
        circle(B, l, 2.5, 26, 1.4, {
          fx: 'orange',
          dust: 'flames',
          vol: 0.18,
          up: 0.6,
          kb: 0.2,
          then: () => fx.beam(l, 'orange', 4, 1.6, 0.5),
        });
      }
    yield 30;
  }
}

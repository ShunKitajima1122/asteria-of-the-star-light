// 炎竜ヴォルガ。空と火口を使う。飛びながら吐く火、火山弾、噴き上がる床。
//   よけ方は、衝撃波を跳び越し、燃える床と噴火のすき間へ走ること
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
  clampV,
  across,
  prop,
  circle,
  track,
  cone,
  ring,
  wave,
  fan,
  leap,
  pull,
  summon,
  tired,
  say,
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
const FIRE = { fx: 'orange', dust: 'flames', kb: 0.3 },
  /** 飛ぶ高さ */
  SKY = 8.5;
/** 近くに人がいる所だけ、溶岩を噴き上げて見せる */
const spout = (B, l, at, size) => {
  if (inA(B).some(p => hd(p.location, l) < 13)) prop(B, 'lava', l, { at, stay: 9, size });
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
        spout(B, l, 26, 1);
        circle(B, l, 2.5, 26, 2.1, { ...FIRE, vol: 0.18, up: 0.6 });
      }
    yield 30;
  }
}
/** 床のひび割れ: まん中から広がる扇が、1つおきに噴き上がる。次は、残りの番 */
function* crack(B, n) {
  const a = rnd(90);
  for (let k = 0; k < n; k++) {
    const t = k ? 32 : 36;
    snd('mob.irongolem.crack', B.A, 1, 0.5);
    snd('random.fizz', B.A, 0.8, 0.6);
    for (let i = 0; i < 4; i++) {
      const d = rotY(EAST, a + i * 90 + (k % 2) * 45);
      cone(B, d, 18, 45, t, 2.1, {
        ...FIRE,
        at: B.A,
        blow: 'flames',
        snd: 'random.explode',
        vol: i ? 0 : 0.8,
        up: 0.6,
      });
      for (const q of [4.5, 9, 13.5]) spout(B, add(fl(B, B.A), d, q), t, 0.8 + q * 0.04);
    }
    yield t - 1;
  }
}
/** 舞い上がる */
function* rise(B) {
  hold(B);
  anim(B, 'roar');
  pose(B, 1);
  snd('mob.enderdragon.flap', loc(B), 1, 0.7);
  yield 12;
  B.air = true;
  const o = { ...loc(B) };
  for (let i = 1; i <= 8; i++) {
    B.f.e.teleport({ x: o.x, y: B.y + (i / 8) * SKY, z: o.z });
    yield 1;
  }
}
/** 空を、n ティックで場所 l の上まで飛ぶ。each は、通った所ごとに呼ぶ */
function* fly(B, l, n, each) {
  const o = { ...loc(B) },
    x = dirTo(o, l),
    y = (Math.atan2(-x.x, x.z) * 180) / Math.PI;
  for (let i = 1; i <= n; i++) {
    const k = i / n,
      q = { x: o.x + (l.x - o.x) * k, y: B.y + SKY, z: o.z + (l.z - o.z) * k };
    B.f.e.teleport(q, { rotation: { x: 0, y } });
    if (i % 10 === 1) snd('mob.enderdragon.flap', q, 0.9, 0.8);
    each?.(q, i);
    yield 1;
  }
}
/** 降りる */
function* land(B) {
  const l = clampA(B, fl(B, loc(B)), 5),
    o = { ...loc(B) };
  for (let i = 1; i <= 9; i++) {
    const k = i / 9;
    B.f.e.teleport({ x: o.x + (l.x - o.x) * k, y: B.y + SKY * (1 - k), z: o.z + (l.z - o.z) * k });
    yield 1;
  }
  B.air = false;
  pose(B, 0);
  shake(l, 0.3);
}
/** 舞台の端から端まで、火を吐きながら飛ぶ。通った跡は、しばらく燃える */
function* strafe(B) {
  const t = tgt(B, true);
  if (!t) return;
  const d = rotY(EAST, rnd(360)),
    { o, len } = across(B, t.location, d),
    T = 36,
    V = 0.9;
  track(B, o, d, len, 2.2, T, V, 2.2, { ...FIRE, snd: 'mob.ghast.fireball', vol: 0.6 });
  act(B, 'breath', T);
  yield* fly(B, o, T - 6);
  voice(B, 1, 1.2);
  face(B, add(o, d, 5));
  yield 6;
  const n = Math.round(len / V);
  yield* fly(B, add(o, d, len), n, (q, i) => {
    const g = add(fl(B, q), d, 1.5);
    fx.burst('flames', up(g, 1 + (i % 3)), 'orange', 6, 0.8);
    if (i % 5 === 1) pool(B, clampA(B, g, 1), 2, 70);
  });
}
export const volga = {
  gap: [24, 16, 9],
  intro: ['グオオオオ……!', '灰ニナレ……何モカモ!'],
  tip: '衝撃波は跳び越し、炎はすき間へ走ろう',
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
        yield* crack(B, 4);
        yield* tired(B, 44);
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
        yield* rise(B);
        yield* strafe(B);
        yield* strafe(B);
        yield* land(B);
        yield* crack(B, 4);
        yield* tired(B, 60);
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
        const o = { ...loc(B) },
          d = dirTo(o, t.location),
          s = Math.random() < 0.5 ? 1 : -1,
          // 段階2からは、首を振って、端から端まで焼きはらう
          l = B.phase ? [-60, -30, 0, 30, 60] : [0];
        hold(B);
        face(B, t.location);
        act(B, 'breath', 28);
        voice(B, 0.8, 1.2);
        l.forEach((a, i) =>
          cone(B, rotY(d, a * s), 14, B.phase ? 34 : 55, 28 + i * 8, 2, {
            ...FIRE,
            blow: 'flames',
            snd: 'mob.ghast.fireball',
            vol: 0.7,
            kb: 0.4,
          }),
        );
        yield 28;
        for (const a of l) {
          face(B, add(o, rotY(d, a * s), 5));
          yield B.phase ? 8 : 16;
        }
        for (const q of [5, 9, 13].slice(0, 1 + B.phase)) pool(B, add(o, d, q), 2.4);
        go(B);
      },
    },
    fireball: {
      w: 3,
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
            mult: 1.6,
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
    meteors: {
      w: 3,
      when: () => true,
      *run(B) {
        hold(B);
        anim(B, 'roar');
        voice(B, 1, 0.7);
        shake(loc(B), 0.3, 1.4);
        for (let i = 0; i < 7 + B.phase * 3; i++) {
          const l = { ...(i % 2 ? spot(B) : (tgt(B, i % 4)?.location ?? spot(B))) },
            // 段階2からは、4つに1つが床に残り、あとから破裂する
            keep = B.phase > 0 && i % 4 === 1;
          prop(B, 'rock', l, { at: 28, stay: keep ? 44 : 4, size: 0.85 });
          circle(B, l, 2.4, 28, 1.5, {
            ...FIRE,
            vol: 0.4,
            up: 0.4,
            then: () => keep && circle(B, l, 3.4, 44, 2, { ...FIRE, up: 0.5 }),
          });
          yield 5;
        }
        yield 18;
        go(B);
      },
    },
    tail: {
      w: 4,
      when: d => d < 7,
      *run(B) {
        const o = { ...loc(B) };
        hold(B);
        act(B, 'swing', 25);
        circle(B, o, 6, 25, 2.2, { fx: 'orange', kb: 1.6 });
        yield 25;
        for (let i = 0; i < 1 + B.phase; i++) {
          wave(B, o, B.A.r + 2, 1.5, { color: 'orange' });
          yield 13;
        }
        yield 4;
        go(B);
      },
    },
    strafe: {
      w: 3,
      when: () => true,
      *run(B) {
        yield* rise(B);
        for (let i = 0; i < (B.phase > 1 ? 2 : 1); i++) yield* strafe(B);
        yield* land(B);
        // 降りた所は、剣で攻めるチャンス
        yield 30;
        go(B);
      },
    },
    dive: {
      w: 3,
      when: () => true,
      *run(B) {
        const t = tgt(B, true);
        if (!t) return;
        yield* rise(B);
        const l = clampV(B, t.location),
          o = { ...loc(B) },
          T = 34;
        circle(B, l, 5.6, T, 2.6, { fx: 'orange', kb: 1.4, up: 0.5 });
        snd('mob.enderdragon.flap', l, 1, 0.5);
        for (let i = 1; i <= T; i++) {
          const k = Math.min(1, (i / T) * 1.4);
          B.f.e.teleport({
            x: o.x + (l.x - o.x) * k,
            y: B.y + (i < T - 8 ? SKY : (SKY * (T - i)) / 8),
            z: o.z + (l.z - o.z) * k,
          });
          yield 1;
        }
        B.air = false;
        pose(B, 0);
        shake(l, 0.6, 0.6);
        wave(B, l, B.A.r + 4, 1.6, { color: 'orange' });
        if (B.phase > 1) {
          yield 14;
          wave(B, l, B.A.r + 4, 1.6, { color: 'orange' });
        }
        // 床に突っこんだので、しばらく動けない
        yield 6;
        yield* tired(B, 36, 1.2);
        go(B);
      },
    },
    gust: {
      w: 2,
      when: () => true,
      *run(B) {
        hold(B);
        anim(B, 'roar');
        pose(B, 1);
        yield* leap(B, B.A, 16, 3);
        // 羽ばたきで、燃えるふちへ押しのける。まん中へ走り続ければ、耐えられる
        const T = 60,
          c = { ...B.A };
        ring(B, c, 12, 18.5, T, 2.3, { ...FIRE, snd: 'mob.ghast.fireball' });
        pull(B, c, 20, T - 4, -0.35);
        for (let i = 0; i < T; i += 10) {
          fx.wave(fl(B, c), 16, 'white', 0.7);
          fx.burst('smoke', up(c, 0.6), 'gray', 16, 4);
          snd('mob.enderdragon.flap', loc(B), 1, 0.6 + (i / T) * 0.3);
          yield 10;
        }
        for (let k = 0; k < 14; k++) fx.burst('flames', up(add(c, rotY(EAST, k * 25.7), 14), 0.8), 'orange', 8, 1.6);
        pose(B, 0);
        yield 18;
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

// 炎竜ヴォルガ。空と火口を使う。飛びながら吐く火、降りそそぐ噴石、溶岩に変わる床。
//   ふちが溶岩に変わるたびに、足場は狭くなる。よけ方は、衝撃波を跳び越し、溶岩と噴火のすき間へ走ること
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
  gapFor,
  falling,
  clampA,
  edge,
  across,
  prop,
  props,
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
  alarm,
  say,
  pool,
  shake,
  alive,
  later,
  script,
  fx,
  snd,
  now,
  rnd,
  hd,
  dirTo,
  rotY,
  add,
  up,
} from './common.js';
import { lake, shrink } from './lava.js';
import { LAVA } from '../data/scenery.js';
const FIRE = { fx: 'orange', dust: 'flames', kb: 0.3 },
  /** 段階ごとの、噴石が降りそそぐ間(ティック) */
  RAIN = [40, 18, 12],
  /** 飛ぶ高さ */
  SKY = 8.5;
/** 近くに人がいる所だけ、溶岩を噴き上げて見せる */
const spout = (B, l, at, size) => {
  if (inA(B).some(p => hd(p.location, l) < 13)) prop(B, 'lava', l, { at, stay: 9, size });
};
/** 噴石を1つ落とす。at は、ねらう場所。big は、落ちた跡が燃える大岩。keep なら床に残り、あとから破裂する */
function rock(B, { at = null, big = false, keep = false } = {}) {
  const [r, t, m] = big ? [3.6, 38, 2.6] : [2.4, 26, 1.7],
    p = at && !B.apart && clampA(B, fl(B, at), 1),
    // もう同じ所をねらっているときは、べつの所へ落とす
    l = p && B.falls.every(o => o.t < now() || hd(o.l, p) > 2) ? p : gapFor(B, r);
  if (!l) return;
  falling(B, l, r, t + (keep ? 44 : 0));
  prop(B, 'rock', l, { at: t, stay: keep ? 44 : 4, size: big ? 1.4 : 0.85 });
  circle(B, l, r, t, m, {
    ...FIRE,
    vol: big ? 0.7 : 0.4,
    up: 0.4,
    then: () => {
      if (big) pool(B, l, r - 1, 80);
      if (keep) circle(B, l, 3.4, 44, 2.3, { ...FIRE, up: 0.5 });
    },
  });
}
/** 人をねらって、噴石を落とす。lead なら、走っていく先へ。同じ向きへ走り続けるだけでは、よけられないように */
function snipe(B, lead, o) {
  const t = tgt(B, rnd() < 0.5);
  if (!t) return;
  const a = { ...t.location };
  if (!lead) return rock(B, { ...o, at: a });
  later(4, () => {
    if (B.quiet || !alive(B.f) || !t.isValid) return;
    const b = t.location;
    rock(B, { ...o, at: add(b, dirTo(a, b), Math.min(5, hd(a, b) * 4)) });
  });
}
/** 噴石の雨。吠えたあとは、ほかの技をくり出す間も降り続ける */
const rain = (B, n) =>
  script(
    (function* () {
      for (let i = 0; i < n; i++) {
        while (B.quiet) yield 4;
        const big = i % 5 === 4,
          keep = B.phase > 0 && i % 4 === 1;
        if (i % 2 === 0 && !big) snipe(B, i % 4 === 0, { keep });
        else rock(B, { big, keep });
        yield 5;
      }
    })(),
    () => alive(B.f),
  );
/** ふちの n 段めを溶岩に変える。代わりに、溶岩だまりは冷える */
function melt(B, n) {
  for (const s of props(B, 'magma')) s.drop();
  alarm(B, '足場が溶けていく!', 'まん中へ走れ');
  shrink(B, n, 52, 2.7, FIRE);
  snd('random.fizz', B.A, 1, 0.5);
}
/** 溶岩だまりを作る所。ふちの溶岩とのすき間が、通れないほど細くなる所は、ふちにつなげるか、通れる幅まで離す */
function clear(B, l) {
  const d = hd(l, B.A),
    out = Math.min(edge(B), 16) - LAVA.magma + 0.4, // これより外なら、ふちとつながる
    inn = out - 4;
  if (d <= inn || d >= out) return l;
  return add(fl(B, B.A), dirTo(B.A, l), d < out - 2 ? inn : out);
}
/** 火口の噴火: 市松もように順番に噴き上がる。逃げ道がせまい技の間は、噴石を止める(B.quiet) */
function* erupt(B, n) {
  B.quiet = true;
  for (let k = 0; k < n; k++) {
    snd('random.fizz', loc(B), 1, 0.5);
    const S = 5.4;
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++) {
        if ((i + j + k) % 2) continue;
        const l = { x: B.A.x + i * S, y: B.y, z: B.A.z + j * S };
        if (hd(l, B.A) > Math.min(B.A.r - 0.5, edge(B) + 2)) continue;
        spout(B, l, 24, 1);
        circle(B, l, 2.5, 24, 2.5, { ...FIRE, vol: 0.18, up: 0.6 });
      }
    yield 26;
  }
  B.quiet = false;
}
/** 床のひび割れ: まん中から広がる扇が、1つおきに噴き上がる。次は、残りの番。だんだん速くなる */
function* crack(B, n) {
  const a = rnd(90);
  B.quiet = true;
  for (let k = 0; k < n; k++) {
    const t = Math.max(24, 34 - k * 2);
    snd('mob.irongolem.crack', B.A, 1, 0.5);
    snd('random.fizz', B.A, 0.8, 0.6);
    for (let i = 0; i < 4; i++) {
      const d = rotY(EAST, a + i * 90 + (k % 2) * 45);
      cone(B, d, 18, 45, t, 2.5, {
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
  B.quiet = false;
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
  const l = clampA(B, fl(B, loc(B)), edge(B) < B.A.r ? 3 : 5),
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
    T = 30,
    V = 1;
  // 足場が狭くなってからは、炎の帯だけで足場が2つに割れるので、噴石は人から離す
  B.apart = B.phase > 0;
  track(B, o, d, len, 2.2, T, V, 2.6, { ...FIRE, snd: 'mob.ghast.fireball', vol: 0.6 });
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
  B.apart = false;
}
export const volga = {
  gap: [8, 4, 2],
  intro: ['グオオオオ……!', '灰ニナレ……何モカモ!'],
  tip: '衝撃波は跳び越し、炎はすき間へ走ろう',
  // 変わり目のたびに、ふちが1段ずつ溶岩に変わる
  rims: true,
  // 技の間も休みなく、噴石が降る。体力が減るほど、激しくなる
  always: {
    every: B => RAIN[B.phase],
    run: B => (rnd() < 0.65 ? snipe(B, rnd() < 0.5) : rock(B)),
  },
  phases: [
    {
      at: 0.6,
      *run(B) {
        hold(B);
        anim(B, 'roar');
        voice(B, 1, 0.8);
        shake(loc(B), 0.6, 1);
        say(B, '燃エロ……モット、燃エロ!');
        yield 16;
        melt(B, 1);
        yield 30;
        yield* crack(B, 5);
        yield* tired(B, 42);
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
        yield 16;
        melt(B, 2);
        summon(B, 'salamander', 2, { max: 2 });
        yield* rise(B);
        yield* strafe(B);
        yield* strafe(B);
        yield* land(B);
        yield* crack(B, 6);
        yield* tired(B, 56);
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
        B.apart = B.phase > 0;
        face(B, t.location);
        act(B, 'breath', 28);
        voice(B, 0.8, 1.2);
        l.forEach((a, i) =>
          cone(B, rotY(d, a * s), 14, B.phase ? 34 : 55, 28 + i * 8, 2.4, {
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
        for (let i = 0; i < 4 + B.phase; i++) {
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
            mult: 1.7,
            onEnd: l => {
              const g = fl(B, l);
              fx.wave(g, 3.2, 'orange', 0.4);
              fx.burst('flames', up(g, 0.5), 'orange', 16, 1);
              snd('random.explode', g, 0.6, 1.2);
              if (B.phase) pool(B, g, 1.8);
            },
          });
          snd('mob.ghast.fireball', loc(B), 1, 0.7);
          yield 11;
        }
        go(B);
      },
    },
    meteors: {
      w: 5,
      cool: 200,
      when: () => true,
      *run(B) {
        hold(B);
        anim(B, 'roar');
        voice(B, 1, 0.7);
        shake(loc(B), 0.3, 1.4);
        rain(B, 14 + B.phase * 4);
        yield 24;
        go(B);
      },
    },
    // 床のところどころが溶岩に変わり、しばらく残る。1つは、人の足もとに
    lakes: {
      w: 5,
      fill: ['magma', 2],
      when: () => true,
      *run(B) {
        hold(B);
        anim(B, 'cast');
        voice(B, 0.8, 0.8);
        // 溶岩だまりに囲まれて出られなくなる所ができないように、間は、通れる幅まで空ける。
        // ヴォルガの足もとにも作らない。剣で攻めている人が、近づけなくなるため
        const me = loc(B),
          far = LAVA.magma + 2.6,
          l = props(B, 'magma').map(s => s.l),
          put = p => {
            const q = clear(B, hd(p, me) < far ? add(me, dirTo(me, p), far) : p);
            if (hd(q, me) < far - 0.6 || l.some(o => hd(o, q) < LAVA.magma * 2 + 2.6)) return;
            l.push(q);
            lake(B, q, 32, 220, 2.2, { ...FIRE, up: 0.4 });
          },
          t = tgt(B, true);
        if (t) put({ ...t.location });
        // 足場がいちばん狭い段階では、2つまで
        for (let i = 0; i < 24 && l.length < (B.phase > 1 ? 2 : 3); i++) put(spot(B));
        snd('random.fizz', loc(B), 1, 0.6);
        yield 30;
        go(B);
      },
    },
    tail: {
      w: 4,
      when: d => d < 7,
      *run(B) {
        const o = { ...loc(B) };
        hold(B);
        B.apart = true;
        const T = 26 + B.phase * 3;
        act(B, 'swing', T);
        circle(B, o, 5.8, T, 2.9, { fx: 'orange', kb: 1.6 });
        yield T;
        B.apart = false;
        for (let i = 0; i < 1 + B.phase; i++) {
          wave(B, o, B.A.r + 2, 1.8, { color: 'orange' });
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
        yield 18;
        go(B);
      },
    },
    // 溶岩だまりが2つあるときは、逃げ道が回り道になって、よけきれないことがある
    dive: {
      w: 3,
      fill: ['magma', 2],
      when: () => true,
      *run(B) {
        const t = tgt(B, true);
        if (!t) return;
        yield* rise(B);
        // ふちの近くの人には、ほぼ真上へ落ちる。まん中のほうへずらすと、溶岩との間に閉じこめてしまう
        const l = clampA(B, fl(B, t.location), B.rim ? 1.5 : 3),
          o = { ...loc(B) },
          // 足場が狭くなるほど、よける道が回り道になる
          T = 34 + B.phase * 2;
        B.apart = true;
        circle(B, l, 5.6, T, 3, { fx: 'orange', kb: 1.4, up: 0.5 });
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
        B.air = B.apart = false;
        pose(B, 0);
        shake(l, 0.6, 0.6);
        wave(B, l, B.A.r + 4, 1.9, { color: 'orange' });
        if (B.phase > 1) {
          yield 14;
          wave(B, l, B.A.r + 4, 1.9, { color: 'orange' });
        }
        // 床に突っこんだので、しばらく動けない
        yield 6;
        yield* tired(B, 34, 1.2);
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
        B.quiet = true;
        yield* leap(B, B.A, 16, 3);
        // 羽ばたきで、燃えるふちへ押しのける。まん中へ走り続ければ、耐えられる
        const T = 60,
          c = { ...B.A };
        ring(B, c, edge(B) - (B.rim ? 2 : 5), B.A.r + 1.5, T, 2.7, { ...FIRE, snd: 'mob.ghast.fireball' });
        pull(B, c, 20, T - 4, -0.35);
        for (let i = 0; i < T; i += 10) {
          fx.wave(fl(B, c), 16, 'white', 0.7);
          fx.burst('smoke', up(c, 0.6), 'gray', 16, 4);
          snd('mob.enderdragon.flap', loc(B), 1, 0.6 + (i / T) * 0.3);
          yield 10;
        }
        for (let k = 0; k < 14; k++) fx.burst('flames', up(add(c, rotY(EAST, k * 25.7), 14), 0.8), 'orange', 8, 1.6);
        pose(B, 0);
        B.quiet = false;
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
        yield* erupt(B, 1 + B.phase);
        go(B);
      },
    },
  },
};

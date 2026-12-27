// 樹王グランベル。森に張った根で戦う。床から突き出る根と、壁から伸びる太い根。よけ方は、根のすき間に立つこと
import {
  EAST,
  loc,
  anim,
  act,
  hold,
  go,
  voice,
  inA,
  fl,
  tgt,
  face,
  spot,
  clampA,
  reach,
  across,
  prop,
  circle,
  line,
  cone,
  ring,
  summon,
  tired,
  say,
  shake,
  fx,
  snd,
  script,
  alive,
  rnd,
  hd,
  dirTo,
  rotY,
  add,
  up,
} from './common.js';
const ROOT = { fx: 'brown', dust: 'leaves', snd: 'dig.roots', vol: 1, up: 0.5, kb: 0.3 };
/** 床から突き出る根 */
const root = (B, l, r, t, m, o = {}) => {
  prop(B, 'root', l, { at: t, stay: 9, size: r * 0.6 });
  circle(B, l, r, t, m, { ...ROOT, ...o });
};
/** 床の下を走る根。場所 o から向き d へ、手前から順に突き出る */
const crawl = (B, o, d, t, m) => {
  const len = Math.min(17, reach(B, o, d) - 1.5);
  for (let q = 2.8, i = 0; q < len; q += 2.6, i++) root(B, add(o, d, q), 1.6, t + i * 2, m, { vol: i % 2 ? 0 : 0.8 });
};
/** 壁から向き d へ伸びて、場所 l をつらぬく太い根 */
const lance = (B, l, d, t, m) => {
  const { o, len } = across(B, l, d);
  prop(B, 'lance', o, { at: t, stay: 10, d, len });
  fx.burst('leaves', up(o, 1.4), 'green', 8, 0.8);
  line(B, o, d, len, 1.2, t, m, { ...ROOT, up: 0.35, kb: 0.9, then: () => shake(l, 0.2, 0.3) });
};
/** 根の格子。壁から壁へ平行に走る根が、向きを変えながら n 度。3度目は、2度の間を通る */
function* grid(B, n) {
  const a = rnd(180);
  for (let i = 0; i < n; i++) {
    const d = rotY(EAST, a + i * 90),
      s = rotY(d, 90);
    snd('mob.irongolem.crack', loc(B), 1, 0.5);
    for (let k = -2; k <= 2; k++)
      lance(B, add(B.A, s, k * 6 + (i > 1 ? 3 : 0)), k % 2 ? { x: -d.x, z: -d.z } : d, i ? 28 : 34, 1.7);
    yield i ? 30 : 34;
  }
}
/** 種を投げる。弧を描いて、n ティックで場所 l に落ちる */
const toss = (B, l, n) => {
  const o = up(loc(B), B.f.def.box[1]);
  script(
    (function* () {
      for (let i = 1; i <= n; i++) {
        const k = i / n;
        fx.trail(
          { x: o.x + (l.x - o.x) * k, y: o.y + (l.y - o.y) * k + 16 * k * (1 - k), z: o.z + (l.z - o.z) * k },
          'green',
          0.4,
          0.3,
        );
        yield 1;
      }
    })(),
    () => alive(B.f),
  );
};
export const granbel = {
  gap: [22, 14, 8],
  intro: ['……夜ガ来ル……。', 'コノ森ハ……ワタサヌ。'],
  tip: '根は床と壁から来る。光のすき間に立とう',
  phases: [
    {
      at: 0.6,
      *run(B) {
        say(B, '根ヨ……森ノ道ヲ閉ザセ!');
        hold(B);
        anim(B, 'roar');
        voice(B, 1, 0.7);
        shake(loc(B), 0.4, 0.8);
        yield 16;
        summon(B, 'mushroom', 2, { max: 3 });
        yield* grid(B, 2);
        yield* tired(B, 44);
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
        shake(loc(B), 0.5, 1);
        yield 14;
        yield* grid(B, 3);
        yield* tired(B, 60);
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
        circle(B, l, 4, 22, 1.9, {
          kb: 1.3,
          up: 0.45,
          fx: 'brown',
          then: () => {
            shake(l, 0.4);
            if (B.phase) for (const a of [-34, 0, 34]) crawl(B, l, rotY(d, a), 18, 1.3);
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
        const o = { ...loc(B) },
          d = dirTo(o, t.location);
        hold(B);
        face(B, t.location);
        act(B, 'swing', 23);
        for (const a of [-52, -26, 0, 26, 52]) prop(B, 'root', add(o, rotY(d, a), 5.2), { at: 23, stay: 6 });
        cone(B, d, 7, 130, 23, 1.7, { kb: 1.6, fx: 'green' });
        yield 31;
        go(B);
      },
    },
    roots: {
      w: 3,
      when: d => d > 3,
      *run(B) {
        hold(B);
        anim(B, 'cast');
        snd('dig.wood', loc(B), 1, 0.5);
        for (let i = 0; i < 3 + B.phase; i++) {
          for (const p of inA(B)) root(B, p.location, 2.1, 18, 1.3, { kb: 0.2 });
          yield 13;
        }
        yield 12;
        go(B);
      },
    },
    crawl: {
      w: 3,
      when: d => d > 4,
      *run(B) {
        hold(B);
        for (let i = 0; i < (B.phase > 1 ? 2 : 1); i++) {
          const t = tgt(B, i % 2);
          if (!t) break;
          const o = { ...loc(B) },
            d = dirTo(o, t.location);
          face(B, t.location);
          anim(B, 'slam');
          for (const a of B.phase ? [-28, 0, 28] : [0]) crawl(B, o, rotY(d, a), 22, 1.6);
          yield 22;
          shake(o, 0.3);
          yield 8;
        }
        yield 12;
        go(B);
      },
    },
    wall: {
      w: 4,
      when: () => true,
      *run(B) {
        hold(B);
        anim(B, 'cast');
        snd('mob.irongolem.crack', loc(B), 1, 0.6);
        for (let i = 0; i < 2 + B.phase; i++) {
          const t = tgt(B, i % 2);
          if (!t) break;
          const d = rotY(EAST, rnd(360));
          lance(B, t.location, d, 24, 1.6);
          if (B.phase) lance(B, t.location, rotY(d, rnd(70, 110)), 24, 1.6);
          yield 20;
        }
        yield 10;
        go(B);
      },
    },
    cage: {
      w: 2,
      when: d => d > 2,
      *run(B) {
        const t = tgt(B, true);
        if (!t) return;
        const l = clampA(B, fl(B, t.location), 5);
        hold(B);
        face(B, t.location);
        anim(B, 'cast');
        for (let k = 0; k < 10; k++) prop(B, 'root', add(l, rotY(EAST, k * 36), 4.6), { at: 20, stay: 24, size: 1.1 });
        ring(B, l, 3.6, 5.6, 20, 1.5, { ...ROOT, kb: 0 });
        yield 20;
        // 根が囲んだあと、中が破裂する。根のすき間から外へ出る
        prop(B, 'root', l, { at: 28, stay: 10, size: 2.2 });
        circle(B, l, 3.6, 28, 2.1, { ...ROOT, up: 0.7 });
        yield 40;
        go(B);
      },
    },
    seeds: {
      w: 2,
      when: () => true,
      *run(B) {
        // 1つはそれぞれの足もとへ、残りは間をあけて落とす
        const at = inA(B).map(p => clampA(B, fl(B, p.location), 1.5));
        for (let i = 0; i < 80 && at.length < 6 + B.phase * 2; i++) {
          const q = spot(B);
          if (at.every(l => hd(l, q) > 3.8)) at.push(q);
        }
        hold(B);
        anim(B, 'cast');
        snd('mob.slime.squish', loc(B), 1, 0.6);
        yield 8;
        for (const l of at) toss(B, l, 12);
        yield 12;
        // 芽が育つ間に、次の技へ移る
        for (const l of at) root(B, l, 2.5, 44, 1.6, { vol: 0.4, fx: 'green' });
        yield 14;
        go(B);
      },
    },
    grid: {
      w: 3,
      when: (d, B) => B.phase > 1,
      *run(B) {
        hold(B);
        anim(B, 'roar');
        voice(B, 1, 0.7);
        yield 8;
        yield* grid(B, 2);
        yield* tired(B, 34);
        go(B);
      },
    },
  },
};

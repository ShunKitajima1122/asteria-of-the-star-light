// 砂皇アヌビル。滅びた都の物で戦う。足もとから立つ石柱、流砂、砂の軍勢。
//   石柱は、しばらく残って次の技のもとになる。よけ方は、石柱を立たせる場所を選び、光の筋と列のすき間に立つこと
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
  clampA,
  clampV,
  reach,
  across,
  prop,
  props,
  circle,
  line,
  track,
  fan,
  blink,
  vanish,
  pull,
  summon,
  tired,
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
const SAND = { fx: 'sand', dust: 'smoke', snd: 'mob.irongolem.crack', vol: 0.5, pitch2: 0.7 },
  /** 立てておく石柱の数 */
  MAX = 5;
const stones = B => props(B, 'obelisk');
/** 場所 l に石柱を立てる。もう立っている所には、突き上げだけ */
const stand = (B, l, t, m) => {
  if (stones(B).every(s => hd(s.l, l) > 2.6)) prop(B, 'obelisk', l, { at: t, stay: 460, solid: true });
  circle(B, l, 2.2, t, m, { ...SAND, up: 0.6, kb: 0.4 });
};
/** 石柱 l から、十字に光の筋が走る。2度目は45度回す */
function* cross(B, l, n) {
  const a = rnd(90);
  for (let k = 0; k < n; k++) {
    snd('mob.evocation_illager.prepare_attack', loc(B), 0.8, 0.8 + k * 0.1);
    for (const s of l) {
      fx.beam(s.l, 'gold', 6, 0.9, 1.3);
      for (let i = 0; i < 4; i++) {
        const d = rotY(EAST, a + i * 90 + k * 45),
          len = Math.min(8, reach(B, s.l, d) - 1);
        if (len > 1.5)
          line(B, add(s.l, d, 0.6), d, len, 1.1, 26, 1.5, { ...SAND, dust: 'sparks', fx: 'gold', vol: i ? 0 : 0.35 });
      }
    }
    yield 28;
  }
}
/** 石柱 l を、それぞれ近い人のほうへ倒す */
function* topple(B, l) {
  for (const s of l) {
    if (s.over) continue;
    const p = inA(B).sort((a, b) => hd(a.location, s.l) - hd(b.location, s.l))[0],
      d = p && hd(p.location, s.l) > 0.4 ? dirTo(s.l, p.location) : rotY(EAST, rnd(360));
    snd('mob.irongolem.crack', s.l, 1, 0.5);
    line(B, s.l, d, 4.8, 1.3, s.topple(d), 1.7, {
      ...SAND,
      snd: 'random.explode',
      kb: 1,
      then: () => shake(s.l, 0.25),
    });
    yield 4;
  }
  yield 24;
}
/** 砂の軍勢。5マスおきの列が、向き d へ、端から端まで走りぬける */
function* march(B, d) {
  const s = rotY(d, 90),
    off = rnd(-1.4, 1.4);
  snd('mob.husk.ambient', loc(B), 1, 0.6);
  for (let k = -3; k <= 3; k++) {
    const { o, len } = across(B, add(B.A, s, k * 5 + off), d);
    prop(B, 'soldier', o, { at: 26, d, len });
    track(B, o, d, len, 1.3, 26, 1, 1.5, { ...SAND, kb: 0.9, vol: 0.25 });
    yield 2;
  }
}
/** 部屋の壁にそった、4つの向きの1つ */
const side = () => rotY(EAST, 90 * Math.floor(rnd(4)));
export const anubir = {
  gap: [22, 14, 8],
  intro: ['誰ぞ。余の眠りを破るのは。', '小さき灯よ、砂に還れ。'],
  tip: '石柱は足もとに立つ。光の筋の外へ逃げよう',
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
        const d = side();
        yield* march(B, d);
        yield 26;
        yield* march(B, rotY(d, 90));
        yield 40;
        yield* tired(B, 40);
        go(B);
      },
    },
    {
      at: 0.3,
      *run(B) {
        say(B, 'わが都は、まだ滅びておらぬ!');
        hold(B);
        anim(B, 'roar');
        voice(B, 1, 0.7);
        shake(loc(B), 0.4, 0.8);
        for (const s of stones(B)) s.drop();
        yield 12;
        const a = rnd(60);
        for (let k = 0; k < 6; k++) stand(B, add(B.A, rotY(EAST, a + k * 60), 9), 26, 1.5);
        yield 30;
        blink(B, B.A, 'gold');
        anim(B, 'cast');
        yield 8;
        const l = stones(B);
        yield* cross(B, l, 2);
        yield* topple(B, l);
        yield* tired(B, 60);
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
        const n = 2 + B.phase;
        for (let i = 0; i < n; i++) {
          const t = tgt(B);
          if (!t) break;
          const o = { ...loc(B) },
            d = dirTo(o, t.location);
          face(B, t.location);
          // 段階2からは、さいごの一突きが3つに分かれる
          const last = B.phase && i === n - 1,
            T = last ? 24 : 19;
          act(B, 'thrust', T);
          for (const a of last ? [-36, 0, 36] : [0])
            line(B, o, rotY(d, a), 13, 1.3, T, 1.5, { fx: 'sand', vol: a ? 0 : 0.8 });
          yield T + 3;
        }
        go(B);
      },
    },
    pillars: {
      w: 4,
      fill: ['obelisk', MAX],
      when: () => true,
      *run(B) {
        hold(B);
        anim(B, 'cast');
        snd('mob.husk.ambient', loc(B), 0.8, 0.5);
        for (let i = 0; i < 2 + B.phase; i++) {
          for (const p of inA(B)) stand(B, p.location, 20, 1.3);
          yield 15;
        }
        yield 10;
        go(B);
      },
    },
    verdict: {
      w: 6,
      needs: ['obelisk', 2, 'pillars'],
      when: () => true,
      *run(B) {
        hold(B);
        anim(B, 'cast');
        const l = stones(B);
        yield* cross(B, l, B.phase ? 2 : 1);
        yield* topple(B, l);
        go(B);
      },
    },
    quicksand: {
      w: 3,
      when: () => true,
      *run(B) {
        hold(B);
        anim(B, 'cast');
        for (const p of inA(B).slice(0, 2)) {
          const l = clampA(B, fl(B, p.location), 4);
          snd('dig.sand', l, 1, 0.5);
          prop(B, 'vortex', l, { at: 12, stay: 44, size: 2.9 });
          pull(B, l, 6, 50);
          circle(B, l, 5.5, 56, 2.1, {
            ...SAND,
            snd: 'random.explode',
            up: 0.8,
            kb: 0.3,
            then: () => fx.beam(l, 'sand', 5, 3, 0.6),
          });
        }
        yield 16;
        const t = tgt(B);
        if (t) {
          face(B, t.location);
          fan(B, t, 3, 34, { color: 'gold', speed: 0.5, mult: 0.9 });
          snd('mob.blaze.shoot', loc(B), 0.6, 0.8);
        }
        yield 14;
        go(B);
      },
    },
    march: {
      w: 2,
      when: () => true,
      *run(B) {
        hold(B);
        anim(B, 'roar');
        voice(B, 1, 0.8);
        const d = side();
        yield* march(B, d);
        if (B.phase) {
          yield 20;
          yield* march(B, rotY(d, 90));
        }
        yield 34;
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
          fan(B, t, i % 2 ? 6 : 5, 70, { color: 'gold', speed: 0.6, mult: 1 });
          // 立っている石柱からも、1発ずつ
          for (const s of stones(B)) fan(B, t, 1, 0, { pos: up(s.l, 3), color: 'gold', speed: 0.5, mult: 0.9 });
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
        if (!tgt(B)) return;
        hold(B);
        anim(B, 'sink');
        fx.burst('smoke', up(loc(B), 0.6), 'sand', 24, 1.3);
        snd('dig.sand', loc(B), 1, 0.6);
        yield 13;
        vanish(B, true);
        // 砂の下を追いかけ、突き上げてから、躍り出る
        for (let i = 0; i < (B.phase ? 3 : 2); i++) {
          const t = tgt(B, true);
          if (!t) break;
          fx.burst('smoke', up(t.location, 0.2), 'sand', 12, 1);
          circle(B, t.location, 2.4, 20, 1.3, { ...SAND, snd: 'dig.sand', up: 0.6, kb: 0.2 });
          yield 15;
        }
        const l = clampV(B, tgt(B, true)?.location ?? B.A);
        B.f.e.teleport(l);
        circle(B, l, 4, 27, 1.9, { ...SAND, snd: 'random.explode', kb: 1.2, up: 0.5 });
        yield 25;
        vanish(B, false);
        anim(B, 'surface');
        shake(l, 0.35);
        yield 24;
        go(B);
      },
    },
  },
};

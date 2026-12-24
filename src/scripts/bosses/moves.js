// 各ボスの技。w=選ばれやすさ when=距離などの条件 run=手順(yieldしたtickだけ待つ)
import * as C from './common.js';
import { banner } from '../core/screen.js';
import G from '../data/glyph.js';
const {
  loc,
  anim,
  hold,
  go,
  pose,
  voice,
  inA,
  fl,
  tgt,
  face,
  spot,
  circle,
  line,
  cone,
  ring,
  wave,
  fire,
  fan,
  burst,
  slide,
  blink,
  summon,
  say,
  shake,
  fx,
  snd,
  alive,
  later,
  rnd,
  irnd,
  pick,
  hd,
  dirTo,
  rotY,
  add,
  up,
  now,
  foeR,
} = C;
const NONE = function* () {
  yield 10;
};
export const BOSS = {
  boss_granbel: {
    gap: [36, 24, 18],
    intro: ['……ヨルガ……クル……', 'モリハ……ワタサヌ……'],
    tip: '赤い円が光ったら、外へ出よう',
    phases: [
      {
        at: 0.6,
        *run(B) {
          say(B, '根ヨ……ミチヲ……トザセ……');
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
          say(B, 'アア……アカリガ……マブシイ……');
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
  },
  boss_anubir: {
    gap: [32, 22, 16],
    intro: ['我が眠りをさます者は、誰ぞ。', '砂に還るがよい、小さき灯よ。'],
    tip: '砂の柱が立つ場所から離れよう',
    phases: [
      {
        at: 0.6,
        *run(B) {
          say(B, '目ざめよ、我が兵ども!');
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
          say(B, '砂の都は、滅びぬ!');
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
  },
  boss_fenris: {
    gap: [26, 18, 12],
    intro: ['グルルル……ニンゲンノ、ニオイ……', '……サムイ……ココハ、サムイ……'],
    tip: '突進は横へ、咆哮は円の内か外へ',
    phases: [
      {
        at: 0.6,
        *run(B) {
          say(B, '群レヨ……コイ!');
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
          say(B, 'フブキヨ……スベテヲ……!');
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
  },
  boss_volga: {
    gap: [34, 24, 16],
    intro: ['グオオオオオオ……!!', '灰ニ……ナレ……!'],
    tip: '炎のたまりを踏まず、衝撃波はジャンプ',
    phases: [
      {
        at: 0.6,
        *run(B) {
          hold(B);
          anim(B, 'roar');
          voice(B, 1, 0.8);
          shake(loc(B), 0.6, 1);
          say(B, 'モエロ……モエロ……!');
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
          say(B, '星灯ハ……ワレノ、モノ……!');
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
  },
  boss_zephyr: {
    gap: [24, 16, 11],
    intro: [
      '……その灯。なつかしい色だ。',
      '私はそれを捨てた。守るものが、もう無かったからだ。',
      '示してみろ。お前の灯が、夜に勝てるのかを。',
    ],
    tip: '三段斬りのあとに、すきができる',
    phases: [
      {
        at: 0.6,
        *run(B) {
          say(B, 'まだだ。その程度では、夜は明けない。');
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
          say(B, '……なぜ、立ち上がれる。');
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
  },
  boss_nox: {
    gap: [28, 20, 14],
    intro: [
      'よく来た、小さな灯よ。ずいぶんと旨そうに育ったものだ。',
      '星は、冷たくて甘い。だが……灯守の灯は、もっと甘い。',
      'さあ、夜の底で眠るがいい。',
    ],
    tip: '弾の列は、すき間を歩いて抜けよう',
    phases: [
      {
        at: 0.7,
        *run(B) {
          yield* dark(B, '灯など、吹けば消える。');
        },
      },
      {
        at: 0.35,
        *run(B) {
          yield* dark(B, 'なぜ、そこまでして灯をともす?');
        },
      },
    ],
    moves: {
      spiral: {
        w: 4,
        when: () => true,
        *run(B) {
          hold(B);
          anim(B, 'cast');
          const s = Math.random() < 0.5 ? 1 : -1;
          for (let i = 0; i < 16 + B.phase * 5; i++) {
            burst(B, 3 + (B.phase > 1 ? 1 : 0), i * 0.3 * s, {
              color: 'purple',
              speed: 0.42,
              size: 0.4,
              mult: 0.8,
              life: 50,
            });
            if (i % 4 === 0) snd('mob.blaze.shoot', loc(B), 0.4, 0.7);
            yield 4;
          }
          go(B);
        },
      },
      curse: {
        w: 3,
        when: () => true,
        *run(B) {
          hold(B);
          anim(B, 'cast');
          snd('mob.wither.ambient', loc(B), 0.5, 1.2);
          for (let i = 0; i < 4 + B.phase; i++) {
            for (const p of inA(B)) circle(B, p.location, 2.4, 20, 1.2, DARK);
            yield 11;
          }
          yield 14;
          go(B);
        },
      },
      hands: {
        w: 3,
        when: () => true,
        *run(B) {
          hold(B);
          anim(B, 'cast');
          for (let k = 0; k < 2 + B.phase; k++) {
            const t = tgt(B);
            if (!t) break;
            const a = rnd(180),
              c = fl(B, t.location);
            for (const o of [-1, 0, 1]) {
              const d = rotY({ x: 1, z: 0 }, a),
                n = rotY(d, 90);
              line(B, add(add(c, n, o * 5), d, -20), d, 40, 1.2, 24, 1.25, { ...DARK, vol: 0.3 });
            }
            yield 20;
          }
          yield 12;
          go(B);
        },
      },
      orbs: {
        w: 3,
        when: () => true,
        *run(B) {
          hold(B);
          anim(B, 'cast');
          for (let i = 0; i < 3 + B.phase; i++)
            for (const t of inA(B).slice(0, 4)) {
              face(B, t.location);
              fan(B, t, 1, 0, {
                color: 'purple',
                size: 0.6,
                r: 0.5,
                speed: 0.45,
                homing: 0.07,
                target: t,
                life: 70,
                mult: 1,
              });
              snd('mob.wither.shoot', loc(B), 0.5, 1.2);
              yield 12;
            }
          go(B);
        },
      },
      swap: {
        w: 3,
        when: () => true,
        *run(B) {
          const t = tgt(B);
          if (!t) return;
          hold(B);
          blink(B, spot(B, B.A.r - 4, 4));
          const o = { ...loc(B) };
          face(B, t.location);
          anim(B, 'swing');
          circle(B, o, 5, 18, 1.5, DARK);
          yield 16;
          ring(B, o, 5, 10, 18, 1.4, DARK);
          yield 24;
          go(B);
        },
      },
    },
  },
  boss_nox2: {
    gap: [30, 22, 14],
    intro: ['ハハハ……! 見よ、これが喰らった星々の姿だ!', '夜は終わらぬ。世界の灯を、すべて呑みこむまで!'],
    tip: '波はジャンプ、赤い印からは離れよう',
    still: true,
    phases: [
      {
        at: 0.75,
        *run(B) {
          yield* devour(B, 'まずは、その灯籠から喰ろうてやろう。');
        },
      },
      {
        at: 0.5,
        *run(B) {
          yield* devour(B, '足りぬ……まだ足りぬ!');
        },
      },
      {
        at: 0.25,
        *run(B) {
          yield* devour(B, 'なぜだ……なぜ、消えぬ……!!');
        },
      },
    ],
    moves: {
      waves: {
        w: 3,
        when: () => true,
        *run(B) {
          anim(B, 'slam');
          yield 20;
          for (let i = 0; i < 3 + B.phase; i++) {
            wave(B, loc(B), B.A.r + 3, 1.05, { color: 'purple', sp: 0.5 });
            shake(loc(B), 0.3, 0.3);
            snd('random.explode', loc(B), 0.7, 0.6);
            yield 19 - B.phase * 2;
          }
        },
      },
      stars: {
        w: 4,
        when: () => true,
        *run(B) {
          anim(B, 'cast');
          snd('mob.wither.ambient', loc(B), 0.6, 0.8);
          for (let i = 0; i < 14 + B.phase * 5; i++) {
            const l = i % 3 ? spot(B) : (tgt(B)?.location ?? spot(B));
            fx.fall(fl(B, l), 'purple', 12, 0.6, 1);
            circle(B, l, 2.4, 21, 1.15, DARK);
            yield 4;
          }
          yield 14;
        },
      },
      rays: {
        w: 4,
        when: () => true,
        *run(B) {
          anim(B, 'cast');
          const o = fl(B, loc(B)),
            s = Math.random() < 0.5 ? 1 : -1,
            a = rnd(60);
          for (let i = 0; i < 4 + B.phase; i++) {
            for (let k = 0; k < 6; k++)
              line(B, o, rotY({ x: 1, z: 0 }, a + k * 60 + i * 20 * s), 20, 1.3, 22, 1.25, { ...DARK, vol: 0.2 });
            yield 17;
          }
          yield 12;
        },
      },
      storm: {
        w: 3,
        when: () => true,
        *run(B) {
          anim(B, 'cast');
          for (let i = 0; i < 6 + B.phase * 2; i++) {
            burst(B, 12, i * 0.26, { color: i % 2 ? 'purple' : 'red', speed: 0.4, size: 0.4, mult: 0.8, life: 54 });
            snd('mob.wither.shoot', loc(B), 0.3, 1);
            yield 13;
          }
        },
      },
      claws: {
        w: 3,
        when: () => true,
        *run(B) {
          for (let i = 0; i < 2 + (B.phase > 1 ? 1 : 0); i++) {
            const t = tgt(B);
            if (!t) return;
            const d = dirTo(loc(B), t.location);
            face(B, t.location);
            anim(B, 'swing');
            cone(B, d, 16, 70, 22, 1.5, { fx: 'purple', color: 'red', kb: 1.4 });
            yield 26;
          }
        },
      },
      servants: {
        w: 1.5,
        when: (d, B) => B.phase > 0,
        *run(B) {
          anim(B, 'roar');
          voice(B, 0.8, 1);
          yield 10;
          summon(B, 'night_soldier', 2, { max: 3, hp: 0.5 });
          yield 14;
        },
      },
    },
  },
};
const ICE = { color: 'cyan', fx: 'cyan', dust: 'snow', snd: 'random.glass', pitch2: 0.8 },
  DARK = { color: 'purple', fx: 'purple', dust: 'burst', snd: 'mob.evocation_illager.cast_spell', vol: 0.5, kb: 0.5 };
const clampV = (B, l) => C.clampA(B, fl(B, l), 3);
/** 燃える床 */
function pool(B, l, r, life = 90) {
  const g = fl(B, l);
  fx.pool(g, r, 'orange', life / 20);
  C.script(
    (function* () {
      for (let t = 0; t < life; t += 10) {
        yield 10;
        for (const p of inA(B))
          if (C.inside({ k: 'circle', l: g, r, h: 1.6 }, p.location)) C.hurtPlayer(p, B.f, 0.32, {});
        if (t % 20 === 0) fx.burst('flames', up(g, 0.2), 'orange', 5, r * 0.6);
      }
    })(),
    () => alive(B.f),
  );
}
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
/** ノクス第一形態: 灯籠が消え、すべてともすまで攻撃がほとんど通らない */
function* dark(B, t) {
  hold(B);
  say(B, t);
  anim(B, 'roar');
  blink(B, B.A);
  pose(B, 1);
  B.lampsOff();
  B.f.mod = 0.12;
  B.darkUntil = now() + 900;
  for (const p of inA(B)) p.sendMessage(`§6${G.quest} 灯籠が消えた! 4つともともし直して、闇の守りをやぶろう!`);
  snd('mob.wither.break_block', loc(B), 0.7, 0.7);
  let i = 0;
  while (B.lamps.some(v => !v) && now() < B.darkUntil) {
    if (i % 3 === 0) {
      const q = tgt(B);
      if (q) {
        face(B, q.location);
        fan(B, q, 3, 40, { color: 'purple', speed: 0.42, mult: 0.7, life: 60 });
        snd('mob.wither.shoot', loc(B), 0.4, 1.3);
      }
    } else if (i % 3 === 1) circle(B, tgt(B)?.location ?? spot(B), 2.4, 24, 1, DARK);
    i++;
    yield 18;
  }
  B.lampsOn();
  pose(B, 2);
  B.f.mod = 1.35;
  say(B, 'ぐっ……まぶしい……!');
  for (const p of inA(B)) p.sendMessage(`§e${G.quest} 闇の守りがくずれた! いまだ!`);
  snd('random.glass', loc(B), 1, 0.5);
  fx.wave(loc(B), 10, 'gold', 0.8);
  shake(loc(B), 0.4, 0.6);
  yield 110;
  B.f.mod = 1;
  pose(B, 0);
  go(B);
}
/** ノクス真体: 世界を呑む闇。ともっている灯籠のそばだけが安全 */
function* devour(B, t) {
  say(B, t);
  anim(B, 'roar');
  voice(B, 1, 0.6);
  shake(loc(B), 0.6, 1.2);
  B.lampsOff();
  B.f.mod = 0.4;
  B.tipT = '灯籠をともし、そのそばへ逃げこめ!';
  for (const p of inA(B)) {
    p.sendMessage(`§c${G.quest} すべてを呑む闇が来る! 灯籠をともして、そのそばへ!`);
    banner(p, '§6灯籠をともせ!', '§eともした灯籠のそばへ!', 46, 3, 8);
  }
  const T = 150;
  for (let i = 0; i < T; i += 10) {
    fx.rune(fl(B, B.A), B.A.r * (1 - (i / T) * 0.5), 'purple', 0.6);
    B.R.lamps.forEach((l, j) => {
      if (B.lamps[j]) fx.wave(fl(B, l), 4.5, 'gold', 0.5);
    });
    if (i % 30 === 0) snd('mob.wither.ambient', loc(B), 0.7, 0.5 + (i / T) * 0.5);
    yield 10;
  }
  fx.wave(fl(B, B.A), B.A.r + 4, 'purple', 0.8);
  shake(loc(B), 1, 0.8);
  snd('mob.wither.death', loc(B), 0.9, 1.2);
  for (const p of inA(B)) {
    const ok = B.R.lamps.some((l, j) => B.lamps[j] && hd(l, p.location) < 4.8);
    if (ok) {
      fx.burst('rise', up(p.location, 0.3), 'gold', 16, 0.8);
      snd('beacon.activate', p.location, 0.8, 1.5);
    } else C.hurtPlayer(p, B.f, 3.4, { kb: 1.2, from: B.A });
  }
  B.tipT = null;
  B.lampsOn();
  B.f.mod = 1.25;
  pose(B, 2);
  yield 90;
  pose(B, 0);
  B.f.mod = 1;
}

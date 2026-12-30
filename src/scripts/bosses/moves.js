// 各ボスの技。w=選ばれやすさ when=距離などの条件 run=手順(yieldしたtickだけ待つ)
import * as C from './common.js';
import { banner, tell } from '../core/screen.js';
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
  beams,
  reach,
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
  },
  boss_anubir: {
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
  },
  boss_fenris: {
    gap: [26, 18, 12],
    intro: ['グルル……人ノ、ニオイ……。', '来ルナ……オマエマデ凍エテシマウ。'],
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
  },
  boss_volga: {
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
  },
  boss_zephyr: {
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
  },
  boss_nox: {
    gap: [10, 8, 6],
    intro: [
      'おや。ひときわ甘い匂いがする。',
      '星は冷たくて甘い。灯守の灯は……もっと甘い。',
      'さあ、小さな灯よ。夜の底へおいで。',
    ],
    tip: '弾のすき間を歩いて抜けよう',
    phases: [
      {
        at: 0.7,
        *run(B) {
          yield* dark(B, 'ふっ……ほら、もう暗い。');
        },
      },
      {
        at: 0.35,
        *run(B) {
          yield* dark(B, 'まだともすのか。何度でも喰ってやる。');
        },
      },
    ],
    moves: {
      spiral: {
        w: 3,
        when: d => d < 9,
        *run(B) {
          hold(B);
          anim(B, 'cast');
          const s = Math.random() < 0.5 ? 1 : -1;
          for (let i = 0; i < 16 + B.phase * 5; i++) {
            burst(B, 3 + (B.phase > 1 ? 1 : 0), i * 0.3 * s, {
              color: 'purple',
              speed: 0.42,
              size: 0.4,
              mult: 0.55,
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
            for (const p of inA(B)) circle(B, p.location, 2.4, 16, 1.1, DARK);
            yield 9;
          }
          yield 6;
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
              line(B, add(add(c, n, o * 5), d, -20), d, 40, 1.2, 20, 1.3, { ...DARK, vol: 0.3 });
            }
            yield 16;
          }
          yield 6;
          go(B);
        },
      },
      orbs: {
        w: 4,
        when: d => d > 5,
        *run(B) {
          hold(B);
          anim(B, 'cast');
          for (let i = 0; i < 4 + B.phase; i++)
            for (const t of inA(B).slice(0, 4)) {
              face(B, t.location);
              orb(B, t, 1.6);
              yield 12;
            }
          go(B);
        },
      },
      swap: {
        w: 3,
        when: () => true,
        *run(B) {
          const t = tgt(B, true);
          if (!t) return;
          hold(B);
          blink(B, add(t.location, rotY({ x: 1, z: 0 }, rnd(360)), 4));
          const o = { ...loc(B) };
          face(B, t.location);
          anim(B, 'swing');
          circle(B, o, 5, 15, 1.5, DARK);
          yield 13;
          ring(B, o, 5, 10, 16, 1.4, { ...DARK, vol: 0.8 });
          yield 24;
          go(B);
        },
      },
      rift: {
        w: 7,
        when: d => d > 4,
        *run(B) {
          hold(B);
          for (let i = 0; i < 3 + B.phase; i++) {
            const t = tgt(B, i % 2 === 0);
            if (!t) break;
            const o = { ...loc(B) };
            // 去った所の影が、あとから破裂する
            circle(B, o, 3.2, 27, 1, DARK);
            blink(B, add(t.location, rotY(dirTo(t.location, o), rnd(-60, 60)), 3));
            face(B, t.location);
            anim(B, 'swing');
            cone(B, dirTo(loc(B), t.location), 6, 90, 17, 1.3, { fx: 'purple', kb: 0.6 });
            yield 19;
          }
          anim(B, 'slam');
          circle(B, loc(B), 5.5, 21, 1.6, { ...DARK, vol: 1, kb: 1.2, up: 0.4 });
          yield 26;
          go(B);
        },
      },
      cage: {
        w: 4,
        when: d => d > 5,
        *run(B) {
          const t = tgt(B, true);
          if (!t) return;
          hold(B);
          const c = C.clampA(B, fl(B, t.location), 5),
            n = 2 + B.phase;
          // 近くから撃つと、せまい檻の中ではよけきれない
          blink(B, add(c, rotY(hd(c, B.A) > 1 ? dirTo(c, B.A) : { x: 1, z: 0 }, rnd(-50, 50)), 11));
          face(B, c);
          anim(B, 'cast');
          snd('mob.evocation_illager.prepare_attack', c, 0.8, 0.7);
          // まわりの輪は、弾が届き終わるまで、くり返し光る。出ようとすると当たる
          for (let i = 0; i < n + 2; i++) {
            ring(B, c, 3.6, 8.2, 24, 1.3, DARK);
            if (i > 1) {
              face(B, t.location);
              // 1発なら横へ動き、2発なら間に立つ
              fan(B, t, 1 + (i % 2), 30, { color: 'purple', size: 0.5, speed: 0.5, mult: 1.4, life: 60 });
              snd('mob.wither.shoot', loc(B), 0.5, 1.3);
            }
            yield 14;
          }
          circle(B, c, 4.2, 24, 1.7, { ...DARK, vol: 1, kb: 1.2, up: 0.4 });
          yield 34;
          go(B);
        },
      },
      cleave: {
        w: 4,
        when: d => d < 13,
        *run(B) {
          hold(B);
          const s = Math.random() < 0.5 ? 1 : -1;
          for (let i = 0; i < 2 + B.phase; i++) {
            const t = tgt(B);
            if (!t) break;
            const d = dirTo(loc(B), t.location);
            face(B, t.location);
            anim(B, 'swing');
            // 相手から近いほうのふちまでは28度。向きを左右に入れかえるので、反対がわへ回りこむ
            cone(B, rotY(d, (i % 2 ? s : -s) * 62), 13, 180, 22, 1.45, { fx: 'purple', color: 'red', kb: 1 });
            yield 23;
          }
          yield 6;
          go(B);
        },
      },
    },
  },
  boss_nox2: {
    gap: [12, 10, 8, 5],
    intro: ['見えるか? 私が喰らった星々だ!', '最後のひとつまで、喰らい尽くしてやろう!'],
    tip: '波と光は跳び越え、赤い印からは離れよう',
    still: true,
    // 離れた所から攻撃してくる人へ、撃ち返す。歩かないので、これがないと、遠くから楽に勝てる
    chase: {
      when: d => d > 8,
      every: B => 44 - B.phase * 6,
      // 長く飛ばすと、よけたあとで戻ってくる。横へ動けば、かならずよけられる長さにする
      run: (B, p) => orb(B, p, 1.3, { speed: 0.5, life: 44 }),
    },
    phases: [
      {
        at: 0.75,
        *run(B) {
          yield* devour(B, 'まずは、灯籠の火からだ。');
        },
      },
      {
        at: 0.5,
        *run(B) {
          yield* devour(B, '足りぬ……もっと、もっとだ!');
        },
      },
      {
        at: 0.25,
        *run(B) {
          yield* devour(B, 'なぜだ……なぜ、その灯だけが消えぬ!');
        },
      },
    ],
    moves: {
      waves: {
        w: 3,
        when: () => true,
        *run(B) {
          anim(B, 'slam');
          yield 14;
          for (let i = 0; i < 4 + B.phase; i++) {
            if (B.phase && i % 3 === 1) drip(B);
            wave(B, loc(B), B.A.r + hd(loc(B), B.A) + 3, 0.75, { color: 'purple', sp: 0.5 });
            shake(loc(B), 0.3, 0.3);
            snd('random.explode', loc(B), 0.7, 0.6);
            yield 20 - B.phase * 2;
          }
        },
      },
      stars: {
        w: 4,
        when: () => true,
        *run(B) {
          anim(B, 'cast');
          snd('mob.wither.ambient', loc(B), 0.6, 0.8);
          for (let i = 0; i < 16 + B.phase * 6; i++) {
            // 舞台が広いので、でたらめに落とすと、人のいる所がまばらになる
            const t = pick(inA(B));
            if (!t) return;
            const l = i % 3 ? C.clampA(B, add(t.location, rotY({ x: 1, z: 0 }, rnd(360)), rnd(3, 9))) : t.location;
            fx.fall(fl(B, l), 'purple', 12, 0.6, 1);
            circle(B, l, 2.4, 20 - B.phase, 1.1, DARK);
            yield B.phase > 1 ? 3 : 4;
          }
          yield 6;
        },
      },
      rays: {
        w: 4,
        when: () => true,
        *run(B) {
          anim(B, 'cast');
          const t = tgt(B, true);
          if (!t) return;
          // はじめの1本は、いちばん遠い人へ向ける
          const o = fl(B, loc(B)),
            s = Math.random() < 0.5 ? 1 : -1,
            v = dirTo(o, t.location);
          for (let i = 0; i < 4 + B.phase; i++) {
            for (let k = 0; k < 6; k++) {
              const d = rotY(v, k * 60 + i * 20 * s);
              line(B, o, d, reach(B, o, d), 1.3, 20 - B.phase, 1.3, { ...DARK, vol: 0.2 });
            }
            if (B.phase && i % 3 === 2) drip(B);
            if (B.phase && i % 2) spit(B);
            yield 16 - B.phase;
          }
          yield 6;
        },
      },
      storm: {
        w: 1.5,
        when: d => d < 9,
        *run(B) {
          anim(B, 'cast');
          for (let i = 0; i < 6 + B.phase * 2; i++) {
            burst(B, 12, i * 0.26, { color: i % 2 ? 'purple' : 'red', speed: 0.4, size: 0.4, mult: 0.4, life: 54 });
            snd('mob.wither.shoot', loc(B), 0.3, 1);
            yield 13;
          }
        },
      },
      claws: {
        w: 7,
        when: d => d > 5,
        *run(B) {
          for (let i = 0; i < 3 + (B.phase > 1 ? 1 : 0); i++) {
            const t = tgt(B);
            if (!t) return;
            yield* claw(B, t);
            if (B.phase && i % 2) drip(B);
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
      dive: {
        w: 8,
        when: d => d > 4,
        *run(B) {
          const t = tgt(B, true);
          if (!t) return;
          yield* sink(B, t, l => {
            shake(l, 0.6, 0.6);
            wave(B, l, 14, 0.9, { color: 'purple' });
          });
          yield 10;
          // 離れた人へ、続けて爪をのばす
          const q = tgt(B);
          if (q) yield* claw(B, q);
        },
      },
      beams: {
        w: 4,
        when: () => true,
        *run(B) {
          anim(B, 'cast');
          voice(B, 0.8, 1.2);
          beams(B, B.phase > 1 ? 4 : 3, Math.random() < 0.5 ? 2 : -2, 26, 90, 1.3);
          yield 26;
          for (let i = 0; i < 3; i++) {
            snd('beacon.ambient', loc(B), 1, 0.6);
            // 光を追って歩くだけでは、すまないようにする
            drip(B);
            yield 28;
          }
        },
      },
      comet: {
        w: 4,
        when: () => true,
        *run(B) {
          anim(B, 'roar');
          voice(B, 0.9, 0.7);
          for (let i = 0; i < 1 + Math.ceil(B.phase / 2); i++) {
            const t = tgt(B, i % 2 === 0);
            if (!t) break;
            const l = clampV(B, t.location);
            // 2つめは、1つめの波とかけらをよけてから
            fx.fall(l, 'gold', 18, 1.8, 1.5);
            fx.rune(l, 5.5, 'gold', 1.5);
            snd('mob.enderdragon.flap', l, 1, 0.5);
            circle(B, l, 5.5, 32 - B.phase, 1.85, {
              fx: 'gold',
              dust: 'sparks',
              kb: 1.3,
              up: 0.5,
              vol: 1,
              then: () => {
                shake(l, 0.7, 0.7);
                fx.beam(l, 'gold', 8, 2.4, 0.6);
                wave(B, l, 14, 0.9, { color: 'gold' });
                // くだけた星のかけらが飛び散る
                const a = rnd(6.283);
                for (let k = 0; k < 7 + B.phase; k++) {
                  const q = a + (k / (7 + B.phase)) * 6.283;
                  fire(B, { x: Math.cos(q), y: 0, z: Math.sin(q) }, { ...PIECE, pos: up(l, 1) });
                }
              },
            });
            yield 39 - B.phase;
          }
        },
      },
      ripples: {
        w: 4,
        when: () => true,
        *run(B) {
          anim(B, 'slam');
          const o = fl(B, loc(B)),
            far = B.A.r + hd(o, B.A) + 1,
            s = irnd(0, 1);
          // 幅5マスの輪が、1つおきに光る。次は、いま光っていない輪の番
          for (let i = 0; i < 4 + B.phase; i++) {
            for (let k = (i + s) % 2; k * 5 < far; k += 2)
              // 音は、1度に1つだけ
              if (k) ring(B, o, k * 5, k * 5 + 5, 21 - B.phase, 1.3, { ...DARK, vol: k < 2 ? 0.8 : 0 });
              else circle(B, o, 5, 21 - B.phase, 1.3, { ...DARK, vol: 0.8 });
            if (B.phase && i % 2) drip(B);
            if (B.phase > 1 && i % 2 === 0) spit(B);
            yield 16 - B.phase;
          }
          yield 6;
        },
      },
    },
  },
};
const ICE = { color: 'cyan', fx: 'cyan', dust: 'snow', snd: 'random.glass', pitch2: 0.8 },
  DARK = { color: 'purple', fx: 'purple', dust: 'burst', snd: 'mob.evocation_illager.cast_spell', vol: 0.5, kb: 0.5 };
/** くだけた星のかけら */
const PIECE = { color: 'gold', speed: 0.38, size: 0.45, mult: 0.75, life: 48, ghost: true };
const clampV = (B, l) => C.clampA(B, fl(B, l), 3);
/** 歩けないノクス真体が、床へ沈み、人 t の足もとから現れる。t がなければ、まん中へ戻る。沈んでいる間は、攻撃が当たらない */
function* sink(B, t, then) {
  const o = { ...loc(B) };
  B.f.invul = true;
  anim(B, 'sink');
  snd('mob.wither.ambient', o, 0.8, 0.5);
  fx.burst('gather', up(o, 1.5), 'purple', 24, 3);
  fx.wave(o, 4, 'purple', 0.7);
  yield 14;
  fx.burst('smoke', up(o, 0.4), 'gray', 14, 1.6);
  let q = C.clampA(B, fl(B, t?.isValid ? t.location : B.A), 4);
  // 灯籠と重なる所には、現れない
  for (const m of B.R.lamps) if (hd(m, q) < 3.4) q = add(fl(B, m), hd(m, q) > 0.1 ? dirTo(m, q) : dirTo(m, B.A), 3.4);
  B.home = q;
  B.f.e.teleport(q);
  fx.rune(q, 5, 'purple', 1.5);
  // 沈む動き(generator/art/anims.mjs の sink)が、ちょうど突き出る時に当たる
  if (then) circle(B, q, 5, 28, 1.8, { ...DARK, vol: 1, kb: 1.3, up: 0.5, then: () => then(q) });
  yield 28;
  B.f.invul = false;
  fx.beam(q, 'purple', 8, 2.6, 0.7);
  voice(B, 0.9, 0.9);
}
/** ノクス真体の爪。10マス離れていても、走れば外へ出られる広さ */
function* claw(B, t) {
  face(B, t.location);
  anim(B, 'swing');
  cone(B, dirTo(loc(B), t.location), 16, 44, 26 - B.phase, 1.9, { fx: 'purple', color: 'red', kb: 1.4 });
  yield 27 - B.phase;
}
/** 相手 t を追い続ける弾 */
function orb(B, t, mult, o) {
  fan(B, t, 1, 0, { color: 'purple', size: 0.6, r: 0.5, speed: 0.45, homing: 0.07, target: t, life: 70, mult, ...o });
  snd('mob.wither.shoot', loc(B), 0.5, 1.2);
}
// ノクス真体は、段階が進むと、床の技に次の2つを重ねる
/** 足もとの闇 */
const drip = B => {
  for (const p of inA(B)) circle(B, p.location, 2.2, 20 - B.phase, 0.95, DARK);
};
/** 相手をねらう弾 */
function spit(B) {
  const t = tgt(B);
  if (!t) return;
  fan(B, t, 1, 0, { color: 'red', size: 0.45, speed: 0.5, mult: 0.75, life: 60 });
  snd('mob.wither.shoot', loc(B), 0.4, 1.2);
}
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
  for (const p of inA(B)) tell(p, `§6${G.quest} 灯籠が消えた! 四つすべてに火をともして、闇の守りを破れ!`);
  snd('mob.wither.break_block', loc(B), 0.7, 0.7);
  let i = 0;
  while (B.lamps.some(v => !v) && now() < B.darkUntil) {
    if (i % 3 === 0) {
      const q = tgt(B);
      if (q) {
        face(B, q.location);
        fan(B, q, 3, 40, { color: 'purple', speed: 0.42, mult: 0.8, life: 60 });
        snd('mob.wither.shoot', loc(B), 0.4, 1.3);
      }
    } else if (i % 3 === 1) circle(B, tgt(B)?.location ?? spot(B), 2.4, 22, 1.2, DARK);
    else {
      // 灯籠へ走る人を、線でさえぎる
      const q = tgt(B, true);
      if (q) for (const a of [-14, 14]) lane(B, rotY(dirTo(loc(B), q.location), a));
    }
    i++;
    yield 14;
  }
  B.lampsOn();
  pose(B, 2);
  B.f.mod = 1.35;
  say(B, 'ぐっ……その光を消せ……!');
  for (const p of inA(B)) tell(p, `§e${G.quest} 闇の守りが消えた! 今だ、攻めこめ!`);
  snd('random.glass', loc(B), 1, 0.5);
  fx.wave(loc(B), 10, 'gold', 0.8);
  shake(loc(B), 0.4, 0.6);
  yield 110;
  B.f.mod = 1;
  pose(B, 0);
  go(B);
}
/** ボスから舞台の端までの線 */
const lane = (B, d) => line(B, loc(B), d, reach(B, loc(B), d), 1.2, 22, 1.3, { ...DARK, vol: 0.3 });
/** ノクス真体: 世界を呑む闇。ともっている灯籠のそばだけが安全 */
function* devour(B, t) {
  say(B, t);
  if (hd(loc(B), B.A) > 1) yield* sink(B);
  anim(B, 'roar');
  voice(B, 1, 0.6);
  shake(loc(B), 0.6, 1.2);
  B.lampsOff();
  B.f.mod = 0.4;
  B.tipT = '灯籠を一つともせ! そばを離れるな!';
  for (const p of inA(B)) {
    tell(p, `§c${G.quest} 闇が来る! 灯籠に触れて火をともし、その場にとどまれ!`);
    banner(p, '§6灯籠を一つともせ!', '§e光の中から出るな!', 46, 3, 8);
  }
  const T = 150;
  for (let i = 0; i < T; i += 10) {
    fx.rune(fl(B, B.A), B.A.r * (1 - (i / T) * 0.5), 'purple', 0.6);
    B.R.lamps.forEach((l, j) => {
      if (B.lamps[j]) fx.wave(fl(B, l), 4.5, 'gold', 0.5);
    });
    if (i % 30 === 0) snd('mob.wither.ambient', loc(B), 0.7, 0.5 + (i / T) * 0.5);
    // 灯籠の光の中でも、足もとと弾はよける。終わりぎわには出さない(当たったあとの無敵で、闇に耐えられてしまう)
    if (i === 80) B.quiet = true; // 追う弾を、攻めどきが終わるまで止める
    if (B.phase > 1 && (i === 60 || i === 90))
      for (const p of inA(B)) circle(B, p.location, 2, 24, 1.1, { ...DARK, vol: 0.3 });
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

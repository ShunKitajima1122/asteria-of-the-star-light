// 夜喰いノクス(第一形態と真体)
import {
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
  clampA,
  reach,
  circle,
  line,
  cone,
  ring,
  wave,
  beams,
  fire,
  fan,
  burst,
  blink,
  summon,
  say,
  clampV,
  shake,
  fx,
  snd,
  rnd,
  irnd,
  pick,
  hd,
  dirTo,
  rotY,
  add,
  up,
  now,
  hurtPlayer,
} from './common.js';
import { banner, tell } from '../core/screen.js';
import G from '../data/glyph.js';
const DARK = {
  color: 'purple',
  fx: 'purple',
  dust: 'burst',
  snd: 'mob.evocation_illager.cast_spell',
  vol: 0.5,
  kb: 0.5,
};
/** くだけた星のかけら */
const PIECE = { color: 'gold', speed: 0.38, size: 0.45, mult: 0.75, life: 48, ghost: true };
export const nox = {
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
        const c = clampA(B, fl(B, t.location), 5),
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
};
export const nox2 = {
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
          const l = i % 3 ? clampA(B, add(t.location, rotY({ x: 1, z: 0 }, rnd(360)), rnd(3, 9))) : t.location;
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
};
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
  let q = clampA(B, fl(B, t?.isValid ? t.location : B.A), 4);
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
    } else hurtPlayer(p, B.f, 3.4, { kb: 1.2, from: B.A });
  }
  B.tipT = null;
  B.lampsOn();
  B.f.mod = 1.25;
  pose(B, 2);
  yield 90;
  pose(B, 0);
  B.f.mod = 1;
}

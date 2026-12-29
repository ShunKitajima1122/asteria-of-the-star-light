// 雑魚敵の「予兆つきの技」と、遠くから撃つ敵の弾
import { foes, alive, hazard, hurtPlayer, foeR, inside, shoot } from '../core/combat.js';
import {
  dim,
  now,
  players,
  d3,
  hd,
  dirTo,
  rotY,
  add,
  up,
  safe,
  later,
  script,
  irnd,
  unit,
  clear,
} from '../core/util.js';
import { P } from '../core/store.js';
import { fx, snd, VOICE } from '../core/fx.js';
const anim = (f, a) => safe(() => f.e.playAnimation('animation.aster.' + a, { blendOutTime: 0.15 }));
const hold = f => safe(() => f.e.triggerEvent('aster:hold'));
const go = f =>
  safe(() => {
    if (alive(f)) f.e.triggerEvent('aster:go');
  });
const face = (f, l) => safe(() => f.e.lookAt(up(l, 1)));
/** 吹き飛ばしが効かない重い敵を、床の上ですべらせる */
export function glide(f, d, len, n) {
  const o = { ...f.e.location },
    h = dim().getBlockFromRay(up(o, 0.6), d, {
      maxDistance: len + 1.5,
      includePassableBlocks: false,
      includeLiquidBlocks: false,
    }),
    L = h ? Math.max(0, Math.min(len, Math.hypot(h.block.x + 0.5 - o.x, h.block.z + 0.5 - o.z) - 1.3)) : len;
  script(
    (function* () {
      for (let i = 1; i <= n; i++) {
        const q = add(o, d, (L * i) / n),
          b = dim().getBlock({ x: q.x, y: q.y - 0.5, z: q.z });
        if (!b || b.isAir || b.isLiquid) return;
        f.e.teleport(q, { rotation: f.e.getRotation() });
        yield 1;
      }
    })(),
    () => alive(f),
    'glide',
  );
}
/** 敵の技。敵の表(data/enemies.js)の special と同じ名前。ボスの手下には、出すときに別の技を持たせられる(bosses/common.js の minion) */
export const SPECIAL = {
  lunge: {
    range: [2.4, 8],
    cd: [110, 190],
    run(f, p) {
      const o = { ...f.e.location },
        d = dirTo(o, p.location);
      hold(f);
      face(f, p.location);
      anim(f, 'lunge');
      hazard(f, { k: 'line', l: o, d, len: 6, w: 0.8 }, 13, 0, { kb: 0, color: 'red' });
      later(12, () => {
        if (!alive(f)) return;
        const v = VOICE[f.def.snd];
        snd(v[0], o, 1, v[2] * 1.2);
        f.e.applyKnockback({ x: d.x * 2.6, z: d.z * 2.6 }, 0.28);
        const hit = new Set();
        script(
          (function* () {
            for (let i = 0; i < 9; i++) {
              for (const q of players())
                if (!hit.has(q.id) && d3(q.location, f.e.location) < 1.5 + f.def.box[0] / 2) {
                  hit.add(q.id);
                  hurtPlayer(q, f, 1.35, { from: o, kb: 0.7 });
                }
              yield 1;
            }
            go(f);
          })(),
          () => alive(f),
        );
      });
    },
  },
  slam: {
    range: [0, 5],
    cd: [120, 200],
    run(f, p) {
      const o = { ...f.e.location },
        d = dirTo(o, p.location),
        l = add(o, d, 1.8);
      hold(f);
      face(f, p.location);
      anim(f, 'slam');
      hazard(f, { k: 'circle', l, r: 3.4 }, 21, 1.7, {
        kb: 1.1,
        up: 0.45,
        then: () => {
          fx.wave(l, 4.2, 'brown', 0.4);
          fx.burst('smoke', up(l, 0.3), 'gray', 10, 1.4);
          snd('random.explode', l, 0.6, 0.8);
        },
      });
      later(32, () => go(f));
    },
  },
  spore: {
    range: [0, 5],
    cd: [160, 240],
    run(f) {
      const l = { ...f.e.location };
      hold(f);
      anim(f, 'cast');
      fx.burst('gather', up(l, 1), 'venom', 16, 1.6);
      fx.tele(l, 3.2, 18, 'green');
      later(18, () => {
        if (!alive(f)) return;
        go(f);
        snd('mob.slime.squish', l, 1, 0.6);
        fx.pool(l, 3.2, 'venom', 4);
        script(
          (function* () {
            for (let i = 0; i < 6; i++) {
              fx.burst('smoke', up(l, 0.4), 'venom', 7, 2);
              for (const q of players()) if (inside({ k: 'circle', l, r: 3.2 }, q.location)) hurtPlayer(q, f, 0.38, {});
              yield 13;
            }
          })(),
        );
      });
    },
  },
  curse: {
    range: [2, 14],
    cd: [110, 170],
    run(f, p) {
      const l = { ...p.location };
      anim(f, 'cast');
      hazard(f, { k: 'circle', l, r: 2.2 }, 25, 1.5, {
        kb: 0.2,
        color: 'purple',
        warn: 'mob.evocation_illager.prepare_attack',
        pitch: 1.4,
        then: () => {
          fx.beam(l, 'purple', 3, 2, 0.5);
          fx.burst('burst', up(l, 0.5), 'purple', 16, 1);
          snd('mob.evocation_illager.cast_spell', l, 0.7, 1.2);
        },
      });
    },
  },
  breath: {
    range: [0, 6],
    cd: [120, 190],
    run(f, p) {
      const o = { ...f.e.location },
        d = dirTo(o, p.location),
        sh = { k: 'cone', l: o, d, ang: 60, r: 6 };
      hold(f);
      face(f, p.location);
      anim(f, 'breath');
      hazard(f, sh, 18, 0.7, { kb: 0.3, warn: 'mob.strider.idle' });
      script(
        (function* () {
          yield 18;
          for (let i = 0; i < 6; i++) {
            for (let q = 1; q < 6; q += 1.6) fx.burst('flames', up(add(o, d, q), 0.6), 'orange', 4, q * 0.3);
            if (i % 2 === 0) snd('mob.ghast.fireball', o, 0.4, 0.8);
            if (i === 2 || i === 4)
              for (const q of players()) if (inside(sh, q.location)) hurtPlayer(q, f, 0.6, { from: o, kb: 0.2 });
            yield 4;
          }
          go(f);
        })(),
        () => alive(f),
      );
    },
  },
  line: {
    range: [2, 8],
    cd: [110, 170],
    run(f, p) {
      const o = { ...f.e.location },
        d = dirTo(o, p.location),
        sh = { k: 'line', l: o, d, len: 8, w: 1 };
      hold(f);
      face(f, p.location);
      anim(f, 'thrust');
      hazard(f, sh, 17, 1.8, {
        kb: 0.9,
        warn: 'item.trident.return',
        pitch: 0.7,
        then: () => {
          glide(f, d, 5.5, 5);
          for (let q = 1; q < 8; q += 1.2) fx.slash(up(add(o, d, q), 1), 'red', 1.1);
          snd('item.trident.riptide_1', o, 0.8, 0.9);
        },
      });
      later(30, () => go(f));
    },
  },
  /** ゼフィルが召集した黒騎士。舞台が広いので、近くの人は大きく払い、離れた人へは長く突きぬける */
  squad: {
    range: [0, 15],
    cd: [110, 170],
    run(f, p) {
      const o = { ...f.e.location },
        d = dirTo(o, p.location);
      hold(f);
      face(f, p.location);
      if (hd(o, p.location) < 4.5) {
        later(7, () => alive(f) && anim(f, 'swing'));
        hazard(f, { k: 'cone', l: o, d, r: 6.5, ang: 160 }, 22, 1.7, {
          kb: 0.8,
          warn: 'item.trident.return',
          pitch: 0.9,
          then: () => {
            for (const a of [-60, -20, 20, 60]) fx.slash(up(add(o, rotY(d, a), 4), 1), 'red', 1.8);
            snd('item.trident.throw', o, 0.8, 0.7);
          },
        });
      } else {
        anim(f, 'thrust');
        hazard(f, { k: 'line', l: o, d, len: 16, w: 1.7 }, 18, 1.8, {
          kb: 0.9,
          warn: 'item.trident.return',
          pitch: 0.7,
          then: () => {
            glide(f, d, 12, 6);
            for (let q = 1; q < 16; q += 1.6) fx.slash(up(add(o, d, q), 1), 'red', 1.6);
            snd('item.trident.riptide_1', o, 0.8, 0.9);
          },
        });
      }
      later(34, () => go(f));
    },
  },
};
// ---- 弾 ---- 本体の弾は「撃った敵」が分からず、当たっても効かせられないので、こちらで撃つ
/** 撃ち始める距離 */
export const REACH = 14,
  /** 弾の種類。敵の表(data/enemies.js)の rng と同じ名前 */
  SHOT = {
    venom: {
      color: 'venom',
      speed: 1,
      size: 0.22,
      mult: 0.8,
      cd: [50, 70],
      snd: ['random.bow', 0.8, 0.9],
      hit: (r, p, f) => {
        if (Math.random() < 0.5) r.poison = { n: 3, src: f };
      },
    },
    sand: { color: 'sand', speed: 0.75, size: 0.34, mult: 0.8, cd: [60, 84], snd: ['mob.breeze.shoot', 0.7, 0.8] },
    ice: {
      color: 'cyan',
      speed: 0.64,
      size: 0.36,
      mult: 0.8,
      cd: [54, 76],
      snd: ['mob.snowgolem.shoot', 0.9, 0.7],
      hit: (r, p) => p.addEffect('slowness', 30, { amplifier: 1, showParticles: false }),
    },
    fire: { color: 'orange', speed: 0.74, size: 0.36, mult: 0.85, cd: [48, 70], snd: ['mob.blaze.shoot', 0.7, 1.1] },
    dark: {
      color: 'purple',
      speed: 0.6,
      size: 0.4,
      mult: 0.9,
      homing: 0.045,
      cd: [58, 80],
      snd: ['mob.shulker.shoot', 0.9, 0.7],
    },
  };
const muzzle = f => up(f.e.location, f.def.box[1] * 0.72),
  chest = p => up(p.location, 1.1);
function volley(f, p, K) {
  face(f, p.location);
  anim(f, 'aim');
  fx.burst('gather', muzzle(f), K.color, 10, 0.7);
  later(
    10,
    () => {
      if (!alive(f) || !p.isValid || P(p).ko) return;
      const o = muzzle(f),
        T = chest(p);
      if (d3(o, T) > REACH + 4) return;
      face(f, p.location);
      snd(K.snd[0], o, K.snd[1], K.snd[2]);
      shoot({
        src: f,
        pos: o,
        dir: unit({ x: T.x - o.x, y: T.y - o.y, z: T.z - o.z }),
        speed: K.speed,
        color: K.color,
        size: K.size,
        r: 0.28,
        life: Math.ceil(20 / K.speed),
        mult: K.mult,
        homing: K.homing,
        target: p,
        onHit: q => {
          const r = P(q);
          if (r.guard <= now()) K.hit?.(r, q, f);
        },
      });
    },
    'volley',
  );
}
export function tickAI() {
  const t = now();
  const ps = players().filter(p => P(p).d.cls && !P(p).ko);
  if (!ps.length) return;
  for (const f of foes.values()) {
    if (!alive(f) || f.boss) continue;
    f.last = f.e.location;
    const K = SHOT[f.def.rng];
    if (K && t >= (f.aim ??= t + irnd(24, 60))) {
      const o = muzzle(f),
        p =
          f.e.getEffect('slowness')?.amplifier >= 5
            ? null
            : ps
                .map(q => /** @type {[number, any]} */ ([d3(q.location, f.last), q]))
                .filter(([d]) => d < REACH)
                .sort((a, b) => a[0] - b[0])
                .find(([, q]) => clear(o, chest(q)))?.[1];
      if (!p) f.aim = t + 8;
      else {
        f.aim = t + irnd(...K.cd);
        f.next = Math.max(f.next, t + 26);
        safe(() => volley(f, p, K), 'volley');
        continue;
      }
    }
    const s = SPECIAL[f.special ?? f.def.special];
    if (!s || t < f.next) continue;
    let b = null,
      bd = 1e9;
    for (const p of ps) {
      const d = d3(p.location, f.last);
      if (d < bd) {
        bd = d;
        b = p;
      }
    }
    if (
      !b ||
      bd < s.range[0] ||
      bd > s.range[1] ||
      Math.abs(b.location.y - f.last.y) > 3 ||
      (f.def.special === 'spore' && foeR(f) > 0.7)
    ) {
      f.next = t + 8;
      continue;
    }
    if (f.e.getEffect('slowness')?.amplifier >= 5) {
      f.next = t + 20;
      continue;
    }
    f.next = t + irnd(...s.cd);
    if (K) f.aim = Math.max(f.aim, t + 34);
    safe(() => s.run(f, b), 'sp');
  }
}

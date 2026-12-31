// プレイヤーの通常攻撃とスキル
import { world } from '@minecraft/server';
import { SKILLS, STAR_MP } from '../data/classes.js';
import { P, dirty } from '../core/store.js';
import { S, mp, heal, skillPow, learned } from '../core/stats.js';
import { strike, aoe, foes, foesNear, alive, shoot, slow } from '../core/combat.js';
import { dim, now, players, d3, hd, flat, rotY, add, up, unit, rnd, later, safe, script } from '../core/util.js';
import { footer } from '../core/screen.js';
import { fx, snd, psnd } from '../core/fx.js';
const eye = p => {
  const h = p.getHeadLocation();
  return { x: h.x, y: h.y - 0.15, z: h.z };
};
const anim = (p, a) => safe(() => p.playAnimation('animation.aster.' + a, { blendOutTime: 0.1 }));
const err = (p, t) => {
  footer(p, `§c${t}`);
  P(p).silent = now() + 14;
  psnd(p, 'note.bass', 0.5, 0.8);
};
/** 視線に近い敵 */
export function aim(p, range = 26, deg = 16) {
  const o = eye(p),
    v = p.getViewDirection();
  let b = null,
    bs = Math.cos((deg * Math.PI) / 180);
  for (const f of foes.values()) {
    if (!alive(f)) continue;
    const l = f.e.location,
      q = { x: l.x - o.x, y: l.y + f.def.box[1] * 0.55 - o.y, z: l.z - o.z },
      d = Math.hypot(q.x, q.y, q.z);
    if (d > range || d < 0.1) continue;
    const c = (q.x * v.x + q.y * v.y + q.z * v.z) / d + Math.min(0.06, (f.def.box[0] / d) * 0.12);
    if (c > bs) {
      bs = c;
      b = f;
    }
  }
  return b;
}
/** 短い手引き。画面の下に、少しの間だけ出す */
const tip = (p, t) => {
  footer(p, `§7${t}`);
  P(p).silent = now() + 40;
};
/** 魔導士の星弾。MPが足りないときは、弾けない弱い弾になる */
export function star(p) {
  const r = P(p),
    d = r.d,
    t = now();
  if (d.cls !== 'mage' || r.ko || t < r.next) return;
  r.next = t + 12;
  const full = d.mp >= STAR_MP;
  if (full) d.mp -= STAR_MP;
  else if (t > (r.dimT ?? 0)) {
    r.dimT = t + 400;
    tip(p, 'MPが足りず、星弾が弱くなっている。手を休めると、MPが戻る');
  }
  shoot({
    owner: p,
    pos: eye(p),
    dir: p.getViewDirection(),
    speed: 1.5,
    life: 17,
    color: full ? 'purple' : 'gray',
    size: full ? 0.28 : 0.16,
    r: 0.4,
    target: aim(p, 25, 12),
    homing: 0.2,
    onHit: (f, l) => {
      strike(p, f, full ? 1.1 : 0.35, { kb: 0.2 });
      if (!full) return;
      fx.wave(l, 1.8, 'purple', 0.3);
      for (const o of foesNear(l, 1.8)) if (o !== f) strike(p, o, 0.5, {});
    },
  });
  snd('mob.blaze.shoot', p.location, full ? 0.25 : 0.15, full ? 1.9 : 2.4);
  anim(p, 'p_shoot');
}
// ---- 弓: 「使う」を押している間は引き、離すと放つ ----
/** いっぱいまで引く時間(ティック)。本体の弓と同じ1秒。疾風の加護の間は、速く引ける */
const PULL = r => (r.gale > now() ? 12 : 20);
/** これより早く離すと、放てない */
const PULL_MIN = 5;
/** いっぱいまで引いた矢の威力(攻撃力の倍率) */
export const ARROW = 3.0;
/** いま引いている割合(0から1)。引いていなければ0 */
export const pulled = r => (r.pull ? Math.min(1, (now() - r.pull) / PULL(r)) : 0);
/** 引きはじめる。auto は、離した合図が届かない引き方。いっぱいになったら、ひとりでに放つ */
export function draw(p, auto = false) {
  const r = P(p),
    t = now();
  if (r.d.cls !== 'bow' || r.ko || r.scene || r.ui || r.pull) return;
  r.pull = r.drawT = t;
  snd('leashknot.place', p.location, 0.35, 1.5);
  // 引ききったときを、音と光で知らせる
  script(
    (function* () {
      while (pulled(r) < 1) yield 1;
      psnd(p, 'note.hat', 0.7, 1.7);
      fx.burst('sparks', add(eye(p), p.getViewDirection(), 0.9), 'cyan', 5, 0.15);
      if (auto) loose(p);
    })(),
    () => p.isValid && r.pull === t,
  );
}
/** 引くのをやめる(持ち物の枠を替えたときなど)。矢は放たない */
export const relax = p => {
  P(p).pull = 0;
};
/** 離して、放つ */
export function loose(p) {
  const r = P(p),
    t = now(),
    n = r.pull ? t - r.pull : 0,
    k = pulled(r);
  r.pull = 0;
  if (!n || r.d.cls !== 'bow' || r.ko || r.scene || r.ui) return;
  if (n < PULL_MIN) {
    if (t > (r.shotT ?? -999) + 200) tip(p, '「使う」を押し続けて弓を引き、離すと放つ');
    return;
  }
  // 引いた長さと威力の関係は、本体の弓と同じ。半分しか引かないと、威力は4割ほど
  const w = (k * k + k * 2) / 3,
    g = r.gale > t;
  r.shotT = t;
  shoot({
    owner: p,
    pos: eye(p),
    dir: p.getViewDirection(),
    speed: 1.1 + 1.3 * w,
    life: 13,
    color: g ? 'green' : 'cyan',
    size: 0.14 + 0.1 * w,
    r: 0.3,
    // いっぱいまで引いた矢は、敵を貫いて押し返す。よけて走ると引きがゆるみ、続けては放てないので、群れに囲まれやすい
    pierce: k >= 1,
    target: aim(p, 28, 9),
    homing: 0.16,
    onHit: f => strike(p, f, ARROW * w, { kb: 0.2 + 1.2 * w }),
  });
  snd('random.bow', p.location, 0.3 + 0.3 * w, 0.8 + 0.4 * w);
  anim(p, 'p_shoot');
}
/** 弓で「攻撃」したとき。矢は出ない。前の版の遊び方のままの人に、放ち方を知らせる */
export const swingBow = p => {
  const r = P(p);
  if (!r.pull && now() > (r.shotT ?? -999) + 400) tip(p, '矢は、「使う」を押し続けて弓を引き、離すと放つ');
};
/** 剣を振ったとき、直接当てた相手のほかも浅く斬る */
export function cleave(p) {
  const r = P(p),
    t = now();
  if (r.d.cls !== 'sword' || t < r.next) return;
  r.next = t + 9;
  later(2, () => {
    const v = flat(p.getViewDirection()),
      l = p.location;
    for (const f of foesNear(l, 3.1, 2.5)) {
      if (t - (f.native ?? -99) < 8) continue;
      const q = f.e.location,
        d = Math.hypot(q.x - l.x, q.z - l.z);
      if (d < 1.2 || ((q.x - l.x) * v.x + (q.z - l.z) * v.z) / d > 0.5) {
        f.native = now();
        strike(p, f, 0.9, { kb: 0.35 });
        fx.slash(up(q, f.def.box[1] * 0.6), 'white', 1);
      }
    }
  });
}
export function guard(p) {
  const r = P(p),
    t = now();
  if ((r.cd.guard ?? 0) > t) return;
  r.cd.guard = t + 50;
  r.guard = t + 20;
  anim(p, 'p_guard');
  snd('item.shield.block', p.location, 0.5, 1.5);
  fx.burst('sparks', add(up(p.location, 1.2), flat(p.getViewDirection()), 0.7), 'cyan', 6, 0.3);
}
const buff = (p, k, n) => {
  P(p)[k] = now() + n;
};
/** スキルの段階を、初めから何回上げたか。威力のないスキルは、これで効果を伸ばす */
const raised = (p, id) => (P(p).d.sk[id] ?? 1) - 1;
const party = (p, r) =>
  players().filter(q => q.dimension.id === p.dimension.id && d3(q.location, p.location) <= r && P(q).d.cls && !P(q).ko);
const DO = {
  spin(p, w) {
    anim(p, 'p_spin');
    const l = p.location;
    fx.slash(up(l, 1), 'cyan', 3.4);
    fx.wave(l, 4, 'cyan', 0.4);
    snd('item.trident.riptide_1', l, 0.6, 1.4);
    aoe(p, up(l, 1), 4, w, { skill: 1, kb: 0.8 });
  },
  dash(p, w) {
    const v = flat(p.getViewDirection()),
      once = new Set(),
      r = P(p);
    r.invul = now() + 12;
    p.applyKnockback({ x: v.x * 3.4, z: v.z * 3.4 }, 0.12);
    snd('item.trident.riptide_2', p.location, 0.7, 1.3);
    script(
      (function* () {
        for (let i = 0; i < 9; i++) {
          fx.trail(up(p.location, 0.9), 'cyan', 0.9, 0.3);
          aoe(p, up(p.location, 1), 1.9, w, {
            skill: 1,
            once,
            each: f => fx.slash(up(f.e.isValid ? f.e.location : p.location, 1), 'cyan', 1.6),
          });
          yield 1;
        }
      })(),
      () => p.isValid,
    );
  },
  oath(p) {
    snd('beacon.activate', p.location, 1, 1.4);
    for (const q of party(p, 8)) {
      buff(q, 'oath', 160);
      heal(q, S(q).maxHp * (0.15 + 0.02 * raised(p, 'oath')));
      fx.rune(q.location, 2, 'gold', 2);
      fx.burst('rise', up(q.location, 0.4), 'gold', 14, 0.8);
    }
  },
  starfall(p, w) {
    const r = P(p),
      v = flat(p.getViewDirection());
    r.invul = now() + 26;
    anim(p, 'p_slam');
    p.applyKnockback({ x: v.x * 1.1, z: v.z * 1.1 }, 0.85);
    snd('item.trident.riptide_3', p.location, 0.7, 1);
    const g = add(p.location, v, 3);
    fx.rune(g, 6, 'gold', 0.9);
    later(15, () => {
      const l = { ...p.location, y: g.y };
      safe(() => p.applyKnockback({ x: 0, z: 0 }, -1));
      for (let i = 0; i < 6; i++) fx.fall({ x: l.x + rnd(-4, 4), y: l.y, z: l.z + rnd(-4, 4) }, 'gold', 9, 0.4, 0.25);
      later(4, () => {
        fx.wave(l, 7, 'gold', 0.6);
        fx.burst('sparks', up(l, 0.5), 'gold', 30, 1.5);
        snd('random.explode', l, 0.9, 1.3);
        aoe(p, up(l, 1), 6, w, { skill: 1, kb: 1.4 });
        shake(l, 0.35);
      });
    });
  },
  triple(p, w) {
    const v = p.getViewDirection(),
      t = aim(p, 28, 14);
    for (const a of [-9, 0, 9]) {
      const h = rotY({ x: v.x, z: v.z }, a),
        k = Math.hypot(v.x, v.z);
      shoot({
        owner: p,
        pos: eye(p),
        dir: unit({ x: h.x, y: v.y, z: h.z }),
        speed: 2.3,
        life: 13,
        color: 'green',
        size: 0.28,
        r: 0.4,
        target: t,
        homing: 0.22,
        onHit: f => strike(p, f, w, { skill: 1, kb: 0.2 }),
      });
    }
    snd('random.bow', p.location, 0.8, 1);
    anim(p, 'p_shoot');
  },
  bind(p, w) {
    shoot({
      owner: p,
      pos: eye(p),
      dir: p.getViewDirection(),
      speed: 2.6,
      life: 13,
      color: 'purple',
      size: 0.4,
      r: 0.7,
      pierce: true,
      target: aim(p, 30, 10),
      homing: 0.1,
      onHit: f => {
        strike(p, f, w, { skill: 1 });
        slow(f, 80, 6);
        fx.rune(f.e.isValid ? f.e.location : p.location, 1.2, 'purple', 1.5);
      },
    });
    snd('item.trident.throw', p.location, 0.9, 0.8);
    anim(p, 'p_shoot');
  },
  gale(p) {
    const n = 200 + 10 * raised(p, 'gale');
    buff(p, 'gale', n);
    p.addEffect('speed', n, { amplifier: 1, showParticles: false });
    snd('mob.phantom.swoop', p.location, 0.8, 1.5);
    fx.wave(p.location, 3, 'green', 0.5);
    fx.burst('leaves', up(p.location, 1), 'green', 24, 1);
  },
  meteor(p, w) {
    const o = eye(p),
      v = p.getViewDirection(),
      f = aim(p, 26, 14);
    let g = f ? { ...f.e.location } : null;
    if (!g) {
      const b = dim().getBlockFromRay(o, v, { maxDistance: 22, includePassableBlocks: false });
      g = b ? { x: b.block.x + 0.5, y: b.block.y + 1, z: b.block.z + 0.5 } : { ...add(o, v, 14), y: p.location.y };
    }
    fx.rune(g, 4.5, 'gold', 2.4);
    snd('beacon.power', p.location, 0.8, 1.6);
    anim(p, 'p_cast');
    script(
      (function* () {
        yield 8;
        for (let i = 0; i < 8; i++) {
          const a = rnd(6.28),
            q = i % 2 ? rnd(0, 1.2) : rnd(1, 3.4),
            l = { x: g.x + Math.cos(a) * q, y: g.y, z: g.z + Math.sin(a) * q };
          fx.fall(l, 'gold', 10, 0.35, 0.22);
          later(4, () => {
            fx.wave(l, 2.6, 'gold', 0.3);
            fx.burst('sparks', up(l, 0.3), 'gold', 8, 0.4);
            snd('random.bowhit', l, 0.8, 0.8);
            aoe(p, up(l, 1), 2.6, w, { skill: 1 });
          });
          yield 5;
        }
      })(),
      () => p.isValid,
    );
  },
  fireball(p, w) {
    shoot({
      owner: p,
      pos: eye(p),
      dir: p.getViewDirection(),
      speed: 1.3,
      life: 20,
      color: 'orange',
      size: 0.55,
      r: 0.5,
      target: aim(p, 26, 12),
      homing: 0.16,
      onHit: () => {},
      onEnd: l => {
        fx.wave(l, 3.4, 'orange', 0.4);
        fx.burst('flames', l, 'orange', 22, 0.9);
        snd('random.explode', l, 0.7, 1.4);
        aoe(p, l, 3, w, { skill: 1, kb: 0.6 });
      },
    });
    snd('mob.ghast.fireball', p.location, 0.5, 1.2);
    anim(p, 'p_shoot');
  },
  frost(p, w) {
    const l = p.location;
    anim(p, 'p_cast');
    fx.wave(l, 5.6, 'cyan', 0.5);
    fx.rune(l, 5, 'cyan', 1);
    fx.burst('snow', up(l, 0.8), 'white', 40, 2.4);
    snd('random.glass', l, 0.8, 0.7);
    aoe(p, up(l, 1), 5, w, { skill: 1, each: f => slow(f, 80, 3) });
  },
  heal(p) {
    anim(p, 'p_cast');
    for (const q of party(p, 10)) {
      heal(q, S(q).maxHp * (0.35 + 0.03 * raised(p, 'heal')));
      fx.beam(q.location, 'green', 3, 1, 1);
      fx.burst('rise', up(q.location, 0.3), 'green', 18, 0.8);
    }
    snd('random.orb', p.location, 0.8, 0.6);
    snd('beacon.power', p.location, 0.5, 1.8);
  },
  thunder(p, w) {
    anim(p, 'p_cast');
    const l = p.location,
      v = flat(p.getViewDirection());
    const T = foesNear(l, 13, 7)
      .sort((a, b) => {
        const s = f => {
          const q = f.e.location,
            d = hd(q, l);
          return d - (5 * ((q.x - l.x) * v.x + (q.z - l.z) * v.z)) / (d || 1);
        };
        return s(a) - s(b);
      })
      .slice(0, 6);
    snd('ambient.weather.thunder', l, 0.4, 1.6);
    const hits = T.length === 1 ? [T[0], T[0], T[0]] : T;
    hits.forEach((f, i) =>
      later(3 + i * 4, () => {
        if (!alive(f)) return;
        const q = { ...f.e.location };
        fx.bolt(q, 'gold', 6, 1.2);
        fx.burst('sparks', up(q, 0.6), 'gold', 14, 0.5);
        snd('ambient.weather.lightning.impact', q, 0.4, 1.7);
        strike(p, f, w, { skill: 1 });
      }),
    );
    return T.length > 0;
  },
};
export const shake = (l, i = 0.3, d = 0.3) => {
  for (const p of players())
    if (d3(p.location, l) < 22)
      safe(() => p.camera.addShake({ duration: d, intensity: i, type: /** @type {any} */ ('Positional') }));
};
export function cast(p, id) {
  const r = P(p),
    k = SKILLS[id],
    d = r.d,
    t = now();
  if (!k || k.cls !== d.cls || r.ko) return false;
  if (!learned(d).includes(id)) {
    err(p, `${k.name}はLv${k.lv}で覚えます`);
    return false;
  }
  const left = (r.cd[id] ?? 0) - t;
  if (left > 0) {
    err(p, `${k.name} あと${(left / 20).toFixed(1)}秒`);
    return false;
  }
  if (d.mp < k.mp) {
    err(p, `MPが足りない (必要なMP ${k.mp})`);
    return false;
  }
  if (DO[id](p, k.pow ? skillPow(p, id) : 0) === false) {
    err(p, '近くに敵がいない');
    return false;
  }
  d.mp -= k.mp;
  const cd = Math.round(k.cd * 20 * (1 - S(p).cdr));
  r.cd[id] = t + cd;
  safe(() => p.startItemCooldown('aster_' + id, cd));
  r.combat = Math.max(r.combat, t - 60);
  dirty(p);
  return true;
}

// 戦闘: 敵の登録とダメージ計算。敵の体力は1000を満タンとする割合で持つ
import { world, system } from '@minecraft/server';
import { ENEMIES, BOSSES, base } from '../data/enemies.js';
import { MATS } from '../data/items.js';
import { named } from '../data/yomi.js';
import { P, dirty } from './store.js';
import { S, K, hpC, heal, mp, variance, gainExp, gold, mat } from './stats.js';
import { dim, now, players, d3, hd, flat, dirTo, rnd, safe, clamp, up, later, unit, add, clear, rotY } from './util.js';
import { fx, floatText, snd, VOICE } from './fx.js';
import { ruby } from './ruby.js';
import G from '../data/glyph.js';
export const foes = new Map();
/** 出来事のたびに呼ぶ処理。uphold は、倒れるはずの人を支えたら true を返す */
export const on = { kill: [], knockout: null, uphold: null };
const UNIT = 1000;
export const alive = f => !!f && !f.dead && f.e.isValid;
const hc = f => f.e.getComponent('minecraft:health');
export const foeHp = f => (alive(f) ? (hc(f).currentValue / UNIT) * f.maxHp : 0);
export const foeR = f => (alive(f) ? hc(f).currentValue / UNIT : 0);
export const setFoeR = (f, r) => hc(f).setCurrentValue(clamp(r, 0.001, 1) * UNIT);
// 目盛りは同じ文字を並べ、減った分は色だけを変える(幅がそろい、すき間ができない)。明るい色=1、暗い色=半分、灰色=空
/** 画面のHP・MPなどの目盛り。n個のアイコンが、1つにつき4段階で減る */ export const bar = (r, k = 'h', n = 8) => {
  const v = clamp(r || 0, 0, 1) * n;
  let t = '';
  for (let i = 0; i < n; i++) t += G[k + clamp(Math.ceil((v - i) * 4), 0, 4)];
  return t;
};
/** 敵の名札の目盛り。名札にはアイコンが使えないので、本体の文字を色分けして並べる */ export const tagBar = (
  r,
  n = 10,
) => {
  const v = Math.ceil(clamp(r || 0, 0, 1) * n * 2),
    a = v >> 1,
    b = v & 1,
    c = G.tagCell;
  return (a ? '§c' + c.repeat(a) : '') + (b ? '§4' + c : '') + (a + b < n ? '§8' + c.repeat(n - a - b) : '');
};
/** 名札は、近くに見えている敵と、いま戦っている敵にだけ出す(遠くの敵の居場所が分かってしまわないように) */
const NEAR = 12;
export function tickTags() {
  const t = now(),
    ps = players();
  for (const f of foes.values()) {
    if (f.boss || !alive(f)) continue;
    const l = f.e.location,
      hot = t - (f.hot ?? -999) < 80,
      c = up(l, f.def.box[1] * 0.7);
    if (
      ps.some(p => {
        const d = d3(p.location, l),
          see = hot ? d < 32 : d < (f.def.prop ? 20 : NEAR) && clear(p.getHeadLocation(), c);
        if (see) f.known = P(p).d.book[f.type]; // 倒したことのない敵の名前には、読みを添える
        return see;
      })
    )
      f.seen = t;
    retag(f, t - (f.seen ?? -999) < 20);
  }
}
export function retag(f, show) {
  if (f.boss || !f.e.isValid) return;
  const t = !show
    ? ''
    : ruby(
        `${f.elite ? '§6' + G.tagElite : f.def.prop ? '§d' : '§f'}${f.def.prop ? '' : `Lv${f.lv} `}${named(f.def.name, f.known)}\n${tagBar(foeR(f))}`,
        true,
      );
  if (t !== (f.tag ?? '')) f.e.nameTag = f.tag = t;
}
export function spawnFoe(type, loc, o = {}) {
  const boss = !!BOSSES[type],
    def = BOSSES[type] ?? ENEMIES[type],
    lv = o.lv ?? def.lv,
    b = base(lv),
    n = o.party ?? 1,
    el = !!o.elite;
  const e = dim().spawnEntity('aster:' + type, loc);
  const maxHp = Math.round((def.maxHp ?? b.hp * def.hp * (el ? 2.6 : 1)) * (o.hpMul ?? 1) * (1 + 0.6 * (n - 1)));
  const f = {
    id: e.id,
    e,
    type,
    def,
    boss,
    elite: el,
    lv,
    maxHp,
    atk: b.atk * (def.atk ?? 1.15) * (el ? 1.25 : 1) * (o.atkMul ?? 1),
    df: b.def,
    room: o.room,
    field: !!o.field,
    n,
    by: new Set(),
    mod: 1,
    next: now() + 40 + Math.random() * 60,
    expMul: o.expMul ?? 1,
    loot: o.loot ?? 1, // お金と素材の倍率
  };
  e.setDynamicProperty('k', 'foe');
  foes.set(e.id, f);
  if (o.yaw !== undefined) e.setRotation({ x: 0, y: o.yaw });
  if (!boss && !o.quiet) fx.burst('smoke', up(loc, 0.6), 'gray', 5, 0.5);
  return f;
}
export function removeFoe(f) {
  foes.delete(f.id);
  f.dead = true;
  if (f.e.isValid) f.e.remove();
}
/** プレイヤー→敵のダメージ量 */
export function calc(p, f, mult, o = {}) {
  const s = S(p),
    r = P(p),
    t = now(),
    k = K(r.d.lv);
  let d = ((s.atk * mult * k) / (k + f.df)) * variance();
  if (r.aid) d *= 1.5;
  if (r.bento > t) d *= 1.1;
  const crit = Math.random() < s.crit + (r.gale > t ? 0.2 : 0) + (o.crit ?? 0);
  if (crit) d *= s.critd;
  return { d: Math.max(1, Math.round(d * f.mod)), crit };
}
function hitFx(p, f, d, crit, o) {
  const r = P(p);
  probe.hit?.(p, f, d, o);
  r.combat = now();
  f.by.add(p.id);
  f.hot = now();
  f.known = r.d.book[f.type];
  if (!f.e.isValid) return;
  f.onHit?.(p);
  const l = f.e.location,
    h = f.def.box[1];
  if (r.d.opt.dmg)
    floatText(
      { x: l.x, y: l.y + Math.min(h, 3) + 0.2, z: l.z },
      f.mod < 0.5 ? `§8${d}` : crit ? `§6§l${d}!` : o.skill ? `§b${d}` : `§f${d}`,
      { scale: crit ? 1.5 : o.skill ? 1.2 : 1 },
    );
  if (!f.dead) retag(f, true);
  const s = S(p);
  if (s.leech) heal(p, Math.max(1, d * s.leech), false);
  // 斬るたびにMPとHPが戻るのは、敵のすぐそばで戦う剣士だけ。まとめて斬っても、HPが戻るのは1度
  if (!o.skill && r.d.cls === 'sword') {
    mp(p, 1.5 + s.maxMp * 0.012);
    if (now() - (r.drain ?? -99) >= 8) {
      r.drain = now();
      heal(p, s.maxHp * 0.02, false);
    }
  }
  if (crit) {
    snd('random.orb', l, 0.4, 1.6);
    fx.burst('sparks', up(l, h * 0.6), 'gold', 8, 0.3);
  }
}
/** 戦う人数が変わったら最大HPを合わせる(残りの割合はそのまま) */
export function setParty(f, n) {
  if (n < 1 || n === f.n) return;
  f.maxHp = Math.round((f.maxHp * (1 + 0.6 * (n - 1))) / (1 + 0.6 * (f.n - 1)));
  f.n = n;
}
/** スキル・弾・範囲攻撃による直接ダメージ(無敵時間を受けない) */
export function strike(p, f, mult, o = {}) {
  if (!alive(f) || f.invul) return 0;
  const { d, crit } = calc(p, f, mult, o);
  f.e.applyDamage((d / f.maxHp) * UNIT, { cause: 'override', damagingEntity: p });
  hitFx(p, f, d, crit, o);
  if (o.kb && f.e.isValid && !f.boss)
    safe(() => {
      const v = dirTo(p.location, f.e.location),
        k = o.kb * (1 - (f.def.kb ?? 0));
      f.e.applyKnockback({ x: v.x * k, z: v.z * k }, 0.22 * Math.min(1, k));
    });
  return d;
}
export const foesNear = (l, r, dy = 4) =>
  [...foes.values()].filter(
    f =>
      alive(f) &&
      hd(f.e.location, l) <= r + f.def.box[0] / 2 &&
      Math.abs(f.e.location.y + f.def.box[1] / 2 - l.y) < dy + f.def.box[1] / 2,
  );
export const aoe = (p, l, r, mult, o = {}) => {
  let n = 0;
  for (const f of foesNear(l, r))
    if (!o.once?.has(f.id)) {
      o.once?.add(f.id);
      if (strike(p, f, mult, o)) {
        n++;
        o.each?.(f);
      }
    }
  return n;
};
export const slow = (f, ticks, amp) =>
  safe(() => f.e.addEffect('slowness', ticks, { amplifier: f.boss ? Math.min(1, amp) : amp, showParticles: false }));
const mitig = r =>
  (r.guard > now() ? 0.3 : 1) * (r.oath > now() ? 0.5 : 1) * (r.gale > now() ? 0.8 : 1) * (r.aid ? 0.4 : 1);
/** 傷を受けたあと、次の攻撃を受けない長さ */
const mercyTicks = r => (r.aid && !r.d.flags.frail ? 20 : 10);
/** 威力の代わりに渡すと、当たった人は、かならず倒れる(ノクスの大技)。受け流しも、旅人の灯火の守りも、傷を受けたすぐあとの無敵も効かない。スキルの無敵は効く。倒れるはずの人を灯火が支えるのは、この傷でも同じ */
export const FATAL = 99;
/** 灯火モードの人が受け流している間は、0(当たらない)を返す。どの攻撃でも倒れるので、減らすだけでは受け流せない */
const calcP = (r, src, mult, s) => {
  if (mult === FATAL) return s.maxHp;
  if (r.d.flags.frail && r.guard > now()) return 0;
  const k = K(src.lv);
  return Math.max(1, Math.round(((src.atk * mult * k) / (k + s.def)) * variance() * mitig(r)));
};
/** 敵→プレイヤー(技によるもの)。o.floor は、立っている間くり返し焼く床の傷。弾くと、奥へ押しもどされて出られなくなる */
export function hurtPlayer(p, src, mult = 1, o = {}) {
  const r = P(p),
    fatal = mult === FATAL;
  if (!p.isValid || r.invul > now() || r.ko || !r.d.cls || (r.mercy > now() && !fatal)) return 0;
  r.mercy = now() + mercyTicks(r);
  r.foe = src;
  const s = S(p),
    d = calcP(r, src, mult, s),
    g = r.guard > now() && !fatal;
  probe.hurt?.(p, d, 'skill', mult, src);
  // 相手を渡すと、本体が、その相手から離れる向きへ弾く
  if (d)
    p.applyDamage(
      (d / s.maxHp) * hpC(p).effectiveMax,
      src.e?.isValid && !o.floor ? { cause: 'override', damagingEntity: src.e } : { cause: 'override' },
    );
  shown(p, d, g);
  if (!d) return 0;
  if (o.kb && !g)
    safe(() => {
      const v = o.from ? dirTo(o.from, p.location) : { x: 0, z: 0 };
      p.applyKnockback({ x: v.x * o.kb, z: v.z * o.kb }, o.up ?? 0.3);
    });
  o.each?.(p);
  if (!g) src.onHurt?.(p, d / s.maxHp);
  return d;
}
function shown(p, d, g) {
  const r = P(p);
  r.combat = now();
  if (r.d.opt.dmg)
    floatText({ ...p.location, y: p.location.y + 2.1 }, g ? `§9${d || '受け流した!'}` : `§c-${d}`, { scale: 1.1 });
  if (g) {
    snd('item.shield.block', p.location, 0.8, 1.1);
    fx.burst('sparks', up(p.location, 1.2), 'white', 8, 0.4);
  }
}
export function initCombat() {
  world.afterEvents.entitySpawn.subscribe(ev =>
    safe(() => {
      if (ev.entity?.isValid && ev.entity.typeId === 'aster:shot') ev.entity.remove();
    }, 'signal'),
  ); // 本体が撃つ見えない弾は、間合いをとらせるためだけのもの
  // 注意: このイベントの中で読める体力は、元のダメージ(raw)をすでに引いた値。元の体力は left() で求める(実測で確認)
  world.beforeEvents.entityHurt.subscribe(ev => {
    const e = ev.hurtEntity,
      src = ev.damageSource,
      by = src.damagingEntity,
      raw = ev.damage,
      left = c => c.currentValue + raw;
    if (e.typeId === 'minecraft:player') {
      const r = P(e);
      if (r.ko) {
        ev.cancel = true;
        return;
      }
      if (src.cause !== 'override') {
        if (r.invul > now()) {
          ev.cancel = true;
          return;
        }
        const f = by && foes.get(by.id);
        if (by && !f) {
          ev.cancel = true;
          return;
        }
        if (f) {
          if (f.dead || f.away || !r.d.cls || r.mercy > now()) {
            ev.cancel = true;
            return;
          }
          r.mercy = now() + mercyTicks(r);
          const s = S(e),
            d = calcP(r, f, f.boss ? 0.5 : 1, s),
            g = r.guard > now();
          probe.hurt?.(e, d, 'melee', undefined, f);
          ev.damage = (d / s.maxHp) * hpC(e).effectiveMax;
          if (!d) ev.cancel = true;
          system.run(() =>
            safe(() => {
              if (!e.isValid) return;
              shown(e, d, g);
              if (d && !g) f.onHurt?.(e, d / s.maxHp);
              if (f.def.poison && !g && Math.random() < 0.35) r.poison = { n: 5, src: f };
            }),
          );
        } else if (r.d.flags.frail) {
          // どの傷でも倒れる。閉まる扉にはさまれたときだけは、よけようがないので数えない
          if (src.cause === 'suffocation') ev.cancel = true;
          else if (raw > 0) ev.damage = left(hpC(e));
        } else ev.damage *= src.cause === 'fall' ? 0.5 : /lava|fire|magma/i.test(src.cause) ? 0.7 : 1;
      }
      if (ev.damage >= left(hpC(e)) - 0.01) {
        ev.cancel = true;
        if (!on.uphold?.(e)) {
          r.ko = true;
          // 床で焼いた傷では、相手は本体から届かないので、控えておいたほうを使う
          const f = by ? foes.get(by.id) : src.cause === 'override' ? r.foe : null;
          system.run(() => safe(() => on.knockout(e, f), 'ko'));
        }
      }
      return;
    }
    const f = foes.get(e.id);
    if (!f) {
      if (e.typeId.startsWith('aster:')) ev.cancel = true;
      return;
    }
    if (f.dead || f.invul) {
      ev.cancel = true;
      return;
    }
    if (src.cause !== 'override') {
      if (by?.typeId !== 'minecraft:player' || !P(by).d.cls) {
        ev.cancel = true;
        return;
      }
      const sw =
        P(by).d.cls === 'sword' && /** @type {import('@minecraft/server').Player} */ (by).selectedSlotIndex === 0;
      const { d, crit } = calc(by, f, sw ? 1.45 : 0.35);
      ev.damage = (d / f.maxHp) * UNIT;
      f.native = now();
      system.run(() =>
        safe(() => {
          hitFx(by, f, d, crit, {});
          if (sw)
            fx.slash(up(f.e.isValid ? f.e.location : by.location, f.def.box[1] * 0.6), crit ? 'gold' : 'white', 1.1);
        }),
      );
    }
    if (f.boss && ev.damage >= left(hc(f)) - 1) {
      ev.damage = Math.max(0, left(hc(f)) - 1);
      f.dead = true;
      system.run(() => safe(() => f.onZero?.(), 'zero'));
    }
  });
  world.afterEvents.entityDie.subscribe(ev => {
    const f = foes.get(ev.deadEntity?.id);
    if (!f) return;
    f.dead = true;
    foes.delete(f.id);
    let l;
    try {
      l = ev.deadEntity.location;
    } catch {
      l = f.last;
    }
    if (l) safe(() => slain(f, l), 'slain');
  });
}
import { pop2 as pop } from './screen.js';
/** 倒したときの報酬。近くの全員がもらえる */
export function slain(f, l) {
  const v = VOICE[f.def.snd];
  if (v) snd(v[1], l, 1, v[2]);
  fx.burst('burst', up(l, f.def.box[1] / 2), f.elite ? 'gold' : 'white', f.elite ? 26 : 12, f.def.box[0] / 2);
  fx.burst('smoke', up(l, f.def.box[1] / 2), 'gray', 5, 0.4);
  const b = base(f.lv);
  for (const p of players()) {
    const r = P(p),
      d = r.d;
    if (!d.cls || (d3(p.location, l) > 36 && !f.by.has(p.id))) continue;
    const s = S(p),
      ez = clamp(1 - (d.lv - f.lv - 3) * 0.12, 0.1, 1);
    const xp = Math.max(
        1,
        Math.round((f.def.exp ?? b.exp * (f.def.prop ? 0 : 0.6 + 0.4 * f.def.hp)) * (f.elite ? 3 : 1) * ez * f.expMul),
      ),
      gd = Math.round(
        (f.def.gold > 20 ? f.def.gold : b.gold * (f.def.gold ?? 1)) *
          (f.elite ? 4 : 1) *
          s.gold *
          rnd(0.8, 1.2) *
          f.loot,
      );
    d.kills++;
    d.book[f.type] = (d.book[f.type] ?? 0) + 1;
    const got = [];
    for (const [m, c] of Object.entries(f.def.drops ?? {})) {
      let n = 0;
      const q = c * s.drop * (f.elite ? 3 : 1) * f.loot;
      n = Math.floor(q) + (Math.random() < q % 1 ? 1 : 0);
      if (n) {
        got.push(`§b${named(MATS[m].name, m in d.mats)}×${n}`);
        mat(p, m, n);
      }
    }
    gold(p, gd);
    pop(p, [`§a+${xp}EXP`, gd && `§e+${gd}G`, ...got].filter(Boolean).join(' '));
    gainExp(p, xp);
    dirty(p);
    for (const k of on.kill) safe(() => k(p, f), 'kill');
  }
}
// ---- 弾 ----
const shots = [];
/** 飛んでいる弾。自動プレイの人(src/test)が、よけるために見る */
export const flying = () => shots;
export function shoot(o) {
  probe.shot?.(o);
  shots.push({ t: 0, r: 0.3, size: 0.25, life: 16, color: 'cyan', ...o, pos: { ...o.pos }, hit: new Set() });
}
export function tickShots() {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    let end = false;
    safe(() => {
      if (s.src && !alive(s.src) && !s.keep) {
        end = true;
        return;
      }
      if (s.target && s.homing) {
        const T = s.target.e
          ? alive(s.target)
            ? up(s.target.e.location, s.target.def.box[1] * 0.55)
            : null
          : s.target.isValid
            ? up(s.target.location, 1.1)
            : null;
        if (T) {
          const w = unit({ x: T.x - s.pos.x, y: T.y - s.pos.y, z: T.z - s.pos.z }),
            k = s.homing;
          s.dir = unit({
            x: s.dir.x * (1 - k) + w.x * k,
            y: s.dir.y * (1 - k) + w.y * k,
            z: s.dir.z * (1 - k) + w.z * k,
          });
        }
      }
      let len = s.speed;
      if (!s.ghost) {
        const b = dim().getBlockFromRay(s.pos, s.dir, {
          maxDistance: s.speed + 0.1,
          includeLiquidBlocks: false,
          includePassableBlocks: false,
        });
        if (b) {
          len = Math.max(
            0,
            Math.hypot(
              b.block.x + b.faceLocation.x - s.pos.x,
              b.block.y + b.faceLocation.y - s.pos.y,
              b.block.z + b.faceLocation.z - s.pos.z,
            ),
          );
          if (len > s.speed) len = s.speed;
          else end = true;
        }
      }
      const seg = (c, rad) => {
        const q = { x: c.x - s.pos.x, y: c.y - s.pos.y, z: c.z - s.pos.z },
          t = clamp(q.x * s.dir.x + q.y * s.dir.y + q.z * s.dir.z, 0, len);
        return Math.hypot(q.x - s.dir.x * t, q.y - s.dir.y * t, q.z - s.dir.z * t) <= rad ? t : -1;
      };
      if (s.owner) {
        let best = null,
          bt = 1e9;
        for (const f of foes.values()) {
          if (!alive(f) || s.hit.has(f.id)) continue;
          const l = f.e.location;
          if (Math.abs(l.x - s.pos.x) + Math.abs(l.z - s.pos.z) > 8 + len) continue;
          const [w, h] = f.def.box;
          for (let y = Math.min(0.4, h / 2); y <= h; y += Math.max(0.6, w * 0.7)) {
            const t = seg({ x: l.x, y: l.y + y, z: l.z }, w * 0.62 + s.r);
            if (t >= 0) {
              if (s.pierce) {
                s.hit.add(f.id);
                if (s.target === f) s.target = null; // 貫いたあとは、まっすぐ飛ぶ
                s.onHit?.(f, l);
              } else if (t < bt) {
                bt = t;
                best = f;
              }
              break;
            }
          }
        }
        if (best) {
          s.pos = add(s.pos, s.dir, bt);
          s.onHit?.(best, s.pos);
          end = true;
          s.done = true;
        }
      } else
        for (const p of players()) {
          if (s.hit.has(p.id)) continue;
          const l = p.location;
          if (seg(up(l, 0.9), 0.55 + s.r) >= 0 || seg(up(l, 1.5), 0.45 + s.r) >= 0) {
            s.hit.add(p.id);
            if (hurtPlayer(p, s.src, s.mult ?? 1, { kb: 0.4, from: s.pos, up: 0.12 })) s.onHit?.(p);
            if (!s.pierce) end = true;
          }
        }
      if (!s.done) {
        fx.shot(s.pos, s.dir, s.speed, s.color, s.size);
        if (s.t % 2 === 0 || s.owner) fx.trail(s.pos, s.color, s.size * 0.7, 0.25);
        s.pos = add(s.pos, s.dir, len);
      }
      if (++s.t >= s.life) end = true;
      if (end) {
        fx.burst('burst', s.pos, s.color, 5, 0.15);
        s.onEnd?.(s.pos, s.done);
      }
    }, 'shot');
    if (end) shots.splice(i, 1);
  }
  if (shots.length > 260) shots.splice(0, shots.length - 260);
}
/** 飛んでいる弾を消す。敵 f を渡すと、その敵が撃った弾だけ */
export const clearShots = f => {
  for (let i = shots.length - 1; i >= 0; i--) if (!f || shots[i].src === f) shots.splice(i, 1);
};
// ---- 予兆つきの範囲攻撃 ----
export function inside(s, p) {
  const l = s.l,
    dx = p.x - l.x,
    dz = p.z - l.z,
    d = Math.hypot(dx, dz);
  if (Math.abs(p.y - l.y) > (s.h ?? 3.4)) return false;
  if (s.k === 'circle') return d <= s.r + 0.25;
  if (s.k === 'ring') return d >= s.r0 && d <= s.r1;
  const u = dx * s.d.x + dz * s.d.z,
    v = Math.abs(dx * s.d.z - dz * s.d.x);
  if (s.k === 'line') return u >= -0.5 && u <= s.len && v <= s.w + 0.25;
  // 扇のかなめ(敵の体)のすぐそばは、向きに関係なく当たる。半円では、さかいめの外の、光っていない所まで当たってしまうので、数えない
  if (s.k === 'cone') return d <= s.r && ((d < 1 && s.ang < 180) || u / d >= Math.cos(((s.ang / 2) * Math.PI) / 180));
  return false;
}
/** area(場所) が偽を返す所には、描かない */
export function telegraph(s, t, c, area) {
  const f = (l, r) => fx.tele(l, r, t, c);
  if (s.k === 'circle') f(s.l, s.r);
  else if (s.k === 'ring') {
    const m = (s.r0 + s.r1) / 2,
      w = (s.r1 - s.r0) / 2,
      n = clamp(Math.ceil((m * 6.28) / Math.min(w * 1.7, 5.7)), 6, 64);
    for (let i = 0; i < n; i++) {
      const q = { x: s.l.x + Math.cos((i / n) * 6.283) * m, y: s.l.y, z: s.l.z + Math.sin((i / n) * 6.283) * m };
      if (!area || area(q)) f(q, w);
    }
  } else if (s.k === 'line')
    for (let q = s.w * 0.7; q < s.len + s.w * 0.4; q += s.w * 1.5) f(add(s.l, s.d, Math.min(q, s.len)), s.w);
  else {
    // 扇: 先へ行くほど広いので、横にも並べて、当たる所をすべて光らせる。はみ出しは、1マスあまりまで
    const wide = s.ang >= 90,
      tn = Math.tan((s.ang * Math.PI) / 360);
    for (let q = 1.2; q < s.r;) {
      const r = wide ? q * 0.36 + 0.3 : clamp(q * tn * 0.85, 0.7, 2.6),
        n = wide ? Math.ceil(s.ang / 40) : r < 2.6 ? 1 : Math.ceil((q * s.ang) / 250);
      for (let i = 0; i < n; i++) f(add(s.l, rotY(s.d, ((i + 0.5) / n - 0.5) * s.ang), Math.min(q, s.r + 1.3 - r)), r);
      q += wide ? q * 0.5 + 0.8 : r * 1.35;
    }
  }
}
/** 攻撃の控え。自動プレイの試験(src/test)と、仕様書の表を作る道具(tools/docs)が、関数を入れて使う */
export const probe = { hazard: null, shock: null, sweep: null, shot: null, hurt: null, hit: null };
/** src の攻撃を shape の範囲へ delay tick 後に当てる。src.due に、出した攻撃がすべて当たり終わる時を控える */
export function hazard(src, shape, delay, mult, o = {}) {
  src.due = Math.max(src.due ?? 0, now() + delay);
  if (src.boss) shape.h ??= 5.5;
  /* 台座や根の上へ逃げても当たる高さ */ probe.hazard?.(shape, delay, mult);
  if (!o.hidden) telegraph(shape, delay, o.color, o.area);
  if (o.warn) snd(o.warn, shape.l, 1, o.pitch ?? 1);
  later(
    delay,
    () => {
      if (src.e && !alive(src) && !o.keep) return;
      if (o.cancel?.()) return;
      for (const p of players())
        if (inside(shape, p.location)) hurtPlayer(p, src, mult, { from: shape.l, kb: 0.7, ...o });
      o.then?.(shape);
    },
    'hazard',
  );
}
/** 広がる衝撃波。通りすぎる瞬間に地面にいると当たる(ジャンプでよける)。o.stop が真を返すと、途中で消える */
export function shock(src, l, max, speed, mult, o = {}) {
  probe.shock?.(l, max, speed, mult, o.stop);
  let r = 1;
  const hit = new Set();
  const id = system.runInterval(() => {
    r += speed;
    if (r > max || (src.e && !alive(src)) || o.stop?.()) {
      system.clearRun(id);
      return;
    }
    safe(() => {
      const n = Math.min(26, Math.ceil(r * 3));
      if (system.currentTick % 2 === 0)
        for (let i = 0; i < n; i++)
          fx.trail(
            { x: l.x + Math.cos((i / n) * 6.283) * r, y: l.y + 0.35, z: l.z + Math.sin((i / n) * 6.283) * r },
            o.color ?? 'orange',
            0.45,
            0.22,
          );
      for (const p of players()) {
        if (hit.has(p.id)) continue;
        const d = hd(p.location, l),
          dy = p.location.y - l.y;
        if (Math.abs(d - r) < speed + 0.35 && dy < 0.55 && dy > -2) {
          hit.add(p.id);
          hurtPlayer(p, src, mult, { from: l, kb: 0.8, ...o });
        }
      }
    }, 'shock');
  }, 1);
}
/** 回る光の筋。l から len マスの n 本が、床をなぎ払う。低いので、ジャンプでもよけられる
 *   a0: はじめの向き(度)  turn: 1ティックに回る角度  warn: 予兆の長さ  life: 回る長さ  w: 左右の幅
 *   o.area: 光を出す所を選ぶ関数。ボスの間の外には出さない */
export function sweep(src, l, { n, len, w, a0, turn, warn, life }, mult, o = {}) {
  probe.sweep?.({ l, n, len, w, a0, turn, warn, life }, mult);
  const arms = a => Array.from({ length: n }, (_, i) => rotY({ x: 1, z: 0 }, a + (i * 360) / n)),
    hit = new Map(),
    dots = (a, step, size, sec) => {
      for (const d of arms(a))
        for (let q = 1.8; q < len; q += step) {
          const at = add(l, d, q);
          if (!o.area || o.area(at)) fx.trail(up(at, 0.35), o.color ?? 'purple', size, sec);
        }
    };
  for (const d of arms(a0)) telegraph({ k: 'line', l, d, len: o.reach?.(d) ?? len, w }, warn, o.color);
  let a = a0,
    t = 0;
  const id = system.runInterval(() => {
    if (++t > warn + life || (src.e && !alive(src))) {
      system.clearRun(id);
      return;
    }
    safe(() => {
      // どちらへ回るかが分かるように、予兆の間は、光の粒を回るほうへ流す
      if (t <= warn) {
        if (t % 2 === 0) dots(a0 + turn * ((t * 1.5) % 24), 3.4, 0.4, 0.2);
        return;
      }
      a += turn * Math.min(1, (t - warn) / 20); // 回りはじめは、遅い
      if (t % 2 === 0) dots(a, 1.15, 0.6, 0.2);
      for (const p of players()) {
        const dx = p.location.x - l.x,
          dz = p.location.z - l.z,
          dy = p.location.y - l.y;
        if (dy > 0.55 || dy < -2 || (hit.get(p.id) ?? 0) > now()) continue;
        for (const d of arms(a)) {
          const u = dx * d.x + dz * d.z;
          if (u < 0 || u > len || Math.abs(dx * d.z - dz * d.x) > w + 0.25) continue;
          hit.set(p.id, now() + 20);
          hurtPlayer(p, src, mult, { from: l, kb: 0.4, ...o });
          break;
        }
      }
    }, 'sweep');
  }, 1);
}

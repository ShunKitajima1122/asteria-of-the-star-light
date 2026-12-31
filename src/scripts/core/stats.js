// 能力値の計算・経験値・所持品の増減
import { CLASSES, SKILLS, SKILL_UP } from '../data/classes.js';
import { WEAPON_ATK, ARMOR_DEF, ACCS, ITEMS, MATS } from '../data/items.js';
import { base } from '../data/enemies.js';
import { named } from '../data/yomi.js';
import { P, dirty, save } from './store.js';
import { clamp, fmt, rnd } from './util.js';
import { banner, tell } from './screen.js';
import { lore } from './ruby.js';
import { fx, psnd, floatText } from './fx.js';
import G from '../data/glyph.js';
import { ItemStack } from '@minecraft/server';
export const LV_MAX = 99;
/** 次のレベルまでの経験値 */
export const need = l => Math.round(base(l).exp * (7.5 + 0.525 * l));
export const K = l => 40 + 8 * l;
export function derive(d) {
  const c = CLASSES[d.cls] ?? CLASSES.sword,
    L = d.lv,
    A = d.acc.map(i => ACCS[i]).filter(Boolean),
    s = k => A.reduce((t, a) => t + (a[k] ?? 0), 0),
    q = d.st;
  const mage = d.cls === 'mage';
  return {
    atk:
      (4 + 1.5 * L + WEAPON_ATK[d.wT] * (1 + d.wP * 0.055) + q.str * 1.2 + q.dex * 0.4 + (mage ? q.int * 1.2 : 0)) *
      c.atk *
      (1 + s('atk')),
    def: (ARMOR_DEF[d.aT] * (1 + d.aP * 0.055) + L * 0.8 + q.vit * 0.8) * c.def * (1 + s('def')),
    maxHp: d.flags?.frail ? 1 : Math.round((100 + c.hp * (L - 1) + q.vit * 5) * (1 + s('hp'))), // 灯火モードは、何を足しても1
    maxMp: Math.round((c.mp0 + c.mp * (L - 1) + q.int * 0.5) * (1 + s('mp'))),
    crit: clamp(0.05 + q.dex * 0.004 + s('crit'), 0, 0.75),
    critd: 1.5 + s('critd'),
    skill: 1 + q.int * 0.004,
    mpr: 1 + s('mpr'),
    spd: s('spd'),
    cdr: s('cdr'),
    leech: s('leech'),
    gold: 1 + s('gold'),
    drop: 1 + s('drop'),
  };
}
// 同行は一戦だけ。成長や装備の変更で再計算しても重ね掛けせず、HPの残りの割合を保つ。
function current(r) {
  const s = derive(r.d);
  if (r.aid) {
    if (!r.d.flags.frail) s.maxHp = Math.round(s.maxHp * 1.5);
    s.mpr *= 1.5;
  }
  return s;
}
export const S = p => {
  const r = P(p);
  return (r.st ??= current(r));
};
export const refresh = p => {
  const r = P(p);
  r.st = current(r);
  r.d.mp = Math.min(r.d.mp, r.st.maxMp);
  r.dirty = true;
  return r.st;
};
export const hpC = p => p.getComponent('minecraft:health');
export const hpR = p => {
  const h = hpC(p);
  return h ? h.currentValue / h.effectiveMax : 1;
};
export const hp = p => Math.max(1, Math.round(hpR(p) * S(p).maxHp));
export function heal(p, n, show = true) {
  const h = hpC(p);
  if (!h || h.currentValue <= 0) return 0;
  const m = S(p).maxHp,
    b = h.currentValue;
  h.setCurrentValue(clamp(b + (n / m) * h.effectiveMax, 0.01, h.effectiveMax));
  const g = Math.round(((h.currentValue - b) / h.effectiveMax) * m);
  if (show && g > 0) floatText({ ...p.location, y: p.location.y + 2 }, `§a+${g}`, { scale: 1 });
  return g;
}
export const full = p => {
  const h = hpC(p);
  h?.setCurrentValue(h.effectiveMax);
  P(p).d.mp = S(p).maxMp;
  dirty(p);
};
export const mp = (p, n) => {
  const d = P(p).d;
  d.mp = clamp(d.mp + n, 0, S(p).maxMp);
};
/** 1秒ごとのMPの自然回復。使い切ると、満タンまで1分ほど、レベルが高いと2分近くかかる。街とたき火のそばでは、10秒ほど。
 *  割合の分を増やすと、レベルが上がるほどMPが余り、待ち時間だけを見てスキルを出せるようになる */
export const mpRest = (s, rest) => (0.9 + s.maxMp * (rest ? 0.1 : 0.005)) * s.mpr;
export const skillPow = (p, id) => SKILLS[id].pow * (1 + SKILL_UP * ((P(p).d.sk[id] ?? 1) - 1)) * S(p).skill;
export function syncXp(p) {
  const d = P(p).d;
  p.resetLevel();
  p.addLevels(d.lv);
  const f = d.lv >= LV_MAX ? 0 : clamp(d.exp / need(d.lv), 0, 0.99);
  if (f > 0) p.addExperience(Math.floor(f * p.totalXpNeededForNextLevel));
}
export const learned = d => Object.keys(SKILLS).filter(k => SKILLS[k].cls === d.cls && d.lv >= SKILLS[k].lv);
export const hooks = { level: [], gear: [] };
export function gainExp(p, n) {
  const r = P(p),
    d = r.d;
  if (d.lv >= LV_MAX) return;
  d.exp += Math.round(n);
  let up = 0;
  while (d.lv < LV_MAX && d.exp >= need(d.lv)) {
    d.exp -= need(d.lv);
    d.lv++;
    d.ap += 3;
    d.sp += 1;
    up++;
  }
  r.dirty = true;
  if (up) {
    refresh(p);
    full(p);
    const nw = learned(d).filter(k => SKILLS[k].lv > d.lv - up);
    banner(p, '§6レベルアップ!', `§eLv ${d.lv}§f  能力点+${up * 3} スキル点+${up}`, 34, 4, 10);
    psnd(p, 'random.levelup', 1, 1);
    fx.beam(p.location, 'gold', 4, 1.2, 1.2);
    fx.burst('rise', { ...p.location, y: p.location.y + 0.5 }, 'gold', 24, 1);
    for (const k of nw) tell(p, `§b${G.star} 新しいスキル「${named(SKILLS[k].name)}」を覚えた!§7 ${SKILLS[k].desc}`);
    if (d.ap >= 3 && !d.flags.apTip) {
      d.flags.apTip = 1;
      tell(p, '§7手帳の「能力・スキル」を開いて、たまった点を使おう。');
    }
    for (const f of hooks.level) f(p, nw);
    save(p);
  }
  syncXp(p);
}
export const gold = (p, n) => {
  const d = P(p).d;
  d.gold = Math.max(0, d.gold + Math.round(n));
  dirty(p);
};
export const mat = (p, id, n) => {
  const m = P(p).d.mats;
  m[id] = Math.max(0, (m[id] ?? 0) + n);
  dirty(p);
};
export const hasMats = (d, o) => Object.entries(o ?? {}).every(([k, n]) => (d.mats[k] ?? 0) >= n);
export const inv = p => p.getComponent('minecraft:inventory').container;
/** 持ちきれない道具を、あずかり箱へ入れる */
export const stow = (p, id, n) => {
  const d = P(p).d;
  (d.box ??= {})[id] = (d.box[id] ?? 0) + n;
  dirty(p);
  tell(p, `§7持ち物がいっぱいだ。${ITEMS[id].name}×${n}は手帳の「装備・持ち物」にあるあずかり箱へ。`);
};
export function give(p, id, n) {
  const c = inv(p);
  let left = n;
  const mx = ITEMS[id].stack;
  while (left > 0) {
    const s = new ItemStack('aster:' + id, Math.min(mx, left));
    s.setLore(lore(ITEMS[id].desc));
    s.keepOnDeath = true;
    const rest = c.addItem(s);
    if (rest) {
      left -= s.amount - rest.amount;
      stow(p, id, left);
      break;
    }
    left -= s.amount;
  }
  dirty(p);
}
export const count = (p, id) => {
  const c = inv(p);
  let n = 0;
  for (let i = 0; i < c.size; i++) {
    const s = c.getItem(i);
    if (s?.typeId === 'aster:' + id) n += s.amount;
  }
  return n;
};
export function take(p, id, n = 1) {
  const c = inv(p);
  for (let i = 0; i < c.size && n > 0; i++) {
    const s = c.getItem(i);
    if (s?.typeId !== 'aster:' + id) continue;
    const k = Math.min(n, s.amount);
    n -= k;
    if (s.amount > k) {
      s.amount -= k;
      c.setItem(i, s);
    } else c.setItem(i);
  }
  return n <= 0;
}
export function giveAcc(p, id) {
  const d = P(p).d;
  if (d.accOwn.includes(id)) {
    gold(p, 400);
    tell(p, `§7「${ACCS[id].name}」は持っているので、代わりに400Gを受け取った。`);
    return;
  }
  d.accOwn.push(id);
  const i = d.acc.indexOf(null);
  if (i >= 0) d.acc[i] = id;
  refresh(p);
  tell(
    p,
    `§d${G.star} 装飾品「${ACCS[id].name}」を手に入れた!§7 ${ACCS[id].desc}${i >= 0 ? '(そのまま装備した)' : '(手帳の「装備・持ち物」で付け替え)'}`,
  );
}
/** まとめて報酬をわたす */
export function reward(p, r, title) {
  if (!r) return;
  const d = P(p).d,
    t = [];
  if (r.gold) {
    gold(p, r.gold);
    t.push(`${G.gold} ${fmt(r.gold)}G`);
  }
  if (r.exp) t.push(`${G.exp} 経験値${fmt(r.exp)}`);
  for (const [i, n] of r.items ?? []) {
    give(p, i, n);
    t.push(`${ITEMS[i].name}×${n}`);
  }
  for (const [i, n] of r.mats ?? []) {
    t.push(`${named(MATS[i].name, i in d.mats)}×${n}`);
    mat(p, i, n);
  }
  if (r.sp) {
    d.sp += r.sp;
    t.push(`スキル点+${r.sp}`);
  }
  if (r.ap) {
    d.ap += r.ap;
    t.push(`能力点+${r.ap}`);
  }
  if (r.flag) d.flags[r.flag] = 1;
  if (t.length) tell(p, `§e${title ?? '報酬'}: §f${t.join('、')}`);
  if (r.acc) giveAcc(p, r.acc);
  if (r.exp) gainExp(p, r.exp);
  psnd(p, 'random.orb', 0.6, 0.8);
  save(p);
}
export const variance = () => rnd(0.93, 1.07);

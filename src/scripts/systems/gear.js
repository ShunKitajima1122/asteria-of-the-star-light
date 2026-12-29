// 装備の見た目とホットバーの配置をデータに合わせる
import { ItemStack, EquipmentSlot } from '@minecraft/server';
import { CLASSES, SKILLS, skillsOf } from '../data/classes.js';
import { ARMOR_PARTS, ITEMS, weaponName, armorName, TIERS } from '../data/items.js';
import { P } from '../core/store.js';
import { S, inv, skillPow, stow } from '../core/stats.js';
import { safe, now, dim } from '../core/util.js';
import { tell } from '../core/screen.js';
import { lore, plain } from '../core/ruby.js';
/** 持ち物の名前は、手に持ったとき、HUDのすぐ下に出る。上に行を足すとHUDに重なるので、フリガナは付けない */
const lock = (s, name, lines) => {
  s.nameTag = '§r§f' + name;
  s.setLore(lines);
  s.lockMode = 'slot';
  s.keepOnDeath = true;
  return s;
};
/** 手帳を、ホットバーの9番に置く */
export function giveBook(p) {
  const c = inv(p);
  if (c.getItem(8)?.typeId !== 'aster:notebook')
    put(p, c, 8, lock(new ItemStack('aster:notebook'), '灯守の手帳', ['§r§7「使う」でメニューを開く']));
}
const SLOT = [EquipmentSlot.Head, EquipmentSlot.Chest, EquipmentSlot.Legs, EquipmentSlot.Feet];
/** force=true で説明文も含めて作り直す */
export function gearSync(p, force, appearance = undefined) {
  const r = P(p),
    d = appearance ?? r.d;
  if (!d.cls) return;
  const c = inv(p),
    s = S(p),
    K = CLASSES[d.cls];
  const want = [
    [
      'aster:' + K.weapon + '_' + d.wT,
      () =>
        lock(new ItemStack('aster:' + K.weapon + '_' + d.wT), weaponName(K.weapon, d.wT, d.wP), [
          `§r§c攻撃力 ${Math.round(s.atk)}`,
          ...plain(K.how)
            .split('\n')
            .map(t => '§r§7' + t),
        ]),
    ],
  ];
  const sk = skillsOf(d.cls);
  for (const k of sk)
    want.push(
      d.lv >= SKILLS[k].lv
        ? [
            'aster:skill_' + k,
            () =>
              lock(new ItemStack('aster:skill_' + k), `${SKILLS[k].name} Lv${d.sk[k] ?? 1}`, [
                `§r§bMP ${SKILLS[k].mp}  §7待ち時間 ${SKILLS[k].cd}秒`,
                ...(SKILLS[k].pow ? [`§r§c威力 ${Math.round(s.atk * skillPow(p, k))}`] : []),
                ...lore(SKILLS[k].desc),
              ]),
          ]
        : null,
    );
  const at = [0, 1, 2, 3, 4];
  for (const i of at) {
    const w = want[i],
      cur = c.getItem(i);
    if (!w) {
      if (cur?.typeId.startsWith('aster:skill_')) c.setItem(i);
      continue;
    }
    if (!force && cur?.typeId === w[0]) continue;
    put(p, c, i, /** @type {() => any} */ (w[1])());
    if (i && r.cd[sk[i - 1]] > now()) safe(() => p.startItemCooldown('aster_' + sk[i - 1], r.cd[sk[i - 1]] - now()));
  }
  giveBook(p);
  for (let i = 5; i < c.size; i++) {
    if (i === 8) continue;
    const x = c.getItem(i);
    if (x && own(x)) c.setItem(i);
  }
  const eq = p.getComponent('minecraft:equippable');
  ARMOR_PARTS.forEach((a, i) => {
    const id = `aster:${a}_${d.aT}`,
      cur = eq.getEquipment(SLOT[i]);
    if (!force && cur?.typeId === id) return;
    eq.setEquipment(
      SLOT[i],
      lock(new ItemStack(id), armorName(d.aT, d.aP), [`§r§9守り ${Math.round(s.def)} §7(一式)`]),
    );
  });
}
const own = x => /^aster:(sword|bow|staff|skill|notebook|helmet|chest|legs|boots)(_|$)/.test(x.typeId);
/** 枠 i に s を置き、そこにあった持ち物は、空いている枠へ移す。
 *  先に移すと、いま空けた枠 i へ戻ってしまい、上から置く s に消される */
const put = (p, c, i, s) => {
  const was = c.getItem(i);
  c.setItem(i, s);
  if (!was || own(was)) return;
  const to = c.firstEmptySlot(),
    rest = c.addItem(was);
  if (!rest) {
    if (to > 8) tell(p, '§7ホットバーに空きがないので、前にあった物は持ち物の中へ移した。');
    return;
  }
  // 入りきらない分。あずかり箱は名前と数だけを覚えるので、本体の物は足もとに置く
  const k = rest.typeId.replace('aster:', '');
  if (ITEMS[k]) return stow(p, k, rest.amount);
  dim().spawnItem(rest, p.location);
  tell(p, '§7持ち物がいっぱいなので、ホットバーにあった物を足もとに置いた。');
};

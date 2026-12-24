// 装備の見た目とホットバーの配置をデータに合わせる
import { ItemStack, EquipmentSlot } from '@minecraft/server';
import { CLASSES, SKILLS, skillsOf } from '../data/classes.js';
import { ARMOR_PARTS, weaponName, armorName, TIERS } from '../data/items.js';
import { P } from '../core/store.js';
import { S, inv, skillPow } from '../core/stats.js';
import { safe, now } from '../core/util.js';
const lock = (s, name, lore) => {
  s.nameTag = '§r§f' + name;
  s.setLore(lore);
  s.lockMode = 'slot';
  s.keepOnDeath = true;
  return s;
};
const SLOT = [EquipmentSlot.Head, EquipmentSlot.Chest, EquipmentSlot.Legs, EquipmentSlot.Feet];
/** force=true で説明文も含めて作り直す */
export function gearSync(p, force) {
  const r = P(p),
    d = r.d;
  if (!d.cls) return;
  const c = inv(p),
    s = S(p),
    K = CLASSES[d.cls];
  const want = [
    [
      'aster:' + K.weapon + '_' + d.wT,
      () =>
        lock(
          new ItemStack('aster:' + K.weapon + '_' + d.wT),
          weaponName(K.weapon, d.wT, d.wP),
          [
            `§r§c攻撃力 ${Math.round(s.atk)}`,
            `§r§7${K.how.split(' / ')[0]}`,
            `§r§7${K.how.split(' / ')[1] ?? ''}`,
          ].filter(x => x !== '§r§7'),
        ),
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
                `§r§7${SKILLS[k].desc}`,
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
    if (cur && !own(cur)) {
      c.setItem(i);
      const rest = c.addItem(cur);
      if (rest) back(p, rest);
    }
    c.setItem(i, /** @type {() => any} */ (w[1])());
    if (i && r.cd[sk[i - 1]] > now()) safe(() => p.startItemCooldown('aster_' + sk[i - 1], r.cd[sk[i - 1]] - now()));
  }
  const nb = c.getItem(8);
  if (nb?.typeId !== 'aster:notebook') {
    if (nb && !own(nb)) {
      c.setItem(8);
      const rest = c.addItem(nb);
      if (rest) back(p, rest);
    }
    c.setItem(8, lock(new ItemStack('aster:notebook'), '灯守の手帳', ['§r§7「使う」でメニューを開く']));
  }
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
const back = (p, s) => {
  const d = P(p).d,
    k = s.typeId.replace('aster:', '');
  (d.box ??= {})[k] = (d.box[k] ?? 0) + s.amount;
};

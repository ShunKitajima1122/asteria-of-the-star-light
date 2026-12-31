// 遊ぶ人の側の表: 職業・スキル・レベル・装備・道具
import { DATA, stats } from './game.mjs';
import { br, code, h, join, link, pic, row, table } from './html.mjs';
import { fix, foe, mat, num, pct, quest, say } from './text.mjs';
const { CLASSES, STATS, SKILLS, ITEMS, ACCS, MATS, TIERS, WEAPON_ATK, ARMOR_DEF, ARMOR_PARTS } = DATA,
  { ENEMIES, CHEST_FIXED, SUBS, STAR_REWARDS, plusCost } = DATA;
/** アイコンつきの名前。icon は generator/art/icons.mjs の名前 */
const tag = (icon, t) => h`${pic(`i-${icon}`)}<b>${t}</b>`;

const classes = () =>
  table(
    [
      '職業',
      '鍵',
      'LvごとのHP',
      'はじめのMP',
      'LvごとのMP',
      '攻撃の倍率',
      '守りの倍率',
      '「おまかせ」の振り方',
      '戦い方',
    ],
    Object.entries(CLASSES).map(([k, c]) => [
      tag(`cls_${k}`, c.name),
      code(k),
      `+${c.hp}`,
      c.mp0,
      `+${c.mp}`,
      `×${c.atk}`,
      `×${c.def}`,
      c.auto.map(s => STATS[s].name).join('→'),
      say(c.how),
    ]),
  );
const points = () =>
  table(
    ['能力', '鍵', '1点の効果'],
    Object.entries(STATS).map(([k, s]) => [tag(`st_${k}`, s.name), code(k), s.desc]),
  );
const skills = () =>
  table(
    ['スキル', '鍵', '職業', '覚えるLv', 'MP', '待ち時間', '威力', '説明'],
    Object.entries(SKILLS).map(([k, s]) => [
      tag(`sk_${k}`, s.name),
      code(k),
      CLASSES[s.cls].name,
      s.lv,
      s.mp,
      `${s.cd}秒`,
      s.pow > 0 && `×${s.pow}`,
      s.desc,
    ]),
  );
/** 能力点を使わず、装備もはじめのままのときの、レベルごとの能力 */
const levels = () => {
  const at = (cls, lv) =>
      stats.derive({ cls, lv, acc: [], st: { str: 0, vit: 0, dex: 0, int: 0 }, wT: 1, wP: 0, aT: 1, aP: 0 }),
    keys = Object.keys(CLASSES);
  return table(
    ['Lv', '次のLvまで', ...keys.map(k => `${CLASSES[k].name}の攻撃・守り・HP・MP`)],
    [1, 5, 10, 15, 20, 25, 30, 40, 50, 60, 80, stats.LV_MAX].map(l => [
      l,
      l < stats.LV_MAX ? num(stats.need(l)) : '−',
      ...keys.map(k => {
        const s = at(k, l);
        return [fix(s.atk, 0), fix(s.def, 0), num(s.maxHp), s.maxMp].join('・');
      }),
    ]),
  );
};
const gear = () =>
  table(
    ['段階', '武器', '武器の攻撃', '防具', '防具の守り', '作る費用', '強化に使う素材'],
    TIERS.map(
      (t, i) =>
        t && [
          i,
          br(Object.entries(t.w).map(([c, n]) => h`${pic(`i-${c}_${i}`)}${n}`)),
          WEAPON_ATK[i],
          h`${ARMOR_PARTS.map(p => pic(`i-${p}_${i}`))}<br>${t.a}`,
          ARMOR_DEF[i],
          t.gold ? join([`${num(t.gold)}G`, ...Object.entries(t.mats).map(x => mat(...x))]) : '（はじめから）',
          mat(t.up),
        ],
    ).filter(Boolean),
  );
const plus = () => {
  const l = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  return table(
    ['段階', ...l.map(n => `+${n + 1}`)],
    TIERS.map(
      (t, i) =>
        t && [
          i,
          ...l.map(n => {
            const c = plusCost(i, n);
            return br([`${num(c.gold)}G`, `${c.count}個`]);
          }),
        ],
    ).filter(Boolean),
  );
};
const items = () =>
  table(
    ['道具', '鍵', '値段', '店に並ぶ時', '効果'],
    Object.entries(ITEMS).map(([k, i]) =>
      row(
        `item-${k}`,
        tag(k, i.name),
        code(k),
        `${num(i.price)}G`,
        i.need ? `星灯が${i.need}つ戻ってから` : 'はじめから',
        i.desc,
      ),
    ),
  );
const accs = () =>
  table(
    ['装飾品', '鍵', '効果', '手に入る所'],
    Object.entries(ACCS).map(([k, a]) =>
      row(
        `acc-${k}`,
        tag(k, a.name),
        code(k),
        a.desc,
        join([
          ...Object.entries(CHEST_FIXED)
            .filter(([, x]) => x === k)
            .map(([c]) => h`宝箱 ${link(`chest-${c}`, code(c))}`),
          ...Object.keys(SUBS)
            .filter(q => SUBS[q].reward.acc === k)
            .map(q => h`頼みごと「${quest(q)}」`),
          ...STAR_REWARDS.filter(s => s.reward.acc === k).map(s => `星のかけら${s.n}個のお礼`),
        ]),
      ),
    ),
  );
const mats = () =>
  table(
    ['素材', '鍵', '売り値', '落とす敵', '使い道'],
    Object.entries(MATS).map(([k, m]) =>
      row(
        `mat-${k}`,
        tag(k, m.name),
        code(k),
        `${m.sell}G`,
        join(
          Object.keys(ENEMIES)
            .filter(e => ENEMIES[e].drops[k])
            .map(e => h`${foe(e)} ${pct(ENEMIES[e].drops[k])}`),
        ),
        join([
          ...TIERS.map((t, i) => t?.mats?.[k] && `段階${i}を作る`),
          ...TIERS.map((t, i) => t?.up === k && `段階${i}を強化する`),
          ...Object.keys(SUBS)
            .filter(q => SUBS[q].mat === k)
            .map(q => h`頼みごと「${quest(q)}」`),
        ]),
      ),
    ),
  );

export default {
  職業: classes,
  能力点: points,
  スキル: skills,
  レベル: levels,
  装備: gear,
  強化の費用: plus,
  道具: items,
  装飾品: accs,
  素材: mats,
};

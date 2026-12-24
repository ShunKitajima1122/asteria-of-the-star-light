// 職業とスキル
export const CLASSES = {
  sword: { name: '剣士', icon: 'cls_sword', weapon: 'sword', hp: 14, mp: 2, atk: 1.0, def: 1.2, desc: '近接戦が得意。高い体力と守りで前に立つ、扱いやすい職。', how: '攻撃:敵を直接なぐる / 使う:1秒間の「受け流し」(被ダメージ7割減)', auto: ['str', 'vit', 'str', 'dex'] },
  bow: { name: '弓使い', icon: 'cls_bow', weapon: 'bow', hp: 11, mp: 2.5, atk: .92, def: 1.0, desc: '離れた所から素早く射抜く。会心が出やすく、足止めも得意。', how: '攻撃・使う:矢を放つ(狙った敵へわずかに曲がる)', auto: ['str', 'dex', 'dex', 'vit'] },
  mage: { name: '魔導士', icon: 'cls_mage', weapon: 'staff', hp: 9, mp: 4, atk: .95, def: .9, desc: '広い範囲を焼きはらう魔法と回復を使う。打たれ弱いので間合いが大切。', how: '攻撃・使う:星弾を放つ(当たると小さく爆発)', auto: ['int', 'int', 'vit', 'int'] },
};
export const STATS = {
  str: { name: '力', desc: '攻撃力 +1.2' }, vit: { name: '体', desc: '最大HP +5・守り +0.8' }, dex: { name: '技', desc: '会心率 +0.4%・攻撃力 +0.4' }, int: { name: '魔', desc: '最大MP +2・スキル威力 +1%(魔導士は攻撃力 +1.2)' },
};
// pow=威力(攻撃力の倍率) mp=消費MP cd=再使用(秒) lv=習得レベル
export const SKILLS = {
  spin: { cls: 'sword', name: '回転斬り', lv: 1, mp: 8, cd: 5, pow: 1.7, desc: '周囲4マスの敵をまとめて斬る。' },
  dash: { cls: 'sword', name: '突進斬り', lv: 5, mp: 10, cd: 8, pow: 2.2, desc: '前方へ突き進み、通り道の敵を斬る。移動中は無敵。' },
  oath: { cls: 'sword', name: '鉄壁の誓い', lv: 12, mp: 18, cd: 25, pow: 0, desc: '8秒間、自分と近くの仲間の被ダメージを半減し、HPを15%回復。' },
  starfall: { cls: 'sword', name: '星墜斬', lv: 20, mp: 30, cd: 18, pow: 5.0, desc: '跳び上がって叩きつけ、広範囲に大ダメージ。' },
  triple: { cls: 'bow', name: '三連射', lv: 1, mp: 8, cd: 4, pow: .85, desc: '扇状に3本の矢を放つ。1体に重ねて当てることもできる。' },
  bind: { cls: 'bow', name: '影縫い', lv: 5, mp: 12, cd: 10, pow: 1.9, desc: '敵を貫く矢。当たった敵の足を4秒止める(ボスは鈍足)。' },
  gale: { cls: 'bow', name: '疾風の加護', lv: 12, mp: 16, cd: 25, pow: 0, desc: '10秒間、移動と攻撃が速くなり、会心率が20%上がる。' },
  meteor: { cls: 'bow', name: '流星雨', lv: 20, mp: 32, cd: 20, pow: .95, desc: '狙った場所へ星の矢を8回降らせる。' },
  fireball: { cls: 'mage', name: '火球', lv: 1, mp: 9, cd: 3.5, pow: 1.9, desc: '着弾すると半径3マスを焼く火の玉。' },
  frost: { cls: 'mage', name: '氷結の輪', lv: 5, mp: 14, cd: 9, pow: 1.7, desc: '周囲5マスを凍らせ、敵の動きを4秒遅くする。' },
  heal: { cls: 'mage', name: '癒しの光', lv: 12, mp: 22, cd: 14, pow: 0, desc: '自分と近くの仲間のHPを35%回復する。' },
  thunder: { cls: 'mage', name: '雷霆', lv: 20, mp: 34, cd: 16, pow: 2.6, desc: '近くの敵 最大6体に雷を落とす。1体だけなら3回落ちる。' },
};
export const SKILL_MAX = 5; export const SKILL_UP = .12;
export const skillsOf = cls => Object.keys(SKILLS).filter(k => SKILLS[k].cls === cls);

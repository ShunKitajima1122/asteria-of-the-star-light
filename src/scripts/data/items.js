// 装備・道具・素材・装飾品
export const WEAPON_ATK = [0, 10, 22, 38, 58, 82, 112];
export const ARMOR_DEF = [0, 6, 16, 28, 42, 58, 76];
export const TIERS = [
  null,
  { w: { sword: '見習いの剣', bow: '見習いの弓', staff: '見習いの杖' }, a: '旅人の服', up: 'gel' },
  {
    w: { sword: '精霊樹の剣', bow: '精霊樹の弓', staff: '精霊樹の杖' },
    a: '森番の革鎧',
    up: 'fang',
    gold: 180,
    mats: { fang: 3, spore: 2 },
  },
  {
    w: { sword: '砂金の剣', bow: '砂金の弓', staff: '砂金の杖' },
    a: '砂鋼の鎧',
    up: 'sandgem',
    gold: 600,
    mats: { shell: 4, sandgem: 2 },
  },
  {
    w: { sword: '氷晶の剣', bow: '氷晶の弓', staff: '氷晶の杖' },
    a: '氷紋の鎧',
    up: 'icecore',
    gold: 1500,
    mats: { fur: 5, icecore: 2 },
  },
  {
    w: { sword: '炎竜の剣', bow: '炎竜の弓', staff: '炎竜の杖' },
    a: '炎鱗の鎧',
    up: 'ember',
    gold: 3000,
    mats: { scale: 6, ember: 3 },
  },
  {
    w: { sword: '星灯の剣', bow: '星灯の弓', staff: '星灯の杖' },
    a: '星灯の鎧',
    up: 'night',
    gold: 5000,
    mats: { night: 6 },
  },
];
export const PLUS_MAX = 10;
/** 強化 n→n+1 の費用 */
export const plusCost = (tier, n) => ({
  gold: Math.round((30 + 45 * (tier - 1) * tier) * (1 + n * 0.45)),
  mat: TIERS[tier].up,
  count: 1 + Math.floor(n / 3),
});
export const MATS = {
  gel: { name: 'スライムゼリー', from: '草原のスライム', sell: 4 },
  horn: { name: '角ウサギの角', from: '草原のホーンラビット', sell: 6 },
  fang: { name: '狼の牙', from: '森のオオカミ', sell: 9 },
  spore: { name: '光る胞子', from: '森の歩きキノコ', sell: 10 },
  wood: { name: '精霊樹の枝', from: '森の樹人', sell: 14 },
  shell: { name: '砂蠍の甲殻', from: '砂漠の砂サソリ', sell: 18 },
  wrap: { name: '古代の包帯', from: '砂漠のミイラ兵', sell: 20 },
  sandgem: { name: '砂金石', from: '砂漠の呪い師・ゴーレム', sell: 30 },
  fur: { name: '白銀の毛皮', from: '雪原の雪オオカミ・イエティ', sell: 32 },
  icecore: { name: '氷晶', from: '雪原の氷の精・イエティ', sell: 48 },
  scale: { name: '火蜥蜴の鱗', from: '火山のサラマンダー', sell: 46 },
  ember: { name: '溶岩核', from: '火山の火の精・溶岩ゴーレム', sell: 66 },
  night: { name: '常夜の結晶', from: '常夜の城と外庭の魔物', sell: 90 },
};
// 道具。hp・mp=回復する量(割合ではない) need=この数だけ星灯が戻ると、店に並ぶ
//   薬は、強い敵との戦いのために、お金をためて買う物。値段は、同じころに作る装備と見くらべて決める
export const ITEMS = {
  potion_s: { name: '回復薬', price: 120, hp: 60, stack: 16, desc: 'HPを60回復' },
  potion_m: { name: '上回復薬', price: 450, hp: 130, stack: 16, need: 1, desc: 'HPを130回復' },
  potion_l: { name: '特上回復薬', price: 1400, hp: 250, stack: 16, need: 2, desc: 'HPを250回復' },
  ether_s: { name: 'エーテル', price: 180, mp: 20, stack: 16, desc: 'MPを20回復' },
  ether_m: { name: '上エーテル', price: 700, mp: 50, stack: 16, need: 2, desc: 'MPを50回復' },
  elixir: { name: 'エリクサー', price: 5000, hp: 500, mp: 100, stack: 8, need: 3, desc: 'HPを500、MPを100回復' },
  bento: {
    name: '灯守べんとう',
    price: 150,
    hp: 40,
    stack: 8,
    buff: 180,
    desc: 'HPを40回復。3分間、攻撃力+10%・HPの自然回復量アップ',
    tip: 'HP回復。3分間、攻撃力アップ',
  },
  feather: {
    name: '帰還の羽',
    price: 30,
    stack: 16,
    desc: '街の星門へ戻る(ボス戦中は使えない)',
    tip: '街の星門へ戻る',
  },
};
export const ACCS = {
  a_power: { name: '力の腕輪', desc: '攻撃力 +8%', atk: 0.08 },
  a_guard: { name: '守りの指輪', desc: '守り +12%', def: 0.12 },
  a_life: { name: '命の首飾り', desc: '最大HP +12%', hp: 0.12 },
  a_mind: { name: '魔力の耳飾り', desc: '最大MP +20%・MP回復 +50%', mp: 0.2, mpr: 0.5 },
  a_wind: {
    name: '疾風の羽飾り',
    desc: '移動速度 +10%・スキルの待ち時間 -8%',
    tip: '移動速度 +10%・待ち時間 -8%',
    spd: 0.1,
    cdr: 0.08,
  },
  a_blood: { name: '吸命の牙', desc: '与えたダメージの2%だけHPを回復', tip: 'ダメージの2%だけHPを回復', leech: 0.02 },
  a_luck: {
    name: '幸運のコイン',
    desc: '魔物から得るお金+30%・素材が出やすくなる',
    tip: '魔物のお金+30%・素材も増える',
    gold: 0.3,
    drop: 0.35,
  },
  a_eye: {
    name: '星読みの瞳',
    desc: '会心率 +8%・会心ダメージ +20%',
    tip: '会心率+8%・会心ダメージ+20%',
    crit: 0.08,
    critd: 0.2,
  },
};
export const weaponName = (cls, t, p) => TIERS[t].w[cls] + (p ? ` +${p}` : '');
export const armorName = (t, p) => TIERS[t].a + (p ? ` +${p}` : '');
export const ARMOR_PARTS = ['helmet', 'chest', 'legs', 'boots'];

// 地方・迷宮・宝箱・物語の区切り
export const REGIONS = [
  { id: 'plains', name: 'ルーメン平原', sub: '風のわたる草の海', lv: '1〜3', color: '§a', music: 'field' },
  { id: 'forest', name: 'エルダの森', sub: '大樹のそびえる森', lv: '4〜7', color: '§2', music: 'field' },
  { id: 'desert', name: 'サフラ砂漠', sub: '砂に沈んだ黄金の都', lv: '9〜12', color: '§e', music: 'field' },
  { id: 'snow', name: '白銀山脈', sub: '氷狼の駆ける峰', lv: '15〜18', color: '§b', music: 'field' },
  { id: 'volcano', name: 'ヴォルガ火山', sub: '灰の降る赤い山', lv: '21〜24', color: '§c', music: 'field' },
  { id: 'castle', name: '常夜の城', sub: '星喰いの座す浮島', lv: '26〜30', color: '§5', music: 'castle' },
  { id: 'sea', name: '星わたりの海', sub: '', lv: '', color: '§9', music: 'field' },
  { id: 'town', name: '灯の街ルーメン', sub: '最後の灯がともる街', lv: '', color: '§6', music: 'town' },
];
export const LIGHTS = {
  forest: {
    name: '翠の星灯',
    color: '§a',
    place: 'エルダの森・大樹の根',
    boss: 'boss_granbel',
    lv: 6,
    way: '西門から北西へ。隠者の庵の先、大樹の根もと。',
    tip: '西門から北西へ',
  },
  desert: {
    name: '黄金の星灯',
    color: '§e',
    place: 'サフラ砂漠・砂皇の墓',
    boss: 'boss_anubir',
    lv: 12,
    way: '西門から南西へ。オアシスの先、ピラミッドの北側。',
    tip: '西門から南西へ',
  },
  snow: {
    name: '蒼の星灯',
    color: '§b',
    place: '白銀山脈・氷晶洞',
    boss: 'boss_fenris',
    lv: 18,
    way: '東門から北東へ。山小屋の先、山腹の洞窟。',
    tip: '東門から北東へ',
  },
  volcano: {
    name: '紅の星灯',
    color: '§c',
    place: 'ヴォルガ火山・灼熱洞',
    boss: 'boss_volga',
    lv: 24,
    way: '東門から南東へ。観測所の先、ふもとの洞窟から火口へ。',
    tip: '東門から南東へ',
  },
};
export const LIGHT_IDS = Object.keys(LIGHTS);
/** 星灯を奪われた真夜中。城の上空も、地平線に光が見えない同じ時刻にする */
export const NIGHT = 18000;
/** 夜が明けるまでの空の時刻。真夜中から、星灯が戻るたびに夜が進み、東の空がわずかに白む。
 *  日が見えるのは結末のあとだけ。どの段階でも、日は地平線のずっと下にある(npm run check の「空の明るさ」が調べる) */
export const TIMES = [NIGHT, 22000, 22100, 22180, 22250];
/** 結末で、日の出を見せ始める空の時刻 */
export const SUNRISE = 22600;
/** 結末で、日の出を見終わり、街の広場へ下りるときの空の時刻 */
export const MORNING = 23800;
export const DUNGEONS = {
  forest: {
    name: '大樹の根',
    lv: 6,
    tint: '§a',
    waves: [
      [
        ['wolf', 3],
        ['mushroom', 1],
      ],
      [
        ['mushroom', 3],
        ['goblin_archer', 2],
      ],
      [
        ['treant', 1],
        ['wolf', 3],
      ],
      [
        ['goblin_archer', 2],
        ['treant', 1],
      ],
    ],
  },
  desert: {
    name: '砂皇の墓',
    lv: 12,
    tint: '§e',
    waves: [
      [
        ['mummy', 3],
        ['scorpion', 1],
      ],
      [['scorpion', 4]],
      [
        ['sand_shaman', 2],
        ['mummy', 2],
      ],
      [
        ['sand_golem', 1],
        ['mummy', 3],
      ],
    ],
  },
  snow: {
    name: '氷晶洞',
    lv: 18,
    tint: '§b',
    waves: [
      [['frost_wolf', 4]],
      [
        ['ice_spirit', 3],
        ['frost_wolf', 1],
      ],
      [
        ['yeti', 1],
        ['ice_spirit', 2],
      ],
      [
        ['yeti', 2],
        ['frost_wolf', 2],
      ],
    ],
  },
  volcano: {
    name: '灼熱洞',
    lv: 24,
    tint: '§c',
    waves: [
      [['salamander', 4]],
      [
        ['fire_spirit', 2],
        ['ash_skeleton', 2],
      ],
      [
        ['ash_skeleton', 3],
        ['salamander', 2],
      ],
      [
        ['lava_golem', 1],
        ['fire_spirit', 2],
      ],
    ],
  },
  castle: {
    name: '常夜の城',
    lv: 28,
    tint: '§5',
    waves: [
      [
        ['night_soldier', 4],
        ['gargoyle', 1],
      ],
      [
        ['night_soldier', 3],
        ['shadow_mage', 2],
      ],
      [
        ['black_knight', 1],
        ['shadow_mage', 1],
        ['night_soldier', 1],
      ],
      [
        ['black_knight', 1],
        ['gargoyle', 3],
      ],
    ],
  },
};
/** 宝箱の中身: 段階ごと。道具は、items=野外の宝箱 deep=迷宮の宝箱。お金と素材は、宝箱の n(何個分か)だけ掛けて渡す。固定の装飾品は CHEST_FIXED
 *   道具は [鍵, 数, 入っている割合]。割合を省くと、かならず入っている。回復薬とエーテルは、入っていないことのほうが多い
 *   もらえる数の合計は tools/check/gifts.mjs が調べる
 *   灯守べんとうは入れない。人の手で作られ、人から人へ渡る物なので、店・頼みごと・本編のお礼でだけ手に入る */
export const CHEST_LOOT = [
  {
    gold: [30, 60],
    items: [
      ['potion_s', 1, 0.3],
      ['feather', 1],
    ],
    mats: [['gel', 3]],
  },
  {
    gold: [80, 140],
    items: [['potion_s', 1, 0.3]],
    deep: [
      ['potion_s', 1, 0.5],
      ['ether_s', 1, 0.25],
    ],
    mats: [
      ['fang', 2],
      ['spore', 2],
      ['wood', 2],
    ],
  },
  {
    gold: [200, 320],
    items: [
      ['potion_s', 1, 0.25],
      ['ether_s', 1, 0.2],
      ['feather', 1],
    ],
    deep: [
      ['potion_m', 1, 0.25],
      ['ether_s', 1, 0.3],
      ['feather', 2],
    ],
    mats: [
      ['shell', 2],
      ['sandgem', 2],
    ],
  },
  {
    gold: [420, 600],
    items: [['potion_s', 1, 0.25]],
    deep: [
      ['potion_m', 1, 0.3],
      ['ether_m', 1, 0.15],
    ],
    mats: [
      ['fur', 3],
      ['icecore', 2],
    ],
  },
  {
    gold: [700, 1000],
    items: [['ether_s', 1, 0.25]],
    deep: [
      ['potion_l', 1, 0.15],
      ['ether_m', 1, 0.2],
    ],
    mats: [
      ['scale', 3],
      ['ember', 2],
    ],
  },
  {
    gold: [1100, 1600],
    deep: [
      ['potion_l', 1, 0.3],
      ['elixir', 1, 0.1],
    ],
    mats: [['night', 3]],
  },
];
export const CHEST_FIXED = { forest_d2: 'a_life', desert_d2: 'a_guard', snow_d2: 'a_mind', volcano_d2: 'a_power' };

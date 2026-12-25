// 住人の一日: 時の区切り・姿勢・しぐさ・手に持つ物・だれがいつどこにいるか
//   居場所の名前は、建物を描く所(generator の homes・squares・town・places)で付けた物。表と合わなければ、作成が止まる

/** 街の一日。夜が明けるまでは点灯夫テオの拍子木で、明けたあとは空の時刻で区切る。どちらも、一日は20分 */
export const PHASES = [
  { id: 'wake', name: '起きどき', sec: 180 },
  { id: 'work', name: '働きどき', sec: 480 },
  { id: 'meal', name: '飯どき', sec: 240 },
  { id: 'rest', name: '休みどき', sec: 300 },
];
/** 夜が明けたあとの区切り。[この時刻から, 区切り] */
export const HOURS = [
  [0, 0],
  [1200, 1],
  [6000, 2],
  [7800, 1],
  [12400, 2],
  [14200, 3],
  [22800, 0],
];
/** 夜が明けたあとの、空の時刻 t に当たる区切り。ago: 始まってから過ぎたティック  pm: 昼の飯どきより後か */
export const hourOf = t => {
  const [from, ph] = HOURS.findLast(([h]) => t >= h);
  // 起きどきは、日づけの変わり目をまたぐ
  return { ph, ago: from ? t - from : t + 24000 - HOURS.at(-1)[0], pm: t >= HOURS[3][0] && t < HOURS.at(-1)[0] };
};
/** 居場所で過ごすティック数。日課の表の秒数は、区切りが短い夜明け後に合わせてある。明けるまでは、その倍だけ過ごす */
export const spend = (sec, dawn) => sec * (dawn ? 20 : 40);
/** 区切りが変わってから動き出すまでの間(ティック)。みんなが同時に歩き出さないように、人ごとにずらす。
 *  時を知らせる人(拍子木のテオと、朝の鐘のヨハン)は、待たずに動く */
export const lag = (id, ph) => {
  let h = ph * 37 + 11;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 997;
  return id === 'teo' || (id === 'oldman' && !ph) ? 0 : 10 + (h % 150);
};
/** 門の番を代わるとき、2人が並んで立っている長さ(ティック)。引きつぎの立ち話が、1つ入る */
export const RELIEF = 360;
/** 姿勢(aster:pose)。居場所を描く generator/rooms.mjs の番号と同じ */
export const POSE = { stand: 0, walk: 1, sit: 2, sleep: 3, kneel: 4, climb: 5 };
/** しぐさ(aster:act)。名前ごとの動きは generator/art/gestures.mjs にある。文は手帳に出す */
export const ACTS = {
  '': '',
  hammer: '槌をふるっている',
  sweep: '掃きそうじをしている',
  read: '本を読んでいる',
  write: '書き物をしている',
  stir: 'なべをまぜている',
  knead: '生地をこねている',
  eat: '食べている',
  drink: '飲んで一息ついている',
  talk: 'おしゃべりをしている',
  think: '考えごとをしている',
  gaze: '空を見上げている',
  peer: '遠くを見ている',
  pray: '祈っている',
  guard: '見張りに立っている',
  clap: '拍子木を打っている',
  ring: '鐘の綱をにぎっている',
  polish: '鐘をみがいている',
  hoe: '畑をたがやしている',
  pick: '草花をつんでいる',
  pour: '水や油を足している',
  reach: '街灯の手入れをしている',
  wash: '洗い物をしている',
  hang: '布を干している',
  mend: 'つくろい物をしている',
  draw: '絵を描いている',
  play: '遊んでいる',
  spar: 'けいこをしている',
  aim: '弓のけいこをしている',
  strum: 'リュートを弾いている',
  fish: '釣りをしている',
  poke: '火の番をしている',
  carry: '荷を運んでいる',
  grind: '刃を研いでいる',
  board: '盤で遊んでいる',
  stretch: 'のびをしている',
  work: '手仕事をしている',
  sow: 'えさや種をまいている',
  warm: '火にあたっている',
  pet: '猫をなでている',
  chop: '薪を割っている',
};
export const ACT = Object.fromEntries(Object.keys(ACTS).map((k, i) => [k, i]));
/** 休みなくくり返すしぐさの、一振りの間(ティック)。音(systems/bustle.js)も動き(generator/art/gestures.mjs)も、ここから読む */
export const BEAT = { hammer: 22, sweep: 28, ring: 42, hoe: 34, spar: 28, chop: 44 };
/** ときどきするしぐさが、始まってから音の出る形になるまで(ティック)。拍子木を打つ、弦をはじく、駒を置く、矢を放つ、など */
export const SNAP = { clap: 3, strum: 2, board: 8, eat: 8, drink: 12, aim: 30 };
/** 手に持つ物(aster:hold)。名前ごとの形は generator/art/hands.mjs にある */
export const HOLDS = [
  '',
  'pen',
  'book',
  'mug',
  'spoon',
  'bread',
  'tray',
  'paper',
  'hammer',
  'tongs',
  'sword',
  'spear',
  'bow',
  'cane',
  'broom',
  'ladle',
  'peel',
  'cloth',
  'sack',
  'basket',
  'brush',
  'oilcan',
  'can',
  'hoe',
  'rod',
  'clapper',
  'lute',
  'stick',
  'blanket',
  'staff',
  'branch',
  'axe',
];
export const HOLD = Object.fromEntries(HOLDS.map((k, i) => [k, i]));
/** 両手で持つ物。歩くときも話すときも、体の前でかかえたままにする */
export const BOTH = ['book', 'tray', 'sack', 'lute', 'broom'];

// ---- 街灯 ----
// 夜が明けるまでは、毎日1本ずつ手入れをする
const LAMPS = ['lamp_00', 'lamp_04', 'lamp_01', 'lamp_05', 'lamp_02', 'lamp_06', 'lamp_03', 'lamp_07'],
  FAR = ['lamp_10', 'lamp_20', 'lamp_30', 'lamp_40', 'lamp_11', 'lamp_21', 'lamp_31', 'lamp_41'],
  EDGE = ['lamp_12', 'lamp_22', 'lamp_32', 'lamp_42', 'lamp_13', 'lamp_33', 'lamp_43'];
// 明けたあとは、朝に全部を消し、夕方に全部を灯す。広場の8本と大通りの15本を、歩く道のりがいちばん短い順に回る
const tour = s => s.split(' ').map(n => 'lamp_' + n),
  PLAZA = tour('01 00 06 07 02 03 05 04'),
  AVENUE = tour('10 40 41 11 21 31 33 22 12 43 42 13 32 30 20');
/** 街灯1本にかける秒数と、手をのばしてから火が変わるまでのティック */
export const TEND = 3,
  FLAME = 26;
/** 街灯を回る。もう済んでいる街灯は、その場で飛ばす(tended) */
const tend = l => l.map(k => [k, TEND]);
/** 門に立ったまま、パンをかじる */
const BREAD = { act: 'eat', hold: 'bread' };
/** 夜が明けたあと、居場所 spot の街灯は、もう手入れがいらないか。out は消えている街灯。朝は消えていれば、午後は灯っていればよい */
export const tended = (spot, out, pm) => spot.startsWith('lamp_') && !!out?.[spot] === !pm;
/** 夜が明けたあと、休んで時を進めたときに消えている街灯。空の時刻ごと。書いていない時刻は、全部灯っている */
export const OUT = { 1200: PLAZA, 6000: [...PLAZA, ...AVENUE], 7800: [...PLAZA, ...AVENUE], 12400: PLAZA };

/**
 * 住人ごとの一日。
 *   post  … 持ち場。物語で探されている間は、ここで待つ
 *   speed … 歩く速さ(1ティックに進むマス)。省くと 0.11
 *   day   … 区切りごとの [居場所, 秒, しぐさや持ち物の上書き] の並び。最後の場所で、次の区切りを待つ
 *           秒は、夜が明けたあとの長さ。明けるまでは、その倍になる(spend)
 *           居場所を並べて書くと、一巡するたびに次の場所へ移る。go は、そこへ歩く間だけ手に持つ物
 *   after … 街に起きた出来事のあと、その区切りの過ごし方を差しかえる。pm は、夜が明けたあとの午後と夜
 *   pair  … 門の番を代わる相手。どちらかは、かならず自分の持ち場に立っている
 *   when  … この出来事のあとにだけ、街にいる
 *   out   … 街の外で暮らしている。会うまでは、手帳の「街の人」に出ない
 */
export const LIFE = {
  elder: {
    post: 'hall_front',
    speed: 0.075,
    go: 'staff',
    day: [
      [
        ['garden_lamp', 30, { go: 'oilcan' }],
        ['garden_bench', 0],
      ],
      [
        ['hall_desk', 60],
        ['plaza_pray', 45],
        ['hall_front', 0],
      ],
      [['inn_a2', 0]],
      [
        ['hall_board_e', 55],
        ['hall_bed_e', 0],
      ],
    ],
    after: {
      zephyr: {
        0: [
          ['hall_window', 22],
          ['garden_bench', 0],
        ],
      },
    },
  },
  class: {
    post: 'temple_altar',
    speed: 0.09,
    day: [
      [
        ['hall_fire', 20],
        ['temple_sweep', 0],
      ],
      [
        ['temple_altar', 90],
        ['temple_pray', 30],
        ['temple_altar', 0],
      ],
      [['inn_b2', 0]],
      [
        ['hall_board_o', 60],
        ['hall_bed_o', 0],
      ],
    ],
  },
  guild: {
    post: 'guild_desk',
    day: [
      [
        ['mina_flower', 30],
        ['guild_board', 0],
      ],
      [
        ['guild_desk', 100],
        ['guild_shelf', 30],
        ['guild_desk', 0],
      ],
      [['inn_c1', 0]],
      [
        ['mina_chair', 70],
        ['mina_bed', 0],
      ],
    ],
    after: {
      snow: {
        0: [
          ['wash_b', 30],
          ['guild_board', 0],
        ],
      },
    },
  },
  inn: {
    post: 'inn_desk',
    day: [
      [
        ['inn_laundry', 40],
        ['inn_board', 0],
      ],
      [
        ['inn_desk', 90],
        ['stall_buy', 25, { go: 'basket' }],
        ['inn_laundry2', 30, { go: 'cloth' }],
        ['inn_desk', 0],
      ],
      [
        ['inn_pot', 12],
        ['inn_serve', 35, { go: 'tray' }],
        ['inn_pot', 12],
        ['inn_serve', 0, { go: 'tray' }],
      ],
      [
        ['inn_front', 25, { go: 'broom' }],
        ['inn_bed_h', 0],
      ],
    ],
    after: {
      snow: {
        1: [
          ['inn_desk', 90],
          ['wash_a', 35, { go: 'cloth' }],
          ['wash_line', 20, { go: 'cloth' }],
          ['inn_desk', 0],
        ],
      },
      // 桟橋から帰ってくる夫を、起きて待つ
      dawn: {
        3: [
          ['inn_front', 25, { go: 'broom' }],
          ['inn_desk', 150],
          ['inn_bed_h', 0],
        ],
      },
    },
  },
  smith: {
    post: 'forge_desk',
    day: [
      [
        ['forge_fire', 40],
        ['forge_anvil', 0],
      ],
      [
        ['forge_anvil', 60],
        ['forge_desk', 60],
        ['armor_visit', 20],
        ['forge_grind', 30],
        ['forge_desk', 0],
      ],
      [['inn_d0', 0]],
      [
        ['gand_fire', 70],
        ['gand_bed', 0],
      ],
    ],
  },
  armorer: {
    post: 'armor_desk',
    speed: 0.12,
    day: [
      [
        ['lize_tidy', 15],
        ['armor_loom', 0],
      ],
      [
        ['armor_desk', 60],
        ['forge_visit', 25],
        ['armor_anvil', 50],
        ['armor_dry', 30, { go: 'cloth' }],
        ['armor_desk', 0],
      ],
      [['inn_d1', 0]],
      [
        ['lize_table', 75],
        ['lize_bed', 0],
      ],
    ],
  },
  item: {
    post: 'item_desk',
    speed: 0.12,
    day: [
      [
        ['popo_bed', 45],
        ['popo_stretch', 12],
        ['item_desk', 0],
      ],
      [
        ['item_desk', 55],
        ['herb_bed', 35, { go: 'basket' }],
        ['item_brew', 35, { go: 'basket' }],
        ['item_shelf', 20],
        ['item_desk', 0],
      ],
      [['inn_d2', 0]],
      [
        ['popo_table', 75],
        ['popo_bed', 0],
      ],
    ],
    after: {
      desert: {
        1: [
          ['item_desk', 20],
          ['stall_nadi_buy', 25],
          ['herb_bed', 25, { go: 'basket' }],
          ['item_brew', 35, { go: 'basket' }],
          ['item_desk', 0],
        ],
      },
    },
  },
  astro: {
    post: 'tower_front',
    speed: 0.1,
    day: [
      [['plaza_lamp', 0]],
      [
        ['tower_bed', 80],
        ['tower_map', 55],
        ['tower_front', 0],
      ],
      [['tower_table1', 0]],
      [
        ['tower_scope', 60],
        ['tower_note', 30],
        ['tower_top', 0],
      ],
    ],
  },
  library: {
    post: 'library_desk',
    speed: 0.13,
    day: [
      [
        ['library_shelf', 45],
        ['library_desk', 0],
      ],
      [
        ['library_desk', 110],
        ['bench_e2', 40, { go: 'book' }],
        ['library_desk', 0, { go: 'book' }],
      ],
      [
        ['inn_visit', 6, { act: 'talk', hold: '' }],
        ['tower_table2', 0, { go: 'tray' }],
      ],
      [
        ['library_read1', 45],
        ['library_bed', 0],
      ],
    ],
  },
  farmer: {
    post: 'field_gate',
    go: 'hoe',
    day: [
      [
        ['coop_feed', 30, { go: 'sack' }],
        ['field_a', 0],
      ],
      [
        ['field_a', 35],
        ['stall_veg', 70, { go: 'basket' }],
        ['seedbed', 25, { go: 'can' }],
        ['field_gate', 0],
      ],
      [['inn_d3', 0, { go: '' }]],
      [
        ['rob_fire', 70, { go: '' }],
        ['rob_bed', 0, { go: '' }],
      ],
    ],
    after: {
      dawn: {
        1: [
          ['field_c', 45],
          ['stall_veg', 60, { go: 'basket' }],
          ['field_gate', 0],
        ],
      },
    },
  },
  mei: {
    post: 'plaza_easel',
    speed: 0.13,
    day: [
      [
        ['rob_door', 10],
        ['field_mei', 25, { go: 'basket' }],
        ['plaza_flower', 0, { go: 'basket' }],
      ],
      [
        ['plaza_easel', 45],
        ['library_read2', 40],
        ['base_in2', 35],
        ['plaza_easel', 0],
      ],
      [['inn_d4', 0]],
      [
        ['plaza_kid2', 25],
        ['mei_table', 40],
        ['mei_bed', 0],
      ],
    ],
  },
  kid: {
    post: 'plaza_kid',
    speed: 0.17,
    go: 'stick',
    day: [
      [
        ['bakery_front', 22, { go: '' }],
        ['yard_watch', 24],
        ['plaza_kid', 0],
      ],
      [
        ['base_in', 40],
        ['base_top', 25],
        ['coop_watch', 25],
        ['base_front', 25],
        ['plaza_kid', 0],
      ],
      [['inn_b4', 0, { go: '' }]],
      [
        ['plaza_kid', 25],
        ['home_floor', 40, { go: '' }],
        ['home_toto', 0, { go: '' }],
      ],
    ],
  },
  marta: {
    post: 'bakery_shop',
    day: [
      [
        ['home_window', 5],
        ['bakery_knead', 35],
        ['bakery_oven', 0],
      ],
      [
        ['bakery_shop', 30],
        ['inn_visit', 20, { go: 'sack' }],
        ['bench_w2', 35],
        ['bakery_knead', 30],
        ['bakery_shop', 0],
      ],
      [['inn_b3', 0]],
      [['home_marta', 0]],
    ],
  },
  oldman: {
    post: 'bench_w1',
    speed: 0.075,
    go: 'cane',
    day: [
      [['bell_rope', 0, { go: '', act: 'gaze' }]],
      [
        ['bell_top', 40, { go: '' }],
        ['bench_w1', 60],
        ['forge_visit2', 0],
      ],
      [['inn_a3', 0]],
      [['home_johan', 0]],
    ],
    after: {
      dawn: {
        0: [
          ['bell_rope', 18, { go: '' }],
          ['bell_view', 0, { go: '' }],
        ],
        // みんなより先に起きて、綱の前で朝を待つ
        3: [
          ['home_johan', 270],
          ['bell_rope', 0, { go: '', act: 'gaze' }],
        ],
      },
    },
  },
  // 守備隊は、4つの門を2人ずつの組で守る。昼の番は働きどきに、夜の番は飯どきから次の起きどきまで立つ。
  // 相手が門に着いて引きつぐまで、前の番は離れない(systems/life.js の proceed)。
  // どの区切りでも、2人のどちらかの過ごし方は、門の番だけにする
  guard_s: {
    post: 'gate_s',
    pair: 'night_s',
    go: 'spear',
    day: [
      [
        ['yard_teach', 34],
        ['gate_s', 0],
      ],
      [['gate_s', 0]],
      [['inn_c3', 0, { go: '' }]],
      [
        ['gate_s', 25],
        ['home_balt', 0, { go: '' }],
      ],
    ],
    after: {
      // 夜が明けると、夜の番は昼まで眠っているので、昼の飯は門でとる
      dawn: { 2: [['gate_s', 0, BREAD]] },
      pm: { 2: [['inn_c3', 0, { go: '' }]] },
    },
  },
  guard_w: {
    post: 'gate_w',
    pair: 'night_w',
    speed: 0.125,
    go: 'spear',
    day: [
      [
        ['yard_a', 26],
        ['yard_dummy', 20],
        // 槍を忘れて門へ来る。夜の番のブルーノが、預かってくれている
        ['gate_w', 0, { go: '', act: '', hold: '' }],
      ],
      [['gate_w', 0]],
      [['inn_c4', 0, { go: '' }]],
      [
        [['mess_c', 'bench_e1'], 45, { go: '' }],
        ['guard_bed_w', 0, { go: '' }],
      ],
    ],
    after: {
      dawn: {
        0: [
          ['yard_dummy', 35],
          ['gate_w', 0, { go: '', act: '', hold: '' }],
        ],
        2: [['gate_w', 0, BREAD]],
      },
      pm: { 2: [['inn_c4', 0, { go: '' }]] },
    },
  },
  guard_n: {
    post: 'gate_n',
    pair: 'night_n',
    speed: 0.09,
    go: 'spear',
    day: [
      [
        ['mess_grind', 18, { go: '' }],
        ['mess_dry', 20, { go: 'cloth' }],
        ['gate_n', 0],
      ],
      [['gate_n', 0]],
      [['mess_a', 0, { go: '' }]],
      [
        [['mess_b', 'wall_n', 'mess_b', 'temple_pew1'], 40, { go: '' }],
        ['guard_bed_n', 0, { go: '' }],
      ],
    ],
    after: {
      dawn: {
        // 夜が明けてから、朝まで眠れるようになった
        0: [
          ['guard_bed_n', 25, { go: '' }],
          ['mess_dry', 15, { go: 'cloth' }],
          ['gate_n', 0],
        ],
        2: [['gate_n', 0, BREAD]],
      },
      pm: { 2: [['mess_a', 0, { go: '' }]] },
    },
  },
  guard_e: {
    post: 'gate_e',
    pair: 'night_e',
    speed: 0.12,
    go: 'spear',
    day: [
      [
        ['yard_b', 26],
        ['gate_e', 0],
      ],
      [['gate_e', 0]],
      [['inn_c0', 0, { go: '' }]],
      [
        [['wall_e', 'temple_pew2'], 45],
        ['guard_bed_e', 0, { go: '' }],
      ],
    ],
    after: {
      dawn: {
        // 日が昇る前に起きて、城壁の上で待つ
        0: [
          ['wall_e', 30],
          ['gate_e', 0],
        ],
        2: [['gate_e', 0, BREAD]],
        3: [
          ['guard_bed_e', 285, { go: '' }],
          ['wall_e', 0],
        ],
      },
      pm: { 2: [['inn_c0', 0, { go: '' }]] },
    },
  },
  night_s: {
    post: 'gate2_s',
    pair: 'guard_s',
    go: 'spear',
    day: [
      [['gate2_s', 0]],
      [
        ['mess_a', 35],
        ['guard_bed_s', 105, { go: '' }],
        ['gate2_s', 0],
      ],
      [
        ['gate2_s', 30, BREAD],
        ['gate2_s', 0],
      ],
      // 出た人と帰った人の数を、日誌で合わせる
      [
        ['gate2_s', 40],
        ['gate2_s', 30, { act: 'read', hold: 'book' }],
        ['gate2_s', 0],
      ],
    ],
    after: {
      dawn: {
        1: [
          ['mess_a', 35],
          ['guard_bed_s', 0, { go: '' }],
        ],
        2: [['guard_bed_s', 0, { go: '' }]],
      },
      pm: {
        1: [
          ['guard_bed_s', 70, { go: '' }],
          ['mess_a', 25, { go: '', act: 'write', hold: 'pen' }],
          ['gate2_s', 0],
        ],
        2: [
          ['gate2_s', 30, BREAD],
          ['gate2_s', 0],
        ],
      },
    },
  },
  night_w: {
    post: 'gate2_w',
    pair: 'guard_w',
    speed: 0.1,
    go: 'spear',
    day: [
      [['gate2_w', 0]],
      [
        ['mess_c', 35],
        ['guard_bed_w', 85, { go: '' }],
        ['bench_e1', 40, { go: '', act: 'gaze', hold: '' }],
        ['gate2_w', 0],
      ],
      [
        ['gate2_w', 30, BREAD],
        ['gate2_w', 0],
      ],
      [
        ['gate2_w', 60],
        ['gate2_w', 20, { act: 'peer' }],
        ['gate2_w', 0],
      ],
    ],
    after: {
      dawn: {
        1: [
          ['mess_c', 35],
          ['guard_bed_w', 0, { go: '' }],
        ],
        2: [['guard_bed_w', 0, { go: '' }]],
      },
      pm: {
        1: [
          ['guard_bed_w', 45, { go: '' }],
          ['bench_e1', 40, { go: '', act: 'gaze', hold: '' }],
          ['gate2_w', 0],
        ],
        2: [
          ['gate2_w', 30, BREAD],
          ['gate2_w', 0],
        ],
      },
    },
  },
  night_n: {
    post: 'gate2_n',
    pair: 'guard_n',
    go: 'spear',
    day: [
      [['gate2_n', 0]],
      [
        ['mess_b', 35, BREAD],
        ['mess_b', 30, { act: 'mend', hold: '' }],
        ['guard_bed_e', 85, { go: '' }],
        ['gate2_n', 0],
      ],
      [
        ['gate2_n', 30, BREAD],
        ['gate2_n', 0],
      ],
      [
        ['gate2_n', 50],
        ['gate2_n', 40, { act: 'drink', hold: 'mug' }],
        ['gate2_n', 0],
      ],
    ],
    after: {
      dawn: {
        1: [
          ['mess_b', 35, BREAD],
          ['guard_bed_e', 0, { go: '' }],
        ],
        2: [['guard_bed_e', 0, { go: '' }]],
      },
      pm: {
        1: [
          ['guard_bed_e', 60, { go: '' }],
          ['mess_b', 35, { go: '', act: 'mend', hold: '' }],
          ['gate2_n', 0],
        ],
        2: [
          ['gate2_n', 30, BREAD],
          ['gate2_n', 0],
        ],
      },
    },
  },
  night_e: {
    post: 'gate2_e',
    pair: 'guard_e',
    speed: 0.12,
    go: 'spear',
    day: [
      [
        ['gate2_e', 25],
        ['gate2_e', 7, { act: 'stretch' }],
        ['gate2_e', 0],
      ],
      [
        ['mess_d', 35],
        ['guard_bed_n', 115, { go: '' }],
        ['gate2_e', 0],
      ],
      [
        ['gate2_e', 30, BREAD],
        ['gate2_e', 0],
      ],
      [
        ['gate2_e', 35],
        ['gate2_e', 7, { act: 'stretch' }],
        ['gate2_e', 45],
        ['gate2_e', 7, { act: 'stretch' }],
        ['gate2_e', 0],
      ],
    ],
    after: {
      dawn: {
        1: [
          ['mess_d', 35],
          ['guard_bed_n', 0, { go: '' }],
        ],
        2: [['guard_bed_n', 0, { go: '' }]],
      },
      pm: {
        1: [
          ['guard_bed_n', 115, { go: '' }],
          ['gate2_e', 0],
        ],
        2: [
          ['gate2_e', 30, BREAD],
          ['gate2_e', 0],
        ],
      },
    },
  },
  teo: {
    post: 'plaza_call',
    speed: 0.13,
    go: 'oilcan',
    day: [
      [
        ['plaza_call', 10],
        [LAMPS, 10],
        ['plaza_call', 0, { act: '', go: '' }],
      ],
      [
        ['plaza_call', 10],
        [FAR, 12],
        [EDGE, 12],
        ['teo_bench', 40],
        ['teo_bed', 45, { go: '' }],
        ['plaza_call', 0, { act: '', go: '' }],
      ],
      [
        ['plaza_call', 8],
        ['inn_b1', 50, { go: '' }],
        ['plaza_call', 0, { act: '', go: '' }],
      ],
      [
        ['plaza_call', 8],
        ['teo_fire', 40, { go: '' }],
        [LAMPS, 10],
        ['plaza_call', 0, { act: '', go: '' }],
      ],
    ],
    after: {
      dawn: {
        // 朝はヨハンの鐘が知らせるので、起きたらすぐに、広場の街灯を消して回る
        0: [...tend(PLAZA), ['plaza_call', 0, { act: '', go: '' }]],
        1: [['plaza_call', 10], ...tend(PLAZA), ...tend(AVENUE), ['plaza_call', 0, { act: '', go: '' }]],
        // 飯どきが、夜明け前より短い
        2: [
          ['plaza_call', 8],
          ['inn_b1', 36, { go: '' }],
          ['plaza_call', 0, { act: '', go: '' }],
        ],
      },
      pm: {
        // 大通りは遠いので、日の高いうちから灯し始める。広場に灯が入るのは、みんなの夕飯のころ
        1: [['plaza_call', 10], ...tend(AVENUE), ['plaza_call', 0, { act: '', go: '' }]],
        2: [['plaza_call', 8], ...tend(PLAZA), ...tend(AVENUE), ['plaza_call', 0, { act: '', go: '' }]],
        // 灯し残しがあれば先に済ませ、遅い夕飯をとる。夜どおし時を数えなくてよくなったので、朝まで眠れる
        3: [
          ['plaza_call', 8],
          ...tend(PLAZA),
          ...tend(AVENUE),
          ['inn_b1', 45, { go: '' }],
          ['teo_fire', 35, { go: '' }],
          ['teo_bench', 30],
          ['teo_bed', 0, { go: '' }],
        ],
      },
    },
  },
  fisher: {
    out: true,
    post: 'pier_fish',
    speed: 0.1,
    go: 'rod',
    day: [
      [
        ['hut_front', 25],
        ['pier_fish', 0],
      ],
      [
        ['pier_fish', 110],
        ['pier_barrel', 30],
        ['pier_fish', 0],
      ],
      [['hut_table', 0]],
      [
        ['hut_fire', 60, { go: '' }],
        ['hut_bed', 0, { go: '' }],
      ],
    ],
    after: {
      dawn: {
        0: [['pier_fish', 0]],
        2: [['hut_front', 0]],
        3: [
          ['inn_gen', 40, { go: '' }],
          ['inn_bed_g', 0, { go: '' }],
        ],
      },
    },
  },
  edda: {
    post: 'guild_c',
    day: [
      [
        ['guild_window', 40],
        ['guild_b', 0],
      ],
      [
        ['guild_board2', 35],
        ['wood_chop', 45],
        ['yard_target', 45, { go: 'bow' }],
        ['guild_c', 0],
      ],
      [['inn_a1', 0]],
      [
        ['guild_map_a', 65],
        ['guild_bed', 0],
      ],
    ],
  },
  leo: {
    when: 'gift_yuki',
    post: 'guild_d',
    day: [
      [
        ['leo_chair', 35],
        ['guild_a', 0],
      ],
      [
        ['guild_d', 35],
        ['wood_seat', 55],
        ['bench_e3', 40],
        ['guild_d', 0],
      ],
      [['inn_b0', 0]],
      [
        ['guild_map_b', 50],
        ['leo_bed', 0],
      ],
    ],
  },
  nadi: {
    when: 'desert',
    post: 'stall_nadi',
    day: [
      [
        ['inn_room3', 30],
        ['stall_nadi', 0],
      ],
      [
        ['stall_nadi', 110],
        ['item_visit', 35, { go: 'sack' }],
        ['stall_nadi', 0],
      ],
      [['inn_c2', 0]],
      [
        ['bench_w3', 40],
        ['inn_room3', 0],
      ],
    ],
  },
  luca: {
    post: 'plaza_song',
    go: 'lute',
    day: [
      [
        ['inn_room1', 40],
        ['bench_n1', 0],
      ],
      [
        ['plaza_song', 90],
        ['bench_n1', 60],
        ['plaza_song', 0],
      ],
      [['inn_a4', 0, { act: 'strum', hold: 'lute' }]],
      [['inn_room1', 0]],
    ],
  },
  cat: {
    post: 'cat_hall',
    speed: 0.15,
    day: [
      [
        ['cat_coop', 15],
        ['cat_inn', 0],
      ],
      [
        ['cat_stall', 60],
        ['cat_bench', 90],
        ['cat_library', 0],
      ],
      [['cat_inn', 0]],
      [['cat_hall', 0]],
    ],
  },
  // 宿営地の4人。街の拍子木は聞こえないが、同じころに起きて、同じころに眠る
  hermit: {
    out: true,
    post: 'hermit_field',
    speed: 0.075,
    go: 'cane',
    day: [
      [['hermit_field', 0, { go: 'basket' }]],
      [
        ['hermit_tree', 70],
        ['hermit_field', 60, { go: 'basket' }],
        ['hermit_fire', 0],
      ],
      [['hermit_fire', 0]],
      [
        ['hermit_table', 60],
        ['hermit_bed', 0],
      ],
    ],
  },
  salim: {
    out: true,
    post: 'salim_desk',
    speed: 0.105,
    day: [
      [
        ['salim_well', 35],
        ['salim_load', 0],
      ],
      [
        ['salim_desk', 100],
        ['salim_load', 40],
        ['salim_desk', 0],
      ],
      [['salim_fire', 0]],
      [
        ['salim_well', 25],
        ['salim_bed', 0],
      ],
    ],
  },
  yuki: {
    out: true,
    post: 'yuki_look',
    day: [
      [
        ['yuki_look', 30],
        ['yuki_wood', 0],
      ],
      [
        ['yuki_wood', 50],
        ['yuki_look', 100],
        ['yuki_fire', 0],
      ],
      [['yuki_fire', 0]],
      [
        ['yuki_table', 60],
        ['yuki_bed', 0],
      ],
    ],
  },
  igna: {
    out: true,
    post: 'igna_look',
    speed: 0.125,
    day: [
      [
        ['igna_look', 40],
        ['igna_desk', 0],
      ],
      [
        ['igna_look', 80],
        ['igna_tent', 45],
        ['igna_desk', 60],
        ['igna_look', 0],
      ],
      [['igna_fire', 0]],
      [
        ['igna_look', 80],
        ['igna_bed', 0],
      ],
    ],
  },
};
/** 夜明けの朝、街の人が並んで待つ所 */
export const DAWN = Object.fromEntries([
  ...[
    'elder',
    'class',
    'guild',
    'inn',
    'fisher',
    'smith',
    'armorer',
    'item',
    'astro',
    'library',
    'farmer',
    'mei',
    'kid',
    'marta',
    'guard_s',
    'guard_w',
    'guard_n',
    'guard_e',
    'teo',
    'edda',
    'leo',
    'nadi',
    'luca',
    'cat',
  ].map((k, i) => [k, 'dawn_' + i]),
  ['oldman', 'bell_rope'], // 鐘を鳴らしている
  // 夜の番は、門から朝日を見る
  ...['s', 'w', 'n', 'e'].map(k => ['night_' + k, 'gate2_' + k]),
]);
/** 星灯が戻ったあと、星門の前で帰りを待つ所 */
export const STAGE = ['stage_0', 'stage_1', 'stage_2'];

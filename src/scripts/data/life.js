import { life as l_elder } from './npcs/elder.js';
import { life as l_class } from './npcs/class.js';
import { life as l_guild } from './npcs/guild.js';
import { life as l_inn } from './npcs/inn.js';
import { life as l_smith } from './npcs/smith.js';
import { life as l_armorer } from './npcs/armorer.js';
import { life as l_item } from './npcs/item.js';
import { life as l_astro } from './npcs/astro.js';
import { life as l_library } from './npcs/library.js';
import { life as l_farmer } from './npcs/farmer.js';
import { life as l_mei } from './npcs/mei.js';
import { life as l_kid } from './npcs/kid.js';
import { life as l_marta } from './npcs/marta.js';
import { life as l_oldman } from './npcs/oldman.js';
import { life as l_guard_s } from './npcs/guard_s.js';
import { life as l_guard_w } from './npcs/guard_w.js';
import { life as l_guard_n } from './npcs/guard_n.js';
import { life as l_guard_e } from './npcs/guard_e.js';
import { life as l_night_s } from './npcs/night_s.js';
import { life as l_night_w } from './npcs/night_w.js';
import { life as l_night_n } from './npcs/night_n.js';
import { life as l_night_e } from './npcs/night_e.js';
import { life as l_teo } from './npcs/teo.js';
import { life as l_fisher } from './npcs/fisher.js';
import { life as l_edda } from './npcs/edda.js';
import { life as l_leo } from './npcs/leo.js';
import { life as l_nadi } from './npcs/nadi.js';
import { life as l_luca } from './npcs/luca.js';
import { life as l_cat } from './npcs/cat.js';
import { life as l_hermit } from './npcs/hermit.js';
import { life as l_salim } from './npcs/salim.js';
import { life as l_yuki } from './npcs/yuki.js';
import { life as l_igna } from './npcs/igna.js';
import { PLAZA, AVENUE } from './routine.js';
export { TEND, FLAME } from './routine.js';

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
  elder: l_elder,
  class: l_class,
  guild: l_guild,
  inn: l_inn,
  smith: l_smith,
  armorer: l_armorer,
  item: l_item,
  astro: l_astro,
  library: l_library,
  farmer: l_farmer,
  mei: l_mei,
  kid: l_kid,
  marta: l_marta,
  oldman: l_oldman,
  guard_s: l_guard_s,
  guard_w: l_guard_w,
  guard_n: l_guard_n,
  guard_e: l_guard_e,
  night_s: l_night_s,
  night_w: l_night_w,
  night_n: l_night_n,
  night_e: l_night_e,
  teo: l_teo,
  fisher: l_fisher,
  edda: l_edda,
  leo: l_leo,
  nadi: l_nadi,
  luca: l_luca,
  cat: l_cat,
  hermit: l_hermit,
  salim: l_salim,
  yuki: l_yuki,
  igna: l_igna,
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

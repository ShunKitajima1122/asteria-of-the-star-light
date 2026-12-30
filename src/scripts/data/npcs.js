// 住人のことば。会話での選び方は systems/dialogue.js、日課は data/life.js
//   v     見た目の番号(generator/art/people.mjs の NPCS の並び)
//   talk  本編の進みごとの話 [この段階から, 台詞]
//   news  街の出来事のあと、1人に1度だけ話すこと [出来事, 台詞]
//   now   いましていることの話 { 居場所の名前の始まり: 台詞 }。go は歩いているとき
//   chat  そのほかの話。「もっと話す」で順に聞ける
//   hi    近づいたときのひとこと [起きどき, 働きどき, 飯どき, 休みどき]
//   zzz   眠っているときの様子   wake 起こされたときの言葉   away 留守のときの書き置き(呼び鈴)
//   memo  手帳の「街の人」に残る覚え書き   dawn 夜明けの朝、みんなで朝日を見ているときの言葉
//   beast 生き物。名前を呼ぶより、なでる相手
//   menu  その人にだけできる用(systems/shop.js の MENUS)
//   frail トモリだけ。「灯火モード」を選ぶときの話 [選ぶ前, 選んだあと]
//   夜が明けるまでは「おはよう」と言わず、「起きどき」と言う。トモリとロブは、つい言ってしまう
//   台詞の代わりに [[条件, 台詞], …] と書くと、条件に合う最後の物になる。条件の書き方は systems/town.js の holds
//   会話の1行は30字、ひとこと(hi)は20字まで。はみ出すと、npm run check が見つける
import * as n_tomori from './npcs/tomori.js';
import * as n_elder from './npcs/elder.js';
import * as n_guild from './npcs/guild.js';
import * as n_inn from './npcs/inn.js';
import * as n_smith from './npcs/smith.js';
import * as n_armorer from './npcs/armorer.js';
import * as n_item from './npcs/item.js';
import * as n_class from './npcs/class.js';
import * as n_astro from './npcs/astro.js';
import * as n_library from './npcs/library.js';
import * as n_farmer from './npcs/farmer.js';
import * as n_kid from './npcs/kid.js';
import * as n_oldman from './npcs/oldman.js';
import * as n_guard_s from './npcs/guard_s.js';
import * as n_guard_w from './npcs/guard_w.js';
import * as n_guard_n from './npcs/guard_n.js';
import * as n_guard_e from './npcs/guard_e.js';
import * as n_night_s from './npcs/night_s.js';
import * as n_night_w from './npcs/night_w.js';
import * as n_night_n from './npcs/night_n.js';
import * as n_night_e from './npcs/night_e.js';
import * as n_fisher from './npcs/fisher.js';
import * as n_marta from './npcs/marta.js';
import * as n_mei from './npcs/mei.js';
import * as n_teo from './npcs/teo.js';
import * as n_edda from './npcs/edda.js';
import * as n_leo from './npcs/leo.js';
import * as n_nadi from './npcs/nadi.js';
import * as n_luca from './npcs/luca.js';
import * as n_cat from './npcs/cat.js';
import * as n_hen from './npcs/hen.js';
import * as n_hermit from './npcs/hermit.js';
import * as n_salim from './npcs/salim.js';
import * as n_yuki from './npcs/yuki.js';
import * as n_igna from './npcs/igna.js';

export const NPCS = {
  tomori: n_tomori.npc,
  elder: n_elder.npc,
  guild: n_guild.npc,
  inn: n_inn.npc,
  smith: n_smith.npc,
  armorer: n_armorer.npc,
  item: n_item.npc,
  class: n_class.npc,
  astro: n_astro.npc,
  library: n_library.npc,
  farmer: n_farmer.npc,
  kid: n_kid.npc,
  oldman: n_oldman.npc,
  guard_s: n_guard_s.npc,
  guard_w: n_guard_w.npc,
  guard_n: n_guard_n.npc,
  guard_e: n_guard_e.npc,
  night_s: n_night_s.npc,
  night_w: n_night_w.npc,
  night_n: n_night_n.npc,
  night_e: n_night_e.npc,
  fisher: n_fisher.npc,
  marta: n_marta.npc,
  mei: n_mei.npc,
  teo: n_teo.npc,
  edda: n_edda.npc,
  leo: n_leo.npc,
  nadi: n_nadi.npc,
  luca: n_luca.npc,
  cat: n_cat.npc,
  hen: n_hen.npc,
  hermit: n_hermit.npc,
  salim: n_salim.npc,
  yuki: n_yuki.npc,
  igna: n_igna.npc,
};
/** 声の高さ。省いた人は1 */
export const PITCH = {
  tomori: n_tomori.pitch,
  elder: n_elder.pitch,
  guild: n_guild.pitch,
  inn: n_inn.pitch,
  smith: n_smith.pitch,
  armorer: n_armorer.pitch,
  item: n_item.pitch,
  class: n_class.pitch,
  astro: n_astro.pitch,
  library: n_library.pitch,
  farmer: n_farmer.pitch,
  kid: n_kid.pitch,
  oldman: n_oldman.pitch,
  guard_s: n_guard_s.pitch,
  guard_w: n_guard_w.pitch,
  guard_n: n_guard_n.pitch,
  guard_e: n_guard_e.pitch,
  night_s: n_night_s.pitch,
  night_w: n_night_w.pitch,
  night_n: n_night_n.pitch,
  night_e: n_night_e.pitch,
  fisher: n_fisher.pitch,
  teo: n_teo.pitch,
  marta: n_marta.pitch,
  mei: n_mei.pitch,
  edda: n_edda.pitch,
  leo: n_leo.pitch,
  nadi: n_nadi.pitch,
  luca: n_luca.pitch,
  hermit: n_hermit.pitch,
  salim: n_salim.pitch,
  yuki: n_yuki.pitch,
  igna: n_igna.pitch,
};

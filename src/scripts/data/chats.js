import { chats as elders } from './chats/elders.js';
import { chats as bakery } from './chats/bakery.js';
import { chats as guards } from './chats/guards.js';
import { chats as shifts } from './chats/shifts.js';
import { chats as shops } from './chats/shops.js';
import { chats as farm } from './chats/farm.js';
import { chats as library } from './chats/library.js';
import { chats as guild } from './chats/guild.js';
import { chats as alone } from './chats/alone.js';
import { chats as dawn } from './chats/dawn.js';
// 住人どうしの立ち話と、灯守が帰ってきたときの場面。頭の上のふきだしに、1行ずつ出る(1行20字まで)
//   who … 話す人   t … [who の番号, ことば] の並び
//   at  … 1人めが、この名前で始まる居場所にいるときだけ
//   on  … 街の出来事の条件。書き方は systems/town.js の holds
//   ph  … 2人めが、この区切り(data/life.js の PHASES の何番めか)の過ごし方をしているときだけ
//   2人が同じ区切りに近くにいることは、tools/check/day.mjs が調べる

/** 話を始められる、2人の間の距離 */
export const EARSHOT = 8.4;

/** 星灯が戻ったあと、はじめて街へ帰ったときの場面。who は、星門の前で帰りを待つ */
export const RETURNS = [
  {
    on: 'forest',
    who: ['mei', 'farmer', 'kid'],
    t: [
      [0, 'あっ、帰ってきた!'],
      [0, '見て、見て! 花が咲いたの!'],
      [1, '森から風が吹いた、とたんにな。'],
      [2, 'ぼくが先に見つけたんだよ!'],
      [0, 'わたしだもん!'],
    ],
  },
  {
    on: 'desert',
    who: ['nadi', 'item'],
    t: [
      [0, 'あんたが、道をあけてくれた人だね!'],
      [1, 'ナディちゃん!? 本物ですかぁ!?'],
      [0, '本物! 父さんから荷物もあるよ。'],
      [1, 'うう……泣いてないですぅ。'],
      [0, '市で店を出すんだ。見に来てね!'],
    ],
  },
  {
    on: 'snow',
    who: ['inn', 'guild'],
    t: [
      [0, 'おかえり! 水が来たんだよ、水が!'],
      [1, '洗い場まで、いっきにです!'],
      [0, 'シーツを三十枚も洗っちまったよ。'],
      [1, '手がしわしわです。……うれしい。'],
    ],
  },
  {
    on: 'volcano',
    who: ['smith', 'armorer'],
    t: [
      [0, 'よう! 炉が生き返ったぞ!'],
      [1, '師匠、さっきからこればっかり。'],
      [0, '聞こえるだろ、あの音!'],
      [1, '……うん。いい音だね、師匠。'],
    ],
  },
];

export const CHATS = [
  ...elders,
  ...bakery,
  ...guards,
  ...shifts,
  ...shops,
  ...farm,
  ...library,
  ...guild,
  ...alone,
  ...dawn,
];
/** 楽士リュカの「朝の歌」。旋律は街の曲と同じ(generator/music.mjs の TOWN_A)。音名:拍 の並び
 *   星灯が1つ戻るたびに1節ずつ思い出し、夜が明けると、最後の節まで歌える */
export const SONG = [
  ['「鐘つきさんが、起きたなら」', 'D3 G3 A3 B3 A3:1.5 G3:.5 F#3 D3'],
  ['「窓の灯を、ひとつ数えて」', 'E3 G3 F#3 G3 E3:4'],
  ['「パンの焼ける、においをたどり」', 'D3 G3 A3 B3 D4:1.5 C4:.5 B3 A3'],
  ['「まだ眠い子の、手をひいて」', 'G3 E3 G3 A3 F#3:4'],
  ['「みんなで空を、待ちましょう」', 'D3 G3 A3 B3 A3:1.5 G3:.5 F#3 D3'],
  ['「おはよう、おはよう、アステリア」', 'C3 E3 A3 G3 F#3:.5 G3:.5 A3:.5 F#3:.5 G3:2'],
];
/** 続きが思い出せないときの、ひとりごと。[戻った星灯の数] */
export const STUCK = [
  '……だめだ。続きが出てこない。',
  '……この先に、もう一節あったんだ。',
  '……まだ、半分なんだ。',
  '……ここから先が、静かなんだよ。',
  '……あと、一節なんだ。',
];

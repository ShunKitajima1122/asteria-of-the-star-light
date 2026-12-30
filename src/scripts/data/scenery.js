// 技で舞台に出てくる物。並び順が、個体 aster:scenery の番号になる。形は generator/art/scenery.mjs、出し入れは core/scenery.js
//   move … 出方
//     rise  床から突き出る   lance 壁から、向いているほうへ突き出る   drop 上から落ちる
//     run   向いているほうへ走りぬける   still その場に広がる   dash 構えてから、向いているほうへ踏みこむ
//     close まわりから、まん中へ押しよせる(len を1にすると、はじめから出きっている)
//   in, out … 出きるまでと、引っこむまでの長さ(ティック)
//   deep … 隠れている深さ。drop では、落ちてくる高さ(形の目もり。16で1マス)
//   peek … 当たる前から、のぞかせておく分(0〜1)
//   speed … 走る速さ(1ティックに進むマス)
//   fall … 横倒しになるまでの長さ(ティック)
//   crack … 砕けるときの [音, 音程, 粒, 色]
//   late … 待つ間は、姿を見せない
//   model … 別の物の形を借りる
export const SCENERY = {
  root: { move: 'rise', in: 3, out: 8, deep: 56, peek: 0.42 }, // 大樹の根
  lance: { move: 'lance', in: 4, out: 10, peek: 0.09 }, // 壁から出る、太い根
  obelisk: {
    move: 'rise',
    in: 6,
    out: 16,
    deep: 70,
    peek: 0.09,
    fall: 22,
    crack: ['mob.irongolem.crack', 0.8, 'smoke', 'sand'],
  }, // 王の石柱
  soldier: { move: 'run', speed: 1 }, // 砂の兵
  vortex: { move: 'still', in: 12, out: 10 }, // 流砂
  ice: { move: 'drop', in: 8, out: 4, deep: 170, crack: ['random.glass', 0.7, 'snow', 'cyan'] }, // 床に立つ氷の柱
  icicle: { move: 'drop', in: 8, out: 3, deep: 150 }, // 落ちて砕けるつらら
  spike: { move: 'rise', in: 3, out: 6, deep: 56, peek: 0.14, model: 'ice' }, // 床から出る氷のとげ
  wolf: { move: 'run', speed: 1.25 }, // 群れの幻
  lava: { move: 'rise', in: 3, out: 8, deep: 66, peek: 0.1 }, // 噴き出す溶岩
  rock: { move: 'drop', in: 14, out: 4, deep: 260, late: true }, // 火山弾
  sword: { move: 'drop', in: 6, out: 5, deep: 110 }, // 灯守の剣
  shade: { move: 'dash', in: 3, out: 5 }, // 残影
  coffin: { move: 'rise', in: 10, out: 14, deep: 48, peek: 0.05 }, // 兵の眠る石棺。出きると、ふたが開く
  magma: { move: 'still', in: 8, out: 14 }, // 溶岩になった床
  rim: { move: 'close', in: 16, out: 20 }, // ふちから押しよせる溶岩
  rim2: { move: 'close', in: 16, out: 20 }, // その内がわ
  blade: { move: 'dash', in: 5, out: 6 }, // 宙で待ち、ねらった所へ飛ぶ剣
  whirl: { move: 'run', speed: 1.6, model: 'blade' }, // 投げられて、回りながら飛ぶ剣
  fang: { move: 'rise', in: 3, out: 8, deep: 62, peek: 0.16 }, // ノクスの牙
  maw: { move: 'still', in: 12, out: 8 }, // 床に開く、星喰いの口。開きはじめてから len の2倍のティックで、まわりの牙がかみ合う
};
/** ぶつかる物にしたときの大きさ [幅, 高さ](マス) */
export const SOLID = [1.2, 4];
/** 溶岩の床の広さ(マス)。magma は半径、rim と rim2 は [内がわ, 外がわ]。絵(generator/art/scenery.mjs)と、技(bosses/lava.js・volga.js)が共有する */
export const LAVA = { magma: 3.4, rim: [12, 17], rim2: [9.5, 12] };
/** 星喰いの口の広さ(マス)。大きさ1のときの半径 */
export const MAW = 3.75;

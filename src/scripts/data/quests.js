// 本編・頼みごと・ギルドの依頼
import { STEP } from './steps.js';
export { STEP };
import { quest as q_toto } from './quests/toto.js';
import { quest as q_marta } from './quests/marta.js';
import { quest as q_rob } from './quests/rob.js';
import { quest as q_hanna } from './quests/hanna.js';
import { quest as q_lunch } from './quests/lunch.js';
import { quest as q_balt } from './quests/balt.js';
import { quest as q_gand } from './quests/gand.js';
import { quest as q_hermit } from './quests/hermit.js';
import { quest as q_gen } from './quests/gen.js';
import { quest as q_mei } from './quests/mei.js';
import { quest as q_popo } from './quests/popo.js';
import { quest as q_salim } from './quests/salim.js';
import { quest as q_noel } from './quests/noel.js';
import { quest as q_yuki } from './quests/yuki.js';
import { quest as q_johan } from './quests/johan.js';
import { quest as q_igna } from './quests/igna.js';
/** 本編。type: talk(npc) / kill(kind,n) / lights(of の星灯に触れる) / forge(tasks を終える) / reach(at,r) / boss(id) / free。
 *   phase を付けると、終えたときに街がその時の区切りになる。段階を途中に足すときは、core/store.js の renew で古い保存を直す */
export const MAIN = [
  {
    title: 'はじまりの祠',
    goal: '光る精霊トモリに話しかける',
    type: 'talk',
    npc: 'tomori',
    pages: [
      '……聞こえる? ねえ、わたしの声。\nあっ、目が合った! よかったあ……。',
      'わたしはトモリ。{灯守}を案内する精霊だよ。\nキミの手、ほら。小さな{灯}がともってる。',
      '昔はね、四つの{星灯}が夜を動かしてたんだ。\n星が空をめぐって、やがて東の空から朝が来るの。',
      'でも、{星喰い}ノクスが星を食べつくして、星灯まで奪った。\nあれから何十年も、アステリアはずっと夜のままなんだ。',
      '星灯をともせるのは、その手の灯だけなんだ。\nねえ。わたしと一緒に、朝を取り戻してくれる?',
    ],
    reward: { items: [['potion_s', 1]] },
  },
  {
    title: 'さいしょの一歩',
    goal: '祠のまわりでスライムを3体倒す',
    type: 'kill',
    kind: 'slime',
    n: 3,
    after:
      'トモリ「やった、3体目! もう足もとはふらつかないね。\n北の街ルーメンへ行こう。長老のセイランに会ってほしいんだ」',
    reward: { gold: 30, exp: 20 },
  },
  {
    title: '灯の街ルーメン',
    goal: '長老の館でセイランに会う',
    type: 'talk',
    npc: 'elder',
    pages: [
      'その手の光……。ま、まさか、灯か!?\n……おお。生きて、また灯守に会えるとはのう。',
      'すまぬ、年がいもなく取り乱した。わしはセイラン。\nこの街の長老じゃ。そなたのような者を、ずっと待っておった。',
      'この街に朝が来なくなって、もう何十年にもなる。\n昔は四つの星灯が夜を動かし、朝を連れてきておったのじゃ。',
      'じゃが、星喰いノクスが星灯を四つとも奪ってな。\nそれきり夜は動かず、空は暗いままなのじゃ。',
      '星灯は今、四つの地方の王がひとつずつ持っておる。\n森の樹王、砂漠の{砂皇}、雪山の氷狼、火山の炎竜じゃ。',
      'もとは皆、その地を守る優しい王じゃった。\nノクスに心を喰われ、今では星灯の番をさせられておる。',
      '四つとも取り戻せば、朝はまた来るはずじゃ。\n……頼めるのは、その灯を持つ、そなたしかおらぬ。',
      'なに、あわてることはない。まずは灯の扱いを覚えなされ。\n広場の南西の神殿で、導師オルドが教えてくれよう。',
    ],
    reward: { gold: 100, exp: 30 },
  },
  {
    title: '導師の教え',
    goal: '広場の南西にある神殿でオルドに会う',
    type: 'talk',
    npc: 'class',
    pages: [
      '手を開いてみよ。……よし、もう消えはせぬ。\n次はその灯を、どう育てるかじゃ。',
      'レベルが一つ上がるたび、能力点が3点、スキル点が1点。\n手帳の「能力・スキル」で、いつでも使えるぞ。',
      '能力点の使い道に迷うたら「おまかせ」を選ぶとよい。\nふり直しも転職も、ここでわしが引き受けよう。',
      'ほれ、試しに使ってみなされ。旅立ちの祝いじゃ。\n支度ができたら冒険者ギルドへ。受付のミナを訪ねるのじゃぞ。',
    ],
    reward: { sp: 1, ap: 3, items: [['ether_s', 1]] },
  },
  {
    title: '冒険者ギルド',
    goal: '冒険者ギルドでミナに登録を頼む',
    type: 'talk',
    npc: 'guild',
    pages: [
      '……わあ、本当に灯がともってる……。\nあ、すみません、お待ちしてました! 長老さまから伺ってますよ。\n灯守さん、ですね。',
      'はい、登録できました! 討伐依頼は、こちらの窓口でどうぞ。\n報酬のほかに、ランクが上がるとお祝いの品も出ますよ。',
      '魔物が落とした素材は、取っておいてくださいね。\nガンドさんが武器を、リゼさんが防具を作ってくれます。',
      '初めは西門から、北西のエルダの森へ行くのがおすすめです。\nこれ、旅のお供に。……無事に帰ってきてくださいね。',
      'あっ、その前に! {灯火亭}でハンナさんが、席を作って待ってます。\nおなかをすかせて旅に出る人は、この街にはいないんです。',
    ],
    reward: {
      gold: 120,
      items: [
        ['potion_s', 2],
        ['feather', 3],
        ['bento', 1],
      ],
    },
  },
  {
    title: '灯火亭の夕飯',
    goal: '灯火亭でハンナに会う',
    type: 'talk',
    npc: 'inn',
    pages: [
      'おや、あんたが灯守さんだね。ちょうどよかった。\nいま、みんなの分をよそうところだよ。',
      'パンはマルタ、野菜はロブ、魚はうちの亭主。\n……朝が来なくても、おなかはへるからねえ。',
      '奥の席があいてるだろう? 旅に出た人の席なんだ。\n帰ってくるまで片づけないのが、この街の決まりでね。',
      '今日からは、あんたの席もこしらえるよ。\nだから、ちゃんと食べに帰っておいで。',
    ],
    reward: { exp: 30, items: [['bento', 2]] },
    phase: 2,
  },
  { title: 'はじめの星灯', goal: 'エルダの森の迷宮で星灯に触れる', type: 'lights', of: ['forest'] },
  {
    title: '鍛冶師の目利き',
    goal: '鍛冶屋でガンドに会う',
    type: 'talk',
    npc: 'smith',
    pages: [
      'おう、無事だったか! 森の風が、ここまで吹いてきたぜ。\n……っと。その荷袋、ちょいと見せてみな。',
      '魔物の素材ってのはな、いい武器になるんだ。\n素材と金を持ってくりゃ、俺が新しいのを打ってやる。',
      '防具なら、となりのリゼだ。俺が仕込んだ、いい腕だぜ。\n作ったあとも、素材を足して鍛えりゃ、もっと強くなる。',
      'ほれ、森を救った礼だ。はじめの分は、これで足りる。\n武器と防具を一つずつ作って、どっちかを鍛えてみな。',
    ],
    // tasks を終えるのにいる分。素材を売ってしまった人も、すぐに作れるようにする
    reward: {
      gold: 480,
      mats: [
        ['fang', 7],
        ['spore', 4],
      ],
    },
  },
  {
    title: '新しい武器と防具',
    goal: '武器と防具を作り、どちらかを強化する',
    type: 'forge',
    // 仕上げをした職人の言葉。made は、もう作って強化してあった人へ
    after: {
      smith:
        'ガンド「よし、いい面構えだ! 素材と金がたまったら、また来な。\n次の迷宮へ行く前に、もうひと打ちしてやるぜ」',
      armorer:
        'リゼ「うん、よく似合ってる。次の迷宮へ行く前に、また来てね。\n素材があれば、もっといい一着にしてあげるの」',
      made: 'ガンド「……なんだ、もう作って、鍛えてあるじゃねえか!\nいい目をしてるぜ。そいつは、次の一本の足しにしな」',
    },
    reward: { exp: 200 },
  },
  {
    title: '四つの星灯',
    goal: '四つの迷宮で星灯に触れる',
    type: 'lights',
    of: ['forest', 'desert', 'snow', 'volcano'],
  },
  {
    title: '希望の知らせ',
    goal: '長老セイランに報告する',
    type: 'talk',
    npc: 'elder',
    pages: [
      '見てみい、広場の{星台}を。\n四つとも、こんなに明るく……。',
      '東の空は白んだが、夜はもうこれ以上進まぬ。\n星喰いノクスが、今も星灯の光を喰らっておるのじゃ。',
      '北の岬へ行きなされ。四つの星灯がそろった今なら、\n{常夜}の城まで「光の橋」がかかるはずじゃ。',
      '城にはゼフィルという騎士がおる。かつての灯守じゃ。\n……伝えてくれぬか。わしは今も、約束を覚えておると。',
    ],
    reward: {
      gold: 1500,
      exp: 1500,
      items: [
        ['potion_l', 1],
        ['ether_m', 1],
        ['elixir', 1],
      ],
    },
  },
  { title: '光の橋', goal: '北の「星わたりの岬」へ向かう', type: 'reach', at: 'cape', r: 9 },
  { title: '常夜の城', goal: '玉座の間で騎士ゼフィルを倒す', type: 'boss', boss: 'boss_zephyr' },
  { title: '星喰いノクス', goal: '決戦の間で星喰いノクスを討つ', type: 'boss', boss: 'boss_nox2' },
  {
    title: '夜明け',
    goal: '長老セイランにゼフィルの言葉を伝える',
    type: 'talk',
    npc: 'elder',
    pages: [
      '……来たか。こっちへおいで。\n東の空を見てみい。朝日がよう見えるじゃろう?',
      '……わしには、どうもよう見えん。\n何十年も待ったというのに、涙が出てのう。',
      '……そうか。あやつも、覚えておったか。\n昔、あやつと約束したのじゃ。灯は、ふたりで守るものだとな。',
      '……ずいぶんと、待たせおって。\nゼフィルの剣は、星台の下に眠らせよう。朝日の当たる所に。',
      '……あやつにも、見せてやりたかったのう。\nありがとう。アステリアの灯守よ。',
    ],
    withKnight: '……あやつも、この朝を見たのじゃな。\nありがとう。アステリアの灯守よ。',
    reward: { gold: 5000, sp: 5 },
  },
  { title: '灯のつづき', goal: '自由に冒険する。ギルドでは「追憶の戦い」に挑める', type: 'free' },
];
/** 「新しい武器と防具」ですること。who=たのめる人 t=目的の文 ok=記録 d の人が、もうすませたか。
 *  店で何をしたかではなく、いまの装備で決める。先に作っておいた人は、そのまま進める */
export const WORKS = [
  { who: ['smith'], t: 'ガンドに新しい武器を作ってもらう', ok: d => d.wT > 1 },
  { who: ['armorer'], t: 'リゼに新しい防具を作ってもらう', ok: d => d.aT > 1 },
  {
    who: ['smith', 'armorer'],
    t: 'ガンドかリゼに装備を強化してもらう',
    ok: d => d.wT > 1 && d.aT > 1 && d.wP + d.aP > 0,
  },
];
/** WORKS のうち、記録 d の人がいますること。強化は、武器と防具がそろってからすすめる */
export const tasks = d => {
  const l = WORKS.filter(w => !w.ok(d));
  return l.length > 1 ? l.slice(0, -1) : l;
};
/** ゼフィルを倒した人に渡る「ゼフィルの遺品」 */
export const RELIC = {
  items: [
    ['potion_l', 1],
    ['ether_m', 1],
  ],
  mats: [['night', 4]],
};
/** 頼みごと。type: mat(納品) / kill(kinds,n) / elite(n) / book(n) / visit(who の人をたずねる。lines=たずねた人の言葉 hand=そのときのボタン)
 *   ask・wait・lines・done は、data/npcs.js と同じ [[条件, 文]…] の形でも書ける(夜明けのあとに受けたときなど)
 *   need=この本編の段階から light=星灯がこの数だけ戻ってから。終えると、街の出来事 gift_鍵 になる(systems/town.js) */
export const SUBS = {
  toto: q_toto,
  marta: q_marta,
  rob: q_rob,
  hanna: q_hanna,
  lunch: q_lunch,
  balt: q_balt,
  gand: q_gand,
  hermit: q_hermit,
  gen: q_gen,
  mei: q_mei,
  popo: q_popo,
  salim: q_salim,
  noel: q_noel,
  yuki: q_yuki,
  johan: q_johan,
  igna: q_igna,
};
export const STAR_REWARDS = [
  {
    n: 5,
    reward: { exp: 300, sp: 1, items: [['ether_s', 2]] },
    text: 'ひとつ、ふたつ……ほら、五つ。空に帰っていくわ。\nあなたにも、星の力を少し分けてあげる。',
  },
  {
    n: 10,
    reward: { acc: 'a_eye', gold: 800 },
    text: 'これで十の星が帰ったわ。あなたには「星読みの瞳」を。\n小さな光を見つけるように、敵の急所を見抜けるの。',
  },
  {
    n: 19,
    reward: { sp: 4, ap: 10, gold: 4000, items: [['elixir', 3]] },
    text: '……見て。星と星のあいだ、もう寂しくないでしょう?\nみんな、おかえりなさい。',
  },
];
// ギルドランク: 点数が貯まると上がる
export const RANKS = [
  { n: 'F', p: 0 },
  { n: 'E', p: 3, reward: { gold: 150, items: [['potion_s', 2]] } },
  { n: 'D', p: 8, reward: { gold: 400, sp: 1 } },
  {
    n: 'C',
    p: 15,
    reward: {
      gold: 900,
      items: [
        ['potion_m', 1],
        ['ether_s', 2],
      ],
    },
  },
  { n: 'B', p: 24, reward: { gold: 1800, sp: 2 } },
  { n: 'A', p: 36, reward: { gold: 3500, items: [['elixir', 2]] } },
  { n: 'S', p: 50, reward: { gold: 8000, sp: 3, ap: 6 } },
];
/** ギルド依頼: レベルに合う敵から3件を作る */
export const huntReward = (lv, n) => ({
  gold: Math.round((4 + 1.6 * lv) * n * 1.6 + 20),
  exp: Math.round((5 + 3 * lv + 0.12 * lv * lv) * n * 0.9),
});

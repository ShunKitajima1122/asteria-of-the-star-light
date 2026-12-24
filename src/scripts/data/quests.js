// 本編・サブクエスト・ギルドの依頼
/** 本編。type: talk(npc) / kill(kind,n) / lights / reach(at,r) / boss(id) / free */
export const MAIN = [
  { title: 'はじまりの祠', goal: '光る精霊トモリに話しかける', type: 'talk', npc: 'tomori', pages: [
    'よかった、目がさめたんだね!\nわたしはトモリ。灯守(ひもり)を案内する精霊だよ。', 'この大陸アステリアの空には、四つの「星灯」が輝いていたの。\nでも、〈夜喰いノクス〉がそれを奪ってしまった。', 'それからずっと、世界は終わらない黄昏の中。\n星灯をともせるのは、灯守の血を引くキミだけなんだ。', 'さあ、キミの中の灯を見せて。\nどんな力で、夜に立ち向かう?'], reward: { items: [['potion_s', 3]] } },
  { title: 'さいしょの一歩', goal: '祠のまわりのスライムを3体たおす', type: 'kill', kind: 'slime', n: 3, after: 'トモリ「すごいすごい! その調子!\n北の街に、長老のセイランがいるよ。力になってくれるはず!」', reward: { gold: 30, exp: 20 } },
  { title: '灯の街ルーメン', goal: '街の長老セイランに会う', type: 'talk', npc: 'elder', pages: [
    'その手の光…まさか、灯守か!\n生きて会える日が来ようとはのう。', '星灯は四つの地の奥深く、ノクスのしもべに囚われておる。\n森の樹王、砂漠の砂皇、雪山の氷狼、火山の炎竜じゃ。', 'もとは皆、その地を守る王たちじゃった。\n夜に心を食われ、星灯の番人にされてしもうた。', 'まずは神殿の導師オルドをたずねなさい。\n灯守の力の引き出し方を教えてくれるじゃろう。'], reward: { gold: 100, exp: 30 } },
  { title: '導師の教え', goal: '神殿の導師オルドに会う', type: 'talk', npc: 'class', pages: [
    '来たか、若き灯守よ。\n強さには二つの種がある。「能力」と「スキル」じゃ。', 'レベルが上がるたび、能力の点が3、スキルの点が1たまる。\n手帳をひらけば、どこでも割りふれるぞ。', '迷うなら「おまかせ」でよい。\nふり直しと転職は、いつでもここで引き受けよう。', 'これは餞別じゃ。さっそく試してみるがよい。\nそのあとはギルドで旅の支度をするのじゃぞ。'], reward: { sp: 1, ap: 3, items: [['ether_s', 2]] } },
  { title: '冒険者ギルド', goal: 'ギルドの受付ミナに登録してもらう', type: 'talk', npc: 'guild', pages: [
    '長老さまから聞いています! 灯守さんですね!\nはい、登録完了です。…わあ、本物だ…。', 'ギルドでは討伐の依頼を受けられます。\n報酬のほかに、ランクが上がると特別なごほうびも!', '武器はガンドさん、防具はリゼさんの店で作れます。\n素材は魔物が落としますから、集めてみてくださいね。', '最初の目的地は、北西の「エルダの森」がおすすめです。\nこれ、旅の道具です。どうか、お気をつけて!'], reward: { gold: 120, items: [['potion_s', 5], ['feather', 3], ['bento', 1]] } },
  { title: '四つの星灯', goal: '星灯を取り戻す', type: 'lights' },
  { title: '希望の知らせ', goal: '長老セイランに報告する', type: 'talk', npc: 'elder', pages: [
    '四つの星灯がそろった…!\n見よ、街の星台に光がもどっておる。', 'じゃが、空はまだ夜につながれたまま。\n元凶のノクスを討たねば、朝は来ぬ。', 'やつの城は、北の岬の先に浮いておる。\n星灯の光があれば、いにしえの「光の橋」がかかるはずじゃ。', '…それと、城にはゼフィルという騎士がおる。\nかつての灯守じゃ。もし言葉が届くなら、よろしく伝えてくれ。'], reward: { gold: 1500, exp: 1500, items: [['potion_l', 3], ['ether_m', 3], ['elixir', 1]] } },
  { title: '光の橋', goal: '北の岬へ向かう', type: 'reach', at: 'cape', r: 9 },
  { title: '常夜の城', goal: '城の奥へ進み、騎士ゼフィルを倒す', type: 'boss', boss: 'boss_zephyr' },
  { title: '夜喰いノクス', goal: '玉座の上空で、夜喰いノクスを討つ', type: 'boss', boss: 'boss_nox2' },
  { title: '夜明け', goal: '街へ帰り、長老に夜明けを告げる', type: 'talk', npc: 'elder', pages: [
    '……見えるか、灯守よ。\n東の空が、燃えるように明るい。', '何十年ぶりじゃろうか。\nこの老いぼれ、涙で朝日がよう見えんわ。', 'ゼフィルの剣は、星台の下に眠らせよう。\nあやつも、ようやく朝をむかえられる。', 'そなたの灯は、これからも誰かの道を照らすじゃろう。\n…ありがとう。アステリアの、灯守よ。'], reward: { gold: 5000, sp: 5 } },
  { title: '灯のつづき', goal: '自由に冒険する(ギルドで「追憶の戦い」に挑める)', type: 'free' },
];
export const STEP = { WAKE: 0, FIRST: 1, ELDER: 2, CLASS: 3, GUILD: 4, LIGHTS: 5, REPORT: 6, CAPE: 7, ZEPHYR: 8, NOX: 9, DAWN: 10, FREE: 11 };
/** サブ。type: mat(納品) / kill(kinds,n) / elite(n) / book(n) */
export const SUBS = {
  toto: { npc: 'kid', name: 'トトのひみつ基地', need: 3, type: 'mat', mat: 'gel', n: 5, ask: 'ねえ灯守さん! ひみつ基地のかべを作りたいんだ。\nスライムゼリーを5つ、取ってきてくれない?', wait: 'スライムゼリー、まだかなあ。草原のスライムが落とすんだよ!', done: 'わあ、ぷるぷるだ! ありがとう!\nこれ、ぼくの宝物。灯守さんにあげる!', reward: { gold: 80, exp: 60, items: [['potion_s', 3]] } },
  rob: { npc: 'farmer', name: '畑を荒らす者', need: 3, type: 'kill', kinds: ['rabbit'], n: 6, ask: '角のはえたウサギが、畑の芽をかじっちまうんだ。\n6匹ほど追いはらってくれねえか。', wait: 'ホーンラビットは街のまわりの草原にいるぞ。', done: 'おお、畑が静かになった! 助かったよ。\nこいつは採れたての野菜で作った弁当だ。', reward: { gold: 90, exp: 80, items: [['bento', 3]] } },
  hanna: { npc: 'inn', name: '光るシチュー', need: 5, type: 'mat', mat: 'spore', n: 5, ask: '灯火亭の名物、光るシチューを知ってるかい?\n森のキノコの「光る胞子」が5つあれば作れるんだけどねえ。', wait: '光る胞子は、エルダの森の歩きキノコが落とすよ。', done: 'これこれ! さあ、できたてをお食べ。\nあんたの宿代は、これからずっとタダだよ!', reward: { exp: 200, items: [['bento', 5]], flag: 'freeInn' } },
  balt: { npc: 'guard_s', name: '街道の用心棒', need: 5, type: 'elite', n: 3, ask: '近ごろ、名前に金色の星がついた手ごわい魔物が増えている。\n3体倒してくれたら、隊の宝をゆずろう。', wait: 'その魔物は、どの地方にもまれに現れる。\n名前の前にある、金色の星が目印だ。', done: 'みごとな腕だ。約束の品を受け取ってくれ。\n初代隊長の指輪だ。', reward: { gold: 300, exp: 260, acc: 'a_guard' } },
  gand: { npc: 'smith', name: '名匠のこだわり', need: 5, type: 'mat', mat: 'wood', n: 5, ask: '最高の柄には、精霊樹の枝がいる。\n5本持ってきたら、いい物を打ってやる。', wait: '精霊樹の枝は、森の樹人が落とす。\n腕の叩きつけに気をつけな。', done: 'いい枝だ…! 待ってな。\n…よし、できた。はめてみろ、力がわくぞ。', reward: { gold: 150, exp: 300, acc: 'a_power' } },
  hermit: { npc: 'hermit', name: '森の声', need: 5, type: 'kill', kinds: ['treant'], n: 4, ask: '狂った樹人たちを、眠らせてやってくれんか。\n4体でよい。森の痛みがやわらぐはずじゃ。', wait: '樹人は、大樹のまわりをさまよっておる。', done: 'おお、葉ずれの音がやさしくなった…。\n森からの贈り物じゃ。身につけなさい。', reward: { gold: 200, exp: 320, acc: 'a_life' } },
  gen: { npc: 'fisher', name: '消えた釣果', need: 5, type: 'kill', kinds: ['goblin', 'goblin_archer'], n: 8, ask: '……ゴブリンどもが、魚を盗んでいく。\n……8匹。礼は、する。', wait: '……ゴブリンは、草原と森にいる。', done: '……静かになった。\n……これは、湖の主がくれた羽だ。やる。', reward: { gold: 260, exp: 260, acc: 'a_wind' } },
  popo: { npc: 'item', name: '砂に消えた荷物', need: 5, light: 1, type: 'kill', kinds: ['scorpion'], n: 8, ask: 'たいへんなんですぅ! 仕入れの荷物を砂サソリに取られちゃって…。\n8匹やっつけてくれませんかぁ?', wait: '砂サソリは、南西のサフラ砂漠にいますよぉ。', done: 'わぁ、荷物がもどってきました!\nお礼に、とっておきの幸運のコインをどうぞぉ!', reward: { gold: 500, exp: 600, acc: 'a_luck' } },
  salim: { npc: 'salim', name: '隊商の護り', need: 5, type: 'kill', kinds: ['mummy', 'sand_golem'], n: 8, ask: '墓からはい出たミイラ兵とゴーレムのせいで、隊商が動けねえ。\n合わせて8体、片づけてくれたら金をはずむぜ。', wait: 'ミイラ兵もゴーレムも、ピラミッドのまわりをうろついてる。', done: 'さすがだ、灯守の旦那! 約束の金だ。\nついでに上等な薬も持ってきな!', reward: { gold: 1200, exp: 800, items: [['potion_m', 5], ['ether_s', 5]] } },
  noel: { npc: 'library', name: '魔物図鑑', need: 5, type: 'book', n: 10, ask: 'あ、あの! 魔物図鑑を完成させたいんです。\n10種類の魔物を倒したら、くわしく教えてもらえませんか?', wait: 'いろいろな地方の魔物と戦ってみてください。\n倒した種類は、手帳の「図鑑」で見られます。', done: 'すごい…! こんなにくわしい記録、はじめてです!\nこれ、図書館に伝わる耳飾りです。どうぞ!', reward: { gold: 600, exp: 900, acc: 'a_mind' } },
  yuki: { npc: 'yuki', name: '雪山の約束', need: 5, type: 'kill', kinds: ['yeti'], n: 5, ask: '仲間がイエティに襲われて、山をおりられないの。\nお願い、5体だけ追いはらって。', wait: 'イエティは雪原の高いところにいるわ。\n腕をふり上げたら、すぐ離れて。', done: 'みんな無事に帰れたわ。本当にありがとう。\nこれ、山守に伝わる秘薬よ。', reward: { gold: 1800, exp: 2000, items: [['elixir', 3], ['potion_l', 3]] } },
  igna: { npc: 'igna', name: '灼熱の標本', need: 5, type: 'mat', mat: 'ember', n: 6, ask: '溶岩核の標本がほしいの!\n6つ集めてくれたら、わたしの発明…じゃなくて、発掘品をあげる!', wait: '溶岩核は、火の精と溶岩ゴーレムが持ってるわ。', done: 'きゃー! まだ熱い! 最高!\nはい、これ。吸血鬼の牙の化石よ。たぶん本物!', reward: { gold: 2200, exp: 2800, acc: 'a_blood' } },
};
export const STAR_REWARDS = [{ n: 5, reward: { exp: 300, sp: 1, items: [['ether_s', 5]] }, text: '5つの星が空に帰ったわ。お礼に、星の力を分けてあげる。' }, { n: 10, reward: { acc: 'a_eye', gold: 800 }, text: '10の星…! この瞳は、敵の急所を見ぬく星の目よ。' }, { n: 19, reward: { sp: 4, ap: 10, gold: 4000, items: [['elixir', 3]] }, text: 'すべての星が空に帰ったわ。\n…きれい。あなたにも見える?' }];
// ギルドランク: 点数が貯まると上がる
export const RANKS = [{ n: 'F', p: 0 }, { n: 'E', p: 3, reward: { gold: 150, items: [['potion_s', 5]] } }, { n: 'D', p: 8, reward: { gold: 400, sp: 1 } }, { n: 'C', p: 15, reward: { gold: 900, items: [['potion_m', 5], ['ether_s', 5]] } }, { n: 'B', p: 24, reward: { gold: 1800, sp: 2 } }, { n: 'A', p: 36, reward: { gold: 3500, items: [['elixir', 2]] } }, { n: 'S', p: 50, reward: { gold: 8000, sp: 3, ap: 6 } }];
/** ギルド依頼: レベルに合う敵から3件を作る */
export const huntReward = (lv, n) => ({ gold: Math.round((4 + 1.6 * lv) * n * 1.6 + 20), exp: Math.round((5 + 3 * lv + .12 * lv * lv) * n * .9) });

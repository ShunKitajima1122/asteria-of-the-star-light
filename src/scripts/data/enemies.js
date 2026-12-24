// 敵。hp/atk は基準式への倍率。box=[幅,高さ] sp=移動速度 rng=遠距離攻撃 special=予兆つきの技
export const base = l => ({ hp: 40 + 12 * l + .4 * l * l, atk: 10 + 3.2 * l, def: 4 + 1.5 * l, exp: 5 + 3 * l + .12 * l * l, gold: 4 + 1.6 * l });
export const ENEMIES = {
  slime: { name: 'スライム', lv: 1, region: 'plains', hp: .8, atk: .8, box: [.8, .8], sp: .22, drops: { gel: .55 }, snd: 'slime', note: 'ぷるぷるした草原の魔物。頭の葉は食べられるらしい。' },
  rabbit: { name: 'ホーンラビット', lv: 2, region: 'plains', hp: .8, atk: .95, box: [.7, .9], sp: .32, drops: { horn: .5 }, snd: 'rabbit', special: 'lunge', note: '角を向けて突っこんでくる。まっすぐにしか跳べない。' },
  goblin: { name: 'ゴブリン', lv: 3, region: 'plains', hp: 1, atk: 1, box: [.7, 1.4], sp: .27, drops: { gel: .15, horn: .15 }, gold: 1.5, snd: 'goblin', note: '光る物が好き。街道の荷をねらう小さな盗賊。' },
  goblin_archer: { name: '森の弓ゴブリン', lv: 5, region: 'forest', hp: .8, atk: .9, box: [.7, 1.4], sp: .25, rng: 'venom', drops: { wood: .2, fang: .15 }, gold: 1.4, snd: 'goblin', note: '木かげから毒の矢を放つ。近づかれると弱い。' },
  wolf: { name: '森オオカミ', lv: 4, region: 'forest', hp: .85, atk: 1.05, box: [.9, 1.1], sp: .36, drops: { fang: .5 }, snd: 'wolf', special: 'lunge', note: '群れで狩りをする。足が速く、逃げきるのは難しい。' },
  mushroom: { name: '歩きキノコ', lv: 5, region: 'forest', hp: 1.1, atk: .85, box: [.9, 1.3], sp: .2, drops: { spore: .55 }, snd: 'mushroom', special: 'spore', note: '弱ると胞子をまき散らす。煙からはすぐに離れること。' },
  treant: { name: '樹人', lv: 6, region: 'forest', hp: 1.7, atk: 1.15, box: [1.2, 2.5], sp: .19, drops: { wood: .7 }, gold: 1.3, snd: 'wood', special: 'slam', kb: .8, note: '星灯が消えて狂った森の番人。腕の叩きつけは大振り。' },
  scorpion: { name: '砂サソリ', lv: 9, region: 'desert', hp: .95, atk: 1, box: [1.3, .8], sp: .3, drops: { shell: .55 }, snd: 'spider', poison: true, note: '尾の毒はじわじわ効く。甲殻は防具の良い材料。' },
  mummy: { name: 'ミイラ兵', lv: 10, region: 'desert', hp: 1.2, atk: 1, box: [.7, 1.9], sp: .23, drops: { wrap: .5 }, snd: 'husk', note: '砂皇に仕えた兵のなれの果て。火に弱そうに見えるが、そうでもない。' },
  sand_shaman: { name: '砂の呪い師', lv: 11, region: 'desert', hp: .85, atk: 1, box: [.7, 1.9], sp: .23, rng: 'sand', drops: { sandgem: .35, wrap: .2 }, gold: 1.3, snd: 'witch', special: 'curse', note: '足もとに呪いの円を描く。円が光ったら外へ。' },
  sand_golem: { name: 'サンドゴーレム', lv: 12, region: 'desert', hp: 2, atk: 1.25, box: [1.6, 2.4], sp: .18, drops: { sandgem: .75 }, gold: 1.8, snd: 'golem', special: 'slam', kb: 1, note: '遺跡を守る石像。胸の青い石が力の源。' },
  frost_wolf: { name: '雪オオカミ', lv: 15, region: 'snow', hp: .9, atk: 1.05, box: [1, 1.2], sp: .37, drops: { fur: .5 }, snd: 'wolf', special: 'lunge', note: '背の氷は怒ると伸びる。フェンリスの眷属。' },
  ice_spirit: { name: '氷の精', lv: 16, region: 'snow', hp: .85, atk: 1, box: [.8, 1.5], sp: .25, rng: 'ice', drops: { icecore: .4 }, snd: 'ice', note: '凍える風から生まれた。氷の弾を受けると足が重くなる。' },
  yeti: { name: 'イエティ', lv: 18, region: 'snow', hp: 1.9, atk: 1.25, box: [1.5, 2.2], sp: .24, drops: { fur: .6, icecore: .35 }, gold: 1.6, snd: 'ravager', special: 'slam', kb: .9, note: '山の主。怒らせなければおとなしいと言うが、いつも怒っている。' },
  salamander: { name: 'サラマンダー', lv: 21, region: 'volcano', hp: 1, atk: 1.05, box: [1.3, .9], sp: .31, drops: { scale: .55 }, snd: 'salamander', special: 'breath', note: '口をふくらませたら炎の息の合図。横へ回りこめ。' },
  fire_spirit: { name: '火の精', lv: 22, region: 'volcano', hp: .85, atk: 1.05, box: [.8, 1.5], sp: .26, rng: 'fire', drops: { ember: .35 }, snd: 'blaze', note: '溶岩の泡から生まれる。水をかけると怒る。' },
  ash_skeleton: { name: '灰の骸骨兵', lv: 23, region: 'volcano', hp: 1.1, atk: 1.15, box: [.7, 2], sp: .28, drops: { scale: .2, ember: .2 }, gold: 1.4, snd: 'skeleton', note: '炎竜にいどんで敗れた戦士たち。剣はまだ熱い。' },
  lava_golem: { name: '溶岩ゴーレム', lv: 24, region: 'volcano', hp: 2.1, atk: 1.3, box: [1.6, 2.4], sp: .18, drops: { ember: .75 }, gold: 1.8, snd: 'golem', special: 'slam', kb: 1, note: '割れ目からのぞく溶岩が弱点…のはずだが、熱くて近寄れない。' },
  night_soldier: { name: '常夜の兵士', lv: 26, region: 'castle', hp: 1.2, atk: 1.1, box: [.7, 2], sp: .27, drops: { night: .35 }, gold: 1.4, snd: 'vindicator', note: '夜に心を食われた城の兵。鎧の中は空っぽだ。' },
  shadow_mage: { name: '影の魔導士', lv: 27, region: 'castle', hp: .95, atk: 1.1, box: [.7, 2], sp: .24, rng: 'dark', drops: { night: .4 }, gold: 1.4, snd: 'evoker', special: 'curse', note: '影の弾と呪いの円を使い分ける。先に倒したい相手。' },
  gargoyle: { name: '闇の翼', lv: 27, region: 'castle', hp: .95, atk: 1.1, box: [1, 1.4], sp: .38, drops: { night: .3 }, snd: 'phantom', special: 'lunge', note: '石像のふりをして獲物を待つ。急降下に注意。' },
  black_knight: { name: '黒騎士', lv: 28, region: 'castle', hp: 2.1, atk: 1.3, box: [.8, 2.2], sp: .26, drops: { night: .8 }, gold: 2, snd: 'vindicator', special: 'line', kb: .9, note: 'ゼフィルを守る騎士。剣を引いたら突進斬りが来る。' },
  dark_crystal: { name: '闇の結晶', lv: 27, region: 'castle', hp: 2.6, atk: 0, box: [1.4, 2.4], sp: 0, drops: { night: 1 }, snd: 'glass', kb: 1, prop: true, note: '玉座の封印を支える結晶。' },
};
export const BOSSES = {
  boss_granbel: { name: '樹王グランベル', title: '狂える森の王', lv: 8, dungeon: 'forest', maxHp: 5300, box: [2.2, 3.6], scale: 1.7, sp: .2, snd: 'wood', lamp: 'lamp_forest', exp: 900, gold: 400 },
  boss_anubir: { name: '砂皇アヌビル', title: '黄金の冥王', lv: 14, dungeon: 'desert', maxHp: 12400, box: [1.4, 3.8], scale: 1.7, sp: .26, snd: 'husk', lamp: 'lamp_desert', exp: 2300, gold: 900 },
  boss_fenris: { name: '氷狼フェンリス', title: '白銀の牙', lv: 20, dungeon: 'snow', maxHp: 18000, box: [2.4, 2.8], scale: 2.1, sp: .36, snd: 'wolf', lamp: 'lamp_snow', exp: 4600, gold: 1600 },
  boss_volga: { name: '炎竜ヴォルガ', title: '火口に眠る災厄', lv: 26, dungeon: 'volcano', maxHp: 34000, box: [3.4, 3.4], scale: 1.6, sp: .22, snd: 'dragon', lamp: 'lamp_volcano', exp: 7600, gold: 2600 },
  boss_zephyr: { name: '常夜の騎士ゼフィル', title: '灯を捨てた灯守', lv: 28, dungeon: 'castle', maxHp: 25500, box: [1.2, 3], scale: 1.45, sp: .3, snd: 'vindicator', exp: 5200, gold: 2000 },
  boss_nox: { name: '夜喰いノクス', title: '星を喰らう者', lv: 30, dungeon: 'castle', maxHp: 26500, box: [1.8, 3.6], scale: 1.3, sp: .24, snd: 'wither', exp: 0, gold: 0 },
  boss_nox2: { name: '夜喰いノクス・真体', title: '終わらない夜', lv: 30, dungeon: 'castle', maxHp: 33500, box: [3, 6], scale: 1.15, sp: 0, snd: 'wither', exp: 16000, gold: 8000 },
};
export const SPAWNS = { // 地方ごとの湧き [種類, 重み]
  plains: [['slime', 5], ['rabbit', 3], ['goblin', 3]], plains_s: [['slime', 6], ['rabbit', 2]], forest: [['wolf', 4], ['mushroom', 3], ['goblin_archer', 2], ['treant', 1.6]], desert: [['scorpion', 4], ['mummy', 3], ['sand_shaman', 1.6], ['sand_golem', 1.2]],
  snow: [['frost_wolf', 4], ['ice_spirit', 2.4], ['yeti', 1.6]], volcano: [['salamander', 4], ['fire_spirit', 2.2], ['ash_skeleton', 2.6], ['lava_golem', 1.2]], castle: [['night_soldier', 4], ['gargoyle', 2], ['shadow_mage', 1.6]],
};

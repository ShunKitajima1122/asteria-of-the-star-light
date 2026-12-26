// 灯の街ルーメンの、家の外まわり: 仕事場・庭・物干し・薪。外から見て、だれがどう暮らす家なのかが分かるようにする
//   木を植えたあと、草花を散らす前に描く。空いた場所を探して木を植えるので、先に描くと木がすべて動く
import { P, PAL, AIR, info } from './lib/world.mjs';
import { Site } from './kit.mjs';
import { TOWN } from './layout.mjs';
import { hash3 } from './lib/noise.mjs';
import { crop, line } from './timber.mjs';
import { Room, turn } from './rooms.mjs';

/** 荷車。(x,z)が荷台の手前で、+z へ引き手がのびる。load=荷台にのせる物 [手前, 奥] */
function cart(s, x, z, load) {
  for (const k of [0, -1]) {
    s.slab(x, 1, z + k, 'spruce_slab', true);
    for (const a of [-1, 1]) s.trap(x + a, 1, z + k, 'dark_oak_trapdoor', a > 0 ? 'w' : 'e');
  }
  s.trap(x, 1, z + 1, 'spruce_trapdoor', 'n', { open: false, up: true });
  load.forEach((m, k) => m && s.set(x, 2, z - k, m));
}
/** 布や革の干し場。はりを渡し、手前(+z)の側に、色の番号の布を下げる */
function rack(s, x0, x1, z, colors) {
  for (const x of [x0, x1]) s.box(x, 1, z, x, 2, z, 'spruce_fence');
  for (let x = x0; x <= x1; x++) s.log(x, 3, z, 'stripped_spruce_log', 'x');
  colors.forEach((c, k) => c !== null && s.banner(x0 + 1 + k, 3, z + 1, 's', c));
}
/** 薪の山。切り口が dir を向く。rows=下の段からの本数 */
function firewood(s, x, z, dir, rows, wood = 'spruce_log') {
  const side = dir === 'e' || dir === 'w';
  rows.forEach((n, k) => {
    for (let q = 0; q < n; q++) s.log(side ? x : x + q, 1 + k, side ? z + q : z, wood, side ? 'x' : 'z');
  });
}
/** 土の色をまだらにした、ふみ固められた地面 */
function trodden(s, x0, z0, x1, z1, seed, ids = ['coarse_dirt', 'grass_path', 'podzol']) {
  for (let x = x0; x <= x1; x++)
    for (let z = z0; z <= z1; z++) {
      const h = hash3(x, seed, z);
      if (h < 0.78) s.set(x, 0, z, ids[Math.floor((h / 0.78) * ids.length)]);
    }
}
/** 洗濯ひもに下がる物の記号。番号は art/icons.mjs の LINE */
const HUNG = { '.': 0, s: 1, h: 2, t: 3, n: 4, k: 5, p: 6, f: 7, g: 8, e: 10 };
/** 大通りをまたぐ洗濯ひも。東西(axis='x')か南北('z')へ、通りのまん中から壁に当たるまで張る
 *   now   … 下がっている物を、西か北の端から順に。空なら、はじめはひももない
 *   later … 出来事のあとに変わる物 { 出来事の名前: now と同じ長さの文 }。_ は変えない */
function clothesline(t, MD, axis, at, y, now, later = {}) {
  const spot = q => (axis === 'x' ? [q, y, at] : [at, y, q]),
    id = q => t.w.get(...t.at(...spot(q)));
  let a = 0,
    b = 1;
  while (id(a) === AIR && a > -12) a--;
  while (id(b) === AIR && b < 12) b++;
  const flush = i => info(i).full || PAL[i].states.upside_down_bit,
    // 屋根の段の低いほうには届かないので、端のひもを長くする
    eave = axis === 'x' && !flush(id(b)) && PAL[id(b)].states.weirdo_direction === 0;
  if (!flush(id(a)) || !(flush(id(b)) || eave))
    throw new Error(`洗濯ひもを結べない ${spot(a)} ${PAL[id(a)].name} / ${spot(b)} ${PAL[id(b)].name}`);
  for (const l of [now, ...Object.values(later)].filter(Boolean))
    if (l.length !== b - a - 1) throw new Error(`洗濯ひもの長さは ${b - a - 1} マス: ${l}`);
  const hang = (l, k) => line(axis, eave && k === b - a - 2 ? 9 : HUNG[l[k]]);
  for (const [key, l] of Object.entries(later))
    [...l].forEach((c, k) => c !== '_' && turn(MD, key, t, ...spot(a + 1 + k), hang(l, k)));
  [...now].forEach((_, k) => t.set(...spot(a + 1 + k), hang(now, k)));
}

export function buildYards(w, MD) {
  const Y = TOWN.y,
    t = new Site(w, 0, Y, 0),
    S = (x, z, rot = 0) => new Site(w, x, Y, z, rot),
    room = (s, place) => new Room(MD, s, place),
    candle = (n, name = 'candle') => P(name, { candles: n - 1, lit: true });

  // ---- 鍛冶屋: 横の路地に、炭と鉄がむき出しで積んである ----
  {
    const s = S(24, 6, 2);
    trodden(s, -9, -8, -7, -1, 201, ['coarse_dirt', 'gravel', 'grass_path']);
    s.box(-9, 1, -5, -8, 1, -4, 'coal_block').set(-9, 2, -5, 'coal_block');
    s.box(-8, 1, -8, -8, 1, -7, 'raw_iron_block').set(-8, 2, -8, 'raw_iron_block').set(-9, 1, -8, 'raw_copper_block');
    s.set(-7, 1, -1, P('cauldron', { fill_level: 6 }));
    // 直しを待つ刃物を、たるに差しておく
    s.barrel(7, 1, -1).facing(7, 2, -1, 'lightning_rod', 'u');
    s.wallSign(-7, 2, -5, 'w', '§l炭と鉄\n§rさわると\n顔まで黒くなる');
  }
  // ---- 防具屋: 染めた布と革を、東の空き地に干す ----
  {
    const s = S(41, 6, 2),
      R = room(s, '防具屋の干し場');
    trodden(s, -11, -7, -7, -2, 202);
    rack(s, -11, -7, -6, [3, 12, 14]);
    for (const x of [-8, -10]) s.set(x, 1, -2, P('cauldron', { fill_level: 6 }));
    s.barrel(-9, 1, -2).set(-9, 2, -2, 'orange_carpet');
    s.barrel(-11, 1, -3).set(-11, 2, -3, 'brown_carpet');
    R.spot('armor_dry', -9, 1, -4, 'n', 'hang', 'cloth');
  }
  // ---- 道具屋: 荷ほどきの終わらない箱が、店の外まであふれている ----
  {
    const s = S(6, 25, 1);
    s.barrel(-6, 1, -1).barrel(-6, 1, -2, 's').barrel(-6, 2, -1, 'w');
    s.barrel(-6, 1, -6).barrel(-6, 1, -7).barrel(-6, 2, -7, 's').set(-6, 2, -6, 'decorated_pot');
    cart(S(9, 17, 1), 0, 0, ['decorated_pot', 'hay_block']);
  }
  // ---- 薬草園: ポポが、日の光のいらない草ときのこを育てている ----
  {
    const s = S(22, 40, 2),
      R = room(s, '薬草園');
    for (let x = -5; x <= 5; x++)
      for (let z = 0; z >= -6; z--) {
        s.clear(x, 1, z, x, 2, z);
        if (Math.abs(x) === 5 || z === 0 || z === -6) s.set(x, 1, z, 'spruce_fence');
        else s.set(x, 0, z, Math.abs(x) < 2 ? 'grass_path' : 'podzol');
      }
    // 入口
    s.set(0, 1, 0, AIR).set(0, 0, 0, 'grass_path');
    for (const x of [-1, 1]) s.box(x, 1, 0, x, 2, 0, 'spruce_fence');
    for (let x = -1; x <= 1; x++) s.log(x, 3, 0, 'stripped_spruce_log', 'x');
    s.lantern(-1, 4, 0);
    s.sign(2, 1, 1, 's', '§l薬草園\n§r食べてよいかは\nポポに聞くこと');
    // 左は草。すじごとに、種類がちがう
    for (let z = -5; z <= -1; z++) s.set(-4, 1, z, 'allium').set(-3, 1, z, 'azure_bluet').set(-2, 1, z, 'fern');
    // 右はきのこ。屋根をかけて、日よけと、草の束の干し場にする
    for (let x = 2; x <= 4; x++)
      for (let z = -5; z <= -2; z++) {
        const h = hash3(x, 204, z);
        if (h < 0.75) s.set(x, 1, z, h < 0.45 ? 'brown_mushroom' : 'red_mushroom');
      }
    for (const [x, z] of [
      [1, -1],
      [1, -6],
      [5, -1],
      [5, -6],
    ])
      s.box(x, 1, z, x, 3, z, 'spruce_fence');
    s.box(1, 4, -6, 5, 4, -1, P('spruce_slab', { half: 'bottom' }));
    // 根は、すき間のない面の下にしか付かない。軒だけは丸太にする
    for (let x = 1; x <= 5; x++) s.log(x, 4, -1, 'stripped_spruce_log', 'x');
    for (const x of [2, 3, 4]) s.set(x, 3, -1, 'hanging_roots');
    s.lantern(3, 3, -4, true);
    s.set(-1, 1, -5, P('composter', { composter_fill_level: 6 })).barrel(1, 1, -5);
    R.kneel('herb_bed', -1, 1, -3, 'w', 'pick', 'basket');
    // 環の道からの小道
    for (let z = 31; z < 40; z++)
      for (const x of [21, 22])
        if (hash3(x, 205, z) < 0.8 && w.name(x, Y, z) === 'grass_block') t.set(x, 0, z, 'grass_path');
  }
  // ---- 灯の苗床: 日の光の代わりに、街灯の油で苗を育てる。夜が明けると、灯はいらなくなる ----
  {
    const R = room(t, '灯の苗床');
    for (let x = -25; x <= -17; x++) {
      t.set(x, 0, 39, 'grass_path').clear(x, 1, 39, x, 2, 39);
      for (const z of [38, 40]) {
        const post = (x + 25) % 4 === 0;
        t.log(x, 3, z, 'stripped_spruce_log', 'x');
        if (post) t.box(x, 1, z, x, 2, z, 'spruce_fence');
        else {
          const name = z === 38 ? 'wheat' : 'carrots';
          t.set(x, 0, z, 'aster:field').set(x, 1, z, crop(name, 4));
          turn(MD, 'dawn', t, x, 1, z, crop(name, 7));
          if (x % 2) continue;
          t.lantern(x, 2, z, true);
          turn(MD, 'dawn', t, x, 2, z, 'air');
        }
      }
    }
    t.barrel(-26, 1, 40).set(-26, 1, 38, P('cauldron', { fill_level: 5 }));
    t.sign(-16, 1, 38, 'e', '§l灯の苗床\n§rここだけは\nいつも朝');
    R.spot('seedbed', -21, 1, 39, 's', 'pour', 'can');
  }
  // ---- 薪置き場: ギルドに泊まるエッダが、宿代の代わりに割っている ----
  {
    const R = room(t, '薪置き場');
    trodden(t, 16, -48, 22, -43, 206);
    // 西に1マスあけて、小屋の裏へ回れるようにする
    firewood(t, 19, -49, 's', [4, 4, 3]);
    firewood(t, 19, -48, 's', [2]);
    for (const x of [18, 23]) for (const z of [-49, -47]) t.box(x, 1, z, x, 3, z, 'spruce_fence');
    for (let x = 18; x <= 23; x++) for (let z = -49; z <= -47; z++) t.slab(x, 4, z, 'spruce_slab');
    t.set(19, 1, -45, 'oak_log');
    t.log(21, 1, -45, 'spruce_log', 'x').log(22, 1, -45, 'spruce_log', 'x');
    t.barrel(17, 1, -45);
    t.sign(23, 1, -46, 's', '§l薪置き場\n§r一束使ったら\n一束割ること');
    R.spot('wood_chop', 19, 1, -44, 'n', 'chop', 'axe', { dz: 0.3 }).seat('wood_seat', 17, 1, -44, 'e', 'eat', 'bread');
  }
  // ---- パン屋: 通りから見える石がま。朝は、ここから街が起きる ----
  {
    const s = S(-27, -6),
      o = s.sub(-6, 0, -2);
    o.box(-1, 1, -1, 1, 1, 1, 'brick_block').set(0, 1, 1, AIR);
    o.box(0, 0, 0, 0, 0, 1, 'brick_block').set(0, 1, 0, P('campfire', { extinguished: false }));
    for (const [x, z, d] of [
      [-1, 0, 'e'],
      [1, 0, 'w'],
      [0, 1, 'n'],
      [-1, 1, 'n'],
      [1, 1, 'n'],
    ])
      o.stair(x, 2, z, 'brick_stairs', d);
    o.box(-1, 2, -1, 1, 2, -1, 'brick_block').set(0, 2, 0, 'brick_block').slab(0, 3, 0, 'brick_slab');
    o.box(0, 3, -1, 0, 4, -1, 'brick_block').campfire(0, 5, -1);
    for (const [a, c, d] of [
      [1, 0, 'w'],
      [-1, 0, 'e'],
      [0, 1, 'n'],
      [0, -1, 's'],
    ])
      o.trap(a, 5, -1 + c, 'spruce_trapdoor', d);
    firewood(s, -5, -6, 'w', [2, 1], 'oak_log');
    s.barrel(-7, 1, 0).set(-7, 2, 0, 'hay_block');
    room(s, 'パン屋の石がま').spot('bakery_oven', -6, 1, 0, 'n', 'poke', 'peel');
  }
  // ---- 守備隊の宿舎: 隊の服を干し、やりを立てかけておく ----
  {
    const s = S(-42, -7),
      R = room(s, '宿舎の物干し');
    trodden(s, -10, -5, -6, -2, 207);
    rack(s, -10, -6, -5, [11, 11, 7]);
    R.spot('mess_dry', -8, 1, -3, 'n', 'hang', 'cloth');
    s.barrel(-6, 1, 0).facing(-6, 2, 0, 'lightning_rod', 'u');
    s.barrel(-7, 1, 0).facing(-7, 2, 0, 'lightning_rod', 'u');
  }
  // ---- ロブとメイの家: 市へ引いていく荷車と、メイの花だん ----
  {
    cart(S(-31, 9), 0, 0, ['pumpkin', 'hay_block']);
    t.barrel(-33, 1, 7).set(-33, 2, 7, 'carved_pumpkin');
    for (let z = 8; z <= 11; z++)
      ['white_tulip', 'orange_tulip', 'dandelion'].forEach((k, i) =>
        t.set(-52 + i, 0, z, 'grass_block').set(-52 + i, 1, z, k),
      );
    t.sign(-51, 1, 7, 'n', '§l朝の色くらべ\n§rどれだと思う?\nメイ');
  }
  // ---- 点灯夫テオの家: 油のたると、直している途中の街灯 ----
  {
    const s = S(6, 45, 1);
    s.barrel(-5, 1, -1).barrel(-5, 1, -2).barrel(-5, 2, -1, 'w');
    for (let y = 1; y <= 3; y++) s.ladder(-5, y, -7, 'e');
    for (const x of [10, 14]) t.box(x, 1, 38, x, 2, 38, 'spruce_fence');
    for (let x = 10; x <= 14; x++) t.log(x, 3, 38, 'stripped_spruce_log', 'x');
    t.lantern(11, 2, 38, true)
      .lantern(12, 2, 38, true, 'waxed_copper_lantern')
      .lantern(13, 2, 38, true, 'soul_lantern');
    t.sign(12, 1, 37, 'n', '§l街灯の病院\n§r重い順に\n診ています');
  }
  // ---- リゼとポポの家: 南がリゼ、北がポポ。庭も、まん中で分かれている ----
  {
    const s = S(-6, 45, 3);
    for (let x = -4; x <= -2; x++) s.set(x, 1, 2, P('azalea_leaves', { persistent_bit: true }));
    rack(S(-10, 51), -3, 2, 0, [9, null, 12, 0]);
    s.barrel(2, 1, 2, 's').set(3, 1, 2, 'decorated_pot').barrel(4, 1, 2);
    s.barrel(5, 1, -1).barrel(5, 1, -2).barrel(5, 2, -2, 'e').barrel(6, 1, -2);
    s.barrel(5, 1, -6).barrel(5, 1, -7).barrel(6, 1, -7).barrel(5, 2, -7).set(6, 2, -7, 'pumpkin');
  }
  // ---- ガンドの家: 冬でもないのに、薪だけはきっちり積んである ----
  {
    const s = S(24, 27);
    firewood(s, 5, -6, 'e', [2, 2]);
    s.set(5, 1, 0, 'oak_log').barrel(-5, 1, -1);
    room(s, 'ガンドの家').chair(-5, 1, -2, 'w');
  }
  // ---- ミナの家: 兄が迷わないように、家の前に灯をともしている ----
  {
    for (const x of [27, 28]) room(t, 'ミナの家').chair(x, 1, -33, 's');
    t.box(29, 1, -33, 29, 2, -33, 'spruce_fence').lantern(29, 3, -33);
    t.set(26, 1, -33, 'pink_tulip').set(30, 1, -33, 'pink_tulip').set(30, 1, -32, 'azure_bluet');
    t.set(31, 0, -32, 'grass_block').sign(31, 1, -32, 's', '§l兄さんへ\n§r灯のある家が\nうちです');
    // 兄が帰ると、看板のあった所に花を植える
    turn(MD, 'gift_yuki', t, 31, 1, -32, 'pink_tulip');
  }
  // ---- 灯火亭: 通りに出した席と、台所の菜園 ----
  {
    const s = S(37, -6);
    for (const x of [5, 8]) {
      s.barrel(x, 1, 2).set(x, 2, 2, candle(x === 5 ? 2 : 1));
      room(s, '灯火亭')
        .chair(x - 1, 1, 2, 'e')
        .chair(x + 1, 1, 2, 'w');
    }
    for (let x = 10; x <= 14; x++)
      for (let z = -9; z <= -4; z++) {
        s.clear(x, 1, z, x, 2, z);
        if (x === 10 || x === 14 || z === -9 || z === -4) s.set(x, 1, z, 'oak_fence');
        else {
          const name = ['potatoes', 'carrots', 'beetroot'][x - 11];
          s.set(x, 0, z, 'aster:field').set(x, 1, z, crop(name, 4));
          // ビートの絵は、育ち方が1つしかない
          if (name !== 'beetroot') turn(MD, 'dawn', s, x, 1, z, crop(name, 7));
        }
      }
    s.card(12, 1, -4, 'spruce_fence_gate', 's');
    s.barrel(10, 1, -3).set(11, 1, -3, P('cauldron', { fill_level: 5 }));
  }
  // ---- 冒険者ギルド: 泊まり客の荷物 ----
  {
    const s = S(6, -28, 1);
    s.barrel(9, 1, -5).barrel(9, 1, -6).set(9, 2, -5, 'red_carpet').facing(9, 2, -6, 'lightning_rod', 'u');
    s.set(9, 1, -8, 'hay_block').barrel(9, 1, -9);
  }
  // ---- 長老の館: オルドの鉢植え ----
  {
    const s = S(-6, -27, 3);
    ['flowering_azalea', 'cherry_sapling', 'azalea'].forEach((k, i) => {
      s.slab(-8, 1, -5 - i, 'dark_oak_slab', true);
      s.pot(-8, 2, -5 - i, k);
    });
  }
  // ---- 小さな図書館: 外で読む席と、持ち帰っていい本 ----
  {
    for (const x of [8, 9]) room(t, '図書館').chair(x, 1, -39, 's');
    t.barrel(11, 1, -39).card(11, 2, -39, 'spruce_shelf', 's');
    t.sign(12, 1, -39, 's', '§l持ち帰り棚\n§r返しに来ると\nノエルが喜びます');
  }
  // ---- 星読みの塔: 昼に眠る人の、戸口の札 ----
  S(-10, -46, 3).wallSign(1, 3, 1, 's', '働きどきは\n寝ています\n星の話なら\n休みどきに');
  // ---- 洗濯ひも: 大通りをはさんだ向かいどうしが、窓の下から窓の下へ張る ----
  {
    const hang = (...a) => clothesline(t, MD, ...a);
    // パン屋の2階から、向かいの灯守の家へ。靴下は、いつも片方しかない
    hang('z', -24, 6, '.hn.tk.h.');
    // ポポとリゼの家から、テオの家の屋根へ
    hang('x', 42, 4, '.pt.p..h..');
    hang('x', 48, 4, '.e.hn..e..');
    // 灯火亭のシーツ。洗い場に水が戻ると、ひもいっぱいに干せるようになる
    hang('z', 38, 4, '.s.....s.', { snow: '__ss_ss__' });
    hang('z', 42, 4, '.t..h....', { snow: '___s__ss_' });
    // 夜が明けると、子どもたちの縫った旗がならぶ
    hang('x', -24, 6, '', { dawn: 'fgfgfgfgf' });
    hang('x', -32, 6, '', { dawn: 'gfgfgfgfg' });
    hang('z', -28, 6, '', { dawn: 'fgfgfgfgf' });
    hang('z', 40, 4, '', { dawn: 'fgfgfgfgf' });
    hang('x', 45, 4, '', { dawn: 'fgfgfgfgf.' });
  }
  // ---- 灯守の家: 荒れた庭。星灯が戻るたびに、街のだれかが草をぬき、花を植えていく ----
  {
    const wild = ['short_dry_grass', 'deadbush', 'tall_dry_grass'],
      sown = ['azure_bluet', 'cornflower', 'oxeye_daisy', 'poppy'];
    [-30, -29, -28, -27, -26, -22, -21, -20, -19].forEach((x, i) => {
      t.set(x, 0, 4, 'grass_block').set(x, 1, 4, wild[i % 3]);
      turn(MD, 'lamp' + ((i % 4) + 1), t, x, 1, 4, sown[i % 4]);
    });
  }
}

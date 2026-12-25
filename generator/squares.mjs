// 灯の街ルーメンの、屋根のない場所: 広場・鐘楼・市・洗い場・約束の庭・訓練場・ひみつ基地・鶏小屋・畑・街灯
import { P, AIR } from './lib/world.mjs';
import { Site, MIX } from './kit.mjs';
import { TOWN } from './layout.mjs';
import { hash3 } from './lib/noise.mjs';
import { ROOF, lamp, crop } from './timber.mjs';
import { Room, turn } from './rooms.mjs';

/** 街灯。先頭の組は、はじめから灯っている。星灯が1つ戻るたびに、次の組に灯りが入る */
const LAMPS = [
  [
    [-5, 17],
    [5, 17],
    [-5, -17],
    [5, -17],
    [17, 5],
    [17, -5],
    [-17, 5],
    [-17, -5],
  ],
  [
    [5, 34],
    [-5, 35],
    [-5, -37],
    [5, -38],
  ],
  [
    [33, 4],
    [-33, 4],
    [-34, -4],
  ],
  [
    [48, 5],
    [-49, 5],
    [49, -5],
    [-50, -5],
  ],
  [
    [5, 51],
    [-5, 51],
    [5, -51],
    [-5, -51],
  ],
];
/** 夜明けの朝、街の人が並ぶ所。順は src/scripts/data/life.js の DAWN と同じ。大通りの西の端から、東門の上に昇る朝日を見る */
const DAWN_AT = [
  [7, -1],
  [7, -2],
  [8, 2],
  [9, -2],
  [9, -3],
  [10, 2],
  [10, 3],
  [10, 0],
  [8, 4],
  [9, 5],
  [13, 2],
  [14, 1],
  [14, -1],
  [12, -1],
  [12, -2],
  [14, 4],
  [15, 5],
  [15, 3],
  [15, -4],
  [9, 3],
  [9, 1],
  [10, -1],
  [10, -4, 'strum', 'lute'],
  [13, 0],
];

export function buildSquares(w, MD, r) {
  const Y = TOWN.y,
    t = new Site(w, 0, Y, 0),
    S = (x, z, rot = 0) => new Site(w, x, Y, z, rot),
    room = (s, place) => new Room(MD, s, place);
  // ---- 鐘楼: ヨハンが、鳴らない鐘を毎日みがいている ----
  {
    const s = S(25, -12),
      R = room(s, '鐘楼');
    s.footing(-2, -4, 2, 0, 0, MIX.brick);
    s.walls(-2, 1, -4, 2, 14, 0, MIX.brick);
    s.box(-1, 0, -3, 1, 0, -1, 'polished_andesite').clear(-1, 1, -3, 1, 13, -1);
    s.box(-1, 14, -3, 1, 14, -1, 'spruce_planks');
    for (const y of [5, 10]) s.walls(-2, y, -4, 2, y, 0, 'chiseled_stone_bricks');
    for (const x of [-2, 2]) for (const z of [-4, 0]) s.box(x, 1, z, x, 20, z, 'polished_andesite');
    for (const y of [7, 8, 12]) for (const x of [-2, 2]) s.set(x, y, -2, 'glass_pane');
    for (const y of [7, 8, 12]) s.set(0, y, 0, 'glass_pane');
    s.door(0, 1, 0, 'spruce_door', 's').stair(0, 0, 1, 'stone_brick_stairs', 'n');
    for (let k = -1; k <= 1; k++) {
      for (const x of [-2, 2]) s.set(x, 15, -2 + k, 'stone_brick_wall').set(x, 20, -2 + k, 'stone_bricks');
      for (const z of [-4, 0]) s.set(k, 15, z, 'stone_brick_wall').set(k, 20, z, 'stone_bricks');
    }
    s.pyramidRoof(-2, -4, 2, 0, 21, ROOF.teal, 1);
    // 大きな鐘。まん中の鎖が、下まで下りる綱になる
    for (let y = 20; y <= 22; y++) s.set(0, y, -2, 'iron_chain');
    s.set(0, 19, -2, 'gold_block').set(0, 18, -2, 'waxed_copper');
    for (const [a, b, d] of [
      [1, 0, 'w'],
      [-1, 0, 'e'],
      [0, 1, 'n'],
      [0, -1, 's'],
    ]) {
      s.set(a, 18, -2 + b, 'waxed_copper');
      s.stair(a, 17, -2 + b, 'waxed_cut_copper_stairs', d);
    }
    for (const [a, b, d] of [
      [1, 1, 'n'],
      [-1, 1, 'n'],
      [1, -1, 's'],
      [-1, -1, 's'],
    ])
      s.stair(a, 17, -2 + b, 'waxed_cut_copper_stairs', d);
    for (let y = 2; y <= 17; y++) s.set(0, y, -2, 'iron_chain');
    for (let y = 1; y <= 14; y++) s.ladder(-1, y, -3, 'n');
    s.torch(1, 3, -3, 'n').torch(1, 9, -3, 'n');
    s.wallSign(-1, 3, 1, 's', '§l鐘楼\n§r朝の鐘は\n朝に鳴らす');
    R.spot('bell_rope', 0, 1, -1, 'n', 'ring').spot('bell_top', 1, 15, -1, 'n', 'polish', 'cloth');
    R.spot('bell_view', 1, 15, -3, 'e', 'gaze');
    MD.bell = s.pt(0, 17, -2);
  }
  // ---- 市。右の店は、隊商が来られずにたたまれたまま ----
  {
    const s = S(20, -4),
      R = room(s, '市の屋台');
    for (const x of [-1, 1]) for (const z of [0, -3]) s.box(x, 1, z, x, 3, z, 'spruce_fence');
    for (let x = -1; x <= 1; x++) s.box(x, 4, -3, x, 4, 0, x ? 'lime_wool' : 'white_wool');
    s.barrel(-1, 1, -1).barrel(0, 1, -1).barrel(1, 1, -1);
    s.set(-1, 2, -1, 'pumpkin').set(1, 2, -1, 'melon_block').lantern(0, 3, -1, true);
    s.set(-1, 1, -4, 'hay_block').barrel(1, 1, -4);
    R.spot('stall_veg', 0, 1, -2, 's').spot('stall_buy', 0, 1, 1, 'n', 'think', 'basket');
    R.spot('cat_stall', 2, 1, -4, 'w', '', '', { pose: 2, on: 'floor' });
    const c = S(25, -4),
      C = room(c, '隊商の店');
    for (const x of [-1, 1]) for (const z of [0, -3]) c.box(x, 1, z, x, 3, z, 'spruce_fence');
    for (let x = -1; x <= 1; x++) for (const z of [0, -3]) c.log(x, 4, z, 'stripped_spruce_log', 'x');
    c.sign(0, 1, 0, 's', '§l隊商の店\n§r西の道が\nひらくまで休み');
    turn(MD, 'desert', c, 0, 1, 0, 'air');
    for (let x = -1; x <= 1; x++)
      for (let z = -3; z <= 0; z++) turn(MD, 'desert', c, x, 4, z, x ? 'orange_wool' : 'white_wool');
    turn(MD, 'desert', c, -1, 1, -1, 'orange_terracotta');
    turn(MD, 'desert', c, 0, 1, -1, 'orange_terracotta');
    turn(MD, 'desert', c, 1, 1, -1, 'orange_terracotta');
    turn(MD, 'desert', c, -1, 2, -1, 'decorated_pot');
    turn(MD, 'desert', c, 1, 2, -1, 'waxed_copper_lantern');
    turn(MD, 'desert', c, -1, 1, -4, 'red_wool');
    turn(MD, 'desert', c, 1, 1, -4, 'yellow_wool');
    C.spot('stall_nadi', 0, 1, -2, 's').spot('stall_nadi_buy', 0, 1, 1, 'n', 'talk');
  }
  // ---- 洗い場。水は、蒼の星灯が戻ると、もう一度流れる ----
  {
    const R = room(t, '洗い場');
    t.box(10, 0, -18, 15, 0, -14, MIX.pave);
    for (let x = 11; x <= 14; x++) {
      t.set(x, 1, -16, 'cauldron');
      turn(MD, 'snow', t, x, 1, -16, P('cauldron', { fill_level: 6 }));
    }
    t.box(10, 1, -16, 10, 2, -16, 'stone_brick_wall').box(15, 1, -16, 15, 2, -16, 'stone_brick_wall');
    line(t, 10, 15, -18, [11, 12, 14]);
    R.spot('wash_a', 12, 1, -15, 'n', 'wash', 'cloth').spot('wash_b', 13, 1, -15, 'n', 'wash', 'cloth');
    R.spot('wash_line', 13, 1, -17, 'n', 'hang', 'cloth');
  }
  // ---- 約束の庭。旅立ったゼフィルのために、セイランが毎日、灯に油を足す ----
  {
    const s = S(-24, -19, 3),
      R = room(s, '約束の庭');
    for (let a = -3; a <= 3; a++)
      for (let b = -3; b <= 3; b++) {
        const e = Math.max(Math.abs(a), Math.abs(b));
        if (e === 3) {
          if (a === 0 && b === 3) continue;
          s.set(
            a,
            1,
            b,
            P(hash3(a, 61, b) < 0.4 ? 'azalea_leaves_flowered' : 'azalea_leaves', { persistent_bit: true }),
          );
        } else if (a === 0 && b > 0) s.set(a, 0, b, 'stone_bricks');
        else if (e === 1) s.set(a, 0, b, 'polished_andesite');
        else if (e === 2 && hash3(a, 62, b) < 0.55)
          s.set(a, 1, b, hash3(a, 63, b) < 0.5 ? 'oxeye_daisy' : 'azure_bluet');
      }
    s.set(0, 1, 0, 'chiseled_stone_bricks').set(0, 2, 0, 'stone_brick_wall').set(0, 3, 0, 'smooth_stone_slab');
    s.lantern(0, 4, 0, false, 'waxed_copper_lantern');
    turn(MD, 'zephyr', s, 0, 4, 0, 'air');
    MD.vow = s.pt(0, 4, 0);
    for (const a of [-1, 0]) s.set(a, 0, -2, 'stone_bricks').set(a, 1, -2, AIR);
    R.seat('garden_bench', 0, 1, -2, 's', 'think').chair(-1, 1, -2, 's');
    R.spot('garden_lamp', 0, 1, 1, 'n', 'pour', 'oilcan');
    s.sign(1, 1, 2, 's', '§l約束の庭\n§r帰ってくるまで\n消しません', 'dark_oak');
  }
  // ---- 訓練場 ----
  {
    const s = S(-33, -28),
      R = room(s, '訓練場');
    for (let x = -4; x <= 4; x++)
      for (let z = -8; z <= 0; z++) {
        const h = hash3(x, 71, z);
        s.set(x, 0, z, h < 0.45 ? 'coarse_dirt' : h < 0.7 ? 'grass_path' : 'gravel');
        if ((Math.abs(x) === 4 || z === -8 || z === 0) && !(z === 0 && Math.abs(x) <= 1))
          s.set(x, 1, z, 'spruce_fence');
      }
    for (const [x, z] of [
      [-4, 0],
      [4, 0],
      [-4, -8],
      [4, -8],
    ])
      s.set(x, 2, z, 'spruce_fence').lantern(x, 3, z);
    // わらの人形と的
    for (const [x, z] of [
      [-2, -7],
      [0, -7],
    ])
      s.set(x, 1, z, 'spruce_fence').set(x, 2, z, 'hay_block').card(x, 3, z, 'carved_pumpkin', 's');
    s.set(3, 1, -7, 'hay_block').set(3, 2, -7, 'target');
    s.barrel(-3, 1, -1).set(-3, 1, -2, 'grindstone');
    R.spot('yard_a', -1, 1, -4, 'e', 'spar', 'sword').spot('yard_b', 1, 1, -4, 'w', 'spar', 'sword');
    R.spot('yard_teach', 0, 1, -2, 'n', 'guard', 'spear').spot('yard_dummy', -2, 1, -6, 'n', 'spar', 'sword');
    R.spot('yard_target', 3, 1, -2, 'n', 'aim', 'bow').spot('yard_watch', 0, 1, 2, 'n', 'play');
    s.sign(-2, 1, 1, 's', '§l訓練場\n§r守備隊');
  }
  // ---- ひみつ基地: トトとメイが、余り木で建てた ----
  {
    const s = S(37, 25, 2),
      R = room(s, 'ひみつ基地'),
      W = ['oak_planks', 'birch_planks', 'spruce_planks', 'dark_oak_planks', 'jungle_planks'];
    const plank = (x, y, z) => W[Math.floor(hash3(x, y + 81, z) * W.length)];
    s.box(-2, 0, -4, 2, 0, 0, 'coarse_dirt');
    s.walls(-2, 1, -4, 2, 3, 0, plank).box(-2, 4, -4, 2, 4, 0, plank);
    s.clear(-1, 1, -3, 1, 3, -1).clear(0, 1, 0, 0, 2, 0);
    s.set(2, 2, -2, AIR).set(-2, 2, -2, AIR);
    // 壁の穴は、あとでスライムがふさぐ
    turn(MD, 'gift_toto', s, 2, 2, -2, 'slime');
    turn(MD, 'gift_toto', s, 2, 1, -2, 'slime');
    turn(MD, 'gift_toto', s, 2, 3, -2, 'slime');
    s.set(-1, 1, -3, 'hay_block').set(1, 1, -3, 'crafting_table').lantern(0, 3, -2, true);
    for (let y = 1; y <= 4; y++) s.ladder(3, y, -3, 'w');
    for (const [x, z] of [
      [-2, -4],
      [2, -4],
      [-2, 0],
      [2, 0],
    ])
      s.set(x, 5, z, 'spruce_fence');
    s.set(-2, 6, -4, 'spruce_fence')
      .set(-2, 7, -4, 'spruce_fence')
      .set(-1, 7, -4, 'yellow_wool')
      .set(-1, 6, -4, 'yellow_wool');
    s.set(-1, 5, -4, 'jungle_fence').set(-2, 5, -2, 'jungle_fence');
    s.wallSign(1, 2, 1, 's', '§lひみつきち\n§rおとなは\nはいるな');
    R.spot('base_in', 0, 1, -2, 's', 'play').ground('base_in2', -1, 1, -2, 'e', 'draw', 'brush');
    R.spot('base_top', 0, 5, -1, 's', 'peer').spot('base_front', 1, 1, 2, 's', 'play', 'stick');
    s.set(-3, 1, 1, 'slime').set(-3, 1, 0, 'hay_block');
    turn(MD, 'gift_toto', s, -3, 2, 0, 'cake');
  }
  // ---- 鶏小屋 ----
  {
    const s = S(-26, 19, 2),
      R = room(s, '鶏小屋');
    for (let x = -3; x <= 2; x++)
      for (let z = 0; z >= -3; z--) {
        s.set(x, 0, z, hash3(x, 91, z) < 0.6 ? 'coarse_dirt' : 'grass_path');
        s.clear(x, 1, z, x, 3, z);
        if (x === -3 || x === 2 || z === 0 || z === -3) s.set(x, 1, z, 'oak_fence');
      }
    s.card(1, 1, 0, 'spruce_fence_gate', 's');
    // 小屋。鶏は、すき間から出入りする
    s.set(-2, 1, -2, 'hay_block').slab(-2, 2, -2, 'spruce_slab').slab(-2, 2, -1, 'spruce_slab');
    s.set(-2, 1, -1, 'composter');
    R.spot('coop_feed', 1, 1, -1, 'w', 'sow', 'sack').spot('coop_watch', 0, 1, 1, 'n', 'play');
    R.spot('cat_coop', -2, 1, 1, 'n', '', '', { pose: 2, on: 'floor' });
    MD.hens = [
      [-1, -1],
      [0, -1],
      [0, -2],
      [-1, -2],
      [1, -2],
    ].map(([x, z]) => s.pt(x, 1, z));
  }
  // ---- 畑: ロブ ----
  {
    const R = room(t, '畑');
    for (let x = -46; x <= -34; x++)
      for (let z = 22; z <= 31; z++) {
        if (Math.hypot(x, z) > 52) continue;
        if (x === -46 || x === -34 || z === 22 || z === 31) {
          t.set(x, 1, z, 'spruce_fence');
          continue;
        }
        if (x === -40) {
          t.set(x, 0, z, z === 24 || z === 29 ? 'spruce_planks' : 'water');
          continue;
        }
        t.set(x, 0, z, 'aster:field');
        const name = z % 4 < 2 ? 'wheat' : z % 8 < 5 ? 'carrots' : 'potatoes',
          g = r.int(4, 7);
        // 夜の間、麦は青いまま。朝の光で、一面が金色になる
        t.set(x, 1, z, crop(name, name === 'wheat' ? Math.min(g, 5) : g));
        if (name === 'wheat') turn(MD, 'dawn', t, x, 1, z, crop('wheat', 7));
      }
    t.card(-42, 1, 22, 'spruce_fence_gate', 's');
    t.box(-32, 1, 24, -31, 2, 25, 'hay_block').set(-32, 3, 24, 'hay_block');
    t.set(-33, 1, 28, P('composter', { composter_fill_level: 5 })).barrel(-33, 1, 27);
    t.set(-40, 1, 26, 'spruce_fence').set(-40, 2, 26, P('carved_pumpkin', { cardinal: 'south' }));
    R.spot('field_a', -43, 1, 25, 's', 'hoe', 'hoe').spot('field_gate', -37, 1, 20, 's', 'think', 'hoe');
    R.kneel('field_c', -37, 1, 29, 'w', 'pick', 'basket');
    R.kneel('field_mei', -44, 1, 28, 'e', 'pick', 'basket');
  }
  // ---- 広場 ----
  {
    const R = room(t, '広場');
    for (const [x, z, d] of [
      [-11, -4, 'w'],
      [-11, 4, 'w'],
      [11, -4, 'e'],
      [11, 4, 'e'],
      [-4, 11, 's'],
      [4, 11, 's'],
      [-4, -11, 'n'],
      [4, -11, 'n'],
    ]) {
      const sd = d === 'w' || d === 'e',
        [a, b] = { w: [-1, 0], e: [1, 0], s: [0, 1], n: [0, -1] }[d];
      for (const k of [0, 1]) {
        const X = x + (sd ? 0 : k),
          Z = z + (sd ? k : 0);
        t.stair(X, 1, Z, 'spruce_stairs', d);
        MD.chairs.push(t.at(X, 1, Z));
        // ベンチの後ろの花壇。翠の星灯が戻ると、花が開く
        t.set(X + a, 0, Z + b, 'grass_block').set(X + a, 1, Z + b, 'short_dry_grass');
        turn(MD, 'forest', t, X + a, 1, Z + b, ['poppy', 'cornflower', 'allium', 'oxeye_daisy'][(X * 3 + Z + 80) & 3]);
      }
    }
    R.sit('bench_w1', -11, 1, 4, 'e', 'gaze', 'cane').sit('bench_w2', -11, 1, 5, 'e', 'talk');
    R.sit('bench_w3', -11, 1, -4, 'e', 'talk').sit('bench_e1', 11, 1, -4, 'w', 'eat', 'bread');
    R.sit('bench_e2', 11, 1, 4, 'w', 'read', 'book').sit('bench_e3', 11, 1, 5, 'w', 'talk');
    R.sit('bench_n1', 4, 1, -11, 's', 'strum', 'lute');
    R.spot('plaza_kid', 7, 1, 12, 'n', 'play', 'stick').spot('plaza_kid2', 8, 1, 13, 'w', 'play');
    R.spot('plaza_pray', 0, 1, -7, 's', 'pray').spot('plaza_lamp', -7, 1, -5, 'e', 'gaze');
    R.spot('plaza_call', 5, 1, 7, 'e', 'clap', 'clapper').spot('plaza_song', -6, 1, 7, 'e', 'strum', 'lute');
    R.spot('plaza_easel', -6, 1, -13, 's', 'draw', 'brush').spot('plaza_flower', -5, 1, 13, 'n', 'pick', 'basket');
    R.spot('cat_bench', -10, 1, 3, 'e', '', '', { pose: 3, on: 'floor' });
    // 星灯が戻ったあと、星門の前で帰りを待つ所
    R.spot('stage_0', -3, 1, 10, 's').spot('stage_1', 3, 1, 10, 's').spot('stage_2', -5, 1, 9, 's');
    // 夜明けの朝、みんなで東の空を見る所。番号は data/life.js の DAWN
    for (const [i, [x, z, act = 'gaze', hold]] of DAWN_AT.entries()) R.spot('dawn_' + i, x, 1, z, 'e', act, hold);
    // 灯守は、星台の段の上から、みんなの頭ごしに朝日を見る
    MD.dawn = { ...t.pt(4, 3, 0), yaw: t.yaw('e') };
    // ゼフィルの剣が眠る、星台の東のふち
    MD.sword = { ...t.pt(5, 2, 2), yaw: t.yaw('e') };
    // メイの画布。広場をながめながら描けるように、メイと広場のあいだに立てる
    t.set(-6, 1, -12, 'spruce_fence').set(-6, 2, -12, 'white_wool');
    turn(MD, 'dawn', t, -6, 2, -12, 'orange_wool');
    t.sign(3, 1, 13, 's', '§l街の一日\n§r起き・働き\n飯・休み\n§o合図は拍子木', 'dark_oak');
  }
  // ---- 街灯 ----
  LAMPS.forEach((l, n) => {
    l.forEach(([x, z], i) => {
      lamp(t, x, z);
      if (n)
        for (const [a, c] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          turn(MD, 'lamp' + n, t, x + a, 4, z + c, P('lantern', { hanging: true }));
          t.set(x + a, 4, z + c, 'iron_chain');
        }
      const [a, c, d] =
        Math.abs(x) > Math.abs(z) ? [0, z > 0 ? -1 : 1, z > 0 ? 's' : 'n'] : [x > 0 ? -1 : 1, 0, x > 0 ? 'e' : 'w'];
      room(t, '街灯の下').spot(`lamp_${n}${i}`, x + a, 1, z + c, d, 'reach', 'oilcan');
      // 夜が明けたあとは、テオが火を点け消しする(systems/town.js)。4つの灯は、柱の四方に下がっている
      (MD.lamps ??= {})[`lamp_${n}${i}`] = t.at(x, 4, z);
    });
  });
  // ---- 門。4人の番兵が、それぞれの門を受け持つ ----
  for (let q = 0; q < 4; q++) {
    const g = new Site(w, 0, Y, 0, q).sub(0, 0, 56),
      k = ['s', 'w', 'n', 'e'][q],
      R = room(g, ['南門', '西門', '北門', '東門'][q]);
    R.spot('gate_' + k, -3, 1, 6, 's', 'guard', 'spear');
    if (k === 's') R.spot('gate_in_s', 2, 1, -6, 'n', 'guard', 'spear');
    // 門の上の見張り台へ、塔の中のはしごでのぼれる
    for (const sx of [-1, 1]) g.stair(sx * 3, 9, 0, 'stone_brick_stairs', sx > 0 ? 'w' : 'e');
    if (k === 'n' || k === 'e') R.spot('wall_' + k, 0, 10, 1, 's', 'peer', 'spear');
  }
}
/** 物干し。柱の間に鎖をわたし、xs の所に布を下げる */
export function line(s, x0, x1, z, xs) {
  for (const x of [x0, x1]) s.box(x, 1, z, x, 3, z, 'spruce_fence');
  for (let x = x0 + 1; x < x1; x++) s.log(x, 3, z, 'iron_chain', 'x');
  for (const x of xs) s.trap(x, 2, z, 'pale_oak_trapdoor', 'n');
}

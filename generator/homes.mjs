// 灯の街ルーメンの建物: 店・仕事場・住まい。家具は、住む人に合わせて1軒ずつ変える
//   住人がどこで何をするかは、建物を描く所で居場所(Room の spot・seat・bed)として書いておく
import { P, AIR } from './lib/world.mjs';
import { Site, MIX } from './kit.mjs';
import { TOWN } from './layout.mjs';
import { ROOF, timber, shop } from './timber.mjs';
import { Room, turn } from './rooms.mjs';

export function buildHomes(w, MD) {
  const S = (x, z, rot) => new Site(w, x, TOWN.y, z, rot),
    room = (s, place) => new Room(MD, s, place);
  // ---- 長老の館: セイランとオルド ----
  {
    const s = S(-6, -27, 3),
      R = room(s, '長老の館');
    timber(s, {
      w: 15,
      d: 13,
      h: 5,
      floors: 2,
      infill: 'calcite',
      frame: 'dark_oak_log',
      roof: ROOF.teal,
      ridge: 'x',
      jetty: 1,
      chimney: 1,
      seed: 3,
    });
    s.box(-1, 1, -2, 1, 1, -9, 'blue_carpet');
    s.card(0, 1, -11, 'lectern', 's');
    s.box(-6, 1, -11, -2, 3, -11, 'bookshelf');
    s.box(2, 1, -11, 3, 3, -11, 'bookshelf');
    R.spot('hall_desk', 0, 1, -10, 'n', 'write', 'pen');
    // 盤をはさんで向かい合う2人のいす
    s.set(-4, 1, -5, 'crafting_table');
    R.seat('hall_board_e', -5, 1, -5, 'e', 'board').seat('hall_board_o', -3, 1, -5, 'w', 'board');
    s.barrel(-6, 1, -1).set(-6, 2, -1, P('candle', { candles: 1, lit: true }));
    R.seat('hall_fire', 5, 1, -8, 'n', 'warm');
    R.spot('cat_hall', 4, 1, -8, 's', '', '', { pose: 3, on: 'floor' });
    s.box(4, 1, -9, 5, 1, -9, 'red_carpet');
    s.barrel(4, 1, -11);
    R.up(6, 1, -2, 'n', 6, { wood: 'dark_oak', open: 'w', rail: 'dark_oak_fence' });
    // 2階: 本棚で仕切った2人の寝室
    R.bed('hall_bed_e', -5, 7, -10, 'n', 11).bed('hall_bed_o', 2, 7, -10, 'n', 4);
    s.box(-1, 7, -11, -1, 9, -8, 'bookshelf');
    s.barrel(-4, 7, -11).set(-4, 8, -11, P('candle', { candles: 0, lit: true }));
    s.set(3, 7, -11, 'chiseled_bookshelf');
    R.spot('hall_window', 0, 7, 0, 's', 'gaze');
    R.chair(-5, 7, -1, 'e', 'dark_oak_stairs');
    s.box(-4, 7, -3, 3, 7, -5, 'blue_carpet');
    s.wallSign(-1, 4, 1, 's', '§l長老の館');
    R.spot('hall_front', 2, 1, 2, 's', '', 'staff');
    s.flagpole(-4, 1, 3, 's', 4, [['flo', 11]]);
    s.flagpole(4, 1, 3, 's', 4, [['flo', 11]]);
  }
  // ---- 冒険者ギルド: 受付のミナと、2階に寝泊まりするエッダ ----
  {
    const s = S(6, -28, 1),
      R = room(s, '冒険者ギルド');
    timber(s, {
      w: 17,
      d: 15,
      h: 5,
      floors: 2,
      infill: 'birch_planks',
      frame: 'stripped_dark_oak_log',
      base: MIX.brick,
      roof: ROOF.brick,
      chimney: -1,
      jetty: 1,
      seed: 4,
    });
    s.box(-4, 1, -9, 4, 1, -9, 'spruce_planks');
    s.box(-4, 2, -9, 4, 2, -9, 'dark_oak_slab');
    for (const x of [-4, 4]) s.set(x, 2, -9, 'dark_oak_planks');
    s.set(-4, 3, -9, 'lantern');
    s.set(4, 3, -9, 'lantern');
    R.spot('guild_desk', 0, 1, -10, 's', 'write', 'pen');
    MD.bells.guild = { ...s.pt(2, 2, -9), y: TOWN.y + 2.5, yaw: s.yaw('s') };
    for (const x of [-6, -3, 3]) {
      s.set(x, 1, -4, 'spruce_fence');
      s.set(x, 2, -4, 'spruce_pressure_plate');
    }
    R.seat('guild_a', -3, 1, -5, 's', 'drink', 'mug').seat('guild_b', -3, 1, -3, 'n', 'talk');
    R.seat('guild_c', 3, 1, -5, 's', 'read', 'book').seat('guild_d', 3, 1, -3, 'n', 'drink', 'mug');
    R.chair(-6, 1, -5, 's').chair(-6, 1, -3, 'n');
    for (let x = -7; x <= 7; x++) {
      if (x === -6) continue; // えんとつ
      s.barrel(x, 1, -13, 's');
      if (Math.abs(x) > 1) s.box(x, 2, -13, x, 4, -13, 'bookshelf');
    }
    s.banner(0, 4, -13, 's', 1, [['cr', 15]]);
    R.spot('guild_shelf', 3, 1, -12, 'n', 'read', 'book');
    R.up(7, 1, -2, 'n', 6, { wood: 'dark_oak', open: 'w', rail: 'dark_oak_fence' });
    // 2階: 冒険者の寝床と、地図をかこむ机
    R.bed('guild_bed', -4, 7, -12, 'n', 14).bed(null, 0, 7, -12, 'n', 13).bed(null, 4, 7, -12, 'n', 7);
    s.barrel(-3, 7, -13).set(-3, 8, -13, P('candle', { candles: 0, lit: true }));
    s.set(0, 7, -5, 'cartography_table');
    R.seat('guild_map_a', -1, 7, -5, 'e', 'talk').seat('guild_map_b', 1, 7, -5, 'w', 'talk');
    R.spot('guild_window', 0, 7, 0, 's', 'gaze');
    s.set(-7, 7, -2, 'grindstone');
    s.barrel(-7, 7, -5).barrel(-7, 7, -6).barrel(-7, 8, -5);
    s.wallSign(-1, 4, 1, 's', '§l冒険者ギルド');
    s.box(5, 2, 2, 7, 3, 2, 'dark_oak_planks');
    s.box(5, 1, 2, 5, 1, 2, 'dark_oak_fence');
    s.box(7, 1, 2, 7, 1, 2, 'dark_oak_fence');
    s.wallSign(5, 3, 3, 's', '§l依頼\n§r魔物討伐');
    s.wallSign(6, 3, 3, 's', '§l依頼\n§r素材回収');
    s.wallSign(7, 3, 3, 's', '§l受付は\n中へどうぞ');
    s.wallSign(6, 2, 3, 's', '§l尋ね人\n§rレオ(24)\n受付のミナまで');
    R.spot('guild_board', 5, 1, 4, 'n', 'write', 'paper').spot('guild_board2', 7, 1, 4, 'n', 'think');
  }
  // ---- 灯火亭: 1階は、街じゅうが集まって食べる食堂。2階は客室と、ハンナ夫婦の部屋 ----
  {
    const s = S(37, -6, 0),
      R = room(s, '灯火亭');
    timber(s, {
      w: 17,
      d: 13,
      h: 4,
      floors: 2,
      infill: 'white_terracotta',
      roof: ROOF.spruce,
      frame: 'spruce_log',
      chimney: 1,
      jetty: 1,
      seed: 5,
    });
    // 左右に5人掛けの長机が1つずつ。手前(z=-2)と奥(z=-4)に向かい合って座る
    for (let k = 0; k < 5; k++)
      for (const [x, near, far] of [
        [k - 6, 'a', 'b'],
        [k + 2, 'c', 'd'],
      ]) {
        R.table(x, 1, -3);
        // 手前の左はしは、遊ぶ人の席
        if (near + k === 'a0') R.chair(x, 1, -2, 'n');
        else R.seat(`inn_${near}${k}`, x, 1, -2, 'n', 'eat', 'spoon');
        R.seat(`inn_${far}${k}`, x, 1, -4, 's', 'eat', 'spoon');
      }
    // 左のはしの席は、旅に出た人の席。ろうそくを絶やさない
    s.set(-6, 2, -3, P('candle', { candles: 0, lit: true }));
    for (const [x, on] of [
      [-4, 'cake'],
      [-2, P('lantern')],
      [2, P('lantern')],
      [4, 'cake'],
      [6, P('candle', { candles: 2, lit: true })],
    ])
      s.set(x, 2, -3, on);
    s.box(-2, 1, -7, 2, 1, -7, 'spruce_planks');
    s.slab(-2, 2, -7, 'spruce_slab').slab(2, 2, -7, 'spruce_slab');
    R.spot('inn_desk', 0, 1, -8, 's').spot('inn_serve', 0, 1, -4, 's', 'carry', 'tray');
    R.spot('inn_visit', 1, 1, -6, 'n', 'carry', 'sack');
    // 台所
    s.card(2, 1, -11, 'lit_smoker', 's').card(4, 1, -11, 'furnace', 's');
    s.set(3, 1, -11, P('cauldron', { fill_level: 5 }));
    R.shelf(2, 2, -11, 's').shelf(4, 2, -11, 's');
    R.table(1, 1, -11).table(0, 1, -11);
    s.set(1, 2, -11, 'decorated_pot');
    R.spot('inn_pot', 3, 1, -10, 'n', 'stir', 'ladle').spot('inn_board', 0, 1, -10, 'n', 'knead');
    MD.bells.inn = { ...s.pt(-1, 2, -7), yaw: s.yaw('s') };
    // 台所のすみの、小さな席。夜が明けたあと、帰ってきたゲンが食べる
    R.table(6, 1, -8).seat('inn_gen', 5, 1, -8, 'e', 'eat', 'spoon');
    R.spot('cat_inn', 5, 1, -10, 'w', '', '', { pose: 2, on: 'floor' });
    s.barrel(7, 1, -8, 'w').barrel(7, 2, -8, 'w').barrel(7, 1, -9, 'w');
    s.barrel(-3, 1, -11, 's').barrel(-2, 1, -11, 's').barrel(-3, 2, -11, 's');
    R.up(-7, 1, -6, 'n', 5, { open: 'e' });
    // 2階: ろうか(z=-6)をはさんで、表に客室が3つ、裏に夫婦の部屋
    s.box(-7, 6, -5, 7, 9, -5, 'spruce_planks').box(-4, 6, -7, 7, 9, -7, 'spruce_planks');
    s.box(-4, 6, -11, -4, 9, -7, 'spruce_planks');
    for (const x of [-3, 3]) s.box(x, 6, -4, x, 9, 0, 'spruce_planks');
    for (const x of [-5, 0, 5]) s.door(x, 6, -5, 'spruce_door', 'n');
    s.door(1, 6, -7, 'spruce_door', 's');
    for (const [x, z] of [
      [-2, -6],
      [4, -6],
      [-6, -11],
      [-5, -2],
      [1, -1],
      [5, -2],
      [2, -10],
    ])
      s.lantern(x, 9, z, true);
    R.bed('inn_room1', -6, 6, -3, 'w', 1).bed(null, 1, 6, -3, 'e', 9).bed('inn_room3', 6, 6, -3, 'e', 13);
    for (const [x, z] of [
      [-4, 0],
      [-2, 0],
      [4, 0],
    ])
      s.barrel(x, 6, z).set(x, 7, z, P('candle', { candles: 0, lit: true }));
    R.bed('inn_bed_h', 3, 6, -10, 'n', 14).bed('inn_bed_g', 4, 6, -10, 'n', 14);
    s.barrel(-3, 6, -11).set(-2, 6, -11, 'loom');
    R.chair(-1, 6, -9, 'e');
    s.box(0, 6, -9, 2, 6, -9, 'white_carpet');
    s.wallSign(-1, 4, 1, 's', '§l宿屋\n§r灯火亭\n(ともしびてい)');
    s.wallSign(2, 4, 1, 's', '飯どきは\nどなたでも');
    R.spot('inn_front', -3, 1, 3, 's', 'sweep', 'broom');
    // 勝手口と、裏の物干し
    s.door(-5, 1, -12, 'spruce_door', 'n');
    s.set(-5, 0, -13, 'polished_andesite');
    for (const z of [-16, -18]) {
      for (const x of [-4, 3]) s.box(x, 1, z, x, 2, z, 'spruce_fence').set(x, 3, z, 'spruce_fence');
      for (let x = -3; x <= 2; x++) s.log(x, 3, z, 'iron_chain', 'x');
      for (const x of [-3, -2, 0, 1, 2]) if (z === -16 || x % 2) s.trap(x, 2, z, 'pale_oak_trapdoor', 'n');
    }
    R.spot('inn_laundry', -1, 1, -15, 'n', 'hang', 'cloth').spot('inn_laundry2', 1, 1, -17, 'n', 'hang', 'cloth');
    s.barrel(4, 1, -14).set(5, 1, -14, P('cauldron', { fill_level: 6 }));
  }
  // ---- 鍛冶屋: ガンド ----
  {
    const s = S(24, 6, 2),
      R = room(s, '鍛冶屋'),
      o = timber(s, {
        w: 13,
        d: 10,
        h: 5,
        infill: MIX.brick,
        base: MIX.brick,
        frame: 'spruce_log',
        roof: ROOF.slate,
        open: true,
        chimney: 1,
        seed: 6,
      });
    shop(s, o, 'red_wool', ['chiseled_stone_bricks', 'lantern']);
    R.spot('forge_desk', 0, 1, -2, 's');
    s.box(-5, 1, -8, -3, 3, -8, 'brick_block');
    s.card(-4, 1, -7, 'blast_furnace', 's');
    s.set(-5, 1, -7, 'lava');
    s.box(-6, 1, -7, -6, 1, -7, 'stone_bricks');
    s.set(-5, 1, -6, 'polished_blackstone_wall');
    R.spot('forge_fire', -4, 1, -6, 'n', 'poke', 'tongs');
    s.card(0, 1, -5, 'anvil', 'e');
    R.spot('forge_anvil', 0, 1, -6, 's', 'hammer', 'hammer');
    s.set(-2, 1, -8, 'smithing_table');
    s.set(3, 1, -4, P('grindstone', { direction: 0 }));
    R.spot('forge_grind', 3, 1, -5, 's', 'grind', 'sword');
    s.set(1, 1, -8, P('cauldron', { fill_level: 6 }));
    s.barrel(2, 1, -8, 's').barrel(2, 2, -8, 's');
    s.wallSign(0, 5, 1, 's', '§l鍛冶屋 ガンド');
    // カウンターの外から、師匠をたずねる人
    R.spot('forge_visit', -2, 1, 2, 'n', 'talk').spot('forge_visit2', 2, 1, 2, 'n', 'think');
    MD.bells.smith = { ...s.pt(-3, 2, -1), yaw: s.yaw('s') };
    // 紅の灯が戻ると、炉に火が入る
    turn(MD, 'volcano', s, -4, 1, -7, P('lit_blast_furnace', { cardinal: 'north' }));
  }
  // ---- 防具屋: リゼ ----
  {
    const s = S(41, 6, 2),
      R = room(s, '防具屋'),
      o = timber(s, { w: 11, d: 9, h: 4, infill: 'light_gray_terracotta', roof: ROOF.slate, open: true, seed: 7 });
    shop(s, o, 'light_blue_wool', ['chiseled_stone_bricks', 'lantern']);
    R.spot('armor_desk', 0, 1, -2, 's');
    for (let x = -4; x <= 4; x++) s.barrel(x, 1, -7, 's');
    R.shelf(-3, 2, -7, 's').shelf(-2, 2, -7, 's').shelf(2, 2, -7, 's');
    s.set(-3, 1, -5, P('loom', { direction: 2 }));
    R.spot('armor_loom', -3, 1, -4, 'n', 'mend', 'cloth');
    s.card(1, 1, -5, 'anvil', 'e');
    R.spot('armor_anvil', 1, 1, -6, 's', 'hammer', 'hammer');
    // 仕立てかけの人形
    s.set(3, 1, -5, 'spruce_fence').set(3, 2, -5, 'light_blue_wool');
    s.wallSign(0, 5, 1, 's', '§l防具屋 リゼ');
    R.spot('armor_visit', 1, 1, 2, 'n', 'talk');
    MD.bells.armorer = { ...s.pt(-2, 2, -1), yaw: s.yaw('s') };
  }
  // ---- 道具屋: ポポ ----
  {
    const s = S(6, 25, 1),
      R = room(s, '道具屋'),
      o = timber(s, {
        w: 11,
        d: 9,
        h: 4,
        infill: 'yellow_terracotta',
        roof: ROOF.brick,
        open: true,
        frame: 'oak_log',
        seed: 8,
        chimney: -1,
      });
    shop(s, o, 'green_wool', ['lit_pumpkin', 'lantern']);
    R.spot('item_desk', 0, 1, -2, 's');
    for (let x = -2; x <= 4; x++) s.barrel(x, 1, -7, 's').barrel(x, 2, -7, 's');
    s.set(2, 1, -4, 'brewing_stand');
    R.spot('item_brew', 2, 1, -5, 's', 'stir', 'ladle').spot('item_shelf', 0, 1, -6, 'n', 'carry', 'sack');
    s.barrel(-4, 1, -2).barrel(-4, 1, -3).set(-4, 2, -3, 'decorated_pot');
    s.wallSign(0, 5, 1, 's', '§l道具屋 ポポ');
    R.spot('item_visit', -1, 1, 2, 'n', 'talk');
    MD.bells.item = { ...s.pt(-2, 2, -1), yaw: s.yaw('s') };
  }
  // ---- 導きの神殿: 昼はオルドがいる ----
  {
    const s = S(-6, 26, 3),
      R = room(s, '導きの神殿');
    s.footing(-9, -17, 9, 0, 0, MIX.brick);
    s.box(-9, 0, -17, 9, 0, 0, 'polished_andesite');
    s.box(-8, 1, -16, 8, 1, -1, 'smooth_quartz');
    s.box(-3, 1, 0, 3, 1, 0, 'polished_andesite');
    for (let x = -3; x <= 3; x++) {
      s.stair(x, 1, 0, 'smooth_quartz_stairs', 'n');
      s.stair(x, 0, 1, 'stone_brick_stairs', 'n');
    }
    for (const x of [-8, -4, 4, 8])
      for (const z of [-1, -16])
        for (let y = 2; y <= 8; y++) s.set(x, y, z, y === 2 || y === 8 ? 'chiseled_quartz_block' : 'quartz_pillar');
    for (const z of [-6, -11])
      for (const x of [-8, 8])
        for (let y = 2; y <= 8; y++) s.set(x, y, z, y === 2 || y === 8 ? 'chiseled_quartz_block' : 'quartz_pillar');
    s.box(-6, 2, -16, 6, 8, -16, 'calcite');
    s.box(-8, 9, -16, 8, 9, -1, 'smooth_quartz');
    s.gable(-8, -16, 8, -1, 10, { ...ROOF.copper, wall: 'calcite', ridge: 'z' });
    s.box(-1, 2, -14, 1, 2, -2, 'light_blue_carpet');
    s.box(-2, 2, -15, 2, 2, -14, 'chiseled_quartz_block');
    s.set(0, 3, -14, 'enchanting_table');
    s.set(-2, 3, -14, 'soul_lantern');
    s.set(2, 3, -14, 'soul_lantern');
    for (const x of [-4, 0, 4]) s.box(x - 1, 4, -16, x + 1, 7, -16, x ? 'blue_stained_glass' : 'yellow_stained_glass');
    for (const [x, z] of [
      [-5, -5],
      [5, -5],
      [-5, -11],
      [5, -11],
    ])
      s.hang(x, 8, z, 2);
    // 参拝する人のいす
    for (const z of [-5, -8])
      for (const x of [-5, -4, -3, 3, 4, 5]) {
        if (z === -5 && (x === -3 || x === 3)) R.seat(x < 0 ? 'temple_pew1' : 'temple_pew2', x, 2, z, 'n', 'pray');
        else R.chair(x, 2, z, 'n');
      }
    R.spot('temple_altar', 0, 2, -11, 's').spot('temple_pray', 0, 2, -12, 'n', 'pray');
    R.spot('temple_sweep', 4, 1, 3, 'w', 'sweep', 'broom');
    s.wallSign(-4, 4, 0, 's', '§l導きの神殿\n§r職業の祭壇');
    s.wallSign(4, 4, 0, 's', '§l導きの神殿\n§r職業の祭壇');
  }
  // ---- 星読みの塔: ルナ ----
  {
    const Y = TOWN.y,
      t = S(0, 0, 0),
      c = [-15, -46];
    t.cyl(c[0], c[1], 6.3, -3, 0, MIX.brick);
    t.cyl(c[0], c[1], 5.4, 1, 21, (x, y) => ((y - Y) % 7 === 0 ? 'polished_deepslate' : 'calcite'));
    t.cyl(c[0], c[1], 4.3, 1, 21, AIR);
    for (const y of [7, 14]) t.cyl(c[0], c[1], 4.3, y, y, 'spruce_planks');
    t.cyl(c[0], c[1], 6.4, 21, 21, 'polished_deepslate');
    t.cyl(c[0], c[1], 6.4, 22, 22, 'polished_deepslate_wall', 5.6);
    t.cyl(c[0], c[1], 5, 22, 25, 'tinted_glass', 4);
    t.cone(c[0], c[1], 5.6, 26, 9, 'deepslate_tiles', 'gold_block');
    t.set(c[0], 22, c[1], 'sea_lantern');
    for (let y = 1; y <= 21; y++) t.ladder(c[0] + 3, y, c[1] + 3, 's');
    t.clear(c[0] + 3, 22, c[1] + 3, c[0] + 3, 23, c[1] + 3);
    for (const y of [8, 15]) t.set(c[0] - 3, y, c[1] + 2, 'lantern');
    for (const y of [3, 4, 10, 11, 17, 18])
      for (const [a, b] of [
        [0, 5],
        [0, -5],
        [-5, 0],
      ])
        t.set(c[0] + a, y, c[1] + b, 'glass_pane');
    const s = S(c[0] + 5, c[1], 3),
      R = room(t, '星読みの塔');
    s.clear(0, 1, -1, 0, 2, 1);
    s.door(0, 1, 0, 'dark_oak_door', 's');
    for (const x of [-1, 1]) s.box(x, 1, 0, x, 2, 0, 'calcite');
    s.wallSign(-1, 3, 1, 's', '§l星読みの塔');
    room(s, '星読みの塔').spot('tower_front', 2, 1, 3, 's', 'gaze');
    const at = (a, y, b) => [c[0] + a, y, c[1] + b];
    // 1階: 星図の机と本棚
    t.set(...at(-3, 1, 0), 'cartography_table');
    t.box(...at(-2, 1, -4), c[0] + 2, 3, c[1] - 4, 'bookshelf');
    R.spot('tower_map', ...at(-2, 1, 0), 'w', 'write', 'pen');
    t.set(...at(-1, 1, 3), 'spruce_fence').set(...at(-1, 2, 3), 'spruce_pressure_plate');
    R.seat('tower_table1', ...at(-2, 1, 3), 'e', 'eat', 'spoon').seat(
      'tower_table2',
      ...at(0, 1, 3),
      'w',
      'eat',
      'spoon',
    );
    // 2階: 寝床。床にも本が積んである
    R.bed('tower_bed', ...at(1, 8, -3), 'w', 10);
    t.box(...at(-3, 8, -1), c[0] - 3, 9, c[1], 'bookshelf').set(...at(2, 8, -2), 'bookshelf');
    t.box(...at(-1, 8, -1), c[0] + 1, 8, c[1] + 1, 'purple_carpet');
    // 3階: 窓に向けた星見の筒
    t.set(...at(-3, 15, 0), 'spruce_fence').facing(...at(-3, 16, 0), 'lightning_rod', 'w');
    t.set(...at(0, 15, -3), 'lectern').barrel(...at(2, 15, -2));
    R.spot('tower_scope', ...at(-2, 15, 0), 'w', 'peer').spot('tower_note', ...at(0, 15, -2), 'n', 'write', 'pen');
    // 屋上
    R.spot('tower_top', ...at(-2, 22, 0), 'w', 'gaze');
  }
  // ---- 小さな図書館: ノエル。2階に寝起きしている ----
  {
    const s = S(6, -46, 1),
      R = room(s, '図書館');
    timber(s, { w: 11, d: 10, h: 4, floors: 2, jetty: 1, infill: 'calcite', roof: ROOF.dark, seed: 10 });
    s.box(-4, 1, -8, 3, 3, -8, 'bookshelf');
    s.box(-4, 1, -7, -4, 3, -5, 'bookshelf');
    R.up(4, 1, -2, 'n', 5, { wood: 'dark_oak', open: 'w', rail: 'dark_oak_fence' });
    R.table(-1, 1, -5).table(0, 1, -5).table(1, 1, -5);
    s.set(-1, 2, -5, P('candle', { candles: 1, lit: true }));
    R.seat('library_desk', 0, 1, -6, 's', 'write', 'pen').spot('library_shelf', 2, 1, -7, 'n', 'read', 'book');
    R.spot('cat_library', 2, 1, -5, 'w', '', '', { pose: 3, on: 'floor' });
    // 読む人の机
    R.table(-2, 1, -2);
    R.seat('library_read1', -3, 1, -2, 'e', 'read', 'book').seat('library_read2', -1, 1, -2, 'w', 'read', 'book');
    s.set(2, 1, -3, 'lectern');
    R.bed('library_bed', -3, 6, -7, 'n', 12);
    s.box(-1, 6, -8, 2, 7, -8, 'bookshelf').box(-4, 6, -4, -4, 7, -5, 'bookshelf');
    s.set(-2, 6, -8, 'bookshelf').set(1, 6, -1, 'bookshelf').set(0, 6, -1, 'chiseled_bookshelf');
    s.box(-2, 6, -3, 1, 6, -5, 'green_carpet');
    s.wallSign(-1, 4, 1, 's', '§l小さな図書館');
  }
  // ---- パン屋: 焼くのはマルタ。2階に、夫のバルト、息子のトト、父のヨハンと寝る ----
  {
    const s = S(-27, -6, 0),
      R = room(s, 'パン屋');
    timber(s, { w: 9, d: 9, floors: 2, jetty: 1, infill: 'white_terracotta', roof: ROOF.brick, chimney: 1, seed: 21 });
    s.card(0, 1, -7, 'lit_smoker', 's').card(1, 1, -7, 'lit_smoker', 's').card(0, 2, -7, 'smoker', 's');
    R.table(0, 1, -4).table(1, 1, -4);
    s.set(1, 2, -4, 'cake');
    R.spot('bakery_knead', 0, 1, -5, 's', 'knead');
    for (const z of [-2, -3]) R.shelf(3, 1, z, 'w', 'birch').shelf(3, 2, z, 'w', 'birch');
    s.barrel(3, 1, -5).barrel(3, 1, -4).barrel(3, 2, -5);
    R.spot('bakery_shop', 2, 1, -2, 's');
    R.up(-3, 1, -2, 'n', 5, { open: 'e' });
    // 4人分のベッドが、東の壁ぞいに並ぶ
    R.bed('home_balt', 2, 6, 0, 'e', 14).bed('home_marta', 2, 6, -2, 'e', 14);
    R.bed('home_toto', 2, 6, -4, 'e', 4).bed('home_johan', 2, 6, -6, 'e', 8);
    s.barrel(1, 6, -7).set(1, 7, -7, P('candle', { candles: 1, lit: true }));
    s.box(-1, 6, -2, 0, 6, -5, 'orange_carpet');
    R.ground('home_floor', 0, 6, -3, 'w', 'play').spot('home_window', 0, 6, 0, 's', 'stretch');
    s.wallSign(-1, 4, 1, 's', '§lパン屋\n§rマルタ');
    R.spot('bakery_front', 2, 1, 2, 's', 'eat', 'bread');
    s.barrel(3, 1, 1).set(3, 2, 1, 'cake');
  }
  // ---- 守備隊の宿舎: 隊長のバルトのほかは、みんなここに住む。昼の番と夜の番は、同じ寝台を代わるがわる使う ----
  {
    const s = S(-42, -7, 0),
      R = room(s, '守備隊の宿舎');
    timber(s, {
      w: 9,
      d: 9,
      floors: 2,
      jetty: 1,
      infill: 'light_gray_terracotta',
      roof: ROOF.dark,
      frame: 'spruce_log',
      seed: 22,
    });
    R.up(-3, 1, -2, 'n', 5, { open: 'e' });
    R.table(1, 1, -4).table(1, 1, -5);
    R.seat('mess_a', 0, 1, -4, 'e', 'eat', 'bread').seat('mess_b', 2, 1, -4, 'w', 'drink', 'mug');
    R.seat('mess_c', 0, 1, -5, 'e', 'eat', 'bread').seat('mess_d', 2, 1, -5, 'w', 'eat', 'bread');
    s.set(1, 2, -5, P('candle', { candles: 2, lit: true }));
    s.set(3, 1, -7, 'grindstone').barrel(2, 1, -7, 's').barrel(1, 1, -7, 's').barrel(1, 2, -7, 's');
    s.card(0, 1, -7, 'lit_smoker', 's');
    R.spot('mess_grind', 3, 1, -6, 'n', 'grind', 'sword');
    R.bed('guard_bed_n', 2, 6, 0, 'e', 7).bed('guard_bed_e', 2, 6, -2, 'e', 7);
    R.bed('guard_bed_w', 2, 6, -4, 'e', 7).bed('guard_bed_s', 2, 6, -6, 'e', 7);
    s.barrel(0, 6, -7)
      .barrel(1, 6, -7)
      .set(0, 7, -7, P('candle', { candles: 0, lit: true }));
    s.wallSign(-1, 4, 1, 's', '§l守備隊の宿舎');
  }
  // ---- 灯守の家: 長く空き家だった。遊ぶ人が休める ----
  {
    const s = S(-24, 6, 2),
      R = room(s, '灯守の家');
    timber(s, { w: 9, d: 9, floors: 2, jetty: 1, infill: 'calcite', roof: ROOF.slate, chimney: -1, seed: 23 });
    R.up(3, 1, -2, 'n', 5, { open: 'w' });
    R.table(0, 1, -4).table(-1, 1, -4);
    R.chair(0, 1, -3, 'n').chair(-1, 1, -5, 's');
    s.barrel(-3, 1, -3).barrel(-3, 1, -2);
    R.shelf(0, 2, -7, 's').shelf(1, 2, -7, 's');
    s.card(0, 1, -7, 'smoker', 's').set(1, 1, -7, 'crafting_table');
    R.bed(null, -2, 6, -2, 'w', 4);
    s.barrel(-3, 6, -1).set(-1, 6, -7, 'bookshelf').set(-3, 6, -7, 'bookshelf');
    s.box(-1, 6, -3, 1, 6, -4, 'yellow_carpet');
    s.wallSign(-1, 4, 1, 's', '§l灯守の家');
    MD.home = { door: s.pt(0, 1, 2), bed: { ...s.pt(-1, 6, -2), yaw: s.yaw('s') } };
    // 頼みごとを終えるたびに、お礼の品が増える
    turn(MD, 'gift_toto', s, 2, 6, -1, 'slime');
    turn(MD, 'gift_rob', s, -3, 2, -2, 'hay_block');
    turn(MD, 'gift_hanna', s, 0, 2, -4, 'cake');
    turn(MD, 'gift_gand', s, 2, 1, -7, P('anvil', { cardinal: 'east' }));
    turn(MD, 'gift_noel', s, -3, 7, -7, 'bookshelf');
    turn(MD, 'gift_popo', s, -3, 2, -3, 'decorated_pot');
    turn(MD, 'gift_mei', s, -1, 2, -4, P('white_candle', { candles: 2, lit: true }));
    turn(MD, 'gift_igna', s, -3, 7, -1, 'magma');
    turn(MD, 'gift_yuki', s, 2, 6, 0, 'snow');
    turn(MD, 'gift_salim', s, -1, 7, -7, 'waxed_copper_lantern');
  }
  // ---- 農夫の家: ロブと、娘のメイ ----
  {
    const s = S(-41, 7, 2),
      R = room(s, 'ロブとメイの家');
    timber(s, {
      w: 11,
      d: 9,
      infill: 'birch_planks',
      frame: 'oak_log',
      roof: ROOF.spruce,
      chimney: 1,
      seed: 24,
    });
    R.bed('rob_bed', -4, 1, -6, 'n', 12).bed('mei_bed', -2, 1, -6, 'n', 6);
    s.set(-3, 1, -7, 'spruce_planks').set(-3, 2, -7, P('candle', { candles: 1, lit: true }));
    R.table(0, 1, -3).table(1, 1, -3);
    R.chair(0, 1, -4, 's').seat('mei_table', 1, 1, -4, 's', 'draw', 'brush');
    R.seat('rob_fire', 3, 1, -4, 'n', 'mend', 'cloth');
    s.barrel(4, 1, -1).barrel(4, 1, -2).set(4, 2, -1, 'pumpkin');
    s.set(-4, 1, -1, 'hay_block').set(-4, 2, -1, 'hay_block').set(-3, 1, -1, 'hay_block');
    s.card(1, 1, -7, 'lit_smoker', 's');
    // メイの描いた絵。何色が朝の色なのか、まだ決めかねている
    s.banner(-1, 3, -7, 's', 0, [
      ['gru', 14],
      ['mc', 4],
    ]);
    s.banner(0, 3, -7, 's', 11, [
      ['gru', 1],
      ['mc', 0],
    ]);
    s.wallSign(-1, 4, 1, 's', '§lロブとメイ');
    R.spot('rob_door', 2, 1, 2, 's', 'stretch');
  }
  // ---- 点灯夫テオの家 ----
  {
    const s = S(6, 45, 1),
      R = room(s, 'テオの家');
    timber(s, { w: 9, d: 9, infill: 'white_terracotta', roof: ROOF.slate, chimney: 1, seed: 25 });
    R.bed('teo_bed', -2, 1, -6, 'n', 4);
    s.barrel(-3, 1, -7)
      .set(-1, 1, -7, 'barrel')
      .set(-1, 2, -7, P('candle', { candles: 0, lit: true }));
    s.set(3, 1, -2, 'crafting_table').set(3, 1, -3, 'spruce_planks').lantern(3, 2, -3);
    s.lantern(3, 2, -2, false, 'waxed_copper_lantern').barrel(3, 1, -4);
    R.spot('teo_bench', 2, 1, -3, 'e', 'mend', 'oilcan').seat('teo_fire', 2, 1, -4, 'n', 'drink', 'mug');
    s.wallSign(-1, 4, 1, 's', '§l点灯夫 テオ');
    s.barrel(3, 1, 1).lantern(3, 2, 1);
  }
  // ---- リゼとポポの家。半分は片づき、半分は散らかっている ----
  {
    const s = S(-6, 45, 3),
      R = room(s, 'リゼとポポの家');
    timber(s, { w: 9, d: 9, floors: 2, jetty: 1, infill: 'yellow_terracotta', roof: ROOF.dark, seed: 26 });
    R.up(-3, 1, -2, 'n', 5, { open: 'e' });
    R.table(1, 1, -4);
    R.seat('lize_table', 0, 1, -4, 'e', 'mend', 'cloth').seat('popo_table', 2, 1, -4, 'w', 'write', 'pen');
    s.set(1, 2, -4, P('candle', { candles: 1, lit: true }));
    s.card(0, 1, -7, 'lit_smoker', 's').barrel(1, 1, -7, 's').barrel(2, 1, -7, 's');
    R.shelf(1, 2, -7, 's');
    // 2階: 手前がリゼ、奥がポポ
    R.bed('lize_bed', 2, 6, 0, 'e', 9).bed('popo_bed', 2, 6, -5, 'e', 5);
    s.box(0, 6, -1, 1, 6, -2, 'light_blue_carpet').barrel(3, 6, -2);
    s.set(3, 7, -2, P('candle', { candles: 0, lit: true }));
    s.barrel(3, 6, -7).barrel(3, 7, -7).barrel(1, 6, -7).barrel(0, 6, -6).barrel(0, 7, -6);
    s.set(1, 7, -7, 'decorated_pot').set(2, 6, -7, 'decorated_pot').set(1, 6, -4, 'orange_carpet');
    R.spot('popo_stretch', -1, 6, -4, 'e', 'stretch').spot('lize_tidy', 0, 6, 0, 's', 'gaze');
    s.wallSign(-1, 4, 1, 's', '§lリゼとポポ');
  }
  // ---- ガンドの家 ----
  {
    const s = S(24, 27, 0),
      R = room(s, 'ガンドの家');
    timber(s, {
      w: 9,
      d: 8,
      infill: 'calcite',
      roof: ROOF.spruce,
      frame: 'spruce_log',
      chimney: -1,
      seed: 27,
    });
    R.bed('gand_bed', 2, 1, -5, 'n', 12);
    R.seat('gand_fire', -2, 1, -3, 'n', 'drink', 'mug');
    s.barrel(-3, 1, -3).set(-3, 2, -3, P('candle', { candles: 0, lit: true }));
    s.barrel(3, 1, -2).barrel(3, 1, -1).barrel(3, 2, -1);
    R.table(1, 1, -2).chair(0, 1, -2, 'e');
    s.box(-1, 1, -4, 0, 1, -4, 'gray_carpet');
    s.wallSign(-1, 4, 1, 's', '§lガンド');
  }
  // ---- ミナの家。兄のベッドは、整えたまま空けてある ----
  {
    const s = S(28, -29, 2),
      R = room(s, 'ミナの家');
    timber(s, { w: 9, d: 9, infill: 'white_terracotta', roof: ROOF.teal, seed: 28 });
    R.bed('mina_bed', -2, 1, -6, 'n', 5).bed('leo_bed', 2, 1, -6, 'n', 3);
    s.set(-3, 1, -7, 'spruce_planks').set(-3, 2, -7, P('candle', { candles: 0, lit: true }));
    s.set(3, 1, -7, 'spruce_planks').set(3, 2, -7, P('light_blue_candle', { candles: 0, lit: true }));
    R.table(0, 1, -3).table(1, 1, -3);
    R.seat('mina_chair', 0, 1, -4, 's', 'write', 'pen').seat('leo_chair', 1, 1, -4, 's', 'drink', 'mug');
    s.card(-1, 1, -7, 'lit_smoker', 's').set(3, 1, -2, 'cartography_table').barrel(3, 1, -1);
    R.shelf(-1, 2, -7, 's');
    s.box(-1, 1, -5, 1, 1, -5, 'pink_carpet');
    s.wallSign(-1, 4, 1, 's', '§lレオとミナ');
    R.spot('mina_flower', 3, 1, 2, 'n', 'pour', 'can');
  }
}

// 星のかけらの置き場所: 気になって寄り道した先・のぼった先・のぞいた先に、1つずつ置く。目印や足場も、ここで作る
//   名前と手がかりは src/scripts/data/stars.js の表。頼みごとを終えるまで見えないかけらの場所にも、先に行った人が見る物を置いておく
//   どこも、歩く・とぶ・泳ぐ・のぼるだけで行けて、歩いて帰れること(audit.mjs が調べる)
import { P, AIR } from './lib/world.mjs';
import { Site, MIX } from './kit.mjs';
import { hash3 } from './lib/noise.mjs';
import { CAMPS, CAPE, LAKE, SEA, TOWN } from './layout.mjs';
import { pour } from './flow.mjs';
import { turn } from './rooms.mjs';
import { STARS } from '../src/scripts/data/stars.js';

const ROCK = [
    ['stone', 5],
    ['andesite', 2],
    ['cobblestone', 2],
    ['tuff', 1],
  ],
  WET = [
    ['mossy_cobblestone', 4],
    ['stone', 3],
    ['cobblestone', 2],
    ['moss_block', 1],
  ],
  FROST = [
    ['snow', 5],
    ['packed_ice', 1],
    ['stone', 2],
  ],
  SIDES = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 0, 1],
    [0, 0, -1],
    [0, 1, 0],
    [0, -1, 0],
  ];
const leaves = P('dark_oak_leaves', { persistent_bit: true });

export function buildStars(w, T, MD) {
  const hi = (x, z) => T.hi(x, z),
    site = (x, y, z, rot = 0) => new Site(w, x, y, z, rot),
    here = site(0, 0, 0),
    solid = (x, y, z) => w.info(x, y, z).solid,
    // 上から見て、はじめにふさがっている面の、1つ上
    top = (x, z, from) => {
      while (!solid(x, from, z)) from--;
      return from + 1;
    };
  /** 岩をくりぬく。cells=空けるマス [x,y,z]。まわりの土や砂を rock に変えて、くずれた切り口を見せない */
  const carve = (cells, rock) => {
    for (const c of cells) w.set(...c, AIR);
    for (const [x, y, z] of cells)
      for (const [a, b, c] of SIDES) {
        const i = w.info(x + a, y + b, z + c);
        if (i.solid && i.full) here.set(x + a, y + b, z + c, rock);
        // 切り口の上に残った草花は、支えをなくす
        else if (b > 0 && !i.air && !i.liquid) w.set(x + a, y + b, z + c, AIR);
      }
  };
  /** 山守の赤い旗 */
  const flag = (x, z) => {
    let y = 185;
    while (!w.info(x, y, z).full) y--;
    site(x, y, z).flagpole(0, 1, 0, 's', 1); // 旗は、雪の層の上には立たない
  };
  const at = {
    tower: () => [-13, TOWN.y + 22, -48], // 屋上。ルナが空を見る所の、灯をはさんだ反対側
    wall: () => [-40, TOWN.y + 13, 40],
    pyramid: () => [-156, 67 + 23, 156],
    // ---- 道具屋の裏。荷ほどきの終わらない箱が、軒の高さまで積んである ----
    roof() {
      const s = site(6, TOWN.y, 25, 1);
      for (const [x, n] of [
        [-4, 1],
        [-3, 2],
        [-2, 3],
      ])
        for (let y = 1; y <= n; y++) s.barrel(x, y, -10, y < n ? 'n' : 'u'); // 軒は z=-9 まで出ている
      const [x, , z] = s.at(0, 0, -4);
      return [x, top(x, z, TOWN.y + 20), z];
    },
    // ---- ひみつ基地と鐘楼は、もとからある部屋に置く ----
    base: () => site(37, TOWN.y, 25, 2).at(1, 2, -3),
    bell: () => site(25, TOWN.y, -12).at(-1, 15, -1),
    // ---- まるい湖: まん中に、頭だけ出した岩 ----
    pond() {
      const { x, z } = LAKE;
      for (let a = -3; a <= 3; a++)
        for (let b = -3; b <= 3; b++) {
          const h = SEA - Math.round(Math.hypot(a, b) * 1.9 + hash3(x + a, 77, z + b) * 1.2 * +!!(a || b));
          for (let y = hi(x + a, z + b); y <= h; y++) here.set(x + a, y, z + b, WET);
        }
      for (const [a, b] of [
        [2, 1],
        [-1, 2],
        [-3, -1],
        [1, -3],
        [4, -2],
        [-2, 4],
      ])
        w.set(x + a, SEA + 1, z + b, P('waterlily'));
      return [x, SEA + 1, z];
    },
    // ---- 北の橋の下: 橋脚のかげの石だたみ。旅人が雨をしのいだあと ----
    bridge() {
      for (const [x, z] of [
        [0, -97],
        [1, -96],
        [2, -96],
        [2, -95],
        [3, -95],
        [4, -95],
      ])
        for (let y = hi(x, z); y <= SEA; y++) here.set(x, y, z, y < SEA ? MIX.brick : MIX.oldBrick);
      here.set(1, SEA + 1, -96, 'white_carpet').set(4, SEA + 1, -95, P('candle', { candles: 1, lit: true }));
      let y = SEA + 4;
      while (!solid(3, y, -94)) y++;
      here.hang(3, y - 1, -94, 1);
      return [2, SEA + 1, -95];
    },
    // ---- 岬のがけの下: 波のけずったほら穴。こわれた小舟が、奥まで流れ着いている ----
    cove() {
      const x0 = CAPE.x,
        cells = [];
      for (let z = CAPE.z - 15; z <= CAPE.z - 5; z++) {
        const deep = CAPE.z - 9 - z, // 0より小さいと奥の部屋
          r = deep > 0 ? 1 : 2.4 - Math.abs(z - CAPE.z + 7) * 0.4;
        for (let x = x0 - 3; x <= x0 + 3; x++)
          for (let y = SEA + 1; y <= SEA + 3; y++)
            if (Math.abs(x - x0) <= r + (hash3(x, y, z) < 0.35 && y < SEA + 3 ? 1 : 0)) cells.push([x, y, z]);
      }
      carve(cells, WET);
      // 水ぎわから、浅いみぞが奥まで続く。底の明かりが、水ごしにもれる
      for (let z = CAPE.z - 15; z <= CAPE.z - 8; z++) {
        here.set(x0 + 1, SEA - 1, z, z === CAPE.z - 8 || z === CAPE.z - 12 ? 'sea_lantern' : WET);
        w.set(x0 + 1, SEA, z, P('water'));
      }
      const s = site(x0 - 1, SEA, CAPE.z - 7);
      for (const b of [-1, 0]) s.slab(0, 1, b, 'spruce_slab').trap(-1, 1, b, 'spruce_trapdoor', 'e');
      s.barrel(-1, 1, 1, 's');
      return [x0, SEA + 1, CAPE.z - 5];
    },
    // ---- 桟橋の沖の小島: ゲンが、だれにも教えない釣り座 ----
    islet() {
      const X = 25,
        Z = 253;
      for (let a = -16; a <= 16; a++)
        for (let b = -16; b <= 16; b++) {
          const d = Math.hypot(a, b * 1.15) + (hash3(X + a, 71, Z + b) - 0.5) * 0.9,
            y = Math.min(SEA, Math.round(SEA - (d - 3.6) * 1.7));
          for (let k = hi(X + a, Z + b); k <= y; k++)
            here.set(X + a, k, Z + b, k < y - 1 ? ROCK : y < SEA ? 'gravel' : 'sand');
        }
      const s = site(X, SEA, Z);
      s.set(-1, 0, -1, 'grass_block').set(0, 0, -1, 'grass_block').set(0, 0, 0, 'grass_block');
      s.set(-1, 1, -1, 'short_grass').set(-2, 1, 0, 'short_dry_grass');
      s.stair(1, 1, 1, 'spruce_stairs', 'n').barrel(2, 1, 0, 'w');
      s.box(-2, 1, 1, -2, 2, 1, 'spruce_fence').lantern(-2, 3, 1);
      s.sign(-1, 1, 2, 'n', '§lここは\n俺の席だ\n§rゲン');
      return [X, SEA + 1, Z - 1];
    },
    // ---- 大樹の裏: 根と根のあいだの、水ぎわの苔 ----
    tree() {
      for (const [x, z] of [
        [-201, -163],
        [-201, -164],
        [-202, -163],
        [-202, -164],
        [-202, -165],
        [-203, -164],
      ])
        for (let y = SEA; !w.info(x, y, z).full; y--) w.set(x, y, z, P(y === SEA ? 'moss_block' : 'dirt_with_roots'));
      here.set(-201, SEA + 1, -163, 'fern').set(-202, SEA + 1, -165, 'moss_carpet');
      here.set(-200, SEA + 4, -164, 'shroomlight').set(-201, SEA + 1, -166, 'shroomlight');
      return [-202, SEA + 1, -164];
    },
    // ---- 森の見張り台: 大樹へ向かう道のわき。のぼると、森がひと目で見わたせる ----
    perch() {
      const x = -156,
        z = -98,
        s = site(x, Math.max(hi(x, z), hi(x + 1, z), hi(x, z + 1), hi(x + 1, z + 1)), z),
        H = 17;
      for (let a = -4; a <= 5; a++)
        for (let b = -4; b <= 5; b++) for (let y = 1; y <= H + 9; y++) if (!s.isAir(a, y, b)) s.set(a, y, b, AIR);
      s.footing(0, 0, 1, 1, 0, 'dark_oak_wood').box(0, 1, 0, 1, H + 5, 1, 'dark_oak_wood');
      // 根もとの張り出し
      for (const [a, b] of [
        [-1, 0],
        [2, 1],
        [1, -1],
        [0, -1],
      ])
        s.footing(a, b, a, b, 0, 'dark_oak_wood').box(a, 1, b, a, 1 + ((a + b) & 1), b, 'dark_oak_wood');
      // 台と、下からの支え
      for (let a = -3; a <= 4; a++)
        for (let b = -3; b <= 4; b++) {
          const rim = a === -3 || a === 4 || b === -3 || b === 4;
          if (s.isAir(a, H, b)) s.set(a, H, b, rim ? 'stripped_spruce_wood' : 'spruce_planks');
          if (rim) s.set(a, H + 1, b, 'spruce_fence');
        }
      for (const [a, b] of [
        [-1, 0],
        [-2, 0],
        [2, 1],
        [3, 1],
        [0, -1],
        [0, -2],
        [1, 3],
        [1, 2],
      ])
        s.set(a, H - 1, b, 'dark_oak_wood');
      for (const [a, b] of [
        [-1, 0],
        [2, 1],
        [0, -1],
        [1, 2],
      ])
        s.set(a, H - 2, b, 'dark_oak_wood');
      for (let y = 1; y <= H; y++) s.ladder(0, y, 2, 'n');
      for (const [a, b] of [
        [-3, -3],
        [4, -3],
        [-3, 4],
        [4, 4],
      ])
        s.set(a, H + 2, b, 'spruce_fence').lantern(a, H + 3, b);
      s.stair(-2, H + 1, -1, 'spruce_stairs', 'e')
        .barrel(-2, H + 1, 1, 'e')
        .set(-2, H + 2, 1, 'white_carpet');
      s.sign(-1, 1, 3, 's', '§l森の見張り台\n§rのぼる時は\n下を見ないこと', 'dark_oak');
      // こずえ
      for (let a = -4; a <= 5; a++)
        for (let b = -4; b <= 5; b++)
          for (let y = H + 4; y <= H + 9; y++) {
            const d = Math.hypot(a - 0.5, (y - H - 6) * 1.5, b - 0.5) + hash3(x + a, y, z + b) * 1.3;
            if (d < 4.9) s.put(a, y, b, leaves);
          }
      return s.at(3, H + 1, -2);
    },
    // ---- 赤い岩山のてっぺん: 遠くからも見える、1本の枯れ木 ----
    mesa() {
      const x = -178,
        z = 111,
        s = site(x, hi(x, z), z);
      s.clear(-4, 1, -4, 4, 12, 4);
      // 風に押されて、東へかしいだ幹と、葉のない枝
      for (const [a, y0, y1, b] of [
        [0, 1, 4, 0],
        [1, 4, 6, 0],
        [2, 6, 8, 0],
        [3, 8, 9, 1],
        [2, 8, 9, -1],
        [-1, 4, 5, 1],
        [-2, 5, 7, 1],
        [0, 6, 6, 0],
        [0, 6, 7, -1],
        [-1, 7, 8, -1],
      ])
        s.box(a, y0, b, a, y1, b, 'stripped_pale_oak_wood');
      s.set(0, 6, 0, AIR).set(1, 6, -1, 'stripped_pale_oak_wood');
      s.set(0, 1, 1, 'stripped_pale_oak_wood').set(-1, 1, 0, 'stripped_pale_oak_wood').set(1, 1, -1, 'deadbush');
      const p = [x + 1, 0, z + 2];
      return [p[0], top(p[0], p[2], hi(x, z) + 3), p[2]];
    },
    // ---- 砂に埋もれた荷車: 砂サソリに襲われた、道具屋の荷 ----
    cart() {
      const X = -137,
        Z = 67,
        s = site(X, hi(X, Z), Z);
      // 風下にたまった砂
      for (let a = -5; a <= 4; a++)
        for (let b = -4; b <= 4; b++) {
          const h = 2.7 - Math.hypot((a + 1.5) * 0.75, b) + (hash3(X + a, 91, Z + b) - 0.5) * 0.6,
            g = hi(X + a, Z + b) - s.oy;
          for (let y = 1; y <= Math.round(h); y++) if (y > g) s.set(a, y, b, 'sand');
        }
      // 荷台は、うしろが砂の中。車輪は片方だけ見えている
      for (const a of [0, 1, 2]) {
        s.slab(a, 1, 0, 'spruce_slab', true).slab(a, 1, 1, 'spruce_slab', true);
        if (a) s.trap(a, 1, 2, 'dark_oak_trapdoor', 'n');
      }
      s.set(3, 1, 0, P('spruce_fence')).set(0, 2, 1, 'sand').set(2, 2, 1, 'green_carpet');
      for (const [a, b] of [
        [4, 3],
        [-3, 3],
        [4, -2],
      ])
        s.footing(a, b, a, b, 0, 'sand');
      s.barrel(0, 2, 0).barrel(1, 2, 0, 'e').set(1, 3, 0, 'green_carpet');
      s.barrel(4, 1, 3, 's').set(-3, 1, 3, 'decorated_pot');
      // 頼みごとを終えると、荷物はポポのもとへ戻り、荷車だけが残る
      for (const c of [
        [1, 3, 0],
        [1, 2, 0],
        [0, 2, 0],
        [4, 1, 3],
        [-3, 1, 3],
      ])
        turn(MD, 'gift_popo', s, ...c, 'air');
      s.sign(4, 1, -2, 'e', '§l道具屋 ポポ\n§r大切な荷物\nさわらないでね', 'oak');
      return s.at(2, 2, 0);
    },
    // ---- 川の源: 岩の割れ目から水が落ちる。滝の裏に、小さなほら穴 ----
    fall() {
      const X = 92,
        lip = SEA + 18, // 落ち口の水面
        wall = -168, // 滝の裏の岩の面
        cells = [],
        pool = [];
      for (let x = X - 9; x <= X + 9; x++)
        for (let z = wall + 1; z <= -153; z++) {
          const d = Math.hypot((x - X) / 6.6, (z + 160) / 7.6) + (hash3(x >> 1, 5, z >> 1) - 0.5) * 0.16;
          if (d > 1 && !(Math.abs(x - X) <= 3 && z < -160)) continue;
          for (let y = SEA + 1; y <= hi(x, z) + 6; y++) cells.push([x, y, z]);
          pool.push([x, z, d]);
        }
      // 落ち口の上: 水の湧く割れ目
      for (let x = X - 2; x <= X + 2; x++)
        for (let z = wall - 3; z <= wall; z++)
          if (z >= wall - 1 || Math.abs(x - X) < 2)
            for (let y = lip; y <= (z >= wall - 1 ? hi(x, z) + 4 : lip + 3); y++) cells.push([x, y, z]);
      // 滝の裏
      for (let x = X - 4; x <= X + 4; x++)
        for (let z = wall - 8; z <= wall; z++)
          for (let y = SEA + 1; y <= SEA + 4; y++)
            if (
              z >= wall - 1
                ? Math.abs(x - X) <= 1 && y <= SEA + 3
                : Math.hypot((x - X) / 3.7, (z - wall + 4.6) / 3.3, (y - SEA - 1) / 4.4) < 1
            )
              cells.push([x, y, z]);
      carve(cells, ROCK);
      for (const [x, z, d] of pool) {
        const deep = Math.min(hi(x, z), SEA - 1 - Math.round(3 * (1 - Math.min(d, 1))));
        for (let y = deep + 1; y <= SEA; y++) w.set(x, y, z, P('water'));
        for (let y = deep; y > deep - 2; y--) here.set(x, y, z, y === deep && d < 0.8 ? 'gravel' : ROCK);
      }
      const springs = [];
      for (let x = X - 2; x <= X + 2; x++)
        for (let z = wall - 3; z <= wall; z++)
          if (z >= wall - 1 || Math.abs(x - X) < 2) {
            here.set(x, lip - 1, z, ROCK);
            w.set(x, lip, z, P('water'));
            springs.push([x, lip, z]);
          }
      pour(w, springs);
      // 奥の部屋の床と、こけの明かり
      for (let x = X - 4; x <= X + 4; x++)
        for (let z = wall - 8; z <= wall; z++)
          if (w.isAir(x, SEA + 1, z)) here.set(x, SEA, z, z > wall - 3 ? WET : 'moss_block');
      here.set(X - 3, SEA + 1, wall - 5, 'shroomlight').set(X + 2, SEA + 1, wall - 3, 'fern');
      return [X, SEA + 1, wall - 6];
    },
    // ---- 雪山のてっぺん: 山小屋から、山守の赤い旗をたどってのぼる ----
    peak() {
      let best = [0, 0, 0];
      for (let x = 146; x <= 160; x++)
        for (let z = -176; z <= -164; z++) if (hi(x, z) > best[1]) best = [x, hi(x, z), z];
      for (const [x, z] of [
        [150, -93],
        [160, -101],
        [171, -107],
        [178, -112],
        [185, -125],
        [181, -133],
        [172, -141],
        [171, -152],
        [160, -157],
        [152, -162],
      ])
        flag(x, z);
      const c = CAMPS.snow;
      site(c.x, c.y, c.z).sign(9, 1, -7, 's', '§l雪山の頂へ\n§r赤い旗を\nたどること\n山守', 'spruce');
      const [x, y, z] = best,
        s = site(x, y, z);
      s.clear(-1, 1, -1, 1, 4, 1);
      s.set(0, 1, 0, 'cobblestone').set(0, 2, 0, 'cobblestone_wall').flagpole(0, 3, 0, 's', 1);
      for (const [a, b] of [
        [1, 0],
        [0, 1],
        [-1, 0],
      ])
        s.footing(a, b, a, b, 0, 'cobblestone').set(a, 1, b, a > 0 ? 'cobblestone_slab' : 'andesite_slab');
      s.footing(0, -1, 0, -1, 0, 'snow');
      return s.at(0, 1, -1);
    },
    // ---- 雪の洞: 仲間が、入り口を雪でふさいで、イエティから隠れていた。頼みごとを終えると開く ----
    cave() {
      const X = 181,
        Y = 116, // 床
        Z = -123,
        cells = [];
      for (let a = -4; a <= 4; a++)
        for (let b = -4; b <= 4; b++)
          for (let y = 1; y <= 4; y++)
            if (Math.hypot(a / 3.7, b / 3.7, (y - 1) / 4.3) < 1 - hash3(X + a, y, Z + b) * 0.12)
              cells.push([X + a, Y + y, Z + b]);
      for (let a = -1; a <= 1; a++)
        for (let z = Z + 3; z <= Z + 7; z++) for (let y = 1; y <= 3; y++) cells.push([X + a, Y + y, z]);
      carve(cells, FROST);
      const s = site(X, Y, Z);
      for (let a = -1; a <= 1; a++) {
        s.footing(a, 3, a, 7, 0, 'snow');
        for (let y = 1; y <= 3; y++) {
          s.set(a, y, 4, 'snow');
          turn(MD, 'gift_yuki', s, a, y, 4, 'air');
        }
      }
      // 肩を寄せて眠ったあとと、レオの話し相手だった鍋
      s.set(-2, 1, 0, 'cauldron').barrel(-2, 1, -1, 'e').lantern(-2, 2, -1);
      s.set(2, 1, 0, 'white_carpet')
        .set(2, 1, -1, 'white_carpet')
        .set(-1, 1, 2, 'gray_carpet')
        .set(1, 1, 2, 'gray_carpet');
      // 入り口のわきの旗は、外から見つけてもらうための目印
      const [x, , z] = s.at(3, 0, 7);
      flag(x, z);
      return s.at(0, 1, -2);
    },
    // ---- 火口のふち: 溶岩の川の湧き口の上に、観測所が張り出した足場 ----
    crater() {
      const s = site(155, 120, 137),
        base = 'polished_blackstone_bricks';
      for (let a = -2; a <= 1; a++) {
        s.clear(a, 1, -2, a, 4, 2).footing(a, 0, a, 0, 0, base);
        for (const b of [1, 2]) s.set(a, 0, b, base);
        s.footing(a, -1, a, -1, -1, MIX.dark).stair(a, 0, -1, 'polished_blackstone_brick_stairs', 's');
        s.footing(a, -2, a, -2, -2, MIX.dark).stair(a, -1, -2, 'polished_blackstone_brick_stairs', 's');
        s.set(a, 1, 2, 'polished_blackstone_wall');
      }
      // 張り出しを、下から支える
      for (const a of [-2, 1]) s.box(a, -1, 1, a, -1, 2, base).set(a, -2, 1, base);
      for (const a of [-3, 2])
        for (const b of [1, 2]) if (s.isAir(a, 1, b)) s.set(a, 0, b, base).set(a, 1, b, 'polished_blackstone_wall');
      s.barrel(-2, 1, 0).set(-2, 2, 0, 'lantern');
      s.sign(1, 1, 0, 'n', '§l火口の観測台\n§r身を乗り出すな\n特にわたし\nイグナ', 'crimson');
      return s.at(0, 1, 1);
    },
    // ---- 観測所の見晴らし台: 中のはしごで、てっぺんまでのぼれる ----
    dome() {
      const c = CAMPS.volcano,
        s = site(c.x - 5, c.y, c.z - 4);
      for (let y = 1; y <= 12; y++) s.ladder(3, y, 1, 'e');
      return s.at(0, 14, 0);
    },
  };
  MD.stars = STARS.map(({ id }) => {
    const [x, y, z] = at[id]();
    return { x: x + 0.5, y, z: z + 0.5 };
  });
  return MD.stars.length;
}

// 技で舞台に出てくる物(根・石柱・氷の柱など)の形と動き。並びと出方は src/scripts/data/scenery.js
//   出ているかどうかは、性質 aster:up だけで決まる。どこまで出たかは、画面の側で数える(サーバーから毎回送ると、動きがかくつくため)
import { Model, glow, MAT } from './model.mjs';
import { shade, blend, Canvas } from './canvas.mjs';
import { hash3 } from '../lib/noise.mjs';
import { M as FOES } from './enemies.mjs';
import './bosses.mjs';
import { SCENERY, LAVA, MAW } from '../../src/scripts/data/scenery.js';
export const M = {};
const KINDS = Object.keys(SCENERY);
/** 何も描かない所 */
const NONE = [0, 0, 0, 0];
/** どの形も、いちばん外の骨 stage を動かして出し入れする */
const make = (id, o, f) => {
  const m = new Model('sc_' + id, { tex: 64, ...o });
  m.bone('stage', [0, 0, 0]);
  f(m);
  M[m.id] = m.build();
};

// ---- 大樹の根 ----
const BARK = '#6a4a30',
  SAP = glow('#8dff7a');
/** 樹皮。ところどころに、樹液の光がすける */
const wood = (c, o) => {
  const v = hash3(o.u >> 1, 3, o.s + 40);
  return v < 0.07 && (o.v + o.s * 3) % 9 < 5 ? SAP : MAT.bark(c, o);
};
make('root', { w: 5, h: 6, off: 2, tex: 128 }, m => {
  m.bone('root', [0, 0, 0], 'stage')
    // 押し上げられた土
    .box([-9, -2, -8], [18, 4, 16], 'rock', '#5a4330', { rot: [0, 18, 0] })
    .box([-6.5, 0, -10], [6, 5, 6], 'rock', '#4c3828', { rot: [22, 12, -14] })
    .box([3, 0, 4], [7, 5, 6], 'rock', '#63492f', { rot: [-20, 30, 12] })
    .box([-5, 0, -5], [10, 17, 10], wood, BARK, { rot: [4, 0, -3] })
    .pair([-10, -1, -2], [4, 11, 4], 'bark', shade(BARK, 0.82), { rot: [0, 0, -32] })
    .box([-2, -1, 5], [4, 12, 4], 'bark', shade(BARK, 0.86), { rot: [-34, 0, 0] })
    .box([-5.6, 9, -5.6], [7, 4, 11], 'leaf', '#4f8a3a');
  m.bone('mid', [0, 15, 0], 'root', [-13, 0, 7])
    .box([-3.8, 14, -3.8], [7.6, 15, 7.6], wood, shade(BARK, 1.06))
    .box([2.6, 20, -1], [6, 2, 2], 'bark', shade(BARK, 0.9), { rot: [0, 0, 34] })
    .box([-7.6, 17, 0], [5, 2, 2], 'bark', shade(BARK, 0.9), { rot: [0, 0, -30] })
    .box([-4.4, 24, -4.4], [5, 3, 5], 'leaf', '#5d9a40');
  m.bone('tip', [0, 28, 0], 'mid', [24, 0, -12])
    .box([-2.6, 27, -2.6], [5.2, 11, 5.2], wood, shade(BARK, 1.12))
    .box([-1.6, 37, -1.6], [3.2, 9, 3.2], 'bark', shade(BARK, 1.2), { rot: [10, 0, 0], pivot: [0, 37, 0] })
    .box([-0.8, 45, -3], [1.6, 7, 1.6], 'bone', '#c9a878', { rot: [20, 0, 0], pivot: [0, 45, -2] });
});
/** 壁から伸びる根。長さ16マスで描き、向きの先へ引きのばして使う */
make('lance', { w: 72, h: 6, off: 1, tex: 256 }, m => {
  m.bone('root', [0, 0, 0], 'stage');
  let z = 0;
  const R = [
    [22, 50, 0, 19],
    [19, 48, 2, 17],
    [16, 46, -2, 18],
    [13, 44, 1.5, 16],
    [9, 42, -1, 17],
    [5, 34, 0.5, 16.5],
  ];
  R.forEach(([w, len, x, y], i) => {
    m.box([x - w / 2, y - w / 2, z - len], [w, w, len], wood, shade(BARK, 0.92 + i * 0.05), {
      rot: [0, 0, i * 17],
    });
    // 節のこぶと、横に出た細い根
    if (i < 5)
      m.box([x - w / 2 - 1, y - w / 2 - 1, z - len - 3], [w + 1, w + 1, 7], 'bark', shade(BARK, 0.8), {
        rot: [0, 0, i * 17 + 20],
      })
        .box([x + w / 2 - 2, y, z - len * 0.6], [9 - i, 2.4, 2.4], 'bark', shade(BARK, 0.9), { rot: [0, 34, 24] })
        .box([x - w / 2 - 7 + i, y - 3, z - len * 0.35], [9 - i, 2.4, 2.4], 'bark', shade(BARK, 0.86), {
          rot: [0, -30, -20],
        });
    if (i < 4) m.box([x - w / 2, y + w / 2 - 2, z - len * 0.75], [w * 0.7, 3, 12], 'leaf', '#4f8a3a');
    z -= len - 2;
  });
  m.box([-1, 15.5, z - 10], [2, 2, 14], 'bone', '#c9a878');
});

// ---- 砂の都 ----
const SAND = '#e2c07a',
  GOLD = '#e0b040',
  EYE = glow('#4ad8ff');
/** 砂の粒 */
const grain = (c, o) => shade(c, o.k * (0.86 + o.r * 0.22));
/** 石柱の面。金の文字が、縦に並んで光る */
const script = (c, o) => {
  if (o.f === 'up' || o.f === 'down') return grain(c, o);
  const x = o.u - Math.floor((o.w - 5) / 2),
    y = o.v % 8;
  if (o.u === 0 || o.u === o.w - 1) return shade('#b8924e', o.k * (0.92 + o.r * 0.1));
  return x >= 0 && x < 5 && y > 0 && y < 7 && hash3(Math.min(x, 4 - x), y, (o.v >> 3) + 3) < 0.5
    ? glow('#ffd86a')
    : MAT.rock(c, o);
};
// どの向きへも倒せるように、向きを決める骨(stage)・傾ける骨(hinge)・向きを戻す骨(root)を重ねる
make('obelisk', { w: 4, h: 7, off: 2.5, tex: 128 }, m => {
  m.bone('hinge', [0, 0, 0], 'stage')
    .bone('root', [0, 0, 0], 'hinge')
    .box([-11, -1, -11], [22, 3, 22], grain, '#cfa65e', { rot: [0, 45, 0] })
    .box([-10, 0, -10], [20, 5, 20], 'rock', '#c79f5c')
    .box([-8.4, 5, -8.4], [16.8, 2, 16.8], 'metal', GOLD)
    .box([-7, 7, -7], [14, 26, 14], script, '#d6b170')
    .box([-6, 33, -6], [12, 20, 12], script, '#dab778')
    .box([-6.8, 52, -6.8], [13.6, 2, 13.6], 'metal', GOLD)
    .box([-5, 54, -5], [10, 4, 10], 'metal', '#f0c85a')
    .box([-3.4, 58, -3.4], [6.8, 4, 6.8], 'metal', '#f6d470')
    .box([-1.8, 62, -1.8], [3.6, 4, 3.6], 'glow', '#fff0a8');
});
make('soldier', { w: 90, h: 6, off: 1.4, tex: 128 }, m => {
  m.bone('root', [0, 0, 0], 'stage')
    // 足は、まき上がる砂
    .box([-6, 0, -5], [12, 3, 12], grain, '#c9a25e', { rot: [0, 20, 0] })
    .box([-5, 2, -3], [10, 5, 9], grain, '#d3ad68', { rot: [0, 40, 0] })
    .box([-3.6, 6, -2], [7.2, 6, 6], grain, SAND, { rot: [10, 0, 0] });
  m.bone('body', [0, 11, 0], 'root', [16, 0, 0])
    .box([-4.6, 11, -2.6], [9.2, 11, 5.2], grain, SAND)
    .box([-5, 18, -3], [10, 4, 6], 'metal', '#c9992e')
    .box([-4.8, 11, -2.9], [9.6, 2, 5.8], 'metal', '#c9992e');
  m.bone('head', [0, 22, 0], 'body')
    .box([-3.6, 22, -4], [7.2, 7, 7.4], grain, shade(SAND, 0.94), {
      faces: { north: [['.......', '.......', '.EK.KE.', '.EE.EE.', '.......'], { E: EYE, K: '#6a4a26' }] },
    })
    .box([-1.6, 22, -8], [3.2, 3, 4], grain, shade(SAND, 0.86))
    .pair([-3.4, 28, -1], [2, 5, 2], grain, shade(SAND, 0.82));
  // 槍は前へかまえ、盾は横に持つ
  m.bone('arm_r', [-5, 20, 0], 'body')
    .box([-8, 16, -8], [3, 3, 11], grain, shade(SAND, 0.92))
    .box([-7.2, 16.8, -30], [1.4, 1.4, 38], 'bark', '#8a6a3a')
    .box([-8.2, 15.8, -38], [3.4, 3.4, 8], 'metal', '#f0d890');
  m.bone('arm_l', [5, 20, 0], 'body')
    .box([5, 12, -4], [3, 9, 3], grain, shade(SAND, 0.92))
    .box([7, 7, -8], [1.6, 15, 10], 'metal', '#c9992e');
});
make('vortex', { w: 14, h: 2, off: 0, tex: 256 }, m => {
  m.bone('whirl', [0, 0, 0], 'stage').box(
    [-32, 0.6, -32],
    [64, 0.2, 64],
    (c, o) => {
      if (o.f !== 'up' && o.f !== 'down') return NONE;
      const x = o.u - 31.5,
        y = o.v - 31.5,
        r = Math.hypot(x, y),
        a = Math.atan2(y, x) * 3 + r * 0.26;
      if (r > 30 + Math.sin(a) * 1.8) return NONE;
      const arm = Math.sin(a),
        edge = r > 24 && hash3(o.u, o.v, 8) < (r - 24) / 8;
      if (edge) return NONE;
      return shade(
        arm > 0.55 ? '#f0d694' : arm < -0.5 ? '#8a6230' : '#c79a54',
        (0.42 + (r / 30) * 0.6) * (0.92 + o.r * 0.14),
      );
    },
    SAND,
  );
});

/** 石棺のふた。王の仮面と、金の文字の帯 */
const mask = (c, o) => {
  if (o.f !== 'north') return grain(c, o);
  const x = Math.min(o.u, o.w - 1 - o.u),
    y = o.v;
  if (!x || !y || y === o.h - 1) return shade('#b8924e', o.k * (0.9 + o.r * 0.12));
  if (y < 18) {
    if (y > 3 && x > 4) {
      if (y === 9 && (x === 5 || x === 6)) return EYE;
      if (y === 8 && x > 4 && x < 8) return '#2a2030';
      return shade(y > 13 && x > 7 ? '#c08a30' : '#ecc65c', o.k * (0.94 + o.r * 0.1));
    }
    return shade(y % 3 ? '#2f56a8' : GOLD, o.k * (0.92 + o.r * 0.12));
  }
  if (y < 25) return shade((x + y) % 5 < 2 ? '#2f56a8' : '#dfae44', o.k * (0.92 + o.r * 0.12));
  return x > 5 ? script(c, { ...o, u: o.u - 6, w: o.w - 12 }) : y % 6 ? grain(c, o) : shade(GOLD, o.k);
};
make('coffin', { w: 4, h: 5, off: 1.5, tex: 128 }, m => {
  m.bone('root', [0, 0, 0], 'stage')
    .box([-12, -2, -9], [24, 4, 18], grain, '#cfa65e')
    .box(
      [-9, 2, 4],
      [18, 40, 3],
      (c, o) => (o.f === 'north' ? shade('#1d1512', 0.8 + o.r * 0.5) : grain(c, o)),
      '#c79f5c',
    )
    .pair([-9, 2, -5], [3, 40, 9], grain, '#bd9450')
    .box([-9, 42, -5], [18, 3, 12], 'metal', GOLD);
  m.bone('lid', [-9, 2, -5], 'root').box([-9, 2, -8], [18, 40, 3], mask, '#d6b170');
});

// ---- 氷 ----
make('ice', { w: 5, h: 16, off: 6, tex: 128 }, m => {
  m.bone('root', [0, 0, 0], 'stage')
    .box([-7, 0, -7], [14, 34, 14], 'frost', '#8fd4f4', { rot: [0, 45, 0] })
    .box([-5, 34, -5], [10, 12, 10], 'ice', '#a9e2fb', { rot: [0, 45, 0] })
    .box([-3, 46, -3], [6, 8, 6], 'ice', '#c9f0ff', { rot: [0, 45, 0] })
    .box([-11, 0, -4], [7, 24, 7], 'ice', '#86cbee', { rot: [0, 20, 15], pivot: [-7, 0, 0] })
    .box([4, 0, -3], [7, 28, 7], 'frost', '#7cc4ea', { rot: [0, -25, -14], pivot: [7, 0, 0] })
    .box([-3, 0, 4], [6, 20, 6], 'ice', '#9adaf6', { rot: [-18, 10, 0], pivot: [0, 0, 7] })
    .box([-3, 0, -10], [6, 16, 6], 'ice', '#9adaf6', { rot: [18, 30, 0], pivot: [0, 0, -7] })
    .box([-10, 0, -10], [20, 2, 20], 'ice', '#d8f3ff', { rot: [0, 18, 0] });
});
make('icicle', { w: 3, h: 16, off: 6 }, m => {
  m.bone('root', [0, 0, 0], 'stage')
    .box([-5.5, 26, -5.5], [11, 13, 11], 'ice', '#a9e2fb', { rot: [0, 45, 0] })
    .box([-4, 14, -4], [8, 13, 8], 'frost', '#8fd4f4', { rot: [0, 45, 0] })
    .box([-2.6, 5, -2.6], [5.2, 10, 5.2], 'ice', '#9adaf6', { rot: [0, 45, 0] })
    .box([-1.2, -2, -1.2], [2.4, 8, 2.4], 'ice', '#d8f3ff', { rot: [0, 45, 0] })
    .box([-8, 28, -2], [4, 11, 4], 'ice', '#9adaf6', { rot: [0, 0, 10] })
    .box([4, 25, -1], [4, 13, 4], 'ice', '#86cbee', { rot: [0, 0, -9] });
});

// ---- 溶岩 ----
/** 流れる溶岩。明るい筋がまじる */
const melt = (c, o) => {
  const n = hash3(o.u >> 1, (o.v + hash3(o.u >> 1, 1, o.s) * 9) >> 2, o.s);
  return glow(n < 0.22 ? '#ffe88a' : n < 0.55 ? '#ffae34' : n < 0.86 ? '#ff7a18' : '#d8480e');
};
make('lava', { w: 5, h: 8, off: 2.5, tex: 128 }, m => {
  m.bone('root', [0, 0, 0], 'stage');
  for (let i = 0; i < 7; i++)
    m.box([-3.5, -2, -13], [7, 6 + (i % 3) * 2, 6], 'magma', '#3a2420', { rot: [16, i * 51 + 8, 0], pivot: [0, 0, 0] });
  m.box([-8, -4, -8], [16, 22, 16], melt, '#fff', { rot: [0, 20, 0] })
    .box([-6, 18, -6], [12, 18, 12], melt, '#fff', { rot: [0, 55, 0] })
    .box([-4, 36, -4], [8, 12, 8], melt, '#fff', { rot: [0, 10, 0] });
  m.bone('splash', [0, 40, 0], 'root');
  for (let i = 0; i < 6; i++)
    m.box([-2, 40, -2], [4, 12 - (i % 3) * 3, 4], melt, '#fff', {
      rot: [48 + (i % 2) * 18, i * 60, 0],
      pivot: [0, 42, 0],
    });
  m.box([-3, 48, -3], [6, 7, 6], melt, '#fff', { rot: [30, 45, 0] })
    .box([7, 52, -3], [3, 3, 3], melt, '#fff', { rot: [30, 45, 0] })
    .box([-9, 55, 4], [3, 3, 3], melt, '#fff', { rot: [10, 25, 40] });
});
make('rock', { w: 4, h: 20, off: 8, tex: 128 }, m => {
  m.bone('root', [0, 0, 0], 'stage')
    .box([-9, 0, -9], [18, 15, 18], 'magma', '#4a2a22', { rot: [10, 20, -8] })
    .box([-7, 4, -11], [15, 13, 13], 'magma', '#3e2420', { rot: [-14, -12, 16] })
    .box([-11, 3, -4], [12, 11, 14], 'magma', '#55302a', { rot: [6, 40, 12] })
    .box([-4, 12, -5], [9, 7, 9], 'magma', '#5f362c', { rot: [18, 60, 0] });
  // 尾を引く火。床に着くと消える
  m.bone('blaze', [0, 14, 0], 'root')
    .box([-6, 14, -6], [12, 14, 12], melt, '#fff', { rot: [0, 45, 0] })
    .box([-4, 27, -4], [8, 14, 8], melt, '#fff', { rot: [0, 15, 0] })
    .box([-2, 40, -2], [4, 12, 4], melt, '#fff', { rot: [0, 45, 0] });
});

/** 溶岩の床の絵。4マス四方で、つなぎ目なくくり返す。ひと回りの動きを、FRAMES 枚に分ける */
const SIDE = 64,
  FRAMES = 4,
  TURN = Math.PI * 2;
const WAVES = Array.from({ length: 14 }, (_, i) => {
  const r = s => hash3(i, s, 77);
  // 波の数を整数にすると、端と端がつながる
  return { x: Math.round(r(1) * 8 - 4), y: Math.round(r(2) * 8 - 4), p: r(3) * TURN, t: i % 3 ? 1 : -1, a: 0.5 + r(4) };
});
const swirl = (x, y, f, k = 0) =>
  WAVES.reduce(
    (n, w, i) =>
      (i + k) % 2 ? n : n + w.a * Math.sin(((x * w.x + y * w.y) / SIDE) * TURN + w.p + (w.t * f * TURN) / FRAMES),
    0,
  );
const PLATES = Array.from({ length: 30 }, (_, i) => [hash3(i, 1, 55) * SIDE, hash3(i, 2, 55) * SIDE]);
const wrap = d => Math.min(Math.abs(d), SIDE - Math.abs(d));
/** 流れる所 */
const molten = (x, y, f) => {
  const n = swirl(x + swirl(x, y, f) * 1.6, y + swirl(y, x, f) * 1.6, f, 1);
  return glow(n > 2.6 ? '#fff0a0' : n > 1.3 ? '#ffc648' : n > -0.2 ? '#ff9424' : n > -1.8 ? '#f56a12' : '#cf4208');
};
/** ふちの、ひび割れた岩。すき間が光る */
const crust = (x, y, f) => {
  const [a, b] = PLATES.map(([u, v], i) => [Math.hypot(wrap(x - u), wrap(y - v)), i]).sort((p, q) => p[0] - q[0]),
    gap = b[0] - a[0],
    w = 1.7 + 0.6 * Math.sin((f / FRAMES + a[1] * 0.37) * TURN);
  if (gap < w) return glow(gap < w * 0.45 ? '#ffe27a' : '#ff8a1e');
  return shade(gap < w + 1.2 ? '#7a3418' : '#43271f', 0.8 + hash3(x, y, 21) * 0.36);
};
/**
 * 床にしく物。マス目に合わせて平たい面を並べ、床が溶岩に変わったように見せる
 *   on(d) … まん中から d マスの所が、溶岩か   shown(d) … この物で描く所か
 */
const floor = (id, w, on, shown = on) => {
  const m = new Model('sc_' + id, { w, h: 3, off: 1 });
  m.T = 256;
  m.canvas = new Canvas(m.T);
  m.bone('stage', [0, 0, 0]);
  // 絵は、流れる所を上の段、岩を下の段に並べる
  const at = f => [SIDE * (f % FRAMES), SIDE * Math.floor(f / FRAMES)];
  for (const [n, paint] of [molten, crust].entries())
    for (let f = 0; f < FRAMES; f++) {
      const [u, v] = at(n * FRAMES + f);
      m.canvas.rect(u, v, SIDE, SIDE, (x, y) => paint(x, y, f));
    }
  const far = Math.ceil(w / 2 / 4) * 4,
    cell = (x, z) => on(Math.hypot(x, z)),
    /** 0 流れる所  1 岩  -1 描かない */
    kind = (x, z) =>
      !cell(x, z) || !shown(Math.hypot(x, z))
        ? -1
        : cell(x + 1, z) && cell(x - 1, z) && cell(x, z + 1) && cell(x, z - 1)
          ? 0
          : 1,
    tiles = [];
  const split = (x, z, s) => {
    const l = Array.from({ length: s * s }, (_, i) => kind(x + (i % s), z + Math.floor(i / s)));
    if (l.every(k => k === l[0])) {
      if (l[0] >= 0) tiles.push([x, z, s, l[0]]);
      return;
    }
    for (const i of [0, 1, 2, 3]) split(x + (i & 1) * (s / 2), z + (i >> 1) * (s / 2), s / 2);
  };
  for (let x = -far; x < far; x += 4) for (let z = -far; z < far; z += 4) split(x, z, 4);
  for (let f = 0; f < FRAMES; f++) {
    m.bone('frame' + f, [0, 0, 0], 'stage');
    for (const [x, z, s, k] of tiles) {
      const [u, v] = at(k * FRAMES + f),
        n = s * 16,
        // 上の面の絵は、右がxのプラス、上がzのプラス
        q = c => (((c % 4) + 4) % 4) * 16;
      m.box([x * 16 - 8, 0.6, z * 16 - 8], [n, 0.2, n]);
      // 見えるのは上の面だけなので、ほかの面は張らない
      m.cubes.at(-1).uv = { up: { uv: [u + q(x), v + SIDE - q(z) - n], uv_size: [n, n] } };
    }
  }
  M[m.id] = m;
};
floor('magma', LAVA.magma * 2 + 2, d => d < LAVA.magma + 0.1);
floor(
  'rim',
  36,
  d => d >= LAVA.rim[0],
  d => d <= LAVA.rim[1],
);
floor(
  'rim2',
  26,
  d => d >= LAVA.rim2[0],
  d => d < LAVA.rim2[1],
);

// ---- 灯守の剣 ----
/** 刃。ふちが光り、面に文字がならぶ */
const rune = (c, o) =>
  o.u === 0 || o.u === o.w - 1
    ? glow('#8fe6ff')
    : (o.u === 3 || o.u === 4) && o.v % 5 < 3
      ? glow('#c98bff')
      : MAT.metal(c, o);
// 横になって飛ぶ剣。切っ先が前(zのマイナス)
make('blade', { w: 80, h: 4, off: 1.5, tex: 256 }, m => {
  m.bone('root', [0, 17, -3], 'stage')
    .box(
      [-4, 16, -30],
      [8, 2, 38],
      (c, o) => (o.f === 'up' || o.f === 'down' ? rune(c, o) : glow('#8fe6ff')),
      '#8088b0',
    )
    .box([-2, 16.1, -34], [4, 1.8, 4], 'glow', '#8fe6ff')
    .box([-8, 15.4, 8], [16, 3.2, 3], 'metal', '#c8d0ec')
    .box([-2, 15, 7.4], [4, 4, 4], 'glow', '#7ad4ff')
    .box([-1.4, 16, 11], [2.8, 2, 9], 'bark', '#2a2640')
    .box([-2, 15.4, 20], [4, 3.2, 4], 'glow', '#7ad4ff');
});
make('sword', { w: 3, h: 16, off: 6, tex: 128 }, m => {
  m.bone('root', [0, 0, 0], 'stage', [5, 0, 4])
    .box(
      [-1, -10, -4],
      [2, 38, 8],
      (c, o) => (o.f === 'east' || o.f === 'west' ? rune(c, o) : glow('#8fe6ff')),
      '#8088b0',
    )
    .box([-1.6, 28, -8], [3.2, 3, 16], 'metal', '#c8d0ec')
    .box([-2, 27.4, -2], [4, 4, 4], 'glow', '#7ad4ff')
    .box([-1, 31, -1.4], [2, 9, 2.8], 'bark', '#2a2640')
    .box([-1.6, 40, -2], [3.2, 4, 4], 'glow', '#7ad4ff');
});

// ---- 夜の牙 ---- 色は、ノクスの角と爪に合わせる
/** 根もとほど暗い牙。すじに、夜の光がすける */
const tusk = lo => (c, o) =>
  hash3(o.u, o.v >> 2, o.s + 60) < 0.05
    ? glow('#c98bff')
    : MAT.bone(blend(lo, c, o.f === 'up' || o.f === 'down' ? 0.5 : 1 - o.v / o.h), o);
make('fang', { w: 6, h: 9, off: 3, tex: 128 }, m => {
  m.bone('root', [0, 0, 0], 'stage')
    // 割れた床
    .box([-10, -3, -8], [12, 6, 12], 'shadow', '#241a44', { rot: [14, 24, 8] })
    .box([1, -3, -5], [10, 6, 11], 'shadow', '#1a1428', { rot: [-10, -18, -12] })
    .box([-5.5, -4, -5.5], [11, 20, 11], tusk('#3a2f58'), '#8a7ab0', { rot: [5, 0, 0] })
    .box([-10, -3, 2], [4, 13, 4], tusk('#3a2f58'), '#a898cc', { rot: [-10, 0, 16] })
    .box([6, -3, 3], [4, 10, 4], tusk('#3a2f58'), '#a898cc', { rot: [-10, 0, -18] });
  m.bone('mid', [0, 15, 0], 'root', [-13, 0, 0]).box([-4.4, 13, -4.4], [8.8, 17, 8.8], tusk('#8a7ab0'), '#a898cc');
  m.bone('tip', [0, 29, 0], 'mid', [-15, 0, 0])
    .box([-3, 28, -3], [6, 14, 6], tusk('#a898cc'), '#c8bce4')
    .box([-1.6, 41, -1.6], [3.2, 11, 3.2], 'bone', '#f0e6ff', { rot: [-8, 0, 0], pivot: [0, 41, 0] });
});

// ---- 星喰いの口 ---- 床に開いた、底のない口。喰らった星が、うずを巻いて落ちていく
const JAW = 14; // まわりの牙の数
make('maw', { w: 24, h: 12, off: 3, tex: 512 }, m => {
  const R = MAW * 16;
  m.bone('whirl', [0, 0, 0], 'stage').box(
    [-64, 0.3, -64],
    [128, 0.2, 128],
    (c, o) => {
      if (o.f !== 'up' && o.f !== 'down') return NONE;
      const x = o.u - 63.5,
        y = o.v - 63.5,
        r = Math.hypot(x, y),
        a = Math.atan2(y, x),
        k = r / (R + Math.sin(a * 11) * 1.6);
      if (k > 1) return NONE;
      const arm = Math.sin(a * 5 - r * 0.13),
        star = hash3(o.u, o.v, 91);
      if (k < 0.93 && k > 0.12 && star < (arm > 0.4 ? 0.05 : 0.008)) return glow(star < 0.004 ? '#ffffff' : '#ffd766');
      if (k > 0.94) return glow(blend('#5a2a9a', '#c98bff', (k - 0.94) / 0.06));
      return arm > 0.7 ? glow(blend('#0a0518', '#4a2a86', k)) : blend('#050208', '#1d1236', k * (0.8 + o.r * 0.3));
    },
    '#000',
  );
  for (let i = 0; i < JAW; i++) {
    m.bone('arm' + i, [0, 0, 0], 'stage', [0, (i * 360) / JAW, 0]);
    m.bone('tooth' + i, [0, 0, -R], 'arm' + i)
      .box([-6, -5, -R - 3], [12, 13, 7], tusk('#3a2f58'), '#8a7ab0')
      .box([-4.4, 7, -R - 2], [8.8, 10, 5], tusk('#8a7ab0'), '#a898cc')
      .box([-2.6, 16, -R - 1], [5.2, 9, 3.2], 'bone', '#f0e6ff');
  }
});

// ---- 幻 ----  敵の形を借りて、色だけを塗りかえる
const echo = (id, from, vis, paint) => {
  const src = FOES[from],
    m = new Model('sc_' + id, { w: vis[0], h: vis[1], off: vis[2] });
  m.bones = [
    { name: 'stage', pivot: [0, 0, 0], cubes: [] },
    ...src.bones.map(b => (b.parent ? b : { ...b, parent: 'stage' })),
  ];
  m.cubes = src.cubes;
  m.T = src.T;
  m.canvas = new Canvas(src.T);
  for (let y = 0; y < src.T; y++)
    for (let x = 0; x < src.T; x++) {
      const c = src.canvas.get(x, y);
      if (c[3]) m.canvas.set(x, y, paint((c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255, c[3] < 128, x, y));
    }
  M[m.id] = m;
};
/** 1点おきに抜いて、すけて見えるようにする。半透明の材質は、奥の物との前後が入れかわるため使わない */
const sheer = (x, y) => (x + y) & 1;
echo('wolf', 'frost_wolf', [90, 5, 1.2], (l, lit, x, y) =>
  lit ? glow('#ffffff') : sheer(x, y) ? NONE : glow(blend('#2f8fd0', '#eafcff', l ** 2)),
);
echo('shade', 'boss_zephyr', [8, 6, 2], (l, lit, x, y) =>
  lit ? glow('#e3b0ff') : sheer(x, y) ? NONE : glow(blend('#2a1660', '#c9a2ff', Math.min(1, l * 1.5))),
);
/** 種類 k の形の名前 */
export const shapeOf = k => 'sc_' + (SCENERY[k].model ?? k);
for (const k of KINDS) if (!M[shapeOf(k)]) throw new Error(`形がない: ${k}(generator/art/scenery.mjs)`);

// ---- 動き ----
const N = s => `q.property('aster:${s}')`,
  is = f => KINDS.flatMap((k, i) => (f(k, SCENERY[k]) ? [`${N('v')} == ${i}`] : [])).join(' || '),
  /** 種類ごとの値を選ぶ式 */
  pick = (key, other) =>
    KINDS.reduceRight(
      (rest, k, i) => (SCENERY[k][key] ? `${N('v')} == ${i} ? ${SCENERY[k][key]} : (${rest})` : rest),
      String(other),
    );
export const SCALE = `${N('size')} * 0.1`,
  INIT = ['v.o = 0;', 'v.f = 0;'],
  /**
   * 毎回の下ごしらえ。時間は、現れてからの時計(q.life_time)で数える。見ていない間も進むので、ふり返っても、当たる所と動きがずれない
   *   v.t 現れてからの時間(ティック)  v.a 動きだしてからの時間。待つ間はマイナス
   *   v.u 出ぐあい(0〜1)  v.e 先が速い出ぐあい  v.p のぞいている分  v.o 引っこんだ分  v.j 待つ間の震え
   *   v.f 倒れた分
   *   v.k 大きさ  v.d 隠れている深さ  v.l 進む長さ  v.z 走った長さ(どれも形の目もり)
   */
  SETUP = [
    'v.s = math.min(q.delta_time, 0.1);',
    `v.k = math.max(0.1, ${SCALE});`,
    `v.on = ${N('up')} > 0;`,
    `v.o = ${N('up')} == 2 ? math.min(1, v.o + v.s * 20 / (${pick('out', 1)})) : 0;`,
    `v.f = ${N('up')} == 3 ? math.min(1, v.f + v.s * 20 / (${pick('fall', 1)})) : 0;`,
    'v.t = q.life_time * 20;',
    `v.a = v.t - ${N('wait')};`,
    `v.u = math.clamp(v.a / (${pick('in', 1)}), 0, 1);`,
    'v.e = 1 - (1 - v.u) * (1 - v.u);',
    `v.p = (${pick('peek', 0)}) * math.min(1, v.t / 5);`,
    'v.j = v.a < 0 ? math.sin(v.t * 190) : 0;',
    `v.d = ${pick('deep', 0)};`,
    `v.l = ${N('len')} * 16 / v.k;`,
    `v.z = math.clamp(v.a * (${pick('speed', 0)}) * 16 / v.k, 0, v.l);`,
  ];
const A = {};
export const ANIMATE = [],
  ANIMATIONS = { format_version: '1.8.0', animations: A };
const act = (id, when, bones) => {
  A['animation.aster.sc_' + id] = { loop: true, bones };
  ANIMATE.push({ ['sc_' + id]: when });
};
const same = e => [e, e, e],
  move = m => is((_, s) => s.move === m),
  only = k => is(id => id === k);
act('rise', move('rise'), {
  stage: { position: [0, '(math.max(v.e, v.p) * (1 - v.o) - 1) * v.d + v.j * 0.8', 0], scale: same('v.on') },
});
// 長さは引きのばして合わせ、壁の中へ隠した分をすべり出させる
act('lance', move('lance'), {
  stage: {
    position: [0, 0, '(1 - math.max(v.e, v.p) * (1 - v.o)) * v.l + v.j * 1.5'],
    scale: ['v.on', 'v.on', `v.on * ${N('len')} / 16 / v.k`],
  },
});
act('drop', move('drop'), {
  stage: {
    position: [0, 'v.a < 0 ? v.d + v.j * 0.6 : (1 - v.u * v.u) * v.d', 0],
    scale: same('v.on * math.min(1, v.t / 6) * (1 - v.o)'),
  },
});
act('run', move('run'), {
  stage: { position: [0, 0, '-v.z'], scale: same('v.on * math.min(1, v.t / 5) * (v.a <= 0 || v.z < v.l)') },
});
act('still', move('still'), { stage: { scale: same('v.on * v.u * (1 - v.o)') } });
// 引っこむときは、床の下へ沈む
act('close', move('close'), {
  stage: {
    position: [0, 'v.o * -16', 0],
    scale: same(`v.on * (v.a > 0 || ${N('len')} > 0) * (${N('len')} > 0 ? 1 : 1 + (1 - v.e) * 0.5)`),
  },
});
act('dash', move('dash'), {
  stage: { position: [0, 0, '-v.u * v.l'], scale: same('v.on * math.min(1, v.t / 4) * (1 - v.o)') },
});
// 突き出たいきおいで、しなる
act('writhe', only('root'), {
  mid: {
    rotation: ['(1 - v.e) * 40 + (v.a > 0 ? math.sin(v.a * 45) * 8 * math.max(0, 1 - v.a / 16) : v.j * 5)', 0, 0],
  },
  tip: {
    rotation: ['(1 - v.e) * 60 + (v.a > 0 ? math.sin(v.a * 45 - 60) * 12 * math.max(0, 1 - v.a / 16) : 0)', 0, 0],
  },
});
// ゆっくり傾きはじめ、だんだん速く倒れる
act('topple', only('obelisk'), {
  stage: { rotation: [0, `v.f > 0 ? ${N('len')} * 6 : 0`, 0] },
  hinge: { rotation: ['v.f * v.f * v.f * 86', 0, 0], position: [0, 'v.f * 2', 0] },
  root: { rotation: [0, `v.f > 0 ? ${N('len')} * -6 : 0`, 0] },
});
act(
  'whirl',
  is(k => k === 'vortex' || k === 'maw'),
  { whirl: { rotation: [0, 'v.t * 8', 0] } },
);
// 外へ開いて待ち、時が来ると、まん中へ向かってかみ合う
act(
  'chomp',
  only('maw'),
  Object.fromEntries(
    Array.from({ length: JAW }, (_, i) => [
      'tooth' + i,
      {
        rotation: [
          `28 * v.u + math.sin(v.t * 26 + ${i * 50}) * 5 - math.clamp((v.a - ${N('len')} * 2 + 3) / 3, 0, 1) * 106`,
          0,
          0,
        ],
      },
    ]),
  ),
);
act('open', only('coffin'), { lid: { rotation: [0, 'math.clamp((v.a - 14) / 8, 0, 1) * 118', 0] } });
// 溶岩の絵を、順に見せる
act(
  'seethe',
  is(k => k in LAVA),
  Object.fromEntries(
    Array.from({ length: FRAMES }, (_, f) => [
      'frame' + f,
      { scale: same(`math.mod(math.floor(v.t / 9), ${FRAMES}) == ${f}`) },
    ]),
  ),
);
// 宙でゆれて待ち、引いてから飛ぶ
act('aim', only('blade'), {
  root: {
    position: [0, 'v.a < 0 ? math.sin(v.t * 18) * 1.2 : 0', 'v.a < 0 ? math.max(0, 1 + v.a / 7) * 9 : 0'],
    rotation: [0, 0, 'v.a < 0 ? math.sin(v.t * 11) * 8 : 0'],
  },
});
act('spin', only('whirl'), { root: { rotation: [0, 'v.a > 0 ? v.a * 56 : math.min(1, v.t / 8) * -70', 0] } });
act('march', only('soldier'), {
  root: {
    position: [0, 'v.a > 0 ? math.abs(math.sin(v.t * 36)) * 2.4 : 0', 0],
    rotation: ['v.a > 0 ? 6 : -4', 0, 'v.a > 0 ? math.cos(v.t * 36) * 4 : 0'],
  },
});
const stride = lag => ({ rotation: [`v.a > 0 ? math.cos(v.t * 31 + ${lag}) * 58 : 0`, 0, 0] });
act('gallop', only('wolf'), {
  root: {
    position: [0, 'v.a > 0 ? math.abs(math.sin(v.t * 31)) * 5 : -2', 0],
    rotation: ['v.a > 0 ? math.cos(v.t * 31) * 9 : 8', 0, 0],
  },
  leg0: stride(0),
  leg1: stride(-30),
  leg2: stride(170),
  leg3: stride(140),
  tail: { rotation: ['-22 + math.sin(v.t * 31) * 12', 0, 0] },
  jaw: { rotation: [24, 0, 0] },
});
act('boil', only('lava'), {
  root: {
    scale: ['1 + math.sin(v.t * 55) * 0.06', '1 + math.sin(v.t * 40) * 0.07', '1 - math.sin(v.t * 55) * 0.06'],
  },
  splash: { rotation: [0, 'v.t * 13', 0] },
});
act('blaze', only('rock'), { blaze: { scale: same('math.max(0, 1 - math.max(0, v.a - 14) / 5)') } });
// ふりかぶって待ち、踏みこみながら斬りおろす
act('strike', only('shade'), {
  arm_r: { rotation: ['v.a < 0 ? -150 * math.min(1, v.t / 6) : -150 + v.u * 128', 0, 'v.a < 0 ? 14 : 0'] },
  arm_l: { rotation: ['v.a < 0 ? -30 : 34', 0, -8] },
  body: { rotation: ['v.a < 0 ? -10 : v.u * 26', 0, 0] },
  leg_r: { rotation: ['v.a < 0 ? 12 : -38', 0, 0] },
  leg_l: { rotation: ['v.a < 0 ? -18 : 34', 0, 0] },
  cape: { rotation: ['v.a < 0 ? 8 : 52', 0, 0] },
});

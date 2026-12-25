// 雑魚敵のモデル (前=-z, 単位=1/16ブロック)
import { Model, glow, MAT } from './model.mjs';
import { shade, blend } from './canvas.mjs';
import { hash3 } from '../lib/noise.mjs';
const E = {
  K: '#141018',
  W: '#f4f4ee',
  R: '#c8323c',
  Y: '#ffd84a',
  G: glow('#9dff6a'),
  B: glow('#8fe6ff'),
  O: glow('#ffb03a'),
  P: glow('#c98bff'),
  r: glow('#ff5a4a'),
};
export const M = {};
const add = m => {
  m.pal = E;
  M[m.id] = m.build();
  return m;
};
// ---- 平原 ----
export function slime(id, c, c2) {
  const m = new Model(id, { tex: 64, w: 1.5, h: 1.5, off: 0.5 });
  m.bone('root', [0, 0, 0]).bone('body', [0, 0, 0], 'root');
  m.box(
    [-6, 0, -6],
    [12, 9, 12],
    (q, o) => {
      const e = Math.min(o.u, o.v, o.w - 1 - o.u, o.h - 1 - o.v);
      return shade(e === 0 ? c2 : e === 1 && o.v < 3 ? blend(c, '#ffffff', 0.35) : c, o.k * (0.95 + o.r * 0.08));
    },
    c,
    { faces: { north: [['K.......K', 'KW.....KW', 'K.......K', '...KKK...'], {}, 1, 3] } },
  );
  m.box([-4, 9, -4], [8, 1, 8], 'plain', blend(c, '#ffffff', 0.22));
  m.bone('leaf', [0, 10, 0], 'body')
    .box([-0.5, 10, -0.5], [1, 3, 1], 'plain', '#4d8a35')
    .box([-3.5, 12, -1], [3, 1, 2], 'leaf', '#7ac64a', { rot: [0, 0, 18] })
    .box([0.5, 12, -1], [3, 1, 2], 'leaf', '#7ac64a', { rot: [0, 0, -18] });
  return add(m);
}
slime('slime', '#5fc3e8', '#3a93c4');
{
  const m = new Model('rabbit', { w: 1.5, h: 1.5, off: 0.5 }),
    f = '#b98f63',
    b = '#efe0c6';
  m.bone('root', [0, 0, 0])
    .bone('body', [0, 5, 0], 'root')
    .box([-3, 3, -4], [6, 6, 9], 'fur', f, { tint: (c, a, v, w, h, s) => (s === 'down' ? shade(b, 0.8) : null) })
    .box([-1.5, 5, 5], [3, 3, 2], 'fur', b);
  m.bone('head', [0, 8, -4], 'body')
    .box([-2.5, 7, -8], [5, 5, 5], 'fur', f, {
      faces: { north: [['.....', 'K...K', 'K.R.K', '.WWW.', '.WWW.'], { K: '#8a1f2a' }] },
    })
    .box([-2.5, 12, -5], [2, 6, 1], 'fur', f, {
      faces: { north: [['..', 'PP', 'PP', 'PP', 'PP'], { P: '#e6a6a0' }] },
      rot: [12, 0, 8],
    })
    .box([0.5, 12, -5], [2, 6, 1], 'fur', f, {
      faces: { north: [['..', 'PP', 'PP', 'PP', 'PP'], { P: '#e6a6a0' }] },
      rot: [12, 0, -8],
    })
    .box([-0.5, 11, -9], [1, 5, 1], 'bone', '#f3e6c0', { rot: [-28, 0, 0], pivot: [0, 11, -8] });
  m.bone('leg0', [-2, 4, -2], 'root')
    .box([-3, 0, -3], [2, 4, 2], 'fur', f)
    .bone('leg1', [2, 4, -2], 'root')
    .box([1, 0, -3], [2, 4, 2], 'fur', f)
    .bone('leg2', [-2.5, 4, 3], 'root')
    .box([-3.5, 0, 1], [2, 5, 4], 'fur', shade(f, 0.92))
    .bone('leg3', [2.5, 4, 3], 'root')
    .box([1.5, 0, 1], [2, 5, 4], 'fur', shade(f, 0.92));
  add(m);
}
export function goblin(id, sk, cl, archer) {
  const m = new Model(id, { w: 2, h: 2 });
  m.bone('root', [0, 0, 0])
    .bone('body', [0, 6, 0], 'root')
    .box([-3.5, 6, -2], [7, 8, 4], 'skin', sk, {
      tint: (c, a, v, w, h, f) =>
        v > 4 && f !== 'up'
          ? shade(cl, 0.9 + hash3(a, v, 3) * 0.15)
          : f === 'north' && a + v === 4
            ? shade('#5a3a22', 1)
            : null,
    })
    .box([-4, 4, -2.5], [8, 3, 5], 'cloth', cl);
  m.bone('head', [0, 14, 0], 'body')
    .box([-4, 14, -4], [8, 7, 7], 'skin', sk, {
      faces: { north: [['........', '........', 'KK....KK', '.YK..KY.', '........', '.KKKKKK.', '..W..W..'], {}] },
    })
    .box([-1, 15.5, -6], [2, 3, 2], 'skin', shade(sk, 0.86))
    .box([-10, 16, -1], [6, 3, 1], 'skin', shade(sk, 0.94), { rot: [0, 18, -14], pivot: [-4, 17, 0] })
    .box([4, 16, -1], [6, 3, 1], 'skin', shade(sk, 0.94), { rot: [0, -18, 14], pivot: [4, 17, 0] })
    .box([-4.5, 19.5, -4.5], [9, 2, 8], 'cloth', shade(cl, 0.8));
  m.bone('arm_r', [-4.5, 13, 0], 'body').box([-6.5, 5, -1.5], [3, 9, 3], 'skin', sk);
  if (archer)
    m.box([-5.5, 2, -4], [1, 12, 1], 'bark', '#8a5a30')
      .box([-5.5, 1, -3], [1, 1, 2], 'bark', '#8a5a30')
      .box([-5.5, 14, -3], [1, 1, 2], 'bark', '#8a5a30');
  else
    m.box([-6, 4, -9], [2, 2, 9], 'bark', '#7a5230')
      .box([-7, 3, -13], [4, 4, 5], 'bark', '#6a4426')
      .box([-5.5, 7, -12], [1, 1, 1], 'bone', '#eee')
      .box([-8, 4.5, -11], [1, 1, 1], 'bone', '#eee');
  m.bone('arm_l', [4.5, 13, 0], 'body').box([3.5, 5, -1.5], [3, 9, 3], 'skin', sk);
  m.bone('leg_r', [-2, 6, 0], 'root')
    .box([-3.5, 0, -1.5], [3, 6, 3], 'skin', shade(sk, 0.9))
    .bone('leg_l', [2, 6, 0], 'root')
    .box([0.5, 0, -1.5], [3, 6, 3], 'skin', shade(sk, 0.9));
  return add(m);
}
goblin('goblin', '#6f9a3e', '#7a4a2a');
goblin('goblin_archer', '#5a8a5a', '#3f5a3a', true);
// ---- 狼 ----
export function wolf(id, c, belly, eye, ice, S = 1) {
  const m = new Model(id, { w: 3 * S, h: 2 * S, tex: ice ? 128 : 64 });
  m.bone('root', [0, 0, 0])
    .bone('body', [0, 11, 0], 'root')
    .box([-4, 8, -3], [8, 8, 12], 'fur', c, { tint: (q, a, v, w, h, f) => (f === 'down' ? shade(belly, 0.8) : null) })
    .box([-5, 7, -8], [10, 10, 7], 'fur', shade(c, 0.9));
  m.bone('head', [0, 14, -8], 'body')
    .box([-3.5, 11, -14], [7, 7, 6], 'fur', c, {
      faces: { north: [['.......', '.......', 'KE...EK', '.......', '.......'], { E: eye }] },
    })
    .box([-1.5, 11, -18], [3, 3, 4], 'fur', belly, { faces: { north: [['KKK', '...', '...'], {}] } })
    .bone('jaw', [0, 11.5, -14], 'head')
    .box([-1.5, 10, -17], [3, 1, 4], 'fur', shade(belly, 0.8));
  m.cur = m.bones.find(b => b.name === 'head');
  m.pair([-3.5, 18, -11], [2, 3, 1], 'fur', shade(c, 0.8));
  m.pair([-1.2, 10.2, -17.6], [1, 1, 1], 'bone', '#fff');
  m.bone('tail', [0, 15, 9], 'body', [35, 0, 0]).box([-1.5, 13.5, 8], [3, 3, 11], 'fur', shade(c, 0.86));
  const L = [
    [-3.5, -6],
    [0.5, -6],
    [-3.5, 5],
    [0.5, 5],
  ];
  L.forEach(([x, z], i) =>
    m
      .bone('leg' + i, [x + 1.5, 8, z + 1.5], 'root')
      .box([x, 0, z], [3, 9, 3], 'fur', shade(c, 0.9))
      .box([x - 0.2, 0, z - 0.6], [3, 1, 1], 'bone', '#e8e8e8'),
  );
  if (ice) {
    m.cur = m.bones.find(b => b.name === 'body');
    for (const [x, y, z, h, a, t] of [
      [-3, 16, -6, 6, -25, 18],
      [2, 16, -6, 7, -25, -18],
      [-1, 17, -2, 8, -30, 0],
      [-3, 15, 2, 5, -35, 20],
      [2, 15, 2, 5, -35, -20],
      [-0.5, 15.5, 5, 6, -40, 0],
    ])
      m.box([x, y, z], [2, h, 2], 'frost', '#7fd0f0', { rot: [a, 0, t] });
    m.cur = m.bones.find(b => b.name === 'head');
    m.box([-0.5, 17.5, -13], [1, 5, 1], 'frost', '#9fe6ff', { rot: [-20, 0, 0] });
  }
  return add(m);
}
wolf('wolf', '#6b6357', '#b8ab94', '#ffd84a');
wolf('frost_wolf', '#dfe8ee', '#ffffff', glow('#5fd4ff'), true);
// ---- 森 ----
{
  const m = new Model('mushroom', { w: 2, h: 2, tex: 128 });
  m.bone('root', [0, 0, 0])
    .bone('body', [0, 2, 0], 'root')
    .box([-4, 2, -4], [8, 9, 8], 'skin', '#e8d8b8', {
      faces: {
        north: [['........', '........', 'KK....KK', 'KG....GK', '........', '..KKKK..', '..KRRK..', '........'], {}],
      },
    })
    .box([-4.5, 10, -4.5], [9, 2, 9], 'skin', '#cdb890');
  m.bone('head', [0, 12, 0], 'body')
    .box(
      [-8, 11, -8],
      [16, 5, 16],
      (c, o) => (hash3((o.u >> 2) * 3, o.v >> 2, o.s) < 0.24 ? shade('#f6ecd8', o.k) : MAT.skin(c, o)),
      '#8d3fa8',
    )
    .box(
      [-5.5, 16, -5.5],
      [11, 3, 11],
      (c, o) => (hash3((o.u >> 2) * 5, o.v >> 2, o.s) < 0.24 ? shade('#f6ecd8', o.k) : MAT.skin(c, o)),
      '#9a49b6',
    )
    .box([-3, 19, -3], [6, 1, 6], 'skin', '#a856c4');
  m.bone('arm_r', [-4, 8, 0], 'body')
    .box([-6, 4, -1], [2, 5, 2], 'skin', '#dccaa6')
    .bone('arm_l', [4, 8, 0], 'body')
    .box([4, 4, -1], [2, 5, 2], 'skin', '#dccaa6')
    .bone('leg_r', [-2, 2, 0], 'root')
    .box([-3.5, 0, -2.5], [3, 2, 5], 'skin', '#b89f78')
    .bone('leg_l', [2, 2, 0], 'root')
    .box([0.5, 0, -2.5], [3, 2, 5], 'skin', '#b89f78');
  add(m);
}
export function treant(id, big) {
  const m = new Model(id, { w: big ? 7 : 3, h: big ? 6 : 3, off: big ? 2.5 : 1.2, tex: 128 }),
    b = big ? '#54402c' : '#6a4e32',
    l = big ? '#3f7a34' : '#58933c',
    y = E.O;
  m.bone('root', [0, 0, 0])
    .bone('body', [0, 8, 0], 'root')
    .box([-6, 8, -5], [12, 20, 10], 'bark', b, {
      faces: {
        north: [
          [
            '............',
            '............',
            '............',
            '.KK......KK.',
            '.KyK....KyK.',
            '.KyyK..KyyK.',
            '..KKK..KKK..',
            '............',
            '....KKKK....',
            '..KKKyyKKK..',
            '..KyKyyKyK..',
            '...KKKKKK...',
          ],
          { y: big ? glow('#ffd23a') : E.O },
          0,
          1,
        ],
      },
    })
    .box([-7, 8, -6], [14, 4, 12], 'bark', shade(b, 0.86))
    .box([-6.6, 20, -5.6], [4, 3, 11], 'leaf', '#5d8f3a')
    .box([2.6, 14, -5.6], [4, 2, 11], 'leaf', '#5d8f3a');
  m.bone('head', [0, 28, 0], 'body')
    .box([-9, 27, -8], [18, 7, 16], 'leaf', l)
    .box([-6, 34, -6], [12, 5, 12], 'leaf', blend(l, '#a8d85a', 0.2))
    .pair([-10, 28, -1], [2, 12, 2], 'bark', b, { rot: [0, 0, -28] })
    .pair([-13, 36, -1], [2, 7, 2], 'bark', b, { rot: [0, 0, 24] });
  if (big) {
    m.box([-3, 38, -3], [6, 4, 6], 'leaf', '#e08a3a')
      .pair([-15, 34, -5], [7, 5, 9], 'leaf', '#c8622e')
      .box([-1, 40, -1], [2, 5, 2], 'glow', '#8dff7a');
    for (const [x, z] of [
      [-6, -7],
      [5, -8],
      [-7, 5],
      [6, 5],
    ])
      m.box([x, 24.5, z], [1, 3, 1], 'leaf', '#7ab04a').box([x - 0.5, 22.5, z - 0.5], [2, 2, 2], 'glow', '#ffb84a');
  }
  for (const [n, s] of [
    ['arm_r', -1],
    ['arm_l', 1],
  ]) {
    m.bone(n, [s * 7, 24, 0], 'body');
    const x = s < 0 ? -11 : 6;
    m.box([x, 8, -2.5], [5, 18, 5], 'bark', shade(b, 0.94))
      .box([x - 0.5, 14, -3], [6, 3, 6], 'leaf', l)
      .box([x + 0.5, 3, -3], [1, 5, 1], 'bark', shade(b, 0.8), { rot: [-12, 0, 0] })
      .box([x + 2, 2, -2.5], [1, 6, 1], 'bark', shade(b, 0.8))
      .box([x + 3.5, 3, -3], [1, 5, 1], 'bark', shade(b, 0.8), { rot: [-12, 0, 0] })
      .box([x + 2, 3, 1.5], [1, 5, 1], 'bark', shade(b, 0.8), { rot: [14, 0, 0] });
  }
  m.bone('leg_r', [-3, 8, 0], 'root')
    .box([-6, 0, -3], [5, 9, 6], 'bark', shade(b, 0.82))
    .box([-7, 0, -5], [2, 2, 4], 'bark', shade(b, 0.74))
    .bone('leg_l', [3, 8, 0], 'root')
    .box([1, 0, -3], [5, 9, 6], 'bark', shade(b, 0.82))
    .box([5, 0, -5], [2, 2, 4], 'bark', shade(b, 0.74));
  return add(m);
}
treant('treant');
// ---- 砂漠 ----
{
  const m = new Model('scorpion', { w: 3, h: 2.5, tex: 64 }),
    c = '#8f4a2a',
    d = '#5f2c1c';
  m.bone('root', [0, 0, 0])
    .bone('body', [0, 4, 0], 'root')
    .box([-5, 3, -6], [10, 5, 13], 'scale', c, {
      tint: (q, a, v, w, h, f) => (f === 'up' && v % 4 === 3 ? shade(d, 1) : null),
    })
    .box([-4, 7.5, -4], [8, 1, 9], 'scale', d);
  m.bone('head', [0, 5, -6], 'body')
    .box([-4, 3, -10], [8, 4, 4], 'scale', c, { faces: { north: [['KKKKKKKK', 'KrK..KrK', '.KKKKKK.'], {}] } })
    .pair([-2, 2, -11.5], [1, 2, 2], 'bone', '#efe2c0');
  for (const [n, s] of [
    ['arm_r', -1],
    ['arm_l', 1],
  ]) {
    m.bone(n, [s * 4, 5, -6], 'body');
    const x = s < 0 ? -8 : 5;
    m.box([x, 3.5, -13], [3, 3, 8], 'scale', c, { rot: [0, s * 16, 0] })
      .box([x - (s < 0 ? 3 : -1), 3, -19], [5, 4, 7], 'scale', shade(c, 1.12))
      .box([x - (s < 0 ? 3 : -1), 4, -23], [1.5, 2, 4], 'bone', d)
      .box([x + (s < 0 ? 0.5 : 4.5), 4, -23], [1.5, 2, 4], 'bone', d);
  }
  m.bone('tail', [0, 6, 7], 'body', [38, 0, 0])
    .box([-2, 4, 6], [4, 4, 7], 'scale', c)
    .bone('tail2', [0, 6, 13], 'tail', [48, 0, 0])
    .box([-1.5, 4.5, 12], [3, 3, 7], 'scale', shade(c, 0.92))
    .bone('tail3', [0, 6, 19], 'tail2', [52, 0, 0])
    .box([-1.5, 4.5, 18], [3, 3, 7], 'scale', shade(c, 0.85))
    .box([-2, 4, 24], [4, 4, 4], 'scale', d)
    .box([-0.5, 5.5, 27.5], [1, 1, 4], 'glow', '#b8ff4a', { rot: [30, 0, 0] });
  [-4, 0, 4].forEach((z, i) => {
    m.bone('leg' + i * 2, [-5, 5, z], 'root', [0, 0, 0])
      .box([-12, 3, z - 0.5], [8, 1.5, 1.5], 'scale', d, { rot: [0, 0, 34], pivot: [-5, 4, z] })
      .bone('leg' + (i * 2 + 1), [5, 5, z], 'root')
      .box([4, 3, z - 0.5], [8, 1.5, 1.5], 'scale', d, { rot: [0, 0, -34], pivot: [5, 4, z] });
  });
  add(m);
}
/** 人型。o.robe=長衣, o.bone=骸骨体型 */
export function humanoid(id, o) {
  const m = new Model(id, { w: o.wide ?? 2.5, h: 2.8, off: 1.3, tex: o.tex ?? 128 });
  const S = o.thin ? 2 : 4,
    bm = o.mat ?? 'cloth',
    ax = o.thin ? 2 : 4;
  m.bone('root', [0, 0, 0])
    .bone('body', [0, 12, 0], 'root')
    .box([-4, 12, -2], [8, 12, 4], bm, o.body, { faces: o.bodyFace && { north: o.bodyFace } });
  o.bodyX?.(m);
  m.bone('head', [0, 24, 0], 'body').box([-4, 24, -4], [8, 8, 8], o.headMat ?? 'skin', o.head, {
    faces: { north: o.face, ...(o.headFaces ?? {}) },
  });
  o.headX?.(m);
  m.bone('arm_r', [-5, 22, 0], 'body').box([-4 - ax, 12, -S / 2], [ax, 12, S], o.armMat ?? bm, o.arm ?? o.body);
  o.armX?.(m, -1);
  o.weapon?.(m);
  m.bone('arm_l', [5, 22, 0], 'body').box([4, 12, -S / 2], [ax, 12, S], o.armMat ?? bm, o.arm ?? o.body);
  o.armX?.(m, 1);
  o.offhand?.(m);
  if (o.robe) {
    m.bone('leg_r', [0, 12, 0], 'root')
      .box([-4.5, 0, -3], [9, 12, 6], 'cloth', o.robe)
      .box([-5, 0, -3.5], [10, 3, 7], 'cloth', shade(o.robe, 0.8));
    m.bone('leg_l', [0, 12, 0], 'root');
  } else {
    m.bone('leg_r', [-2, 12, 0], 'root').box([-2 - S / 2, 0, -S / 2], [S, 12, S], o.legMat ?? bm, o.leg ?? o.body);
    o.legX?.(m, -1);
    m.bone('leg_l', [2, 12, 0], 'root').box([2 - S / 2, 0, -S / 2], [S, 12, S], o.legMat ?? bm, o.leg ?? o.body);
    o.legX?.(m, 1);
  }
  o.extra?.(m);
  return add(m);
}
const wrap = (c, o) => {
  const d = (o.v * 2 + (o.u >> 1) + o.s) % 6;
  return shade(d < 1 ? '#7a6a4c' : c, o.k * (0.9 + o.r * 0.14));
};
humanoid('mummy', {
  mat: wrap,
  headMat: wrap,
  body: '#cdbb92',
  head: '#d6c59c',
  face: [['........', '........', '........', '.KKK.KKK', '.KrK.KrK', '........'], {}],
  bodyX: m =>
    m
      .box([-4.5, 20, -2.6], [9, 4, 5], 'metal', '#c9992e', {
        tint: (c, a, v) => (a % 3 === 1 && v % 2 ? [40, 110, 160, 255] : null),
      })
      .box([-1, 6, -2.6], [2, 7, 1], 'cloth', '#2a6a8a'),
  headX: m =>
    m
      .box([-4.5, 29, -4.5], [9, 2, 9], 'metal', '#d8a83a')
      .box([2, 24, 4], [2, 5, 1], wrap, '#cdbb92', { rot: [24, 0, 0] }),
});
humanoid('sand_shaman', {
  body: '#b5793a',
  head: '#3a2c24',
  robe: '#a86a30',
  arm: '#a86a30',
  face: [['........', 'dddddddd', 'dOOddOOd', 'dOOddOOd', 'dddddddd', 'd.d..d.d', 'dddddddd'], { d: '#d8c49a' }],
  headX: m =>
    m
      .box([-4.5, 30, -4.5], [9, 3, 9], 'cloth', '#e6d2a4')
      .pair([-7, 31, -1], [3, 1, 1], 'bone', '#f0e4c4', { rot: [0, 0, 24] })
      .pair([-8.5, 32, -1], [1, 5, 1], 'bone', '#f0e4c4'),
  bodyX: m => m.box([-4.5, 19, -2.5], [9, 5, 5], 'cloth', '#e6d2a4').box([-1, 17, -3], [2, 2, 1], 'glow', '#ffb03a'),
  weapon: m =>
    m
      .box([-6.5, 2, -8], [1, 26, 1], 'bark', '#6a4a2c')
      .box([-7.5, 27, -9], [3, 3, 3], 'glow', '#ffc04a')
      .box([-8.5, 25, -7.8], [5, 1, 1], 'bone', '#efe2c0'),
});
export function golem(id, c, mat, eye, o = {}) {
  const m = new Model(id, { w: 3.5, h: 3.5, off: 1.5, tex: 128 });
  m.bone('root', [0, 0, 0])
    .bone('body', [0, 14, 0], 'root')
    .box([-9, 18, -5], [18, 13, 11], mat, c)
    .box([-6, 11, -4], [12, 8, 8], mat, shade(c, 0.85))
    .box([-3, 22, -6], [6, 6, 1], 'glow', eye)
    .pair([-13, 27, -4], [6, 6, 9], mat, shade(c, 1.08));
  m.bone('head', [0, 30, -3], 'body')
    .box([-4, 29, -9], [8, 8, 8], mat, shade(c, 1.05), {
      faces: {
        north: [['........', '........', 'KKKKKKKK', 'KeeKKeeK', 'KKKKKKKK', '........', '.K.KK.K.'], { e: glow(eye) }],
      },
    })
    .box([-5, 35, -10], [10, 2, 10], mat, shade(c, 0.8));
  o.head?.(m);
  for (const [n, s] of [
    ['arm_r', -1],
    ['arm_l', 1],
  ]) {
    m.bone(n, [s * 11, 29, 0], 'body');
    const x = s < 0 ? -15 : 9;
    m.box([x, 16, -3], [6, 12, 7], mat, shade(c, 0.92))
      .box([x - 0.5, 5, -4], [7, 11, 8], mat, shade(c, 1.04))
      .box([x + 0.5, 14.5, -3.5], [5, 2, 8], o.joint ?? 'rock', o.jc ?? shade(c, 0.5));
  }
  m.bone('leg_r', [-4, 12, 0], 'root')
    .box([-8, 0, -4], [7, 12, 8], mat, shade(c, 0.8))
    .bone('leg_l', [4, 12, 0], 'root')
    .box([1, 0, -4], [7, 12, 8], mat, shade(c, 0.8));
  return add(m);
}
golem('sand_golem', '#cfae6e', 'rock', '#4ad8ff', {
  joint: 'metal',
  jc: '#c9992e',
  head: m => m.box([-3, 37, -8], [6, 3, 6], 'metal', '#c9992e'),
});
// ---- 雪 ----
export function spirit(id, c, core, mat, flame) {
  const m = new Model(id, { w: 2, h: 2, off: 1 });
  m.bone('root', [0, 0, 0])
    .bone('body', [0, 14, 0], 'root')
    .box([-4, 10, -4], [8, 8, 8], mat, c, {
      faces: {
        north: [
          ['........', '........', 'KK....KK', 'KEK..KEK', '.KK..KK.', '........', '..KKKK..'],
          { E: glow('#ffffff') },
        ],
      },
    })
    .box([-3, 18, -3], [6, 2, 6], mat, shade(c, 1.1));
  if (flame)
    m.box([-2, 20, -2], [4, 3, 4], 'glow', '#ffb03a')
      .box([-1, 23, -1], [2, 3, 2], 'glow', '#ffe27a')
      .pair([-5, 15, -1], [2, 5, 2], 'glow', '#ff8a2a', { rot: [0, 0, -20] });
  else m.box([-1, 19, -1], [2, 7, 2], mat, c).pair([-4, 18, -1], [2, 5, 2], mat, c, { rot: [0, 0, -24] });
  m.box([-2.5, 7, -2.5], [5, 3, 5], mat, shade(c, 0.9)).box([-1.5, 3, -1.5], [3, 4, 3], mat, shade(c, 0.8));
  m.bone('ring', [0, 13, 0], 'root');
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2,
      x = Math.cos(a) * 9,
      z = Math.sin(a) * 9;
    m.box([x - 1, 11, z - 1], [2, 5, 2], flame ? 'glow' : mat, core, { rot: [18, k * 90, 0] });
  }
  return add(m);
}
spirit('ice_spirit', '#8fd8f4', '#bff4ff', 'frost');
spirit('fire_spirit', '#d8481c', '#ffb03a', 'magma', true);
{
  const m = new Model('yeti', { w: 3, h: 3.2, off: 1.4, tex: 128 }),
    f = '#e8eef2',
    s = '#7f9ab4';
  m.bone('root', [0, 0, 0])
    .bone('body', [0, 12, 0], 'root')
    .box([-8, 12, -5], [16, 15, 10], 'fur', f)
    .box([-5, 13, -5.6], [10, 9, 1], 'skin', s)
    .box([-7, 25, -4], [14, 4, 9], 'fur', shade(f, 0.94));
  m.bone('head', [0, 27, -3], 'body')
    .box([-5, 25, -10], [10, 9, 8], 'fur', f, {
      faces: {
        north: [
          [
            '..........',
            '.ssssssss.',
            '.KKssssKK.',
            '.KrKssKrK.',
            '.ssssssss.',
            '.sKKKKKKs.',
            '.sKWssWKs.',
            '.sWssssWs.',
          ],
          { s },
        ],
      },
    })
    .pair([-8, 30, -7], [3, 2, 2], 'bone', '#b7a98c')
    .pair([-9, 31, -7], [2, 5, 2], 'bone', '#d8ccb0', { rot: [0, 0, 10] });
  for (const [n, q] of [
    ['arm_r', -1],
    ['arm_l', 1],
  ]) {
    const x = q < 0 ? -14 : 8;
    m.bone(n, [q * 9, 25, 0], 'body')
      .box([x, 6, -3], [6, 21, 7], 'fur', shade(f, 0.95))
      .box([x, 3, -3.5], [6, 4, 7], 'skin', s)
      .box([x + 0.5, 1.5, -4], [1, 2, 1], 'bone', '#444')
      .box([x + 2.5, 1.5, -4], [1, 2, 1], 'bone', '#444')
      .box([x + 4.5, 1.5, -4], [1, 2, 1], 'bone', '#444');
  }
  m.bone('leg_r', [-4, 11, 0], 'root')
    .box([-7.5, 0, -3.5], [6, 12, 7], 'fur', shade(f, 0.88))
    .box([-7.5, 0, -5.5], [6, 2, 2], 'skin', s)
    .bone('leg_l', [4, 11, 0], 'root')
    .box([1.5, 0, -3.5], [6, 12, 7], 'fur', shade(f, 0.88))
    .box([1.5, 0, -5.5], [6, 2, 2], 'skin', s);
  add(m);
}
// ---- 火山 ----
{
  const m = new Model('salamander', { w: 3.5, h: 1.8, off: 0.6, tex: 128 }),
    c = '#b03a1e',
    d = '#4a1c16';
  m.bone('root', [0, 0, 0])
    .bone('body', [0, 5, 0], 'root')
    .box([-5, 3, -8], [10, 6, 17], 'scale', c, {
      tint: (q, a, v, w, h, f) => (f === 'down' ? shade('#e8a04a', 0.8) : null),
    });
  for (let k = 0; k < 5; k++)
    m.box([-1, 9, -7 + k * 3.4], [2, k % 2 ? 3 : 4, 2], 'glow', k % 2 ? '#ffd24a' : '#ff8a2a');
  m.bone('head', [0, 6, -8], 'body')
    .box([-4, 4, -16], [8, 5, 8], 'scale', c, {
      faces: {
        north: [['........', '.KK..KK.', '........', 'KKKKKKKK', '........'], {}],
        east: [['........', '..KKK...', '..KOK...'], {}],
        west: [['........', '...KKK..', '...KOK..'], {}],
      },
    })
    .pair([-4, 9, -11], [2, 3, 3], 'bone', d)
    .bone('jaw', [0, 4, -9], 'head')
    .box([-3.5, 2.5, -15.5], [7, 2, 7], 'scale', shade(c, 0.75));
  m.bone('tail', [0, 6, 9], 'body')
    .box([-3, 3.5, 8], [6, 5, 9], 'scale', shade(c, 0.92))
    .bone('tail2', [0, 6, 17], 'tail')
    .box([-2, 4, 16], [4, 4, 9], 'scale', shade(c, 0.84))
    .box([-1.5, 3.5, 24], [3, 6, 4], 'glow', '#ff9a2a');
  [
    [-8, -6],
    [4, -6],
    [-8, 4],
    [4, 4],
  ].forEach(([x, z], i) =>
    m
      .bone('leg' + i, [x < 0 ? -5 : 5, 5, z + 2], 'root')
      .box([x, 0, z], [4, 6, 4], 'scale', shade(c, 0.86))
      .box([x, 0, z - 1.5], [4, 1, 2], 'bone', d),
  );
  add(m);
}
humanoid('ash_skeleton', {
  thin: true,
  mat: 'bone',
  headMat: 'bone',
  body: '#6e6660',
  head: '#8a8078',
  face: [['........', '........', 'KKK..KKK', 'KOK..KOK', '...KK...', '........', 'KWKWKWKW'], {}],
  bodyFace: [
    [
      '.KKKKKK.',
      'K......K',
      '.KKKKKK.',
      'K......K',
      '.KKKKKK.',
      'K..OO..K',
      '.KKKKKK.',
      '...KK...',
      '...KK...',
      '...KK...',
    ],
    {},
  ],
  bodyX: m => m.box([-4.5, 20, -2.5], [4, 4, 5], 'metal', '#5a4038'),
  headX: m => m.box([-4.5, 29, -4.5], [9, 3, 9], 'metal', '#54403a').box([-1, 32, -4], [2, 3, 7], 'cloth', '#a8321e'),
  weapon: m =>
    m
      .box([-5.5, 12, -7], [1, 2, 6], 'bark', '#3a2a22')
      .box([-6, 11, -9], [2, 4, 1], 'metal', '#6a5a50')
      .box([-5.5, 11.5, -23], [1, 3, 14], (c, o) => (o.v === 0 ? glow('#ff9a3a') : MAT.metal(c, o)), '#8c7c74'),
});
golem('lava_golem', '#3c3436', 'magma', '#ffb03a', { joint: 'glow', jc: '#ff7a18' });
// ---- 城 ----
export const knight = (id, c, trim, eye, o = {}) =>
  humanoid(id, {
    mat: 'metal',
    headMat: 'metal',
    body: c,
    head: c,
    leg: shade(c, 0.85),
    tex: 128,
    face: [
      ['........', 'tttttttt', 'KKKKKKKK', 'KeeKKeeK', 'KKKKKKKK', '.tKttKt.', '..K..K..', '..K..K..'],
      { t: trim, e: glow(eye) },
    ],
    bodyX: m => {
      m.box([-4.5, 17, -2.8], [9, 7, 6], 'metal', shade(c, 1.12), {
        faces: {
          north: [['tt.....tt', '.tt...tt.', '..tttt...', '...ee....', '...ee....'], { t: trim, e: glow(eye) }],
        },
      }).box([-4.5, 11, -2.6], [9, 3, 5], 'metal', trim);
      o.body?.(m);
    },
    headX: m => {
      m.box([-4.5, 28, -4.5], [9, 5, 9], 'metal', shade(c, 1.1));
      o.head?.(m);
    },
    armX: (m, s) => {
      m.box([s < 0 ? -9 : 3.5, 20, -3], [5.5, 5, 6], 'metal', shade(c, 1.15)).box(
        [s < 0 ? -9 : 3.5, 20, -3.2],
        [5.5, 1, 6.4],
        'metal',
        trim,
      );
    },
    legX: (m, s) => m.box([s < 0 ? -4.4 : -0.0, 0, -2.6], [4.4, 5, 5.2], 'metal', shade(c, 0.95)),
    weapon: o.weapon,
    offhand: o.offhand,
    extra: o.extra,
  });
const sword =
  (c, len, w = 3, gl) =>
  m =>
    m
      .box([-6.5, 12.5, -5], [1, 1, 6], 'bark', '#2a2028')
      .box([-8, 12, -6], [4, 2, 1], 'metal', '#8a6a2a')
      .box(
        [-6.5, 13 - w / 2, -6 - len],
        [1, w, len],
        (q, o) => (gl && (o.v === 0 || o.v === o.h - 1) ? glow(gl) : MAT.metal(q, o)),
        c,
      );
knight('night_soldier', '#4a4a5c', '#8a7ab0', '#c98bff', {
  weapon: sword('#9aa0b4', 14),
  offhand: m =>
    m.box([7.5, 11, -5], [1, 12, 9], 'metal', '#3c3a50', {
      faces: {
        east: [
          ['.........', '..ttttt..', '..t...t..', '..t.e.t..', '..teeet..', '..t.e.t..', '..t...t..', '...ttt...'],
          { t: '#8a7ab0', e: glow('#c98bff') },
        ],
      },
    }),
});
humanoid('shadow_mage', {
  body: '#2e2440',
  head: '#120c1c',
  robe: '#2a2038',
  arm: '#34284a',
  face: [['........', '........', '.KKKKKK.', '.PPKKPP.', '..PKKP..', '.KKKKKK.', '.KKKKKK.'], { K: '#08050e' }],
  headX: m =>
    m
      .box([-5, 30, -5], [10, 4, 10], 'cloth', '#3a2c54')
      .box([-5, 23, -4.6], [2, 8, 9.6], 'cloth', '#3a2c54')
      .box([3, 23, -4.6], [2, 8, 9.6], 'cloth', '#3a2c54')
      .box([-5, 23, 3], [10, 8, 2], 'cloth', '#3a2c54')
      .box([-2, 33, 0], [4, 4, 5], 'cloth', '#3a2c54', { rot: [-30, 0, 0] }),
  bodyX: m =>
    m.box([-4.6, 12, -2.6], [9.2, 2, 5.2], 'metal', '#8a6ab8').box([-1, 14, -3], [2, 9, 1], 'cloth', '#7a4ab0'),
  weapon: m =>
    m
      .box([-6.5, 1, -7], [1, 28, 1], 'metal', '#4a3a5a')
      .box([-8, 28, -8.5], [4, 4, 4], 'glow', '#b060ff')
      .box([-9, 27, -7], [6, 1, 1], 'metal', '#8a6ab8'),
});
{
  const m = new Model('gargoyle', { w: 3.5, h: 2.5, off: 1, tex: 64 }),
    c = '#3a3444';
  m.bone('root', [0, 0, 0])
    .bone('body', [0, 12, 0], 'root')
    .box([-3.5, 8, -2.5], [7, 9, 5], 'rock', c)
    .box([-2, 11, -3], [4, 4, 1], 'glow', '#a04aff');
  m.bone('head', [0, 17, -1], 'body')
    .box([-3, 16, -5], [6, 6, 6], 'rock', shade(c, 1.1), {
      faces: { north: [['......', 'KK..KK', 'KPKKPK', '......', 'KWKKWK', '.KKKK.'], {}] },
    })
    .pair([-4, 20, -2], [2, 4, 2], 'bone', '#7a6a8a', { rot: [-14, 0, -20] });
  for (const [n, s] of [
    ['wing_r', -1],
    ['wing_l', 1],
  ]) {
    m.bone(n, [s * 2, 15, 2], 'body', [0, s * 12, 0]);
    const x = s < 0 ? -16 : 2;
    m.box([x, 16, 2], [14, 1.5, 1.5], 'rock', shade(c, 0.8)).box(
      [x, 6, 2.5],
      [14, 10, 1],
      (q, o) => {
        const e = o.v > 6 + Math.abs(((o.u + 1) % 5) - 2) * 1.4;
        return e && (o.f === 'north' || o.f === 'south')
          ? [0, 0, 0, 0]
          : shade(o.u % 5 === 4 ? '#4a3c5c' : '#5a3a72', o.k * (0.85 + o.r * 0.2));
      },
      c,
    );
  }
  m.bone('leg_r', [-2, 8, 0], 'body')
    .box([-3, 3, -1.5], [2.5, 5, 3], 'rock', shade(c, 0.85))
    .box([-3, 2, -3], [2.5, 1, 3], 'bone', '#6a5a7a')
    .bone('leg_l', [2, 8, 0], 'body')
    .box([0.5, 3, -1.5], [2.5, 5, 3], 'rock', shade(c, 0.85))
    .box([0.5, 2, -3], [2.5, 1, 3], 'bone', '#6a5a7a')
    .bone('tail', [0, 9, 2], 'body', [-30, 0, 0])
    .box([-1, 8, 2], [2, 2, 9], 'rock', shade(c, 0.8));
  add(m);
}
knight('black_knight', '#26242e', '#a8842e', '#ff5a4a', {
  weapon: sword('#5c5868', 20, 5, '#ff5a4a'),
  head: m =>
    m
      .pair([-7, 31, -1], [3, 2, 2], 'bone', '#8a8078', { rot: [0, 0, 18] })
      .pair([-8, 32, -1], [2, 5, 2], 'bone', '#a89c90'),
  extra: m => m.bone('cape', [0, 24, 2.5], 'body', [6, 0, 0]).box([-5, 4, 2.6], [10, 20, 1], 'cloth', '#7a1c24'),
});

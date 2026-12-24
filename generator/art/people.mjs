// 住人のモデル。NPCS の並び順が aster:npc の variant 番号になる
import { Model, glow, MAT } from './model.mjs';
import { shade, blend } from './canvas.mjs';
import { hash3 } from '../lib/noise.mjs';
import { M as EN, humanoid } from './enemies.mjs';
const before = new Set(Object.keys(EN));
const K = '#2a1c18',
  W = '#f8f8f4';
const SKIN = '#e8b890',
  SKIN2 = '#c98d62',
  SKIN3 = '#f2cdaa';
const face = (eye, o = {}) => [
  [
    '........',
    '........',
    '........',
    o.brow ? 'bb.bb.bb'.replace('.bb.', '....') : '........',
    '.WE..EW.',
    '...nn...',
    o.mouth ?? '...mm...',
    '........',
  ],
  { W, E: eye, n: o.n ?? '#d49a74', m: o.m ?? '#a85a4a', b: o.brow ?? K },
];
/** 髪: 前髪+側面+後ろ。len=後ろ髪の長さ */
const hair =
  (c, len = 8, fringe = 2) =>
  m => {
    m.box([-4.5, 30, -4.5], [9, 2.6, 9], 'fur', c)
      .box([-4.5, 32 - fringe - 1, -4.7], [9, fringe, 1], 'fur', c)
      .box([-4.5, 32 - len, 3.2], [9, len, 1.6], 'fur', shade(c, 0.92))
      .box([-4.7, 27, -2.5], [1, 5, 7], 'fur', shade(c, 0.96))
      .box([3.7, 27, -2.5], [1, 5, 7], 'fur', shade(c, 0.96));
  };
const beard =
  (c, l = 5) =>
  m =>
    m.box([-4.2, 27 - l, -4.9], [8.4, l, 1.6], 'fur', c).box([-1.5, 26.2, -5.2], [3, 1.4, 1], 'fur', shade(c, 1.08));
const person = (id, o) =>
  humanoid('npc_' + id, {
    tex: 64,
    armMat: 'cloth',
    ...o,
    face: o.face ?? face(o.eye ?? '#4a3424', o),
    headX: m => (o.hx ?? []).forEach(f => f(m)),
    bodyX: m => (o.bx ?? []).forEach(f => f(m)),
    extra: m => {
      for (const b of m.bones)
        if (/^arm/.test(b.name)) {
          const s = b.name.endsWith('_r') ? -1 : 1;
          m.cur = b;
          m.box([s < 0 ? -8.1 : 3.9, 11.8, -2.1], [4.2, 2, 4.2], 'skin', o.head);
        }
      (o.ex ?? []).forEach(f => f(m));
    },
  });
const belt =
  (c, b = '#e0b040') =>
  m =>
    m.box([-4.3, 11.5, -2.4], [8.6, 2, 4.8], 'cloth', c).box([-1, 11.4, -2.8], [2, 2, 1], 'metal', b);
const apron = c => m =>
  m
    .box([-3.5, 5, -2.7], [7, 14, 1], 'cloth', c)
    .box([-3, 18, -2.6], [1, 6, 1], 'cloth', c)
    .box([2, 18, -2.6], [1, 6, 1], 'cloth', c);
const held = f => m => {
  m.cur = m.bones.find(b => b.name === 'arm_r');
  f(m);
};
// 0: 案内の精霊トモリ
{
  const m = new Model('npc_tomori', { w: 1.5, h: 2, off: 0.8 });
  m.bone('root', [0, 0, 0])
    .bone('body', [0, 14, 0], 'root')
    .box([-3, 11, -3], [6, 6, 6], 'glow', '#ffd98a', {
      faces: { north: [['......', '.K..K.', '.K..K.', '......', '..KK..'], { K: '#5a3414' }] },
    })
    .box([-2, 17, -2], [4, 2, 4], 'glow', '#ffe9b0')
    .box([-1, 19, -1], [2, 3, 2], 'glow', '#fff4d0')
    .box([-2, 8.5, -2], [4, 3, 4], 'glow', '#ffc45a')
    .box([-1, 6, -1], [2, 3, 2], 'glow', '#ff9f3a');
  for (const [n, s] of [
    ['wing_r', -1],
    ['wing_l', 1],
  ])
    m.bone(n, [s * 2, 15, 2.5], 'body').box(
      [s < 0 ? -10 : 2, 11, 2.5],
      [8, 9, 1],
      (c, o) => {
        if (o.f !== 'north' && o.f !== 'south') return [0, 0, 0, 0];
        const x = s < 0 === (o.f === 'north') ? o.u : 7 - o.u;
        const d = Math.hypot((x - 3.5) / 4.2, (o.v - 4) / 4.6);
        return d > 1 ? [0, 0, 0, 0] : glow(d > 0.72 ? '#8fe6ff' : '#e6faff');
      },
      '#fff',
    );
  m.pal = {};
  EN[m.id] = m.build();
}
// 1: 長老セイラン
person('elder', {
  body: '#5a6a9a',
  head: SKIN,
  robe: '#4c5c8c',
  arm: '#5a6a9a',
  eye: '#3a5a7a',
  hx: [hair('#e8e8e4', 10, 1), beard('#f0f0ec', 9)],
  bx: [belt('#d8c48a'), m => m.box([-4.4, 20, -2.5], [8.8, 4, 5], 'cloth', '#d8c48a')],
  ex: [
    held(m =>
      m
        .box([-6.5, 0, -5], [1, 30, 1], 'bark', '#7a5a34')
        .box([-7.5, 29, -6], [3, 4, 3], 'glow', '#ffe08a')
        .box([-8, 28, -5.5], [4, 1, 2], 'bark', '#7a5a34'),
    ),
  ],
});
// 2: ギルド受付ミナ
person('guild', {
  body: '#3f7a5a',
  head: SKIN3,
  leg: '#4a3a34',
  eye: '#3a7a4a',
  hx: [
    hair('#a8582e', 7, 2),
    m =>
      m
        .box([-1.5, 22, 4], [3, 9, 2.4], 'fur', '#a8582e', { rot: [12, 0, 0] })
        .box([-2, 30, 3.6], [4, 2, 2], 'cloth', '#e6d27a'),
  ],
  bx: [
    belt('#4a3a34'),
    m =>
      m
        .box([-1.5, 14, -2.8], [3, 10, 1], 'cloth', '#f0e8d8')
        .box([-1, 22, -3], [2, 2, 1], 'cloth', '#c8423a')
        .box([-4.6, 5, -2.6], [9.2, 7, 5.2], 'cloth', '#36694d'),
  ],
});
// 3: 女将ハンナ
person('inn', {
  body: '#b85a4a',
  head: SKIN,
  robe: '#a04a3e',
  arm: '#f0e6d8',
  hx: [
    hair('#6a3a24', 6, 2),
    m => m.box([-2.5, 32, 0], [5, 4, 5], 'fur', '#6a3a24').box([-4.8, 31, -4.8], [9.6, 1.4, 9.6], 'cloth', '#f4ecdc'),
  ],
  bx: [apron('#f4ecdc')],
});
// 4: 鍛冶師ガンド
person('smith', {
  body: '#7a6a5a',
  head: SKIN2,
  leg: '#4a4038',
  arm: SKIN2,
  armMat: 'skin',
  brow: '#5a2a18',
  hx: [hair('#5a2a18', 5, 1), beard('#6a3420', 7)],
  bx: [apron('#5a3a26'), belt('#3a2a20')],
  ex: [
    held(m => m.box([-6.5, 11, -8], [1, 1, 8], 'bark', '#6a4a2c').box([-8, 9.5, -11], [4, 4, 3], 'metal', '#8a8a92')),
  ],
});
// 5: 防具屋リゼ
person('armorer', {
  body: '#4a5f7a',
  head: SKIN3,
  leg: '#3a3440',
  arm: '#d8ccb8',
  eye: '#4a6a9a',
  hx: [hair('#d8b45a', 12, 2), m => m.box([-4.8, 29.4, -4.8], [9.6, 1.6, 9.6], 'cloth', '#3a8a9a')],
  bx: [m => m.box([-4.4, 16, -2.5], [8.8, 8, 5], 'metal', '#8a9ab0'), belt('#5a3a26')],
});
// 6: 道具屋ポポ
person('item', {
  body: '#8a5aa8',
  head: SKIN,
  leg: '#5a4a34',
  arm: '#f0e0b8',
  hx: [
    hair('#4a3424', 5, 2),
    m =>
      m
        .box([-6, 31, -6], [12, 1.2, 12], 'cloth', '#c8862e')
        .box([-4, 32, -4], [8, 5, 8], 'cloth', '#d8963a')
        .box([-4.2, 32, -4.2], [8.4, 1.4, 8.4], 'cloth', '#7a3a8a')
        .box([3, 32, 1], [1, 7, 2], 'leaf', '#5fc3e8', { rot: [0, 0, -16] }),
  ],
  bx: [
    belt('#5a3a26'),
    m =>
      m
        .box([-4, 12, 2.2], [8, 11, 5], 'cloth', '#8a6238')
        .box([-4.4, 22, 2], [8.8, 3, 5.6], 'cloth', '#a87a48')
        .box([-3, 14, 7], [6, 4, 1], 'cloth', '#a87a48'),
  ],
  mouth: '..mmmm..',
});
// 7: 導師オルド
person('class', {
  body: '#f0ead8',
  head: SKIN2,
  robe: '#e8e0c8',
  arm: '#f0ead8',
  eye: '#7a5a1a',
  brow: '#c8c8c8',
  hx: [
    hair('#c8c8c8', 6, 1),
    beard('#d8d8d8', 4),
    m =>
      m.box([-4.8, 29.6, -4.8], [9.6, 1.4, 9.6], 'metal', '#e0b040').box([-1, 30, -5.4], [2, 2, 1], 'glow', '#8fe6ff'),
  ],
  bx: [
    m => m.box([-1.5, 1, -3.4], [3, 21, 1], 'cloth', '#c8a03a').box([-4.5, 19, -2.7], [9, 5, 5.4], 'cloth', '#c8a03a'),
  ],
});
// 8: 星読みルナ
person('astro', {
  body: '#4a3a86',
  head: SKIN3,
  robe: '#3e307a',
  arm: '#4a3a86',
  eye: '#8a4ac8',
  hx: [
    hair('#b8a8e8', 14, 2),
    m =>
      m
        .box([-6, 31, -6], [12, 1.2, 12], 'cloth', '#3a2c70')
        .box([-4, 32, -4], [8, 4, 8], 'cloth', '#3a2c70')
        .box([-2.5, 36, -2], [5, 4, 5], 'cloth', '#3a2c70', { rot: [-12, 0, 0] })
        .box([-1, 39, 0], [2, 4, 2], 'cloth', '#3a2c70', { rot: [-30, 0, 0] })
        .box([-1, 32, -5], [2, 2, 1], 'glow', '#ffe27a'),
  ],
  bx: [
    m => m.box([-4.4, 12, -2.5], [8.8, 1.6, 5], 'metal', '#e0b040').box([-1, 18, -2.8], [2, 2, 1], 'glow', '#ffe27a'),
  ],
});
// 9: 司書ノエル
person('library', {
  body: '#6a4a3a',
  head: SKIN3,
  robe: '#5a3e30',
  arm: '#e8dcc4',
  eye: '#3a5a4a',
  hx: [
    hair('#3a4a3a', 9, 3),
    m =>
      m
        .box(
          [-3.8, 26.6, -4.9],
          [3, 3, 1],
          (c, o) => (o.f === 'north' && !(o.u === 1 && o.v === 1) ? shade('#c8a03a', 1) : [0, 0, 0, 0]),
          '#c8a03a',
        )
        .box(
          [0.8, 26.6, -4.9],
          [3, 3, 1],
          (c, o) => (o.f === 'north' && !(o.u === 1 && o.v === 1) ? shade('#c8a03a', 1) : [0, 0, 0, 0]),
          '#c8a03a',
        ),
  ],
  ex: [
    m => {
      m.cur = m.bones.find(b => b.name === 'arm_l');
      m.box([4, 10, -5], [2, 7, 5], 'cloth', '#a83a34').box([5.6, 10.5, -4.6], [1, 6, 4.4], 'plain', '#f4ecd8');
    },
  ],
});
// 10: 農夫ロブ
person('farmer', {
  body: '#c8b48a',
  head: SKIN2,
  leg: '#4a5f8a',
  arm: '#c8b48a',
  hx: [
    hair('#8a5a2e', 5, 1),
    m => m.box([-7, 31, -7], [14, 1, 14], 'cloth', '#e0c468').box([-4.5, 32, -4.5], [9, 3, 9], 'cloth', '#e8d07a'),
  ],
  bx: [
    m =>
      m
        .box([-4.3, 12, -2.4], [8.6, 7, 4.8], 'cloth', '#4a5f8a')
        .box([-3, 19, -2.5], [1.4, 5, 5], 'cloth', '#4a5f8a')
        .box([1.6, 19, -2.5], [1.4, 5, 5], 'cloth', '#4a5f8a'),
  ],
});
// 11: 少年トト
person('kid', {
  body: '#d8a03a',
  head: SKIN3,
  leg: '#5a4a6a',
  arm: '#d8a03a',
  eye: '#2a4a8a',
  hx: [hair('#d86a2a', 5, 2), m => m.box([-1, 33, -1], [2, 3, 2], 'fur', '#d86a2a', { rot: [0, 0, 20] })],
  bx: [
    m => m.box([-4.6, 21, -2.7], [9.2, 3, 5.4], 'cloth', '#c8323c').box([1, 13, 2.2], [3, 9, 1], 'cloth', '#c8323c'),
  ],
  mouth: '..mmmm..',
});
// 12: ご隠居ヨハン
person('oldman', {
  body: '#7a7a6a',
  head: SKIN,
  leg: '#5a5044',
  arm: '#7a7a6a',
  brow: '#f0f0ec',
  hx: [m => m.box([-4.6, 26, -1], [9.2, 4, 5.6], 'fur', '#f0f0ec'), beard('#f0f0ec', 3)],
  bx: [
    m =>
      m.box([-4.4, 13, -2.5], [8.8, 11, 5], 'cloth', '#8a6a4a', {
        tint: (c, a, v, w, h, f) => (f === 'north' && a > 2 && a < 6 ? shade('#e8dcc4', 0.95) : null),
      }),
  ],
  ex: [
    held(m => m.box([-6.5, 0, -4], [1, 13, 1], 'bark', '#6a4a2c').box([-6.5, 12, -5], [1, 1, 3], 'bark', '#6a4a2c')),
  ],
});
// 13: 門番・守備隊長
person('guard', {
  body: '#8a929e',
  head: SKIN,
  mat: 'metal',
  armMat: 'metal',
  legMat: 'metal',
  arm: '#8a929e',
  leg: '#6a727e',
  hx: [
    m =>
      m
        .box([-4.6, 28.6, -4.6], [9.2, 4.6, 9.2], 'metal', '#9aa2ae')
        .box([-4.7, 24, -1], [1.4, 5, 5.6], 'metal', '#8a929e')
        .box([3.3, 24, -1], [1.4, 5, 5.6], 'metal', '#8a929e')
        .box([-4.6, 24, 3.4], [9.2, 5, 1.4], 'metal', '#8a929e')
        .box([-1, 33, -3], [2, 3, 8], 'fur', '#c8323c'),
  ],
  bx: [
    m =>
      m.box([-3.5, 5, -2.8], [7, 18, 1], 'cloth', '#c8423a', {
        faces: {
          north: [
            ['.......', '.......', '...Y...', '..YYY..', '.YYYYY.', '..YYY..', '...Y...'],
            { Y: '#f0d060' },
            0,
            3,
          ],
        },
      }),
    belt('#4a3a2a'),
  ],
  ex: [
    held(m => m.box([-6.5, 0, -4], [1, 32, 1], 'bark', '#7a5a34').box([-7, 31, -4.5], [2, 6, 2], 'metal', '#c8d0d8')),
  ],
});
// 14: 釣り人ゲン
person('fisher', {
  body: '#3a6a7a',
  head: SKIN2,
  leg: '#6a6a4a',
  arm: '#d8ccb0',
  brow: '#4a4a4a',
  hx: [
    hair('#4a4a4a', 4, 1),
    beard('#5a5a5a', 2),
    m =>
      m.box([-5.5, 31, -5.5], [11, 1, 11], 'cloth', '#5a7a4a').box([-4.2, 32, -4.2], [8.4, 3, 8.4], 'cloth', '#64884f'),
  ],
  bx: [belt('#4a3a2a')],
  ex: [held(m => m.box([-6.5, 11, -18], [1, 1, 20], 'bark', '#8a6a3a', { rot: [28, 0, 0], pivot: [-6, 12, 0] }))],
});
// 15: 森の隠者
person('hermit', {
  body: '#4a5a3a',
  head: SKIN2,
  robe: '#425234',
  arm: '#4a5a3a',
  eye: '#5a8a3a',
  hx: [
    beard('#a8a890', 8),
    m =>
      m
        .box([-5, 30.4, -5], [10, 3, 10], 'cloth', '#3a4a2e')
        .box([-5, 23, -4], [1.4, 8, 9], 'cloth', '#3a4a2e')
        .box([3.6, 23, -4], [1.4, 8, 9], 'cloth', '#3a4a2e')
        .box([-5, 23, 3.6], [10, 8, 1.4], 'cloth', '#3a4a2e')
        .box([-3, 33, -3], [2, 2, 2], 'leaf', '#7ab04a'),
  ],
  bx: [m => m.box([-4.4, 11, -2.5], [8.8, 1.6, 5], 'bark', '#6a4a2c')],
  ex: [
    held(m => m.box([-6.5, 0, -5], [1, 28, 1], 'bark', '#5a4228').box([-7.5, 27, -6], [3, 3, 3], 'leaf', '#7ab04a')),
  ],
});
// 16: 隊商長サリム
person('salim', {
  body: '#f0e6d0',
  head: SKIN2,
  robe: '#e8dcc0',
  arm: '#f0e6d0',
  brow: K,
  hx: [
    beard('#2a1c18', 3),
    m =>
      m
        .box([-4.8, 30, -4.8], [9.6, 4, 9.6], 'cloth', '#c8543a')
        .box([-4.4, 33, -4.4], [8.8, 2, 8.8], 'cloth', '#d8664a')
        .box([-1, 31, -5.6], [2, 2, 1], 'glow', '#4ad8ff')
        .box([-4, 22, 3.4], [8, 9, 1.2], 'cloth', '#c8543a'),
  ],
  bx: [
    m =>
      m
        .box([-4.5, 11, -2.6], [9, 3, 5.2], 'cloth', '#c8543a')
        .box([-4.4, 14, -2.6], [2, 10, 5.2], 'cloth', '#3a7a8a')
        .box([2.4, 14, -2.6], [2, 10, 5.2], 'cloth', '#3a7a8a'),
  ],
});
// 17: 山守ユキ
person('yuki', {
  body: '#6a8ab0',
  head: SKIN3,
  leg: '#4a4a5a',
  arm: '#6a8ab0',
  eye: '#3a7ab8',
  hx: [
    hair('#e6ecf4', 11, 2),
    m =>
      m
        .box([-5, 30, -5], [10, 3.6, 10], 'fur', '#f0f0ec')
        .box([-6.4, 26, -2], [2, 4, 4], 'fur', '#f0f0ec')
        .box([4.4, 26, -2], [2, 4, 4], 'fur', '#f0f0ec'),
  ],
  bx: [
    m =>
      m
        .box([-4.8, 20.6, -3], [9.6, 3.6, 6], 'fur', '#f0f0ec')
        .box([-4.7, 6, -2.7], [9.4, 7, 5.4], 'cloth', '#5a7aa0')
        .box([-4.8, 5, -2.9], [9.6, 1.6, 5.8], 'fur', '#f0f0ec'),
    belt('#7a5a3a'),
  ],
});
// 18: 火山学者イグナ
person('igna', {
  body: '#a83a2e',
  head: SKIN,
  leg: '#3a3440',
  arm: '#a83a2e',
  eye: '#a85a1a',
  hx: [
    hair('#c8322a', 8, 2),
    m =>
      m
        .box([-4.7, 30, -5.3], [9.4, 2, 1], 'cloth', '#3a2a22')
        .box([-3.6, 29.6, -5.8], [3, 3, 1], 'glow', '#ffb84a')
        .box([0.6, 29.6, -5.8], [3, 3, 1], 'glow', '#ffb84a'),
  ],
  bx: [
    m => m.box([-4.6, 5, -2.6], [9.2, 8, 5.2], 'cloth', '#94322a').box([-1, 5, -2.9], [2, 19, 1], 'metal', '#e0b040'),
    belt('#3a2a22'),
  ],
});
export const NPCS = [
  'tomori',
  'elder',
  'guild',
  'inn',
  'smith',
  'armorer',
  'item',
  'class',
  'astro',
  'library',
  'farmer',
  'kid',
  'oldman',
  'guard',
  'fisher',
  'hermit',
  'salim',
  'yuki',
  'igna',
];
export const M = Object.fromEntries(Object.entries(EN).filter(([k]) => !before.has(k)));

// 住人のモデル。NPCS の並び順が aster:npc の番号(aster:v)になる
//   手に持つ物は hands.mjs、姿勢としぐさは gestures.mjs にある
import { Model, glow } from './model.mjs';
import { shade } from './canvas.mjs';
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
    o.cheek ? 'cc.nn.cc' : '...nn...',
    o.mouth ?? '...mm...',
    '........',
  ],
  { W, E: eye, n: o.n ?? '#d49a74', m: o.m ?? '#a85a4a', b: o.brow ?? K, c: o.cheek },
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
/** かぶり物の下の、短い髪。寝るときにかぶり物を脱ぐと見える */
const crop = c => m =>
  m.box([-4.3, 29.6, -4.3], [8.6, 2.8, 8.6], 'fur', c).box([-4.3, 26, 0], [8.6, 5, 4.35], 'fur', shade(c, 0.94));
const beard =
  (c, l = 5) =>
  m =>
    m.box([-4.2, 27 - l, -4.9], [8.4, l, 1.6], 'fur', c).box([-1.5, 26.2, -5.2], [3, 1.4, 1], 'fur', shade(c, 1.08));
const person = (id, o) =>
  humanoid('npc_' + id, {
    tex: 64,
    armMat: 'cloth',
    wide: 4.6, // 横になると広がるので、そのぶんも描く範囲に入れる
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
      if (o.robe) {
        // すそは1枚なので、足とは別にゆらす。歩く足は、すその下からのぞかせる
        m.bones.find(b => b.name === 'leg_r').name = 'skirt';
        m.bones = m.bones.filter(b => b.name !== 'leg_l');
        for (const s of [-1, 1])
          m.bone(s < 0 ? 'foot_r' : 'foot_l', [s * 2, 12, 0], 'skirt').box(
            [s * 2 - 1.5, 0, -4.6],
            [3, 2, 4],
            'cloth',
            o.shoe ?? '#4a3426',
          );
      }
      // まぶた。ふだんは高さを0にしておき、まばたきと眠りのときに下ろす(gestures.mjs)
      m.bone('lids', [0, 28, -4], 'head')
        .box([-3, 27, -4.15], [2, 1, 0.2], 'plain', shade(o.head, 0.74))
        .box([1, 27, -4.15], [2, 1, 0.2], 'plain', shade(o.head, 0.74));
      // 帽子・かぶと・めがね。寝るときは外すので、頭とは別の部品にする
      if (o.hat) {
        m.bone('hat', [0, 30, 0], 'head');
        o.hat.forEach(f => f(m));
      }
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
  hx: [hair('#6a3a24', 6, 2), m => m.box([-2.5, 32, 0], [5, 4, 5], 'fur', '#6a3a24')],
  hat: [m => m.box([-4.8, 31, -4.8], [9.6, 1.4, 9.6], 'cloth', '#f4ecdc')],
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
});
// 5: 防具屋リゼ
person('armorer', {
  body: '#4a5f7a',
  head: SKIN3,
  leg: '#3a3440',
  arm: '#d8ccb8',
  eye: '#4a6a9a',
  hx: [hair('#d8b45a', 12, 2)],
  hat: [m => m.box([-4.8, 29.4, -4.8], [9.6, 1.6, 9.6], 'cloth', '#3a8a9a')],
  bx: [m => m.box([-4.4, 16, -2.5], [8.8, 8, 5], 'metal', '#8a9ab0'), belt('#5a3a26')],
});
// 6: 道具屋ポポ
person('item', {
  body: '#8a5aa8',
  head: SKIN,
  leg: '#5a4a34',
  arm: '#f0e0b8',
  hx: [hair('#4a3424', 5, 2)],
  hat: [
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
  hx: [hair('#c8c8c8', 6, 1), beard('#d8d8d8', 4)],
  hat: [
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
  hx: [hair('#b8a8e8', 14, 2)],
  hat: [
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
  hx: [hair('#3a4a3a', 9, 3)],
  hat: [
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
});
// 10: 農夫ロブ
person('farmer', {
  body: '#c8b48a',
  head: SKIN2,
  leg: '#4a5f8a',
  arm: '#c8b48a',
  hx: [hair('#8a5a2e', 5, 1)],
  hat: [m => m.box([-7, 31, -7], [14, 1, 14], 'cloth', '#e0c468').box([-4.5, 32, -4.5], [9, 3, 9], 'cloth', '#e8d07a')],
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
});
/** 守備隊の、星の印の前垂れ。みんなおそろい */
const tabardAt = z => m =>
  m.box([-3.5, 5, z], [7, 18, 1], 'cloth', '#c8423a', {
    faces: {
      north: [['.......', '.......', '...Y...', '..YYY..', '.YYYYY.', '..YYY..', '...Y...'], { Y: '#f0d060' }, 0, 3],
    },
  });
const tabard = tabardAt(-2.95);
/** 夜の番の外套と、腰に下げた小さな灯 */
const NIGHT = '#33406a',
  cloak = m =>
    m
      .box([-4.9, 4.6, 2.1], [9.8, 17, 1.2], 'cloth', NIGHT)
      .box([-5, 20.6, -3.4], [10, 3.5, 6.8], 'cloth', NIGHT)
      .box([3.5, 8, -3.7], [1.8, 3.2, 1.8], 'glow', '#ffd98a')
      .box([3.3, 11, -3.9], [2.2, 0.9, 2.2], 'metal', '#6a5a3a');
// 13: 守備隊長バルト
person('guard', {
  body: '#8a929e',
  head: SKIN,
  mat: 'metal',
  armMat: 'metal',
  legMat: 'metal',
  arm: '#8a929e',
  leg: '#6a727e',
  hx: [crop('#5a3a26')],
  hat: [
    m =>
      m
        .box([-4.6, 28.6, -4.6], [9.2, 4.6, 9.2], 'metal', '#9aa2ae')
        .box([-4.7, 24, -1], [1.4, 5, 5.6], 'metal', '#8a929e')
        .box([3.3, 24, -1], [1.4, 5, 5.6], 'metal', '#8a929e')
        .box([-4.6, 24, 3.4], [9.2, 5, 1.4], 'metal', '#8a929e')
        .box([-1, 33, -3], [2, 3, 8], 'fur', '#c8323c'),
  ],
  bx: [tabard, belt('#4a3a2a')],
});
// 14: 釣り人ゲン
person('fisher', {
  body: '#3a6a7a',
  head: SKIN2,
  leg: '#6a6a4a',
  arm: '#d8ccb0',
  brow: '#4a4a4a',
  hx: [hair('#4a4a4a', 4, 1), beard('#5a5a5a', 2)],
  hat: [
    m =>
      m.box([-5.5, 31, -5.5], [11, 1, 11], 'cloth', '#5a7a4a').box([-4.2, 32, -4.2], [8.4, 3, 8.4], 'cloth', '#64884f'),
  ],
  bx: [belt('#4a3a2a')],
});
// 15: 森の隠者
person('hermit', {
  body: '#4a5a3a',
  head: SKIN2,
  robe: '#425234',
  arm: '#4a5a3a',
  eye: '#5a8a3a',
  hx: [beard('#a8a890', 8), crop('#a8a890')],
  hat: [
    m =>
      m
        .box([-5, 30.4, -5], [10, 3, 10], 'cloth', '#3a4a2e')
        .box([-5, 23, -4], [1.4, 8, 9], 'cloth', '#3a4a2e')
        .box([3.6, 23, -4], [1.4, 8, 9], 'cloth', '#3a4a2e')
        .box([-5, 23, 3.6], [10, 8, 1.4], 'cloth', '#3a4a2e')
        .box([-3, 33, -3], [2, 2, 2], 'leaf', '#7ab04a'),
  ],
  bx: [m => m.box([-4.4, 11, -2.5], [8.8, 1.6, 5], 'bark', '#6a4a2c')],
});
// 16: 隊商長サリム
person('salim', {
  body: '#f0e6d0',
  head: SKIN2,
  robe: '#e8dcc0',
  arm: '#f0e6d0',
  brow: K,
  hx: [beard('#2a1c18', 3), crop('#2a1c18')],
  hat: [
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
        .box([-4.7, 11, -2.7], [9.4, 3, 5.4], 'cloth', '#c8543a')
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
  hx: [hair('#e6ecf4', 11, 2)],
  hat: [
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
  hx: [hair('#c8322a', 8, 2)],
  hat: [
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
// 19: パン屋のマルタ。髪の色は、息子のトトとおそろい
person('marta', {
  body: '#f0e4cc',
  head: SKIN3,
  robe: '#7c8a5a',
  arm: '#f0e4cc',
  eye: '#5a7a3a',
  cheek: '#eaa48c',
  hx: [hair('#c8602a', 5, 2), m => m.box([-2, 26, 4], [4, 4, 3], 'fur', '#b8561f')],
  hat: [
    m =>
      m
        .box([-4.8, 30, -4.9], [9.6, 2.9, 9.8], 'cloth', '#f8f4e8')
        .box([-2, 27, 4.4], [4, 4, 1], 'cloth', '#f8f4e8', { rot: [20, 0, 0] }),
  ],
  bx: [apron('#f8f4e8'), m => m.box([-4.3, 11.6, -2.4], [8.6, 1.4, 4.8], 'cloth', '#5f6b43')],
});
// 20: 農家の娘メイ。髪の色は、父のロブとおそろい
person('mei', {
  body: '#f4e4c0',
  head: SKIN3,
  robe: '#e8b84a',
  arm: '#f4e4c0',
  eye: '#6a4a2a',
  cheek: '#f0a48c',
  mouth: '..mmmm..',
  shoe: '#8a4a3a',
  hx: [
    hair('#8a5a2e', 5, 2),
    m =>
      m
        .pair([-4.7, 18, -4.4], [1.8, 10, 1.8], 'fur', '#8a5a2e')
        .pair([-4.9, 19.4, -4.6], [2.2, 1.4, 2.2], 'cloth', '#e0605a')
        .box([2.2, 31, -5], [2, 2, 1], 'plain', '#f8f4e8')
        .box([2.7, 31.5, -5.3], [1, 1, 1], 'plain', '#f0c040'),
  ],
  bx: [
    m =>
      m
        .box([-3, 12, -2.6], [6, 8, 1], 'cloth', '#e8b84a')
        .box([-3, 19, -2.5], [1.2, 5, 5], 'cloth', '#e8b84a')
        .box([1.8, 19, -2.5], [1.2, 5, 5], 'cloth', '#e8b84a'),
  ],
});
// 21: 点灯夫テオ
person('teo', {
  body: '#3a4466',
  head: SKIN,
  leg: '#2c3040',
  arm: '#3a4466',
  eye: '#4a6ac8',
  hx: [hair('#2c2a36', 6, 2)],
  hat: [
    m =>
      m
        .box([-4.9, 30.6, -4.9], [9.8, 3, 9.8], 'cloth', '#4a5478')
        .box([-4, 30.4, -7], [8, 1, 3], 'cloth', '#3a4466')
        .box([-1, 33.4, -1], [2, 1, 2], 'cloth', '#3a4466'),
  ],
  bx: [
    m =>
      m
        .box([-4.6, 21, -2.8], [9.2, 3, 5.6], 'cloth', '#e0a040')
        .box([1.4, 12, -3], [2.4, 10, 1], 'cloth', '#e0a040')
        .box([-4.8, 8, -1.4], [1.6, 3.4, 2.6], 'glow', '#ffd98a')
        .box([-5, 11, -1.6], [2, 1, 3], 'metal', '#6a5a3a'),
    belt('#2a2020'),
  ],
});
// 22: 西門の見習いカイ
person('guard_w', {
  body: '#98a0ac',
  head: SKIN3,
  mat: 'metal',
  arm: '#c8b48a',
  armMat: 'cloth',
  leg: '#5a4a3a',
  eye: '#3a7a9a',
  cheek: '#eaa48c',
  hx: [
    hair('#d8b060', 4, 2),
    m =>
      m
        .box([-3, 32, -4], [2, 2.4, 3], 'fur', '#d8b060', { rot: [-14, 0, -12] })
        .box([0, 32, -3.4], [2.4, 3, 3], 'fur', '#e0ba6c', { rot: [-10, 0, 8] })
        .box([-1.6, 32, 0], [3, 2.4, 3], 'fur', '#d0a856', { rot: [12, 0, 0] })
        .box([2.2, 25.4, -4.5], [1.8, 1, 1], 'plain', '#f4ecdc'),
  ],
  bx: [tabard, belt('#4a3a2a')],
});
// 23: 北門の古参オットー
person('guard_n', {
  body: '#7a8290',
  head: SKIN2,
  mat: 'metal',
  armMat: 'metal',
  legMat: 'metal',
  arm: '#7a8290',
  leg: '#5a626e',
  brow: '#d0d0cc',
  hat: [
    m =>
      m.box([-6, 29.4, -6], [12, 1.4, 12], 'metal', '#8a929e').box([-4.6, 30, -4.6], [9.2, 4, 9.2], 'metal', '#949ca8'),
  ],
  hx: [
    crop('#c8c8c4'),
    m =>
      m
        .box([-4.6, 25, 3], [9.2, 5, 1.6], 'fur', '#c8c8c4')
        .box([-3.4, 24.8, -5], [6.8, 2, 1.4], 'fur', '#d8d8d4')
        .box([-2.4, 22.4, -4.8], [4.8, 2.6, 1.2], 'fur', '#c8c8c4'),
  ],
  bx: [tabard, belt('#4a3a2a'), m => m.box([-4.8, 6, 2], [9.6, 18, 1], 'cloth', '#7a2a2e')],
});
// 24: 東門のフリーダ
person('guard_e', {
  body: '#8a929e',
  head: SKIN3,
  mat: 'metal',
  armMat: 'metal',
  legMat: 'metal',
  arm: '#8a929e',
  leg: '#6a727e',
  eye: '#4a7a5a',
  hx: [
    hair('#4a2a20', 6, 2),
    m =>
      m
        .box([-1.6, 16, 4], [3.2, 14, 2.6], 'fur', '#4a2a20', { rot: [8, 0, 0], pivot: [0, 30, 4] })
        .box([-1.9, 27, 4], [3.8, 1.6, 3], 'cloth', '#c8423a'),
  ],
  hat: [
    m =>
      m.box([-4.9, 29.6, -5], [9.8, 1.2, 9.8], 'metal', '#c8d0d8').box([-1, 29.2, -5.3], [2, 2, 1], 'glow', '#ffd98a'),
  ],
  bx: [tabard, belt('#4a3a2a'), m => m.pair([-8.6, 21, -2.6], [5, 3.4, 5.2], 'metal', '#a8b0bc')],
});
// 25: 冒険者エッダ
person('edda', {
  body: '#7a5232',
  head: SKIN2,
  leg: '#3a3a30',
  arm: '#d8ccb0',
  eye: '#5a8a4a',
  hx: [
    hair('#2a2430', 7, 2),
    m =>
      m
        .box([-4.8, 29.2, -4.9], [9.6, 1.4, 9.8], 'cloth', '#c83a3a')
        .box([2, 24, 4.6], [1.4, 6, 1], 'cloth', '#c83a3a', { rot: [10, 0, -10] }),
  ],
  bx: [
    belt('#3a2a1e'),
    m =>
      m
        .box([-4.7, 6, 2], [9.4, 18, 1.2], 'cloth', '#4a6a3a')
        .box([-4.7, 21.4, -2.6], [9.4, 2.6, 5.4], 'cloth', '#4a6a3a')
        .box([1, 13, 3], [3.4, 11, 3], 'bark', '#6a4a2c', { rot: [0, 0, 14] })
        .box([1.6, 23, 3.4], [2.2, 3, 2.2], 'plain', '#f0ece0', { rot: [0, 0, 14], pivot: [2.7, 18.5, 4.5] }),
  ],
});
// 26: 冒険者レオ。髪と目の色は、妹のミナとおそろい
person('leo', {
  body: '#8a6a42',
  head: SKIN3,
  leg: '#4a4438',
  arm: '#d8ccb0',
  eye: '#3a7a4a',
  brow: '#8a4824',
  hx: [
    hair('#a8582e', 4, 2),
    m =>
      m
        .box([-3.6, 23.8, -4.4], [7.2, 1.6, 1], 'fur', '#8a4824')
        .box([-4.6, 27.6, -4.5], [2.6, 1.2, 1], 'plain', '#f4ecdc'),
  ],
  bx: [
    belt('#3a2a1e'),
    m =>
      m
        .box([-4.6, 21, -2.8], [9.2, 3, 5.6], 'cloth', '#3a6ac8')
        .box([-3.6, 13, -3], [2.4, 9, 1], 'cloth', '#3a6ac8')
        .box([-3.6, 11, 2.2], [7.2, 11, 4], 'cloth', '#6a5236')
        .box([-4.4, 22, 2.4], [8.8, 3, 3.6], 'cloth', '#c8b48a'),
  ],
});
// 27: 隊商の娘ナディ
person('nadi', {
  body: '#3a8a9a',
  head: SKIN2,
  robe: '#e8dcc0',
  arm: '#f0e6d0',
  eye: '#3a2a1a',
  shoe: '#c8783a',
  hx: [
    hair('#3a2018', 6, 2),
    m => m.box([3, 17, -4], [2, 10, 2], 'fur', '#3a2018').box([2.8, 17, -4.2], [2.4, 1.4, 2.4], 'metal', '#e0b040'),
  ],
  hat: [
    m =>
      m
        .box([-4.8, 29.8, -4.8], [9.6, 3.2, 9.6], 'cloth', '#e0803a')
        .box([-4.2, 20, 3.4], [8.4, 11, 1.4], 'cloth', '#e0803a')
        .box([-3, 29.4, -5.3], [6, 1, 1], 'metal', '#f0c850'),
  ],
  bx: [
    m =>
      m
        .box([-4.7, 11, -2.7], [9.4, 2.4, 5.4], 'cloth', '#e0803a')
        .box([-1.6, 5, -3.3], [3.2, 7, 1], 'cloth', '#e0803a')
        .box([-2, 21, -2.8], [4, 2, 1], 'metal', '#f0c850'),
  ],
});
// 28: 旅の楽士リュカ
person('luca', {
  body: '#8a3a4a',
  head: SKIN3,
  leg: '#4a3a5a',
  arm: '#f4ecd8',
  eye: '#6a5ab8',
  hx: [hair('#e0c070', 9, 2)],
  hat: [
    m =>
      m
        .box([-6, 30.6, -6], [12, 1, 12], 'cloth', '#4a7a4a')
        .box([-4.4, 31.4, -4.4], [8.8, 3.4, 8.8], 'cloth', '#548654')
        .box([-4.6, 31.4, -4.6], [9.2, 1.2, 9.2], 'cloth', '#e0b040')
        .box([4, 31, 0], [1, 9, 3], 'fur', '#f4ecd8', { rot: [-30, 0, 0] }),
  ],
  bx: [
    belt('#4a3426'),
    m =>
      m.box([-1.4, 13, -2.7], [2.8, 11, 1], 'cloth', '#f4ecd8').box([-4.8, 8, 2.1], [9.6, 16, 1], 'cloth', '#4a7a4a'),
  ],
});
// 29: 黒猫のスス。人とは別の動きをするので、部品の名前も分ける
{
  const m = new Model('npc_cat', { w: 1.6, h: 1.2, off: 0.5 }),
    c = '#33303a';
  m.bone('cat', [0, 0, 0])
    .bone('cat_body', [0, 6, 5], 'cat')
    .box([-2, 4, -5], [4, 4, 11], 'fur', c)
    .box([-1.4, 4, -5.2], [2.8, 2.6, 1], 'fur', '#f0ece6')
    .bone('cat_head', [0, 8, -5], 'cat_body')
    .box([-2.5, 6.6, -9.4], [5, 4.4, 5], 'fur', c, {
      faces: { north: [['.....', 'Y...Y', 'K...K', '..p..'], { Y: '#ffd84a', K: '#1a1418', p: '#e89a9a' }] },
    })
    .box([-2.4, 10.8, -7.6], [1.4, 1.8, 1], 'fur', c)
    .box([1, 10.8, -7.6], [1.4, 1.8, 1], 'fur', c)
    .box([-1.4, 6.6, -10], [2.8, 1.6, 1], 'fur', '#4a4650')
    .bone('cat_lids', [0, 10.2, -9.4], 'cat_head')
    .box([-2.5, 8, -9.55], [1, 2, 0.2], 'plain', '#26232c')
    .box([1.5, 8, -9.55], [1, 2, 0.2], 'plain', '#26232c')
    .bone('cat_tail', [0, 7.4, 6], 'cat_body')
    .box([-0.6, 6.8, 6], [1.2, 1.2, 6], 'fur', c)
    .bone('cat_tail2', [0, 7.4, 12], 'cat_tail')
    .box([-0.6, 6.8, 12], [1.2, 1.2, 5], 'fur', '#f0ece6');
  for (const [k, x, z] of [
    [0, -1.9, -4.6],
    [1, 0.3, -4.6],
    [2, -1.9, 3.6],
    [3, 0.3, 3.6],
  ])
    m.bone('cat_leg' + k, [x + 0.8, 5, z + 0.8], k < 2 ? 'cat' : 'cat')
      .box([x, 0, z], [1.6, 5, 1.6], 'fur', c)
      .box([x - 0.05, 0, z - 0.1], [1.7, 1.2, 1.8], 'fur', '#f0ece6');
  EN[m.id] = m.build();
}
// 30: 鶏
{
  const m = new Model('npc_hen', { w: 1.2, h: 1.2, off: 0.5 });
  m.bone('hen', [0, 0, 0])
    .bone('hen_body', [0, 5, 0], 'hen')
    .box([-3, 4, -3.4], [6, 5.4, 7], 'fur', '#f4f0e6')
    .box([-1.6, 7.6, 3], [3.2, 4, 2], 'fur', '#e4dccc', { rot: [24, 0, 0] })
    .bone('hen_head', [0, 8.4, -3], 'hen_body')
    .box([-1.6, 8, -5], [3.2, 5.4, 3], 'fur', '#f8f4ea', {
      faces: {
        east: [['...', '.K.'], { K: '#2a1c18' }],
        west: [['...', '.K.'], { K: '#2a1c18' }],
      },
    })
    .box([-1, 10.4, -7], [2, 1.4, 2], 'plain', '#f0a030')
    .box([-0.6, 13.2, -4.8], [1.2, 1.6, 2.6], 'plain', '#d83a34')
    .box([-0.8, 8.8, -5.8], [1.6, 1.6, 1], 'plain', '#d83a34');
  for (const s of [-1, 1])
    m.bone(s < 0 ? 'hen_wing_r' : 'hen_wing_l', [s * 3, 9, 0], 'hen_body').box(
      [s < 0 ? -4 : 3, 5, -2.4],
      [1, 4, 5.4],
      'fur',
      '#e8e0d0',
    );
  for (const s of [-1, 1])
    m.bone(s < 0 ? 'hen_leg_r' : 'hen_leg_l', [s * 1.4, 4, 0.4], 'hen')
      .box([s * 1.4 - 0.5, 0, 0], [1, 4, 1], 'plain', '#e09a30')
      .box([s * 1.4 - 1, 0, -1.6], [2, 0.5, 2.4], 'plain', '#e09a30');
  EN[m.id] = m.build();
}
// 31: 守備隊の副長アデル。日誌を腰に下げている
person('night_s', {
  body: '#8a929e',
  head: SKIN3,
  mat: 'metal',
  armMat: 'metal',
  legMat: 'metal',
  arm: '#8a929e',
  leg: '#5a6270',
  eye: '#4a6a8a',
  hx: [
    hair('#2c4048', 8, 2),
    m =>
      m
        .box([-4.7, 24.4, -3.6], [1.1, 6, 4.4], 'fur', '#2c4048')
        .box([3.6, 24.4, -3.6], [1.1, 6, 4.4], 'fur', '#2c4048')
        .box([-1.8, 29.4, 4.2], [3.6, 3.4, 2.6], 'fur', '#36505a'),
  ],
  hat: [
    m =>
      m
        .box([-4.9, 29.8, -5], [9.8, 1.4, 9.9], 'cloth', NIGHT)
        .box([-1.2, 29.5, -5.4], [2.4, 2.4, 1], 'metal', '#e0b84a'),
  ],
  bx: [
    tabard,
    belt('#4a3a2a'),
    cloak,
    m =>
      m
        .box([-5.1, 20, -3.5], [10.2, 0.8, 7], 'metal', '#d8b04a')
        .box([-5.9, 7.4, -2.4], [1.5, 5.6, 4.6], 'cloth', '#7a3a2e')
        .box([-5.6, 7.8, -2.7], [0.9, 4.8, 0.6], 'plain', '#f0e6cc'),
  ],
});
// 32: 西門の夜番ブルーノ。大きな体に、毛皮のふちの帽子
person('night_w', {
  body: '#7f8794',
  head: SKIN2,
  mat: 'metal',
  armMat: 'metal',
  legMat: 'metal',
  arm: '#7f8794',
  leg: '#525a66',
  brow: '#4a2e20',
  eye: '#5a4030',
  hx: [
    crop('#4a2e20'),
    m =>
      m
        .box([-4.2, 22.2, -4.9], [8.4, 3, 1.6], 'fur', '#5a3826')
        .box([-2.6, 25, -5.2], [5.2, 1.2, 1], 'fur', '#6a4530')
        .box([-4.4, 23, -3.6], [1, 5, 4.6], 'fur', '#52331f')
        .box([3.4, 23, -3.6], [1, 5, 4.6], 'fur', '#52331f'),
  ],
  hat: [
    m =>
      m
        .box([-4.8, 30.6, -4.8], [9.6, 3.2, 9.6], 'cloth', NIGHT)
        .box([-5.2, 29.4, -5.2], [10.4, 1.9, 10.4], 'fur', '#c0a47c')
        .box([-5.3, 24.6, -0.6], [1.2, 4.6, 3.8], 'fur', '#c0a47c')
        .box([4.1, 24.6, -0.6], [1.2, 4.6, 3.8], 'fur', '#c0a47c'),
  ],
  bx: [
    m => m.box([-4.8, 9.4, -3.4], [9.6, 10.6, 6.2], 'metal', '#8a92a0'),
    tabardAt(-4.1),
    m =>
      m
        .box([-5.1, 11, -3.7], [10.2, 2, 6.8], 'cloth', '#4a3a2a')
        .pair([-8.7, 21, -2.7], [5.2, 3.5, 5.4], 'fur', '#c0a47c'),
    cloak,
  ],
});
// 33: 北門の夜番ジルケ。帽子も首巻きも、自分で編んだ物
{
  const KNIT = (c, u, v, w, h, f) =>
    f === 'up' || f === 'down'
      ? null
      : (v & 3) === 1 && (u & 1) === 0
        ? [246, 236, 214, 255]
        : (v & 3) === 3
          ? [150, 62, 66, 255]
          : null;
  person('night_n', {
    body: '#8a929e',
    head: SKIN,
    mat: 'metal',
    armMat: 'metal',
    legMat: 'metal',
    arm: '#8a929e',
    leg: '#5a6270',
    eye: '#6a5a3a',
    cheek: '#e39a80',
    hx: [
      hair('#9a6a4a', 5, 2),
      m =>
        m
          .box([-4.6, 14.6, -4.4], [2.4, 11.4, 2.2], 'fur', '#9a6a4a', { rot: [0, 0, 4], pivot: [-3.4, 26, -3.4] })
          .box([-4.8, 14.2, -4.6], [2.8, 1.6, 2.6], 'cloth', '#e8d8b0', { rot: [0, 0, 4], pivot: [-3.4, 26, -3.4] }),
    ],
    hat: [
      m =>
        m
          .box([-4.8, 30, -4.8], [9.6, 3.4, 9.6], 'cloth', '#c05a58', { tint: KNIT })
          .box([-5, 28.9, -5], [10, 1.7, 10], 'cloth', '#efe2c4')
          .box([-1.5, 33.2, -1.5], [3, 2.6, 3], 'fur', '#efe2c4'),
    ],
    bx: [
      tabard,
      belt('#4a3a2a'),
      cloak,
      m =>
        m
          .box([-5.2, 22.4, -3.9], [10.4, 3, 7.8], 'cloth', '#c05a58', { tint: KNIT })
          .box([0.8, 11.6, -4.3], [2.8, 11.4, 1], 'cloth', '#c05a58', { tint: KNIT })
          .box([0.8, 10.5, -4.2], [2.8, 1.1, 0.8], 'cloth', '#efe2c4'),
    ],
  });
}
// 34: 東門の夜番ニルス。いつも、まぶたが半分下りている
person('night_e', {
  body: '#8a929e',
  head: SKIN3,
  mat: 'metal',
  arm: '#5a6484',
  armMat: 'cloth',
  legMat: 'metal',
  leg: '#5a6270',
  face: [
    ['........', '........', '........', '.dd..dd.', '.lE..El.', '...nn...', '...mm...', '........'],
    { E: '#3a5a6a', l: shade(SKIN3, 0.76), d: '#8a7c68', n: '#d49a74', m: '#a85a4a' },
  ],
  hx: [
    hair('#8a7c68', 5, 2),
    m =>
      m
        .box([-4.2, 31.6, 1.4], [2.6, 2.6, 3], 'fur', '#94866f', { rot: [18, 0, -16] })
        .box([1.2, 31.8, 2], [3, 2.4, 2.8], 'fur', '#7e705d', { rot: [22, 0, 14] }),
  ],
  hat: [
    m =>
      m
        .box([-4.7, 30.6, -4], [9.4, 3, 8.8], 'metal', '#9aa2ae', { rot: [-9, 0, 5], pivot: [0, 31, 0] })
        .box([-5.1, 30.2, -4.4], [10.2, 1, 9.6], 'metal', '#7e8692', { rot: [-9, 0, 5], pivot: [0, 31, 0] }),
  ],
  bx: [tabard, belt('#4a3a2a'), cloak],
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
  'marta',
  'mei',
  'teo',
  'guard_w',
  'guard_n',
  'guard_e',
  'edda',
  'leo',
  'nadi',
  'luca',
  'cat',
  'hen',
  'night_s',
  'night_w',
  'night_n',
  'night_e',
];
/** すその長い服の人。座り方と歩き方が変わる */
export const ROBED = NPCS.flatMap((n, i) => (EN['npc_' + n].bones.some(b => b.name === 'skirt') ? [i] : []));
/** 背の高さ。書いていない人は1 */
export const SIZE = { kid: 0.74, mei: 0.68, cat: 0.8, hen: 0.72, night_w: 1.06 };
export const M = Object.fromEntries(Object.entries(EN).filter(([k]) => !before.has(k)));

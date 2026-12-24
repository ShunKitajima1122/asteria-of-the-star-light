// ボスのモデル
import { Model, glow, MAT } from './model.mjs';
import { shade, blend } from './canvas.mjs';
import { hash3 } from '../lib/noise.mjs';
import { M as EN, treant, wolf, humanoid, knight } from './enemies.mjs';
const before = new Set(Object.keys(EN));
const K = '#141018';
treant('boss_granbel', true);
// ---- 砂皇アヌビル ----
humanoid('boss_anubir', {
  mat: 'skin',
  headMat: 'skin',
  body: '#2c2630',
  head: '#241f2a',
  leg: '#2c2630',
  arm: '#2c2630',
  tex: 128,
  face: [['........', '........', '.OK..KO.', '.OO..OO.', '........', '........'], { O: glow('#ffd84a'), K }],
  headX: m => {
    m.box([-2, 24, -9], [4, 4, 5], 'skin', '#2c2630', { faces: { north: [['KKKK', '....', 'KKKK', '....'], { K }] } })
      .box([-1, 27.4, -9.3], [2, 1, 1], 'plain', '#08060a')
      .pair([-3.6, 31, -1], [2, 7, 2], 'skin', '#241f2a', { rot: [0, 0, -4] })
      .pair([-3.2, 32, -1.4], [1, 5, 1], 'plain', '#c9992e');
    m.box(
      [-5, 25, -3.6],
      [2, 8, 8.4],
      (c, o) => shade(o.v % 2 ? '#c9992e' : '#1f5f8a', o.k * (0.9 + o.r * 0.14)),
      '#fff',
    )
      .box(
        [3, 25, -3.6],
        [2, 8, 8.4],
        (c, o) => shade(o.v % 2 ? '#c9992e' : '#1f5f8a', o.k * (0.9 + o.r * 0.14)),
        '#fff',
      )
      .box([-5, 31.6, -4.6], [10, 1.6, 9], 'metal', '#e0b040')
      .box([-0.5, 33, -5], [1, 3, 1], 'glow', '#4ad8ff')
      .pair([-5.5, 17, -4], [2, 8, 3], (c, o) => shade(o.v % 2 ? '#c9992e' : '#1f5f8a', o.k), '#fff');
  },
  bodyX: m =>
    m
      .box([-4.6, 19.5, -3], [9.2, 4.6, 6], 'metal', '#e0b040', {
        tint: (c, a, v) => (v === 2 && a % 2 ? glow('#4ad8ff') : null),
      })
      .box([-4.6, 11, -2.7], [9.2, 3, 5.4], 'metal', '#e0b040')
      .box([-2, 1, -3.1], [4, 11, 1], 'cloth', '#f0e6cc', {
        tint: (c, a, v) => (a === 0 || a === 3 ? shade('#c9992e', 1) : null),
      }),
  armX: (m, s) =>
    m
      .box([s < 0 ? -8.4 : 3.6, 13, -2.4], [4.8, 3, 4.8], 'metal', '#e0b040')
      .box([s < 0 ? -8.6 : 3.6, 20, -2.6], [5, 4, 5.2], 'metal', '#e0b040'),
  weapon: m =>
    m
      .box([-6.5, -2, -5], [1, 34, 1], 'metal', '#c9992e')
      .box(
        [-6.5, 29, -9],
        [1, 9, 9],
        (c, o) => {
          const d = Math.hypot(o.u - 8, o.v - 8);
          return o.f === 'east' || o.f === 'west'
            ? d < 9 && d > 4
              ? d > 7.6
                ? glow('#ffe27a')
                : MAT.metal(c, o)
              : [0, 0, 0, 0]
            : [0, 0, 0, 0];
        },
        '#e0b040',
      )
      .box([-7, 32, -5.5], [2, 2, 2], 'glow', '#4ad8ff'),
  extra: m =>
    m
      .bone('cape', [0, 24, 2.5], 'body', [7, 0, 0])
      .box([-6, 3, 2.7], [12, 21, 1], 'cloth', '#1f5f8a', {
        tint: (c, a, v, w, h) => (a === 0 || a === w - 1 || v > h - 3 ? shade('#c9992e', 0.95) : null),
      }),
});
// ---- 氷狼フェンリス ----
wolf('boss_fenris', '#c4d8e6', '#f2f8fc', glow('#4ad0ff'), true, 2);
{
  const m = EN.boss_fenris;
  m.vis = [7, 5, 1.8];
  const B = n => m.bones.find(b => b.name === n);
  m.cur = B('body');
  for (let i = 0; i < 7; i++)
    m.pair([-5.4 - (i % 2), 9 + (i % 3) * 2, -8 + i * 1.3], [2, 5, 2], 'fur', i % 2 ? '#a9c4d8' : '#dbe8f0', {
      rot: [-22, 0, -16],
    });
  m.pair([-4, 17, -7], [2, 9, 2], 'frost', '#8fdcff', { rot: [-28, 0, 30] });
  m.cur = B('head');
  m.pair([-5.2, 11, -10], [2, 6, 4], 'fur', '#dbe8f0', { rot: [0, 12, 0] }).box(
    [-1, 15.4, -14.4],
    [2, 2, 1],
    'glow',
    '#6fe0ff',
  );
  m.cur = B('tail');
  m.box([-2.4, 12.6, 13], [5, 5, 8], 'fur', '#e6f0f6');
  m.build();
}
// ---- 炎竜ヴォルガ ----
{
  const m = new Model('boss_volga', { w: 12, h: 7, off: 2.5, tex: 256 }),
    c = '#8e2a1c',
    d = '#3a1614',
    b = '#e0953a';
  m.bone('root', [0, 0, 0])
    .bone('body', [0, 18, 2], 'root')
    .box([-8, 12, -12], [16, 14, 26], 'scale', c, {
      tint: (q, a, v, w, h, f) => (f === 'down' ? shade(b, 0.75) : null),
    })
    .box([-6, 11, -11], [12, 2, 22], 'scale', b)
    .box([-6, 24, -10], [12, 3, 20], 'scale', shade(c, 0.86));
  for (let i = 0; i < 5; i++) m.box([-1, 26, -9 + i * 5], [2, 5 - (i % 2), 3], 'bone', d, { rot: [-24, 0, 0] });
  m.bone('neck', [0, 22, -12], 'body', [-28, 0, 0])
    .box([-4, 18, -22], [8, 8, 12], 'scale', c, { tint: (q, a, v, w, h, f) => (f === 'down' ? shade(b, 0.75) : null) })
    .box([-1, 25, -20], [2, 4, 3], 'bone', d, { rot: [-24, 0, 0] })
    .bone('neck2', [0, 22, -22], 'neck', [22, 0, 0])
    .box([-3.5, 18.5, -32], [7, 7, 12], 'scale', c, {
      tint: (q, a, v, w, h, f) => (f === 'down' ? shade(b, 0.75) : null),
    })
    .box([-1, 25, -29], [2, 4, 3], 'bone', d, { rot: [-24, 0, 0] });
  m.bone('head', [0, 22, -32], 'neck2', [8, 0, 0])
    .box([-5, 18, -42], [10, 8, 11], 'scale', c, {
      faces: { north: [['..........', '.OK....KO.', '.OO....OO.'], { O: glow('#ffe04a'), K }] },
    })
    .box([-3.5, 19, -51], [7, 5, 10], 'scale', shade(c, 1.08), {
      faces: {
        north: [['.......', '.K...K.', '.......', 'WKWKWKW'], { K, W: '#f4ead0' }],
        east: [['..........', '..........', '..........', '..........', 'W.W.W.W...'], { W: '#f4ead0' }],
        west: [['..........', '..........', '..........', '..........', '...W.W.W.W'], { W: '#f4ead0' }],
      },
    })
    .pair([-5, 25, -34], [2, 3, 9], 'bone', '#d8c49a', { rot: [32, 10, 0], pivot: [-4, 26, -35] })
    .pair([-6.5, 20, -35], [2, 3, 6], 'bone', d, { rot: [0, 28, 0] })
    .bone('jaw', [0, 19, -40], 'head')
    .box([-3, 17, -50], [6, 2, 11], 'scale', shade(c, 0.8), {
      faces: {
        up: [
          ['..OOOO', '..OOOO', '..OOOO', '..OOOO', '..OOOO', '..OOOO'].map(r => '.OOOO.'),
          { O: glow('#ff8a1a') },
          0,
          1,
        ],
      },
    });
  for (const [n, s] of [
    ['wing_r', -1],
    ['wing_l', 1],
  ]) {
    const mem = (q, o) => {
      const e = o.v > o.h - 4 + Math.abs((o.u % 8) - 4) * -0.0 + (o.u % 8 < 1 || o.u % 8 > 6 ? 3 : 0);
      return o.f === 'up' || o.f === 'down'
        ? o.v > o.h - 3 && o.u % 8 > 1 && o.u % 8 < 7
          ? [0, 0, 0, 0]
          : shade(o.u % 8 === 0 ? d : blend('#a83a1e', '#e8772a', (o.v / o.h) * 0.8), o.k * (0.85 + o.r * 0.2))
        : [0, 0, 0, 0];
    };
    const x = s < 0 ? -34 : 7;
    m.bone(n, [s * 7, 25, -6], 'body', [0, 0, s * 16])
      .box([x, 24, -8], [27, 3, 3], 'scale', d)
      .box([x, 25, -6], [27, 1, 22], mem, c);
    const x2 = s < 0 ? -58 : 34;
    m.bone(n + '2', [s * 34, 25.5, -6], n, [0, 0, s * -22])
      .box([x2, 24.4, -7.6], [24, 2, 2], 'scale', d)
      .box([x2, 25, -6], [24, 1, 18], mem, c)
      .box([s < 0 ? -35.5 : 33.5, 25, -11], [2, 2, 4], 'bone', '#d8c49a');
  }
  m.bone('tail', [0, 19, 14], 'body', [6, 0, 0])
    .box([-5, 14, 13], [10, 9, 14], 'scale', shade(c, 0.95))
    .box([-1, 22, 18], [2, 4, 3], 'bone', d, { rot: [-24, 0, 0] })
    .bone('tail2', [0, 18.5, 27], 'tail', [8, 0, 0])
    .box([-3.5, 15, 26], [7, 7, 14], 'scale', shade(c, 0.9))
    .box([-1, 21, 31], [2, 4, 3], 'bone', d, { rot: [-24, 0, 0] })
    .bone('tail3', [0, 18, 40], 'tail2', [-10, 0, 0])
    .box([-2, 16, 39], [4, 4, 14], 'scale', shade(c, 0.84))
    .box([-4, 17, 51], [8, 2, 7], 'glow', '#ff8a2a');
  for (const [n, x, z, s] of [
    ['leg0', -11, -9, -1],
    ['leg1', 6, -9, 1],
    ['leg2', -11, 6, -1],
    ['leg3', 6, 6, 1],
  ])
    m.bone(n, [s * 8.5, 16, z + 3], 'root')
      .box([x, 7, z], [5, 11, 7], 'scale', shade(c, 0.92))
      .box([x + 0.5, 0, z + 1], [4, 8, 4], 'scale', shade(c, 0.84))
      .box([x, 0, z - 2], [5, 2, 4], 'bone', d);
  EN[m.id] = ((m.pal = {}), m.build());
}
// ---- 常夜の騎士ゼフィル ----
knight('boss_zephyr', '#3a3f5c', '#c8d0ec', '#7ad4ff', {
  weapon: m =>
    m
      .box([-6.5, 12.5, -5], [1, 1, 6], 'bark', '#1c1a28')
      .box([-9, 11.5, -7], [6, 3, 1], 'metal', '#c8d0ec')
      .box(
        [-6.6, 10, -32],
        [1.2, 6, 25],
        (c, o) =>
          o.f === 'east' || o.f === 'west'
            ? o.v === 0 || o.v === o.h - 1
              ? glow('#8fe6ff')
              : (o.v === 2 || o.v === 3) && o.u % 4 < 2
                ? glow('#c98bff')
                : MAT.metal(c, o)
            : glow('#8fe6ff'),
        '#6a7098',
      ),
  head: m =>
    m
      .box([-0.5, 32, -5], [1, 5, 9], 'glow', '#7ad4ff')
      .pair([-6.5, 30, -1.5], [2, 6, 3], 'metal', '#c8d0ec', { rot: [-18, 0, -14] }),
  body: m => m.box([-1.5, 19, -3.6], [3, 3, 1], 'glow', '#7ad4ff'),
  extra: m =>
    m
      .bone('cape', [0, 24, 2.5], 'body', [8, 0, 0])
      .box([-7, 1, 2.8], [14, 23, 1], 'cloth', '#4a3a86', {
        tint: (c, a, v, w, h) =>
          hash3(a, v, 5) < 0.05 ? glow('#e8e0ff') : a === 0 || a === w - 1 ? shade('#c8d0ec', 1) : null,
      }),
});
// ---- 夜喰いノクス ----
{
  const c = '#1a1428',
    m = new Model('boss_nox', { w: 5, h: 5, off: 2, tex: 128 });
  m.bone('root', [0, 0, 0])
    .bone('body', [0, 14, 0], 'root')
    .box([-7, 18, -4], [14, 14, 8], 'shadow', c)
    .box([-3, 21, -5], [6, 6, 1], 'glow', '#c98bff', {
      faces: { north: [['..WW..', '.WWWW.', 'WWWWWW', 'WWWWWW', '.WWWW.', '..WW..'], { W: glow('#f0dcff') }] },
    })
    .box([-6, 8, -4], [12, 11, 8], 'shadow', shade(c, 0.9))
    .box(
      [-7, 0, -5],
      [14, 9, 10],
      (q, o) =>
        o.v > o.h - 4 && hash3(o.u, 2, o.s) < 0.55 && !['up', 'down'].includes(o.f) ? [0, 0, 0, 0] : MAT.shadow(q, o),
      shade(c, 0.8),
    )
    .pair([-13, 28, -4], [7, 6, 8], 'metal', '#3a2f58')
    .pair([-13, 33, -1], [2, 6, 2], 'bone', '#6a5a8a', { rot: [0, 0, -18] });
  m.bone('head', [0, 32, -1], 'body')
    .box([-5, 32, -6], [10, 9, 9], 'shadow', shade(c, 1.1), {
      faces: {
        north: [
          [
            '..........',
            '..........',
            'PP......PP',
            '.PPP..PPP.',
            '..PP..PP..',
            '..........',
            '.P.P..P.P.',
            '..P.PP.P..',
          ],
          { P: glow('#ff7ae8') },
        ],
      },
    })
    .pair([-7, 38, -3], [3, 3, 3], 'bone', '#8a7ab0')
    .pair([-9, 40, -3], [3, 7, 3], 'bone', '#a898cc', { rot: [0, 0, 14] })
    .pair([-8, 46, -3], [2, 5, 2], 'bone', '#c8bce4', { rot: [0, 0, -16] })
    .box([-2, 41, -5], [4, 4, 1], 'glow', '#c98bff');
  for (const [n, s] of [
    ['arm_r', -1],
    ['arm_l', 1],
  ]) {
    m.bone(n, [s * 9, 30, 0], 'body');
    const x = s < 0 ? -12 : 7;
    m.box([x, 14, -2.5], [5, 15, 5], 'shadow', c).box([x - 0.5, 9, -3], [6, 6, 6], 'metal', '#3a2f58');
    for (let i = 0; i < 3; i++) m.box([x + i * 2, 4, -3], [1, 6, 1], 'bone', '#c8bce4', { rot: [-14, 0, 0] });
  }
  for (const [n, s] of [
    ['wing_r', -1],
    ['wing_l', 1],
  ]) {
    const x = s < 0 ? -33 : 5;
    m.bone(n, [s * 5, 28, 4], 'body', [0, s * 18, s * 14])
      .box([x, 28, 4], [28, 2, 2], 'metal', '#3a2f58')
      .box(
        [x, 8, 4.5],
        [28, 20, 1],
        (q, o) => {
          if (o.f !== 'north' && o.f !== 'south') return [0, 0, 0, 0];
          const t = o.u % 7;
          if (o.v > 12 + Math.abs(t - 3) * 2.2) return [0, 0, 0, 0];
          return hash3(o.u, o.v, 9) < 0.045
            ? glow('#ffffff')
            : t === 6
              ? shade('#5a4a86', 1)
              : shade(blend('#241a44', '#5a2f8a', o.v / 20), 0.9 + o.r * 0.2);
        },
        c,
      );
  }
  EN[m.id] = m.build();
}
{
  const c = '#140e22',
    m = new Model('boss_nox2', { w: 12, h: 9, off: 3.5, tex: 256 });
  m.bone('root', [0, 0, 0])
    .bone('body', [0, 40, 0], 'root')
    .box([-12, 30, -9], [24, 24, 18], 'shadow', c)
    .box([-6, 35, -10.5], [12, 12, 2], 'glow', '#c98bff', {
      faces: {
        north: [
          [
            '....WWWW....',
            '..WWWWWWWW..',
            '.WWWWKKWWWW.',
            '.WWWKKKKWWW.',
            'WWWWKKKKWWWW',
            'WWWWKKKKWWWW',
            'WWWWKKKKWWWW',
            'WWWWKKKKWWWW',
            '.WWWKKKKWWW.',
            '.WWWWKKWWWW.',
            '..WWWWWWWW..',
            '....WWWW....',
          ],
          { W: glow('#ffd9ff'), K: '#2a0a3a' },
        ],
      },
    })
    .box([-9, 18, -7], [18, 13, 14], 'shadow', shade(c, 0.9))
    .box([-6, 8, -5], [12, 11, 10], 'shadow', shade(c, 0.85))
    .box([-3, 0, -3], [6, 9, 6], 'shadow', shade(c, 0.8));
  m.bone('head', [0, 54, -3], 'body')
    .box([-7, 54, -11], [14, 11, 13], 'shadow', shade(c, 1.15), {
      faces: {
        north: [
          [
            '..............',
            '..............',
            'PPP........PPP',
            '.PPPP....PPPP.',
            '..PPPP..PPPP..',
            '...PP....PP...',
            '..............',
            'P.P.PP..PP.P.P',
            '.P.P..PP..P.P.',
            '..P.P.PP.P.P..',
          ],
          { P: glow('#ff5ad8') },
        ],
      },
    })
    .pair([-13, 60, -6], [7, 4, 4], 'bone', '#8a7ab0')
    .pair([-16, 62, -6], [4, 11, 4], 'bone', '#a898cc', { rot: [0, 0, 10] })
    .pair([-14, 72, -5], [3, 9, 3], 'bone', '#c8bce4', { rot: [0, 0, -20] })
    .box([-1.5, 65, -6], [3, 9, 3], 'bone', '#c8bce4', { rot: [-16, 0, 0] });
  m.bone('halo', [0, 58, 6], 'body');
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    m.box([Math.cos(a) * 21 - 1.5, 58 + Math.sin(a) * 21 - 3, 5.5], [3, 6, 1], 'glow', i % 3 ? '#a45cff' : '#ffd84a', {
      rot: [0, 0, -(i * 30 - 90)],
    });
  }
  for (const [n, s] of [
    ['arm_r', -1],
    ['arm_l', 1],
  ]) {
    m.bone(n, [s * 15, 50, 0], 'body');
    const x = s < 0 ? -21 : 13;
    m.box([x, 28, -4], [8, 24, 8], 'shadow', c)
      .box([x - 1, 46, -5], [10, 8, 10], 'metal', '#3a2f58')
      .box([x - 1, 18, -5], [10, 11, 10], 'metal', '#3a2f58');
    for (let i = 0; i < 4; i++) m.box([x + i * 2.4 - 0.5, 8, -5], [2, 11, 2], 'bone', '#c8bce4', { rot: [-16, 0, 0] });
  }
  for (const [n, s] of [
    ['wing_r', -1],
    ['wing_l', 1],
  ]) {
    const x = s < 0 ? -54 : 8;
    m.bone(n, [s * 8, 48, 9], 'body', [0, s * 20, s * 18])
      .box([x, 48, 9], [46, 3, 3], 'metal', '#3a2f58')
      .box(
        [x, 16, 10],
        [46, 32, 1],
        (q, o) => {
          if (o.f !== 'north' && o.f !== 'south') return [0, 0, 0, 0];
          const t = o.u % 9;
          if (o.v > 20 + Math.abs(t - 4) * 2.6) return [0, 0, 0, 0];
          return hash3(o.u, o.v, 9) < 0.04
            ? glow('#ffffff')
            : t === 8
              ? shade('#5a4a86', 1)
              : shade(blend('#1c1438', '#6a2f9a', o.v / 32), 0.9 + o.r * 0.2);
        },
        c,
      );
  }
  EN[m.id] = m.build();
}
export const M = Object.fromEntries(Object.entries(EN).filter(([k]) => !before.has(k)));

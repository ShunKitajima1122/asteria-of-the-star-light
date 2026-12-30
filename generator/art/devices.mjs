// 仕掛け・飾りのモデル。DEVICES の並び順が aster:device の variant 番号。[消灯, 点灯]の2枚のテクスチャを作る
import { Model, glow, MAT } from './model.mjs';
import { shade, blend, Canvas } from './canvas.mjs';
import { hash3 } from '../lib/noise.mjs';
import { TRAVELERS } from '../../src/scripts/data/travelers.js';
import { spirit, whiteFlower } from './travelers.mjs';
export const M = {};
const T = [0, 0, 0, 0];
const add = m => {
  M[m.id] = m.build();
  return m;
};
const gem = (c, on) => (q, o) => {
  const e = o.u === 0 || o.v === 0 || o.u === o.w - 1 || o.v === o.h - 1;
  const col = blend(c, '#ffffff', e ? 0.55 : ((o.u + o.v) % 5 === 0 ? 0.3 : 0) + (o.f === 'up' ? 0.2 : 0));
  return on ? glow(col) : shade(blend(c, '#3a3a44', 0.55), o.k * (e ? 1.2 : 0.9));
};
const pair = (id, f) => {
  add(f(new Model('dev_' + id, { w: 2.5, h: 3, off: 1 }), false));
  add(f(new Model('dev_' + id + '_on', { w: 2.5, h: 3, off: 1 }), true));
};
const crystal = (id, c, k = 1) =>
  pair(id, (m, on) => {
    const g = gem(c, on);
    m.bone('root', [0, 0, 0])
      .bone('spin', [0, 14 * k, 0], 'root')
      .box([-3 * k, 8 * k, -3 * k], [6 * k, 12 * k, 6 * k], g, c, { rot: [0, 45, 0] })
      .box([-2 * k, 20 * k, -2 * k], [4 * k, 4 * k, 4 * k], g, c, { rot: [0, 45, 0] })
      .box([-2 * k, 4 * k, -2 * k], [4 * k, 4 * k, 4 * k], g, c, { rot: [0, 45, 0] })
      .box([-1 * k, 24 * k, -1 * k], [2 * k, 3 * k, 2 * k], g, c)
      .box([-1 * k, 1 * k, -1 * k], [2 * k, 3 * k, 2 * k], g, c);
    m.bone('ring', [0, 14 * k, 0], 'root');
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      m.box([Math.cos(a) * 9 * k - 1, 13 * k, Math.sin(a) * 9 * k - 1], [2, 3 * k, 2], g, blend(c, '#ffffff', 0.3), {
        rot: [20, i * 90, 0],
      });
    }
    return m;
  });
crystal('warp', '#5ab8ff', 1.15);
pair('chest', (m, on) => {
  const w = '#8a5a30',
    g = '#e0b040';
  const wood = (c, o) => shade(c, o.k * (0.86 + hash3(o.u, o.v >> 1, o.s) * 0.2) * (o.v % 4 === 3 ? 0.74 : 1));
  m.bone('root', [0, 0, 0])
    .bone('body', [0, 0, 0], 'root')
    .box([-7, 0, -5], [14, 8, 10], wood, w)
    .box([-7.4, 0, -5.4], [2, 8, 10.8], 'metal', g)
    .box([5.4, 0, -5.4], [2, 8, 10.8], 'metal', g)
    .box([-7.4, 7, -5.4], [14.8, 1.4, 10.8], 'metal', g);
  if (on) m.box([-6, 7.6, -4], [12, 1, 8], 'glow', '#ffe08a');
  m.bone('lid', [0, 8.4, 5], 'body')
    .box([-7, 8.4, -5], [14, 4, 10], wood, shade(w, 1.1))
    .box([-6, 12.4, -4], [12, 1, 8], wood, shade(w, 1.05))
    .box([-7.4, 8.4, -5.4], [2, 5, 10.8], 'metal', g)
    .box([5.4, 8.4, -5.4], [2, 5, 10.8], 'metal', g)
    .box([-1.5, 6.6, -6], [3, 4, 1], 'metal', '#f0d070', {
      faces: { north: [['...', '.K.', '.K.'], { K: '#2a1c18' }] },
    });
  return m;
});
pair('star', (m, on) => {
  const c = '#ffe27a';
  const star = (q, o) => {
    if (o.f !== 'north' && o.f !== 'south') return T;
    const x = o.u - 6,
      y = o.v - 6,
      a = Math.atan2(x, -y),
      r = Math.hypot(x, y),
      t = (((a / ((Math.PI * 2) / 5)) % 1) + 1) % 1,
      R = 6.6 - Math.min(t, 1 - t) * 8.6;
    return r > R ? T : glow(blend('#fff8d8', c, Math.min(1, r / 4)));
  };
  m.bone('root', [0, 0, 0])
    .bone('spin', [0, 9, 0], 'root')
    .box([-6.5, 2.5, -0.5], [13, 13, 1], star, c)
    .box([-2, 7, -1.5], [4, 4, 3], 'glow', '#fff4c0');
  return m;
});
crystal('simon_r', '#ff4a4a', 0.9);
crystal('simon_b', '#4a8aff', 0.9);
crystal('simon_g', '#4ae06a', 0.9);
crystal('simon_y', '#ffd23a', 0.9);
pair('brazier', (m, on) => {
  m.bone('root', [0, 0, 0])
    .box([-5, 0, -5], [10, 2, 10], 'metal', '#a87a2a')
    .box([-6, 2, -6], [12, 3, 12], 'metal', '#c9992e')
    .box([-4, 4.4, -4], [8, 1, 8], 'rock', '#2a2424')
    .bone('flame', [0, 5, 0], 'root');
  if (on)
    m.box([-3, 5, -3], [6, 6, 6], 'glow', '#ff8a2a')
      .box([-2, 10, -2], [4, 5, 4], 'glow', '#ffb84a')
      .box([-1, 14, -1], [2, 4, 2], 'glow', '#ffe89a');
  else m.box([-2, 5, -2], [1, 1, 1], 'plain', '#4a4040');
  return m;
});
pair('icelamp', (m, on) => {
  m.bone('root', [0, 0, 0])
    .box([-4, 0, -4], [8, 3, 8], 'ice', '#6a9ab8')
    .box([-2, 3, -2], [4, 8, 4], 'ice', '#7ab0cc')
    .box([-4, 11, -4], [8, 2, 8], 'ice', '#6a9ab8')
    .bone('flame', [0, 13, 0], 'root')
    .box([-2.5, 13, -2.5], [5, 6, 5], on ? 'glow' : 'ice', on ? '#aef0ff' : '#4a6a80')
    .box([-1.5, 19, -1.5], [3, 3, 3], on ? 'glow' : 'ice', on ? '#e6fbff' : '#4a6a80');
  return m;
});
pair('valve', (m, on) => {
  const c = on ? '#5ae0ff' : '#ff6a2a';
  m.bone('root', [0, 0, 0])
    .box([-5, 0, -5], [10, 4, 10], 'metal', '#5a4a48')
    .box([-3, 4, -3], [6, 12, 6], 'metal', '#6e5a54')
    .box([-3.4, 7, -3.4], [6.8, 4, 6.8], 'glow', c)
    .box([-4, 16, -4], [8, 3, 8], 'metal', '#5a4a48')
    .bone('spin', [0, 20, 0], 'root')
    .box([-7, 19, -1], [14, 2, 2], 'metal', '#c84a2a')
    .box([-1, 19, -7], [2, 2, 14], 'metal', '#c84a2a')
    .box([-1.5, 18.6, -1.5], [3, 3.4, 3], 'glow', c);
  return m;
});
pair('tablet', (m, on) => {
  m.bone('root', [0, 0, 0])
    .box([-6, 0, -3], [12, 3, 6], 'rock', '#7a7a80')
    .box([-5, 3, -1.5], [10, 15, 3], 'rock', '#8a8a92', {
      faces: {
        north: [
          [
            '..........',
            '.G.GG.G.G.',
            '..........',
            '.GG.G.GG..',
            '..........',
            '.G.GGG.GG.',
            '..........',
            '...GGGG...',
            '..G.GG.G..',
            '..GG..GG..',
            '...GGGG...',
            '..........',
            '.GG.GG.G..',
          ],
          { G: glow('#8fe6ff') },
        ],
      },
    });
  return m;
});
pair('portal', (m, on) => {
  const f = (q, o) => {
    if (o.f !== 'north' && o.f !== 'south') return T;
    const x = o.u - 13.5,
      y = o.v - 19.5,
      d = Math.hypot(x / 13.5, y / 19.5);
    if (d > 1) return T;
    const s = Math.sin(Math.atan2(y, x) * 3 + d * 9);
    return glow(d > 0.9 ? '#f0dcff' : s > 0.45 ? '#c98bff' : s < -0.6 ? '#5a2ab0' : '#8a4ae8');
  };
  m.vis = [4, 4, 1.5];
  m.bone('root', [0, 0, 0]).bone('spin', [0, 20, 0], 'root').box([-14, 0, -0.5], [28, 40, 1], f, '#fff');
  return m;
});
pair('darklamp', (m, on) => {
  m.bone('root', [0, 0, 0])
    .box([-5, 0, -5], [10, 3, 10], 'metal', '#3a3450')
    .box([-2, 3, -2], [4, 13, 4], 'metal', '#4a4266')
    .box([-5, 16, -5], [10, 2, 10], 'metal', '#5a5080')
    .pair([-5, 18, -5], [1, 8, 1], 'metal', '#5a5080')
    .pair([-5, 18, 4], [1, 8, 1], 'metal', '#5a5080')
    .box([-5, 26, -5], [10, 2, 10], 'metal', '#5a5080')
    .bone('flame', [0, 18, 0], 'root')
    .box([-2.5, 18.5, -2.5], [5, 6, 5], on ? 'glow' : 'metal', on ? '#ffe08a' : '#2a2438');
  return m;
});
const lamp = (id, c) =>
  pair(id, (m, on) => {
    m.vis = [3, 3, 1.2];
    const g = gem(c, true);
    m.bone('root', [0, 0, 0])
      .bone('spin', [0, 20, 0], 'root')
      .box([-4, 16, -4], [8, 8, 8], g, c)
      .box([-3, 24, -3], [6, 2, 6], 'metal', '#e0b040')
      .box([-1, 26, -1], [2, 3, 2], 'metal', '#e0b040')
      .box([-3, 14, -3], [6, 2, 6], 'metal', '#e0b040')
      .box([-1, 11, -1], [2, 3, 2], 'metal', '#e0b040');
    m.bone('ring', [0, 20, 0], 'root');
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      m.box([Math.cos(a) * 11 - 1, 19, Math.sin(a) * 11 - 1], [2, 2, 2], 'glow', i % 2 ? '#fff4c0' : c, {
        rot: [0, i * 45, 45],
      });
    }
    return m;
  });
lamp('lamp_forest', '#5ae06a');
lamp('lamp_desert', '#ffc83a');
lamp('lamp_snow', '#7ad8ff');
lamp('lamp_volcano', '#ff6a3a');
pair('board', (m, on) => {
  m.bone('root', [0, 0, 0])
    .pair([-9, 0, -1], [2, 20, 2], 'bark', '#6a4a2c')
    .box([-10, 8, -1.5], [20, 13, 2], 'bark', '#8a6238')
    .box([-11, 21, -2.5], [22, 2, 4], 'bark', '#5a3a22')
    .box([-8, 14, -2], [5, 5, 1], 'plain', '#f4ecd0')
    .box([-1.5, 12, -2], [5, 7, 1], 'plain', '#f0e4c0')
    .box([4.5, 10, -2], [4, 5, 1], 'plain', '#f8f0dc')
    .box([-7, 9.4, -2], [4, 4, 1], 'plain', '#f0e4c0')
    .box([-1, 14, -2.3], [4, 1, 1], 'plain', '#c8323c');
  return m;
});
// 店の台に置く呼び鈴
pair('bell', m =>
  m
    .bone('root', [0, 0, 0])
    .box([-3.6, 0, -3.6], [7.2, 1, 7.2], 'bark', '#5a3a22')
    .box([-3, 1, -3], [6, 1.8, 6], 'plain', '#d8a438')
    .box([-2.2, 2.8, -2.2], [4.4, 1.4, 4.4], 'plain', '#e8bc50')
    .box([-0.6, 4.2, -0.6], [1.2, 1.2, 1.2], 'plain', '#dfe6ec'),
);
// 星台のふちに眠るゼフィルの剣。刃は、騎士が持っていた剣(bosses.mjs)と同じ意匠
pair('sword', m => {
  const blade = (c, o) =>
    o.f === 'north' || o.f === 'south'
      ? o.u === 0 || o.u === o.w - 1
        ? glow('#8fe6ff')
        : (o.u === 2 || o.u === 3) && o.v % 4 < 2
          ? glow('#c98bff')
          : MAT.metal(c, o)
      : glow('#8fe6ff');
  m.bone('root', [0, 0, 0])
    .box([-5, 0, -4], [10, 2, 8], 'plain', '#8a8a94')
    .box([-4, 2, -3], [8, 1, 6], 'plain', '#7a7a86')
    .bone('body', [0, 3, 0], 'root', [5, 0, -7])
    .box([-3, 1, -0.6], [6, 22, 1.2], blade, '#6a7098')
    .box([-6, 23, -1.4], [12, 2, 2.8], 'metal', '#c8d0ec')
    .box([-0.8, 25, -0.8], [1.6, 7, 1.6], 'bark', '#1c1a28')
    .box([-1.4, 32, -1.4], [2.8, 2, 2.8], 'metal', '#c8d0ec')
    // つばに結んだ、マントの切れはし
    .box([3.4, 13, 0.8], [3, 10.4, 0.6], 'cloth', '#4a3a86')
    .bone('mark', [0, 3, 0], 'root');
  // 根もとの花
  for (const [x, z, c] of [
    [-3.4, -3, '#f0d24a'],
    [-1, -3.8, '#f4f4f0'],
    [2.6, -3.2, '#e8545a'],
    [4, -1, '#f4f4f0'],
  ])
    m.box([x, 2.6, z], [0.6, 2, 0.6], 'leaf', '#5a9a4a').box([x - 0.7, 4.4, z - 0.7], [2, 1, 2], 'plain', c);
  return m;
});
{
  const m = new Model('dark_crystal', { w: 3, h: 4, off: 1.6, tex: 64 });
  const g = (q, o) => {
    const e = o.u === 0 || o.v === 0 || o.u === o.w - 1 || o.v === o.h - 1;
    return e || hash3(o.u, o.v, o.s) < 0.12 ? glow('#d89aff') : shade('#3a1a5a', o.k * (0.8 + o.r * 0.5));
  };
  m.bone('root', [0, 0, 0])
    .bone('body', [0, 22, 0], 'root')
    .box([-5, 12, -5], [10, 20, 10], g, '#fff', { rot: [0, 45, 0] })
    .box([-3, 32, -3], [6, 6, 6], g, '#fff', { rot: [0, 45, 0] })
    .box([-3, 6, -3], [6, 6, 6], g, '#fff', { rot: [0, 45, 0] })
    .box([-1.5, 38, -1.5], [3, 5, 3], g, '#fff', { rot: [0, 45, 0] });
  m.bone('ring', [0, 22, 0], 'root');
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    m.box([Math.cos(a) * 13 - 1.5, 18, Math.sin(a) * 13 - 1.5], [3, 8, 3], g, '#fff', { rot: [16, i * 72, 0] });
  }
  add(m);
}
pair('white_flower', whiteFlower);
const spirits = Object.keys(TRAVELERS).map(key => {
  const id = 'spirit_' + key;
  pair(id, (m, on) => spirit(m, key, on));
  return id;
});
export const DEVICES = [
  'warp',
  'chest',
  'star',
  'simon_r',
  'simon_b',
  'simon_g',
  'simon_y',
  'brazier',
  'icelamp',
  'valve',
  'tablet',
  'portal',
  'darklamp',
  'lamp_forest',
  'lamp_desert',
  'lamp_snow',
  'lamp_volcano',
  'board',
  'bell',
  'sword',
  'white_flower',
  ...spirits,
];

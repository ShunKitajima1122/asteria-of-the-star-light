// 16×16 アイコン・UI用グリフ・粒子用テクスチャ・ブロック・防具
import { Canvas, hex, shade, blend } from './canvas.mjs';
import { Model, glow, MAT } from './model.mjs';
import { hash3, makeNoise } from '../lib/noise.mjs';
const N = makeNoise(77);
const OUT = '#1c1420';
export const ICONS = {};
const add = (id, f, o = OUT) => {
  const c = new Canvas(16);
  f(c);
  if (o) c.outline(o);
  ICONS[id] = c;
};
// 段階ごとの配色: [刃, 明, 暗, 鍔, 柄, 宝石]
const TC = [
  null,
  ['#b8bcc4', '#e8ecf0', '#7c828c', '#8a6a3a', '#5a3a22', '#c8ccd4'],
  ['#7fae5a', '#c4e68a', '#4a7a3a', '#8a5a2a', '#5a3a22', '#aaff7a'],
  ['#e0b040', '#fff0a0', '#a87a1e', '#c85a2a', '#6a3a1e', '#4ad8ff'],
  ['#7fd0f0', '#e6fbff', '#3f8ab8', '#dfe8f0', '#3a4a6a', '#bff4ff'],
  ['#e0562a', '#ffd24a', '#8a2218', '#3a2a2a', '#4a1c16', '#ffe27a'],
  ['#e8e0ff', '#ffffff', '#9a80d8', '#f0c84a', '#3a2c70', '#8fe6ff'],
];
for (let t = 1; t <= 6; t++) {
  const [B, H, D, G, W, J] = TC[t];
  const big = t >= 4;
  add('sword_' + t, c => {
    for (let i = 0; i < 9; i++) {
      const x = 5 + i,
        y = 10 - i;
      c.set(x, y, B)
        .set(x + 1, y, D)
        .set(x, y - 1, H);
      if (big && i < 7) c.set(x + 1, y + 1, D).set(x - 1, y - 1, H);
    }
    c.set(14, 1, H);
    c.line(3, 8, 7, 12, G).line(3, 9, 6, 12, shade(G, 0.8));
    c.line(1, 14, 4, 11, W).line(2, 14, 4, 12, shade(W, 0.75));
    c.set(1, 14, J).set(5, 10, J);
    if (t === 6) c.set(9, 6, '#fff6c0').set(12, 3, '#fff6c0').set(7, 8, '#fff6c0');
    if (t === 5) c.set(8, 6, '#ffe27a').set(11, 4, '#ffe27a');
  });
  add('bow_' + t, c => {
    for (let a = 158; a <= 292; a += 2) {
      const r = (a * Math.PI) / 180;
      const k = Math.abs(a - 225) / 67;
      c.set(Math.round(11.5 + Math.cos(r) * 9.4), Math.round(11.5 + Math.sin(r) * 9.4), k < 0.22 ? W : B).set(
        Math.round(11.5 + Math.cos(r) * 8.4),
        Math.round(11.5 + Math.sin(r) * 8.4),
        k < 0.22 ? shade(W, 0.8) : D,
      );
      if (big) c.set(Math.round(11.5 + Math.cos(r) * 10.3), Math.round(11.5 + Math.sin(r) * 10.3), k > 0.3 ? H : W);
    }
    c.line(3, 14, 14, 3, '#f0f0e8');
    c.set(4, 4, J).set(5, 5, J);
    c.set(14, 2, G).set(2, 14, G);
    if (t === 6) c.set(8, 2, '#fff6c0').set(2, 8, '#fff6c0');
  });
  add('staff_' + t, c => {
    c.line(1, 14, 10, 5, W, 1).line(2, 14, 10, 6, shade(W, 0.75));
    c.disc(11.5, 3.5, big ? 3 : 2.3, (x, y) => blend(J, '#ffffff', x + y < 14 ? 0.5 : 0));
    c.set(8, 5, G).set(10, 7, G).set(8, 4, G).set(11, 7, G).set(9, 6, G);
    if (t >= 3) c.set(8, 2, G).set(13, 7, G);
    if (t >= 5) c.set(14, 1, G).set(8, 1, G).set(14, 7, G);
  });
}
const ap = {
  helmet: [
    [4, 4, 8, 3],
    [3, 6, 10, 4],
    [3, 10, 3, 2],
    [10, 10, 3, 2],
  ],
  chest: [
    [2, 3, 4, 4],
    [10, 3, 4, 4],
    [4, 4, 8, 9],
  ],
  legs: [
    [4, 2, 8, 4],
    [4, 6, 3, 8],
    [9, 6, 3, 8],
  ],
  boots: [
    [3, 5, 3, 6],
    [10, 5, 3, 6],
    [2, 10, 4, 3],
    [10, 10, 4, 3],
  ],
};
for (let t = 1; t <= 6; t++)
  for (const k in ap) {
    const [B, H, D, G, , J] = t === 1 ? ['#9a7a52', '#c8a878', '#6a5236', '#5a3a22', 0, '#e0c890'] : TC[t];
    add(k + '_' + t, c => {
      for (const [x, y, w, h] of ap[k])
        c.rect(x, y, w, h, (a, b) => (b === 0 ? H : a === w - 1 || b === h - 1 ? D : B));
      if (k === 'helmet') c.rect(5, 9, 6, 1, '#1c1420').set(7, 4, J).set(8, 4, J);
      if (k === 'chest') c.rect(7, 6, 2, 2, J).rect(4, 11, 8, 1, G);
      if (k === 'legs') c.rect(4, 3, 8, 1, G);
      if (k === 'boots') c.rect(3, 6, 3, 1, G).rect(10, 6, 3, 1, G);
    });
  }
// ---- 道具 ----
const flask = (liq, hi, s) => c => {
  const r = [3.4, 4.2, 4.8][s];
  c.rect(6, 1, 4, 2, '#a87a48')
    .rect(6, 3, 4, 3, '#dfeef4')
    .disc(7.5, 15 - r - 1, r, (x, y) => (y > 15 - r * 1.9 ? (x + y < 14 ? hi : liq) : '#dfeef4'))
    .set(6, 9, '#ffffff');
};
add('potion_s', flask('#d83a4a', '#ff7a86', 0));
add('potion_m', flask('#d83a4a', '#ff7a86', 1));
add('potion_l', c => {
  flask('#e8324a', '#ffa0a8', 2)(c);
  c.set(8, 11, '#fff0a0').set(6, 12, '#fff0a0');
});
add('ether_s', flask('#3a6ae0', '#7aa8ff', 0));
add('ether_m', flask('#3a6ae0', '#7aa8ff', 2));
add('elixir', c => {
  flask('#e8b83a', '#fff0a0', 2)(c);
  c.set(9, 9, '#ff9af0').set(6, 12, '#8fe6ff').set(9, 12, '#aaff9a');
});
add('bento', c =>
  c
    .rect(2, 6, 12, 8, '#8a3a2a')
    .rect(3, 7, 10, 6, '#f8f4e8')
    .rect(3, 7, 4, 3, '#e8a03a')
    .rect(7, 7, 3, 3, '#6ab04a')
    .rect(10, 7, 3, 3, '#d8543a')
    .disc(7.5, 11, 1, '#c8323c')
    .rect(2, 5, 12, 1, '#b85a42'),
);
add('feather', c => {
  for (let i = 0; i < 11; i++) {
    const x = 3 + i,
      y = 13 - i;
    c.set(x, y, '#ffffff');
    for (let k = 1; k <= Math.min(3, Math.max(0, i - 1), 12 - i); k++)
      c.set(x - k, y, blend('#bfe8ff', '#5ab8ff', k / 3)).set(x, y + k, blend('#a8d8f8', '#4a9ae8', k / 3));
  }
  c.set(2, 14, '#e0b040');
});
add('notebook', c =>
  c
    .rect(3, 1, 11, 14, '#7a3a2a')
    .rect(4, 2, 9, 12, '#9a4c36')
    .rect(3, 1, 2, 14, '#5a281c')
    .rect(13, 3, 1, 11, '#f4ecd0')
    .disc(9, 7, 2.6, '#ffd24a')
    .disc(9, 7, 1.2, '#fff6c0')
    .set(9, 3, '#ffd24a')
    .set(9, 11, '#ffd24a')
    .set(5, 7, '#ffd24a')
    .rect(6, 12, 6, 1, '#e0b040'),
);
// ---- 素材 ----
add('gel', c =>
  c.disc(7.5, 9, 5, (x, y) => blend('#5fc3e8', '#ffffff', x + y < 13 ? 0.5 : 0)).rect(5, 13, 6, 1, '#3a93c4'),
);
add('horn', c => {
  for (let i = 0; i < 11; i++) {
    const r = 2.8 * (1 - i / 12);
    c.disc(4 + i * 0.8, 13 - i, r, i % 3 ? '#f3e6c0' : '#c8b488');
  }
});
add('fang', c =>
  c
    .poly(
      [
        [4, 2],
        [11, 2],
        [10, 8],
        [7, 14],
        [5, 8],
      ],
      (x, y) => (x < 7 ? '#ffffff' : '#d8d0b8'),
    )
    .rect(4, 1, 7, 2, '#8a5a3a'),
);
add(
  'spore',
  c => {
    for (const [x, y, r] of [
      [5, 5, 2.6],
      [10, 7, 3],
      [6, 11, 2.4],
    ])
      c.disc(x, y, r, (a, b, d) => blend('#eaffb0', '#8adf4a', d / r));
    c.set(12, 3, '#d8ff9a').set(3, 9, '#d8ff9a').set(11, 12, '#d8ff9a');
  },
  '#2a4a1c',
);
add('wood', c =>
  c
    .line(2, 13, 12, 3, '#8a5a30', 3)
    .line(3, 13, 12, 4, '#a87a48')
    .line(7, 8, 5, 4, '#8a5a30')
    .disc(5, 3, 1.6, '#7ac64a')
    .disc(12, 6, 1.8, '#8adf5a')
    .set(12, 2, '#aaff7a'),
);
add('shell', c =>
  c
    .disc(7.5, 8, 6, (x, y, d) => shade('#a85a34', 1.25 - d * 0.08 - ((y + 20) % 3 === 0 ? 0.3 : 0)))
    .rect(7, 3, 1, 10, '#6a3420'),
);
add('wrap', c => {
  c.disc(7, 8, 5, (x, y, d) => (Math.floor(d) % 2 ? '#d6c59c' : '#a8946a'));
  c.line(10, 11, 14, 14, '#d6c59c', 2);
});
const jewel = (a, b, e) => c => {
  c.poly(
    [
      [8, 1],
      [13, 6],
      [8, 15],
      [3, 6],
    ],
    (x, y) => (x < 6 ? b : x < 9 ? a : shade(a, 0.78)),
  );
  c.line(3, 6, 12, 6, e).set(6, 4, '#ffffff').set(7, 3, '#ffffff');
};
add('sandgem', jewel('#ffb83a', '#ffe28a', '#fff4c0'));
add('icecore', jewel('#7fd8f8', '#d8f8ff', '#ffffff'));
add('night', jewel('#7a3ad0', '#b888ff', '#e8d0ff'));
add('fur', c =>
  c
    .disc(7.5, 8, 6, (x, y) => shade('#e6eef4', 0.84 + hash3(x, y >> 1, 3) * 0.22))
    .rect(4, 13, 2, 2, '#d0dce4')
    .rect(9, 13, 2, 2, '#d0dce4'),
);
add('scale', c => {
  for (let r = 0; r < 3; r++)
    for (let k = 0; k < 3 - (r % 2); k++)
      c.disc(4 + k * 4 + (r % 2) * 2, 4 + r * 4, 2.3, (x, y, d) => blend('#ff7a4a', '#a82a1a', d / 2.4));
});
add('ember', c =>
  c
    .disc(7.5, 8, 5.6, (x, y) =>
      Math.abs(N.n2(x / 2.4, y / 2.4)) < 0.14 ? '#ffd24a' : shade('#5a2a22', 0.8 + hash3(x, y, 1) * 0.4),
    )
    .disc(7.5, 8, 1.8, '#fff0a0'),
);
// ---- 装飾品 ----
const ringI = (m, j) => c => {
  c.disc(7.5, 9.5, 5, m, 3).disc(7.5, 3.5, 2.4, (x, y) => (x + y < 11 ? blend(j, '#ffffff', 0.6) : j));
};
add('a_power', c =>
  c
    .disc(7.5, 8, 6.4, (x, y, d) => (d > 5.4 ? '#8a5a1e' : '#e0b040'), 3.6)
    .rect(6, 2, 4, 3, '#e8323c')
    .set(6, 2, '#ffb0b0'),
);
add('a_guard', ringI('#c8d0dc', '#4a8aff'));
add('a_life', c => {
  c.disc(7.5, 5, 5.4, '#e0b040', 4.4);
  c.rect(0, 0, 16, 3, [0, 0, 0, 0]);
  c.disc(6, 10, 2, '#ff4a6a')
    .disc(9, 10, 2, '#e8324a')
    .poly(
      [
        [4, 11],
        [11.6, 11],
        [7.8, 15],
      ],
      '#e8324a',
    )
    .set(5, 9, '#ffc0c8');
});
add('a_mind', c =>
  c
    .rect(7, 1, 2, 3, '#e0b040')
    .poly(
      [
        [8, 4],
        [12, 9],
        [8, 15],
        [4, 9],
      ],
      (x, y) => (x < 8 ? '#c8a0ff' : '#8a4ae8'),
    )
    .set(6, 8, '#ffffff'),
);
add('a_wind', c => {
  for (const [ox, oy, s] of [
    [0, 0, 1],
    [4, 2, 0.8],
  ])
    for (let i = 0; i < 9 * s; i++) {
      c.set(3 + ox + i * 0.8, 13 - i + oy - 1, '#ffffff');
      for (let k = 1; k < 3; k++) c.set(3 + ox + i * 0.8 - k, 13 - i + oy - 1, '#8af0c0');
    }
  c.rect(3, 13, 6, 2, '#e0b040');
});
add('a_blood', c =>
  c
    .disc(7.5, 3, 5, '#6a6a78', 3.8)
    .rect(0, 0, 16, 1, [0, 0, 0, 0])
    .poly(
      [
        [5, 6],
        [11, 6],
        [8, 15],
      ],
      (x, y) => (y > 11 ? '#d8283a' : x < 8 ? '#ffffff' : '#d8d0c8'),
    )
    .rect(5, 5, 6, 2, '#8a2a34'),
);
add('a_luck', c =>
  c
    .disc(7.5, 8, 6, (x, y, d) => (d > 5 ? '#b8862a' : '#ffd24a'))
    .art(5, 5, ['..K..', '.KKK.', 'KKKKK', '.KKK.', '.K.K.', '.....'], { K: '#b8762a' })
    .set(4, 5, '#fff6c0'),
);
add('a_eye', c =>
  c
    .poly(
      [
        [1, 8],
        [8, 3],
        [15, 8],
        [8, 13],
      ],
      '#f4f4ff',
    )
    .disc(7.5, 7.5, 3, '#8a5ae8')
    .disc(7.5, 7.5, 1.3, '#1c1420')
    .set(6, 6, '#ffffff')
    .set(8, 1, '#ffe27a')
    .set(3, 2, '#ffe27a')
    .set(13, 2, '#ffe27a'),
);
// ---- スキル ----
const SY = {
  spin: [
    '...####...',
    '..#....##.',
    '.#......##',
    '#....##.##',
    '#...#.#..#',
    '#...##...#',
    '##......#.',
    '.##....#..',
    '..#####...',
  ],
  dash: [
    '.......##.',
    '......###.',
    '###..###..',
    '....###...',
    '####+##...',
    '...+###...',
    '###+......',
    '..+.......',
    '.+........',
  ],
  oath: [
    '.########.',
    '.#++++++#.',
    '.#++##++#.',
    '.#+####+#.',
    '.#++##++#.',
    '.#++##++#.',
    '..#++++#..',
    '...#++#...',
    '....##....',
  ],
  starfall: [
    '.......++.',
    '......++..',
    '..#..++...',
    '..#.++....',
    '#####.....',
    '.###......',
    '.###......',
    '##.##.....',
    '..........',
    '++++++++++',
  ],
  triple: [
    '.....#....',
    '....###...',
    '.#...#...#',
    '###..#..##',
    '.#...#...#',
    '.#...#...#',
    '.#..+++..#',
    '+++..#..++',
    '.+...#...+',
  ],
  bind: [
    '.....#....',
    '....###...',
    '...#####..',
    '.....#....',
    '.....#....',
    '.++++#+++.',
    '+....#...+',
    '+....#...+',
    '.++++++++.',
  ],
  gale: [
    '..#####...',
    '.#.....#..',
    '.....#.#..',
    '######.#..',
    '......#...',
    '########..',
    '.........#',
    '..#####..#',
    '.......##.',
  ],
  meteor: [
    '..+...+..#',
    '.+...+..#.',
    '#...+..##.',
    '.#.....#..',
    '..#.#.....',
    '...##..+..',
    '..###.+...',
    '......#...',
    '.....##...',
  ],
  fireball: [
    '....#.....',
    '...##..#..',
    '..###.##..',
    '..######..',
    '.###++###.',
    '.##++++##.',
    '.##++++##.',
    '..##++##..',
    '...####...',
  ],
  frost: [
    '....#.....',
    '.#..#..#..',
    '..#.#.#...',
    '...###....',
    '#########.',
    '...###....',
    '..#.#.#...',
    '.#..#..#..',
    '....#.....',
  ],
  heal: [
    '...###....',
    '...#+#....',
    '...#+#....',
    '####+####.',
    '#+++++++#.',
    '####+####.',
    '...#+#....',
    '...#+#....',
    '...###....',
  ],
  thunder: [
    '.....###..',
    '....###...',
    '...###....',
    '..######..',
    '....###...',
    '...###....',
    '..###.....',
    '..##......',
    '.#........',
  ],
};
const SC = {
  spin: ['#2a5a9a', '#cfe6ff', '#7ab8ff'],
  dash: ['#2a5a9a', '#ffffff', '#7ab8ff'],
  oath: ['#2a5a9a', '#ffe28a', '#c89a3a'],
  starfall: ['#2a4a8a', '#fff0a0', '#ff9a4a'],
  triple: ['#2f6a3a', '#ffffff', '#a8e88a'],
  bind: ['#2f6a3a', '#e8ffd8', '#7a4ab8'],
  gale: ['#2f6a3a', '#d8fff0', '#8af0c0'],
  meteor: ['#26583a', '#fff0a0', '#8fe6ff'],
  fireball: ['#6a2a5a', '#ff8a2a', '#ffe89a'],
  frost: ['#4a3a8a', '#d8f8ff', '#8fe6ff'],
  heal: ['#4a3a8a', '#8af0a0', '#ffffff'],
  thunder: ['#3a2a7a', '#ffe84a', '#ffffff'],
};
for (const k in SY)
  add('sk_' + k, c => {
    const [b, m, s] = SC[k];
    c.rect(1, 1, 14, 14, (x, y) =>
      x === 0 || y === 0
        ? blend(b, '#ffffff', 0.45)
        : x === 13 || y === 13
          ? shade(b, 0.6)
          : blend(b, shade(b, 0.7), (x + y) / 26),
    );
    for (const [x, y] of [
      [1, 1],
      [14, 1],
      [1, 14],
      [14, 14],
    ])
      c.set(x, y, [0, 0, 0, 0]);
    c.art(3, 3, SY[k], { '#': m, '+': s });
  });
// ---- 職・能力・メニュー ----
const from = (id, src) => {
  ICONS[id] = ICONS[src];
};
from('cls_sword', 'sword_4');
from('cls_bow', 'bow_4');
from('cls_mage', 'staff_4');
const sym = (id, rows, pal, ox = 3, oy = 3, bg) =>
  add(id, c => {
    if (bg) c.disc(7.5, 7.5, 7, (x, y, d) => (d > 6 ? blend(bg, '#ffffff', 0.4) : bg));
    c.art(ox, oy, rows, pal);
  });
sym(
  'st_str',
  [
    '..##...##.',
    '.####.###.',
    '.########.',
    '..#######.',
    '...#####..',
    '..######..',
    '.######...',
    '.#####....',
    '..###.....',
  ],
  { '#': '#ffb07a' },
  3,
  3,
  '#a83a2a',
);
sym(
  'st_vit',
  ['.###..###.', '##########', '#+########', '#+########', '.########.', '..######..', '...####...', '....##....'],
  { '#': '#ff5a6a', '+': '#ffd0d4' },
  3,
  4,
  '#5a2434',
);
sym(
  'st_dex',
  [
    '....##....',
    '....##....',
    '..######..',
    '.#......#.',
    '##..++..##',
    '##..++..##',
    '.#......#.',
    '..######..',
    '....##....',
    '....##....',
  ],
  { '#': '#e8ffd8', '+': '#ff5a4a' },
  3,
  3,
  '#2f6a3a',
);
sym(
  'st_int',
  ['....##....', '....##....', '...####...', '##########', '.########.', '..######..', '..##..##..', '.##....##.'],
  { '#': '#ffe27a' },
  3,
  3,
  '#4a3a8a',
);
sym(
  'm_status',
  ['...####...', '..######..', '..######..', '...####...', '.########.', '##########', '##########', '##########'],
  { '#': '#ffe8c8' },
  3,
  4,
  '#3a5a8a',
);
sym(
  'm_quest',
  [
    '.########.',
    '.#+++++##.',
    '.########.',
    '.#++++###.',
    '.########.',
    '.#+++++##.',
    '.########.',
    '.#+++####.',
    '.########.',
  ],
  { '#': '#f8f0d8', '+': '#8a5a3a' },
  3,
  3,
  '#7a4a2a',
);
sym(
  'm_map',
  ['##..##..##', '#++#++##+#', '#+##+##++#', '#++#++##+#', '#+##r##++#', '#++#+r##+#', '#+##+#r++#', '##..##..##'],
  { '#': '#f0e0b0', '+': '#8ac07a', r: '#e8323c' },
  3,
  4,
  '#2f6a5a',
);
sym(
  'm_book',
  ['##########', '#++++#+++#', '#+rr+#+r+#', '#+rr+#rrr#', '#++++#+r+#', '#+rrr#+++#', '#++++#rrr#', '##########'],
  { '#': '#c8a878', '+': '#fff8e8', r: '#8a4ae8' },
  3,
  4,
  '#4a2f6a',
);
sym(
  'm_help',
  [
    '..#####...',
    '.##...##..',
    '......##..',
    '.....##...',
    '....##....',
    '....##....',
    '..........',
    '....##....',
    '....##....',
  ],
  { '#': '#ffffff' },
  3,
  3,
  '#3a7ac8',
);
sym(
  'm_gear',
  [
    '....##....',
    '.#.####.#.',
    '.########.',
    '..##..##..',
    '####..####',
    '####..####',
    '..##..##..',
    '.########.',
    '.#.####.#.',
    '....##....',
  ],
  { '#': '#dfe6ec' },
  3,
  3,
  '#5a6270',
);
sym(
  'm_talk',
  ['.########.', '##########', '##.##.##.#', '##########', '.########.', '..##......', '..#.......'],
  { '#': '#ffffff' },
  3,
  4,
  '#5a8a4a',
);
sym(
  'm_town',
  ['..##..hh..', '..oo..oo..', '..oo..oo..', '.bbb.rrrr.', '.bbbbrrrr.', '.bbb.rrrr.', '..bb..rr..', '..##..##..'],
  { '#': '#5a3a28', h: '#d8a04a', o: '#f0c8a0', b: '#5a8ad0', r: '#e0705a' },
  3,
  4,
  '#5a6a3a',
);
sym(
  'm_exit',
  ['..........', '...#......', '..##......', '.########.', '##########', '.########.', '..##......', '...#......'],
  { '#': '#ffffff' },
  3,
  4,
  '#8a4a4a',
);
sym(
  'm_bed',
  ['#.........', '#.........', '#+#######.', '#+########', '##########', '##########', '#........#', '#........#'],
  { '#': '#c8823a', '+': '#ffffff' },
  3,
  4,
  '#3a3a6a',
);
sym(
  'm_bag',
  ['...####...', '..#....#..', '.########.', '##########', '####++####', '####++####', '##########', '.########.'],
  { '#': '#c8823a', '+': '#ffe27a' },
  3,
  4,
  '#4a5a3a',
);
sym(
  'm_sword',
  [
    '........##',
    '.......##.',
    '......##..',
    '.....##...',
    '#...##....',
    '##.##.....',
    '.###......',
    '.####.....',
    '##..#.....',
    '#.........',
  ],
  { '#': '#ffffff' },
  3,
  3,
  '#8a3a3a',
);
sym(
  'm_star',
  [
    '....##....',
    '....##....',
    '...####...',
    '##########',
    '.########.',
    '..######..',
    '..######..',
    '.###..###.',
    '.#......#.',
  ],
  { '#': '#ffe27a' },
  3,
  3,
  '#2a2a5a',
);
sym(
  'm_warp',
  ['....##....', '...#++#...', '..#++++#..', '.#++##++#.', '.#++##++#.', '..#++++#..', '...#++#...', '....##....'],
  { '#': '#ffffff', '+': '#5ab8ff' },
  3,
  4,
  '#2a4a7a',
);
add('coin', c =>
  c
    .disc(7.5, 7.5, 6, (x, y, d) => (d > 5 ? '#c8922a' : '#ffd24a'))
    .rect(7, 4, 2, 7, '#c8922a')
    .set(5, 4, '#fff6c0')
    .set(4, 5, '#fff6c0'),
);
add('exp', c => c.disc(7.5, 7.5, 5.6, (x, y, d) => blend('#eaffb0', '#5ac83a', d / 5.6)));
const LAMPS = [
  ['forest', '#5ae06a', '#d8ffd8'],
  ['desert', '#ffc83a', '#fff4c0'],
  ['snow', '#7ad8ff', '#e8fbff'],
  ['volcano', '#ff6a3a', '#ffd8b0'],
  ['off', '#5a5a68', '#8a8a98'],
];
for (const [k, a, b] of LAMPS)
  add('light_' + k, c =>
    c
      .rect(5, 1, 6, 1, '#e0b040')
      .rect(4, 2, 8, 1, '#c8922a')
      .rect(4, 13, 8, 1, '#c8922a')
      .rect(5, 14, 6, 1, '#e0b040')
      .rect(4, 3, 8, 10, (x, y) =>
        x === 0 || x === 7 ? '#8a6a2a' : blend(b, a, Math.min(1, Math.hypot(x - 3.5, y - 4.5) / 4.4)),
      ),
  );
// ---- 文字に混ぜて使うアイコン (U+E1A0〜) ----
// 画面の文字に混ぜられる自作の絵は、E1ページだけ(ほかのページは✕の四角になる)。しかも本体は、E1の文字の置き場所と幅を、そのマスの絵ではなく、
// 画像の左上に縮めた別の場所(1マスを16点ではなく10点と数えた所)の絵で決める。1.26.71の画面で256マスを測って確かめた決まり:
//   絵の置き場所 = いまの位置 + 1 - 印の左端    次の文字まで = 印の幅 + 1    (印がなければ、左端0・次の文字まで4)
// ふつうに絵を並べると、となりの絵の切れはしで測られて、左右にずれる。そこで、絵は160番より後のマスに左づめで描き、測られる場所(160番より前なので画面には出ない)に、絵と同じ幅の印を付ける。
// マスそのものの幅を見る所(名札など)でも同じ並びになるよう、マスの両端に見えない点(不透明度1/255)も置く。文字の色(§)は絵には付かない
export const GLYPH = { mark: '￭', to: '￫', tagCell: '▮', tagElite: '★' };
export const glyphSheet = new Canvas(256),
  MEASURE = 10;
/** 絵を左上につめて、[絵, 幅, 高さ] を返す */
const trim = c => {
  let x0 = 99,
    y0 = 99,
    x1 = -1,
    y1 = -1;
  for (let y = 0; y < c.h; y++)
    for (let x = 0; x < c.w; x++)
      if (c.get(x, y)[3]) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  return [new Canvas(16).blit(c, -x0, -y0), x1 - x0 + 1, y1 - y0 + 1];
};
/** n=マスの番号  box=絵を置く幅(省くと絵の幅。10まで)  tile=すき間なく並べる(目盛り) */
const gl = (n, name, art, { box, tile } = {}) => {
  const [c, w, h] = trim(art),
    W = box ?? w,
    X = (n & 15) * 16,
    Y = (n >> 4) * 16,
    mx = (n & 15) * MEASURE,
    my = (n >> 4) * MEASURE;
  if (n < 160 || n > 239 || W > MEASURE || h > 10) throw new Error('アイコンの場所か大きさが合わない: ' + name);
  glyphSheet.blit(c, X + ((W - w) >> 1), Y + Math.round(7.75 - h / 2));
  for (const x of [0, W - 1]) if (!glyphSheet.get(X + x, Y + 8)[3]) glyphSheet.set(X + x, Y + 8, [255, 255, 255, 1]);
  for (const x of [0, W - (tile ? 2 : 1)]) glyphSheet.set(mx + x, my + 5, '#ffffff');
  GLYPH[name] = String.fromCharCode(0xe100 + n);
};
const g8 = (rows, pal) => new Canvas(16).art(0, 0, rows, pal);
gl(
  160,
  'hp',
  g8(['.##..##.', '########', '#+######', '########', '.######.', '..####..', '...##...'], {
    '#': '#ff4a5a',
    '+': '#ffd0d4',
  }),
);
gl(
  161,
  'mp',
  g8(['...##...', '...##...', '..####..', '.######.', '.#+####.', '.#+####.', '..####..'], {
    '#': '#4a9aff',
    '+': '#d8ecff',
  }),
);
gl(
  162,
  'gold',
  g8(['..####..', '.######.', '##+##+##', '##+##+##', '##+##+##', '.######.', '..####..'], {
    '#': '#ffd24a',
    '+': '#c8922a',
  }),
);
gl(
  163,
  'star',
  g8(['...##...', '...##...', '########', '.######.', '..####..', '.##..##.', '.#....#.'], { '#': '#ffe27a' }),
);
gl(
  164,
  'exp',
  g8(['..####..', '.######.', '##.##.##', '########', '##.##.##', '.######.', '..####..'], { '#': '#8aef5a' }),
);
gl(165, 'quest', g8(['###', '###', '###', '###', '.#.', '...', '###'], { '#': '#ffd24a' }));
gl(
  166,
  'ask',
  g8(['.#####..', '##...##.', '....##..', '...##...', '...##...', '........', '...##...'], { '#': '#8fe6ff' }),
);
gl(167, 'check', g8(['......##', '.....##.', '....##..', '##.##...', '.###....', '..#.....'], { '#': '#8aef5a' }), {
  box: 8,
});
gl(168, 'dot', g8(['##', '##'], { '#': '#e8e8e8' }), { box: 8 }); // dot は、check と同じ幅の「・」
// 矢印(前から時計回り)。どの向きも同じ幅で、上下の行に重ならない高さにする
for (let i = 0; i < 8; i++) {
  const a = ((i * 45 - 90) * Math.PI) / 180,
    r = v => Math.round(v * 1e6) / 1e6,
    C = r(Math.cos(a)),
    Z = r(Math.sin(a)),
    back = i % 2 ? 5 : i % 4 ? 3 : 2,
    c = new Canvas(16);
  for (let y = 0; y < 13; y++)
    for (let x = 0; x < 13; x++) {
      const dx = x - 6,
        dy = y - 6,
        u = dx * C + dy * Z,
        v = Math.abs(dy * C - dx * Z);
      if (u > 0 ? u <= 6 && v <= (6 - u) * 0.95 + 0.2 : u >= -back && v <= 1.4)
        c.set(x, y, u > 0 ? '#ffe27a' : '#e8b83a');
    }
  gl(176 + i, 'dir' + i, c, { box: 10 });
}
// HP・MPの目盛り: 残り4段階。右の1点は区切りで、となりとすき間なくつながる
for (const [i, n, a, b] of [
  [0, 'h', '#ff4a5a', '#5a1c26'],
  [1, 'm', '#4a9aff', '#1c2c5a'],
])
  for (let k = 0; k <= 4; k++) {
    const c = new Canvas(16).rect(0, 0, 6, 6, '#0c0a12');
    for (let x = 0; x < 5; x++)
      for (let y = 0; y < 4; y++) c.set(x, 1 + y, x < k * 1.25 ? shade(a, y === 0 ? 1.25 : y === 3 ? 0.75 : 1) : b);
    gl(192 + i * 8 + k, n + k, c, { tile: true });
  }
LAMPS.forEach(([k, a, b], i) =>
  gl(
    208 + i,
    'l_' + k,
    new Canvas(16)
      .rect(1, 0, 6, 1, '#e0b040')
      .rect(0, 1, 8, 1, '#c8922a')
      .rect(0, 2, 8, 5, (x, y) =>
        x === 0 || x === 7 ? '#8a6a2a' : blend(b, a, Math.min(1, Math.hypot(x - 3.5, y - 2) / 3.6)),
      )
      .rect(0, 7, 8, 1, '#c8922a')
      .rect(1, 8, 6, 1, '#e0b040'),
  ),
);
// ---- 粒子 ----
export const PART = {};
const pt = (id, w, h, f) => {
  const c = new Canvas(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = f(((x + 0.5) / w) * 2 - 1, ((y + 0.5) / h) * 2 - 1, x, y);
      if (v > 0) c.set(x, y, [255, 255, 255, Math.round(Math.min(1, v) * 255)]);
    }
  PART[id] = c;
};
pt('ring', 64, 64, (x, y) => {
  const d = Math.hypot(x, y);
  return d > 1 ? 0 : d > 0.9 ? 0.95 : d > 0.84 ? 0.5 : 0.16 + 0.16 * d;
});
pt('disc', 64, 64, (x, y) => {
  const d = Math.hypot(x, y);
  return d > 1 ? 0 : d > 0.93 ? 0.9 : 0.45;
});
pt('wave', 64, 64, (x, y) => {
  const d = Math.hypot(x, y);
  return d > 1 || d < 0.7 ? 0 : (d - 0.7) / 0.3;
});
pt('soft', 32, 32, (x, y) => Math.max(0, 1 - Math.hypot(x, y)) ** 1.6);
pt('dot', 8, 8, (x, y) => (Math.hypot(x, y) < 0.8 ? 1 : 0));
pt('spark', 16, 16, (x, y) => {
  const a = Math.abs(x),
    b = Math.abs(y);
  return a * b < 0.02 && Math.max(a, b) < 0.95 ? 1 - Math.max(a, b) * 0.6 : 0;
});
pt('slash', 64, 64, (x, y) => {
  const d = Math.hypot(x, y),
    a = Math.atan2(y, x);
  if (a > 0.3 || a < -2.9) return 0;
  const t = (a + 2.9) / 3.2,
    w = 0.3 * Math.sin(t * Math.PI);
  return d < 0.95 && d > 0.95 - w ? 0.3 + (0.7 * (d - (0.95 - w))) / w : 0;
});
pt('beam', 16, 64, (x, y) => (1 - Math.abs(x)) ** 1.5 * (y < 0 ? 1 + y * 0.9 : 1));
pt('bolt', 16, 64, (x, y, px, py) => {
  const z = [0, 0.35, -0.3, 0.25, -0.35, 0.1, -0.2, 0.3, 0];
  const k = ((y + 1) / 2) * 8,
    i = Math.floor(k),
    c = z[i] + (z[i + 1] - z[i]) * (k - i);
  const d = Math.abs(x - c);
  return d < 0.16 ? 1 : d < 0.42 ? 0.45 : 0;
});
pt('rune', 64, 64, (x, y) => {
  const d = Math.hypot(x, y),
    a = Math.atan2(y, x);
  if (d > 1) return 0;
  if (d > 0.94 || (d > 0.74 && d < 0.78)) return 1;
  if (d > 0.8 && d < 0.92) return Math.sin(a * 16) > 0.3 && Math.sin(a * 40 + d * 20) > -0.2 ? 0.9 : 0;
  const s = k => {
    const u = x * Math.cos(k) + y * Math.sin(k);
    return Math.abs(u - 0.37) < 0.022;
  };
  let on = 0;
  for (let k = 0; k < 6; k++) if (s((k * Math.PI) / 3)) on = 1;
  return on && d < 0.75 ? 0.9 : 0.07;
});
pt('leaf', 16, 16, (x, y) => {
  const u = (x + y) * 0.7,
    v = (x - y) * 0.7;
  return Math.abs(v) < 0.5 * (1 - u * u) ? (Math.abs(v) < 0.08 ? 0.6 : 1) : 0;
});
pt('smoke', 32, 32, (x, y) => {
  const d = Math.hypot(x, y);
  return d > 1 ? 0 : Math.max(0, (0.75 + N.n2(x * 3, y * 3) * 0.6) * (1 - d * d));
});
pt('flame', 16, 16, (x, y) => {
  const w = 0.85 * (y > 0 ? Math.sqrt(Math.max(0, 1 - y * y)) : (1 + y) ** 0.8);
  return Math.abs(x) < w ? 1 - Math.abs(x) * 0.3 : 0;
});
pt('snow', 16, 16, (x, y) => {
  const d = Math.hypot(x, y);
  if (d > 0.95) return 0;
  const a = Math.atan2(y, x);
  for (let k = 0; k < 3; k++) {
    const v = Math.abs(x * Math.sin((k * Math.PI) / 3) - y * Math.cos((k * Math.PI) / 3));
    if (v < 0.11) return 1;
  }
  return d < 0.3 ? 1 : 0;
});
// ---- ブロック ----
export const BLOCKS = {};
{
  const s = new Canvas(16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const e = x === 0 || y === 0 || x === 15 || y === 15,
        d = Math.abs(x - 7.5) + Math.abs(y - 7.5);
      s.set(
        x,
        y,
        e
          ? [232, 200, 255, 235]
          : d > 5.5 && d < 7.6
            ? [214, 160, 255, 225]
            : d < 2
              ? [255, 236, 255, 240]
              : [92 + ((x * 7 + y * 13) % 5) * 6, 40, 160, 150],
      );
    }
  BLOCKS.seal = s;
  const b = new Canvas(16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const e = x === 0 || y === 0 || x === 15 || y === 15,
        n = N.n2(x / 5, y / 5);
      b.set(
        x,
        y,
        e
          ? [255, 250, 224, 240]
          : hash3(x, y, 4) < 0.05
            ? [255, 255, 255, 250]
            : [Math.round(170 + n * 40), Math.round(210 + n * 30), 255, 205],
      );
    }
  BLOCKS.bridge = b;
  // 火の消えた街灯。左上から: 胴の横 6×7・胴の上下 6×6・笠の横 4×2・笠の上 4×4・鎖 3×4 と 3×6(形は packs.mjs)
  const l = new Canvas(16),
    INK = {
      k: [38, 42, 54, 255], // 鉄のわく
      f: [66, 72, 90, 255],
      h: [98, 106, 126, 255],
      g: [92, 96, 104, 255], // くもったガラス
      w: [126, 132, 140, 255],
      s: [44, 38, 40, 255], // 燃えさしの芯
    };
  const put = (x0, y0, rows) =>
    rows.forEach((r, y) => [...r].forEach((c, x) => INK[c] && l.set(x0 + x, y0 + y, INK[c])));
  put(0, 0, ['fhhhhf', 'kgwggk', 'kwgggk', 'kggsgk', 'kggsgk', 'kssssk', 'kffffk']);
  put(0, 7, ['kffffk', 'fhhhhf', 'fhffhf', 'fhffhf', 'fhhhhf', 'kffffk']);
  put(6, 0, ['fhhf', 'kffk']);
  put(6, 2, ['kffk', 'fhhf', 'fhhf', 'kffk']);
  put(11, 0, ['.f.', 'k.h', 'k.h', '.f.']);
  put(11, 5, ['f.h', '.k.', '...', '...', '.f.', 'k.h']);
  BLOCKS.lamp = l;
}
// ---- 防具(立体) ----
export const ARMOR = {};
for (let t = 1; t <= 6; t++) {
  const [B, H, D, G, , J] = t === 1 ? ['#9a7a52', '#c8a878', '#6a5236', '#5a3a22', 0, '#e0c890'] : TC[t];
  const mt = t <= 2 ? 'cloth' : 'metal',
    gm = c => (t >= 3 ? 'glow' : 'plain');
  const mk = (part, f) => {
    const m = new Model(`armor_${part}_${t}`, { w: 2, h: 3, off: 1.2 });
    f(m);
    ARMOR[`${part}_${t}`] = m.build();
  };
  mk('helmet', m => {
    m.bone('head', [0, 24, 0]);
    if (t === 1)
      m.box([-4.6, 29.5, -4.6], [9.2, 3.4, 9.2], mt, B)
        .box([-4.8, 28.6, -4.8], [9.6, 1.2, 9.6], mt, D)
        .box([3.6, 30, -1], [1, 5, 2], 'leaf', '#7ac64a', { rot: [0, 0, -16] });
    else {
      m.box([-4.7, 28.4, -4.7], [9.4, 4.6, 9.4], mt, B)
        .box([-4.8, 24.4, 3.2], [9.6, 4.4, 1.6], mt, D)
        .box([-4.9, 24.6, -2], [1.4, 4.4, 5.6], mt, B)
        .box([3.5, 24.6, -2], [1.4, 4.4, 5.6], mt, B)
        .box([-4.9, 28, -5], [9.8, 1.2, 1.6], mt, G)
        .box([-1, 28.6, -5.5], [2, 2.4, 1], gm(), J);
      if (t === 3) m.box([-0.5, 32, -4], [1, 3, 8], mt, G);
      if (t === 4)
        m.pair([-6, 30, -1], [2, 5, 2], 'ice', H, { rot: [0, 0, -14] }).box([-1, 32, -3], [2, 4, 2], 'ice', H, {
          rot: [-14, 0, 0],
        });
      if (t === 5) m.pair([-6.4, 30, -1], [2, 6, 2], 'bone', '#d8c49a', { rot: [-16, 0, -22] });
      if (t === 6)
        m.pair([-6.6, 28, 0], [2, 7, 4], 'cloth', '#ffffff', { rot: [-20, 0, -10] }).box(
          [-0.6, 32.6, -4],
          [1.2, 3, 7],
          'glow',
          '#ffe27a',
        );
    }
  });
  mk('chest', m => {
    m.bone('body', [0, 24, 0])
      .box([-4.6, 12.4, -2.6], [9.2, 11.8, 5.2], mt, B)
      .box([-4.7, 12, -2.8], [9.4, 1.6, 5.6], mt, G)
      .box([-1.5, 17, -3.2], [3, 3, 1], gm(), J);
    if (t >= 3) m.box([-4.2, 19, -3], [8.4, 4.6, 6], mt, H);
    if (t === 6)
      m.box([-4.6, 3, 2.6], [9.2, 21, 1], 'cloth', '#4a3a96', {
        rot: [4, 0, 0],
        pivot: [0, 24, 2.6],
        tint: (c, a, v) => (hash3(a, v, 8) < 0.06 ? glow('#fff4c0') : null),
      });
    for (const [n, s] of [
      ['rightArm', -1],
      ['leftArm', 1],
    ]) {
      m.bone(n, [s * 5, 22, 0]);
      const x = s < 0 ? -8.5 : 3.6;
      m.box([x, 15.5, -2.5], [4.9, 8.9, 5], mt, B).box([x - 0.1, 13, -2.6], [5.1, 1.6, 5.2], mt, G);
      if (t >= 2) m.box([s < 0 ? -9.2 : 3.6, 21, -3], [5.6, 4, 6], mt, t >= 3 ? H : D);
      if (t === 4) m.box([s < 0 ? -8.6 : 6, 24, -1], [2, 4, 2], 'ice', H, { rot: [0, 0, s * -16] });
      if (t === 5) m.box([s < 0 ? -9 : 6.4, 24, -1], [2.4, 3, 2], 'bone', '#d8c49a', { rot: [0, 0, s * -20] });
    }
  });
  mk('legs', m => {
    m.bone('body', [0, 24, 0]).box([-4.4, 11.4, -2.4], [8.8, 3, 5], mt, D);
    for (const [n, s] of [
      ['rightLeg', -1],
      ['leftLeg', 1],
    ]) {
      m.bone(n, [s * 1.9, 12, 0]);
      const x = s < 0 ? -4.3 : 0;
      m.box([x, 5, -2.3], [4.3, 7.4, 4.6], mt, B);
      if (t >= 3) m.box([x + 0.4, 5.4, -3], [3.4, 2.6, 1], mt, H);
    }
  });
  mk('boots', m => {
    for (const [n, s] of [
      ['rightLeg', -1],
      ['leftLeg', 1],
    ]) {
      m.bone(n, [s * 1.9, 12, 0]);
      const x = s < 0 ? -4.5 : 0;
      m.box([x, -0.2, -2.6], [4.5, 5.4, 5.2], mt, D)
        .box([x, -0.2, -3.6], [4.5, 2, 1.4], mt, B)
        .box([s < 0 ? -4.7 : 0, 4.4, -2.8], [4.7, 1.2, 5.6], mt, G);
    }
  });
}

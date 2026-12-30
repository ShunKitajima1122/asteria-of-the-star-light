// 旅人の灯火。薄い鎧と、消えずに残った目・胸の灯を別の材質で描く。
import { MAT } from './model.mjs';
import { blend } from './canvas.mjs';

export function whiteFlower(m) {
  m.bone('root', [0, 0, 0])
    .box([-0.45, 0, -0.45], [0.9, 7, 0.9], 'leaf', '#78b685')
    .pair([0.3, 1.6, -0.7], [3, 1.2, 1.4], 'leaf', '#85ceb0', { rot: [0, 0, 28] })
    .pair([0.6, 6, -1], [2.6, 1.1, 2], 'glow', '#ebffff', { rot: [0, 0, 18] })
    .box([-1, 6, 0.6], [2, 1.1, 2.6], 'glow', '#ffffff', { rot: [-18, 0, 0] })
    .box([-1.1, 6.2, -3.1], [2.2, 1.1, 2.2], 'glow', '#efffff')
    .box([-0.9, 6.4, -0.9], [1.8, 1.4, 1.8], 'glow', '#ffda76');
  return m;
}

export function spirit(m, key, free) {
  const knight = key === 'boss_nox',
    soldier = key === 'boss_anubir',
    hunter = key === 'boss_fenris',
    smith = key === 'boss_volga',
    guard = key === 'boss_zephyr',
    helm = knight || soldier || guard,
    stand = free || knight,
    y = stand ? 12 : 4,
    collar = y + 10,
    crown = y + 19,
    steel = knight ? '#505686' : soldier ? '#708897' : '#54748f',
    border = knight ? '#c8d0ec' : '#a2ebee',
    sash = knight
      ? '#735fae'
      : hunter
        ? '#a5dcff'
        : smith
          ? '#c38867'
          : soldier
            ? '#e0b96f'
            : guard
              ? '#637ec1'
              : '#54bcaf';
  // 輪郭と飾りを濃く、裾の布を透かす。ときどき鎧の塗りが欠けている。
  const veil = (c, o) => {
    const h = blend(MAT.metal(c, o), '#88d9ff', o.r < 0.05 ? 0.52 : 0.18);
    return [h[0], h[1], h[2], o.r < 0.03 ? 65 : o.u === 0 || o.u === o.w - 1 ? 220 : 162];
  };
  m.bone('root', [0, 0, 0]).bone('spirit', [0, 0, 0], 'root');
  if (stand) {
    m.pair([0.3, 0, -2], [3.7, 12, 4], veil, steel)
      .pair([0.15, 0.1, -3], [4, 3, 5.1], veil, '#354968')
      .pair([0.1, 4, -2.15], [4, 1, 4.3], veil, border);
  } else {
    m.pair([0.3, 0.3, -9.5], [3.7, 4, 11.5], veil, steel)
      .pair([0.15, 0.2, -11], [4, 5.3, 3.6], veil, '#344262')
      .pair([0.05, 1, -7.4], [4.2, 3.5, 1.3], veil, border);
  }
  m.box([-4, y, -2.3], [8, 11, 4.6], veil, steel)
    .box([-4.4, y + 1, -2.6], [8.8, 1.7, 5.2], veil, '#34496d')
    .box([-1, y + 1, -3], [2, 1.7, 0.6], veil, border)
    .box([-5.5, 1, 2.5], [11, collar - 1, 0.8], veil, sash)
    .box([-4.6, collar - 2, -2.7], [9.2, 3, 5.4], veil, sash)
    .pair([4, collar - 9, -2], [3.4, 9, 4], veil, steel)
    .pair([3.8, collar - 3, -2.5], [4, 4, 5], veil, steel)
    .pair([3.7, collar - 3.3, -2.7], [4.2, 1, 5.4], veil, border)
    .pair([4, collar - 10, -3], [3.4, 3, 4], veil, '#92adcc')
    .box([-4, y + 11, -4], [8, 8, 8], veil, '#405873')
    .box([-4.5, crown - 3, -4.5], [9, 3.6, 9], veil, helm ? steel : sash)
    .pair([3.2, y + 11, -4.2], [1.3, 6, 8.4], veil, helm ? steel : sash)
    .box([-4.6, crown - 3, -4.6], [9.2, 0.8, 9.2], veil, border);
  if (helm) {
    m.box([-3.1, y + 11, -4.2], [6.2, 2.5, 0.7], veil, steel).box([-0.5, y + 12, -4.8], [1, 5, 0.8], veil, border);
    if (knight)
      m.box([-0.5, crown, -5], [1, 5, 9], veil, '#86dbff').pair([4.5, crown - 2, -1.5], [2, 6, 3], veil, border, {
        rot: [-18, 0, 14],
      });
    if (soldier) m.box([-1, crown, -4], [2, 3.5, 9], veil, sash);
    if (guard) m.pair([4.4, crown - 3, -1], [1.6, 3.7, 3], veil, border, { rot: [0, 0, -25] });
  } else if (smith) {
    m.box([-3.6, y + 9, -4.6], [7.2, 4.4, 1.4], veil, '#d7e2e4')
      .box([-2, y + 7, -4.5], [4, 2, 1.3], veil, '#c2ccdf')
      .box([-9, collar - 11, -3], [6, 4, 4], veil, '#465074');
  } else if (hunter) {
    m.pair([1.8, collar - 1, -4], [4, 3, 7], veil, '#e5f3fa').pair([2.3, crown, -2], [1.7, 3, 2], veil, '#c3defb', {
      rot: [0, 0, -20],
    });
  } else {
    m.box([-3.4, y + 2.8, -3.4], [5, 3, 0.9], veil, '#dbc99c', { rot: [0, 0, -10] }).box(
      [4, collar + 1, 2],
      [2, 2, 6],
      veil,
      '#8bb4c6',
    );
  }
  if (knight) {
    m.box([-6.4, 1, -4], [1.8, 14, 1.8], veil, '#423953')
      .box([-8.8, 10, -4.3], [6.6, 1.7, 2.5], veil, border)
      .box([-7, 0, -3.9], [3, 10, 1.3], veil, '#8deaff');
  } else if (!free) {
    m.box([-9, 0.25, -6], [1, 1, 5], veil, '#454668')
      .box([-11, 0.2, -6.6], [5, 1.3, 1], veil, border)
      .box([-9.6, 0.3, -10.4], [2.2, 0.7, 4], veil, border)
      .box([-8.5, 0.2, -14], [1.3, 0.7, 2.6], veil, '#c4eafa', { rot: [0, 27, 0] });
  }
  m.bone('ember', [0, 0, 0], 'root')
    .pair([1.2, y + 14, -4.3], [1.8, 1, 0.4], 'glow', '#afffff')
    .box([-1, y + 6, -3.5], [2, 2, 0.8], 'glow', '#ffe6a3', { rot: [0, 0, 45] });
  return m;
}

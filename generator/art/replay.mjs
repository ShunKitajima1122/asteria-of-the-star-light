// 観戦用の灯守。プレイヤーのスキンは保存せず、装備の形をそのまま重ねる。
import { Model } from './model.mjs';
import { ARMOR } from './icons.mjs';
import * as STAGE from './scenery.mjs';

export function double(id, cls, tier) {
  const m = new Model(id, { tex: 128, w: 4, h: 4, off: 1.5 });
  const skin = '#ebb488',
    hair = '#47302c',
    shirt = '#274263';
  const light = ['', '#eace99', '#baff8f', '#ffd054', '#89eeff', '#ff962f', '#e2bbff'][tier];
  m.bone('root', [0, 0, 0])
    .bone('body', [0, 12, 0], 'root')
    .box([-4, 12, -2], [8, 12, 4], 'cloth', shirt)
    .bone('head', [0, 24, 0], 'body')
    .box([-4, 24, -4], [8, 8, 8], 'skin', skin, {
      faces: {
        north: [
          ['hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'h......h', '.we..ew.', '........', '...mm...', '........'],
          { h: hair, w: '#ffffff', e: '#2e4d66', m: '#bd7156' },
        ],
      },
    })
    .box([-4.1, 25, 1], [8.2, 7, 3.2], 'fur', hair);
  for (const side of [-1, 1]) {
    const r = side < 0;
    m.bone(r ? 'rightArm' : 'leftArm', [side * 5, 22, 0], 'body').box([r ? -8 : 4, 12, -2], [4, 12, 4], 'skin', skin);
    if (r) {
      if (cls === 'sword') {
        m.box([-6.6, 13, -4], [1.2, 1.2, 7], 'plain', hair)
          .box([-7, 11, -5], [2, 6, 1.5], 'metal', '#e8b75c')
          .box([-6.6, 12.8, -18], [1.2, 2.4, 13], 'metal', light)
          .box([-6.45, 13.5, -19], [0.9, 1, 13], 'glow', light);
      } else if (cls === 'bow') {
        m.box([-6.7, 13, -4], [1.4, 1.5, 8], 'metal', light);
        for (const j of [-1, 1]) m.box([-6.7, 13 + j * 3, -6], [1.4, 1.5, 5], 'plain', hair, { rot: [j * 42, 0, 0] });
        m.box([-6.1, 7, -6], [0.2, 13, 0.3], 'plain', '#e5ddbd');
      } else {
        m.box([-6.6, 13, -17], [1.2, 1.2, 24], 'plain', hair)
          .box([-7.4, 12.2, -17], [2.8, 2.8, 2], 'metal', '#e8b75c')
          .box([-7.6, 12, -21], [3.2, 3.2, 3.2], 'glow', light, { rot: [45, 0, 45] });
      }
    }
    m.bone(r ? 'rightLeg' : 'leftLeg', [side * 2, 12, 0], 'root').box([r ? -4 : 0, 0, -2], [4, 12, 4], 'cloth', shirt);
  }
  for (const part of ['helmet', 'chest', 'legs', 'boots']) {
    for (const box of ARMOR[part + '_' + tier].cubes) {
      m.cur = m.bones.find(b => b.name === box.bone.name);
      m.box(box.o, box.s, box.m, box.c, box);
    }
  }
  return m.build();
}

/**
 * 式 value の値まで、1ティックかけて直線でつなぐ。結果は v.<id> に入る。
 *   性質は1秒に20回しか届かないので、そのまま式に使うと、段々に動いて見える。
 *   _a いまつないでいる元の値  _b 届いた値  _k つなぎぐあい(0〜1)
 */
const glide = (id, value) => ({
  initialize: ['', '_a', '_b'].map(k => `v.${id}${k} = ${value};`).concat(`v.${id}_k = 1;`),
  pre_animation: [
    `v.${id}_k = math.min(1, (${value} == v.${id}_b ? v.${id}_k : 0) + q.delta_time * 20);`,
    `v.${id}_a = ${value} == v.${id}_b ? v.${id}_a : v.${id};`,
    `v.${id}_b = ${value};`,
    `v.${id} = v.${id}_a + (v.${id}_b - v.${id}_a) * v.${id}_k;`,
  ],
});
const age = glide('age', "q.property('aster:age') * 0.25"),
  stride = glide('stride', "q.property('aster:stride')"),
  raise = glide('raise', "q.property('aster:raise')");
/** 灯守の手足の下ごしらえ */
export const LIMBS = {
  initialize: [...stride.initialize, ...raise.initialize],
  pre_animation: [...stride.pre_animation, ...raise.pre_animation],
};
/** 仕掛けの下ごしらえ。停止・巻き戻しの間も、牙や氷の柱が予兆より先に出きらないように、現れてからの時間を送ってもらう */
export const SCENERY = {
  initialize: [...STAGE.INIT, ...age.initialize],
  pre_animation: [...age.pre_animation, ...STAGE.SETUP.map(s => s.replace('q.life_time * 20', 'v.age'))],
};

// 座標を送って動かすので、歩幅は本体の移動速度から取らず再生位置で決める。
export const walk = {
  format_version: '1.8.0',
  animations: {
    'animation.aster.replay': {
      loop: true,
      bones: {
        rightLeg: { rotation: ['v.stride', 0, 0] },
        leftLeg: { rotation: ['-v.stride', 0, 0] },
        leftArm: { rotation: ['v.stride * 0.6', 0, -3] },
        rightArm: { rotation: ['-18 - v.stride * 0.4 - v.raise', 0, 4] },
      },
    },
  },
};

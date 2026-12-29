// 全モデル共通のアニメーション(骨の名前で適用)。存在しない骨は無視される
const W = 'q.modified_distance_moved * 38.17',
  S = 'math.min(q.modified_move_speed, 1.0)';
const A = {};
const a = (id, o) => {
  A['animation.aster.' + id] = o;
};
a('look', { loop: true, bones: { head: { rotation: ['q.target_x_rotation', 'q.target_y_rotation', 0] } } });
a('biped', {
  loop: true,
  bones: {
    leg_r: { rotation: [`math.cos(${W}) * 48 * ${S}`, 0, 0] },
    leg_l: { rotation: [`math.cos(${W} + 180) * 48 * ${S}`, 0, 0] },
    arm_r: {
      rotation: [
        `math.cos(${W} + 180) * 34 * ${S} - math.sin(q.life_time * 80) * 2`,
        0,
        'math.cos(q.life_time * 70) * 1.6 + 1.6',
      ],
    },
    arm_l: {
      rotation: [
        `math.cos(${W}) * 34 * ${S} + math.sin(q.life_time * 80) * 2`,
        0,
        '-math.cos(q.life_time * 70) * 1.6 - 1.6',
      ],
    },
    cape: { rotation: [`20 * ${S} + math.sin(q.life_time * 90) * 2`, 0, 0] },
    body: { rotation: [`4 * ${S}`, 0, 0] },
  },
});
a('quad', {
  loop: true,
  bones: {
    leg0: { rotation: [`math.cos(${W} * 1.2) * 46 * ${S}`, 0, 0] },
    leg1: { rotation: [`math.cos(${W} * 1.2 + 180) * 46 * ${S}`, 0, 0] },
    leg2: { rotation: [`math.cos(${W} * 1.2 + 180) * 46 * ${S}`, 0, 0] },
    leg3: { rotation: [`math.cos(${W} * 1.2) * 46 * ${S}`, 0, 0] },
    tail: { rotation: ['math.sin(q.life_time * 60) * 4', `math.sin(q.life_time * 110) * 9`, 0] },
    tail2: { rotation: [0, 'math.sin(q.life_time * 110 - 40) * 9', 0] },
    tail3: { rotation: [0, 'math.sin(q.life_time * 110 - 80) * 9', 0] },
    body: { position: [0, `math.abs(math.sin(${W} * 1.2)) * 1.2 * ${S}`, 0] },
    jaw: { rotation: ['3 + math.sin(q.life_time * 90) * 3', 0, 0] },
    neck: { rotation: ['math.sin(q.life_time * 50) * 3', 'q.target_y_rotation * 0.3', 0] },
    neck2: { rotation: ['math.sin(q.life_time * 50 - 50) * 3', 'q.target_y_rotation * 0.3', 0] },
  },
});
a('bug', {
  loop: true,
  bones: {
    leg0: { rotation: [0, `math.sin(${W} * 2) * 24 * ${S}`, 0] },
    leg1: { rotation: [0, `math.sin(${W} * 2) * 24 * ${S}`, 0] },
    leg2: { rotation: [0, `-math.sin(${W} * 2) * 24 * ${S}`, 0] },
    leg3: { rotation: [0, `-math.sin(${W} * 2) * 24 * ${S}`, 0] },
    leg4: { rotation: [0, `math.sin(${W} * 2) * 24 * ${S}`, 0] },
    leg5: { rotation: [0, `math.sin(${W} * 2) * 24 * ${S}`, 0] },
    arm_r: { rotation: [0, 'math.sin(q.life_time * 100) * 6', 0] },
    arm_l: { rotation: [0, '-math.sin(q.life_time * 100) * 6', 0] },
    tail: { rotation: ['math.sin(q.life_time * 90) * 5', 0, 0] },
    tail2: { rotation: ['math.sin(q.life_time * 90 - 40) * 5', 0, 0] },
  },
});
a('slime', {
  loop: true,
  bones: {
    body: {
      scale: [
        `1 + math.sin(q.life_time * 220) * 0.04 + math.abs(math.sin(${W} * 1.3)) * 0.12 * ${S}`,
        `1 - math.sin(q.life_time * 220) * 0.05 + math.sin(${W} * 2.6) * 0.18 * ${S}`,
        `1 + math.sin(q.life_time * 220) * 0.04 + math.abs(math.sin(${W} * 1.3)) * 0.12 * ${S}`,
      ],
      position: [0, `math.abs(math.sin(${W} * 1.3)) * 5 * ${S}`, 0],
    },
    leaf: { rotation: ['math.sin(q.life_time * 160) * 7', 0, 'math.cos(q.life_time * 130) * 7'] },
  },
});
a('float', {
  loop: true,
  bones: {
    root: { position: [0, '3 + math.sin(q.life_time * 100) * 1.8', 0] },
    ring: { rotation: [0, 'q.life_time * 90', 0] },
    arm_r: { rotation: ['math.sin(q.life_time * 80) * 6', 0, 'math.cos(q.life_time * 80) * 4 + 5'] },
    arm_l: { rotation: ['-math.sin(q.life_time * 80) * 6', 0, '-math.cos(q.life_time * 80) * 4 - 5'] },
    halo: { rotation: [0, 0, 'q.life_time * 24'] },
  },
});
a('flap', {
  loop: true,
  bones: {
    wing_r: { rotation: [0, 'math.sin(q.life_time * 420) * 32', 'math.sin(q.life_time * 420) * 10'] },
    wing_l: { rotation: [0, '-math.sin(q.life_time * 420) * 32', '-math.sin(q.life_time * 420) * 10'] },
    tail: { rotation: ['math.sin(q.life_time * 120) * 8', 0, 0] },
  },
});
a('wings_slow', {
  loop: true,
  bones: {
    wing_r: { rotation: [0, 'math.sin(q.life_time * 90) * 7', 'math.sin(q.life_time * 90) * 5'] },
    wing_l: { rotation: [0, '-math.sin(q.life_time * 90) * 7', '-math.sin(q.life_time * 90) * 5'] },
  },
});
a('hover', {
  loop: true,
  blend_weight: 1,
  bones: {
    root: { position: [0, '26 + math.sin(q.life_time * 200) * 4', 0] },
    wing_r: { rotation: [0, 0, '-math.sin(q.life_time * 360) * 34'] },
    wing_l: { rotation: [0, 0, 'math.sin(q.life_time * 360) * 34'] },
    wing_r2: { rotation: [0, 0, '-math.sin(q.life_time * 360 - 50) * 26'] },
    wing_l2: { rotation: [0, 0, 'math.sin(q.life_time * 360 - 50) * 26'] },
    leg0: { rotation: [34, 0, 0] },
    leg1: { rotation: [34, 0, 0] },
    leg2: { rotation: [46, 0, 0] },
    leg3: { rotation: [46, 0, 0] },
  },
});
a('kneel', {
  loop: true,
  bones: {
    body: { rotation: [26, 0, 0], position: [0, -4, 0] },
    head: { rotation: [24, 0, 0] },
    arm_r: { rotation: [-24, 0, 0] },
    arm_l: { rotation: [-24, 0, 0] },
    neck: { rotation: [30, 0, 0] },
    jaw: { rotation: [14, 0, 0] },
    wing_r: { rotation: [0, 0, 26] },
    wing_l: { rotation: [0, 0, -26] },
  },
});
// 剣を立てて受ける構え(bosses/zephyr.js の ward)
a('ward', {
  loop: true,
  bones: {
    body: { rotation: [4, 22, 0], position: [0, '-1.5 + math.sin(q.life_time * 200) * 0.3', 0] },
    head: { rotation: [4, -20, 0] },
    arm_r: { rotation: ['-84 + math.sin(q.life_time * 200) * 1.5', -34, 0] },
    arm_l: { rotation: [-72, 40, 0] },
    leg_r: { rotation: [22, 0, 6] },
    leg_l: { rotation: [-20, 0, -6] },
  },
});
// 姿を消している間。どの形も、いちばん外の骨は root
a('gone', { loop: true, bones: { root: { scale: 0 } } });
a('spin', {
  loop: true,
  bones: {
    spin: { rotation: [0, 'q.life_time * 60', 0], position: [0, 'math.sin(q.life_time * 90) * 1.2', 0] },
    ring: { rotation: [0, '-q.life_time * 40', 0] },
    flame: { scale: [1, '1 + math.sin(q.life_time * 500) * 0.08', 1] },
    mark: { rotation: [0, 'q.life_time * 100', 0], position: [0, 'math.sin(q.life_time * 200) * 1', 0] },
  },
});
a('lid', { loop: true, bones: { lid: { rotation: ["q.property('aster:lit') > 0 ? -100 : 0", 0, 0] } } });
a('melee', {
  loop: true,
  bones: {
    arm_r: { rotation: ['-95 * math.sin(variable.attack_time * 180)', 0, 0] },
    arm_l: { rotation: ['-55 * math.sin(variable.attack_time * 180)', 0, 0] },
    head: { rotation: ['14 * math.sin(variable.attack_time * 180)', 0, 0] },
    body: { rotation: ['8 * math.sin(variable.attack_time * 180)', 0, 0] },
    jaw: { rotation: ['22 * math.sin(variable.attack_time * 180)', 0, 0] },
    tail3: { rotation: ['-30 * math.sin(variable.attack_time * 180)', 0, 0] },
  },
});
// ---- スクリプトから再生する一度きりの動き ----
const kf = o => Object.fromEntries(Object.entries(o).map(([t, v]) => [t, v]));
const one = (id, len, bones) =>
  a(id, {
    animation_length: len,
    bones: Object.fromEntries(
      Object.entries(bones).map(([b, v]) => [
        b,
        Array.isArray(Object.values(v)[0])
          ? { rotation: kf(v) }
          : Object.fromEntries(Object.entries(v).map(([k, q]) => [k, kf(q)])),
      ]),
    ),
  });
const mir = o => Object.fromEntries(Object.entries(o).map(([t, v]) => [t, [v[0], -v[1], -v[2]]]));
{
  const up = {
    '0.0': [0, 0, 0],
    0.7: [-170, 0, 10],
    '1.0': [-175, 0, 12],
    1.12: [-20, 0, 0],
    1.35: [-20, 0, 0],
    1.6: [0, 0, 0],
  };
  one('slam', 1.6, {
    arm_r: up,
    arm_l: mir(up),
    body: { '0.0': [0, 0, 0], 0.9: [-16, 0, 0], 1.12: [28, 0, 0], 1.35: [28, 0, 0], 1.6: [0, 0, 0] },
    head: { '0.0': [0, 0, 0], 0.9: [-14, 0, 0], 1.12: [10, 0, 0], 1.6: [0, 0, 0] },
    leg0: { '0.0': [0, 0, 0], 0.9: [-50, 0, 0], 1.1: [0, 0, 0] },
    leg1: { '0.0': [0, 0, 0], 0.9: [-50, 0, 0], 1.1: [0, 0, 0] },
  });
}
{
  const up = { '0.0': [0, 0, 0], 0.3: [-120, 0, 24], 1.2: [-130, 0, 30], 1.5: [0, 0, 0] };
  one('cast', 1.5, {
    arm_r: up,
    arm_l: mir(up),
    head: { '0.0': [0, 0, 0], 0.4: [-16, 0, 0], 1.2: [-16, 0, 0], 1.5: [0, 0, 0] },
    body: { '0.0': [0, 0, 0], 0.4: [-6, 0, 0], 1.2: [-6, 0, 0], 1.5: [0, 0, 0] },
    jaw: { '0.0': [0, 0, 0], 0.4: [26, 0, 0], 1.2: [26, 0, 0], 1.5: [0, 0, 0] },
  });
}
one('lunge', 1.1, {
  body: {
    rotation: { '0.0': [0, 0, 0], 0.5: [14, 0, 0], 0.62: [-12, 0, 0], 1.1: [0, 0, 0] },
    position: { '0.0': [0, 0, 0], 0.5: [0, -3, 3], 0.62: [0, 2, -4], 1.1: [0, 0, 0] },
  },
  head: { '0.0': [0, 0, 0], 0.5: [-14, 0, 0], 0.62: [16, 0, 0], 1.1: [0, 0, 0] },
  jaw: { '0.0': [0, 0, 0], 0.5: [30, 0, 0], 1.1: [0, 0, 0] },
  arm_r: { '0.0': [0, 0, 0], 0.5: [40, 0, 0], 0.62: [-100, 0, 0], 1.1: [0, 0, 0] },
});
one('roar', 1.8, {
  head: { '0.0': [0, 0, 0], 0.4: [-26, 0, 0], 1.4: [-30, 0, 0], 1.8: [0, 0, 0] },
  jaw: { '0.0': [0, 0, 0], 0.4: [36, 0, 0], 1.4: [36, 0, 0], 1.8: [0, 0, 0] },
  neck: { '0.0': [0, 0, 0], 0.5: [-20, 0, 0], 1.4: [-20, 0, 0], 1.8: [0, 0, 0] },
  arm_r: { '0.0': [0, 0, 0], 0.4: [-30, 0, 60], 1.4: [-30, 0, 66], 1.8: [0, 0, 0] },
  arm_l: { '0.0': [0, 0, 0], 0.4: [-30, 0, -60], 1.4: [-30, 0, -66], 1.8: [0, 0, 0] },
  body: { '0.0': [0, 0, 0], 0.4: [-12, 0, 0], 1.4: [-12, 0, 0], 1.8: [0, 0, 0] },
  wing_r: { '0.0': [0, 0, 0], 0.4: [0, 0, -30], 1.4: [0, 0, -30], 1.8: [0, 0, 0] },
  wing_l: { '0.0': [0, 0, 0], 0.4: [0, 0, 30], 1.4: [0, 0, 30], 1.8: [0, 0, 0] },
});
// 床へ沈んで、べつの所から突き出る。沈みきってから場所を移す(bosses/nox.js の sink)
one('sink', 2.9, {
  root: {
    position: {
      '0.0': [0, 0, 0],
      0.15: [0, 5, 0],
      0.65: [0, -125, 0],
      2.38: [0, -125, 0],
      2.52: [0, 14, 0],
      2.9: [0, 0, 0],
    },
  },
  arm_r: { '0.0': [0, 0, 0], 0.15: [-150, 0, 20], 2.3: [-165, 0, 16], 2.55: [-150, 0, 40], 2.9: [0, 0, 0] },
  arm_l: { '0.0': [0, 0, 0], 0.15: [-150, 0, -20], 2.3: [-165, 0, -16], 2.55: [-150, 0, -40], 2.9: [0, 0, 0] },
  wing_r: { '0.0': [0, 0, 0], 0.3: [0, 0, 50], 2.3: [0, 0, 50], 2.55: [0, 0, -30], 2.9: [0, 0, 0] },
  wing_l: { '0.0': [0, 0, 0], 0.3: [0, 0, -50], 2.3: [0, 0, -50], 2.55: [0, 0, 30], 2.9: [0, 0, 0] },
});
// 床から躍り出る。隠れていた姿(gone)を戻すのと同時に始める(bosses/anubir.js の dive)
one('surface', 0.9, {
  root: { position: { '0.0': [0, -90, 0], 0.12: [0, 16, 0], 0.3: [0, 12, 0], 0.45: [0, 0, 0], 0.9: [0, 0, 0] } },
  arm_r: { '0.0': [-170, 0, 12], 0.3: [-160, 0, 20], 0.45: [-30, 0, 0], 0.9: [0, 0, 0] },
  arm_l: { '0.0': [-170, 0, -12], 0.3: [-160, 0, -20], 0.45: [-30, 0, 0], 0.9: [0, 0, 0] },
  body: { '0.0': [-10, 0, 0], 0.3: [-14, 0, 0], 0.45: [24, 0, 0], 0.9: [0, 0, 0] },
});
one('swing', 1.2, {
  arm_r: { '0.0': [0, 0, 0], 0.6: [-70, 60, 40], 0.8: [-80, -70, 0], 1.2: [0, 0, 0] },
  body: { '0.0': [0, 0, 0], 0.6: [0, 30, 0], 0.8: [6, -36, 0], 1.2: [0, 0, 0] },
  tail: { '0.0': [0, 0, 0], 0.6: [0, -40, 0], 0.8: [0, 60, 0], 1.2: [0, 0, 0] },
  tail2: { '0.0': [0, 0, 0], 0.6: [0, -30, 0], 0.8: [0, 50, 0], 1.2: [0, 0, 0] },
  root: { '0.0': [0, 0, 0], 0.6: [0, 12, 0], 0.8: [0, -20, 0], 1.2: [0, 0, 0] },
});
one('aim', 0.9, {
  arm_r: { '0.0': [0, 0, 0], 0.3: [-104, -8, 0], 0.6: [-92, 0, 0], 0.9: [0, 0, 0] },
  arm_l: { '0.0': [0, 0, 0], 0.3: [-98, 34, 0], 0.6: [-64, 40, 0], 0.9: [0, 0, 0] },
  body: { '0.0': [0, 0, 0], 0.3: [-6, 0, 0], 0.55: [8, 0, 0], 0.9: [0, 0, 0] },
});
one('thrust', 1.2, {
  arm_r: { rotation: { '0.0': [0, 0, 0], 0.7: [30, 0, 0], 0.85: [-85, 0, 0], '1.0': [-85, 0, 0], 1.2: [0, 0, 0] } },
  body: { rotation: { '0.0': [0, 0, 0], 0.7: [-6, 26, 0], 0.85: [16, -14, 0], 1.2: [0, 0, 0] } },
});
one('breath', 2.6, {
  head: { '0.0': [0, 0, 0], 0.6: [-20, 0, 0], 0.9: [10, 0, 0], 2.2: [8, 0, 0], 2.6: [0, 0, 0] },
  neck: { '0.0': [0, 0, 0], 0.6: [-24, 0, 0], 0.9: [18, 0, 0], 2.2: [18, 0, 0], 2.6: [0, 0, 0] },
  jaw: { '0.0': [0, 0, 0], 0.6: [6, 0, 0], 0.9: [38, 0, 0], 2.2: [38, 0, 0], 2.6: [0, 0, 0] },
  body: { '0.0': [0, 0, 0], 0.6: [-6, 0, 0], 0.9: [4, 0, 0], 2.6: [0, 0, 0] },
});
one('p_spin', 0.5, {
  root: { '0.0': [0, 0, 0], 0.5: [0, 360, 0] },
  waist: { '0.0': [0, 0, 0], 0.5: [0, 360, 0] },
  rightArm: { '0.0': [-90, 0, 30], 0.4: [-90, 0, 60], 0.5: [0, 0, 0] },
});
one('p_cast', 0.6, {
  rightArm: { '0.0': [0, 0, 0], 0.12: [-150, 0, 10], 0.35: [-100, 0, 0], 0.6: [0, 0, 0] },
  leftArm: { '0.0': [0, 0, 0], 0.12: [-110, 0, -10], 0.35: [-90, 0, 0], 0.6: [0, 0, 0] },
});
one('p_shoot', 0.4, {
  rightArm: { '0.0': [-90, -10, 0], 0.25: [-90, -10, 0], 0.4: [0, 0, 0] },
  leftArm: { '0.0': [-90, 40, 0], 0.1: [-90, 20, 0], 0.25: [-90, 40, 0], 0.4: [0, 0, 0] },
});
one('p_slam', 0.7, {
  rightArm: { '0.0': [-170, 0, 0], 0.35: [-170, 0, 0], 0.45: [-30, 0, 0], 0.7: [0, 0, 0] },
  leftArm: { '0.0': [-160, 0, 0], 0.35: [-160, 0, 0], 0.45: [-30, 0, 0], 0.7: [0, 0, 0] },
});
one('p_guard', 1, {
  rightArm: { '0.0': [-60, -40, 0], 0.85: [-60, -40, 0], '1.0': [0, 0, 0] },
  leftArm: { '0.0': [-60, 40, 0], 0.85: [-60, 40, 0], '1.0': [0, 0, 0] },
});
export const ANIMATIONS = { format_version: '1.8.0', animations: A };
/** 種類ごとに常時動かすアニメーション */
export const RIG = {
  slime: ['slime', 'melee'],
  rabbit: ['quad', 'look', 'melee'],
  wolf: ['quad', 'look', 'melee'],
  frost_wolf: ['quad', 'look', 'melee'],
  scorpion: ['bug', 'melee'],
  salamander: ['quad', 'look', 'melee'],
  ice_spirit: ['float'],
  fire_spirit: ['float'],
  gargoyle: ['float', 'flap', 'look', 'melee'],
  dark_crystal: ['float'],
  shadow_mage: ['biped', 'look'],
  sand_shaman: ['biped', 'look'],
  boss_fenris: ['quad', 'look', 'melee'],
  boss_volga: ['quad', 'wings_slow', 'melee'],
  boss_nox: ['float', 'wings_slow', 'look', 'melee'],
  boss_nox2: ['float', 'wings_slow'],
};
export const rigOf = id => RIG[id] ?? ['biped', 'look', 'melee'];

// 粒子エフェクト。スクリプトから variable.color / radius / life などを渡して使う
const T = n => 'textures/aster/particle/' + n;
const FX = {};
const P = (id, tex, tw, th, mat, c) => {
  const k = Object.fromEntries(Object.entries(c).map(([n, v]) => ['minecraft:' + n, v]));
  FX[id] = {
    format_version: '1.10.0',
    particle_effect: {
      description: { identifier: 'aster:' + id, basic_render_parameters: { material: mat, texture: T(tex) } },
      components: {
        ...k,
        'minecraft:particle_appearance_billboard': {
          ...k['minecraft:particle_appearance_billboard'],
          uv: { texture_width: tw, texture_height: th, uv: [0, 0], uv_size: [tw, th] },
        },
      },
    },
  };
};
const age = 'variable.particle_age / variable.particle_lifetime';
const once = { active_time: 0.1 };
const col = a => ({ color: ['variable.color.r', 'variable.color.g', 'variable.color.b', a] });
const flat = (id, tex, alpha, size = 'variable.radius', mat = 'particles_blend') =>
  P(id, tex, 64, 64, mat, {
    emitter_rate_instant: { num_particles: 1 },
    emitter_lifetime_once: once,
    emitter_shape_point: {},
    particle_lifetime_expression: { max_lifetime: 'variable.life' },
    particle_appearance_billboard: { size: [size, size], facing_camera_mode: 'emitter_transform_xz' },
    particle_appearance_tinting: col(alpha),
  });
// 予兆円: 外枠は固定、中の円が広がり切った瞬間に攻撃が来る
flat('tele', 'ring', `math.min(1, ${age} * 6) * (0.75 + math.sin(variable.particle_age * 900) * 0.2)`);
flat('tele_in', 'disc', `0.30 + 0.45 * ${age}`, `variable.radius * ${age}`);
flat('wave', 'wave', `1 - ${age}`, `variable.radius * (0.15 + 0.85 * math.sqrt(${age}))`, 'particles_add');
flat('rune', 'rune', `math.min(1, ${age} * 5) * math.min(1, (1 - ${age}) * 5)`, 'variable.radius', 'particles_add');
flat('pool', 'disc', `0.5 * math.min(1, (1 - ${age}) * 6)`);
const burst = (id, tex, sz, o) =>
  P(id, tex, sz, sz, o.mat ?? 'particles_add', {
    emitter_rate_instant: { num_particles: o.n ?? 'variable.count' },
    emitter_lifetime_once: once,
    emitter_shape_sphere: { radius: o.r ?? 'variable.radius', surface_only: !!o.surf, direction: o.dir ?? 'outwards' },
    particle_lifetime_expression: { max_lifetime: o.life ?? 'math.random(0.4, 0.9)' },
    particle_initial_speed: o.speed ?? 'math.random(1, 4)',
    particle_motion_dynamic: { linear_acceleration: [0, o.g ?? -4, 0], linear_drag_coefficient: o.drag ?? 1.5 },
    ...(o.spin
      ? { particle_initial_spin: { rotation: 'math.random(0, 360)', rotation_rate: 'math.random(-240, 240)' } }
      : {}),
    particle_appearance_billboard: {
      size: [`${o.size ?? 0.12} * (1 - ${age} * 0.7)`, `${o.size ?? 0.12} * (1 - ${age} * 0.7)`],
      facing_camera_mode: 'lookat_xyz',
    },
    particle_appearance_tinting: col(`1 - ${age} * 0.6`),
  });
burst('burst', 'soft', 32, { size: 0.16 });
burst('sparks', 'spark', 16, { size: 0.13, speed: 'math.random(2, 6)' });
burst('flames', 'flame', 16, { size: 0.28, g: 3, speed: 'math.random(0.5, 3)' });
burst('leaves', 'leaf', 16, { size: 0.13, g: -1.2, spin: true, life: 'math.random(0.8, 1.8)', mat: 'particles_alpha' });
burst('snow', 'snow', 16, { size: 0.13, g: -1, spin: true, life: 'math.random(0.7, 1.5)' });
burst('smoke', 'smoke', 32, {
  size: 0.5,
  g: 0.6,
  speed: 'math.random(0.2, 1.4)',
  life: 'math.random(0.8, 1.6)',
  mat: 'particles_blend',
  spin: true,
});
burst('rise', 'spark', 16, { size: 0.13, g: 2.4, speed: 0.3, life: 'math.random(0.8, 1.6)' });
burst('gather', 'soft', 32, {
  size: 0.13,
  g: 0,
  drag: 0,
  dir: 'inwards',
  surf: true,
  speed: 'variable.radius * 1.4',
  life: 0.6,
});
// 弾: 向きと速さを受け取って飛ぶ光
P('bolt', 'soft', 32, 32, 'particles_add', {
  emitter_rate_instant: { num_particles: 1 },
  emitter_lifetime_once: once,
  emitter_shape_custom: {
    offset: [0, 0, 0],
    direction: ['variable.dir.direction_x', 'variable.dir.direction_y', 'variable.dir.direction_z'],
  },
  particle_lifetime_expression: { max_lifetime: 'variable.life' },
  particle_initial_speed: 'variable.dir.speed',
  particle_motion_dynamic: {},
  particle_appearance_billboard: { size: ['variable.radius', 'variable.radius'], facing_camera_mode: 'lookat_xyz' },
  particle_appearance_tinting: col(1),
});
P('trail', 'soft', 32, 32, 'particles_add', {
  emitter_rate_instant: { num_particles: 1 },
  emitter_lifetime_once: once,
  emitter_shape_point: {},
  particle_lifetime_expression: { max_lifetime: 'variable.life' },
  particle_appearance_billboard: {
    size: [`variable.radius * (1 - ${age})`, `variable.radius * (1 - ${age})`],
    facing_camera_mode: 'lookat_xyz',
  },
  particle_appearance_tinting: col(`1 - ${age}`),
});
P('slash', 'slash', 64, 64, 'particles_add', {
  emitter_rate_instant: { num_particles: 1 },
  emitter_lifetime_once: once,
  emitter_shape_point: {},
  particle_lifetime_expression: { max_lifetime: 0.22 },
  particle_initial_spin: { rotation: 'variable.angle', rotation_rate: -500 },
  particle_appearance_billboard: { size: ['variable.radius', 'variable.radius'], facing_camera_mode: 'lookat_xyz' },
  particle_appearance_tinting: col(`1 - ${age}`),
});
const column = (id, tex, o) =>
  P(id, tex, 16, 64, 'particles_add', {
    emitter_rate_instant: { num_particles: 1 },
    emitter_lifetime_once: once,
    emitter_shape_point: { offset: [0, 'variable.height', 0] },
    particle_lifetime_expression: { max_lifetime: 'variable.life' },
    particle_appearance_billboard: { size: ['variable.radius', 'variable.height'], facing_camera_mode: 'rotate_y' },
    particle_appearance_tinting: col(o),
  });
column('beam', 'beam', `math.sin(${age} * 180) * 0.8`);
column('bolt_v', 'bolt', `1 - ${age}`);
P('fall', 'beam', 16, 64, 'particles_add', {
  emitter_rate_instant: { num_particles: 1 },
  emitter_lifetime_once: once,
  emitter_shape_point: { offset: [0, 'variable.height', 0] },
  particle_lifetime_expression: { max_lifetime: 'variable.life' },
  particle_motion_parametric: { relative_position: [0, `-variable.height * ${age}`, 0] },
  particle_appearance_billboard: { size: ['variable.radius', 'variable.radius * 4'], facing_camera_mode: 'rotate_y' },
  particle_appearance_tinting: col(1),
});
P('ambient', 'soft', 32, 32, 'particles_add', {
  emitter_rate_instant: { num_particles: 'variable.count' },
  emitter_lifetime_once: once,
  emitter_shape_box: {
    half_dimensions: ['variable.radius', 'variable.radius * 0.4', 'variable.radius'],
    direction: 'outwards',
  },
  particle_lifetime_expression: { max_lifetime: 'math.random(2, 4)' },
  particle_initial_speed: 0.12,
  particle_motion_dynamic: { linear_acceleration: [0, 0.08, 0] },
  particle_appearance_billboard: { size: [0.05, 0.05], facing_camera_mode: 'lookat_xyz' },
  particle_appearance_tinting: col(`math.sin(${age} * 180) * 0.8`),
});
export const PARTICLES = FX;

// 観戦中は数ティックごとに描き直す。粒子を出し直しても、円の広がりや落下位置は記録の時刻から続ける。
export const REPLAY_PARTICLES = {};
for (const name of ['tele', 'tele_in', 'rune', 'pool', 'wave', 'fall', 'beam']) {
  const id = 'replay_' + name;
  const progress = 'math.clamp(variable.progress + variable.particle_age * variable.rate, 0, 1)';
  const particle = JSON.parse(JSON.stringify(FX[name]).replaceAll(age, progress));
  particle.particle_effect.description.identifier = 'aster:' + id;
  REPLAY_PARTICLES[id] = particle;
}

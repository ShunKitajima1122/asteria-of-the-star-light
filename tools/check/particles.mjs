// 粒子の書き方の点検。まちがいがあると、その粒子だけが出なくなり、画面を見るまで気づけない
import path from 'path';
import { walk, readJson } from '../lib/files.mjs';
/** 使っている部品と、書いてよい項目(null は中身を調べない) */
const PARTS = {
  emitter_local_space: ['position', 'rotation', 'velocity'],
  emitter_initialization: ['creation_expression', 'per_update_expression'],
  emitter_rate_instant: ['num_particles'],
  emitter_rate_steady: ['spawn_rate', 'max_particles'],
  emitter_lifetime_looping: ['active_time', 'sleep_time'],
  emitter_lifetime_once: ['active_time'],
  emitter_lifetime_expression: ['activation_expression', 'expiration_expression'],
  emitter_shape_point: ['offset', 'direction'],
  emitter_shape_sphere: ['offset', 'radius', 'surface_only', 'direction'],
  emitter_shape_box: ['offset', 'half_dimensions', 'surface_only', 'direction'],
  emitter_shape_custom: ['offset', 'direction'],
  emitter_shape_disc: ['plane_normal', 'offset', 'radius', 'surface_only', 'direction'],
  particle_initial_speed: null,
  particle_initial_spin: ['rotation', 'rotation_rate'],
  particle_motion_dynamic: [
    'linear_acceleration',
    'linear_drag_coefficient',
    'rotation_acceleration',
    'rotation_drag_coefficient',
  ],
  particle_motion_parametric: ['relative_position', 'direction', 'rotation'],
  particle_appearance_billboard: ['size', 'facing_camera_mode', 'direction', 'uv'],
  particle_appearance_tinting: ['color'],
  particle_appearance_lighting: [],
  particle_lifetime_expression: ['expiration_expression', 'max_lifetime'],
  particle_initialization: ['per_update_expression', 'per_render_expression'],
};
const FACING =
    /^(rotate_xyz|rotate_y|lookat_xyz|lookat_y|lookat_direction|direction_[xyz]|emitter_transform_(xy|xz|yz))$/,
  MATERIAL = /^particles_(alpha|blend|add|opaque)$/,
  MATH = new Set(
    'abs acos asin atan atan2 ceil clamp cos die_roll exp floor lerp lerprotate ln max min mod pi pow random random_integer round sin sqrt trunc'.split(
      ' ',
    ),
  ),
  BUILT_IN = /^(particle|emitter)_(age|lifetime|random_[1-4])$/;
const strings = v =>
  typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : [];

/** needs は、粒子ごとの「スクリプトから渡す必要がある変数」 */
export function checkParticles(RP) {
  const bad = [],
    needs = {};
  for (const f of walk(path.join(RP, 'particles'))) {
    const { description: d, components: c } = readJson(path.join(RP, 'particles', f)).particle_effect,
      ng = m => bad.push(`${f}: ${m}`),
      count = { rate: 0, lifetime: 0, shape: 0 };
    if (!MATERIAL.test(d.basic_render_parameters.material)) ng('材質 ' + d.basic_render_parameters.material);
    for (const [k, v] of Object.entries(c)) {
      const name = k.replace('minecraft:', '');
      if (!(name in PARTS)) {
        ng('知らない部品 ' + k);
        continue;
      }
      for (const kind in count) if (name.startsWith('emitter_' + kind)) count[kind]++;
      if (PARTS[name]) for (const q in v) if (!PARTS[name].includes(q)) ng(`${k} に知らない項目 ${q}`);
    }
    for (const [kind, n] of Object.entries(count)) if (n !== 1) ng(`emitter_${kind}… は、ちょうど1つ要る(今は${n}つ)`);
    if (!FACING.test(c['minecraft:particle_appearance_billboard']?.facing_camera_mode)) ng('向きの決め方がちがう');
    if (!c['minecraft:particle_lifetime_expression']) ng('寿命がない');
    const used = new Set(),
      set = new Set();
    for (const s of strings(c).filter(s => /[.(]/.test(s))) {
      let depth = 0;
      for (const ch of s)
        if (ch === '(') depth++;
        else if (ch === ')' && --depth < 0) break;
      if (depth) ng('かっこが合わない ' + s);
      for (const [, fn] of s.matchAll(/math\.(\w+)/gi)) if (!MATH.has(fn.toLowerCase())) ng('知らない関数 ' + fn);
      for (const [, v, put] of s.matchAll(/(?:variable|v)\.([a-z_0-9]+)(\s*=(?!=))?/gi)) (put ? set : used).add(v);
      if (/;/.test(s) && !/;\s*$/.test(s)) ng('文の終わりの ; がない ' + s);
    }
    needs[d.identifier] = [...used].filter(v => !BUILT_IN.test(v) && !set.has(v));
  }
  return { bad, needs };
}

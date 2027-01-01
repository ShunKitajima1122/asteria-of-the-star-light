// 実際のボス部屋に表示だけの個体を置く。foes や仕掛けの管理表には入れず、戦闘の命令も呼ばない。
import { EasingType, MolangVariableMap } from '@minecraft/server';
import { add, clamp, clear, d3, dim, hd, rotY, safe, unit, up, wall } from './core/util.js';
import { COL, GLOW, fx, snd } from './core/fx.js';
import { DV } from './systems/entities.js';
import { inRoom } from './systems/place.js';
import { telegraph } from './core/combat.js';
import { sideMarks } from './bosses/nox.js';
import { SKILLS } from './data/classes.js';
import { fly, sit } from './debug_seat.js';
import { EYE, HEAD, WARP, after, duration, facing, sample } from './debug_timeline.js';

/** 向きをならす幅(前後のティック)。体は人がふり向く速さ、カメラは目で追える速さになるように、記録を測って選んだ */
const TURN = { body: 4, eyes: 12, behind: 20, boss: 10 };
const loc = a => ({ x: a[0], y: a[1], z: a[2] });
const turn = a => ({ x: clamp(a[4] ?? 0, -90, 90), y: (((a[3] % 360) + 540) % 360) - 180 });
const east = { x: 1, z: 0 };
function remove(e) {
  if (e?.isValid) safe(() => e.remove(), '観戦の片付け');
}
export function clearStage(s) {
  for (const e of s.lamps ?? [])
    if (s.p.isValid && e?.isValid) safe(() => s.p.removePropertyOverrideForEntity(e, 'aster:lit'), '灯籠の表示を戻す');
  s.lamps = undefined;
  s.lit = [];
  for (const e of s.actors.values()) remove(e);
  s.actors.clear();
}
// 普段の配置処理は観戦中に止まっている。既設の灯籠は本人だけに見た目を上書きし、未配置の場所には仮の灯籠を置く。
function lamps(s, frame) {
  const positions = s.room.lamps;
  if (!positions) return;
  if (!s.lamps) {
    const devices = dim().getEntities({ type: 'aster:device', location: s.room.boss, maxDistance: 24 });
    s.lamps = positions.map((_, i) => devices.find(e => e.getDynamicProperty('sid') === 'dl_' + i));
    s.lit = [];
  }
  for (const [i, l] of positions.entries()) {
    const lit = frame[13][i] ? 1 : 0;
    const real = s.lamps[i];
    if (real?.isValid) {
      if (lit !== s.lit[i]) s.p.setPropertyOverrideForEntity(real, 'aster:lit', lit);
    } else {
      const key = 'lamp' + i;
      const old = s.actors.get(key);
      const lamp = put(s, key, 'replay_lamp', [l.x, l.y, l.z, 0]);
      if (!lamp) continue;
      if (old !== lamp) lamp.setProperty('aster:v', DV.darklamp);
      if (old !== lamp || lit !== s.lit[i]) lamp.setProperty('aster:lit', lit);
    }
    if (s.lit[i] !== undefined && s.lit[i] !== lit)
      fx.burst(lit ? 'rise' : 'smoke', up(l, 1.35), lit ? 'gold' : 'gray', 10, 0.35);
    s.lit[i] = lit;
  }
}
function put(s, key, type, a) {
  let e = s.actors.get(key);
  const pos = loc(a);
  if (!dim().isChunkLoaded(pos)) return;
  if (!e?.isValid || e.typeId !== 'aster:' + type) {
    remove(e);
    e = dim().spawnEntity('aster:' + type, pos, { initialRotation: turn(a).y });
    s.actors.set(key, e);
  }
  s.kept.add(key);
  return e;
}
function body(s, key, type, a, pose = 0) {
  const e = put(s, key, 'replay_' + type, a);
  if (!e) return;
  e.teleport(loc(a), { rotation: turn(a) });
  if (key !== 'self') e.setProperty('aster:pose', pose);
  return e;
}
function actors(s, a, t) {
  const hero = a[1],
    boss = a[2];
  s.kept.clear();
  lamps(s, a);
  const look = [...hero.slice(0, 3), ...facing(s, 'hero', t, TURN.body)];
  const e = s.view !== 1 && body(s, 'self', s.record.cls + '_' + s.record.gear[2], look);
  if (e) {
    // 前後に動いた長さで決めると、歩きだしと止まりぎわに、足の振れが少しずつ変わる
    const [from, to] = [-3, 3].map(k => loc(sample(s.frames, t + k)[1]));
    e.setProperty('aster:stride', Math.round(38 * Math.sin(t * 0.58) * Math.min(1, hd(from, to))));
    e.setProperty('aster:raise', Math.round(clamp((s.raised - t) * 11, 0, 78)));
  }
  const enemy = s.view !== 3 && body(s, 'boss', a[7], boss, a[8]);
  for (const [id, type, x, y, z, yaw, pitch, pose] of a[10]) body(s, 'mob' + id, type, [x, y, z, yaw, pitch], pose);
  for (const [id, index, x, y, z, yaw, len, size, wait] of a[11]) {
    const key = 'prop' + id;
    const old = s.actors.get(key);
    const obj = put(s, key, 'replay_scenery', [x, y, z, yaw]);
    if (!obj) continue;
    obj.setProperty('aster:age', clamp(Math.round((t - s.appeared.get(id)) * 4), 0, 32000));
    if (old === obj) continue;
    obj.setProperty('aster:v', index);
    obj.setProperty('aster:up', 1);
    obj.setProperty('aster:size', size ?? 10);
    obj.setProperty('aster:len', len ?? 0);
    obj.setProperty('aster:wait', wait ?? 0);
  }
  for (const [key, obj] of s.actors)
    if (!s.kept.has(key)) {
      remove(obj);
      s.actors.delete(key);
    }
  return enemy;
}
function cue(s, e, a, enemy) {
  const [t, kind, v, l, n] = e;
  if (kind === 'sound') snd(v, loc(l), n);
  if (kind === 'motion' && enemy) enemy.playAnimation('animation.aster.' + v, { blendOutTime: 0.2 });
  if (kind === 'hit') fx.burst('sparks', up(loc(a[1]), 1), 'red', 8);
  if (kind === 'evade') {
    s.skill = '回避';
    s.until = t + 7;
  }
  if (kind === 'cast' || kind === 'strike') {
    s.raised = t + 9;
    if (kind === 'cast') {
      s.skill = SKILLS[v]?.name ?? '';
      s.until = t + 22;
      if (!s.record.marks) fx.wave(loc(a[1]), 1.5, 'cyan', 0.3);
      if (v === 'thunder') fx.bolt(loc(a[2]), 'gold', 6);
    }
  }
}
// 粒子の寿命だけを短くし、予兆の進み具合は再生位置から渡す。停止中も同じ半径で残す。
function mark(name, l, color, radius, progress, rate, height = 0) {
  if (!dim().isChunkLoaded(l)) return;
  const vars = new MolangVariableMap();
  const [red, green, blue] = Array.isArray(color) ? color : (COL[color] ?? COL.white);
  vars.setColorRGBA('variable.color', { red, green, blue, alpha: 1 });
  vars.setFloat('variable.radius', radius);
  vars.setFloat('variable.height', height);
  vars.setFloat('variable.progress', progress);
  vars.setFloat('variable.rate', rate);
  vars.setFloat('variable.life', rate > 0 ? clamp((1 - progress) / rate, 0.05, 0.18) : 0.18);
  dim().spawnParticle('aster:replay_' + name, l, vars);
}
function hazard(s, e, t, speed) {
  const [start, kind, v, m, r] = e;
  const age = t - start;
  const draw = (l, radius, ticks, color = 'red') => {
    const progress = Math.max(0.05, age / ticks);
    const rate = (speed * 20) / ticks;
    // 雪や薄い床の上でも、外周と内側が床に隠れない高さに置く。
    mark('tele', up(l, 0.21), color, radius, progress, rate);
    mark('tele_in', up(l, 0.24), color, radius, progress, rate);
  };
  if (kind === 'dots') for (const dot of r) draw(loc(dot), dot[3], v, m);
  if (kind === 'side') sideMarks(s.room, loc(m), rotY(east, r - 90), (q, radius) => draw(q, radius, v));
  if (kind === 'effect') {
    const [color, size, width] = e.slice(5);
    const column = m === 'beam' || m === 'fall';
    mark(m, up(loc(r), column ? 0 : 0.26), color, column ? width : size, age / v, (speed * 20) / v, column ? size : 0);
  }
  if (kind === 'zone') telegraph(m, v, r, q => inRoom(s.room, q, (m.r1 - m.r0) / 2), draw);
  if (kind === 'shock') {
    const radius = 1 + age * r;
    for (let j = 0; j < 48; j++) fx.trail(up(add(v, rotY(east, j * 7.5), radius), 0.35), e[5] ?? 'orange', 0.45, 0.2);
  }
  if (kind === 'sweep') {
    const warning = age < v.warn,
      k = Math.max(0, age - v.warn),
      angle = v.a0 + v.turn * (warning ? (age * 1.5) % 24 : k < 20 ? (k * (k + 1)) / 40 : k - 9.5);
    for (let j = 0; j < v.n; j++) {
      const offset = (360 * j) / v.n;
      const d = rotY(east, angle + offset);
      if (warning && !s.record.marks)
        telegraph(
          { k: 'line', l: v.l, d: rotY(east, v.a0 + offset), len: v.len, w: v.w },
          v.warn,
          m ?? 'red',
          undefined,
          draw,
        );
      for (let i = 1.8; i < v.len; i += warning ? 3.4 : 1.15) {
        const q = add(v.l, d, i);
        if (inRoom(s.room, q, 0.5)) fx.trail(up(q, 0.35), m ?? 'purple', warning ? 0.4 : 0.6, 0.2);
      }
    }
  }
}
/** 弾。本編と同じ、飛ぶ光で描く(core/combat.js の tickShots)。コマの間は、向き v へそのまま進め、壁の先へは出さない */
function bullets(s, a, t, rate) {
  for (const [x, y, z, color, vx = 0, vy = 0, vz = 0, size = 0.25, ghost] of a[12]) {
    const v = { x: vx, y: vy, z: vz },
      speed = Math.hypot(vx, vy, vz),
      d = unit(v),
      went = speed * (t - a[0]),
      far = speed * rate * GLOW;
    const block = speed && !ghost && wall({ x, y, z }, d, went + far);
    if (block && block.dist < went) continue;
    const at = add({ x, y, z }, v, t - a[0]);
    fx.shot(at, d, (block ? block.dist - went : far) / GLOW, color, size);
    if (s.ticks % 2 === 0) fx.trail(at, color, size * 0.7, 0.25);
  }
}
/** 何ティックごとに描き直すか。衝撃波と回る光は、本編と同じ細かさで動かす */
const pace = e => (e[1] === 'shock' || e[1] === 'sweep' ? 2 : 3);
export function render(s) {
  const t = s.time,
    a = sample(s.frames, t);
  if (s.seeking) {
    clearStage(s);
    s.raised = -1;
    s.until = -1;
    s.next = after(s.events, t);
    s.active = s.events.slice(0, s.next).filter(e => e[0] + duration(e) > t);
  }
  const enemy = actors(s, a, t);
  for (; s.next < s.events.length && s.events[s.next][0] <= t; s.next++) {
    const e = s.events[s.next];
    if (duration(e) > 0) s.active.push(e);
    else cue(s, e, a, enemy);
  }
  s.active = s.active.filter(e => e[0] + duration(e) > t);
  const rate = s.dialog || s.paused ? 0 : s.speed;
  for (const e of s.active) {
    if (s.seeking || s.ticks - (s.drawn.get(e) ?? -3) >= pace(e)) {
      hazard(s, e, t, rate);
      s.drawn.set(e, s.ticks);
    }
  }
  if (s.seeking || s.ticks % 3 === 0) {
    for (const [i, l] of (s.room.lamps ?? []).entries()) {
      const lit = a[13][i];
      mark(lit ? 'rune' : 'tele', up(l, 0.15), lit ? 'gold' : 'purple', lit ? 1.25 : 0.8, 0.5, 0);
      if (lit) mark('beam', up(l, 1.2), 'gold', 0.38, 0.5, 0, 1.6);
    }
  }
  bullets(s, a, t, rate);
  s.seeking = false;
  return a;
}

/** 場所 l に置いた目の前を、ふさぐ物がないか。光源ブロックは見えず、ヒカリゴケは壁にはりついている */
const empty = l => /^minecraft:(air$|light_block|glow_lichen)/.test(dim().getBlock(l)?.typeId ?? 'minecraft:air');
export const views = ['背後から', '一人称', '上空から', 'ボスの目線', '自由に飛ぶ'];
/** カメラへの指示は、1秒に20回しか届かない。その間を、画面の側で直線につなぐ。次の指示が遅れても止まらないように、2ティックぶんかける */
const GLIDE = { easeTime: 0.1, easeType: EasingType.Linear };
/** 「背後から」の、本人の目からカメラまでの長さと、それを伸び縮みさせる速さ(1ティックのマス数) */
const BACK = 5,
  PULL = 0.25;
const eyeOf = a => up(loc(a[1]), EYE);
/** 左右 yaw、上下 pitch の向き。真上と真下では左右が決まらないので、その手前で止める */
const ahead = (yaw, pitch) => {
  const a = (yaw * Math.PI) / 180,
    b = (clamp(pitch, -85, 85) * Math.PI) / 180;
  return { x: -Math.sin(a) * Math.cos(b), y: -Math.sin(b), z: Math.cos(a) * Math.cos(b) };
};
/** 時刻 t に、本人の目から見て「背後から」のカメラがある向き */
function rear(s, t) {
  const d = ahead(facing(s, 'hero', t, TURN.behind)[0], 0);
  return { x: -d.x * 0.92, y: 0.392, z: -d.z * 0.92 };
}
/** i コマめに、本人の目から後ろへ、どこまで離れられるか */
function room(s, i) {
  const a = s.frames[i],
    eye = eyeOf(a),
    back = rear(s, a[0]),
    block = wall(eye, back, BACK + 0.35);
  let n = block ? Math.max(0.2, block.dist - 0.35) : BACK;
  // 壁ぎわのつたやランタンの中に目が入ると、画面がふさがる。何もない所まで寄せる
  while (n > 1 && !empty(add(eye, back, n))) n -= 0.25;
  return n;
}
/** 時刻 t の、本人の目からカメラまでの長さ。壁に近づく前から寄せはじめ、離れたあとも、ゆっくり戻す */
function reach(s, t) {
  const span = BACK / PULL;
  let n = BACK;
  for (let i = after(s.frames, t - span); i < s.frames.length && s.frames[i][0] < t + span; i++)
    n = Math.min(n, (s.rooms[i] ??= room(s, i)) + Math.abs(s.frames[i][0] - t) * PULL);
  return n;
}
/** 「背後から」の目の逃げ場所。本人の目から、後ろへ n マス、上へ h マス。本人の体で前が見えなくなる所は入れない */
const SPOTS = [
  ...[0.8, 1.2, 1.6, 2].map(h => ({ n: 0, h })),
  ...[1.4, 2].flatMap(n => [-0.3, 0, 0.4, 0.8, 1.2, 1.6, 2].map(h => ({ n, h }))),
];
function behind(s, eye) {
  const back = rear(s, s.time),
    at = ({ n, h }) => up(add(eye, back, n), h),
    // 背中のすぐ後ろが壁なら、本人の体で前が見えないので、頭の上から見る
    over = n => ({ n, h: Math.max(0, 1.4 - n) });
  let n = reach(s, s.time);
  // 寄せていく途中に、つたなどがある所は、さらに寄せる
  while (n > 0.2 && !empty(at(over(n)))) n = Math.max(0.2, n - 0.25);
  let spot = over(n);
  if (!empty(at(spot))) {
    // 頭の上が、つたや低い天井でふさがっている。空いている所のうち、いちばん近い所から見る
    const far = q => d3(at(q), at(over(n)));
    spot = SPOTS.filter(q => empty(at(q)) && clear(eye, at(q))).sort((a, b) => far(a) - far(b))[0];
  }
  // どこもふさがっていれば、一人称と同じにする
  return spot
    ? { location: at(spot), facingLocation: add(eye, { ...back, y: 0.2 }, -2 - 3 * Math.max(0, spot.h)) }
    : { location: eye, facingLocation: add(eye, { ...back, y: 0 }, -5) };
}
export function camera(s, a) {
  const p = s.p,
    r = s.room,
    eye = eyeOf(a);
  if (s.view === 4) {
    if (s.changed) {
      sit(s, eye);
      p.camera.setFov();
      p.camera.clear();
    }
    s.changed = false;
    return fly(s);
  }
  if (s.changed) {
    sit(s);
    p.camera.setFov({ fov: s.view === 2 ? 100 : 76 });
  }
  /** 場所 l から、who の向きを見る */
  const gaze = (l, who, span) => ({
    location: l,
    facingLocation: add(l, ahead(...facing(s, who, s.time, span)), 5),
  });
  let c;
  if (s.view === 1) c = gaze(eye, 'hero', TURN.eyes);
  else if (s.view === 2)
    c = { location: { x: r.x, y: Math.min(r.y1 - 1.6, r.boss.y + 19), z: r.z }, rotation: { x: 90, y: 0 } };
  else if (s.view === 3) c = gaze(up(loc(a[2]), HEAD), 'boss', TURN.boss);
  else c = behind(s, eye);
  // 視点や時刻を変えた直後と、ワープした所は、つながずに切りかえる
  const cut = s.changed || !s.seen || Math.abs(s.time - s.seen.time) > 4 || d3(c.location, s.seen.location) > WARP;
  s.changed = false;
  s.seen = { time: s.time, location: c.location };
  p.camera.setCamera('minecraft:free', cut ? c : { ...c, easeOptions: GLIDE });
}

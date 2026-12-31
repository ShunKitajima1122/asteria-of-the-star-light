// 実際のボス部屋に表示だけの個体を置く。foes や仕掛けの管理表には入れず、戦闘の命令も呼ばない。
import { MolangVariableMap } from '@minecraft/server';
import { add, clamp, dim, hd, rotY, safe, up } from './core/util.js';
import { COL, fx, snd } from './core/fx.js';
import { DV } from './systems/entities.js';
import { inRoom } from './systems/place.js';
import { telegraph } from './core/combat.js';
import { sideMarks } from './bosses/nox.js';
import { SKILLS } from './data/classes.js';
import { after, duration, sample } from './debug_timeline.js';

const loc = a => ({ x: a[0], y: a[1], z: a[2] });
const turn = a => ({ x: clamp(a[4] ?? 0, -90, 90), y: ((a[3] + 540) % 360) - 180 });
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
  const e = s.view !== 1 && body(s, 'self', s.record.cls + '_' + s.record.gear[2], hero);
  if (e) {
    const step = hd(loc(hero), loc(sample(s.frames, t - 2)[1]));
    e.setProperty('aster:stride', Math.round(38 * Math.sin(t * 0.58) * Math.min(1, step * 3)));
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
    if (s.seeking || s.ticks - (s.drawn.get(e) ?? -3) >= 3) {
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
  if (s.ticks % 2 === 0) for (const shot of a[12]) fx.trail(loc(shot), shot[3], 0.26, 0.15);
  s.seeking = false;
  return a;
}

export const views = ['背後から', '一人称', '上空から', 'ボスの目線', '自由に飛ぶ'];
export function camera(s, a) {
  const p = s.p,
    r = s.room,
    h = loc(a[1]),
    b = loc(a[2]);
  const eye = up(h, 1.56);
  if (s.view === 4) {
    if (s.changed) {
      p.teleport(up(r.boss, 5), { facingLocation: eye });
      p.camera.setFov();
      p.camera.clear();
    }
    // 観戦中に別の部屋に迷い込んで舞台の読み込みが外れるのを防ぐ
    if (hd(p.location, r.boss) > 33 || p.location.y < r.y0 - 2 || p.location.y > r.y1 + 2) p.teleport(up(r.boss, 5));
    s.changed = false;
    return;
  }
  if (s.changed || hd(p.location, r.boss) > 4 || Math.abs(p.location.y - r.boss.y) > 10) p.teleport(up(r.boss, 5));
  if (s.changed) p.camera.setFov({ fov: s.view === 2 ? 100 : 76 });
  s.changed = false;
  let c;
  if (s.view === 1) c = { location: eye, rotation: turn(a[1]) };
  else if (s.view === 2)
    c = { location: { x: r.x, y: Math.min(r.y1 - 1.6, r.boss.y + 19), z: r.z }, rotation: { x: 90, y: 0 } };
  else if (s.view === 3) c = { location: up(b, 2.2), facingLocation: eye };
  else {
    const d = (a[1][3] * Math.PI) / 180;
    const back = { x: Math.sin(d) * 0.92, y: 0.392, z: -Math.cos(d) * 0.92 };
    const wall = dim().getBlockFromRay(eye, back, {
      maxDistance: 5.4,
      includeLiquidBlocks: false,
      includePassableBlocks: false,
    });
    const distance = wall
      ? clamp(
          Math.hypot(
            wall.block.x + wall.faceLocation.x - eye.x,
            wall.block.y + wall.faceLocation.y - eye.y,
            wall.block.z + wall.faceLocation.z - eye.z,
          ) - 0.35,
          0.2,
          5,
        )
      : 5;
    c = { location: add(eye, back, distance), facingLocation: add(eye, { ...back, y: 0.2 }, -2) };
  }
  p.camera.setCamera('minecraft:free', c);
}

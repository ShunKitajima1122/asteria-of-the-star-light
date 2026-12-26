// 住人の一日を動かす: 時の区切り、日課の表どおりの移動、扉、しぐさ
//   住人の位置は、個体がいなくても計算だけで進む。遊ぶ人が近づくと、その時刻にいるはずの場所に現れる
import { system, world } from '@minecraft/server';
import MD from '../data/mapdata.js';
import {
  LIFE,
  PHASES,
  HOURS,
  OUT,
  POSE,
  ACT,
  HOLD,
  BOTH,
  DAWN,
  STAGE,
  RELIEF,
  lag,
  spend,
  hourOf,
  tended,
} from '../data/life.js';
import { MAIN } from '../data/quests.js';
import { RETURNS } from '../data/chats.js';
import { P, WD, wdirty } from '../core/store.js';
import { dim, now, players, safe, d3, hd, yawOf, loaded, clamp } from '../core/util.js';
import { roads, track, along } from '../core/route.js';
import { residents } from '../core/where.js';
import { snd } from '../core/fx.js';
import { NPCS } from '../data/npcs.js';
import { named } from '../data/yomi.js';
import { define, undefine, entOf } from './entities.js';
import { markOf } from './quest.js';
import { talk } from './dialogue.js';
import { happened, syncTown } from './town.js';

const map = roads(MD.paths),
  TURN = 18, // 1ティックに向きを変えられる角度
  NEAR = 40, // なめらかに歩かせる距離
  SEEN = 76; // 個体を動かす距離。これより遠い住人は、計算だけで進める
export const evtPhase = []; // 区切りが変わったときに呼ぶ関数の一覧

// ---- 時の区切り ----
const clock = () => (WD().life ??= { ph: 0, left: PHASES[0].sec, n: 0 });
export const phase = () => clock().ph;
export const phaseName = () => PHASES[clock().ph].name;
/** 次の区切りへ進める。ph を渡すと、その区切りにする。pm は、夜が明けたあとの午後と夜 */
export function turnTo(ph = (clock().ph + 1) % PHASES.length, pm = false) {
  const c = clock();
  if (ph === 0 && c.ph !== 0) c.n++;
  c.ph = ph;
  c.pm = pm;
  c.left = PHASES[ph].sec;
  wdirty();
  for (const n of residents.values()) {
    n.step = -1;
    n.left = lag(n.id, ph);
  }
  if (!WD().gather) for (const f of evtPhase) safe(() => f(ph), 'phase');
}
/** 休んで、その区切りまで時を進める。街の人も、間の時を過ごし終えた所から、次の区切りを始める */
export function pass(ph) {
  const c = clock(),
    w = WD();
  let was = (ph + PHASES.length - 1) % PHASES.length,
    over = ph <= c.ph, // 起きどきをまたいで、次の日になるか
    pm = false;
  if (w.dawn) {
    // 夜が明けたあとは、1日のうちに同じ区切りが2度あるので、直前の区切りも空の時刻の表から決める
    const t = world.getTimeOfDay(),
      l = HOURS.map(([h, k], i) => ({ h, k, was: HOURS.at(i - 1) })).filter(o => o.k === ph && o.was[1] !== ph),
      o = l.find(o => o.h > t) ?? l[0];
    world.setTimeOfDay(o.h);
    was = o.was[1];
    over = c.ph > 0 && o.h <= t;
    c.pm = hourOf(o.was[0]).pm;
    pm = hourOf(o.h).pm;
    // 街灯も、テオが間の時に回り終えた様子にする
    w.out = Object.fromEntries((OUT[o.h] ?? []).map(k => [k, 1]));
    syncTown();
  }
  if (ph && over) c.n++; // 起きどきそのものは、turnTo が数える
  c.ph = was;
  for (const n of residents.values()) {
    if (n.call || n.stay) continue;
    const s = stopOf(n, plan(n).length - 1);
    n.ph = was;
    appear(n, s.spot, s.o);
  }
  turnTo(ph, pm);
}
function tickClock() {
  const c = clock(),
    w = WD();
  if (w.gather && --w.gather <= 0) gather(false);
  if (w.stage?.left > 0) w.stage.left--;
  if (w.dawn) {
    const { ph, pm } = hourOf(world.getTimeOfDay());
    if (ph !== c.ph || pm !== !!c.pm) turnTo(ph, pm);
  } else if (--c.left <= 0) turnTo();
  if (c.left % 15 === 0) wdirty();
}

// ---- 日課 ----
/** いまの区切りの過ごし方 */
const plan = n => {
  const ph = clock().ph;
  let l = n.L.day[ph];
  for (const k in n.L.after ?? {}) if (n.L.after[k][ph] && happened(k)) l = n.L.after[k][ph];
  return l;
};
const stopOf = (n, i) => {
  const [s, sec, o] = plan(n)[i];
  return { spot: Array.isArray(s) ? s[clock().n % s.length] : s, ticks: spend(sec, WD().dawn), o: o ?? {} };
};
/** 物語で探されている住人は、持ち場で待つ */
let sought = new Set();
const seek = () => {
  sought = new Set(
    players()
      .map(p => MAIN[P(p).d.main])
      .filter(m => m?.type === 'talk' && LIFE[m.npc])
      .map(m => m.npc),
  );
};
/** 立ち話をしながらでも続けるしぐさ */
export const KEEP = new Set(['board', 'strum', 'fish', 'gaze', 'peer', 'guard', 'draw', 'ring', 'polish', 'stir']);
/** 前にいた所に残っている個体か。遠い住人は計算だけで進むので、個体は置いていかれる */
const astray = (n, e) => n.far >= SEEN && d3(e.location, n.loc) > 1;
/** 姿勢・しぐさ・持ち物を、いまの様子に合わせて個体に伝える */
function dress(n) {
  const e = entOf(n.sid);
  // 残っている個体に伝えると、寝台へ行った門番が、門の前で眠っているように見える
  if (!e || astray(n, e)) return;
  const talking = n.stay > 0 || (n.chat > T && !KEEP.has(n.act)),
    thing = n.up ? '' : n.path ? n.carry : n.hold,
    pose = n.up ? POSE.sit : !n.path ? n.pose : n.climb ? POSE.climb : n.stay > 0 || n.jam ? POSE.stand : POSE.walk,
    act = n.up ? '' : talking ? (BOTH.includes(thing) ? 'carry' : 'talk') : n.path ? '' : n.act,
    key = `${e.id}|${pose}|${act}|${thing}`;
  if (n.key === key) return;
  n.key = key;
  e.setProperty('aster:pose', pose);
  e.setProperty('aster:act', ACT[act] ?? 0);
  e.setProperty('aster:hold', HOLD[thing] ?? 0);
}
/** しながらでも、まわりの人を目で追えること */
const LOOSE = new Set(['', 'talk', 'drink', 'eat', 'guard', 'carry', 'strum', 'warm', 'play', 'sweep', 'board']);
/** 顔の向き。ふだんは近くの人を目で追う。手仕事の間は、来た人に気づいたときだけ顔を上げる */
function glance(n) {
  const e = entOf(n.sid);
  if (!e || n.far > 24) return;
  let to = null;
  if (n.stay > 0 && n.with?.isValid) to = n.with.location;
  else if (n.chat > T && n.mate) to = n.mate();
  else if (!n.climb && (n.path || n.pose !== POSE.sleep)) {
    const p = near.find(q => d3(q.location, n.loc) < 5.5);
    if (p && !n.met) n.peek = T + 50;
    n.met = !!p;
    const free = !n.path && LOOSE.has(n.act);
    if (p && (free || T < n.peek)) to = p.location;
    else if (free && (((T / 70) | 0) + n.lane * 100) % 3 >= 1) {
      // だれも来ていない間は、となりの人のほうを見たり、目を戻したりする
      let far = 2.8;
      for (const o of residents.values()) {
        const d = o === n || o.path || o.pose === POSE.sleep ? 9 : d3(o.loc, n.loc);
        if (d < far) {
          far = d;
          to = o.loc;
        }
      }
    }
  }
  let look = 0;
  if (to) {
    const q = turnOf(n.yaw, yawOf({ x: to.x - n.loc.x, z: to.z - n.loc.z }));
    if (Math.abs(q) < 115) look = clamp(Math.round(q / 18), -4, 4);
  }
  if (n.eye === e.id + look) return;
  n.eye = e.id + look;
  e.setProperty('aster:look', look);
}
/** 居場所 id に着いた形にする */
function settle(n, id, o = {}) {
  const s = MD.spots[id];
  if (n.spot !== id) n.since = T;
  n.path = null;
  n.spot = id;
  n.to = id;
  n.climb = false;
  Object.assign(n.loc, { x: s.x, y: s.y, z: s.z });
  n.face = s.yaw;
  n.pose = s.pose ?? 0;
  n.act = o.act ?? s.act ?? '';
  n.hold = o.hold ?? s.hold ?? '';
  n.fix = 3;
}
/** 歩かずに、居場所 id に着いていたことにする。暗転の間に呼ぶ */
function appear(n, id, o) {
  settle(n, id, o);
  n.yaw = n.face;
  n.chat = 0;
  const e = entOf(n.sid);
  if (!e) return;
  // 行き先が読み込まれていなければ、いったん消す。人が近づいたときに、そこへ出し直される
  if (!loaded(n.loc)) return e.remove();
  e.teleport(n.loc, { rotation: { x: 0, y: n.yaw } });
  dress(n);
}
/** 居場所 id へ歩き出す */
function walk(n, id, o = {}) {
  const s = MD.spots[id];
  n.carry = o.go ?? n.L.go ?? '';
  n.opt = o;
  if (n.spot === id && !n.path) {
    settle(n, id, o);
    dress(n);
    return;
  }
  // 歩いている途中なら、次の角まで進んでから曲がる
  let head = [{ ...n.loc, w: 0 }],
    from = n.spot && !n.path ? MD.spots[n.spot].n : null;
  if (n.path) {
    const i = n.path.pts.findIndex((q, k) => k > n.path.i && q.n !== undefined);
    if (i > 0) {
      from = n.path.pts[i].n;
      head.push(...n.path.pts.slice(n.path.i + 1, i + 1));
    }
  }
  from ??= nearest(n.loc);
  const p = map.path(from, s.n, n.lane);
  if (!p) return settle(n, id, o);
  // 前の道と重なる点を除いて、つなぐ
  const last = head[head.length - 1];
  while (p.length > 1 && Math.hypot(p[0].x - last.x, p[0].y - last.y, p[0].z - last.z) < 0.4) p.shift();
  n.path = track([...head, ...p, { x: s.x, y: s.y, z: s.z, w: 0 }]);
  n.s = 0;
  n.spot = null;
  n.to = id;
  n.wait = 0;
  dress(n);
}
const nearest = l => {
  let b = 0,
    far = Infinity;
  MD.paths.n.forEach(([x, y, z], i) => {
    const d = Math.hypot(x + 0.5 - l.x, (y - l.y) * 3, z + 0.5 - l.z);
    if (d < far) {
      far = d;
      b = i;
    }
  });
  return b;
};
/** 門の番を代わる相手が、門に着いて、引きつぎも終えたか */
const relieved = n => {
  const m = residents.get(n.L.pair);
  return m?.spot === LIFE[n.L.pair].post && T - m.since >= RELIEF;
};
/** 次にすることへ移る */
function proceed(n) {
  if (n.call) {
    n.step = -1;
    n.left = Infinity;
    if (n.to !== n.call) walk(n, n.call);
    return;
  }
  const l = plan(n),
    was = n.step;
  let s;
  do {
    n.step = Math.min((n.step < 0 ? -1 : n.step) + 1, l.length - 1);
    s = stopOf(n, n.step);
  } while (n.step < l.length - 1 && WD().dawn && tended(s.spot, WD().out, clock().pm));
  // 門番は、引きつぐまで門を離れない。相手が話しかけられて遅れても、門は空かない
  if (n.L.pair && n.spot === n.L.post && s.spot !== n.spot && !relieved(n)) {
    n.step = was;
    n.left = 20;
    return;
  }
  n.ph = clock().ph;
  n.left = n.step === l.length - 1 ? Infinity : s.ticks;
  walk(n, s.spot, s.o);
}

// ---- 物語の用で呼ばれているとき ----
/** 夜明けの朝、みんなで朝日を見る秒数。長老と話し終えると、そこで終わる */
const MORNING = 600,
  /** 星灯が戻ってから、街の人が星門の前で待っている秒数。過ぎたあとは、灯守が街に近づいたときに集まり直す */
  WAIT = 300;
/** 星灯が戻った場面の出番を待つ人。id → 居場所 */
const waiting = new Map();
/** 呼ばれている所。夜明けの集まり、灯守を迎える場面、物語で探されている人の順。なければ日課どおり */
const called = n => (WD().gather && DAWN[n.id]) || waiting.get(n.id) || (sought.has(n.id) ? n.L.post : null);
function cast() {
  waiting.clear();
  const s = WD().stage;
  if (s && (s.left > 0 || players().some(p => d3(p.location, MD.townCenter) < 72)))
    RETURNS.find(r => r.on === s.k).who.forEach((id, i) => waiting.set(id, STAGE[i]));
}
/** 灯守を迎える場面を用意する。まだ見ていない前の場面は、もう古いので流す */
export function stage(k) {
  if (WD().dawn) return;
  WD().stage = { k, left: WAIT };
  wdirty();
}
/** 夜明けの朝: 街の人を、広場の朝日が見える所に集める。暗転の間に呼ぶ */
export function gather(on) {
  const w = WD();
  if (!!w.gather === on) return;
  if (on) w.gather = MORNING;
  else delete w.gather;
  delete w.stage;
  wdirty();
  if (!on) return;
  waiting.clear();
  for (const n of residents.values()) {
    if (!DAWN[n.id]) continue;
    n.call = DAWN[n.id];
    n.step = -1;
    n.left = Infinity;
    appear(n, n.call);
  }
}
/** 1ティックに1回。歩く人を進め、着いた人の向きを直す */
let T = 0;
export function tickLife() {
  T = now();
  for (const n of residents.values()) {
    const e = n.far < SEEN ? entOf(n.sid) : null;
    if (n.stay > 0) {
      if (e) hold(n, e);
      continue;
    }
    if (!n.path) {
      if (n.left !== Infinity && --n.left <= 0) {
        proceed(n);
        continue;
      }
      if (e) rest(n, e);
      continue;
    }
    const step = e && n.far < NEAR ? 1 : e ? 4 : 10;
    if (T % step) continue;
    if (e && step === 1 && blocked(n, e)) continue;
    n.s += n.speed * step * (n.climb ? 0.6 : 1);
    if (n.s >= n.path.len) {
      settle(n, n.to, n.opt);
      dress(n);
      continue;
    }
    const l = along(n.path, n.s);
    n.loc.x = l.x;
    n.loc.y = l.y;
    n.loc.z = l.z;
    if (l.climb !== n.climb) {
      n.climb = l.climb;
      dress(n);
    }
    if (l.yaw !== null) n.face = l.yaw;
    if (e) {
      move(n, e, step);
      if (step === 1) gate(n);
    }
  }
}
/** 向き a から b までの、近いほうの回り方(-180〜180) */
const turnOf = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;
const spin = (a, b, max) => a + clamp(turnOf(a, b), -max, max);
function move(n, e, step) {
  const c = e.location,
    l = n.loc,
    q = { x: l.x - c.x, y: l.y - c.y, z: l.z - c.z };
  n.yaw = spin(n.yaw, n.face, TURN * step);
  if (step > 1 || Math.hypot(q.x, q.y, q.z) > 1.5) e.teleport(l, { rotation: { x: 0, y: n.yaw } });
  else {
    // 速さを与えて動かすと、画面の側でも間がなめらかにつながる。位置は毎ティック目標に合う
    e.clearVelocity();
    e.applyImpulse(q);
    e.setRotation({ x: 0, y: n.yaw });
  }
}
/** 着いた所で、位置と向きを合わせる */
function rest(n, e) {
  if (n.fix > 0) {
    n.fix--;
    n.yaw = n.pose === POSE.sleep ? n.face : spin(n.yaw, n.face, 45);
    if (n.fix) e.teleport(n.loc, { rotation: { x: 0, y: n.yaw } });
    else e.clearVelocity();
    if (n.fix === 1 && Math.abs(turnOf(n.yaw, n.face)) > 1) n.fix = 2;
  } else if (T % 40 === 0 && Math.abs(turnOf(e.getRotation().y, n.face)) > 12) n.fix = 3;
}
/** 話しかけられている間は、足を止めて相手を見る */
function hold(n, e) {
  if (n.halt) {
    e.clearVelocity();
    n.halt = false;
  }
  // 手仕事の人や座った人は、顔だけを向ける(glance)
  if (n.climb || (!n.path && (n.pose || !LOOSE.has(n.act))) || !n.with?.isValid || T % 3) return;
  n.yaw = spin(n.yaw, yawOf({ x: n.with.location.x - n.loc.x, z: n.with.location.z - n.loc.z }), 30);
  e.setRotation({ x: 0, y: n.yaw });
}
/** 目の前に人が立っていたら、少しの間だけ待つ */
function blocked(n, e) {
  const was = n.jam;
  if (T % 3 === 0) {
    const a = (n.face * Math.PI) / 180,
      q = { x: n.loc.x - Math.sin(a) * 0.8, y: n.loc.y, z: n.loc.z + Math.cos(a) * 0.8 };
    n.jam = n.wait < 40 && near.some(p => d3(p.location, q) < 0.75);
  }
  if (n.jam) n.wait++;
  else if (n.wait > 0 && T % 40 === 0) n.wait = 0;
  if (n.jam !== was) {
    if (n.jam) e.clearVelocity();
    dress(n);
  }
  return n.jam;
}

// ---- 扉。住人は開けて通り、通ったあとに閉める ----
const doors = new Map(MD.paths.doors.map(d => [d.join(), { d, shut: 0 }])),
  ajar = new Set();
const swing = (o, open) => {
  const [x, y, z] = o.d,
    b = dim().getBlock({ x, y, z });
  if (!b || !/door$|fence_gate$/.test(b.typeId)) return false;
  if (!!b.permutation.getState('open_bit') === open) return false;
  b.setPermutation(b.permutation.withState('open_bit', open));
  snd(open ? 'random.door_open' : 'random.door_close', { x: x + 0.5, y: y + 0.5, z: z + 0.5 }, 0.45, 1);
  return true;
};
function gate(n) {
  for (const k of [0, 0.7, 1.4]) {
    const l = along(n.path, Math.min(n.path.len, n.s + k)),
      o = doors.get(`${Math.floor(l.x)},${Math.round(l.y)},${Math.floor(l.z)}`);
    if (!o) continue;
    if (!ajar.has(o)) safe(() => swing(o, true), 'door');
    ajar.add(o);
    o.shut = T + 12;
  }
}
const clearOf = o =>
  !players().some(
    p => hd(p.location, { x: o.d[0] + 0.5, z: o.d[2] + 0.5 }) < 1.1 && Math.abs(p.location.y - o.d[1]) < 2,
  );
function tickDoors() {
  for (const o of ajar)
    if (T > o.shut && clearOf(o)) {
      if (loaded({ x: o.d[0], y: o.d[1], z: o.d[2] })) safe(() => swing(o, false), 'door');
      ajar.delete(o);
    }
}
/** 開けっぱなしの扉を、見回って閉める */
export function shutAll() {
  for (const o of doors.values())
    if (!ajar.has(o) && loaded({ x: o.d[0], y: o.d[1], z: o.d[2] }) && clearOf(o)) safe(() => swing(o, false), 'door');
}

/** 立ち話の間、相手のほうを見て身ぶりを付ける。at は相手の位置を返す関数 */
export function chatting(n, ticks, at) {
  n.chat = now() + ticks;
  n.mate = at;
  dress(n);
}

// ---- 話しかけられたとき ----
/** 住人を足止めする。返す関数を呼ぶと、もとの日課に戻る。wake を付けると、眠っていても体を起こす */
export function detain(id, p, wake = false) {
  const n = residents.get(id);
  if (!n) return () => {};
  n.stay++;
  n.halt = true;
  n.with = p;
  if (wake) n.up = true;
  dress(n);
  let done = false;
  return () => {
    if (done) return;
    done = true;
    system.runTimeout(() => {
      n.stay = Math.max(0, n.stay - 1);
      if (!n.stay) {
        n.with = null;
        n.up = false;
        n.fix = n.path ? 0 : 3;
      }
      safe(() => dress(n), 'dress');
    }, 30);
  };
}

// ---- 1秒ごと ----
let near = [];
export function tickResidents() {
  const ps = players();
  if (!ps.length) return;
  tickClock();
  seek();
  cast();
  for (const [id, L] of Object.entries(LIFE)) {
    const here = !L.when || happened(L.when);
    if (here && !residents.has(id)) enter(id);
    else if (!here && residents.has(id)) {
      residents.delete(id);
      undefine('n_' + id);
    }
  }
  for (const n of residents.values()) {
    n.far = Math.min(...ps.map(p => d3(p.location, n.loc)));
    const e = entOf(n.sid),
      c = called(n);
    if (e && astray(n, e)) e.remove(); // 近づいたときに、いまの居場所へ出し直される
    if (c !== n.call) {
      n.call = c;
      n.step = -1;
      n.left = 1;
      if (n.path) proceed(n); // 歩いている人は、その場から行き先を変える
    }
    dress(n);
  }
  tickDoors();
}
/** 人が近くにいるかを細かく見て、歩く人の足と、みんなの顔の向きに使う */
export function tickNear() {
  near = players();
  for (const n of residents.values()) glance(n);
}
/** その区切りの途中から始まったときに、いるはずの場所へ置く */
function enter(id) {
  const L = LIFE[id],
    c = clock(),
    n = {
      id,
      sid: 'n_' + id,
      L,
      loc: { x: 0, y: 0, z: 0 },
      yaw: 0,
      face: 0,
      speed: L.speed ?? 0.11,
      lane: 0.7 + (lag(id, 5) % 60) / 100,
      ph: c.ph, // いましていることの区切り。次の区切りになっても、動き出すまでは前の番号のまま
      step: 0,
      left: 0,
      call: null, // 物語の用で呼ばれている居場所
      stay: 0,
      wait: 0,
      fix: 0,
      far: Infinity,
      path: null,
      spot: null,
      since: 0, // いまの居場所に着いた時刻
      to: null,
      carry: '',
      climb: false,
      jam: false,
      peek: 0, // この時刻まで、来た人を見る
      chat: 0, // この時刻まで、だれかと話している
      mate: null, // 話している相手の位置を返す関数
    };
  const who = NPCS[id];
  residents.set(id, n);
  define({
    sid: n.sid,
    type: 'npc',
    v: who.v,
    loc: n.loc,
    name: `§e${who.name}\n§7${named(who.title)}`, // みんなで同じ名札を見るので、読みはいつも出しておく
    see: 22,
    live: true,
    use: p => talk(p, id),
    view: p => ({ mark: markOf(P(p).d, id) }),
    born: () => redress(id),
  });
  let t = (WD().dawn ? hourOf(world.getTimeOfDay()).ago : (PHASES[c.ph].sec - c.left) * 20) - lag(id, c.ph);
  const l = plan(n);
  // 居場所の間を歩く時間は、10秒ずつとみなす
  for (; n.step < l.length - 1; n.step++) {
    const ticks = stopOf(n, n.step).ticks + 200;
    if (t <= ticks) break;
    t -= ticks;
  }
  n.call = called(n);
  if (n.call) {
    n.step = -1;
    n.left = Infinity;
    settle(n, n.call);
  } else {
    const s = stopOf(n, n.step);
    n.left = n.step === l.length - 1 ? Infinity : Math.max(40, s.ticks - Math.max(0, t));
    settle(n, s.spot, s.o);
  }
  n.yaw = n.face;
}
/** 個体が出たり入れかわったりしたときに、姿を伝え直す */
export const redress = id => {
  const n = residents.get(id);
  if (!n) return;
  n.key = null;
  n.fix = n.path ? 0 : 3;
  dress(n);
};
/** はじめからやり直すとき、住人も1日の始まりに戻す */
export function resetLife() {
  const w = WD();
  delete w.life;
  delete w.gather;
  delete w.stage;
  delete w.out;
  for (const n of residents.values()) {
    n.step = -1;
    n.left = 1;
  }
  seek();
}

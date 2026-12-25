// 街の話し声: 近づいた人への一声、住人どうしの立ち話、灯守を迎える場面。どれも頭の上のふきだしに出す
import MD from '../data/mapdata.js';
import { CHATS, RETURNS, EARSHOT } from '../data/chats.js';
import { NPCS } from '../data/npcs.js';
import { STAGE, POSE } from '../data/life.js';
import { P, WD, wdirty } from '../core/store.js';
import { players, d3, now } from '../core/util.js';
import { residents } from '../core/where.js';
import { speak, visible } from './entities.js';
import { chatting, phase } from './life.js';
import { choose, happened, mark } from './town.js';

const LINE = 66, // ふきだしを出しておく時間(ティック)
  EAR = 13, // 立ち話が始まる、人との距離
  AGAIN = 5000, // 同じ話をくり返すまでの間。いちばん長い飯どきより長くして、1度の飯どきに2回は聞こえないようにする
  HELLO = 3800; // 同じ区切りのうちに、同じ人がまた声をかけるまでの間
/** 出ているふきだし。住人 → 消す時刻 */
const shown = new Map();
/** 続いている立ち話 */
let talks = [];
/** 話 → 前に話した時刻 */
const told = new Map();
const talking = id => talks.some(t => t.c.who.includes(id));
/** 頭の上に、言葉をしばらく出す */
export function say(id, t, ticks = LINE) {
  speak('n_' + id, t);
  shown.set(id, now() + ticks);
}
const hush = id => {
  speak('n_' + id, '');
  shown.delete(id);
};
/** 手が空いていて、口を開ける人か */
const free = n => n && !n.path && !n.stay && n.pose !== POSE.sleep && !talking(n.id);
/** 街を見ている人 */
const watchers = () => players().filter(p => P(p).d.cls && !P(p).scene && !P(p).ko);

// ---- 立ち話 ----
function begin(c, T, end) {
  talks.push({ c, i: -1, at: T, end, spots: c.who.map(id => residents.get(id).spot) });
  told.set(c, T);
}
function step(t, T) {
  const l = t.c.who.map(id => residents.get(id));
  // 用事ができて、その場を離れた人がいたら、話はそこで終わり
  if (l.some((n, i) => !n || n.spot !== t.spots[i] || n.stay || n.pose === POSE.sleep)) {
    t.c.who.forEach(hush);
    t.cut = true;
    return false;
  }
  if (T < t.at) return true;
  if (t.i >= 0) hush(t.c.who[t.c.t[t.i][0]]);
  if (++t.i >= t.c.t.length) {
    t.end?.();
    return false;
  }
  const [who, text] = t.c.t[t.i];
  say(t.c.who[who], text, LINE + 4);
  t.at = T + LINE;
  if (l.length > 1)
    l.forEach((n, i) => {
      const o = l[i === who ? (who + 1) % l.length : who];
      chatting(n, LINE + 30, () => o.loc);
    });
  return true;
}
function seekTalk(T, ps) {
  const l = [];
  for (const c of CHATS) {
    const a = residents.get(c.who[0]);
    if (!free(a) || !a.spot?.startsWith(c.at) || (c.on && !fits(c.on))) continue;
    // 門の交代は朝と夕の2回ある。朝は、昼の番の区切りが先に変わるので、夜の番の区切りで見分ける
    if (c.ph !== undefined && residents.get(c.who[1])?.ph !== c.ph) continue;
    if (T - (told.get(c) ?? -AGAIN) < AGAIN) continue;
    if (!ps.some(p => d3(p.location, a.loc) < EAR)) continue;
    if (!c.who.every(id => free(residents.get(id)) && d3(residents.get(id).loc, a.loc) < EARSHOT)) continue;
    // 近くでほかの話が続いている間は待つ
    if (talks.some(t => d3(residents.get(t.c.who[0]).loc, a.loc) < 9)) continue;
    l.push(c);
  }
  // いちばん長く聞いていない話から
  l.sort((a, b) => (told.get(a) ?? 0) - (told.get(b) ?? 0));
  if (l.length) begin(l[0], T);
}
const fits = c => (c[0] === '!' ? !happened(c.slice(1)) : happened(c));

// ---- 星灯が戻ったあと、はじめて帰ってきた灯守を迎える ----
function welcome(T, ps) {
  const s = WD().stage;
  if (!s || talks.some(t => t.c.on === s.k && RETURNS.includes(t.c))) return;
  const c = RETURNS.find(r => r.on === s.k);
  if (!c.who.every((id, i) => residents.get(id)?.spot === STAGE[i] && free(residents.get(id)))) return;
  const at = MD.spots[STAGE[0]];
  if (!ps.some(p => !P(p).ui && d3(p.location, at) < 11)) return;
  begin(c, T, () => {
    mark('back_' + s.k);
    delete WD().stage;
    wdirty();
  });
}

// ---- 近づいた人への一声 ----
function greet(p, T) {
  const r = P(p);
  if (r.ui || T < (r.hiT ?? 0)) return;
  let best = null,
    far = 4.4;
  const met = (r.met ??= {}),
    ph = phase(),
    look = (id, l) => {
      const d = d3(p.location, l);
      if (d < far && NPCS[id].hi && !(T - (met[id + ph] ?? -9999) < HELLO)) {
        far = d;
        best = id;
      }
    };
  for (const n of residents.values())
    if (!n.stay && n.pose !== POSE.sleep && !talking(n.id) && visible('n_' + n.id)) look(n.id, n.loc);
  look('tomori', MD.npcs.tomori);
  if (!best) return;
  met[best + ph] = T;
  r.hiT = T + 90;
  say(best, choose(NPCS[best].hi[ph], r.d), 56);
}
/** 5ティックごと */
let n = 0;
export function tickChatter() {
  const T = now(),
    ps = watchers();
  for (const [id, end] of shown) if (T >= end) hush(id);
  talks = talks.filter(t => step(t, T));
  if (++n % 2) return;
  for (const p of ps) greet(p, T);
  if (n % 4) return;
  welcome(T, ps);
  if (ps.length) seekTalk(T, ps);
}
/** はじめからやり直すとき */
export function resetChatter() {
  for (const id of [...shown.keys()]) hush(id);
  talks = [];
  told.clear();
}

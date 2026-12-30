// 住人の一日を、ゲームを動かさずに計算して調べる。npm run check から使う
//   日課の表(src/scripts/data/life.js)・立ち話(chats.js)・ことば(npcs.js)が、できた街の道のりと合っているか
//   1人の予定を時刻つきで見る: node tools/check/day.mjs <住人> [出来事…]
import path from 'path';
import { ROOT, readJson } from '../lib/files.mjs';
import {
  LIFE,
  PHASES,
  HOURS,
  OUT,
  POSE,
  FLAME,
  RELIEF,
  lag,
  spend,
  hourOf,
  tended,
} from '../../src/scripts/data/life.js';
import { CHATS, EARSHOT, RETURNS, SONG, STUCK } from '../../src/scripts/data/chats.js';
import { NPCS } from '../../src/scripts/data/npcs.js';
import { MAIN, SUBS, STAR_REWARDS } from '../../src/scripts/data/quests.js';
import { FRAIL } from '../../src/scripts/data/classes.js';
import { TRAVELERS } from '../../src/scripts/data/travelers.js';
import { STARS, STAR_LATER } from '../../src/scripts/data/stars.js';
import { roads, track } from '../../src/scripts/core/route.js';

const CYCLES = 9, // 日替わりの居場所が、ひとまわりするまで
  SPARE = 6, // 最後の居場所で、少なくともこの秒数は過ごす
  LINE = 66, // ふきだし1つの時間(systems/chatter.js の LINE)
  TALK = 30, // 会話の1行の長さ。画面には20字ずつ出るので、これより長いと3行に分かれる
  BALLOON = 20, // ふきだしの1行に入る字数
  STATES = [
    [],
    ['desert'],
    ['snow'],
    ['desert', 'snow', 'gift_yuki'],
    ['desert', 'snow', 'gift_yuki', 'zephyr'],
    ['desert', 'snow', 'gift_yuki', 'zephyr', 'dawn'],
    ['desert', 'snow', 'zephyr', 'dawn'],
  ];
const LAMPS = ['forest', 'desert', 'snow', 'volcano'];
/** systems/town.js の happened と同じ決まりで、出来事の条件を読む */
const fits = (c, seen) => {
  if (!c) return true;
  if (c[0] === '!') return !fits(c.slice(1), seen);
  // 灯の数は、どの組でもありえる物とする
  if (LAMPS.includes(c) || c.startsWith('lamp')) return seen.has(c) || !['desert', 'snow'].includes(c);
  return seen.has(c) || !['gift_yuki', 'zephyr', 'dawn'].includes(c);
};
/** 区切りの並び [区切り, 始まり, 終わり, 何巡め, 空の時刻]。夜明け前は秒の表、夜明け後は空の時刻から */
function phases(dawn) {
  const out = [];
  let t = 0;
  for (let n = 0; n < CYCLES; n++)
    if (dawn)
      HOURS.forEach(([h, ph], i) => {
        const len = (HOURS[i + 1]?.[0] ?? 24000) - h;
        // 日づけの変わり目で分かれている起きどきは、1つにつなぐ
        if (out.length && out.at(-1)[0] === ph) out.at(-1)[2] = t + len;
        else out.push([ph, t, t + len, n, h]);
        t += len;
      });
    else
      PHASES.forEach((p, ph) => {
        out.push([ph, t, t + p.sec * 20, n]);
        t += p.sec * 20;
      });
  // 明けたあとの最後の起きどきは、途中までしかない
  if (dawn) out.pop();
  return out;
}

/** その区切りの過ごし方。systems/life.js の plan と同じ決まりで選ぶ */
const today = (L, ph, seen, pm) => {
  let l = L.day[ph];
  for (const k in L.after ?? {}) if (L.after[k][ph] && (k === 'pm' ? pm : seen.has(k))) l = L.after[k][ph];
  return l;
};
/** 予定のうち、門に立っている時間 [着く時刻, 離れる時刻]。続けて立っている分は、1つにつなぐ */
const stands = (id, out) => {
  const l = [];
  let was = null;
  for (const [s, a, b] of out) {
    if (s === LIFE[id].post)
      if (was === s) l.at(-1)[1] = b;
      else l.push([a, b]);
    was = s;
  }
  return l;
};

export function makeDay(MD) {
  const map = roads(MD.paths),
    known = new Map();
  /** 居場所 a から b まで歩くティック数 */
  const travel = (a, b, speed) => {
    if (a === b) return 0;
    const k = a + '>' + b;
    if (!known.has(k)) {
      const A = MD.spots[a],
        B = MD.spots[b],
        p = map.path(A.n, B.n) ?? [],
        t = track([{ ...A, w: 0 }, ...p, { ...B, w: 0 }]);
      let slow = 0;
      t.pts.forEach((q, i) => {
        if (q.w === 2 && i + 1 < t.pts.length) slow += t.at[i + 1] - t.at[i];
      });
      known.set(k, t.len + slow * (1 / 0.6 - 1));
    }
    return known.get(k) / speed;
  };
  /** 1人の予定 [居場所, 着く時刻, 出る時刻, 区切りの番号]。systems/life.js の動きと同じ順で計算する
   *   mate は、門の番を代わる相手が門に立つ時間。引きつぐまでは、自分も門を離れない
   *   late は、最後の居場所に着いてから区切りが変わるまでの秒数 [区切りの名前, 秒]
   *   dark は、夜明け後の区切りが始まるときに消えている街灯 [空の時刻, 街灯…] */
  const plan = (id, seen, mate) => {
    const L = LIFE[id],
      relief = t => {
        for (const [a, b] of mate ?? []) if (b > Math.max(t, a + RELIEF)) return Math.max(t, a + RELIEF);
        return mate ? Infinity : t;
      },
      out = [],
      late = [],
      dark = [],
      dawn = seen.has('dawn'),
      snuffed = {};
    let spot = null,
      arrive = 0;
    phases(dawn).forEach(([ph, from, to, n, h], at) => {
      const pm = dawn && hourOf(h).pm,
        l = today(L, ph, seen, pm);
      let t = Math.max(from, arrive) + lag(id, ph);
      let gone = spot,
        end = t;
      if (n) dark.push([h, ...Object.keys(snuffed)]);
      l.forEach(([s, sec], i) => {
        const go = Array.isArray(s) ? s[n % s.length] : s;
        // もう済んでいる街灯は飛ばす
        if (dawn && i < l.length - 1 && tended(go, snuffed, pm)) return;
        const walk = gone === null ? 0 : travel(gone, go, L.speed ?? 0.11);
        if (gone === L.post && go !== gone) end = relief(end);
        gone = go;
        end += walk + (i === l.length - 1 ? 0 : spend(sec, dawn));
        if (spot === L.post && go !== spot) t = relief(t);
        if (t >= to) return;
        if (spot !== null) out.at(-1)[2] = t;
        arrive = t + walk;
        spot = go;
        out.push([go, arrive, Infinity, at]);
        t = i === l.length - 1 ? Infinity : arrive + spend(sec, dawn);
        if (dawn && go.startsWith('lamp_') && arrive + FLAME < to)
          if (pm) delete snuffed[go];
          else snuffed[go] = 1;
      });
      // 始めの1巡は、朝の途中から始まることがあるので数えない
      if (n) late.push([(L.after?.pm?.[ph] && pm ? '午後の' : '') + PHASES[ph].name, (to - end) / 20, gone, at]);
    });
    // 次の区切りも同じ所で始まる人は、歩いているうちに区切りが変わってもよい
    const firsts = new Map(out.map(([s, , , at]) => [at, s]).reverse());
    return { out, dark, late: late.filter(([, , spot, at]) => firsts.get(at + 1) !== spot) };
  };
  /** 1人の予定。門番は、交代の相手の予定と食いちがわなくなるまで、代わるがわる計算し直す */
  const live = (id, seen) => {
    const { pair } = LIFE[id];
    if (!pair) return plan(id, seen);
    let mate = plan(pair, seen),
      me = plan(id, seen, stands(pair, mate.out));
    for (let i = 0, was = ''; i < 40 && was !== (was = JSON.stringify([me.out, mate.out])); i++) {
      mate = plan(pair, seen, stands(id, me.out));
      me = plan(id, seen, stands(pair, mate.out));
    }
    return me;
  };
  return { live };
}

export function checkDay(MD) {
  const bad = new Set(),
    { live } = makeDay(MD),
    ids = Object.keys(LIFE),
    spotsOf = id => {
      const L = LIFE[id];
      return [...L.day, ...Object.values(L.after ?? {}).flatMap(Object.values)].flat().flatMap(s => s[0]);
    };
  // 夜が明ける前と後で、一日の長さが変わらないか
  const long = PHASES.reduce((a, p) => a + p.sec, 0) * 20;
  if (long !== 24000) bad.add(`夜が明けるまでの一日が、空の一日(20分)と合わない: ${long / 1200}分`);
  // 話の鍵になっている居場所が、その人の行く所か
  for (const id of ids) {
    const l = [...spotsOf(id), LIFE[id].post],
      n = NPCS[id];
    for (const k of Object.keys(n.now ?? {}))
      if (k !== 'go' && !l.some(s => s.startsWith(k))) bad.add(`${id} の話「${k}」は、行かない居場所の物`);
    const sleeps = l.some(s => MD.spots[s].pose === POSE.sleep);
    if (sleeps && !n.beast && !(n.zzz && n.wake)) bad.add(`${id} の、眠っているときのことばがない`);
    if (!n.hi && !n.beast) bad.add(`${id} の、近づいたときのひとことがない`);
  }
  // 頼みごとの文が、いつ受けてもあるか。条件つきの物は、条件のない文から始める
  for (const [k, s] of Object.entries(SUBS))
    for (const [what, v] of Object.entries({
      ask: s.ask,
      wait: s.wait,
      done: s.done,
      ...Object.fromEntries((s.who ?? []).map(id => ['lines.' + id, s.lines[id]])),
    }))
      if (!v || (Array.isArray(v[0]) && v[0][0] !== null))
        bad.add(`頼みごと ${k} の ${what} に、いつでも出せる文がない`);
  // 1行の長さ。半角は半分に数える
  const wide = s => [...s.replace(/§.|[{}]/g, '')].reduce((a, c) => a + (c < '\x7f' ? 0.5 : 1), 0),
    fit = (v, max, whose) => {
      if (typeof v === 'string') {
        for (const l of v.split('\n'))
          if (wide(l) > max) bad.add(`${whose}の1行が長い(${wide(l)}字。${max}字まで)「${l}」`);
      } else for (const o of Object.values(v ?? {})) fit(o, max, whose);
    };
  for (const [id, n] of Object.entries(NPCS)) {
    fit([n.talk, n.news, n.now, n.chat, n.zzz, n.wake, n.away, n.dawn, n.frail], TALK, `${id} のことば`);
    fit(n.hi, BALLOON, `${id} のひとこと`);
  }
  for (const [k, s] of Object.entries(SUBS)) fit([s.ask, s.wait, s.done, s.lines], TALK, `頼みごと ${k} `);
  fit([MAIN, STAR_REWARDS], TALK, '物語');
  fit([STARS.map(s => s.hint), STAR_LATER], TALK, '星のかけらの手がかり');
  fit(FRAIL, TALK, '灯火モードの決まり');
  fit(TRAVELERS, TALK, '旅人の灯火');
  fit([CHATS.map(c => c.t), RETURNS.map(c => c.t), SONG.map(l => l[0]), STUCK], BALLOON, 'ふきだし');
  const talked = new Set(),
    short = new Map();
  for (const state of STATES) {
    const seen = new Set(state),
      turns = phases(seen.has('dawn')),
      day = {};
    for (const id of ids) {
      if (LIFE[id].when && !seen.has(LIFE[id].when)) continue;
      const { out, late, dark } = live(id, seen);
      day[id] = out;
      // 働きどきと飯どきは1日に2回来ることがある。過ごし方が同じなら、どちらかで回りきれればよい
      for (const ph of new Set(late.map(l => l[0]))) {
        const k = `${id} の${ph}`,
          left = Math.max(...late.filter(l => l[0] === ph).map(l => l[1]));
        if (left < (short.get(k)?.[0] ?? SPARE)) short.set(k, [left, state.join('+')]);
      }
      // 街灯は、昼までに全部消え、夜までに全部灯るか。休んで時を進めたときの様子(OUT)とも合うか
      if (id === 'teo' && seen.has('dawn')) {
        const all = Object.keys(MD.lamps).sort().join();
        for (const [h, ...l] of dark) {
          if (l.sort().join() !== [...(OUT[h] ?? [])].sort().join())
            bad.add(`空の時刻 ${h} に消えている街灯が、OUT の表とちがう: ${l.length}本と${OUT[h]?.length ?? 0}本`);
          if ((h === 6000 && l.join() !== all) || (h === 14200 && l.length))
            bad.add(`空の時刻 ${h} に、${h === 6000 ? '消し' : '灯し'}残した街灯がある`);
        }
      }
    }
    // 4つの門に、いつも門番がいるか
    for (const [id, { pair }] of Object.entries(LIFE)) {
      if (!pair || id > pair) continue;
      if (LIFE[pair].pair !== id) bad.add(`${id} と ${pair} が、たがいの交代の相手になっていない`);
      const gate = `${LIFE[id].post} の門`,
        when = state.join('+');
      // ワールドを開いたときや休んだときは、歩かずに居場所へ着く。そのときも、どちらかは門にいる
      for (const [ph, , , , h] of turns) {
        const pm = seen.has('dawn') && hourOf(h).pm;
        if (![id, pair].some(k => today(LIFE[k], ph, seen, pm).every(([s]) => s === LIFE[k].post)))
          bad.add(`${gate}は、${PHASES[ph].name}に、番を続ける人がいない ${when}`);
      }
      let till = turns.find(([, , , n]) => n)[1];
      const end = turns.at(-1)[2];
      for (const [a, b] of [...stands(id, day[id]), ...stands(pair, day[pair])].sort((p, q) => p[0] - q[0])) {
        if (a > till) break;
        till = Math.max(till, b);
      }
      if (till < end) {
        const [ph, from] = turns.findLast(t => t[1] <= till);
        bad.add(`${gate}に、だれもいない時間がある。${PHASES[ph].name}の${Math.round((till - from) / 20)}秒め ${when}`);
      }
    }
    // 同じ居場所に、同じときに2人が来ないか
    const at = new Map();
    for (const [id, l] of Object.entries(day))
      for (const [s, a, b] of l) {
        for (const [o, c, d] of at.get(s) ?? [])
          if (o !== id && Math.min(b, d) - Math.max(a, c) > 20)
            bad.add(`${s} に、${o} と ${id} が同じときにいる ${state.join('+')}`);
        if (!at.has(s)) at.set(s, []);
        at.get(s).push([id, a, b]);
      }
    // 立ち話の2人が、顔を合わせるか
    for (const c of CHATS) {
      if (talked.has(c) || c.at === 'dawn_' || !fits(c.on, seen) || !c.who.every(id => day[id])) continue;
      const need = c.t.length * LINE + 40;
      const meet = (l, from, to, k) => {
        if (k === c.who.length) return to - from >= need;
        return day[c.who[k]].some(([s, a, b, at]) => {
          const x = Math.max(from, a),
            y = Math.min(to, b);
          if (y - x < need || (k === 0 && !s.startsWith(c.at))) return false;
          if (k === 1 && c.ph !== undefined && turns[at][0] !== c.ph) return false;
          const q = MD.spots[s];
          if (q.pose === POSE.sleep) return false;
          if (k && Math.hypot(q.x - l.x, q.y - l.y, q.z - l.z) >= EARSHOT) return false;
          return meet(k ? l : q, x, y, k + 1);
        });
      };
      if (meet(null, 0, Infinity, 0)) talked.add(c);
    }
  }
  for (const [k, [left, state]] of short)
    bad.add(`${k}は、最後の居場所に着くのが遅い。区切りの終わりまで ${left.toFixed(0)}秒 ${state}`);
  for (const c of CHATS)
    if (!talked.has(c) && c.at !== 'dawn_')
      bad.add(`立ち話の機会がない ${c.who.join('と')} ${c.at} ${c.on ?? ''}「${c.t[0][1]}」`);
  return [...bad];
}

if (process.argv[1]?.endsWith('day.mjs')) {
  const [id, ...state] = process.argv.slice(2),
    MD = readJson(path.join(ROOT, 'build/mapdata.json'));
  if (!LIFE[id]) for (const b of checkDay(MD)) console.log(b);
  else {
    const sec = t => (t === Infinity ? '' : (t / 20).toFixed(0).padStart(5));
    for (const [s, a, b, k] of makeDay(MD).live(id, new Set(state)).out.slice(0, 40))
      console.log(String(k).padStart(3), s.padEnd(16), sec(a), '~', sec(b));
  }
}

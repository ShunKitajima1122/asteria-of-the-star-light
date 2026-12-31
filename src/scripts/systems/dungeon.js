// 迷宮の進行: 部屋ごとの戦闘・謎解き・扉・罠・ボス
import MD from '../data/mapdata.js';
import { DUNGEONS, LIGHTS } from '../data/world.js';
import { STEP } from '../data/quests.js';
import { ENEMIES } from '../data/enemies.js';
import { named } from '../data/yomi.js';
import { P, dirty } from '../core/store.js';
import { foes, spawnFoe, removeFoe, alive, hurtPlayer, setFoeR, setParty } from '../core/combat.js';
import { dim, now, players, d3, hd, up, later, safe, rnd, irnd, loaded, script } from '../core/util.js';
import { banner, note, footer, tell } from '../core/screen.js';
import { fx, snd, psnd } from '../core/fx.js';
import { define as put, undefine, setLit, entOf, DV, syncEntities, has } from './entities.js';
import { spring, warpTo, placeOf } from './warp.js';
import { DK, inRoom, within, roomAt, dungeonAt } from './place.js';
import { startBoss } from '../bosses/index.js';
import { onBossDown, lampTouched } from './story.js';
import { initTravelers, tickTraveler, finishTravelers } from './travelers.js';
const SEAL = 'aster:seal';
export const DG = {};
const define = o => put({ see: 48, ...o });
/* 迷宮の仕掛けの名札は、見通せるときだけ */ const say = (ps, t) => {
  for (const p of ps) tell(p, t);
};
const title = (ps, t, sub) => {
  for (const p of ps) banner(p, t, sub, 34, 5, 10);
};
for (const k of DK) {
  const R = MD.dungeons[k].rooms;
  DG[k] = {
    k,
    m: MD.dungeons[k],
    R,
    info: DUNGEONS[k],
    open: new Set(), // 敵を倒すか、仕掛けを解いて開いた部屋。だれもいなくなってしばらくすると、元に戻る
    past: new Set(), // 中にいる人が、みな倒したことのある部屋(recall)
    rs: {},
    boss: null,
    bossRoom: -1,
    beaten: {},
    idle: 0,
    dirty: false,
    cool: 0,
    fights: R.map((r, i) => (r.kind === 'fight' ? i : -1)).filter(i => i >= 0),
    restI: R.findIndex(r => r.rest),
    last: R.length - 1, // 最後のボスの部屋
  };
}
export const inD = k => players().filter(p => P(p).dg === k && !P(p).ko);
// ---- 倒した敵の記録 ----
//   一度倒した敵とボスは、もう出てこない。まだ倒していない人が入ってくると、今まで通りに出てくる。追憶の戦いは別
/** 記録 d の人が、迷宮 k の部屋 i の敵を倒したことがあるか。灯をとり戻した迷宮は、すべて倒したことにする(この記録のない版から続ける人のため)。
 *  城のボスだけは、物語の進みで決める。先に仲間を手伝って倒した人の番が来たとき、ボスがいないと、物語が進まない */
export const hasWon = (d, k, i) =>
  k === 'castle'
    ? d.main > (i === 5 ? STEP.NOX : STEP.ZEPHYR) || (i < 4 && !!d.won.castle?.includes(i))
    : !!d.clear[k] || !!d.won[k]?.includes(i);
/** 部屋 i で、もう戦わなくてよい人か。灯の泉まで進んだことがあれば、手前の部屋はすませている */
const passed = (D, i, p) => {
  const d = P(p).d;
  return hasWon(d, D.k, i) || (D.R[D.restI].kind === 'rest' && i < D.restI && d.warps.includes('d_' + D.k));
};
/** 部屋 i の敵を倒した人(who はIDの集まり)に、記録を付ける。途中で倒れて、外で目を覚ました人もふくむ */
function credit(D, i, who) {
  for (const p of players()) {
    if (!who.has(p.id)) continue;
    const l = (P(p).d.won[D.k] ??= []);
    if (!l.includes(i)) l.push(i);
    dirty(p);
  }
}
/** 中にいる人。倒れて、外へ戻るまでの人もふくむ */
const inside = D => players().filter(p => P(p).dg === D.k && P(p).d.cls);
const opened = (D, i) => D.open.has(i) || D.past.has(i);
/** 中にいる人がみな倒したことのある部屋を、開けておく。まだの人が入ってきたら、閉じて、今まで通りにする */
function recall(D) {
  const here = inside(D);
  let back = -1;
  D.R.forEach((R, i) => {
    if (R.kind === 'puzzle') return; // 仕掛けは、いつも解き直す
    // 戦いの途中の部屋は、決着がつくまで続ける
    const live = (D.boss && D.bossRoom === i) || (D.rs[i]?.live && !D.open.has(i)),
      // 灯の泉の部屋の扉は、先のボスを倒したことがあれば、泉に触れなくても開いている
      on = !D.rematch && !live && here.every(p => passed(D, R.kind === 'rest' ? i + 1 : i, p));
    if (on) D.past.add(i);
    else if (D.past.delete(i) && !live && !D.rematch && back < 0) back = i;
  });
  still(D, here);
  if (back < 0 || now() < (D.told ?? 0)) return;
  D.told = now() + 1200;
  for (const p of here)
    if (passed(D, back, p)) tell(p, '§7まだここを越えていない人が入ってきた。魔物の気配が、もどってくる……。');
}
/** ボスのいないボスの間には、倒したことのある人にだけ、星灯と外への光が見えている */
function still(D, here = inside(D)) {
  const won = p => hasWon(P(p).d, D.k, D.last),
    on = !D.boss && !D.beaten[D.last] && !D.rematch && here.some(won);
  if (on === !!D.still) return;
  D.still = on;
  undefine('lamp_' + D.k);
  undefine('exit_' + D.k);
  if (!on) return;
  const l = D.R[D.last].boss,
    castle = D.k === 'castle';
  // 倒したあと、星灯に触れずに出た人も、ここでとり戻せる
  if (!castle)
    placeLamp(
      D,
      { ...l, x: D.R[D.last].x, z: D.R[D.last].z },
      here.filter(won).every(p => P(p).d.clear[D.k]),
      won,
    );
  placeExit(D, { ...l, z: D.R[D.last].z + (castle ? 6 : 5) }, castle ? MD.warps.town : undefined, won);
}
const gateOpen = (D, g) => {
  if (D.k === 'castle')
    return g.from === 0 ? opened(D, 0) : opened(D, 2) && opened(D, 3) && !(D.boss && D.bossRoom === 4);
  if (g.from === D.restI && D.boss) return false;
  return opened(D, g.from);
};
/** l が、扉 g の戸口をふさいでいるか */
const inGate = (g, l) =>
  g.cells.some(
    ([a, b, c]) => l.x > a - 0.28 && l.x < a + 1.28 && l.z > c - 0.28 && l.z < c + 1.28 && l.y < b + 1 && l.y > b - 1.8,
  );
function syncGates(D, force) {
  for (const g of D.m.gates) {
    const o = gateOpen(D, g),
      t = now();
    if (!force && g.s === o && t - (g.at ?? 0) < 60) continue;
    if (!force && !o && g.s && players().some(p => inGate(g, p.location))) continue; // 戸口の人が動くまで、閉じるのを待つ
    let ok = true;
    for (const [x, y, z] of g.cells) {
      const b = loaded({ x, y, z }) ? dim().getBlock({ x, y, z }) : null;
      if (!b) {
        ok = false;
        break;
      }
      if ((b.typeId === SEAL) === o) {
        b.setType(o ? 'minecraft:air' : SEAL);
        if (g.s !== undefined && Math.random() < 0.3)
          fx.burst('burst', { x: x + 0.5, y: y + 0.5, z: z + 0.5 }, 'purple', 4, 0.3);
      }
    }
    if (ok) {
      if (g.s !== undefined && g.s !== o)
        snd(o ? 'block.end_portal_frame.fill' : 'random.anvil_land', g, 0.9, o ? 0.7 : 0.6);
      g.s = o;
      g.at = t;
    }
  }
}
export function clearRoom(D, i, quiet) {
  if (D.open.has(i)) return;
  D.open.add(i);
  syncGates(D, true);
  if (quiet) return;
  const ps = inD(D.k);
  for (const p of ps) psnd(p, 'random.levelup', 0.5, 1.6);
  if (D.R[i].kind === 'crystal') {
    const n = D.R.filter((R, j) => R.kind === 'crystal' && !D.open.has(j)).length;
    title(ps, '§d結晶が砕けた!', n ? `§7闇の結晶はあと${n}つ` : '§e玉座への道がひらいた');
  } else if (D.R[i].kind !== 'rest') title(ps, '§e道がひらいた', '§7奥へ進もう');
}
export function reset(D) {
  for (const f of [...foes.values()]) if (f.room === D.k) removeFoe(f);
  if (D.boss) {
    D.boss.stop?.();
    D.boss = null;
  }
  D.open.clear();
  D.past.clear();
  D.still = false;
  D.rs = {};
  D.beaten = {};
  D.rematch = false;
  D.stirred = false; // 弁の部屋の敵が、もう出たか
  D.seenPz = false;
  D.dirty = false;
  D.idle = 0;
  undefine('lamp_' + D.k);
  undefine('exit_' + D.k);
  D.R.forEach((r, i) => {
    if (r.kind === 'puzzle') resetPuzzle(D, i);
    if (r.portal) setLit(`pt_${D.k}`, 0);
    if (r.lamps) r.lamps.forEach((_, j) => setLit(`dl_${j}`, 1));
  });
  syncGates(D, true);
}
// ---- 戦闘の部屋 ----
const party = (D, i, ps) => Math.max(ps.length, inD(D.k).filter(p => P(p).d.cls && hd(p.location, D.R[i]) < 30).length);
function wave(D, i, ps) {
  const s = D.rs[i],
    w = D.info.waves[D.fights.indexOf(i) * 2 + s.w] ?? D.info.waves[0],
    far = l => Math.min(...ps.map(p => hd(p.location, l))),
    sp = [...D.R[i].spots].sort((a, b) => Math.abs(far(a) - 10) - Math.abs(far(b) - 10));
  let n = 0;
  const extra = party(D, i, ps) - 1;
  for (const [t, c] of w)
    for (let j = 0; j < c + Math.min(extra, 3); j++) {
      const l = sp[n++ % sp.length];
      safe(() => {
        const f = spawnFoe(
          t,
          { x: l.x + rnd(-0.3, 0.3), y: l.y, z: l.z + rnd(-0.3, 0.3) },
          { room: D.k, lv: Math.max(ENEMIES[t].lv, D.info.lv - 1), party: 1 + extra * 0.5 },
        );
        f.ri = i;
        fx.burst('gather', up(l, 0.6), 'purple', 10, 1);
      }, 'wave');
    }
  snd('mob.evocation_illager.prepare_summon', D.R[i].spots[0], 0.8, 1.3);
}
const left = (D, i) => [...foes.values()].filter(f => f.room === D.k && f.ri === i && alive(f));
function fight(D, i, ps) {
  const s = (D.rs[i] ??= { w: -1, wait: 0, live: true, who: new Set() });
  for (const p of ps) s.who.add(p.id);
  const l = left(D, i);
  if (l.length) {
    s.wait = 0;
    for (const f of l) {
      const q = f.e.location,
        R = D.R[i];
      if (q.y < R.y0 - 4 || hd(q, R) > 34) f.e.teleport(R.spots[0]);
    }
    return;
  }
  if (s.w < 0) {
    s.w = 0;
    for (const p of ps) note(p, '§c魔物があらわれた!');
    wave(D, i, ps);
    return;
  }
  if ((s.wait += 10) < 20) return;
  s.wait = 0;
  if (s.w < 1) {
    s.w++;
    wave(D, i, ps);
  } else {
    credit(D, i, s.who);
    clearRoom(D, i);
  }
}
// ---- 結晶の部屋(城) ----
function crystal(D, i, ps) {
  const s = (D.rs[i] ??= { live: true, who: new Set() });
  for (const p of ps) s.who.add(p.id);
  const R = D.R[i];
  if (!s.on) {
    s.on = true;
    const f = spawnFoe('dark_crystal', R.crystal, { room: D.k, lv: 27, party: party(D, i, ps) });
    f.ri = i;
    s.f = f;
    title(ps, '§d闇の結晶', '§7二つとも砕けば、玉座への道が開く');
    let n = 0;
    for (const [t, c] of /** @type {[string, number][]} */ ([
      ['night_soldier', 2],
      ['shadow_mage', 1],
    ]))
      for (let j = 0; j < c; j++) {
        const g = spawnFoe(t, R.spots[n++ % R.spots.length], { room: D.k });
        g.ri = i;
      }
    s.next = now() + 300;
    return;
  }
  if (!alive(s.f)) {
    credit(D, i, s.who);
    clearRoom(D, i);
    return;
  }
  if (now() > s.next && left(D, i).length < 4) {
    s.next = now() + 340;
    const g = spawnFoe('night_soldier', R.spots[irnd(0, R.spots.length - 1)], { room: D.k });
    g.ri = i;
  }
}
// ---- 謎解き ----
const PZ = {
  simon: {
    dv: ['simon_r', 'simon_b', 'simon_g', 'simon_y'],
    hint: '石板「耳を澄ませ。森が歌い出す。\n水晶が光った順に触れ、同じ歌を返せ」',
  },
  riddle: {
    dv: ['brazier'],
    hint: '石板「砂皇の一日をたどれ。\n日は東に昇り、南の空高く輝き、西に沈み、北に眠る。\n日のめぐる順に、火鉢をともせ」\n§7(この部屋の入口が西です)',
  },
  lights: {
    dv: ['icelamp'],
    hint: '石板「一つの灯に触れれば、両隣の灯も変わる。\n消えた灯はともり、ともった灯は消える。\n五つの灯を、ひとつ残らずともせ」\n(石板に触れると、最初の並びに戻ります)',
  },
  rush: {
    dv: ['valve'],
    hint: '石板「四つの弁を、ひと息に開け。\n遅れれば、山の熱がすべてを閉ざす」\n(最初の弁を回してから20秒以内に、残りの三つも回そう)',
  },
};
const PZT = {
  simon: '石板に触れ、光った順に水晶に触れよう',
  riddle: '石板に記された順に火鉢をともそう',
  lights: '五つの氷灯籠をすべてともそう',
  rush: '20秒以内に四つの弁を回そう',
};
const pzi = k => MD.dungeons[k].rooms.findIndex(r => r.puzzle);
export function resetPuzzle(D, i) {
  const R = D.R[i],
    s = (D.rs[i] = { step: 0, round: 0, seq: [], on: R.devices.map(() => 0) });
  if (R.puzzle === 'lights') s.on = [1, 0, 0, 1, 0];
  R.devices.forEach((_, j) => setLit(`pz_${D.k}_${j}`, s.on[j]));
}
const lit = (D, s) => s.on.forEach((v, j) => setLit(`pz_${D.k}_${j}`, v));
const TONE = [0.8, 1, 1.25, 1.6];
const flash = (D, j, t = 9) => {
  setLit(`pz_${D.k}_${j}`, 1);
  const l = D.R[pzi(D.k)].devices[j];
  snd('note.bell', l, 1, TONE[j]);
  fx.burst('rise', up(l, 1), ['red', 'blue', 'green', 'gold'][j], 8, 0.4);
  later(t, () => setLit(`pz_${D.k}_${j}`, 0));
};
function solved(D, i) {
  D.rs[i].done = true;
  credit(D, i, new Set(inD(D.k).map(p => p.id)));
  const l = D.R[i].hint;
  fx.wave(l, 8, 'gold', 0.8);
  fx.beam(l, 'gold', 6, 1, 1.2);
  clearRoom(D, i);
}
function hint(D, i, p) {
  const R = D.R[i],
    s = D.rs[i] ?? (resetPuzzle(D, i), D.rs[i]);
  tell(p, '§b' + PZ[R.puzzle].hint);
  psnd(p, 'item.book.page_turn', 1, 1);
  if (s.done || D.open.has(i)) return;
  if (R.puzzle === 'lights') {
    resetPuzzle(D, i);
    return;
  }
  if (R.puzzle !== 'simon' || s.play) return;
  if (!s.seq.length) {
    s.seq = [irnd(0, 3)];
    while (s.seq.length < 4) s.seq.push((s.seq[s.seq.length - 1] + irnd(1, 3)) % 4);
  }
  s.play = true;
  s.step = 0;
  const n = s.round + 2;
  script(
    (function* () {
      yield 12;
      for (let j = 0; j < n; j++) {
        flash(D, s.seq[j], 11);
        yield 16;
      }
      s.play = false;
    })(),
    () => D.rs[i] === s,
  );
}
function press(D, i, j, p) {
  const R = D.R[i],
    s = D.rs[i] ?? (resetPuzzle(D, i), D.rs[i]),
    l = R.devices[j];
  if (s.done || D.open.has(i)) return;
  const bad = t => {
    snd('note.bass', l, 1, 0.6);
    footer(p, `§c${t}`);
    P(p).silent = now() + 40;
  };
  if (R.puzzle === 'simon') {
    if (s.play) return;
    if (!s.seq.length) return bad('まず中央の石板に触れよう');
    flash(D, j);
    if (s.seq[s.step] !== j) {
      s.step = 0;
      return void later(12, () => bad('順番が違う。石板に触れてもう一度見よう'));
    }
    if (++s.step >= s.round + 2) {
      s.step = 0;
      if (++s.round >= 3) later(14, () => solved(D, i));
      else {
        s.play = true;
        for (const q of inD(D.k)) tell(q, `§a森が歌を返した。§7(${s.round}/3) 次の光をよく見よう。`);
        later(24, () => {
          s.play = false;
          if (!s.done && D.rs[i] === s && p.isValid) hint(D, i, p);
        });
      }
    }
  } else if (R.puzzle === 'riddle') {
    const want = [1, 2, 3, 0];
    if (s.on[j]) return;
    if (want[s.step] !== j) {
      s.on = s.on.map(() => 0);
      s.step = 0;
      lit(D, s);
      snd('random.fizz', l, 1, 0.8);
      return bad('火が消えた。最初の火鉢からやり直そう');
    }
    s.on[j] = 1;
    lit(D, s);
    snd('mob.ghast.fireball', l, 0.5, 1.4);
    fx.burst('flames', up(l, 1.2), 'orange', 16, 0.4);
    if (++s.step === 4) solved(D, i);
  } else if (R.puzzle === 'lights') {
    const n = s.on.length;
    for (const q of [j, (j + 1) % n, (j + n - 1) % n]) {
      s.on[q] ^= 1;
      fx.burst(s.on[q] ? 'rise' : 'snow', up(R.devices[q], 1), 'cyan', 8, 0.4);
    }
    lit(D, s);
    snd('random.glass', l, 0.5, 1.6);
    if (s.on.every(v => v)) solved(D, i);
  } else {
    if (s.on[j]) return;
    const first = s.on.every(v => !v);
    s.on[j] = 1;
    lit(D, s);
    snd('random.door_open', l, 1, 0.6);
    fx.burst('smoke', up(l, 1), 'white', 10, 0.4);
    if (first) {
      s.end = now() + 400;
      // 時間切れでやり直しても、倒した敵は、もう出てこない
      const calm = D.stirred || inside(D).every(q => passed(D, i, q));
      D.stirred = true;
      let n = 0;
      for (const t of calm ? [] : ['salamander', 'salamander', 'ash_skeleton']) {
        const f = spawnFoe(t, R.spots[n++ % R.spots.length], { room: D.k });
        f.ri = i;
        f.expMul = 0.4;
      }
      for (const q of inD(D.k)) tell(q, '§6熱がこもり始めた! 急いで残りの弁を回そう!');
    }
    if (s.on.every(v => v)) solved(D, i);
  }
}
function puzzle(D, i, ps) {
  const s = D.rs[i];
  if (!s) {
    resetPuzzle(D, i);
    return;
  }
  if (!D.seenPz) {
    D.seenPz = true;
    title(ps, '§b仕掛けの間', '§7石板に刻まれた言葉を読もう');
  }
  if (D.R[i].puzzle === 'rush' && s.end && !s.done) {
    const t = s.end - now();
    if (t <= 0) {
      resetPuzzle(D, i);
      for (const p of ps) {
        tell(p, '§c時間切れ! 弁がすべて閉じた。もう一度挑もう。');
        psnd(p, 'random.fizz', 0.8, 0.7);
      }
    }
  }
}
// ---- ボスの部屋 ----
/** 舞台から落ちた人を引き戻す。扉のない決戦の場(火口・城の頂)では、同じ高さの外側へ飛ばされた人も、1秒で引き戻す */
function rescue(D, R) {
  const c = R.boss,
    open = !door(D, D.bossRoom);
  for (const p of players()) {
    const r = P(p),
      l = p.location,
      y = l.y - c.y;
    if (r.ko) {
      r.arena = null;
      continue;
    }
    if (y > -1.5 && within(D.k, D.bossRoom, l, 2.5)) {
      r.arena = D.boss;
      r.outside = 0;
      continue;
    }
    if (r.arena !== D.boss || y < -16 || hd(l, R) > (R.r ?? 18) + 14) continue;
    if (y > -2.2 && !(open && (r.outside += 10) >= 20)) continue;
    r.outside = 0;
    const v = { x: R.x + (l.x - R.x) * 0.5, y: c.y, z: R.z + (l.z - R.z) * 0.5 };
    p.teleport(v);
    p.addEffect('fire_resistance', 120, { showParticles: false });
    r.invul = 0;
    r.mercy = 0;
    hurtPlayer(p, D.boss.f, 0.7);
    r.invul = now() + 30;
    fx.burst('rise', up(v, 0.4), 'gold', 20, 1);
    psnd(p, 'mob.endermen.portal', 0.7, 1.4);
    footer(p, '§e灯の力で戦いの場に戻った!');
    r.silent = now() + 40;
  }
}
/** ボスの間の扉は、戦いのあいだ閉じる。外から近づいた人(遅れて来た仲間・倒れて戻った人)は中へ入れる */
const door = (D, i) => D.m.gates.find(g => g.in && g.from === i - 1);
function invite(D, i) {
  const g = door(D, i);
  if (!g) return;
  for (const p of players()) {
    const r = P(p),
      l = p.location;
    if (r.dg !== D.k || r.ko || r.scene || !r.d.cls) continue;
    const x = l.x - g.x,
      z = l.z - g.z,
      q = x * g.dx + z * g.dz,
      stuck = inGate(g, l);
    if (!stuck && (q > 0 || q < -2.8 || Math.abs(x * g.dz - z * g.dx) > 3.4 || Math.abs(l.y - g.y) > 4)) continue;
    p.teleport(g.in);
    r.invul = Math.max(r.invul ?? 0, now() + 30);
    fx.burst('burst', up(g.in, 1), 'purple', 14, 0.6);
    psnd(p, 'mob.endermen.portal', 0.6, 1.3);
    footer(p, '§d封印を抜け、仲間のもとへ!');
    r.silent = now() + 40;
  }
}
function boss(D, i, ps) {
  const R = D.R[i],
    t = now();
  if (D.boss) {
    rescue(D, R);
    invite(D, i);
    if (!alive(D.boss.f) && !D.boss.f.dead && !D.boss.scene) {
      D.boss.stop();
      D.boss = null;
      D.cool = t + 60;
      return;
    }
    const q = players().filter(p => P(p).dg === D.k && !P(p).ko && within(D.k, i, p.location, 2.5));
    setParty(D.boss.f, players().filter(p => P(p).d.cls && (q.includes(p) || D.boss.f.by.has(p.id))).length);
    if (q.length || D.boss.scene) D.out = 0;
    else if ((D.out = (D.out ?? 0) + 10) >= 60) {
      D.boss.stop();
      for (const f of [...foes.values()]) if (f.room === D.k && f.ri === i) removeFoe(f);
      D.boss = null;
      D.cool = t + 40;
      D.out = 0;
      if (R.lamps) R.lamps.forEach((_, j) => setLit(`dl_${j}`, 1));
      syncGates(D, true);
    }
    return;
  }
  const q = ps.filter(p => inRoom(R, p.location, -2.2));
  if (!q.length || D.beaten[i] || t < D.cool) return;
  if (!D.rematch && q.every(p => hasWon(P(p).d, D.k, i))) return; // 倒したことのある人だけなら、出てこない
  if (D.k === 'volcano' && !D.rematch && !q.some(p => canPass(D, 3, p))) {
    D.cool = t + 200;
    for (const p of q) {
      tell(p, '§7火口の主は、まだ眠っている。\n§eふもとの灼熱洞に入り、奥の「灯の泉」に触れよう。');
      psnd(p, 'random.fizz', 0.6, 0.6);
      later(60, () => {
        if (p.isValid && !D.boss && !P(p).ko && inRoom(R, p.location, 2)) warpTo(p, D.m.exit);
      });
    }
    return;
  }
  const type = i === 4 && D.k === 'castle' ? 'boss_zephyr' : D.k === 'castle' ? 'boss_nox' : LIGHTS[D.k].boss;
  D.bossRoom = i;
  D.out = 0;
  D.boss = startBoss(type, D, i, q, { rematch: D.rematch, down: (f, l, B) => bossDown(D, i, f, l, B) });
  recall(D);
  invite(D, i);
  syncGates(D, true);
}
function bossDown(D, i, f, l, B) {
  D.beaten[i] = true;
  D.boss = null;
  for (const x of [...foes.values()]) if (x.room === D.k && x.ri === i) removeFoe(x);
  const ps = players().filter(
    p => P(p).d.cls && ((P(p).dg === D.k && within(D.k, i, p.location, 8)) || f.by.has(p.id)),
  );
  /* 倒れて戻る途中の仲間もふくむ */ credit(D, i, new Set(ps.map(p => p.id)));
  clearRoom(D, i, true);
  if (D.k === 'castle' && i === 4) setLit('pt_castle', 1);
  safe(() => finishTravelers(B, ps, l), 'farewell');
  onBossDown(D, i, f, l, ps);
}
/** 決まった人(only)にだけ見せる物の、置き方。だれにでも見せる物は、すぐに出す */
const shown = only => (only ? { hidden: true, when: only, view: p => ({ hide: only(p) ? 0 : 1 }) } : { now: true });
export function placeLamp(D, l, again, only) {
  const v = DV['lamp_' + D.k];
  define({
    ...shown(only),
    sid: 'lamp_' + D.k,
    type: 'device',
    v,
    loc: l,
    lit: 1,
    name: `${LIGHTS[D.k].color}${named(LIGHTS[D.k].name, again)}\n§7${again ? 'あたたかく光っている' : '触れて星灯を取り戻す'}`,
    use: p => (!only || only(p)) && lampTouched(D, p, l),
  });
}
export function placeExit(D, l, to, only) {
  if (has('exit_' + D.k)) return;
  define({
    ...shown(only),
    sid: 'exit_' + D.k,
    type: 'device',
    v: DV.portal,
    loc: l,
    lit: 1,
    name: '§b外への光',
    use: p => (!only || only(p)) && warpTo(p, to ?? D.m.exit),
  });
  if (!only) fx.beam(l, 'cyan', 5, 1.2, 1.5);
}
/** ボスの直前まで、部屋を開けておく。past を付けると、城は、ゼフィルを倒したあとになる */
export function openUp(D, past) {
  D.dirty = true;
  D.R.forEach((r, i) => {
    if (r.kind !== 'boss' && r.kind !== 'miniboss') D.open.add(i);
  });
  if (past) {
    D.beaten[4] = true;
    D.open.add(4);
  }
  syncGates(D, true);
}
/** 追憶の戦い: ボスの直前まで開いた状態で始める */
export function rematch(p, k) {
  const D = DG[k];
  if (D.boss) {
    tell(p, '§cほかの冒険者が戦っている。決着がつくまで待とう。');
    return;
  }
  reset(D);
  D.rematch = true;
  openUp(D, k === 'castle');
  warpTo(p, k === 'castle' ? D.R[5].arrive : placeOf('d_' + k));
  tell(p, '§5あの日の戦いが、よみがえる……。');
}
export function initDungeons() {
  initTravelers(DG);
  for (const k of DK) {
    const D = DG[k];
    D.R.forEach((R, i) => {
      if (R.puzzle) {
        R.devices.forEach((l, j) =>
          define({
            sid: `pz_${k}_${j}`,
            type: 'device',
            v: DV[PZ[R.puzzle].dv[j] ?? PZ[R.puzzle].dv[0]],
            loc: l,
            use: p => press(D, i, j, p),
          }),
        );
        define({
          sid: 'hint_' + k,
          type: 'device',
          v: DV.tablet,
          loc: R.hint,
          lit: 1,
          name: '§b石板',
          use: p => hint(D, i, p),
        });
        resetPuzzle(D, i);
      }
      if (R.rest)
        define({
          sid: 'rest_' + k,
          type: 'device',
          v: DV.warp,
          loc: R.rest,
          lit: 1,
          name: '§6灯の泉\n§7触れて休む',
          use: p => {
            spring(p, 'd_' + k);
            if (D.R[i].kind === 'rest') {
              D.dirty = true;
              // 星門や復帰で直接ここへ来た人も、入口まで歩いて戻れるように。敵の部屋は recall が開ける
              D.R.forEach((x, j) => j < i && x.kind === 'puzzle' && D.open.add(j));
              recall(D);
              clearRoom(D, i);
              if (k === 'volcano') setLit('pt_volcano', 1);
            }
          },
        });
      if (R.leave)
        define({
          sid: 'leave_' + k,
          type: 'device',
          v: DV.portal,
          loc: R.leave,
          lit: 1,
          name: '§b外への光\n§7触れて迷宮を出る',
          use: p => warpTo(p, D.m.exit),
        });
      if (R.portal) {
        const to = D.R[i + 1].arrive;
        define({
          sid: 'pt_' + k,
          type: 'device',
          v: DV.portal,
          loc: R.portal,
          lit: 0,
          name: k === 'castle' ? '§5決戦の間へ' : '§c火口へ',
          view: p => ({ lit: canPass(D, i, p) ? 1 : 0 }),
          use: p => {
            if (!canPass(D, i, p)) {
              footer(p, k === 'castle' ? '§7…門は闇に閉ざされている' : '§7灯の泉に触れると、火口への道が開く');
              P(p).silent = now() + 40;
              return;
            }
            warpTo(p, to);
          },
        });
      }
      if (R.lamps)
        R.lamps.forEach((l, j) =>
          define({
            sid: 'dl_' + j,
            type: 'device',
            v: DV.darklamp,
            loc: l,
            lit: 1,
            name: '§6星の灯籠',
            use: p => {
              if (!D.boss) return;
              D.boss.lamp?.(j, p);
            },
          }),
        );
    });
  }
}
const canPass = (D, i, p) =>
  D.k === 'castle'
    ? D.beaten[4] || P(p).d.main > STEP.ZEPHYR
    : D.open.has(i) || P(p).d.warps.includes('d_volcano') || P(p).d.clear.volcano;
// ---- 毎回の更新(10tickごと) ----
const HT = {};
export function tickDungeon() {
  for (const p of players()) {
    const r = P(p),
      k = dungeonAt(p.location);
    if (k) {
      r.dgWas = k;
      r.dgAt = now();
    }
    if (k !== r.dg) {
      r.dg = k;
      if (k && r.d.cls && r.dgSeen !== k) {
        r.dgSeen = k;
        const I = DUNGEONS[k],
          known = r.d.main > STEP[k === 'castle' ? 'REPORT' : 'ELDER'];
        banner(p, `${I.tint}${named(I.name, known)}`, `§7推奨レベル ${I.lv}`, 40, 8, 14);
        later(1200, () => {
          if (r.dg !== k) r.dgSeen = null;
        });
      }
    }
    r.room = k ? roomAt(k, p.location) : -1;
    if (!k) r.hint = null;
  }
  for (const k of DK) {
    const D = DG[k],
      ps = inD(k).filter(p => P(p).d.cls);
    if (!ps.length && !D.boss?.scene) {
      if (players().some(p => d3(p.location, D.m.entry) < 80)) syncGates(D);
      if (D.boss) boss(D, D.bossRoom, []);
      if (D.dirty && (D.idle += 10) > 1200) reset(D);
      continue;
    }
    D.idle = 0;
    D.dirty = true;
    recall(D);
    syncGates(D);
    D.R.forEach((R, i) => {
      const q = ps.filter(p => (D.rs[i]?.live ? within(k, i, p.location, 2.5) : inRoom(R, p.location, -1.3)));
      if (R.kind === 'boss' || R.kind === 'miniboss') {
        if (q.length || (D.boss && D.bossRoom === i)) safe(() => boss(D, i, ps), 'boss');
        return;
      }
      if (!q.length || opened(D, i)) return;
      safe(() => ({ fight, crystal, puzzle })[R.kind]?.(D, i, q), 'room');
    });
    for (const p of ps) safe(() => guide(D, p), 'guide');
  }
  for (const p of players()) safe(() => tickTraveler(p, DG[P(p).dg]), 'traveler');
}
function guide(D, p) {
  const r = P(p),
    i = r.room,
    R = D.R[i],
    nm = `${D.info.tint}${D.info.name}§7: §f`;
  const go = (t, l) => {
    r.hint = { t: nm + t, l };
  };
  if (D.boss) {
    const j = D.bossRoom,
      g = door(D, j);
    if (!D.boss.f.dead && !within(D.k, j, p.location, 2.5))
      return go(g ? '扉に近づいて戦いに加わろう' : '光のゲートから戦いに加わろう', g ?? D.R[j - 1]?.portal);
    return go(D.boss.f.dead ? '…' : (D.boss.tip?.() ?? 'ボスを倒せ!'));
  }
  if (R && !opened(D, i)) {
    if (R.kind === 'fight') {
      const n = left(D, i).length;
      return go(n ? `魔物をすべて倒そう (残り${n})` : '…気配がする');
    }
    if (R.kind === 'puzzle') {
      const s = D.rs[i];
      return go(PZT[R.puzzle] + (s?.end && !s.done ? ` §c残り${Math.max(0, Math.ceil((s.end - now()) / 20))}秒` : ''));
    }
    if (R.kind === 'rest')
      return go(
        P(p).d.clear[D.k] ? '灯の泉で休もう §7(「外への光」で帰れる)' : '灯の泉に触れよう §7(この先はボス戦)',
        R.rest,
      );
    if (R.kind === 'crystal') return go('闇の結晶を砕け!', R.crystal);
  }
  // みなが、最後のボスまで倒したことのある迷宮
  if (D.past.has(D.last) && (D.k === 'castle' || P(p).d.clear[D.k])) {
    if (i !== D.last) return go('魔物の気配は、もうない');
    return go('「外への光」に触れて帰ろう', { ...R.boss, z: R.z + 5 });
  }
  if (D.k === 'castle') {
    const down = D.beaten[4] || D.past.has(4);
    if (i === 5 || (i === 4 && down))
      return go(D.beaten[5] ? '…夜が明ける' : i === 4 ? '玉座のゲートから、上へ' : '…', i === 4 ? D.R[4].portal : null);
    if (!opened(D, 0)) return go('中庭の魔物を倒そう', D.R[0]);
    if (!opened(D, 1)) return go('大広間へ進もう', D.R[1]);
    const c = [2, 3].filter(j => !opened(D, j)).sort((a, b) => hd(p.location, D.R[a]) - hd(p.location, D.R[b]))[0];
    if (c) return go(`東西の闇の結晶を砕こう (残り${[2, 3].filter(j => !opened(D, j)).length})`, D.R[c].crystal);
    return down ? go('玉座のゲートへ', D.R[4].portal) : go('玉座の間へ', D.R[4]);
  }
  if (D.beaten[4] || D.past.has(4)) {
    const B = D.R[4].boss;
    return P(p).d.clear[D.k]
      ? go('「外への光」に触れて帰ろう', R?.leave ?? { ...B, z: B.z + 5 })
      : go('星灯に触れて、灯を取り戻そう', B);
  }
  const n = D.R.findIndex((_, j) => !opened(D, j));
  if (n < 0) return go('奥へ進もう');
  if (n === 4) {
    if (D.R[3].portal && i !== 4) return go('光のゲートへ §7(この先はボス)', D.R[3].portal);
    return go('ボスの間へ', D.R[4]);
  }
  if (D.R[n].kind === 'rest' && i !== n - 1) return go('灯の泉に触れよう §7(この先はボス戦)', D.R[n].rest);
  const g = D.m.gates.find(g => g.from === n - 1);
  go('奥へ進もう', g && hd(p.location, g) > 4 && i === n - 1 ? g : D.R[n]);
}
/** 炎の床(5tickごと) */
export function tickTraps() {
  const t = now();
  for (const T of MD.traps) {
    const c = { x: (T.x0 + T.x1 + 1) / 2, y: T.y0, z: (T.z0 + T.z1 + 1) / 2 };
    const ps = players().filter(p => d3(p.location, c) < 24);
    if (!ps.length) continue;
    const ph = (t + T.phase) % T.period;
    if (ph < T.on) {
      for (let x = T.x0; x <= T.x1; x++) fx.burst('flames', { x: x + 0.5, y: T.y0 + 0.3, z: c.z }, 'orange', 5, 0.35);
      if (ph < 5) snd('mob.ghast.fireball', c, 0.4, 0.7);
      for (const p of ps) {
        const l = p.location,
          r = P(p);
        if (
          l.x >= T.x0 - 0.2 &&
          l.x <= T.x1 + 1.2 &&
          l.z >= T.z0 - 0.1 &&
          l.z <= T.z1 + 1.1 &&
          l.y < T.y1 &&
          t - (r.trap ?? -99) > 15
        ) {
          r.trap = t;
          hurtPlayer(p, { lv: 11, atk: 48 }, 1, {});
        }
      }
    } else if (ph > T.period - 14) fx.burst('sparks', { x: c.x, y: T.y0 + 0.2, z: c.z }, 'orange', 5, 1.4);
  }
}

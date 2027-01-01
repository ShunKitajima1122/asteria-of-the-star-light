// 自動テスト: シミュレートプレイヤーに実際に遊ばせる(配布物には含まれない)
import './main.js';
import * as mc from '@minecraft/server';
import * as gt from '@minecraft/server-gametest';
import cfg from './test_cfg.js';
import { battleMeter } from './test_battle.js';
import { recordBattle, action } from './test_replay.js';
import MD from './data/mapdata.js';
import { auto } from './core/ui.js';
import { P, WD, save, renew, drop } from './core/store.js';
import { errors, muted, now, hd, d3, dirTo, rotY, add, up, unit, clear, wall, yawOf, loaded } from './core/util.js';
import {
  on,
  foes,
  alive,
  calc,
  foeR,
  foeHp,
  setFoeR,
  strike,
  probe,
  flying,
  inside,
  spawnFoe,
  removeFoe,
  hurtPlayer,
  shoot,
  FATAL,
} from './core/combat.js';
import { STEP, MAIN, SUBS, STAR_REWARDS } from './data/quests.js';
import { STARS, STAR_LATER } from './data/stars.js';
import { TIMES, NIGHT, LIGHTS, LIGHT_IDS, CHEST_LOOT, CHEST_FIXED } from './data/world.js';
import { S, hpR, hpC, full, mpRest, refresh, give, count, gainExp, need, hp, LV_MAX } from './core/stats.js';
import { DG } from './systems/dungeon.js';
import { DV, entOf, touch, syncEntities, undefine, has, litOf } from './systems/entities.js';
import { residents, whereIs } from './core/where.js';
import { phase, turnTo, pass, stage, detain } from './systems/life.js';
import { happened, mark, choose, flames } from './systems/town.js';
import { LIFE, PHASES, STAGE, DAWN, BEAT, SNAP, HOLD, POSE, RELIEF, lag } from './data/life.js';
import { ears, fx, GLOW } from './core/fx.js';
import { raise } from './core/scenery.js';
import { OVER, plain, rows, tinted } from './core/ruby.js';
import { RETURNS, CHATS } from './data/chats.js';
import { NPCS as PEOPLE } from './data/npcs.js';
import { ARROW, star, cast, cleave, pulled, relax } from './systems/skills.js';
import { consume } from './systems/player.js';
import { gearSync } from './systems/gear.js';
import { skillsOf, CLASSES, SKILLS, SKILL_MAX, STAR_MP } from './data/classes.js';
import { ACCS, ITEMS } from './data/items.js';
import { SCENERY } from './data/scenery.js';
import { objective, main, subState, subFinish, markOf, awaited, cleared } from './systems/quest.js';
import { setClass } from './systems/shop.js';
import { base, BOSSES } from './data/enemies.js';
import { RUN, PULLED, crowd, mouths, pool, props } from './bosses/common.js';
import { BURN, molten } from './bosses/lava.js';
const w = mc.world,
  sys = mc.system,
  log = (...a) => console.warn('[T] ' + a.map(x => (typeof x === 'string' ? x : JSON.stringify(x))).join(' '));
let bad = 0;
const ok = (c, n, x) => {
  if (!c) bad++;
  log(c ? 'OK ' : 'NG ', n, x ?? '');
  return c;
};
const wait = n => sys.waitTicks(n);
const until = async (f, max = 400, n = 2) => {
  for (let i = 0; i < max; i += n) {
    if (f()) return true;
    await wait(n);
  }
  return false;
};
let prefs = [];
/** 数や段階を決める画面に入れる値を、書きこむ欄の並びから決める関数。なければ、はじめの値(つまみは最大) */
let fill = null;
/** 画面に出た文 */
const read = [];
/** 2行に収まらないか、色の付いたボタンの字 */
const long = new Set();
auto.fn = (p, s) => {
  read.push(s.body ?? '');
  for (const b of s.buttons ?? []) if (rows(b) > 2 || tinted(b)) long.add(b);
  if (s.kind === 'page') return { selection: 0 };
  if (s.kind === 'modal')
    return { formValues: fill?.(s.fields) ?? s.fields.map(f => (f.k === 'slider' ? f.max : (f.v ?? 0))) };
  // 眠っている人に用があるときは、起こす
  if (s.buttons[0] === '起こす') return { selection: 0 };
  for (const r of prefs) {
    const i = s.buttons.findIndex(b => r.test(b));
    if (i >= 0) {
      if (r.once) prefs = prefs.filter(x => x !== r);
      return { selection: i };
    }
  }
  return { canceled: true };
};
const pf = (...l) => {
  prefs = l.map(x => {
    const r = /** @type {any} */ (new RegExp(x.source));
    r.once = x.flags.includes('i') === false;
    return r;
  });
};
/** 鳴った音のうち、名前が id の物を書きとめる */
const listen = id => {
  const l = [];
  ears.on = (x, at, v) => x === id && l.push({ t: now(), at, v });
  return l;
};
/** 住人の一振りの合図(aster:beat)が変わった時刻を、書きとめる */
const signals = id => {
  const l = [];
  let was;
  const h = sys.runInterval(() => {
    const b = entOf('n_' + id)?.getProperty('aster:beat');
    if (was !== undefined && b !== undefined && b !== was) l.push(now());
    was = b;
  }, 1);
  return { l, stop: () => sys.clearRun(h) };
};
/** 音ごとに、直前の合図から何ティックおくれて鳴ったか */
const lateness = (sounds, beats) => sounds.map(s => s.t - Math.max(...beats.filter(t => t <= s.t)));
const took = { skill: 0, melee: 0, n: 0, max: 0, dark: 0, back: 0, by: new Map() };
/** 与えた傷。ボスとほかの敵、スキルと通常攻撃に分けて、合計と回数を数える */
const dealt = new Map();
probe.hit = (p, f, d, o) => {
  const k = `${f.boss ? 'ボス' : '手下'} ${o.skill ? 'スキル' : '通常'}`,
    [sum = 0, n = 0] = dealt.get(k) ?? [];
  dealt.set(k, [sum + d, n + 1]);
};
probe.hurt = (p, d, k, m, f) => {
  action('hit', Math.round(d), f?.type);
  took[k] += d;
  took.n++;
  took.max = Math.max(took.max, d / S(p).maxHp);
  const key = `${f?.type ?? '?'} ${m ? '×' + m : 'なぐり'}`,
    [sum = 0, n = 0] = took.by.get(key) ?? [];
  took.by.set(key, [sum + d / S(p).maxHp, n + 1]);
  // 灯籠の決まりを守れずに、闇に呑まれた回数(bosses/nox.js の swallow)
  if (m === FATAL && /灯籠/.test(DG.castle.boss?.tipT ?? '')) took.dark++;
};
probe.shot = o => {
  if (o.src?.type === 'boss_nox2' && o.target) took.back++; // 撃ち返す弾
};
const hist = [];
w.afterEvents.entityHurt.subscribe(e => {
  if (e.hurtEntity.typeId !== 'minecraft:player') return;
  const h = hpC(e.hurtEntity);
  hist.push({
    t: now(),
    原因: e.damageSource.cause,
    相手: e.damageSource.damagingEntity?.typeId?.slice(6),
    割合: +(e.damage / h.effectiveMax).toFixed(2),
    残り: +(h.currentValue / h.effectiveMax).toFixed(2),
  });
  if (hist.length > 14) hist.shift();
});
const fin = [];
w.beforeEvents.entityHurt.subscribe(ev => {
  const e = ev.hurtEntity;
  if (e.typeId !== 'minecraft:player') return;
  const h = hpC(e),
    l = e.location;
  fin.push({
    t: now(),
    原因: ev.damageSource.cause,
    相手: ev.damageSource.damagingEntity?.typeId,
    量: +ev.damage.toFixed(2),
    HP: +h.currentValue.toFixed(2),
    最大: h.effectiveMax,
    取消: ev.cancel,
    y: +l.y.toFixed(1),
  });
  if (fin.length > 5) fin.shift();
});
const zones = [];
probe.hazard = (s, d, m) => {
  if (m) zones.push({ s, t0: now(), end: now() + d + 2, m });
};
/** 広がる衝撃波 */
const shocks = [];
probe.shock = (l, max, speed, m, stop, color) => {
  action('shock', l, max, speed, color ?? 'orange');
  if (m) shocks.push({ l, max, speed, t0: now(), stop });
};
/** n ティックあとに l を通る衝撃波。広がりきった物と、途中で消えた物は捨てる(core/combat.js の shock) */
const rolling = (l, n) => {
  const t = now(),
    size = (s, k) => 1 + s.speed * (t + k - s.t0);
  // もうない波を跳ぶと、その間は走れず、大技から逃げおくれる
  for (const s of shocks) if (s.stop?.()) s.max = 0;
  while (shocks.length && size(shocks[0], 0) > shocks[0].max) shocks.shift();
  return shocks.find(s => size(s, n) <= s.max && Math.abs(hd(l, s.l) - size(s, n)) < s.speed + 0.35);
};
/** 床をなぎ払う光。いちばん新しい1つ */
let beam = null;
probe.sweep = (o, m, color) => {
  action('sweep', o, color ?? 'purple');
  beam = { ...o, t0: now() };
};
/** 光が n ティックあとに l を通るなら、光の回る向きを返す */
const swept = (l, n) => {
  const b = beam,
    k = b ? now() + n - b.t0 - b.warn : 0;
  if (k <= 0 || k > b.life) return 0;
  // 回りはじめの20ティックは、だんだん速くなる(core/combat.js の sweep)
  const a = b.a0 + b.turn * (k < 20 ? (k * (k + 1)) / 40 : k - 9.5),
    x = l.x - b.l.x,
    z = l.z - b.l.z;
  for (let i = 0; i < b.n; i++) {
    const d = rotY({ x: 1, z: 0 }, a + (i * 360) / b.n);
    if (x * d.x + z * d.z > 0 && Math.abs(x * d.z - z * d.x) < b.w + 0.4) return Math.sign(b.turn);
  }
  return 0;
};
const d0 = () => w.getDimension('overworld');
const area = (id, x0, z0, x1, z1) =>
  w.tickingAreaManager
    .createTickingArea(id, { dimension: d0(), from: { x: x0, y: 0, z: z0 }, to: { x: x1, y: 0, z: z1 } })
    .then(
      () => log('area', id, 'ok'),
      e => log('area', id, String(e)),
    );
const begin = async p => {
  await until(() => P(p).scene, 100);
  P(p).skip = true;
  await until(() => !P(p).scene, 500);
  P(p).d.flags.intro = 1;
  await wait(30);
};
async function join(name, loc) {
  const p = gt.spawnSimulatedPlayer({ ...(loc ?? MD.start), dimension: d0() }, name, mc.GameMode.Adventure);
  await until(() => p.isValid, 40);
  return p;
}
function setup(p, cls, lv, wT, wP, aT, aP, st) {
  const d = P(p).d;
  d.flags.intro = 1;
  d.lv = lv;
  d.wT = wT;
  d.wP = wP;
  d.aT = aT;
  d.aP = aP;
  setClass(p, cls);
  let i = 0;
  const a = CLASSES[cls].auto;
  for (let n = 3 * (lv - 1); n > 0; n--) d.st[a[i++ % 4]]++;
  // スキル点は、覚えたスキルを順に5段階まで上げ、残りでその先へ
  let sp = lv + 3;
  for (const most of [5, SKILL_MAX])
    for (const k of skillsOf(cls))
      if (lv >= SKILLS[k].lv) {
        let l = d.sk[k] ?? 1;
        while (sp >= l && l < most) {
          sp -= l;
          l++;
        }
        d.sk[k] = l;
      }
  refresh(p);
  full(p);
  gearSync(p, true);
}
const tp = async (p, l) => {
  p.teleport({ x: l.x, y: l.y, z: l.z }, { rotation: { x: 0, y: l.yaw ?? 0 } });
  await wait(12);
};
/**
 * 床の予兆のうち、気づいていて、これから当たる物 [当たるまでのティック, 範囲]。B は、その人の控え
 *   dodge の割合で気づき、気づいてから5〜9ティックで動きだす。見回りは2ティックおきなので、光ってから数えると、遅くて13ティックになる。残りは、最後まで見のがす
 *   quick なら、光ってから、遅くても8ティックで動きだす。大技の長さは、そう走る人に間に合うように決めてある(bosses/common.js の SEE)
 */
const noticed = (B, dodge = 0.75, quick = false) => {
  const t = now(),
    l = [];
  for (const z of zones) {
    const left = z.end - 2 - t;
    if (left < 0) continue;
    if (!B.seen.has(z)) {
      // 当たれば倒れる大技は、見出しと声と赤い床で知らせるので、見のがすのは、ふつうの技の5回に1回にする
      const miss = (1 - dodge) * (z.m === FATAL ? 0.2 : 1);
      B.seen.set(z, Math.random() >= miss ? (quick ? z.t0 + 4 + Math.random() * 3 : t + 5 + Math.random() * 4) : 1e9);
      if (B.seen.size > 120) B.seen.delete(B.seen.keys().next().value);
    }
    if (t >= B.seen.get(z)) l.push([left, z.s]);
  }
  return l;
};
/** 飛んでくる弾のうち、気づいていて、そばを通る物。通る時にだけ当たる、小さな円とみる。気づく割合は、床の予兆と同じ */
const incoming = (B, l, dodge = 0.75) => {
  const t = now(),
    out = [];
  B.shots ??= new WeakMap();
  for (const s of flying()) {
    const h = Math.hypot(s.dir.x, s.dir.z);
    if (s.owner || h < 0.1) continue;
    if (!B.shots.has(s)) B.shots.set(s, Math.random() < dodge ? t + 5 + Math.random() * 4 : 1e9);
    if (t < B.shots.get(s)) continue;
    const d = { x: s.dir.x / h, z: s.dir.z / h },
      far = (l.x - s.pos.x) * d.x + (l.z - s.pos.z) * d.z,
      left = far / (s.speed * h);
    if (left < 0 || left > Math.min(24, s.life - s.t)) continue;
    const at = add(s.pos, { ...d, y: 0 }, far);
    // 追ってくる弾は、ぎりぎりでよけて止まると当たる。通りすぎるまで、横へ走り続ける
    if (hd(at, l) < 4) out.push([left, { k: 'circle', l: { ...at, y: l.y }, r: 0.5 + s.r + (s.homing ? 2 : 0) }]);
  }
  return out;
};
/** 場所 l から d の向きへ n マス走って止まるとき、気づいた予兆 known の、どれにも当たらないか。走りだしは遅いので、当たる2ティック前にも外にいるようにする */
const passes = (known, l, d, n) =>
  known.every(([left, s]) => [left, left - 2].every(k => !inside(s, add(l, d, Math.min(n, Math.max(0, k) * RUN)))));
/** 離れた敵への通常攻撃。弓は、人と同じように「使う」を押し続けていっぱいまで引き、離す */
const fire = (p, f) => {
  const r = P(p);
  if (r.d.cls === 'mage') return star(p);
  if (r.d.cls !== 'bow') return;
  if (!r.pull) p.useItemInSlot(0);
  else if (pulled(r) >= pullFor(p, f)) p.stopUsingItem();
};
/** 敵 f を倒すのに足りる、弓の引きぐあい。弱い敵には、短く引いて次々に放つ。1本で倒せなければ、いっぱいまで引く */
const pullFor = (p, f) => {
  if (!f || !alive(f) || f.boss) return 1;
  const w = foeHp(f) / (calc(p, f, ARROW, { crit: -9 }).d * 0.85);
  return w < 1 ? Math.max(0.3, Math.sqrt(1 + 3 * w) - 1) : 1;
};
/** 野外にわく敵を消す。的との間に入って、弾をさえぎることがある */
const sweepField = () => {
  for (const f of [...foes.values()]) if (f.field) removeFoe(f);
};
/** 動かず、攻撃もしない的を、n マス先に置いて向かいあう */
/** 相手 f から続けて30回受けた、傷の合計。傷にはばらつきがあるので、守りの効きめは、これで比べる */
const wounds = (p, f) => {
  const r = P(p);
  let n = 0;
  for (let i = 0; i < 30; i++) {
    r.mercy = r.invul = 0;
    hpC(p).resetToMaxValue();
    n += hurtPlayer(p, f, 1);
  }
  hpC(p).resetToMaxValue();
  r.invul = now() + 1e6;
  return n;
};
const dummy = async (p, cls, lv, x, z, n = 7) => {
  await until(() => loaded({ x, y: 70, z }), 200);
  const y = d0().getTopmostBlock({ x, z }).y + 1,
    y2 = d0().getTopmostBlock({ x, z: z + n }).y + 1;
  setup(p, cls, lv, 4, 0, 4, 0);
  P(p).invul = now() + 1e6;
  await tp(p, { x: x + 0.5, y, z: z + 0.5 });
  S(p).crit = 0;
  const f = spawnFoe('dark_crystal', { x: x + 0.5, y: y2, z: z + n + 0.5 }, { quiet: true });
  f.maxHp = 40000;
  await wait(10);
  p.lookAtEntity(f.e);
  await wait(4);
  return f;
};
/** 弓使いが、ほかの技に使わずに残しておくMP。疾風の加護は、足も弓も速くなるので、使えるようになったらすぐに使う */
const spare = p => {
  const { d, cd } = P(p),
    { mp, lv } = SKILLS.gale;
  return d.cls === 'bow' && d.lv >= lv
    ? Math.max(0, mp - (Math.max(0, (cd.gale ?? 0) - now()) / 20) * mpRest(S(p)))
    : 0;
};
/**
 * 予兆をよける賢さ dodge(0〜1) をもつ戦闘ボット。1回=2tick
 *   stay … この場所のそばを離れない  tight … stay だけが安全なので、予兆が見えてもそこへ行く  calm … 手を出さない
 *   quick … 床の予兆を見て、すぐに走りだす
 *   lava … 場所を渡すと、そこが溶岩の床かを返す。溶岩のほうへは走らず、踏んだら、いちばん近い足場へ出る
 *   A … ボスの間。まん中の場所と、広さ r
 */
function bot(p, o = {}) {
  const r = P(p);
  if (r.ko || r.scene || !p.isValid) return;
  const l = p.location,
    t = now();
  while (zones.length && zones[0].end < t - 40) zones.shift();
  r.B ??= { atk: 0, seen: new Map(), pot: 0, walk: 0 };
  const B = r.B;
  // 薬は、回復する分だけ減ったら飲む。魔導士は、1発で半分ほど減るので、いつも早めに飲む
  const sip = ['potion_l', 'potion_m', 'potion_s'].find(k => count(p, k)),
    low = r.d.cls === 'mage' ? 0.6 : Math.min(0.6, Math.max(0.4, 1 - ITEMS[sip]?.hp / S(p).maxHp));
  if (sip && hpR(p) < (o.pot ?? low) && consume(p, sip)) B.pot++;
  if (r.d.mp < 12) for (const k of ['ether_m', 'ether_s']) if (count(p, k) && consume(p, k)) break;
  const f = [...foes.values()]
    .filter(f => alive(f) && !f.invul && d3(f.e.location, l) < (o.range ?? 30))
    .sort((a, b) => hd(a.e.location, l) - hd(b.e.location, l))[0];
  const side = p.isOnGround && beam && (swept(l, 3) || swept(l, 5));
  if (side) {
    // 回る光は、向かってくるほうへ走りながら跳び越える。光1つに、気づくのは1回だけ
    if (t - (B.hop ?? 0) > 14) {
      B.hop = t;
      B.leap = Math.random() < (o.dodge ?? 0.75);
    }
    if (B.leap) {
      p.moveToLocation(add(l, rotY(dirTo(beam.l, l), -90 * side), 5), { speed: 1 });
      p.jump();
      B.walk = t;
      return f;
    }
  }
  // 衝撃波は、来る直前に跳ぶ。走っている向きは、そのまま
  const roll = p.isOnGround && (rolling(l, 3) ?? rolling(l, 4));
  if (roll) {
    if (!B.seen.has(roll)) B.seen.set(roll, Math.random() < (o.dodge ?? 0.75));
    if (B.seen.get(roll)) p.jump();
  }
  if (o.lava?.(l)) {
    // 気づくまでの間は、予兆と同じ
    B.burn ??= t + (Math.random() < (o.dodge ?? 0.75) ? 5 : 20) + Math.random() * 4;
    if (t >= B.burn) {
      const to = dry(l, o.lava);
      if (to) p.moveToLocation(to, { speed: 1 });
      B.walk = t;
      return f;
    }
  } else B.burn = null;
  const known = o.tight ? [] : [...noticed(B, o.dodge, o.quick), ...incoming(B, l, o.dodge)],
    run = (to, speed = 1) => {
      B.to = to;
      // 引いたままでは速く走れないので、途中でも離す
      if (speed === 1 && r.pull) p.stopUsingItem();
      p.moveToLocation(to, { speed });
      if (speed === 1 && typeof p.isSprinting === 'boolean') p.isSprinting = true;
    },
    /** 行き先 to へ走る。まっすぐ行くと当たるなら、光を回りこむ。それもできなければ、当たり終わるまで、手前で待つ */
    go = (to, speed) => {
      if (passes(known, l, dirTo(l, to), hd(l, to))) return run(to, speed);
      const { d, n } = wayOut(known, l, o.A, o.lava, to),
        q = add(l, d, n);
      if (hd(q, to) < hd(l, to) - 0.5) run(q);
      else halt();
    },
    halt = () => {
      B.to = null;
      p.stopMoving();
    },
    stay = o.stay && hd(l, o.stay) > (o.tight ? 0.6 : 3) ? o.stay : null;
  if (!passes(known, l, { x: 0, z: 0 }, 0)) {
    const { d, n } = wayOut(known, l, o.A, o.lava, stay);
    run(round(l, d, n + 0.8, o.lava));
    action('evade');
    B.walk = t;
    return f;
  }
  if (B.to && !passes(known, l, dirTo(l, B.to), hd(l, B.to))) halt();
  if (o.stay) {
    if (stay) go(stay);
    else halt();
    B.walk = t;
    if (f && r.d.cls !== 'sword') {
      p.lookAtEntity(f.e);
      fire(p, f);
    }
    return f;
  }
  if (!f) return null;
  if (o.calm) {
    halt();
    B.walk = -999;
    return f;
  }
  const q = f.e.location,
    dd = hd(q, l),
    mel = r.d.cls === 'sword',
    reach = 2.3 + f.def.box[0] / 2;
  p.lookAtEntity(f.e);
  if (t >= (B.sk ?? 0)) {
    const ks = skillsOf(r.d.cls).filter(k => SKILLS[k].lv <= r.d.lv && (r.cd[k] ?? 0) <= t && r.d.mp >= SKILLS[k].mp);
    for (const k of ks.reverse()) {
      if ((k === 'heal' && hpR(p) > 0.6) || (k === 'oath' && hpR(p) > 0.8)) continue;
      if (k !== 'gale' && r.d.mp - SKILLS[k].mp < spare(p)) continue;
      if (mel && k !== 'oath' && dd > reach + 1) continue;
      if (k === 'frost' && dd > 5) continue;
      if (r.pull) {
        // スキルの枠に替えると、弓はゆるむ
        relax(p);
        p.stopUsingItem();
      }
      if (cast(p, k)) {
        action('cast', k);
        B.sk = t + 14;
        break;
      }
    }
  }
  if (mel) {
    if (dd > reach) {
      if (!B.at || hd(l, B.at) > 0.4) {
        B.at = { ...l };
        B.since = t;
      }
      if (t - B.since > 40) {
        go(add(l, dirTo(l, q), 6));
        B.walk = t + 14;
        B.at = null;
      } /* 塀ぎわでは道探しが止まるので、まっすぐ歩き出す */ else if (t - B.walk > 6) {
        // 道探しは、溶岩に見せた板を知らないので、間にあれば、わきを通る
        const v = dirTo(l, q),
          near = Math.min(5, dd - reach + 0.5);
        // 相手が溶岩の中にいるときは、下がって、出てくるのを待つ
        if (o.lava?.(q)) go(round(l, { x: -v.x, z: -v.z }, 4, o.lava));
        else if (dryUpTo(l, v, near, o.lava) < near) go(round(l, v, 5, o.lava));
        else if (passes(known, l, v, near)) {
          p.navigateToEntity(f.e, 1);
          B.to = add(l, v, near);
        } else go(add(l, v, near));
        B.walk = t;
      }
    } else {
      if (t - B.walk < 900) {
        halt();
        B.walk = -999;
      }
      if (t - B.atk >= 11) {
        B.atk = t;
        p.attackEntity(f.e);
        action('strike');
      }
    }
  } else {
    fire(p, f);
    if (t - B.walk > 14) {
      B.walk = t;
      const v = dd < 6 ? dirTo(q, l) : dd > 14 ? dirTo(l, q) : rotY(dirTo(l, q), Math.random() < 0.5 ? 90 : -90);
      go(round(l, v, 4, o.lava), r.d.cls === 'bow' ? 0.6 : 0.8);
    }
  }
  return f;
}
/** 場所 l から d の向きへ n マス走る間に、壁や柱にぶつからないか。体の幅の両はしで、段差より高い所を見る */
const roomy = (l, d, n) =>
  [0.3, -0.3].every(s => !wall({ x: l.x + d.z * s, y: l.y + 0.7, z: l.z - d.x * s }, d, n + 0.3));
/**
 * 気づいた予兆 known をよけて走る、向き d と長さ n。ボスの間 A の壁や、壁ぎわの柱で、行き止まりになる向きは選ばない
 *   行き先 to があれば、光が消える時に、いちばん行き先に近づいている道。なければ、いちばん短い道
 *   どこへ走っても当たるときは、いちばん早く当たる範囲から、いちばん近い出口へ向かう
 *   それもないのは、壁ぎわの角に入りこんだとき。まん中へ少しもどれば、次の見回りで、壁にそった道が見つかる
 */
const wayOut = (known, l, A, lava, to) => {
  // 四角い間のすみなど、もう外がわにいるときは、いまより外へ出ない向きを選ぶ
  const far = A ? Math.max(A.r - 0.6, hd(l, A) + 0.1) : Infinity,
    ways = Array.from({ length: 16 }, (_, i) => rotY({ x: 1, z: 0 }, i * 22.5)),
    find = (fine, worth) => {
      let best = null,
        most = Infinity;
      for (let n = 0.8; n < 14; n += 0.8)
        for (const d of ways) {
          const q = add(l, d, n);
          if ((A && hd(q, A) > far) || lava?.(q) || !fine(d, n, q)) continue;
          if (A && Math.max(hd(l, A), hd(q, A)) > A.r - 4 && !roomy(l, d, n)) continue;
          const v = worth?.(n, q);
          if (v === undefined) return { d, n };
          if (v < most) [best, most] = [{ d, n }, v];
        }
      return best;
    },
    // 光が消えるまでに走れる長さ
    reach = Math.max(...known.map(([left]) => left)) * RUN,
    [, s] = known.filter(([, s]) => inside(s, l)).reduce((a, b) => (b[0] < a[0] ? b : a), known[0]);
  return (
    (to &&
      find(
        (d, n) => n <= reach && passes(known, l, d, n),
        (n, q) => hd(q, to) + n * 0.01,
      )) ||
    (passes(known, l, { x: 0, z: 0 }, 0) && { d: { x: 0, z: 0 }, n: 0 }) ||
    find((d, n) => passes(known, l, d, n)) ||
    find((d, n, q) => !inside(s, q)) || { d: A ? dirTo(l, A) : dirTo(s.l, l), n: 4 }
  );
};
/** 場所 l から v の向きへ、溶岩を踏まずに走れる長さ。len までで調べる */
const dryUpTo = (l, v, len, lava) => {
  let n = 0;
  while (n < len && !lava?.(add(l, v, n + 1))) n++;
  return Math.min(n, len);
};
/** 場所 l から v の向きへ len マス走るときの行き先。溶岩に入るなら、なるべく近い向きで、長く走れるほうへ変える */
const round = (l, v, len, lava) => {
  const ways = [0, 35, -35, 70, -70, 105, -105, 140, -140, 180].map(a => {
      const d = rotY(v, a),
        n = dryUpTo(l, d, len, lava);
      return { d, n, worth: n - Math.abs(a) / 90 };
    }),
    best = ways.reduce((a, b) => (b.worth > a.worth ? b : a));
  return add(l, best.d, best.n);
};
/** 溶岩の床から出る、いちばん近い足場 */
const dry = (l, lava) => {
  for (let r = 1; r < 9; r += 0.8)
    for (let a = 0; a < 360; a += 30) {
      const q = add(l, rotY({ x: 1, z: 0 }, a), r);
      if (!lava(q) && !lava(add(l, rotY({ x: 1, z: 0 }, a), r + 0.8))) return q;
    }
  return null;
};
/**
 * ノクスの「星喰い」(bosses/nox.js の feast)で、走り続ける所 { stay }。吸いこまれている間は舞台の端、吐きだされている間はノクスのそば
 *   赤い床から出たところで止まると、流されて、また中へ入ってしまう
 */
const stream = (B, p) => {
  const o = B.f.last;
  if (/吸いこまれるな/.test(B.tipT)) {
    const d = hd(o, p.location) > 0.3 ? dirTo(o, p.location) : { x: 1, z: 0 };
    return { stay: add(o, d, B.A.r - hd(o, B.A) - 1.5) };
  }
  return /そばへ走れ/.test(B.tipT) ? { stay: o } : null;
};
/** 大技の間の指示のとおりに動く。赤い床が光るのを待つ間は、手を出さない */
const obey = (B, p) => ({ calm: /手を出すな|走り出ろ/.test(B.tipT ?? ''), ...stream(B, p) });
/** フェンリスの吹雪(bosses/fenris.js)をよける所。いちばん近い氷の柱の、外がわの陰。間に氷の柱があるときは、先に横へ回る */
const shade = (B, p) => {
  const l = p.location,
    s = [...B.props].filter(s => s.solid && !s.over).sort((a, b) => hd(a.l, l) - hd(b.l, l))[0];
  if (!s) return null;
  const d = dirTo(B.A, s.l),
    n = rotY(d, 90),
    along = v => (l.x - s.l.x) * v.x + (l.z - s.l.z) * v.z;
  return along(d) < 0.6 && Math.abs(along(n)) < 1.6
    ? add(add(s.l, d, 0.8), n, along(n) < 0 ? -2.4 : 2.4)
    : add(s.l, d, 2.2);
};
const kills = async (p, cond, max = 1200, o) => {
  const t0 = now();
  let nx = t0 + 240;
  while (now() - t0 < max) {
    if (cond()) return true;
    // 敵から離れるうちに、迷宮の入口から出てしまうことがある。遊ぶ人なら歩いて戻る所だが、道探しでは、岩を回りこんで戻れない
    if (o?.home && !P(p).dg && !P(p).ko) await tp(p, o.home);
    if (!bot(p, o) && o?.home && hd(p.location, o.home) > 6 && now() % 20 < 2) p.navigateToLocation(o.home, 1);
    await wait(2);
    if (now() > nx) {
      nx += 240;
      log('  戦闘中', {
        me: ['x', 'y', 'z'].map(k => +p.location[k].toFixed(1)),
        hp: +hpR(p).toFixed(2),
        foes: [...foes.values()]
          .filter(alive)
          .slice(0, 6)
          .map(f => [f.type, +foeR(f).toFixed(2), ...['x', 'y', 'z'].map(k => +f.e.location[k].toFixed(1))]),
      });
    }
  }
  return cond();
};
/** そのマスの物が、体の通るじゃまになるか */
const HOLLOW =
  /air$|torch|carpet|flower|grass$|fern|petals|leaf_litter|bush|sapling|vine|rail|sign|button|ladder|crop|lever|pressure|banner|candle|tulip|dandelion|poppy|daisy|bluet|orchid|allium|cornflower|mushroom$|wheat|carrots|potatoes|beetroot|web|string/;
const solid = l => {
  const b = d0().getBlock(l);
  return (
    !b || !(b.isAir || HOLLOW.test(b.typeId) || (/door$|gate$/.test(b.typeId) && b.permutation.getState('open_bit')))
  );
};
/** 住人 l に話しかけられる、いちばん近い足場。体が入り、相手の体が見通せる所 */
/** 門番の組 [昼の番, 夜の番] */
const WATCH = Object.keys(LIFE)
  .filter(id => LIFE[id].pair > id)
  .map(id => [id, LIFE[id].pair]);
/** ids のうち、いま自分の門に立っている人。個体が出る近さなら、個体もそこにいるか */
const standing = (ids, p) =>
  ids.filter(id => {
    const s = MD.spots[LIFE[id].post],
      e = entOf('n_' + id);
    return residents.get(id)?.spot === LIFE[id].post && (d3(p.location, s) > 70 || (e && d3(e.location, s) < 0.6));
  });
/** 街の人みんなを、いまの時刻に街へ着いたところから始めさせる */
const arrive = async () => {
  for (const id of [...residents.keys()]) {
    residents.delete(id);
    undefine('n_' + id);
  }
  await until(() => residents.size > 20, 200);
};
const besides = l => {
  const out = [];
  for (let r = 1.2; r <= 3.2; r += 0.4)
    for (let a = 0; a < 16; a++)
      for (const h of [0, -0.5, -1, 0.5, 1]) {
        const q = {
          x: Math.floor(l.x + Math.sin((a * Math.PI) / 8) * r) + 0.5,
          y: Math.round(l.y + h),
          z: Math.floor(l.z + Math.cos((a * Math.PI) / 8) * r) + 0.5,
        };
        if (hd(q, l) < 0.8 || solid(q) || solid(up(q, 1)) || !solid(up(q, -0.5))) continue;
        const eye = up(q, 1.62);
        if ([0.4, 1, 1.6].some(y => clear(eye, up(l, y)))) return q;
        out.push(q);
      }
  return null;
};
/** 街の変わる1マスが、変わったあとの姿になっているか */
const turned = ([x, y, z, , to]) => {
  const [id, st] = /** @type {[string, any]} */ (/** @type {unknown} */ (MD.turns.states[to])),
    q = d0().getBlock({ x, y, z })?.permutation;
  return q === mc.BlockPermutation.resolve(id, st) || (q?.type.id === id && !Object.keys(st).length);
};
/** 住人に会いに行って、話しかける。街の人は動いているので、いまいる所のとなりへ行く */
const visit = p => async id => {
  if (MD.npcs[id] && !residents.has(id)) await tp(p, MD.npcs[id]);
  for (let i = 0; i < 6; i++) {
    const l = whereIs(id);
    if (!l) return ok(false, '住人がいない ' + id);
    if (d3(p.location, l) > 30) await tp(p, up(l, 0.1));
    if (!(await until(() => entOf('n_' + id), 240))) return ok(false, '配置 ' + id);
    const n = residents.get(id),
      at = besides(whereIs(id));
    if (at) {
      await tp(p, { ...at, yaw: yawOf(dirTo(at, whereIs(id))) });
      if (!n?.path || d3(p.location, whereIs(id)) < 3) break;
    } else if (n?.path)
      await wait(20); // 歩いている間は、通りすぎるのを待つ
    else return ok(false, 'そばに立てる所がない ' + id, [n?.spot, l]);
  }
  await until(() => !P(p).ui, 200);
  await wait(6);
  const q = entOf('n_' + id);
  if (!q) return ok(false, '配置 ' + id);
  p.lookAtEntity(q);
  const n0 = auto.log.length,
    it = p.interactWithEntity(q);
  await wait(4);
  await until(() => !P(p).ui, 400);
  await wait(4);
  if (auto.log.length === n0) return ok(false, '会話が開かない ' + id, [it, p.location, q.location]);
  return true;
};
const T = {
  /** 技で舞台に出てくる物(core/scenery.js)の、当たり判定と片付け */
  async props() {
    await area('t', -24, -24, 24, 40);
    await wait(20);
    const p = await join('Prop', MD.warps.town);
    await begin(p);
    const o = { x: 0.5, y: MD.warps.town.y, z: 6.5 },
      d = { x: 0, z: 1 },
      all = () => d0().getEntities({ type: 'aster:scenery' });
    log(
      '広場',
      o,
      [0, 1, 2, 3, 4, 5, 6, 7, 8].map(q => [solid(add(o, d, q)), solid(add(up(o, -1), d, q))].join()),
    );
    for (const solid of [false, true]) {
      await tp(p, o);
      const s = raise('obelisk', add(o, d, 4), { at: 10, stay: Infinity, solid });
      await wait(16);
      log('柱', { solid: s.solid, 向き: s.e.getRotation(), 場所: s.e.location, 性質: s.e.getProperty('aster:v') });
      p.moveToLocation(add(o, d, 9), { speed: 1 });
      await wait(60);
      const far = p.location.z - o.z;
      ok(solid ? far < 4 : far > 6, solid ? '固い柱は、通りぬけられない' : '飾りの柱は、通りぬけられる', far);
      s.drop();
      await wait(24);
      ok(!all().length, '引っこんだ柱は、消える', all().length);
    }
    // 中に人がいるうちは固くならず、はさまれない
    await tp(p, o);
    const s = raise('ice', o, { at: 10, stay: Infinity, solid: true });
    await wait(30);
    ok(!s.solid, '人が中にいる間は、固くならない');
    p.moveToLocation(add(o, d, 6), { speed: 1 });
    ok(await until(() => s.solid, 80), '人が出ると、固くなる', p.location);
    s.remove();
  },
  /** 押された人と、傷ついた人が、どれだけ動くかを測る。bosses/common.js の pull と、tools/check/dodge.mjs の計算のもと */
  async push() {
    await area('t', -24, -24, 24, 40);
    await wait(20);
    const p = await join('Push', MD.warps.town);
    await begin(p);
    const o = { x: 0.5, y: MD.warps.town.y, z: 6.5 },
      d = { x: 0, z: 1 },
      far = {}; // 1秒で走った長さ。押す強さごと
    for (const run of [0, 1, 2])
      for (const [k, every] of [
        [0, 5],
        [0.22, 10],
        [0.22, 7],
        [0.35, 5],
        [0.5, 10],
        [1, 20],
      ]) {
        await tp(p, o);
        if (run) p.moveToLocation(add(o, d, 20), { speed: 1 });
        if (run > 1) p.isSprinting = true;
        await wait(6);
        const z0 = p.location.z,
          steps = [];
        for (let t = 0; t < 20; t++) {
          if (k && t % every === 0) p.applyKnockback({ x: 0, z: run ? -k : k }, 0);
          if (run > 1) p.isSprinting = true;
          await wait(1);
          steps.push(+(p.location.z - z0).toFixed(2));
        }
        p.stopMoving();
        p.isSprinting = false;
        if (run > 1) far[k + '/' + every] = steps.at(-1);
        log(['立つ人', '歩く人', '走る人'][run], `強さ${k} ${every}ティックごと`, steps.join(' '));
      }
    const slow = +(far['0.35/5'] / far['0/5']).toFixed(2);
    ok(Math.abs(slow - PULLED) < 0.05, '引き寄せに逆らって走る速さが、予兆の長さの計算(PULLED)と合う', slow);
    // 傷を与えると、本体が弾くか。10ティックごとに4回傷つける
    const foe = raise('ice', add(o, d, 12), { stay: Infinity });
    for (const run of [false, true])
      for (const by of [undefined, foe.e]) {
        await tp(p, o);
        full(p);
        if (run) p.moveToLocation(add(o, d, 11), { speed: 1 });
        await wait(6);
        const z0 = p.location.z,
          y0 = p.location.y,
          steps = [],
          high = [];
        for (let t = 0; t < 40; t++) {
          if (t % 10 === 0) p.applyDamage(1, { cause: mc.EntityDamageCause.override, damagingEntity: by });
          await wait(1);
          steps.push(+(p.location.z - z0).toFixed(2));
          high.push(+(p.location.y - y0).toFixed(1));
        }
        p.stopMoving();
        log(
          run ? '相手へ走る人' : '立つ人',
          by ? '相手を渡す' : '相手を渡さない',
          steps.join(' '),
          '高さ',
          high.join(' '),
        );
      }
    foe.remove();
    ok(true, '測りおわり');
  },
  async diag() {
    const p = await join('Diag');
    await wait(20);
    const st = n =>
      log(n, {
        valid: p.isValid,
        loc: p.isValid && p.location,
        loadedTown: d0().isChunkLoaded({ x: 8, y: 70, z: 8 }),
        ents: d0().getEntities().length,
        npc: !!entOf('n_smith'),
      });
    st('spawn');
    P(p).skip = true;
    await wait(60);
    p.teleport({ x: 0.5, y: 71, z: 14.5 });
    for (let i = 0; i < 6; i++) {
      await wait(20);
      st('tp+' + (i + 1));
    }
    log('max', w.tickingAreaManager.maxChunkCount, w.tickingAreaManager.chunkCount);
    await area('a', -70, -70, 70, 70);
    for (let i = 0; i < 4; i++) {
      await wait(20);
      st('area+' + (i + 1));
    }
  },
  async story() {
    await area('t', -70, -70, 70, 70);
    await area('s', -24, 184, 40, 240);
    await wait(20);
    const p = await join('Tomo');
    await wait(30);
    ok(P(p).scene, 'はじまりの演出が始まる');
    ok(
      w.getTimeOfDay() === NIGHT && !w.gameRules.doDayLightCycle,
      '星灯が奪われた真夜中で止まっている',
      w.getTimeOfDay(),
    );
    P(p).skip = true;
    await until(() => !P(p).scene, 600);
    ok(P(p).d.flags.intro, '演出が終わり操作できる');
    await wait(60);
    const e = entOf('n_tomori');
    ok(e, 'トモリが配置される', e?.nameTag);
    const gate = entOf('w_shrine')?.nameTag;
    ok(gate?.includes(OVER.星門), '祠の星門の名札に、フリガナがある', gate);
    log('目的', objective(p));
    await tp(p, { x: 0.5, y: 67, z: 212.5, yaw: 180 });
    p.lookAtEntity(e);
    pf(/剣士/, /この力/);
    const it = p.interactWithEntity(e);
    log('interact', it);
    await until(() => P(p).d.main === STEP.FIRST, 200);
    ok(P(p).d.cls === 'sword' && P(p).d.main === STEP.FIRST, '職業を選び、次の目的へ', [P(p).d.cls, P(p).d.main]);
    ok(p.onScreenDisplay.isForcedHidden(mc.HudElement.Health), '職業を選ぶと、本体のハートは隠れる');
    const tale = read.map(plain).join();
    ok(tale.includes('星喰いノクス') && tale.includes('夜のまま'), '演出を飛ばしても、トモリが常夜の由来を話す');
    await wait(10);
    const c = p.getComponent('minecraft:inventory').container;
    log(
      '持ち物',
      Array.from({ length: 9 }, (_, i) => c.getItem(i)?.typeId.slice(6) ?? '-'),
    );
    const lore = c.getItem(0).getLore();
    ok(lore.length === 3 && !lore.some(t => t.includes('\n')), '武器の説明が1行ずつに分かれている', lore);
    log(
      '防具',
      ['Head', 'Chest', 'Legs', 'Feet'].map(
        s => p.getComponent('minecraft:equippable').getEquipment(/** @type {any} */ (s))?.typeId,
      ),
    );
    const s = S(p);
    log('能力', s);
    const t0 = now();
    ok(await kills(p, () => P(p).d.main >= STEP.ELDER, 2400), 'Lv1でスライム3体を倒せる', {
      sec: (now() - t0) / 20,
      hp: hp(p),
      lv: P(p).d.lv,
      dead: P(p).d.dead,
      foes: foes.size,
    });
    await wait(40);
    const vis = visit(p);
    await vis('elder');
    ok(P(p).d.main === STEP.CLASS, '長老');
    await vis('class');
    ok(P(p).d.main === STEP.GUILD, '導師', { ap: P(p).d.ap, sp: P(p).d.sp });
    await vis('guild');
    ok(P(p).d.main === STEP.TABLE, 'ギルド登録', {
      gold: P(p).d.gold,
      potion: count(p, 'potion_s'),
      feather: count(p, 'feather'),
    });
    ok(MAIN[P(p).d.main].npc === 'inn', '次の目的は、灯火亭のハンナ');
    await vis('inn');
    ok(P(p).d.main === STEP.FOREST, '灯火亭に席をもらう');
    ok(phase() === 2, 'ハンナの話が終わると、街は飯どきになる', PHASES[phase()].name);
  },
  /** 森の星灯が戻ったあと、武器と防具を作って強化するクエスト */
  async forge() {
    await area('t', -70, -70, 70, 70);
    await wait(20);
    const p = await join('Kaji', MD.warps.town);
    await begin(p);
    await tp(p, MD.warps.town);
    setup(p, 'bow', 8, 1, 0, 1, 0);
    const r = P(p),
      d = r.d,
      vis = visit(p),
      at = ids => ids.every(id => residents.get(id).spot === LIFE[id].post),
      marks = () => ['smith', 'armorer'].filter(id => markOf(d, id) === 1).join(),
      shows = t => read.some(x => x.includes(t));
    turnTo(3); // ふだんなら、2人とも家に帰っている時
    d.sub.gand = 'done'; // ガンドの頼みごとの印と、まぎれないようにする
    d.main = STEP.FOREST;
    d.clear.desert = 1;
    await wait(40);
    ok(
      d.main === STEP.FOREST && objective(p).t.includes('エルダの森'),
      '森の星灯に触れるまでは、森をめざす',
      objective(p).t,
    );
    d.clear.forest = 1;
    ok(await until(() => d.main === STEP.SMITH, 60), '森の星灯が戻ると、ガンドに会う目的になる', d.main);
    ok(marks() === 'smith', '頭の印は、ガンドだけに出る', marks());
    ok(await until(() => at(['smith']), 2400), '休みどきでも、ガンドは店で待つ', residents.get('smith').spot);
    d.gold = 0;
    d.mats = {};
    pf();
    await vis('smith');
    ok(d.main === STEP.FORGE && marks() === 'smith,armorer', '武器と防具を作る目的になる', [d.main, marks()]);
    ok(await until(() => at(['smith', 'armorer']), 2400), 'ガンドもリゼも、店で待つ');
    read.length = 0;
    pf(/武器を鍛える/, /新しく作る/, /やめる/);
    await vis('smith');
    ok(d.wT === 2, 'もらった素材とお金で、武器を作れる', [d.wT, d.gold, d.mats]);
    ok(shows('「新しく作る」で') && shows('となりの防具屋へ'), '店の画面に、次にすることが出る');
    ok(d.main === STEP.FORGE && marks() === 'armorer', '次は、リゼに印が出る', marks());
    ok(
      objective(p).t.includes('リゼ') && hd(objective(p).l, whereIs('armorer')) < 1,
      '矢印も、リゼを指す',
      objective(p).t,
    );
    pf(/防具を仕立てる/, /新しく作る/, /やめる/);
    await vis('armorer');
    await wait(40);
    ok(d.aT === 2 && d.main === STEP.FORGE, '防具を作っても、強化するまでは終わらない', [d.aT, d.aP, d.main]);
    ok(marks() === 'smith,armorer', '強化は、2人のどちらでもよい', marks());
    pf(/防具を仕立てる/, /強化する/);
    await vis('armorer');
    ok(await until(() => d.main === STEP.LIGHTS, 60), '強化すると、残りの星灯をめざす', d.main);
    ok(d.aP === 1 && !d.gold && !Object.values(d.mats).some(Boolean), 'もらった分で、ちょうど足りる', [d.gold, d.mats]);
    ok(objective(p).t.includes('推奨Lv') && !objective(p).t.includes('エルダの森'), '次の目的地が出る', objective(p).t);
    // もう作って強化してあった人は、ガンドの話を聞くだけで進む
    d.main = STEP.SMITH;
    d.wT = 3;
    d.wP = 2;
    pf();
    await vis('smith');
    ok(await until(() => d.main === STEP.LIGHTS, 60), 'もう作って強化してあった人は、すぐに先へ進む', d.main);
    // 前の版の保存データ。本編の番号がずれるので、読みこむときに直す
    const old = (main, o) => renew({ v: 1, main, clear: {}, wT: 1, wP: 0, aT: 1, aP: 0, ...o }).main,
      lit = { clear: { forest: 1, snow: 1 } };
    ok(old(5) === STEP.TABLE && old(6) === STEP.FOREST, '前の版の記録: 森の星灯がまだの人は、森から', [old(5), old(6)]);
    ok(old(6, lit) === STEP.SMITH, '前の版の記録: 森の星灯があって、装備がはじめのままの人は、ガンドから', old(6, lit));
    ok(old(6, { ...lit, wT: 4, wP: 1, aT: 3 }) === STEP.LIGHTS, '前の版の記録: もう作ってある人は、残りの星灯から');
    ok(old(7) === STEP.REPORT && old(12) === STEP.FREE, '前の版の記録: そのあとの段階も、同じ所から', [
      old(7),
      old(12),
    ]);
    ok(renew({ v: 2, main: 7 }).main === 7, 'いまの版の記録は、変えない');
    const hunts = [
      { k: 'black_knight', n: 7, c: 2 },
      { k: 'wolf', n: 5, c: 1 },
    ];
    ok(
      String(renew({ v: 2, main: 12, hunts }).hunts.map(h => h.c)) === '7,1',
      '前に受けた黒騎士の討伐依頼は、果たしたことになる',
      hunts,
    );
    ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
  },
  /** デバッグの画面(確認用のワールドにだけ付く)で、物語の地点へ順に移る。part: 0=ヴォルガの手前まで 1=そのあと、前へ戻るまで */
  async debug(part) {
    await area('t', -24, -24, 24, 40);
    await area('s', -8, 200, 8, 224);
    await wait(20);
    const { POINTS, start } = await import('./debug.js'),
      { openMenu } = await import('./systems/menu.js'),
      { placeOf } = await import('./systems/warp.js'),
      p = await join('Debug'),
      W = WD(),
      r = () => P(p),
      list = POINTS.filter(o => !o.again && !o.run),
      cut = list.findIndex(o => o.dg === 'volcano'),
      spot = o => (typeof (o.to ?? 'town') === 'string' ? placeOf(o.to ?? 'town') : o.to),
      lit = () => LIGHT_IDS.filter(k => d0().getBlock(MD.beacons[k])?.typeId.includes(MD.beacons[k].glass)).length,
      book = () => p.getComponent('minecraft:inventory').container.getItem(8)?.typeId;
    let near = false;
    /** 画面から、地点 o へ移る */
    const jump = async (o, ...first) => {
      const l = spot(o);
      if (near) w.tickingAreaManager.removeTickingArea('p');
      await area('p', l.x - 30, l.z - 30, l.x + 30, l.z + 30);
      near = true;
      pf(/デバッグ/, ...first, /物語の地点/, new RegExp('^' + o.t), /強さも合わせて/);
      await openMenu(p);
      return until(() => !r().warping && hd(p.location, l) < 2, 200);
    };
    await begin(p);
    await wait(30);
    ok(!book(), '配布用のワールドでは、職業を選ぶまで手帳がない', book());
    start();
    ok(await until(() => book() === 'aster:notebook', 60), '確認用のワールドでは、はじめから手帳がある', book());
    for (const [i, o] of (+part ? list.slice(cut) : list.slice(0, cut)).entries()) {
      const l = spot(o),
        name = o.t.replace('\n', '・'),
        had = o.dg && DG[o.dg];
      r().invul = now() + 1e6;
      const there = await jump(o, ...(i ? [] : [/剣士/, /この力/]));
      r().invul = now() + 1e6;
      await wait(50);
      const d = r().d,
        q = p.location,
        sky = o.to === 'cape' || W.dawn ? null : o.dg === 'castle' || o.to === 'castle' ? NIGHT : TIMES[o.lit];
      ok(
        there && Math.abs(q.y - l.y) < 1.2 && hd(q, l) < 2 && d.main === o.main && !!objective(p).t,
        `「${name}」へ移れる`,
        [there, d.main, o.main, ...['x', 'y', 'z'].map(k => +(q[k] - l[k]).toFixed(1)), objective(p).t],
      );
      ok(
        lit() === o.lit && Object.keys(W.lights).length === o.lit && (sky === null || w.getTimeOfDay() === sky),
        '　星台の灯と空の明るさが、その地点の物になる',
        [lit(), o.lit, w.getTimeOfDay(), sky],
      );
      ok(d.cls === 'sword' && d.lv === o.fit[0] && d.wT === o.fit[1] && d.aP === o.fit[4] && !d.ap, '　強さもそろう', [
        d.lv,
        d.wT,
        d.wP,
        d.aT,
        d.aP,
        d.ap,
        d.sp,
        d.st,
        d.sk,
      ]);
      if (!had) continue;
      // ボスの手前からは、戦わずにボスの部屋へ入れて、ボスが現れる
      const R = had.R,
        room = R[o.main > STEP.ZEPHYR ? 5 : 4],
        type = o.main > STEP.ZEPHYR ? 'boss_nox' : o.dg === 'castle' ? 'boss_zephyr' : LIGHTS[o.dg].boss;
      ok(
        R.every((x, j) => ['boss', 'miniboss'].includes(x.kind) || had.open.has(j)),
        '　ボスの部屋まで、扉が開いている',
        [...had.open],
      );
      await area('b', room.x - 24, room.z - 24, room.x + 24, room.z + 24);
      await tp(p, room.arrive ?? { x: room.x, y: room.boss.y, z: room.z });
      ok(await until(() => had.boss?.type === type, 200), '　部屋へ入ると、ボスが現れる', had.boss?.type);
      w.tickingAreaManager.removeTickingArea('b');
    }
    const by = main => list.find(o => o.main === main),
      vis = visit(p);
    ok(!Object.values(DG).some(D => D.boss), '移ると、前の戦いは終わる');
    if (!+part) {
      await jump(by(STEP.SMITH));
      pf();
      await vis('smith');
      ok(r().d.main === STEP.FORGE, '移った先から、物語の続きを遊べる(ガンドに会う)', r().d.main);
    } else {
      ok(W.dawn && W.bridge && W.done.zephyr && W.done.sword && w.gameRules.doDayLightCycle, '物語のあとの世界になる');
      await jump(by(STEP.DAWN));
      await wait(40);
      ok(residents.get('elder').call === DAWN.elder, '夜明けの朝は、街の人が広場に集まっている');
      pf();
      await vis('elder');
      ok(r().d.main === STEP.FREE, '移った先から、物語の続きを遊べる(長老に知らせる)', r().d.main);
      // 結末の場面
      const o = POINTS.find(o => o.run);
      await jump(o);
      ok(await until(() => r().scene, 200), '結末の場面が始まる');
      r().skip = true;
      ok(
        await until(() => r().d.main === STEP.DAWN && !r().scene, 1200),
        '場面が終わると、夜明けの朝になる',
        r().d.main,
      );
      // 前の地点へ戻る
      await jump(by(STEP.FOREST));
      await wait(100);
      ok(
        !W.dawn && !W.bridge && !W.done.zephyr && !W.done.sword && !lit() && !r().d.flags.end && !cleared(r().d),
        '物語の前のほうへも戻れる',
        [W.dawn, W.bridge, W.done, lit()],
      );
      ok(w.getTimeOfDay() === TIMES[0] && !w.gameRules.doDayLightCycle, '空も、はじめの真夜中に戻る', w.getTimeOfDay());
    }
    ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
  },
  async replay() {
    await area('t', -24, -24, 24, 40);
    await wait(20);
    const { startReplay, adjustReplay, finishReplay, installReplay, watching, replayMenu } =
      await import('./debug_replay.js');
    const { default: records } = await import('./debug_records.js');
    const { openRecord, sample, EYE, WARP } = await import('./debug_timeline.js'),
      { camera, views } = await import('./debug_stage.js');
    /** 物 o の一部だけを、part に差し替える */
    const swap = (o, part) =>
      new Proxy(o, { get: (_, k) => part[k] ?? (typeof o[k] === 'function' ? o[k].bind(o) : o[k]) });
    /** 実際の画面は動かさずに、視点 view、時刻 t のカメラへの指示を調べる関数 */
    const lens = s => {
      let c;
      const q = { ...s, changed: false, seen: undefined, p: { camera: { setCamera: (_, v) => (c = v) } } };
      return (view, t) => {
        camera(Object.assign(q, { view, time: t }), sample(q.frames, t));
        return c;
      };
    };
    /** 「背後から」の目が、ブロックの中に入るか、本人の体で前が見えないほど近いコマ。見えない光源ブロックと、壁にはりつくヒカリゴケは数えない */
    const buried = s => {
      const see = lens(s);
      return s.frames
        .map(([t, [x, y, z]]) => {
          const at = see(0, t).location,
            far = d3(at, { x, y: y + EYE, z });
          // 本人の目の所からなら、体にさえぎられない。頭の真上からなら、体は画面の下のはしにしか入らない
          return far > 0.01 && far < 1.1 && at.y < y + EYE + 0.8 ? '体' : d0().getBlock(at)?.typeId;
        })
        .filter(t => !/^minecraft:(air$|light_block|glow_lichen)/.test(t));
    };
    /** 初めから終わりまで1ティックずつ見たときの、カメラの動き。[時刻, 回った角度, 動いたマス数, 間をつないだか] の一覧 */
    const glide = async (s, view) => {
      const list = [],
        see = lens(s);
      let was;
      for (let t = 0; t <= s.record.ticks; t++) {
        const { location: l, facingLocation: f, easeOptions } = see(view, t),
          look = unit(add(f, l, -1));
        if (was) list.push([t, (Math.asin(d3(look, was.look) / 2) * 360) / Math.PI, d3(l, was.l), !!easeOptions]);
        was = { l, look };
        // 長い戦いを一度に調べると、ゲームに止められる
        if (t % 400 === 399) await wait(1);
      }
      return list;
    };
    /** 記録の弾を1つずつ、次のコマまでの真ん中で見る。t 時刻  l 場所  on 次のコマまで飛んだか(敵を追う弾は、少し曲がる) */
    const flights = s =>
      s.frames.slice(0, -1).flatMap((a, i) => {
        const b = s.frames[i + 1],
          half = (b[0] - a[0]) / 2;
        return a[12].map(([x, y, z, , ...v]) => {
          const at = k => add({ x, y, z }, { x: v[0], y: v[1], z: v[2] }, k),
            far = Math.hypot(v[0], v[1], v[2]) * half * 2;
          return {
            t: a[0] + half,
            l: at(half),
            on: b[12].some(n => d3({ x: n[0], y: n[1], z: n[2] }, at(half * 2)) < 0.1 + far * 0.15),
          };
        });
      });
    /** 記録の全体を、止めたまま調べる */
    const survey = async s => {
      const { k, cls } = s.record;
      adjustReplay(s, s.view, s.speed, s.time, true);
      const bad = buried(s);
      ok(!bad.length, '「背後から」の目が、壁や本人の体でふさがらない', [
        k,
        bad.length + '/' + s.frames.length,
        [...new Set(bad)],
      ]);
      for (const view of [0, 1, 3]) {
        const moves = await glide(s, view),
          // ワープした所だけは、つながずに切りかえる
          rough = moves.filter(([, turn, far, eased]) => (eased ? turn > 30 || (view === 0 && far > 3) : far <= WARP));
        ok(!rough.length, views[view] + ': カメラの向きも位置も、飛ばずに動く', [
          k,
          cls,
          rough.length + '/' + moves.length,
          rough.slice(0, 3),
        ]);
      }
      // 近くで撃った弾はすぐ当たって消えるので、着くのは46〜96%。向きや速さがちがうと、多くても4%(36戦で測った)。
      // 弾が数個だけの戦いでは、割合が当てにならないので、比べない。古い記録には速さがない。npm test -- boss- で取り直す
      const shots = flights(s),
        flown = shots.filter(f => f.on).length;
      if (shots.length >= 50)
        ok(flown >= shots.length * 0.2, '記録にある弾の速さで進めると、次のコマの位置に着く', [
          k,
          cls,
          flown + '/' + shots.length,
        ]);
    };
    const { suspended } = await import('./core/util.js');
    const p = await join('Replay', MD.warps.town);
    await begin(p);
    await tp(p, MD.warps.town);
    setup(p, 'bow', 10, 3, 1, 2, 0);
    installReplay();
    const d = P(p).d,
      before = p.location,
      gold = d.gold,
      exp = d.exp,
      main = d.main,
      record = records[0],
      worn = () => p.getComponent('minecraft:equippable').getEquipment(mc.EquipmentSlot.Chest)?.typeId,
      held = i => p.getComponent('minecraft:inventory').container.getItem(i)?.typeId,
      seats = () => d0().getEntities({ type: 'aster:replay_seat' }).length,
      /** 遊び方・姿・持ち物・操作の制限。観戦の前と後で比べる */
      looks = () =>
        [
          p.getGameMode(),
          p.getEffect('invisibility') ? '透明' : '見える',
          p.getComponent('minecraft:riding') ? '座る' : '立つ',
          worn(),
          held(8),
          p.selectedSlotIndex,
          p.inputPermissions.isPermissionCategoryEnabled(mc.InputPermissionCategory.Dismount),
          seats(),
        ].join();
    p.selectedSlotIndex = 3;
    const plain = looks();
    ok(plain === 'Adventure,見える,立つ,aster:chest_2,aster:notebook,3,true,0', '観戦の前', plain);
    ok(record.ticks === 1032 && record.read().frames.length === 517, 'フェンリスの見本は撃破までの51.6秒');
    pf(/フェンリス/, /見本/);
    fill = () => [0, 2, 0];
    try {
      ok((await replayMenu(p)) === 'end', '手帳から観戦');
      fill = null;
      ok(!!(await until(() => watching()?.ready, 180)), '舞台を読み込む');
      const s = watching();
      if (!s) return;
      ok(suspended.has('dungeon') && !DG.snow.boss, '通常のボスを呼ばずに観戦');
      ok(!startReplay(p, record), '観戦を重ねない');
      await wait(8);
      const riding = () => s.seat?.getComponent('minecraft:rideable').getRiders()[0]?.id === p.id;
      const y = p.location.y;
      await wait(10);
      ok(
        riding() && p.getGameMode() === mc.GameMode.Adventure && p.location.y === y && y > s.room.boss.y + 3,
        '右クリックが届く遊び方のまま、見えない席で宙に浮く',
        [p.getGameMode(), y, p.location.y],
      );
      ok(
        !!p.getEffect('invisibility') && !worn() && held(8) === 'aster:replay_remote' && p.selectedSlotIndex === 8,
        '姿・よろい・手に持つ物が写らない',
        [worn(), held(8)],
      );
      // 右クリックは、向けた先がなければ「使う」、ブロックなら「触れる」で届く
      const floor = { x: Math.floor(s.room.boss.x), y: Math.floor(s.room.boss.y) - 1, z: Math.floor(s.room.boss.z) };
      for (const paused of [true, false]) {
        pf(paused ? /^一時停止$/ : /^再生$/);
        auto.log.length = 0;
        p.selectedSlotIndex = 2;
        // 床へは、席を下げて手が届くようにする
        if (!paused) s.seat.teleport(up(s.room.boss, 1));
        await wait(4);
        const did = paused ? p.useItemInSlot(8) : p.useItemInSlotOnBlock(8, floor);
        await wait(6);
        ok(
          auto.log.join() === '自動プレイ観戦' && s.paused === paused && !s.dialog,
          (paused ? '宙' : 'ブロック') + 'へ向けた右クリックで、操作の画面が開く',
          [did, auto.log, s.paused],
        );
      }
      pf();
      ok(s.actors.get('self')?.isValid && s.actors.get('boss')?.isValid, '両方の姿がある', [...s.actors.keys()]);
      await survey(s);
      /** 部屋の真ん中に blocks [x, y, z, 種類] を置き、本人が stand(コマ) の [x, z] に立つとき、30ティックめの「背後から」の目が、体から離れた空いた所にあるか */
      const free = (blocks, stand) => {
        const { x, y, z } = s.room.boss,
          o = { x: Math.floor(x), y, z: Math.floor(z) },
          put = blocks.map(([x, y, z, id]) => ({ b: d0().getBlock(add(o, { x, y, z })), id })),
          foot = i => add(o, { x: stand(i)[0], y: 0, z: stand(i)[1] }),
          frames = Array.from({ length: 30 }, (_, i) => {
            const { x, y, z } = foot(i);
            return s.frames[0].with(0, i * 2).with(1, [x, y, z, 0, 0]);
          }),
          was = put.map(({ b }) => b.typeId);
        for (const { b, id } of put) b.setType('minecraft:' + id);
        const eye = lens({ ...s, ...openRecord({ read: () => ({ frames, events: [] }) }), rooms: [] })(0, 30).location,
          block = d0().getBlock(eye).typeId;
        put.forEach(({ b }, i) => b.setType(was[i]));
        return was.every(t => t === 'minecraft:air') && block === 'minecraft:air' && d3(eye, up(foot(15), EYE)) > 1.1;
      };
      const pillar = (x, z) => [1, 2, 3].map(y => [x, y, z, 'stone']);
      // つたの代わりに、落ちないクモの巣を使う
      ok(
        free([[0, 1, 0, 'web'], [0, 2, 0, 'web'], ...pillar(0, -1)], () => [0.5, 0.5]),
        '「背後から」の目は、壁を背にして、目の高さから頭の上までつたが垂れていれば、その上へ逃げる',
      );
      ok(
        free([[0, 2, 0, 'stone'], ...pillar(2, 0)], i => (i < 15 ? [2.5, 1.05] : [0.5, 0.95])),
        '「背後から」の目は、壁ぎわから低い天井の下へ移ったら、真後ろへ下がる',
      );
      ok(
        free([[0, 1, 0, 'web'], [0, 2, -1, 'stone'], [0, 3, -1, 'stone'], ...pillar(0, -2)], () => [0.5, 0.05]),
        '「背後から」の目は、つたの中で、せり出した壁に背をつけていれば、頭の真上へ逃げる',
      );
      // 16ティックめに、本人が走りながら、一瞬でうしろを向く
      const shown = [],
        self = () => s.actors.get('self');
      s.p = swap(p, {
        camera: swap(p.camera, {
          setCamera: (id, c) => {
            shown.push({ t: s.time, c, l: self().location, yaw: self().getRotation().y });
            p.camera.setCamera(id, c);
          },
        }),
      });
      adjustReplay(s, 0, 1, 6, false);
      await until(() => s.time >= 36, 60, 1);
      s.p = p;
      ok(
        shown.length >= 30 &&
          shown.every(({ c: { easeOptions: e } }, i) =>
            i ? e?.easeTime >= 0.05 && e.easeType === mc.EasingType.Linear : !e,
          ),
        '時刻を飛ばした直後だけ、カメラをつながない。そのあとは、1ティックより長くかけて直線でつなぐ',
        shown.map(({ c }) => c.easeOptions?.easeTime ?? 0),
      );
      const mid = shown
          .slice(1, -1)
          .flatMap(({ t, l }, i) => (t % 2 ? [d3(l, add(shown[i].l, add(shown[i + 2].l, shown[i].l, -1), 0.5))] : [])),
        spin = shown.slice(1).map(({ yaw }, i) => Math.abs(((((yaw - shown[i].yaw) % 360) + 540) % 360) - 180));
      ok(mid.length > 10 && Math.max(...mid) < 0.01, '本人は、記録のコマとコマの間で、ちょうど真ん中にいる', mid);
      ok(Math.max(...spin) > 20 && Math.max(...spin) <= 60, '本人がふり向くときも、向きが飛ばない', spin);
      adjustReplay(s, 2, 0.5, 670, true);
      await wait(6);
      const kinds = Object.keys(SCENERY),
        stood = [...s.actors].filter(([k]) => k.startsWith('prop')).map(([, e]) => kinds[e.getProperty('aster:v')]);
      ok(
        s.time === 670 && s.active.length >= 5 && stood.join() === 'ice,ice,ice,ice',
        '吹雪の予兆と氷の柱4本で止まる',
        [s.time, s.active.length, stood],
      );
      const l = s.actors.get('self')?.location;
      ok(l && Math.hypot(l.x - 123.97, l.z + 184.4) < 0.15, '記録どおり氷柱の陰にいる', l);
      ok(s.active.filter(e => e[1] === 'effect' && e[3] === 'rune').length === 4, '吹雪で柱の陰に四つの光');
      adjustReplay(s, 1, 0.5, 48, false);
      await wait(8);
      ok(
        Math.abs(s.time - 52) <= 1 && !s.actors.has('self') && s.actors.has('boss'),
        '巻き戻し、一人称、半分の速さ',
        s.time,
      );
      adjustReplay(s, 3, 2, 100, false);
      await wait(8);
      ok(Math.abs(s.time - 116) <= 2 && !s.actors.has('boss') && s.actors.has('self'), 'ボスの目と倍速', s.time);
      adjustReplay(s, 4, 1, 400, false);
      await wait(6);
      ok(watching() === s && s.actors.has('boss') && riding() && seats() === 1, '自由視点');
      // シミュレートプレイヤーの操作は inputInfo に出ない。押しているキーを差し替えて、席の飛び方を確かめる
      const keys = {};
      s.p = swap(p, {
        inputInfo: {
          getMovementVector: () => ({ x: keys.x ?? 0, y: keys.y ?? 0 }),
          getButtonState: b => (keys[b] ? mc.ButtonState.Pressed : mc.ButtonState.Released),
        },
      });
      const fly = async (push, n) => {
          for (const k in keys) delete keys[k];
          const from = p.location;
          Object.assign(keys, push);
          await wait(n);
          const to = p.location;
          return { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
        },
        level = v => Math.abs(v.y) < 0.1,
        ahead = (v, deg) => {
          const a = ((p.getRotation().y + deg) * Math.PI) / 180;
          return (v.x * -Math.sin(a) + v.z * Math.cos(a)) / Math.hypot(v.x, v.z);
        };
      const go = await fly({ y: 1 }, 14),
        halt = await fly({}, 20),
        rest = await fly({}, 10),
        right = await fly({ x: -1 }, 14),
        rise = await fly({ Jump: 1 }, 10);
      ok(ahead(go, 0) > 0.99 && Math.hypot(go.x, go.z) > 4 && level(go), '自由に飛ぶ: 見ている向きへ進む', go);
      ok(Math.hypot(halt.x, halt.z) < 2 && !rest.x && !rest.y && !rest.z, '自由に飛ぶ: 手を離すと、その場で止まる', [
        halt,
        rest,
      ]);
      ok(ahead(right, 90) > 0.95 && level(right), '自由に飛ぶ: 右へ進む', right);
      ok(rise.y > 2, '自由に飛ぶ: ジャンプで上がる', rise);
      await fly({}, 20);
      ok(
        Math.abs(p.getHeadLocation().y - s.spot.y - 1.12) < 0.05,
        '自由に飛ぶ: 席から目までの高さ',
        p.getHeadLocation().y - s.spot.y,
      );
      const look = v => p.lookAtLocation(add(p.getHeadLocation(), v));
      look({ x: 0.01, y: -5, z: 0 });
      await wait(5);
      const sink = await fly({ y: 1 }, 60),
        eye = p.getHeadLocation();
      ok(sink.y < -3 && eye.y > s.room.boss.y && riding(), '自由に飛ぶ: 下を見て進むと下がり、床の上で止まる', [
        sink,
        eye.y,
        s.room.boss.y,
      ]);
      look({ x: 3, y: 0, z: -4 });
      await wait(5);
      await fly({ y: 1 }, 110);
      const seen = p.getHeadLocation();
      ok(
        hd(p.location, s.room.boss) <= 33.5 && d0().getBlock(seen)?.isAir && riding(),
        '自由に飛ぶ: 壁の中や、ほかの部屋へは行かない',
        [hd(p.location, s.room.boss), d0().getBlock(seen)?.typeId],
      );
      s.p = p;
      // 自由に飛んで溶岩に入ると、体に火がつく
      p.setOnFire(20, false);
      adjustReplay(s, 2, 2, 1028, false);
      await wait(4);
      const burning = () => !!p.getComponent('minecraft:onfire');
      ok(burning(), '観戦中に火がつく');
      await wait(46);
      ok(!watching() && !s.actors.size && !suspended.size, '最後まで再生し、個体と停止を片付ける');
      ok(
        looks() === plain && hd(p.location, before) < 1 && !P(p).scene,
        '上空視点で最後まで見ると、観戦前の場所・遊び方・姿・持ち物に戻る',
        looks(),
      );
      ok(!burning(), '観戦中についた火は、戻ると消える');
      for (const other of records.slice(1)) {
        const t = Math.floor(other.ticks / 2);
        if (!ok(startReplay(p, other, 2, 2, t), '戦闘記録を開く', [other.k, other.cls])) break;
        await until(() => watching()?.ready, 180);
        await wait(5);
        const q = watching();
        ok(q?.ready && q.actors.has('boss') && q.actors.has('self'), '両者を配置する', [other.k, other.cls, t]);
        if (q) await survey(q);
        if (q && other.clip) {
          const lamps = () => q.room.lamps.map((_, i) => q.actors.get('lamp' + i) ?? q.lamps[i]);
          const state = () =>
            lamps()
              .map((e, i) => (q.lamps[i] ? q.lit[i] : e?.getProperty('aster:lit')))
              .join('');
          const lit = q.room.lamps.map((_, i) => litOf('dl_' + i)).join('');
          ok(
            lamps().length === 4 &&
              lamps().every(
                (e, i) =>
                  e?.isValid && e.getProperty('aster:v') === DV.darklamp && d3(e.location, q.room.lamps[i]) < 0.1,
              ),
            '星の灯籠が四か所にある',
          );
          // 時刻を飛ばすと、現れた瞬間のコマを通らない。牙が出る前から続けて見る
          adjustReplay(q, 2, 1, 220, false);
          await until(() => q.time > 234, 40);
          const teeth = sample(q.frames, 234)[11].map(([id, v, , , , , len, size, wait]) => {
            const e = q.actors.get('prop' + id);
            return [[v, len, size, wait], ['v', 'len', 'size', 'wait'].map(k => e?.getProperty('aster:' + k))];
          });
          ok(
            teeth.length === 14 && teeth.every(([want, got]) => want.join() === got.join()),
            '続けて見ても、牙が14本とも記録どおりの種類と大きさで出る',
            teeth,
          );
          adjustReplay(q, 2, 0.25, 248, true);
          await wait(8);
          const warning = q.active.find(e => e[1] === 'dots' && e[3] === 'red');
          ok(
            warning?.[4].length === 81 &&
              q.drawn.has(warning) &&
              q.active.some(e => e[1] === 'alarm' && e[3] === '夜の牙'),
            '夜の牙の床の光と警告が途中からでも見える',
          );
          const tooth = [...q.actors.entries()].find(([key]) => key.startsWith('prop'))?.[1];
          const age = tooth?.getProperty('aster:age');
          await wait(8);
          ok(
            age > 0 && age < tooth.getProperty('aster:wait') * 4 && age === tooth.getProperty('aster:age'),
            '一時停止中は牙が飛び出さない',
          );
          for (const [time, expected] of [
            [350, '0000'],
            [370, '0100'],
            [620, '1111'],
            [350, '0000'],
          ]) {
            adjustReplay(q, 0, 1, time, true);
            await wait(5);
            ok(state() === expected && !q.active.includes(warning), '消灯・点灯・巻き戻し ' + expected, state());
          }
          // 弾が5つ飛んでいる所
          const shots = [],
            draw = fx.shot;
          fx.shot = (at, ...rest) => {
            shots.push({ t: q.time, at });
            draw(at, ...rest);
          };
          adjustReplay(q, 2, 1, 384, false);
          await until(() => q.time >= 400, 40, 1);
          fx.shot = draw;
          // 見本は、弾が床をすり抜けていた頃の記録なので、床の上の弾だけを見る
          const passed = flights(q).filter(f => f.on && f.t > 384 && f.t < 400 && f.l.y > q.room.boss.y),
            lost = passed.filter(f => !shots.some(o => o.t === f.t && d3(o.at, f.l) < 0.05));
          ok(passed.length > 20 && !lost.length, '弾は、記録のコマとコマの間でも、途中の場所に見える', [
            passed.length,
            lost.slice(0, 3),
          ]);
          const temp = lamps().filter(e => e?.typeId === 'aster:replay_lamp');
          finishReplay();
          await wait(3);
          ok(
            temp.every(e => !e.isValid) && lit === q.room.lamps.map((_, i) => litOf('dl_' + i)).join(''),
            '観戦の灯籠だけが消え、本編は変わらない',
          );
          continue;
        }
        if (q) {
          adjustReplay(q, 0, 1, Math.max(0, other.ticks - 20), false);
          await wait(8);
        }
        finishReplay();
        await wait(3);
      }
      ok(startReplay(p, record, 2, 1, 450), '再度開始');
      await wait(10);
    } finally {
      fill = null;
      finishReplay();
    }
    await wait(6);
    ok(
      looks() === plain && hd(p.location, before) < 1 && !p.getDynamicProperty('aster:replayReturn') && !P(p).scene,
      '途中終了でも、元の場所・遊び方・姿・持ち物へ戻る',
      [p.location, looks()],
    );
    ok(
      gold === d.gold && exp === d.exp && main === d.main && !DG.snow.beaten[4] && !DG.snow.boss,
      '所持金・経験値・物語・撃破は変わらない',
    );
  },
  /** 撮影を終えたとき、元の時刻と装備に戻る。記録に仮の装備は残さない */
  async photo() {
    await area('t', -24, -24, 24, 40);
    await wait(20);
    const { startPhoto, endPhoto, takingPhoto, frame, installPhotos } = await import('./debug_photo.js');
    const { suspended } = await import('./core/util.js');
    const p = await join('Photo', MD.warps.town);
    await begin(p);
    await tp(p, MD.warps.town);
    setup(p, 'bow', 10, 3, 1, 2, 0);
    installPhotos();
    const original = w.getAbsoluteTime(),
      slot = p.selectedSlotIndex,
      chest = () => p.getComponent('minecraft:equippable').getEquipment(mc.EquipmentSlot.Chest)?.typeId;
    const camera = frame(p, 1, 5, null);
    ok(hd(camera.location, p.location) > 4, '背後から見る');
    try {
      ok(startPhoto(p, { camera, fov: 60, time: 3, duration: 3, gear: true }), '撮影開始');
      await wait(4);
      ok(
        takingPhoto() && suspended.has('life') && suspended.has('particles') && w.getTimeOfDay() === 6000,
        '時刻と日課を止める',
      );
      ok(chest() === 'aster:chest_1' && P(p).d.aT === 2 && P(p).d.wT === 3, '最初の装備の見た目と実際の記録を分ける');
    } finally {
      endPhoto();
    }
    ok(
      !takingPhoto() &&
        !suspended.size &&
        w.getAbsoluteTime() === original &&
        chest() === 'aster:chest_2' &&
        p.selectedSlotIndex === slot,
      '撮影前の状態に戻す',
    );
    startPhoto(p, { camera, fov: 70, duration: 1, particles: true });
    await wait(26);
    ok(!takingPhoto() && !suspended.size, '時間で戻る');
    ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
  },
  /** デバッグの画面で、お金・強さ・持ち物・頼みごとなどを決める */
  async debugSet() {
    await area('t', -24, -24, 24, 40);
    await wait(20);
    const { start } = await import('./debug.js'),
      { openMenu } = await import('./systems/menu.js'),
      { hurtPlayer } = await import('./core/combat.js'),
      p = await join('Debug', MD.warps.town);
    await begin(p);
    await tp(p, MD.warps.town);
    setup(p, 'bow', 5, 1, 0, 1, 0);
    const r = P(p),
      d = r.d,
      f0 = auto.fn;
    let buttons = [];
    auto.fn = (q, s) => {
      buttons.push(...(s.buttons ?? []));
      return f0(q, s);
    };
    d.main = STEP.LIGHTS;
    /** 手帳を開いて、書かれた順にボタンを押す。v は、書きこむ値 */
    const press = async (l, v = null) => {
      fill = v && (() => v);
      buttons = [];
      pf(...l);
      await openMenu(p);
      fill = null;
      await wait(4);
    };
    await press([]);
    ok(!buttons.includes('デバッグ'), '配布用のワールドの手帳には、デバッグがない');
    await import('./debug_main.js'); // 確認用のワールドの入口。始める合図(worldLoad)はもう過ぎているので、下で始める
    start();
    await press([/デバッグ/]);
    ok(buttons.includes('デバッグ') && buttons.includes('お金と点'), '確認用のワールドの手帳から、デバッグを開ける');

    await press([/デバッグ/, /お金と点/], ['１２,３４５', '7', '99999']);
    ok(d.gold === 12345 && d.ap === 7 && d.sp === 999, 'お金と点を決められる。全角と「,」も読み、上限で止める', [
      d.gold,
      d.ap,
      d.sp,
    ]);
    await press([/デバッグ/, /お金と点/], ['たくさん', '1', '1']);
    ok(d.gold === 12345 && d.ap === 7, '数字でなければ、変えない', [d.gold, d.ap]);

    await press([/デバッグ/, /強さと装備/], [20, 3, 5, 2, 1, 1]);
    const eq = i => p.getComponent('minecraft:inventory').container.getItem(i)?.typeId,
      chest = () => p.getComponent('minecraft:equippable').getEquipment(mc.EquipmentSlot.Chest)?.typeId;
    ok(
      [d.lv, d.wT, d.wP, d.aT, d.aP].join() === '20,4,5,3,1' && eq(0) === 'aster:bow_4' && chest() === 'aster:chest_3',
      'レベルと装備を決めると、持ち物も変わる',
      [d.lv, d.wT, d.wP, d.aT, d.aP, eq(0), chest(), p.level],
    );
    ok(
      p.level === 20 &&
        !d.ap &&
        Object.values(d.st).reduce((a, b) => a + b) === 60 &&
        Object.values(d.sk).some(l => l > 1),
      '点は、レベルの分が割りふられる',
      [p.level, d.ap, d.sp, d.st, d.sk],
    );
    await press([/デバッグ/, /強さと装備/], [10, 1, 0, 1, 0, 2]);
    ok(d.lv === 10 && d.ap === 30 && !Object.keys(d.sk).length, '割りふらずに残すこともできる', [d.lv, d.ap, d.sp]);
    await press([/デバッグ/, /強さと装備/], [30, 4, 0, 4, 0, 0]);
    ok(d.lv === 30 && d.ap === 30, '点を変えないこともできる', [d.lv, d.ap]);

    await press([/デバッグ/, /素材/, /すべての素材/], ['50']);
    await press([/デバッグ/, /素材/, /狼の牙/], ['3']);
    ok(d.mats.fang === 3 && d.mats.night === 50 && d.mats.gel === 50, '素材の数を決められる', d.mats);
    await press([/デバッグ/, /道具/, /^上回復薬/], ['20']);
    const many = count(p, 'potion_m');
    await press([/デバッグ/, /道具/, /^上回復薬/], ['0']);
    ok(many === 20 && !count(p, 'potion_m'), '道具の数を決められる。0にもできる', [many, count(p, 'potion_m')]);
    await press([/デバッグ/, /道具/, /装飾品/]);
    ok(d.accOwn.length === Object.keys(ACCS).length, '装飾品をすべて手に入れられる', d.accOwn.length);

    // 戦い
    const at = MD.warps.town,
      golem = () => spawnFoe('lava_golem', { x: at.x + 3, y: at.y, z: at.z });
    let g = golem();
    ok(strike(p, g, 1) > 0 && alive(g), 'ふつうは、一撃では倒せない', foeR(g));
    await press([/デバッグ/, /戦い/, /相手の体力/], [25]);
    ok(Math.abs(foeR(g) - 0.25) < 0.01, '相手の体力を決められる', foeR(g));
    r.invul = 0;
    await press([/デバッグ/, /戦い/, /傷つかない/, /一撃で倒す/, /使い放題/]);
    await wait(20);
    r.d.mp = 1;
    r.cd.gale = now() + 999;
    r.mercy = 0;
    const hurt = hurtPlayer(p, g, 5);
    strike(p, g, 1);
    await wait(12);
    ok(!hurt && !alive(g), '「入」にすると、傷つかず、一撃で倒せる', [hurt, alive(g)]);
    ok(r.d.mp > 1 && !r.cd.gale, 'MPと待ち時間も、もとに戻る', [r.d.mp, r.cd]);
    await press([/デバッグ/, /戦い/, /傷つかない/, /一撃で倒す/, /使い放題/]);
    r.invul = 0;
    r.mercy = 0;
    full(p);
    g = golem();
    const again = hurtPlayer(p, g, 0.1);
    strike(p, g, 1);
    ok(again > 0 && alive(g), '「切」にすると、もとの戦いに戻る', [again, foeR(g)]);
    removeFoe(g);

    // 頼みごと: 押すたびに、次の段階へ進む
    const steps = [],
      turn = () => press([/デバッグ/, /^頼みごと/, /トト/]);
    for (let i = 0; i < 4; i++) {
      if (!i) d.mats.gel = 0;
      await turn();
      steps.push(subState(d, 'toto') + (happened('gift_toto') ? '+' : ''));
    }
    ok(steps.join() === 'active,ready,done+,open', '頼みごとの段階を進め、はじめに戻せる', steps);
    await press([/デバッグ/, /^頼みごと/, /すべて終える/]);
    ok(
      Object.keys(SUBS).every(k => d.sub[k] === 'done' && happened('gift_' + k)),
      '頼みごとを、すべて終えられる',
    );
    d.chests = [1, 2];
    await press([/デバッグ/, /宝箱/, /^星のかけら/]);
    await press([/デバッグ/, /宝箱/, /^宝箱/]);
    ok(d.stars.length === MD.stars.length && !d.chests.length, '星のかけらと宝箱の様子を決められる', [
      d.stars.length,
      d.chests,
    ]);
    await press([/デバッグ/, /街の時/, /休みどき/]);
    ok(phase() === 3, '街の時を決められる', phase());
    await press([/デバッグ/, /職業を変える/, /魔導士/, /この力/]);
    ok(d.cls === 'mage' && eq(0) === 'aster:staff_5' && !d.ap, '職業を変えられる', [d.cls, eq(0), d.ap]);
    ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
  },
  async town() {
    await area('t', -70, -70, 70, 70);
    await area('s', -8, 200, 8, 224);
    await wait(20);
    const p = await join('town', MD.warps.town);
    await begin(p);
    await tp(p, MD.warps.town);
    setup(p, 'sword', 5, 1, 0, 1, 0);
    P(p).d.main = STEP.LIGHTS;
    const vis = visit(p);
    const d = P(p).d;
    d.gold = 50000;
    for (const k of ['gel', 'fang', 'spore', 'wood', 'shell', 'sandgem']) d.mats[k] = 60;
    pf(/武器を鍛える/, /強化する/, /新しく作る/, /強化する/);
    await vis('smith');
    ok(d.wT === 2 && d.wP === 1, '武器の強化と製作', [d.wT, d.wP, Math.round(S(p).atk)]);
    pf(/防具を仕立てる/, /新しく作る/, /強化する/);
    await vis('armorer');
    ok(d.aT === 2 && d.aP === 1, '防具', [d.aT, d.aP]);
    pf(/買い物/, /^回復薬/, /^5個/);
    await vis('item');
    ok(count(p, 'potion_s') >= 5, '道具屋', count(p, 'potion_s'));
    pf(/ギルドの仕事/, /×\d+  /, /×\d+  /);
    await vis('guild');
    ok(d.hunts.length === 2, '討伐依頼を受ける', d.hunts);
    for (const h of d.hunts) h.c = h.n;
    pf(/ギルドの仕事/, /報告/, /報告/);
    await vis('guild');
    ok(d.hunts.length === 0 && d.gp >= 2, '討伐依頼の報告', [d.gp, d.rank]);
    pf(/泊まる/, /泊まる/);
    await vis('inn');
    const inn = entOf('n_inn')?.nameTag;
    ok(inn?.includes(OVER.灯火亭) && inn.endsWith('灯火亭の女将'), 'ハンナの名札に、宿の名前のフリガナがある', inn);
    await wait(40);
    ok(d.rest === 'town', '宿屋で復帰地点');
    pf(/頼みごと/, /引き受ける/);
    await vis('kid');
    ok(d.sub.toto !== undefined, 'サブクエスト受注', d.sub);
    await vis('kid');
    ok(d.sub.toto === 'done', 'サブクエスト達成', d.sub);
    for (const id of ['astro', 'library', 'farmer', 'oldman', ...WATCH.flat()]) {
      pf();
      await vis(id);
    }
    ok(!errors.length, 'ここまでスクリプトエラーなし', errors.slice(0, 3));
  },
  /** 被弾の前イベントの中で読めるHPが、ダメージの前か後かを実測する */
  async hpx() {
    await area('g', -24, 100, 24, 140);
    await area('t', -24, -24, 24, 40);
    await wait(20);
    const p = await join('hpx', MD.warps.town);
    await begin(p);
    await tp(p, { x: 0.5, y: d0().getTopmostBlock({ x: 0, z: 120 }).y + 1, z: 120.5 });
    setup(p, 'mage', 12, 2, 0, 2, 0);
    P(p).d.main = STEP.LIGHTS;
    const rec = [];
    const h = e => +e.getComponent('minecraft:health').currentValue.toFixed(3);
    w.beforeEvents.entityHurt.subscribe(ev =>
      rec.push([
        '前',
        now(),
        ev.hurtEntity.typeId.replace(/.*:/, ''),
        ev.damageSource.cause,
        'dmg',
        +ev.damage.toFixed(3),
        'HP',
        h(ev.hurtEntity),
        'cancel',
        ev.cancel,
      ]),
    );
    w.afterEvents.entityHurt.subscribe(ev =>
      rec.push([
        '後',
        now(),
        ev.hurtEntity.typeId.replace(/.*:/, ''),
        'dmg',
        +ev.damage.toFixed(3),
        'HP',
        h(ev.hurtEntity),
      ]),
    );
    const show = t => {
      log(t, rec.splice(0));
    };
    const src = { atk: 60, lv: 12, def: { box: [1, 1] } };
    const { hurtPlayer } = await import('./core/combat.js');
    const mv = () => {
      full(p);
      P(p).invul = 0;
      P(p).mercy = 0;
      P(p).ko = false;
    };
    for (const m of [1, 1.5]) {
      mv();
      await wait(24);
      const a = h(p);
      hurtPlayer(p, src, m);
      const b = h(p);
      await wait(1);
      log('技で被弾 倍率' + m, { 直前: a, 呼び出し直後: b, 次のtick: h(p) });
      show('  記録');
      await wait(24);
    }
    mv();
    await wait(24);
    {
      const a = h(p);
      p.applyDamage(3, { cause: /** @type {any} */ ('fall') });
      const b = h(p);
      await wait(1);
      log('落下', { 直前: a, 呼び出し直後: b, 次のtick: h(p) });
      show('  記録');
    }
    mv();
    await wait(24);
    const f = spawnFoe('goblin', add(p.location, { x: 0, y: 0, z: 1 }, 1.4), { field: true, atkMul: 3 });
    const tr = [];
    let last = h(p);
    for (let i = 0; i < 200 && tr.length < 3; i++) {
      await wait(1);
      if (!p.isValid) break;
      const c = h(p);
      if (c !== last) {
        tr.push([now(), last, c]);
        last = c;
      }
    }
    log('敵の通常攻撃 毎tickのHP', tr);
    show('  記録');
    if (alive(f)) {
      setFoeR(f, 1);
      const e = f.e;
      await wait(12);
      const a = h(e);
      strike(p, f, 1);
      const b = e.isValid ? h(e) : 0;
      await wait(1);
      log('敵への技', { 直前: a, 呼び出し直後: b, 次のtick: e.isValid ? h(e) : 0 });
      show('  記録');
      await wait(12);
      if (e.isValid) {
        const a2 = h(e);
        p.lookAtEntity(e);
        p.attackEntity(e);
        await wait(3);
        log('敵への近接', { 直前: a2, 後: e.isValid ? h(e) : 0 });
        show('  記録');
      }
    }
  },
  /** 旅人を訪ね、灯の泉からの見通しと同行までを確かめる */
  async seats() {
    const { TRAVELERS } = await import('./data/travelers.js'),
      { inRoom } = await import('./systems/place.js'),
      { start, POINTS } = await import('./debug.js'),
      { openMenu } = await import('./systems/menu.js'),
      { travelerView } = await import('./systems/travelers.js'),
      { DV } = await import('./systems/entities.js');
    await area('s', -8, 200, 8, 224);
    await area('t', -32, -32, 32, 32);
    const p = await join('Guide'),
      r = P(p);
    await begin(p);
    setup(p, 'sword', 8, 2, 2, 2, 2);
    start();
    for (const [key, a] of Object.entries(TRAVELERS)) {
      const { x, z } = a.loc,
        point = POINTS.find(
          o => o.dg === a.k && !o.run && (a.k !== 'castle' || o.main === (key === 'boss_nox' ? STEP.NOX : STEP.ZEPHYR)),
        );
      await area('seat', x - 32, z - 32, x + 32, z + 32);
      pf(/デバッグ/, /物語の地点/, new RegExp('^' + point.t), /旅人の灯火を見る/);
      await openMenu(p);
      const sid = 'spirit_' + key;
      ok(
        await until(() => !r.warping && r.dg === a.k && d3(p.location, point.to) < 2 && entOf(sid), 140),
        '手帳から旅人の手前へ ' + a.who,
      );
      if (['forest', 'desert', 'snow'].includes(a.k)) {
        const D = DG[a.k],
          room = D.R[D.restI],
          gate = D.m.gates.find(g => g.from === D.restI),
          dir = dirTo(room, gate),
          side = Math.abs((x - room.x) * dir.z - (z - room.z) * dir.x),
          edge = room.shape === 'cyl' ? room.r - hd(room, a.loc) : z - room.z0;
        ok(
          inRoom(room, a.loc) &&
            edge <= 2 &&
            side >= 2 &&
            side <= 4 &&
            hd(a.loc, gate) < hd(room, gate) &&
            clear(p.getHeadLocation(), up(a.loc, 1)),
          '泉から見える通路の入口脇 ' + a.who,
          [a.loc, side, edge],
        );
      }
      await tp(p, a.loc);
      const e = entOf(sid),
        v = travelerView(p, DG[a.k], key);
      ok(
        !v.hide &&
          v.v === DV[sid] &&
          e?.getProperty('aster:v') === v.v &&
          e.getProperty('aster:hide') === 1 &&
          r.ov[sid] === e.id + JSON.stringify(v) &&
          d3(p.location, a.loc) < 1,
        '旅人の姿と位置 ' + a.who,
        [v, DV[sid], e?.getProperty('aster:v'), e?.getProperty('aster:hide'), p.location, e?.location, r.ov?.[sid]],
      );
      if (e) {
        r.tT = -100;
        pf(/つぎへ/i, /一緒に/);
        touch(p, e);
        await until(() => !r.ui, 80);
        ok(
          r.flame === key && !r.aid && read.some(t => t.includes(a.yes.split('\n')[0])),
          '同行を約束 ' + a.who,
          read.slice(-2),
        );
      }
      w.tickingAreaManager.removeTickingArea('seat');
      await wait(22);
    }
  },
  async travelers() {
    const { TRAVELERS } = await import('./data/travelers.js'),
      { progress, travelerView, withZephyr, uphold } = await import('./systems/travelers.js'),
      { derive } = await import('./core/stats.js'),
      { hurtPlayer, calc, FATAL } = await import('./core/combat.js'),
      { DV } = await import('./systems/entities.js'),
      { openUp } = await import('./systems/dungeon.js'),
      D = DG.forest,
      key = 'boss_granbel',
      seat = TRAVELERS[key].loc,
      center = { ...D.R[4].boss, x: D.R[4].x, z: D.R[4].z };
    await area('f', -215, -143, -125, -89);
    await area('c', -27, -397, 27, -335);
    await area('cape', -12, -242, 12, -196);
    await area('s', -8, 200, 8, 224);
    await area('t', -32, -32, 32, 32);
    const p = await join('Light'),
      r = P(p),
      d = r.d;
    await begin(p);
    setup(p, 'sword', 8, 2, 2, 2, 2);
    d.main = STEP.FOREST;
    d.rest = 'd_forest';
    openUp(D);
    const walk = async (k, choice) => {
      await tp(p, TRAVELERS[k].loc);
      syncEntities(true);
      const e = entOf('spirit_' + k);
      if (!ok(!!e, '旅人が現れる ' + k, p.location)) return;
      pf(/つぎへ/i, choice);
      r.tT = -100;
      touch(p, e);
      await until(() => !r.ui, 80);
    };
    /** 同行している灯火は、倒れる傷を一度だけ支える。どの傷(mult)でも同じ */
    const upheld = async (D, mult) => {
      hpC(p).setCurrentValue(hpC(p).effectiveMax * 0.3);
      d.mp = 0;
      r.invul = r.mercy = 0;
      hurtPlayer(p, D.boss.f, mult);
      await wait(3);
      const back = [r.ko, hpR(p), d.mp / S(p).maxMp];
      hurtPlayer(p, D.boss.f, FATAL);
      await wait(3);
      ok(!back[0] && back[1] > 0.99 && back[2] > 0.99, '倒れる傷を受けても、HPとMPが全回復して立ち上がる', back);
      ok(!r.ko && hpR(p) > 0.99, '立ち上がったすぐあとは、傷つかない', [r.ko, hpR(p)]);
    };
    const lose = async (D, at, aided) => {
      await tp(p, at);
      if (!ok(await until(() => D.boss && !D.boss.scene, 210), 'ボスとの戦いが始まる')) return;
      if (aided) await upheld(D, 999);
      r.invul = r.mercy = 0;
      hurtPlayer(p, D.boss.f, 999);
      ok(await until(() => r.ko, 30), 'ボスの一撃で倒れる');
      ok(await until(() => !D.boss && !r.ko, 150), '泉に戻り、戦いが終わる');
      await wait(45);
    };
    for (let n = 1; n <= 3; n++) {
      await lose(D, center);
      const stored = JSON.parse(String(p.getDynamicProperty('aster:data')));
      ok(progress(stored, key) === n, '敗北を本人に記録 ' + n, stored.flags);
      const view = () => travelerView(p, D, key);
      if (n === 1) ok(view().hide, '1回目は光だけ');
      if (n === 2) {
        ok(!view().hide, '2回目は遠くに人影');
        await tp(p, seat);
        ok(view().hide && !r.flame, '近づくと影が消える');
      }
    }
    await walk(key, /一人で/);
    ok(!r.flame && read.some(t => t.includes('気が変わったら')), '同行を断れる');
    D.rematch = true;
    ok(travelerView(p, D, key).hide, '追憶には旅人が出ない');
    D.rematch = false;
    await walk(key, /一緒に/);
    ok(r.flame === key && !r.aid, '扉の外ではまだ効果なし');
    await lose(D, center, true);
    ok(!r.aid && !r.flame && progress(d, key) === 3, '支えられるのは一度だけ。敗れても誘い直せる');
    const q = await join('Solo');
    await begin(q);
    setup(q, 'sword', 8, 2, 2, 2, 2);
    await tp(q, seat);
    ok(travelerView(q, D, key).hide && !progress(P(q).d, key), '仲間には見えない');
    await walk(key, /一緒に/);
    const normal = S(p);
    await tp(p, center);
    await tp(q, center);
    const f = D.boss.f;
    ok(
      r.aid &&
        S(p).maxHp === Math.round(normal.maxHp * 1.5) &&
        S(p).mpr === normal.mpr * 2 &&
        !P(q).aid &&
        S(q).maxHp === normal.maxHp,
      '本人だけHP・MP回復量が増える',
    );
    const deal = u => calc(u, f, 10, { crit: -1 }).d;
    ok(deal(p) > deal(q) * 1.2, '与ダメージが上がる');
    for (const u of [p, q]) P(u).invul = P(u).mercy = 0;
    const hit = u => hurtPlayer(u, f, 1);
    ok(hit(p) < hit(q) * 0.5 && r.mercy - P(q).mercy === 10, '被ダメージが半分より少なくなり、無敵時間がのびる');
    ok(!uphold(q) && !P(q).ko, '同行していない人は、支えられない');
    const finish = async D => {
      await until(() => D.boss && !D.boss.scene, 240);
      const f = D.boss.f;
      f.invul = false;
      setFoeR(f, 0.001);
      strike(p, f, 999);
    };
    await finish(D);
    await until(() => D.beaten[4], 150);
    // ボスの経験値でレベルが上がるため、勝った時点の通常の能力と比べる。
    const after = derive(d);
    ok(
      d.lv > 8 &&
        !r.aid &&
        !r.flame &&
        S(p).maxHp === after.maxHp &&
        S(p).mpr === after.mpr &&
        S(q).maxHp === S(p).maxHp &&
        d.exp === P(q).d.exp,
      '勝ったら強化が解け、同じ経験値でレベルが上がる',
      [d.lv, normal.maxHp, after.maxHp, S(p).maxHp],
    );
    ok(await until(() => entOf('farewell_' + key), 80), '別れの姿が現れる');
    ok(await until(() => !entOf('farewell_' + key), 110), '別れたあと消える');
    ok(travelerView(p, D, key).v === DV.white_flower && travelerView(q, D, key).hide, '同行した人にだけ白い花が残る');
    const C = DG.castle,
      N = 'boss_nox',
      pos = C.R[5].arrive;
    d.main = STEP.NOX;
    d.rest = 'd_castle';
    openUp(C, true);
    d.flags.spirit_boss_nox = 2;
    await tp(p, pos);
    await finish(C);
    ok(await until(() => C.boss?.type === 'boss_nox2', 150), 'ノクスが真体に変わる');
    await lose(C, pos);
    ok(progress(d, N) === 3, '真体に敗れても同じノクスに数える');
    await walk(N, /夜を終わらせよう/);
    await tp(p, pos);
    ok(r.aid && r.flame === N, 'ゼフィルの灯が宿る');
    await until(() => C.boss && !C.boss.scene, 240);
    await upheld(C, FATAL);
    await finish(C);
    await until(() => C.boss?.type === 'boss_nox2', 150);
    ok(r.aid && r.flame === N && !uphold(p), '真体にも同行が続く。支えられるのは、2つの姿を通して一度だけ');
    await finish(C);
    await until(() => C.beaten[5], 160);
    ok(withZephyr(d) && !r.aid && !withZephyr(P(q).d), 'ゼフィルと夜を明かした人だけを記録');
    ok(await until(() => d.main === STEP.DAWN && !r.scene, 820), 'ゼフィルと鐘を聞いて街に帰る');
    await visit(p)('elder');
    ok(
      d.main === STEP.FREE &&
        read.some(t => t.includes('あやつも、この朝を見たのじゃな')) &&
        read.some(t => t.includes('ふたりで守るもの')),
      'セイランが約束と、共に見た朝を語る',
    );
    await tp(p, MD.sword);
    if (ok(await until(() => entOf('sword'), 180), '朝日の当たる所に剣が現れる')) {
      touch(p, entOf('sword'));
      await until(() => !r.ui, 50);
      ok(
        read.some(t => plain(t).includes('星灯よ、永遠なれ')),
        '剣の銘を読める',
      );
    }
  },
  async party() {
    const M = MD.dungeons.forest,
      D = DG.forest,
      R = M.rooms,
      B = R[4].boss;
    await area('d', B.x - 28, B.z - 28, R[3].x + 20, R[3].z + 20);
    await area('t', -24, -24, 24, 40);
    await area('s', -8, 200, 8, 224);
    await wait(20);
    const ps = [];
    for (const [n, cls] of [
      ['Aoi', 'sword'],
      ['Sora', 'bow'],
      ['Yuu', 'mage'],
    ]) {
      const p = await join(n, MD.warps.town);
      await begin(p);
      await tp(p, MD.warps.town);
      setup(p, cls, 7, 2, 4, 2, 2);
      P(p).d.main = STEP.LIGHTS;
      give(p, 'potion_s', 14);
      P(p).d.rest = 'd_forest';
      ps.push(p);
    }
    ok(
      ps.every(p => P(p).d.cls),
      '3人が同時に参加',
      ps.map(p => P(p).d.cls),
    );
    D.dirty = true;
    for (const q of [0, 1, 2, 3]) D.open.add(q);
    const at = i => add(B, rotY({ x: 0, z: 1 }, i * 40 - 40), 9);
    for (const [i, p] of ps.entries()) await tp(p, at(i));
    await until(() => D.boss, 200);
    await until(() => !D.boss?.scene, 400);
    await wait(12);
    const f = D.boss.f,
      t1 = now();
    ok(Math.abs(f.maxHp / BOSSES.boss_granbel.maxHp - 2.2) < 0.01, '人数に応じてボスの体力が増える', f.maxHp);
    const dead = ps.map(p => P(p).d.dead);
    while (!D.beaten[4] && now() - t1 < 20 * 70 && foeR(f) > 0.12) {
      for (const p of ps) bot(p, { range: 60 });
      await wait(2);
    }
    log('  3人での戦い', {
      sec: (now() - t1) / 20,
      残り: +foeR(f).toFixed(2),
      倒れた回数: ps.map((p, i) => P(p).d.dead - dead[i]),
      薬: ps.map(p => P(p).B?.pot),
    });
    await until(() => !ps.some(p => P(p).ko), 200);
    const y = ps[2];
    f.by.add(y.id);
    P(y).invul = 0;
    P(y).mercy = 0;
    const { hurtPlayer } = await import('./core/combat.js');
    hurtPlayer(y, f, 99);
    await until(() => P(y).ko, 40);
    ok(P(y).ko, '1人が倒れる');
    const w0 = ps.map(p => P(p).d.mats.wood ?? 0),
      g0 = ps.map(p => P(p).d.lv * 1e6 + P(p).d.exp);
    if (alive(f)) {
      setFoeR(f, 0.002);
      f.mod = 1;
      f.invul = false;
      strike(ps[1], f, 5);
    }
    await until(() => D.beaten[4], 300);
    await wait(10);
    ok(
      ps.every((p, i) => (P(p).d.mats.wood ?? 0) >= w0[i] + 4),
      '倒れていた人もふくめ全員に素材',
      ps.map(p => P(p).d.mats.wood),
    );
    ok(
      ps.every((p, i) => P(p).d.lv * 1e6 + P(p).d.exp > g0[i]),
      '全員に経験値',
      ps.map(p => [P(p).d.lv, P(p).d.exp]),
    );
    ok(await until(() => entOf('lamp_forest'), 200), '星灯が出る');
    await until(() => !P(y).ko, 200);
    await wait(20);
    ok(
      D.m.gates.filter(g => g.from === 3).every(g => g.s === true),
      '倒れた人がボスの間へ戻れる(扉が開く)',
    );
    for (const [i, p] of ps.entries()) {
      await tp(p, add(entOf('lamp_forest').location, { x: 1, y: 0, z: 0 }, 1 + i));
      touch(p, entOf('lamp_forest'));
      await wait(6);
    }
    ok(
      ps.every(p => P(p).d.clear.forest),
      '全員が星灯を取りもどす',
      ps.map(p => P(p).d.clear),
    );
    ps[0].disconnect?.();
    await wait(20);
    for (let i = 0; i < 20; i++) {
      for (const p of ps.slice(1)) if (p.isValid) bot(p);
      await wait(2);
    }
    ok(!errors.length, '途中で1人が抜けてもエラーなし', errors.slice(0, 2));
  },
  /** ボスの間の扉: 中からは出られず、外からは入れる。扉ぎわに立ち続けてもボスが消えない */
  async door(k = 'forest') {
    const M = MD.dungeons[k],
      D = DG[k],
      R = M.rooms,
      B = R[4].boss,
      g = M.gates.find(g => g.in),
      xs = [B.x, R[3].x, g.x, R[1].x],
      zs = [B.z, R[3].z, g.z, R[1].z];
    const { within } = await import('./systems/place.js'),
      { hurtPlayer } = await import('./core/combat.js');
    await area('d', Math.min(...xs) - 26, Math.min(...zs) - 26, Math.max(...xs) + 26, Math.max(...zs) + 26);
    await area('t', -24, -24, 24, 40);
    await area('s', -8, 200, 8, 224);
    await wait(20);
    const ps = [];
    for (const [n, cls] of [
      ['Aoi', 'bow'],
      ['Sora', 'bow'],
      ['Yuu', 'mage'],
    ]) {
      const p = await join(n, MD.warps.town);
      await begin(p);
      await tp(p, MD.warps.town);
      setup(p, cls, 28, 5, 8, 5, 7);
      P(p).d.main = k === 'castle' ? STEP.ZEPHYR : STEP.LIGHTS;
      P(p).d.rest = 'd_' + k;
      if (k !== 'castle' && !P(p).d.warps.includes('d_' + k)) P(p).d.warps.push('d_' + k);
      ps.push(p);
    }
    const mortal = new Set(),
      id = sys.runInterval(() => {
        for (const p of ps) if (p.isValid && !mortal.has(p)) P(p).invul = now() + 40;
      }, 5);
    const blk = l => d0().getBlock(l),
      air = b =>
        b && (b.isAir || /light_block|vines|carpet|fern|roots|_mushroom$|snow_layer|lichen|grass/.test(b.typeId));
    /* 通り抜けられる飾りもふくむ */ const foot = (x, z, y0) => {
      for (let y = y0 - 3; y < y0 + 9; y++)
        if (!air(blk({ x, y: y - 1, z })) && air(blk({ x, y, z })) && air(blk({ x, y: y + 1, z }))) return y;
      return y0;
    };
    const q = p => {
      const l = p.location;
      return (l.x - g.x) * g.dx + (l.z - g.z) * g.dz;
    };
    const at = (d, s = 0) => {
      const x = g.x + g.dx * d - g.dz * s,
        z = g.z + g.dz * d + g.dx * s;
      return { x, y: foot(x, z, d > 0 ? B.y : g.y), z };
    };
    const shut = () => g.cells.filter(([x, y, z]) => blk({ x, y, z })?.typeId === 'aster:seal').length;
    const inn = p => within(k, 4, p.location, 0) && q(p) > 0,
      free = p => {
        const l = p.location;
        return air(blk({ x: l.x, y: l.y + 0.1, z: l.z })) && air(blk({ x: l.x, y: l.y + 1.1, z: l.z }));
      };
    await tp(ps[0], R[3].rest ?? at(-9));
    await wait(20);
    ok(shut() === g.cells.length, '灯の泉に触れるまで扉は閉じている', [shut(), g.cells.length]);
    D.dirty = true;
    for (const i of [0, 1, 2, 3]) D.open.add(i);
    await until(() => shut() === 0, 100);
    ok(shut() === 0, '触れたあとは開く', shut());
    await tp(ps[1], at(-1.2));
    await tp(ps[2], at(-6));
    await tp(ps[0], at(7));
    await until(() => D.boss, 200);
    const b0 = D.boss;
    await wait(12);
    ok(b0 && shut() === g.cells.length, '戦いが始まると扉が閉じる', [shut(), g.cells.length]);
    ok(inn(ps[1]) && free(ps[1]), '戸口にいた2人目は中に入る', [+q(ps[1]).toFixed(1), ps[1].location]);
    ok(!inn(ps[2]), '離れている3人目は、勝手に引き込まれない', +q(ps[2]).toFixed(1));
    ps[2].moveToLocation(at(-1), { speed: 1 });
    ok((await until(() => inn(ps[2]), 160)) && free(ps[2]), '扉まで歩いた3人目が入れる', [
      +q(ps[2]).toFixed(1),
      ps[2].location,
    ]);
    await until(() => !D.boss?.scene, 300);
    ok(Math.abs(b0.f.maxHp / BOSSES[b0.type].maxHp - 2.2) < 0.01 && b0.f.n === 3, '体力は3人分になる', [
      b0.f.n,
      b0.f.maxHp,
    ]);
    for (const [i, p] of ps.entries()) await tp(p, at(1.9, i - 1));
    let far = 0,
      out = 0;
    for (let i = 0; i < 80; i++) {
      for (const p of ps) {
        if (i % 5 === 0) p.moveToLocation(at(-4), { speed: 1 });
        const v = q(p);
        if (v <= 0) out++;
        far = Math.max(far, v);
      }
      await wait(2);
    }
    ok(D.boss === b0 && alive(b0.f), '扉ぎわに8秒立っても、ボスは消えない', { 形態: D.boss?.type });
    ok(
      !out,
      '中から扉の外へは出られない',
      ps.map(p => +q(p).toFixed(1)),
    );
    ok(far < 3.1, '扉ぎわの人を、何度も引き戻さない', +far.toFixed(1));
    for (const p of ps) p.stopMoving();
    const y = ps[1];
    mortal.add(y);
    P(y).invul = 0;
    P(y).mercy = 0;
    hurtPlayer(y, b0.f, 99);
    await until(() => P(y).ko, 40);
    ok(P(y).ko, '1人が倒れる');
    await until(() => !P(y).ko, 300);
    await wait(20);
    mortal.delete(y);
    ok(!inn(y), '復帰地点へ戻る', y.location);
    await tp(y, at(-6));
    y.moveToLocation(at(-1), { speed: 1 });
    ok((await until(() => inn(y), 160)) && D.boss === b0, '倒れて戻った人が、戦いに戻れる', +q(y).toFixed(1));
    for (const p of ps) await tp(p, MD.warps.town);
    ok(await until(() => !D.boss, 300), '全員が離れると、ボスは仕切り直しになる');
    await tp(ps[0], at(-6));
    await wait(30);
    ok(shut() === 0, 'そのあと扉が開く', shut());
    await tp(ps[0], at(7));
    ok(
      (await until(() => D.boss && D.boss !== b0, 200)) && foeR(D.boss.f) > 0.99 && D.boss.f.n === 1,
      'もう一度入ると、最初から戦える',
      [D.boss?.f.n, D.boss && foeR(D.boss.f)],
    );
    if (k === 'castle') {
      const { hazard } = await import('./core/combat.js'),
        p = ps[0];
      await until(() => !D.boss?.scene, 300);
      const hit = async l => {
        await tp(p, l);
        mortal.add(p);
        P(p).invul = 0;
        P(p).mercy = 0;
        const c = hpR(p),
          y = p.location.y;
        hazard(D.boss.f, { k: 'circle', l: { x: l.x, y: B.y, z: l.z }, r: 2 }, 2, 0.2, { kb: 0 });
        await wait(5);
        const r = [+(y - B.y).toFixed(2), hpR(p) < c];
        mortal.delete(p);
        full(p);
        return r;
      };
      const r1 = await hit({ x: 2.5, y: 104.6, z: -390.5 }),
        r2 = await hit({ x: 0.5, y: 104, z: -390.5 });
      ok(r1[1] && +r1[0] > 3.4 && r2[1], '玉座の灯籠の上に逃げても、床の攻撃が当たる', { 灯籠の上: r1, 台座の上: r2 });
    }
    sys.clearRun(id);
    ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
  },
  /** ワールドを開き直しても、進行が残り、住人や敵が重複しないか(2回続けて起動する) */
  async reload() {
    const n = Number(w.getDynamicProperty('t:run') ?? 0) + 1;
    w.setDynamicProperty('t:run', n);
    const G = MD.dungeons.forest.gates,
      seal = () =>
        G.map(
          g =>
            g.cells.filter(([x, y, z]) => d0().getBlock({ x, y, z })?.typeId === 'aster:seal').length +
            '/' +
            g.cells.length,
        );
    const F = MD.dungeons.forest;
    await area('t', -70, -70, 70, 70);
    await area('d', -216, -190, -112, -92);
    await area('c', -20, -290, 20, -205);
    await wait(30);
    const cnt = () => {
      const o = {},
        orphan = [];
      for (const e of d0().getEntities()) {
        if (!e.typeId.startsWith('aster:')) continue;
        const sid = e.getDynamicProperty('sid');
        if (sid) o[sid] = (o[sid] ?? 0) + 1;
        else if (!foes.has(e.id)) orphan.push(e.typeId);
      }
      return {
        住人: Object.keys(o).filter(k => k.startsWith('n_')).length,
        重複: Object.entries(o).filter(([, v]) => v > 1),
        迷子: orphan,
      };
    };
    const br = () => {
      const [z, S0] = MD.bridge.steps[30];
      return d0().getBlock({ x: 0, y: Math.ceil(S0 / 2) - 1, z })?.typeId;
    };
    log(n + '回目の起動', { 灯: WD().lights, 橋: WD().bridge, 時刻: w.getTimeOfDay(), 橋のブロック: br() });
    const p = await join('Re' + n, MD.warps.town);
    await begin(p);
    await tp(p, MD.warps.town);
    setup(p, 'bow', 20, 4, 0, 4, 0);
    await wait(100);
    if (n === 1) {
      // 街の時と、頼みごとのしるし
      turnTo(1);
      mark('gift_rob');
      ok(await until(() => MD.turns.at.gift_rob.every(turned), 100), '頼みごとのしるしが、街に付く');
      P(p).d.main = STEP.CAPE;
      const W = WD();
      for (const k of ['forest', 'desert']) {
        W.lights[k] = 1;
      }
      const { wdirty } = await import('./core/store.js');
      wdirty();
      await tp(p, MD.cape);
      await until(() => W.bridge && !P(p).scene, 600);
      ok(br() === 'aster:bridge', '光の橋がかかる', br());
      await tp(p, F.entry);
      await wait(30);
      const D = DG.forest;
      D.dirty = true;
      for (const q of [0, 1, 2, 3]) D.open.add(q);
      await tp(p, { x: F.rooms[1].x, y: F.rooms[1].y0 + 1, z: F.rooms[1].z });
      await wait(60);
      log('扉(開けた状態)', seal());
      await tp(p, { x: 0.5, y: 70, z: -60.5 });
      for (let i = 0; i < 6; i++) spawnFoe('wolf', { x: -4 + i * 2, y: 73, z: -66 }, { field: true });
      await wait(20);
      log('残したまま終了する敵', foes.size, cnt());
      return;
    }
    ok(WD().lights.forest && WD().lights.desert && WD().bridge, 'ワールドの進行が残っている', WD());
    ok(phase() === 1, '街の時は、前の続きから始まる', PHASES[phase()].name);
    ok(happened('gift_rob') && MD.turns.at.gift_rob.every(turned), '頼みごとのしるしも残っている');
    ok(br() === 'aster:bridge', '光の橋が残っている', br());
    ok(w.getTimeOfDay() === TIMES[2], '空の明るさが進行どおり', w.getTimeOfDay());
    await tp(p, { x: 0.5, y: 70, z: -60.5 });
    await wait(60);
    let c = cnt();
    ok(!c.重複.length && !c.迷子.length, '住人の重複も、前回の敵の残りもない', c);
    await tp(p, F.entry);
    await wait(80);
    ok(
      seal().every(x => {
        const [a, b] = x.split('/');
        return a === b;
      }),
      '迷宮の扉は閉じた状態にもどる',
      seal(),
    );
    const b = MD.beacons.forest;
    await tp(p, MD.warps.town);
    await wait(60);
    ok(new RegExp(b.glass).test(d0().getBlock(b)?.typeId), '星台の灯が残っている', d0().getBlock(b)?.typeId);
    c = cnt();
    const home = [...residents.values()].filter(n => Math.abs(n.loc.x) < 64 && Math.abs(n.loc.z) < 64).map(n => n.id);
    ok(!c.重複.length && home.length >= 20 && home.every(id => entOf('n_' + id)), '街の住人がそろっている', [
      c,
      home.filter(id => !entOf('n_' + id)),
    ]);
  },
  /** 目立たない部品が実機どおり働くかを実測する */
  async check() {
    await area('t', -70, -70, 70, 70);
    await area('s', -8, 200, 8, 224);
    await area('f', -190, -170, -150, -130);
    await area('c', -20, -372, 20, -332);
    await area('g', -24, 100, 24, 140);
    await wait(20);
    const p = await join('check', MD.warps.town);
    await begin(p);
    await tp(p, MD.warps.town);
    setup(p, 'mage', 12, 2, 0, 2, 0);
    const d = P(p).d,
      r = P(p);
    d.main = STEP.LIGHTS;
    const D = d0();
    const lad = () => {
      const o = [];
      for (let x = -72; x < 72; x += 16)
        for (let z = -72; z < 72; z += 16)
          for (const q of D.getBlocks(
            new mc.BlockVolume({ x, y: 60, z }, { x: x + 15, y: 99, z: z + 15 }),
            { includeTypes: ['minecraft:ladder'] },
            true,
          ).getBlockLocationIterator())
            o.push({ ...q });
      return o;
    };
    const L = lad();
    let nud = 0;
    for (const l of L)
      for (const [a, b, c] of [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 0, 1],
        [0, 0, -1],
        [0, 1, 0],
        [0, -1, 0],
      ]) {
        const b0 = D.getBlock({ x: l.x + a, y: l.y + b, z: l.z + c });
        if (b0?.isAir) {
          b0.setType('minecraft:glass');
          b0.setType('minecraft:air');
          nud++;
        }
      }
    await wait(20);
    const L2 = lad();
    ok(L.length > 30 && L2.length === L.length, 'はしごは周りが更新されても外れない', {
      枚数: L.length,
      更新後: L2.length,
      刺激: nud,
    });
    {
      const c = L.filter(l => Math.hypot(l.x + 15, l.z + 46) < 7).sort((a, b) => a.y - b.y);
      const q = c[0];
      log('塔のはしご', c.length, q, c.at(-1));
    }
    const m = p.getComponent('minecraft:movement');
    const v0 = m.currentValue;
    d.accOwn = ['a_wind'];
    d.acc[0] = 'a_wind';
    refresh(p);
    await wait(50);
    const v1 = m.currentValue;
    d.acc[0] = null;
    refresh(p);
    await wait(50);
    ok(Math.abs(v1 / v0 - 1.1) < 0.02 && Math.abs(m.currentValue - v0) < 0.002, '疾風の羽飾りで速くなり、外すと戻る', [
      v0,
      v1,
      m.currentValue,
    ]);
    const fog = () => p.fogSettings.getStack().map((/** @type {any} */ f) => f.id ?? f.fogId ?? f.identifier ?? f);
    const f0 = fog();
    await tp(p, { x: -170, y: 78, z: -150 });
    await wait(50);
    const f1 = fog();
    const checkMp = async (elapsed, rate, label) => {
      r.combat = now() - elapsed;
      d.mp = 0;
      await until(() => d.mp > 0, 25);
      const expected = (0.9 + S(p).maxMp * rate) * S(p).mpr;
      ok(Math.abs(d.mp - expected) < 1e-6, label, [d.mp, expected]);
    };
    await checkMp(0, 0.005, '戦闘中のMP自然回復');
    await checkMp(101, 0.005, '戦闘終了から5秒を過ぎてもMPの自然回復量は変わらない');
    await tp(p, MD.warps.town);
    await checkMp(101, 0.1, '街ではMPの自然回復量が増える');
    {
      const keep = { lv: d.lv, exp: d.exp, ap: d.ap, sp: d.sp },
        at = lv => {
          d.lv = lv;
          d.exp = 0;
          return refresh(p);
        },
        a40 = at(40).atk;
      gainExp(p, need(40));
      ok(d.lv === 41 && S(p).atk > a40 && d.sp === keep.sp + 1, '40を越えても、レベルが上がって強くなる', [d.lv, a40]);
      gainExp(p, 1e8);
      ok(d.lv === LV_MAX && LV_MAX === 99, 'レベルは99で止まる', d.lv);
      Object.assign(d, keep);
      refresh(p);
    }
    full(p);
    await wait(50);
    const f2 = fog();
    ok(
      JSON.stringify(f0) !== JSON.stringify(f1) && JSON.stringify(f0) === JSON.stringify(f2),
      '霧は地方ごとに1つだけ入れかわる',
      [f0, f1, f2],
    );
    ok(
      /pale_garden/.test(D.getBiome({ x: 0, y: 101, z: -352 }).id),
      '常夜の城のバイオーム',
      ['0,-352', '-170,-150', '0,0'].map(s => {
        const [x, z] = s.split(',').map(Number);
        try {
          return D.getBiome({ x, y: 80, z }).id;
        } catch (e) {
          return String(e);
        }
      }),
    );
    {
      const { dungeonAt, roomAt } = await import('./systems/place.js');
      const out = [];
      for (const k of Object.keys(MD.dungeons))
        for (const c of MD.chests.filter(c => c.id.startsWith(k + '_d'))) {
          const i = roomAt(k, c),
            R = MD.dungeons[k].rooms[i];
          let gap = 0;
          if (R)
            for (let t = 0; t <= 1; t += 0.02)
              if (dungeonAt({ x: R.x + (c.x - R.x) * t, y: c.y, z: R.z + (c.z - R.z) * t }) !== k) gap++;
          if (dungeonAt(c) !== k || i < 0 || gap) out.push([c.id, dungeonAt(c), i, gap]);
        }
      ok(!out.length, '宝箱の小部屋も迷宮の中と判定される', out);
      const f = MD.chests.filter(c => /_f\d/.test(c.id) && dungeonAt(c));
      ok(
        !f.length,
        '野外の宝箱は迷宮の外',
        f.map(c => c.id),
      );
    }
    {
      const { join: rejoin } = await import('./systems/player.js');
      const d = P(p).d,
        m0 = d.main;
      // 塔の上に浮かんで、朝日を見ている途中
      p.setGameMode(mc.GameMode.Spectator);
      await tp(p, MD.sunrise.at[0]);
      d.flags.end = d.flags.aloft = 1;
      d.main = STEP.NOX;
      rejoin(p, true);
      await until(() => d.main === STEP.DAWN && hd(p.location, MD.warps.town) < 4, 200);
      ok(
        d.main === STEP.DAWN && d3(p.location, MD.warps.town) < 4,
        '結末の途中で抜けても、次に入ると街から続けられる',
        [d.main, d.rest, p.location],
      );
      ok(
        p.getGameMode() === mc.GameMode.Adventure && !d.flags.aloft,
        '塔の上に浮かんだままにならない',
        p.getGameMode(),
      );
      d.main = m0;
      delete d.flags.end;
      await wait(60);
    }
    for (const [type, want] of [
      ['black_knight', 1],
      ['wolf', 1],
      ['gargoyle', 1],
    ]) {
      const c = { x: 0.5, y: D.getTopmostBlock({ x: 0, z: 120 }).y + 1, z: 120.5 };
      await tp(p, c);
      S(p).maxHp = 1e7;
      const f = spawnFoe(type, { x: c.x, y: c.y + 0.5, z: c.z + 5 }, { field: true, atkMul: 0.01 });
      f.next = now() + 10;
      let last = null,
        mx = 0,
        tot = 0,
        n = 0;
      for (let i = 0; i < 260 && alive(f); i++) {
        await wait(1);
        if (!f.e.isValid) break;
        const l = f.e.location;
        if (last) {
          const k = Math.hypot(l.x - last.x, l.z - last.z);
          mx = Math.max(mx, k);
          if (k > 0.45) {
            tot += k;
            n++;
          }
        }
        last = { ...l };
      }
      ok(mx > 0.45, type + ' の突進で体が動く', { 最速: +mx.toFixed(2), 突進の移動: +tot.toFixed(1), tick: n });
      removeFoe(f);
      await wait(5);
    }
    {
      setup(p, 'sword', 12, 2, 0, 2, 0);
      const l = p.location,
        f = spawnFoe('goblin', { x: l.x, y: l.y, z: l.z + 12 }, { quiet: true, atkMul: 3 }),
        parry = async () => {
          p.useItemInSlot(0);
          await wait(2);
          return r.guard > now();
        },
        worn = [wounds(p, f)],
        held = await parry();
      worn.push(wounds(p, f));
      removeFoe(f);
      ok(held && Math.abs(worn[1] / worn[0] - 0.3) < 0.05, '剣士が受け流すと、受けるダメージは0.3倍になる', worn);
      await wait(24);
      const soon = await parry();
      await wait(26);
      ok(!soon && (await parry()), '次に受け流せるのは、2.5秒後');
    }
    {
      // 世界の検査(generator/walk.mjs)は、3段までなら、落ちても傷つかないものとして、道を調べている
      const c = MD.warps.town,
        fall = async h => {
          full(p);
          r.invul = 0;
          p.teleport({ x: c.x, y: c.y + h, z: c.z });
          let low = 1;
          for (let i = 0; i < 30; i++) {
            await wait(1);
            low = Math.min(low, hpR(p));
          }
          return +(1 - low).toFixed(3);
        },
        hurt = [await fall(3), await fall(5)];
      ok(!hurt[0] && hurt[1] > 0 && !r.ko, '3段の高さから落ちても、傷つかない。5段なら傷つく', hurt);
    }
    refresh(p);
    full(p);
  },
  async field() {
    await area('t', -70, -70, 70, 70);
    await area('s', -40, 96, 40, 240);
    {
      const c = MD.chests.find(c => c.id === 'plains_f0');
      await area('c', c.x - 16, c.z - 16, c.x + 16, c.z + 16);
    }
    await wait(20);
    const p = await join('field', MD.warps.town);
    await begin(p);
    await tp(p, MD.warps.town);
    setup(p, 'mage', 5, 1, 0, 1, 0);
    P(p).d.main = STEP.LIGHTS;
    const vis = visit(p);
    const d = P(p).d;
    await tp(p, { ...MD.warps.town });
    await until(() => entOf('w_town'), 200);
    touch(p, entOf('w_town'));
    await wait(5);
    ok(d.warps.includes('town'), '星門の記録');
    await tp(p, MD.warps.shrine);
    await until(() => entOf('w_shrine'), 200);
    touch(p, entOf('w_shrine'));
    await wait(12);
    pf(/灯の街/);
    touch(p, entOf('w_shrine'));
    await wait(40);
    ok(hd(p.location, MD.warps.town) < 4, '星門で街へ', p.location);
    await tp(p, { x: 0, y: 70, z: 150 });
    await wait(30);
    give(p, 'feather', 1);
    d.rest = 'town';
    ok(consume(p, 'feather'), '羽を使う');
    await wait(40);
    ok(hd(p.location, MD.warps.town) < 4, '帰還の羽');
    const ch = MD.chests.find(c => c.id === 'plains_f0');
    await tp(p, { x: ch.x + 1, y: ch.y, z: ch.z + 1 });
    await until(() => entOf('c_plains_f0'), 200);
    const g0 = d.gold;
    touch(p, entOf('c_plains_f0'));
    await wait(5);
    ok(d.gold > g0, '宝箱');
    {
      // 迷宮の宝箱は、置く数を減らしたぶん、お金と素材を多くしてある。道具は、表の割合で入っている
      const { openChest } = await import('./systems/entities.js');
      const bad = [],
        have = l => l.map(([k]) => count(p, k) + (d.box?.[k] ?? 0)),
        deep = MD.chests.filter(c => /_d\d$/.test(c.id)),
        real = Math.random;
      for (const [lucky, c] of /** @type {[boolean, typeof deep[0]][]} */ (
        [true, false].flatMap(x => deep.map(c => [x, c]))
      )) {
        d.chests = d.chests.filter(id => id !== c.id);
        const L = CHEST_LOOT[c.tier],
          g = d.gold,
          m = { ...d.mats },
          i = have(L.deep),
          a = CHEST_FIXED[c.id];
        Math.random = () => (lucky ? 0 : 0.999);
        try {
          openChest(p, c);
        } finally {
          Math.random = real;
        }
        // 前にもらった装飾品は、2つめから、お金に代わる
        const got = d.gold - g - (a && !lucky ? 400 : 0);
        if (
          got < L.gold[0] * c.n ||
          got > L.gold[1] * c.n ||
          L.mats.some(([k, n]) => (d.mats[k] ?? 0) - (m[k] ?? 0) !== Number(n) * c.n) ||
          have(L.deep).some((n, j) => n - i[j] !== (lucky || !L.deep[j][2] ? L.deep[j][1] : 0)) ||
          (a && !d.accOwn.includes(a))
        )
          bad.push([c.id, lucky, c.n, got, d.mats, i, have(L.deep), d.accOwn]);
      }
      ok(!bad.length, '迷宮の宝箱は、書いてある量の中身と装飾品が入っている。薬は、入っていないこともある', bad);
    }
    {
      // 薬は、レベルが上がっても同じ量だけ回復する
      const got = [];
      for (const lv of [5, 40])
        for (const [k, n] of [
          ['potion_s', ITEMS.potion_s.hp],
          ['bento', ITEMS.bento.hp],
        ]) {
          d.lv = lv;
          refresh(p);
          hpC(p).setCurrentValue(hpC(p).effectiveMax * 0.2);
          P(p).cd.item = 0;
          give(p, k, 1);
          const a = hp(p);
          consume(p, k);
          got.push(Math.abs(hp(p) - a - Number(n)) <= 1 ? 'ok' : [lv, k, a, hp(p)]);
        }
      ok(
        got.every(x => x === 'ok'),
        '薬の回復量は、割合ではなく、決まった数',
        got,
      );
      d.lv = 5;
      refresh(p);
      full(p);
      give(p, 'potion_s', 1);
      P(p).cd.item = 0;
      const n = count(p, 'potion_s');
      ok(n && !consume(p, 'potion_s') && count(p, 'potion_s') === n, 'HPが満タンなら、回復薬を使わない', n);
    }
    await tp(p, MD.stars[0]);
    await until(() => entOf('s_0'), 200);
    touch(p, entOf('s_0'));
    ok(d.stars.length === 1, '星のかけら');
    ok(
      P(p).pops?.some(x => x.t.includes(`星のかけら 1 / ${MD.stars.length}`)),
      '星のかけらの知らせは、中央の見出しではなくHPの上に出る',
      P(p).pops?.map(x => x.t),
    );
    await wait(5);
    await tp(p, { x: 0.5, y: 70, z: 120.5 });
    const f = spawnFoe('goblin', { x: 2.5, y: 70, z: 122.5 }, { field: true, atkMul: 60 });
    const D0 = d.dead;
    await until(() => d.dead > D0, 300);
    await wait(60);
    ok(d.dead > D0 && hd(p.location, MD.warps.town) < 5 && hpR(p) > 0.95, '力尽きると復帰地点へ', [
      d.dead,
      p.location,
      hpR(p),
    ]);
    const n0 = d.lv;
    gainExp(p, need(d.lv) + need(d.lv + 1));
    ok(d.lv === n0 + 2 && p.level === d.lv, 'レベルアップ', [d.lv, p.level]);
    for (let i = 0; i < 14; i++) await wait(20);
    save(p);
    log('保存サイズ', String(p.getDynamicProperty('aster:data')).length);
  },
  /** 弓は、引かないと放てない。引いた長さで、矢の強さが変わる */
  async pull() {
    await area('t', -24, -24, 24, 40);
    await area('s', -8, 200, 8, 224);
    await area('a', -62, 170, -30, 202);
    await wait(20);
    const p = await join('Yumi', MD.warps.town);
    await begin(p);
    const f = await dummy(p, 'bow', 20, -46, 186),
      r = P(p);
    /** act のあと、矢が飛んだ数と、的に与えたダメージ */
    const shot = async act => {
      const n = arrows.length;
      sweepField();
      setFoeR(f, 1);
      await act();
      await wait(16);
      return { n: arrows.length - n, d: f.maxHp - foeHp(f) };
    };
    /** n ティック引いて、離す */
    const hold = n =>
      shot(async () => {
        p.lookAtEntity(f.e);
        p.useItemInSlot(0);
        await wait(n);
        p.stopUsingItem();
      });
    const arrows = [],
      seen = probe.shot;
    probe.shot = o => {
      if (o.owner === p) arrows.push(o);
      seen?.(o);
    };
    p.lookAtEntity(f.e);
    const hit = await shot(() => p.attack());
    ok(!hit.n, '「攻撃」では、矢を放てない', hit);
    const tap = await hold(3);
    ok(!tap.n && !tap.d, 'すぐに離すと、放てない', tap);
    const full = await hold(22),
      want = S(p).atk;
    ok(full.n === 1 && full.d > want, 'いっぱいまで引いて離すと、強い矢を放つ', [full, want]);
    const half = await hold(10);
    ok(half.n === 1 && half.d > full.d * 0.3 && half.d < full.d * 0.55, '半分だけ引いた矢は、弱い', [half, full]);
    // 手前に、もう1体を重ねる
    const near = { x: f.e.location.x, z: f.e.location.z - 3 },
      g = spawnFoe('dark_crystal', { ...near, y: d0().getTopmostBlock(near).y + 1 }, { quiet: true });
    g.maxHp = 40000;
    await wait(6);
    const pair = async n => {
      setFoeR(g, 1);
      const { d } = await hold(n);
      return { 手前: g.maxHp - foeHp(g), うしろ: d };
    };
    const through = await pair(22),
      stopped = await pair(10);
    ok(
      Math.min(through.手前, through.うしろ) > want,
      'いっぱいまで引いた矢は、敵を貫いて、うしろの敵にも当たる',
      through,
    );
    ok(stopped.手前 > 0 && !stopped.うしろ, '引ききらない矢は、手前の敵で止まる', stopped);
    removeFoe(g);
    // 足を止めた敵に当てて、押し返した長さを測る
    const push = async n => {
      const at = { x: f.e.location.x, z: p.location.z + 4 },
        m = spawnFoe('goblin', { ...at, y: d0().getTopmostBlock(at).y + 1 }, { quiet: true });
      m.maxHp = 1e6;
      m.e.addEffect('slowness', 200, { amplifier: 9, showParticles: false });
      await wait(6);
      sweepField();
      // 足もとを狙うと、遅い矢は、手前の地面に当たることがある
      p.lookAtLocation(up(m.e.location, 0.8));
      p.useItemInSlot(0);
      await wait(n);
      sweepField();
      const from = { ...m.e.location };
      p.stopUsingItem();
      let most = 0;
      for (let i = 0; i < 16; i++) {
        await wait(1);
        most = Math.max(most, hd(m.e.location, from));
      }
      removeFoe(m);
      return +most.toFixed(2);
    };
    const pushed = [await push(22), await push(10)];
    ok(
      pushed[0] > 2 && pushed[1] > 0.5 && pushed[1] < pushed[0] * 0.75,
      '矢は敵を押し返す。いっぱいまで引くと、大きく押し返す',
      pushed,
    );
    const swap = await shot(async () => {
      p.useItemInSlot(0);
      await wait(22);
      p.selectedSlotIndex = 1;
      await wait(4);
      p.stopUsingItem();
      p.selectedSlotIndex = 0;
    });
    ok(!swap.n && !r.pull, '引いている間に枠を替えると、矢は出ない', swap);
    r.gale = now() + 100;
    const fast = await hold(13);
    r.gale = 0;
    ok(fast.n === 1 && fast.d > full.d * 0.85, '疾風の加護の間は、短い時間で引ききる', [fast, full]);
    const foe = spawnFoe('goblin', { x: p.location.x, y: p.location.y, z: p.location.z + 12 }, { quiet: true }),
      worn = [wounds(p, foe)];
    r.gale = now() + 9;
    worn.push(wounds(p, foe));
    r.gale = 0;
    removeFoe(foe);
    ok(Math.abs(worn[1] / worn[0] - 0.8) < 0.06, '疾風の加護の間は、受けるダメージが2割減る', worn);
    const gauge = async () => (await import('./core/hud.js')).hudText(p).split('\n')[0],
      off = await gauge();
    p.useItemInSlot(0);
    await wait(24);
    const on = await gauge();
    ok(off.length === on.length && off !== on, '画面の下に、引いた長さが出る', [off, on]);
    // 引いている間に、会話の画面が開いたときは、放たない
    r.ui = true;
    const n0 = arrows.length;
    p.stopUsingItem();
    await wait(2);
    r.ui = false;
    ok(arrows.length === n0 && !r.pull, '画面が開いている間は、放たない');
    // 手の届くブロックへ向けて使い、引きはじめの合図が届かないとき
    const l = p.location,
      wall = await shot(async () => {
        p.useItemInSlotOnBlock(
          0,
          { x: Math.floor(l.x), y: Math.floor(l.y) - 1, z: Math.floor(l.z) + 1 },
          mc.Direction.Up,
        );
        await wait(26);
      });
    ok(wall.n === 1, 'ブロックへ向けて使っても、引ききると矢が出る', wall);
    probe.shot = seen;
  },
  /** MPのめぐり。スキルを続けて使うと足りなくなり、すぐには戻らない */
  async mana() {
    const AT = { bow: [-46, 186], mage: [50, 98], sword: [-12, 142] };
    await area('t', -24, -24, 24, 40);
    await area('s', -8, 200, 8, 224);
    for (const [k, [x, z]] of Object.entries(AT)) await area(k, x - 16, z - 16, x + 16, z + 16);
    await wait(20);
    await Promise.all(
      Object.entries(AT).map(async ([cls, [x, z]]) => {
        const p = await join('M' + cls, MD.warps.town);
        await begin(p);
        const f = await dummy(p, cls, 20, x, z, cls === 'sword' ? 2 : 7),
          r = P(p),
          d = r.d,
          name = CLASSES[cls].name,
          ks = skillsOf(cls),
          most = S(p).maxMp,
          sum = ks.reduce((n, k) => n + SKILLS[k].mp, 0),
          perSec = mpRest(S(p), false);
        const look = () => {
          sweepField();
          p.lookAtEntity(f.e);
          setFoeR(f, 1);
        };
        // 1. 当てて戻るのは、剣士だけ
        const hitOnce = async () => {
          look();
          if (cls === 'sword') p.attackEntity(f.e);
          else strike(p, f, 1);
          await wait(2);
        };
        d.mp = 10;
        hpC(p).setCurrentValue(hpC(p).effectiveMax * 0.5);
        const mp0 = d.mp,
          hp0 = hpR(p);
        await hitOnce();
        if (cls === 'sword') ok(d.mp > mp0 + 1 && hpR(p) > hp0, '剣士は、斬るとMPとHPが戻る', [mp0, d.mp, hp0, hpR(p)]);
        else ok(d.mp - mp0 < perSec * 1.5 && hpR(p) - hp0 < 0.05, `${name}は、当ててもMPが戻らない`, [mp0, d.mp]);
        // 2. 魔導士の星弾
        if (cls === 'mage') {
          const cast1 = async () => {
            const a = d.mp;
            look();
            r.next = 0;
            star(p);
            const used = a - d.mp;
            await wait(14);
            return { used, dmg: f.maxHp - foeHp(f) };
          };
          S(p).crit = 0;
          d.mp = most;
          const strong = await cast1();
          d.mp = 0;
          const weak = await cast1();
          ok(strong.used === STAR_MP, '星弾は、1発ごとにMPを使う', strong);
          ok(!weak.used && weak.dmg > 0 && weak.dmg < strong.dmg * 0.5, 'MPがないときは、MPを使わない弱い星弾になる', [
            weak,
            strong,
          ]);
        }
        // 3. 威力のないスキルは、回復する量か、続く時間が伸びる
        for (const k of ks.filter(k => !SKILLS[k].pow)) {
          const gain = async lv => {
            d.sk[k] = lv;
            r.cd[k] = r.oath = r.gale = 0;
            d.mp = most;
            hpC(p).setCurrentValue(hpC(p).effectiveMax * 0.3);
            await wait(2);
            const a = hpR(p);
            cast(p, k);
            return [+(hpR(p) - a).toFixed(3), Math.max(r.oath, r.gale, now()) - now()];
          };
          const got = [await gain(1), await gain(5), await gain(SKILL_MAX)];
          ok(
            [0, 1].every(i => got[i + 1].some((v, j) => v > got[i][j] * 1.1)),
            `${SKILLS[k].name}は、段階を上げると、効果が伸びる`,
            got,
          );
          d.sk[k] = 1;
        }
        r.oath = r.gale = 0;
        // 4. 1分間、使えるときに、いつもスキルと通常攻撃を使う
        full(p);
        for (const k of ks) r.cd[k] = 0;
        let short = 0,
          casts = 0,
          first = 0;
        const t0 = now();
        while (now() - t0 < 1200) {
          look();
          for (const k of ks) {
            if ((r.cd[k] ?? 0) > now()) continue;
            if (d.mp < SKILLS[k].mp) {
              short++;
              first ||= now() - t0;
            } else if (cast(p, k)) casts++;
          }
          if (cls === 'mage') star(p);
          else if (cls === 'bow') fire(p);
          else if (hd(p.location, f.e.location) < 3) p.attackEntity(f.e);
          else p.moveToLocation(add(f.e.location, { x: 0, z: -1 }, 1.8), { speed: 1 });
          await wait(cls === 'sword' ? 11 : 2);
        }
        const most1 = ks.reduce((n, k) => n + Math.floor(60 / (SKILLS[k].cd * (1 - S(p).cdr))) + 1, 0);
        log('続けて使う', name, { 使えた回数: casts, 待ち時間だけなら: most1, はじめて足りなくなった秒: first / 20 });
        if (cls !== 'sword') {
          ok(sum <= most && sum > most * 0.7, `${name}: 4つのスキルを1度ずつ使うと、MPのほとんどがなくなる`, [
            sum,
            most,
          ]);
          ok(sum / perSec > 40, `${name}: 使い切ったMPが戻るまでに、40秒より長くかかる`, sum / perSec);
          ok(first && first < 20 * 30 && casts < most1 * 0.7, `${name}: 続けて使うと、MPが足りなくなる`, [
            first / 20,
            casts,
            most1,
          ]);
        } else ok(casts > most1 * 0.6, `${name}: 斬り続ければ、スキルの6割は使える`, [casts, most1]);
        removeFoe(f);
      }),
    );
  },
  async dungeon(k, cls = 'bow', mode = 'walk', part = '0123', kit = '') {
    const real = mode === 'real',
      // dungeon:snow:bow:boss:0.93 のように書くと、よけるのがうまい人で、ボスの強さを測れる
      dodge = part.includes('.') ? +part : 0.75;
    /* 補正なしで歩く(難しさを見る) */ if (real) mode = 'walk';
    {
      const R = MD.dungeons[k].rooms,
        e = MD.dungeons[k].entry,
        xs = [e.x, ...R.map(r => r.x)],
        zs = [e.z, ...R.map(r => r.z)];
      await area('d', Math.min(...xs) - 28, Math.min(...zs) - 28, Math.max(...xs) + 28, Math.max(...zs) + 28);
      await area('t', -24, -24, 24, 40);
      await area('s', -8, 200, 8, 224);
      if (k === 'castle') await area('c', -20, -290, 20, -205);
    }
    await wait(20);
    const L = {
        forest: [7, 2, 4, 2, 2],
        desert: [13, 3, 4, 3, 3],
        snow: [19, 4, 4, 4, 3],
        volcano: [25, 5, 4, 5, 4],
        castle: [28, 5, 8, 5, 7],
      }[k],
      // dungeon:snow:bow:boss:0.75:17,6,2 のように書くと、レベル17、回復薬6個、エーテル2個で、灯守べんとうを食べてから挑む。
      // もう1つ足すと、「,1」は旅人の灯火と戦い、「,2」はいちばんよい装備で追憶の戦いに挑む
      [lv = L[0], pots = 14, ethers = 10, way = 0] = kit ? kit.split(',').map(Number) : [],
      again = way === 2,
      p = await join('Dan' + k, MD.warps.town);
    await begin(p);
    await tp(p, MD.warps.town);
    L[0] = lv;
    if (again) L.splice(1, 4, 6, 10, 6, 10);
    setup(p, cls, ...L);
    const d = P(p).d;
    d.main = k === 'castle' ? STEP.ZEPHYR : k === 'forest' ? STEP.FOREST : STEP.LIGHTS;
    if (k === 'castle') {
      for (const q of ['forest', 'desert', 'snow', 'volcano']) {
        d.clear[q] = 1;
        WD().lights[q] = 1;
      }
    }
    give(p, again ? 'potion_l' : ({ forest: 'potion_s', desert: 'potion_m', snow: 'potion_m' }[k] ?? 'potion_l'), pots);
    give(p, again ? 'ether_m' : 'ether_s', ethers);
    const D = DG[k],
      M = MD.dungeons[k];
    log('開始', k, cls, 'Lv' + d.lv, S(p));
    const boost = () => {
      if (mode === 'walk' && !real) {
        S(p).atk *= 9;
        S(p).maxHp *= 3;
      }
    };
    boost();
    if (mode === 'walk') {
      await tp(p, M.entry);
      await wait(30);
    }
    const walk = async l => {
      await tp(p, l);
    };
    const fl = R => R.boss ?? R.rest ?? R.hint ?? R.crystal ?? R.spots.slice().sort((a, b) => hd(a, R) - hd(b, R))[0];
    const order = mode === 'walk' ? [...part].map(Number) : [];
    if (mode === 'walk' && order[0]) {
      D.dirty = true;
      for (let q = 0; q < order[0]; q++) D.open.add(q);
    }
    if (mode !== 'walk') {
      D.dirty = true;
      D.rematch = again;
      for (const q of [0, 1, 2, 3]) D.open.add(q);
      if (/^nox/.test(mode)) {
        D.beaten[4] = true;
        D.open.add(4);
        d.main = STEP.NOX;
      }
      await tp(
        p,
        k === 'castle' ? add(D.R[4].boss, { x: 0, y: 0, z: 1 }, 14) : add(D.R[3].rest, { x: 0, y: 0, z: 1 }, 2),
      );
      d.rest = 'd_' + k;
      await wait(30);
    }
    let dead0 = d.dead;
    for (const i of order) {
      const R = D.R[i];
      await walk({ ...fl(R) });
      await wait(14);
      const t0 = now(),
        b0 = P(p).B?.pot ?? 0,
        h0 = took.skill + took.melee;
      if (R.kind === 'fight' || R.kind === 'crystal') {
        ok(
          (await kills(p, () => D.open.has(i) || d.dead > dead0, 3600, { range: 40, home: fl(R) })) && D.open.has(i),
          `部屋${i} ${R.kind} クリア`,
          {
            sec: (now() - t0) / 20,
            hp: +hpR(p).toFixed(2),
            pot: (P(p).B?.pot ?? 0) - b0,
            被害: +((took.skill + took.melee - h0) / S(p).maxHp).toFixed(2),
            dead: d.dead - dead0,
            lv: d.lv,
          },
        );
        if (d.dead > dead0) {
          dead0 = d.dead;
          for (const f of [...foes.values()]) if (f.room === k) strike(p, f, 999);
          await until(() => D.open.has(i), 200);
          await tp(p, fl(R));
          if (!D.open.has(i)) {
            for (let q = 0; q < 6 && !D.open.has(i); q++) {
              await wait(30);
              for (const f of [...foes.values()]) if (f.room === k) strike(p, f, 999);
            }
          }
        }
      } else if (R.kind === 'puzzle') await T.solve(p, D, i);
      else if (R.kind === 'rest') {
        await until(() => entOf('rest_' + k), 100);
        touch(p, entOf('rest_' + k));
        await wait(20);
        ok(D.open.has(i) && d.rest === 'd_' + k, '灯の泉', d.rest);
      }
      full(p);
      await wait(24);
      ok(
        !M.gates.some(g => g.from === i) ||
          M.gates.filter(g => g.from === i).every(g => (k === 'castle' && g.from === 3 ? true : g.s === true)),
        `部屋${i}の先の扉が開く`,
      );
    }
    const boss = async i => {
      const R = D.R[i];
      const t0 = now();
      if (R.arrive && k === 'volcano') {
        await until(() => entOf('pt_volcano'), 100);
        touch(p, entOf('pt_volcano'));
        await wait(50);
        ok(hd(p.location, R.arrive) < 4, '火口へ転送', p.location);
      } else if (i === 5) {
        await tp(p, D.R[4].portal);
        await until(() => entOf('pt_castle'), 200);
        touch(p, entOf('pt_castle'));
        await wait(50);
        ok(hd(p.location, R.arrive) < 4 && p.location.y > 130, '決戦の間へ転送', p.location);
      } else await walk(R.boss);
      if (!(await until(() => D.boss, 200))) {
        ok(false, 'ボス出現', [P(p).dg, P(p).room, p.location]);
        return;
      }
      const B = D.boss,
        n = B.type;
      if (way === 1) P(p).flame = n;
      await until(() => !D.boss?.scene, 400);
      if (kit) {
        give(p, 'bento', 1);
        consume(p, 'bento');
      }
      const part = /^nox.(moves|traits|doom)$/.exec(mode)?.[1];
      if (mode === 'moves' || (part && mode.startsWith('nox1'))) return void (await T.moves(p, B, L, part));
      if (/^nox2/.test(mode)) {
        B.phase = B.K.phases.length;
        setFoeR(B.f, 0.004);
      }
      if (part) {
        strike(p, B.f, 1e6);
        await until(() => D.boss !== B && !D.boss.scene, 600);
        return void (await T.moves(p, D.boss, L, part));
      }
      const t1 = now();
      let recording = recordBattle(p, k, i, mode, R.boss, log);
      const meter = battleMeter(mode, n, () => ({
        tick: now(),
        cls,
        level: d.lv,
        deaths: d.dead,
        potions: P(p).B?.pot ?? 0,
        hits: took.n,
        hpPercent: Math.round(hpR(p) * 100),
      }));
      const measure = won => {
        const result = meter.result(won);
        if (ok(!!result, '戦闘の開始と終了を記録')) log('BALANCE', result);
        return result;
      };
      let dd = d.dead,
        tries = 1;
      const seen = new Set(),
        lit = []; // ノクスの灯籠を、四つともすまでにかかった秒数
      let told = null,
        heed = false,
        dim = 0; // 灯籠が消えた時刻
      /** 大技の間は、画面の下に出る指示にしたがう。ときどきは、見のがす */
      const orders = () => {
        const b = D.boss,
          t = b?.tipT ?? null;
        // 残りの秒の数だけが変わった文は、同じ指示とみる
        const what = t?.replace(/\d+/, '');
        if (what !== told) [told, heed] = [what, Math.random() < dodge];
        if (!t) return {};
        if (/灯籠/.test(t)) {
          // 消えている灯籠へ、近い順に走る。世界を呑む闇が来る間は、1つともしたら、そのそばで待つ
          const one = /そばを離れるな/.test(t) && b.lamps.some(v => v),
            [to] = R.lamps
              .map((l, j) => [j, hd(l, p.location)])
              .filter(([j]) => !b.lamps[j] !== one)
              .sort((x, y) => x[1] - y[1]);
          return to ? { stay: R.lamps[to[0]], lamp: to[0] } : {};
        }
        if (!heed) return {};
        if (/氷の柱の陰/.test(t)) return { stay: shade(b, p), tight: true };
        // 大技の見出しが出たら、攻めるのをやめて、赤い床が光るのを待つ
        return { ...obey(b, p) };
      };
      const watch = sys.runInterval(() => {
        if (D.boss?.last) seen.add(D.boss.type + '.' + D.boss.last);
        const dark = /四つ/.test(D.boss?.tipT ?? '');
        if (dark) dim ||= now();
        else if (dim) {
          lit.push(+((now() - dim) / 20).toFixed(1));
          dim = 0;
        }
        const j = orders().lamp;
        if (j !== undefined && !D.boss.lamps[j] && hd(p.location, R.lamps[j]) < 3.2) {
          const e = entOf('dl_' + j);
          if (e) touch(p, e);
        }
      }, 2);
      let nx = t1 + 300;
      // 最後のボスは、2つの形態を続けて倒すので長い(剣で4分ほど。よける向きしだいで、5分をこえる)。追憶の戦いは、その2倍まで待つ
      while (!D.beaten[i] && now() - t1 < 20 * (i === 5 ? 420 : 150) * (again ? 2 : 1)) {
        // 2ティックごとに、次の判断や薬の使用よりも先に撃破を調べる。
        meter.observe(D.boss);
        recording?.sample(D.boss);
        if (mode === 'nox1' && D.boss?.type === 'boss_nox2') {
          recording?.close(true);
          sys.clearRun(watch);
          const battle = measure(true);
          ok(true, '第一形態を倒す', { sec: battle?.ticks / 20, 挑戦: tries, 薬: battle?.potions });
          return;
        }
        bot(p, { range: 60, dodge, A: D.boss?.A, lava: D.boss && (l => molten(D.boss, l)), ...orders() });
        await wait(2);
        if (now() > nx) {
          nx += 300;
          log('  経過', {
            sec: (now() - t1) / 20,
            敵: D.boss && +foeR(D.boss.f).toFixed(2),
            形態: D.boss?.type,
            hp: +hpR(p).toFixed(2),
            薬: P(p).B.pot,
            位置: ['x', 'y', 'z'].map(k => +p.location[k].toFixed(1)).join(','),
            距離: D.boss && +hd(D.boss.f.last ?? R.boss, p.location).toFixed(1),
          });
        }
        if (d.dead > dd) {
          recording?.close(false);
          recording = null;
          dd = d.dead;
          tries++;
          log('  倒れた', {
            残り: D.boss && +foeR(D.boss.f).toFixed(2),
            形態: D.boss?.type,
            技: D.boss?.last,
            sec: (now() - t1) / 20,
            薬: P(p).B.pot,
          });
          log(
            '    とどめ',
            fin.map(f => ({ ...f, t: f.t - now() })),
          );
          log('    直前の被弾', hist.map(h => [h.t - now(), h.原因, h.割合, h.残り].join('/')).join('  '));
          if (tries > 2) break;
          await wait(60);
          give(p, 'potion_l', 4);
          await tp(p, R.arrive ?? add(R.boss, { x: 0, z: 1 }, 6));
          await until(() => D.boss && !D.boss.scene, 500);
          recording = recordBattle(p, k, i, mode, R.boss, log);
        }
      }
      sys.clearRun(watch);
      recording?.close(!!D.beaten[i]);
      const battle = measure(D.beaten[i]);
      ok(D.beaten[i], `ボス ${n} 撃破`, {
        sec: battle?.ticks / 20,
        挑戦: tries,
        hp: battle?.hpPercent / 100,
        薬: battle?.potions,
        lv: battle?.level,
        被害: {
          技: +(took.skill / S(p).maxHp).toFixed(1),
          近接: +(took.melee / S(p).maxHp).toFixed(1),
          回数: took.n,
          最大: +took.max.toFixed(2),
        },
        使った技: [...seen].map(x => x.split('.')[1]),
        灯籠: lit,
      });
      // どの倍率の攻撃を、どれだけ受けたか。強さを調整するときに見る
      log('  受けた傷の内わけ [相手と倍率, 最大HPの何本分か, 回数]', {
        l: [...took.by]
          .map(([k, [d, n]]) => [k, +d.toFixed(2), n])
          .sort((a, b) => b[1] - a[1])
          .slice(0, 14),
      });
      log('  与えた傷の内わけ [相手と攻撃, 合計, 回数]', { l: [...dealt].map(([k, [d, n]]) => [k, d, n]) });
      if (i === 5) ok(!took.dark, '灯籠まで走ってともせば、夜にも、世界を呑む闇にも呑まれない', took.dark);
      if (i === 5 && cls !== 'sword') ok(took.back, '離れた所から攻撃すると、真体が撃ち返してくる', took.back);
    };
    if (mode === 'walk') return;
    if (mode === 'nox1' || /^nox.(moves|traits|doom)/.test(mode)) return void (await boss(5));
    if (k === 'castle') {
      if (mode === 'moves') return void (await boss(4));
      if (mode === 'boss') {
        await boss(4);
        await wait(140);
        ok(d.main === STEP.NOX, 'ゼフィル撃破で物語が進む', d.main);
        return;
      }
      await boss(5);
      if (again) return;
      await wait(60);
      ok(WD().dawn, '夜明け');
      await wait(200);
      P(p).skip = true;
      await until(() => !P(p).scene, 1200);
      await wait(20);
      ok(d.main === STEP.DAWN && hd(p.location, MD.dawn) < 3 && hd(p.location, MD.townCenter) < 20, '結末のあと街へ', [
        d.main,
        p.location,
        w.getTimeOfDay(),
      ]);
      {
        const { has } = await import('./systems/entities.js');
        ok(has('exit_castle') || !D.beaten[5], '決戦の間に、あとから来た人の出口がある', [
          has('exit_castle'),
          D.beaten[5],
        ]);
      }
    } else {
      await boss(4);
      if (!D.beaten[4] || again) return;
      ok(await until(() => entOf('lamp_' + k), 200), '星灯が出る');
      await wait(10);
      touch(p, entOf('lamp_' + k));
      await wait(80);
      ok(d.clear[k] && WD().lights[k], '星灯の復活', w.getTimeOfDay());
      ok(d.main === (k === 'forest' ? STEP.SMITH : STEP.LIGHTS), '本編の、次の段階になる', d.main);
      ok(WD().stage?.k === k, '街の人が、帰りを迎えに出る', WD().stage);
      ok(entOf('exit_' + k), '帰りの光');
      if (entOf('exit_' + k)) touch(p, entOf('exit_' + k));
      await wait(50);
      ok(hd(p.location, M.exit) < 4, '外へ出る', p.location);
      log('Lv', d.lv, 'gold', d.gold, d.mats);
    }
  },
  /** 敵が無抵抗の相手に攻撃してくるか: aggro:<種類,種類…>:<距離> */
  async aggro(list, dist = '8') {
    const SP = [
        [-46, 70, 186],
        [50, 68, 98],
        [-12, 68, 142],
        [56, 69, 204],
        [-48, 70, 186],
        [16, 69, -116],
        [18, 69, -198],
        [-26, 68, -118],
      ].filter((_, i) => i !== 4),
      ts = list.split(','),
      sec = 24;
    for (const [i] of ts.entries()) await area('a' + i, SP[i][0] - 24, SP[i][2] - 24, SP[i][0] + 24, SP[i][2] + 24);
    await area('t', -24, -24, 24, 40);
    await area('s', -8, 200, 8, 224);
    await wait(20);
    const { ENEMIES } = await import('./data/enemies.js');
    const L = [];
    for (const [i, t] of ts.entries()) {
      const p = await join('A' + i, MD.warps.town);
      await begin(p);
      const [x, , z] = SP[i],
        y = d0().getTopmostBlock({ x, z }).y + 1;
      await tp(p, { x: x + 0.5, y, z: z + 0.5 });
      setup(p, 'sword', ENEMIES[t].lv, 2, 0, 2, 0);
      P(p).d.main = STEP.LIGHTS;
      P(p).d.rest = 'town';
      P(p).invul = now() + 1e6;
      L.push({ t, p, x, y, z, shots: 0, melee: 0, skill: 0, cause: {}, first: null });
    }
    probe.shot = o => {
      const q = o.src && L.find(q => q.f === o.src);
      if (!q) return;
      q.shots++;
      const h = o.onHit;
      o.onHit = x => {
        q.hits = (q.hits ?? 0) + 1;
        h?.(x);
      };
    };
    probe.hurt = (p, d, k) => {
      const q = L.find(q => q.p.id === p.id);
      if (!q) return;
      q[k]++;
      q.first ??= now() - q.t0;
    };
    w.afterEvents.entityHurt.subscribe(e => {
      const q = L.find(q => q.p.id === e.hurtEntity.id);
      if (q) {
        const c = e.damageSource.cause;
        q.cause[c] = (q.cause[c] ?? 0) + 1;
      }
    });
    for (const f of [...foes.values()]) removeFoe(f);
    for (const q of L) {
      await tp(q.p, { x: q.x + 0.5, y: q.y, z: q.z + 0.5 });
      const z = q.z + +dist,
        y = d0().getTopmostBlock({ x: q.x, z }).y + 1;
      q.f = spawnFoe(q.t, { x: q.x + 0.5, y, z: z + 0.5 }, { atkMul: 0.3 });
      q.t0 = now();
      q.min = 99;
      q.far = 0;
      P(q.p).invul = 0;
    }
    const mine = new Set(L.map(q => q.f.id)),
      seen = new Set();
    let stay = 0;
    for (let i = 0; i < sec * 10; i++) {
      await wait(2);
      // 撃った瞬間だけは見えることがある。2回続けて見えた弾は、消えずに残っている
      for (const e of d0().getEntities({ type: 'aster:shot' })) seen.has(e.id) ? stay++ : seen.add(e.id);
      for (const f of [...foes.values()]) if (!mine.has(f.id)) removeFoe(f);
      for (const q of L) {
        if (!q.p.isValid) continue;
        if (hpR(q.p) < 0.7) full(q.p);
        P(q.p).ko = false;
        if (alive(q.f)) {
          const d = d3(q.f.e.location, q.p.location);
          q.min = Math.min(q.min, d);
          q.far = Math.max(q.far, d);
          q.tg ??= null;
          try {
            if (q.f.e.target) q.tg = (q.tg ?? 0) + 1;
          } catch {}
        }
      }
    }
    for (const q of L)
      ok(q.melee + q.skill > 0 && (!ENEMIES[q.t].rng || q.hits > 1), `${ENEMIES[q.t].name} (${q.t}) が攻撃してくる`, {
        秒: sec,
        撃った弾: q.shots,
        当たった弾: q.hits,
        なぐる: q.melee,
        技と弾: q.skill,
        最初: q.first === null ? null : q.first / 20,
        近さ: +q.min.toFixed(1),
        遠さ: +q.far.toFixed(1),
        狙い: q.tg,
        原因: q.cause,
        生存: alive(q.f),
      });
    ok(!stay && !L.some(q => q.cause.projectile), '合図用の見えない弾は残らず、当たりもしない', {
      見かけた: seen.size,
      残った: stay,
    });
  },
  /** 灯をとり戻したあとの迷宮: どこで倒れても、もう一度ボスを倒しても、必ず外へ出られるか */
  /** 街から迷宮の奥まで、実際の足どりで歩いて往復する(道順は routes.js) */
  async route(k = 'forest', part = '') {
    // part: out=街から入口まで in=入口から奥まで行って戻る
    const all = (await import('./routes.js')).default[k],
      D = DG[k],
      M = MD.dungeons[k],
      town = l => l[0].startsWith('街'),
      span = (l, m) => {
        const xs = l.map(q => q[0]),
          zs = l.map(q => q[2]);
        return [Math.min(...xs) - m, Math.min(...zs) - m, Math.max(...xs) + m, Math.max(...zs) + m];
      };
    const legs = all
        .filter(l => (part === 'out' ? town(l) : part === 'in' ? !town(l) : true))
        .flatMap(([n, l]) => {
          if (!town([n])) return [[n, l]];
          const o = [];
          for (let a = 0; a < l.length - 1; a += 60) o.push([`${n} その${o.length + 1}`, l.slice(a, a + 61)]);
          return o;
        }),
      inner = legs.filter(l => !town(l)).flatMap(l => l[1]);
    if (inner.length) await area('d', ...span(inner, 16));
    await area('t', -24, -24, 24, 40);
    await area('q', ...span([legs[0][1][0]], 12));
    await wait(20);
    let made = 0;
    const load = async (n, l) => {
      if (!town([n])) return;
      const id = 'r' + made++;
      await area(id, ...span(l, 20));
      if (made > 2) w.tickingAreaManager.removeTickingArea('r' + (made - 3));
      await wait(4);
    };
    const p = await join('Aru', k === 'castle' ? M.exit : MD.warps.town);
    await begin(p);
    setup(p, 'sword', 30, 5, 5, 5, 5);
    await tp(p, k === 'castle' ? M.exit : MD.warps.town);
    const r = P(p);
    r.d.main = STEP.NOX;
    const hold = () => {
      r.invul = now() + 200;
      D.dirty = true;
      D.idle = 0;
      for (let i = 0; i < 5; i++) D.open.add(i);
      D.beaten[4] = true;
      for (const f of [...foes.values()]) removeFoe(f);
    };
    let hops = 0,
      slow = 0,
      dist = 0;
    await tp(p, { x: legs[0][1][0][0] + 0.5, y: legs[0][1][0][1], z: legs[0][1][0][2] + 0.5 });
    const axis = async (a, b) => {
      const s = { ...p.location };
      p.move(a, b, 1);
      await wait(10);
      p.stopMoving();
      await wait(6);
      const e = p.location;
      return [e.x - s.x, e.z - s.z];
    };
    hold();
    const ex = await axis(1, 0),
      ez = await axis(0, 1),
      sx = Math.sign(ex[0]),
      sz = Math.sign(ez[1]);
    if (!ok(Math.abs(ex[0]) > 0.5 && Math.abs(ez[1]) > 0.5, '向きの確認', [ex, ez])) return;
    await tp(p, { x: legs[0][1][0][0] + 0.5, y: legs[0][1][0][1], z: legs[0][1][0][2] + 0.5 });
    const t0 = now();
    for (const [name, pts] of legs) {
      await load(name, pts);
      let j = 0,
        at = now(),
        stuck = false,
        best = 0;
      const t1 = now();
      while (j < pts.length - 1 || hd(p.location, { x: pts[j][0] + 0.5, z: pts[j][2] + 0.5 }) > 0.8) {
        hold();
        const l = p.location;
        for (let q = Math.min(pts.length - 1, j + 4); q >= j; q--)
          if (Math.hypot(pts[q][0] + 0.5 - l.x, pts[q][2] + 0.5 - l.z) < 0.62 && Math.abs(pts[q][1] - l.y) < 0.8) {
            j = Math.min(pts.length - 1, q + 1);
            at = now();
            break;
          }
        const [x, y, z] = pts[j],
          late = now() - at;
        if (late > 240) {
          stuck = true;
          const b = (a, b, c) => d0().getBlock({ x: a, y: b, z: c })?.typeId.slice(10);
          log('  進めない所', name, {
            今: ['x', 'y', 'z'].map(c => +l[c].toFixed(2)).join(','),
            目標: pts[j].join(','),
            目標の下から上: [-1, 0, 1, 2].map(d => b(x, Math.floor(y) + d, z)),
            今の頭上: b(Math.floor(l.x), Math.floor(l.y + 2), Math.floor(l.z)),
          });
          break;
        }
        if (late === 60 || late === 61) slow++;
        {
          const a = x + 0.5 - l.x,
            b = z + 0.5 - l.z,
            L = Math.hypot(a, b) || 1;
          p.move((a / L) * sx, (b / L) * sz, 1);
        }
        if ((y - l.y > 0.6 || (late > 40 && late % 20 < 2)) && p.isOnGround) {
          p.jump();
          hops++;
        }
        await wait(2);
      }
      p.stopMoving();
      dist += pts.length;
      ok(!stuck, '歩けた ' + name, { 秒: (now() - t1) / 20, 歩: pts.length });
      if (stuck) {
        const e = pts[pts.length - 1];
        await tp(p, { x: e[0] + 0.5, y: e[1], z: e[2] + 0.5 });
      }
    }
    log('  合計', { 秒: (now() - t0) / 20, 歩: dist, 跳んだ回数: hops, もたついた所: slow });
  },
  /** 火口: 資格のない人は外へ送り出し、戦いの途中で舞台の外へ出た人は引き戻す */
  async crater() {
    const M = MD.dungeons.volcano,
      D = DG.volcano,
      R = M.rooms[4],
      at = q => ['x', 'y', 'z'].map(c => +q[c].toFixed(1)).join(',');
    await area('d', 110, 96, 206, 206);
    await area('t', -24, -24, 24, 40);
    await wait(20);
    const p = await join('Kako', MD.warps.town);
    await begin(p);
    setup(p, 'sword', 28, 5, 5, 5, 5);
    const r = P(p),
      d = r.d;
    d.main = STEP.LIGHTS;
    await tp(p, MD.warps.town);
    await wait(20);
    await tp(p, R.arrive);
    ok(!D.boss, '泉に触れていない人の前には、主は現れない');
    ok(
      await until(() => hd(p.location, M.exit) < 4, 200),
      '外から火口へ入った人は、ふもとへ送り出される',
      at(p.location),
    );
    await wait(240);
    d.warps.push('d_volcano');
    await tp(p, R.arrive);
    if (!ok(await until(() => D.boss, 400), '資格があれば、主が現れる')) return;
    await until(() => !D.boss?.scene, 500);
    await wait(30);
    const B = D.boss,
      on = () => hd(p.location, R) < 17.6 && p.location.y > 112.4;
    /** @type {[string, number, number, number, number][]} 名前, x, y, z, 待つ長さ */
    const out = [
      ['舞台と同じ高さの斜面', 169.5, 113, 178.5, 70],
      ['少し高い斜面', 170.5, 116, 179.5, 70],
      ['岸ぎわの溶岩', 179.5, 110.2, 159.5, 40],
      ['湖のまん中の溶岩', 139.5, 110.2, 143.5, 40],
      ['火口のふち', 184.5, 122, 163.5, 70],
    ];
    for (const [n, x, y, z, lim] of out) {
      full(p);
      r.invul = now() + 20;
      p.teleport({ x, y, z });
      await wait(4);
      const s = at(p.location),
        t0 = now(),
        b = await until(on, lim);
      ok(b && D.boss === B, n + 'から舞台へ戻る', {
        出た所: s,
        秒: (now() - t0) / 20,
        戻った所: at(p.location),
        続き: D.boss === B,
      });
      await wait(24);
    }
  },
  async again(k = 'forest') {
    const M = MD.dungeons[k],
      D = DG[k],
      R = M.rooms,
      B = R[4].boss,
      xs = [M.entry.x, ...R.map(r => r.x)],
      zs = [M.entry.z, ...R.map(r => r.z)];
    await area('d', Math.min(...xs) - 28, Math.min(...zs) - 28, Math.max(...xs) + 28, Math.max(...zs) + 28);
    await area('t', -24, -24, 24, 40);
    await area('s', -8, 200, 8, 224);
    await area('g', -24, 100, 24, 140);
    await wait(20);
    const { setRest } = await import('./systems/warp.js'),
      { hurtPlayer } = await import('./core/combat.js'),
      { openMenu } = await import('./systems/menu.js'),
      { reset, rematch } = await import('./systems/dungeon.js');
    const p = await join('Ato', MD.warps.town);
    await begin(p);
    await tp(p, MD.warps.town);
    setup(p, 'bow', 40, 6, 10, 6, 10);
    const r = P(p),
      d = r.d;
    d.main = k === 'castle' ? STEP.ZEPHYR : STEP.LIGHTS;
    if (k !== 'castle') d.clear[k] = 1;
    d.warps.push('town', 'd_' + k);
    const die = async () => {
      const n = d.dead;
      await until(() => !r.warping, 100);
      r.invul = 0;
      r.mercy = 0;
      hurtPlayer(p, { atk: 1e6, lv: 40, def: { box: [1, 1] } }, 1);
      await until(() => d.dead > n, 60);
      await until(() => !r.ko, 200);
      await wait(14);
      return d.dead > n;
    };
    const out = () => hd(p.location, M.exit) < 4 && Math.abs(p.location.y - M.exit.y) < 3;
    const at = q => ['x', 'y', 'z'].map(c => +q[c].toFixed(1)).join(',');
    const RS = R.find(x => x.rest).rest,
      spot = { x: RS.x, y: RS.y, z: RS.z + 1.8 },
      home = () => d3(p.location, spot) < 3;
    const plain = { x: 0.5, y: d0().getTopmostBlock({ x: 0, z: 120 }).y + 1, z: 120.5 };
    setRest(p, 'town', true);
    setRest(p, 'd_' + k);
    ok(d.base === 'town' && d.rest === 'd_' + k, '泉に触れても、外の復帰地点(街)は覚えている', [d.base, d.rest]);
    await tp(p, plain);
    await wait(220);
    ok(
      (await die()) && hd(p.location, MD.warps.town) < 5,
      '迷宮の外で倒れると、迷宮の中ではなく街へ戻る',
      at(p.location),
    );
    await tp(p, spot);
    await wait(20);
    ok((await die()) && home(), '迷宮の中で倒れると、泉へ戻る', at(p.location));
    if (k === 'castle') {
      const way = [{ x: 1.5, y: 101, z: -325.5 }, { x: 1.5, y: 101, z: -310 }, M.exit];
      let wi = 0;
      for (let i = 0; i < 160 && hd(p.location, M.exit) > 2.5; i++) {
        /* 中庭の敵に押されても、歩き直しながら進む */ if (wi < 2 && hd(p.location, way[wi]) < 1.6) wi++;
        p.moveToLocation(way[wi], { speed: 1 });
        await wait(5);
      }
      p.stopMoving();
      ok(hd(p.location, M.exit) <= 2.6, '城は、泉から歩いて外へ出られる', at(p.location));
      const { regionAt } = await import('./systems/spawner.js');
      let low = 999;
      const isle = { x: M.exit.x, y: M.exit.y, z: M.exit.z + 1 };
      await tp(p, isle);
      for (let i = 0; i < 44; i++) {
        await wait(5);
        low = Math.min(low, p.location.y);
      }
      log('  敵に追われて外で11秒たったところ', {
        位置: at(p.location),
        いちばん低い所: +low.toFixed(1),
        地方: regionAt(p.location).id,
        迷宮: r.dg,
      });
      for (const f of [...foes.values()]) removeFoe(f);
      r.invul = now() + 1e4;
      await tp(p, isle);
      await wait(220);
      const b4 = [at(p.location), regionAt(p.location).id, r.dg];
      ok((await die()) && home(), '城の外の浮島で倒れても、中庭へ戻る', { 倒れる前: b4, 戻った所: at(p.location) });
      return;
    }
    const shut = f =>
      M.gates
        .filter(g => g.from === f)
        .map(
          g =>
            g.cells.filter(([x, y, z]) => d0().getBlock({ x, y, z })?.typeId === 'aster:seal').length +
            '/' +
            g.cells.length,
        );
    const closed = f =>
        shut(f).every(x => {
          const [a, b] = x.split('/');
          return a === b;
        }),
      open = f => shut(f).every(x => x.startsWith('0/'));
    await wait(70);
    ok(closed(2), 'このとき、仕掛けの部屋の扉は閉じている(困っていた状態)', [0, 1, 2, 3].map(shut));
    ok([0, 1, 3].every(open), '倒したことのある敵とボスの部屋の扉は、開いている', [0, 1, 2, 3].map(shut));
    ok(await until(() => entOf('leave_' + k), 200), '泉のそばに、外への光がある', entOf('leave_' + k)?.nameTag);
    p.navigateToLocation(R[3].leave, 1);
    ok(await until(() => d3(p.location, R[3].leave) < 1.9, 200), '復帰した所から、外への光まで歩ける', at(p.location));
    p.lookAtEntity(entOf('leave_' + k));
    r.tT = -99;
    const it = p.interactWithEntity(entOf('leave_' + k));
    await wait(6);
    if (!r.warping) {
      log('  手で触れる操作が届かないので、触れた扱いにする', it);
      touch(p, entOf('leave_' + k));
    }
    await wait(44);
    ok(out(), '外への光で、入口の外へ出る', at(p.location));
    await tp(p, spot);
    await until(() => entOf('rest_' + k), 200);
    r.tT = -99;
    touch(p, entOf('rest_' + k));
    await wait(80);
    ok([0, 1, 2].every(open), '泉に触れると、入口への道も開く', [0, 1, 2, 3].map(shut));
    const beat = async mate => {
      const l = R[4].arrive ?? add(B, { x: 0, y: 0, z: 1 }, 6);
      await tp(p, l);
      if (mate) await tp(mate, add(l, { x: 1, y: 0, z: 0 }, 2));
      if (!(await until(() => D.boss, 300))) return ok(false, 'ボスが現れない', [r.dg, r.room, at(p.location)]);
      await until(() => !D.boss?.scene, 400);
      await wait(20);
      const f = D.boss.f;
      for (let i = 0; i < 20 && !D.beaten[4]; i++) {
        r.invul = now() + 60;
        if (mate) P(mate).invul = now() + 60;
        f.mod = 1;
        f.invul = false;
        if (alive(f)) {
          setFoeR(f, 0.002);
          strike(p, f, 50);
        }
        await wait(10);
      }
      return D.beaten[4];
    };
    const q = await join('Nii', MD.warps.town);
    await begin(q);
    setup(q, 'bow', 40, 6, 10, 6, 10);
    P(q).d.main = STEP.LIGHTS;
    P(q).invul = now() + 1e4;
    ok(await beat(q), 'まだの仲間を手伝って、もう一度ボスを倒す');
    ok(await until(() => entOf('lamp_' + k), 200), '星灯が出る', entOf('lamp_' + k)?.nameTag);
    await tp(q, MD.warps.town);
    ok(await until(() => entOf('exit_' + k), 200), 'もう一度倒したときも、外への光が出る');
    undefine('exit_' + k);
    r.tT = -99;
    touch(p, entOf('lamp_' + k));
    await wait(10);
    ok(has('exit_' + k), '光っている星灯に触れても、外への光が出る');
    ok((await die()) && home(), 'ボスを倒したあとに倒れると、泉へ戻る', at(p.location));
    await wait(70);
    ok(D.beaten[4] && open(3), 'ボスの間への扉は開いたまま', shut(3));
    await tp(p, add(B, { x: 0, y: 0, z: 1 }, 3));
    await until(() => entOf('exit_' + k), 200);
    r.tT = -99;
    const e = entOf('exit_' + k);
    ok(e, 'ボスの間に戻ると、外への光がある');
    if (e) touch(p, e);
    await wait(50);
    ok(out(), 'そこから外へ出る', at(p.location));
    await tp(p, spot);
    await wait(20);
    r.combat = -999;
    r.stuck = -9999;
    pf(/設定/, /動けなくなった/);
    openMenu(p);
    await wait(70);
    ok(out(), '手帳の「動けなくなったとき」でも、迷宮の外へ出る', at(p.location));
    await until(() => !r.ui, 200);
    await tp(p, MD.warps.town);
    await wait(10);
    reset(D);
    ok(!has('exit_' + k) && !has('lamp_' + k) && has('leave_' + k), '仕切り直しのあとも、泉のそばの出口は残る');
    // 40から先は、追憶の戦いで育つ。ボスも経験値も、挑む人のレベルに合わせて増える
    d.lv = 60;
    d.exp = 0;
    refresh(p);
    rematch(p, k);
    await wait(60);
    ok(home(), '追憶の戦いは、泉から始まる', at(p.location));
    let foe = null;
    const eye = sys.runInterval(() => (foe = D.boss?.f ?? foe), 5);
    ok((await beat()) && (await until(() => entOf('exit_' + k), 200)), '追憶の戦いでも、外への光が出る');
    sys.clearRun(eye);
    const share = (d.lv - 60 + d.exp / need(d.lv)).toFixed(2);
    ok(foe?.lv === 52 && +share > 0.1, '追憶のボスは、レベル60の人にはレベル52になり、経験値は増える', [
      foe?.lv,
      share,
    ]);
    ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
  },
  /** 迷宮で一度倒した敵とボスは、もう出てこない。まだの人が入ると、今まで通りに出てくる */
  async once(k = 'forest') {
    const M = MD.dungeons[k],
      D = DG[k],
      R = M.rooms,
      xs = [M.entry.x, ...R.map(r => r.x)],
      zs = [M.entry.z, ...R.map(r => r.z)];
    const { reset } = await import('./systems/dungeon.js');
    await area('d', Math.min(...xs) - 28, Math.min(...zs) - 28, Math.max(...xs) + 28, Math.max(...zs) + 28);
    await area('t', -24, -24, 24, 40);
    await area('s', -8, 200, 8, 224);
    await wait(20);
    const player = async (name, main) => {
      const p = await join(name, MD.warps.town);
      await begin(p);
      await tp(p, MD.warps.town);
      setup(p, 'bow', 40, 6, 10, 6, 10);
      P(p).d.main = main;
      P(p).d.base = P(p).d.rest = 'town';
      P(p).invul = now() + 1e6;
      return p;
    };
    const gates = f => M.gates.filter(g => g.from === f),
      seals = f =>
        gates(f).reduce(
          (n, g) => n + g.cells.filter(([x, y, z]) => d0().getBlock({ x, y, z })?.typeId === 'aster:seal').length,
          0,
        ),
      open = f => seals(f) === 0,
      closed = f => seals(f) === gates(f).reduce((n, g) => n + g.cells.length, 0);
    const mid = i => R[i].arrive ?? R[i].spots?.[0] ?? { x: R[i].x, y: R[i].y0 + 1, z: R[i].z },
      left = i => [...foes.values()].filter(f => f.room === k && f.ri === i && alive(f)),
      home = p => tp(p, MD.warps.town);
    /** 部屋 i へ入って、敵が出るか。t ティックまで待つ */
    const meets = async (p, i, t) => {
      await tp(p, mid(i));
      return until(() => left(i).length || (D.boss && D.bossRoom === i), t);
    };
    /** 部屋 i の敵を、出てこなくなるまで倒す */
    const clearOut = async (p, i) => {
      for (let n = 0; n < 80 && !D.open.has(i); n++) {
        for (const f of left(i)) {
          f.mod = 1;
          f.invul = false;
          setFoeR(f, 0.002);
          strike(p, f, 50);
        }
        await wait(5);
      }
      return D.open.has(i);
    };
    /** みなが迷宮を出て、だれもいないまま、しばらくたつ */
    const deserted = async (...ps) => {
      for (const p of ps) await home(p);
      D.idle = 1190;
      const done = await until(() => !D.dirty && !D.boss, 200);
      await wait(4);
      return done;
    };
    const won = p => P(p).d.won[k] ?? [];
    if (k === 'castle') {
      const p = await player('Ichi', STEP.ZEPHYR),
        d = P(p).d;
      // 城壁の外では、いつでも敵に会える。素材と討伐依頼が、行き止まりにならないように
      const wild = () => [...foes.values()].filter(f => f.field && f.def.region === 'castle');
      for (const x of [50.5, -50.5]) {
        const z = -330.5;
        await tp(p, { x, y: d0().getTopmostBlock({ x, z }).y + 1, z });
        // 敵は2秒ごとに、運まかせで湧く。浮島のふちはせまく、立てる所が少ないので、30秒では足りないことがある
        const t0 = now(),
          some = await until(() => wild().length > 1, 2400);
        ok(some && !P(p).dg, '城壁の外には、敵がいる', {
          所: [x, z],
          秒: (now() - t0) / 20,
          敵: wild().map(f => f.type),
        });
        for (const f of wild()) removeFoe(f);
      }
      ok(await meets(p, 0, 200), 'まだ倒していない中庭には、敵が出る', left(0).length);
      ok((await clearOut(p, 0)) && won(p).includes(0), '倒すと、記録が付く', won(p));
      ok(await deserted(p), '城を出てしばらくすると、元に戻る');
      ok(!(await meets(p, 0, 100)) && open(0), '戻ってくると、中庭の敵はいない。扉は開いている', seals(0));
      ok(await meets(p, 1, 200), '次の大広間には、敵が出る', left(1).length);
      await deserted(p);
      // 仲間を手伝って、先に玉座の騎士を倒した人。自分の番が来たら、騎士はまた現れる
      d.won.castle = [0, 1, 2, 3, 4];
      ok(await meets(p, 4, 200), '先に仲間を手伝った人にも、玉座の騎士は現れる', D.boss?.type);
      ok(open(0), '結晶の部屋まで倒した人には、道が開いている');
      await deserted(p);
      d.main = STEP.ZEPHYR + 1;
      ok(!(await meets(p, 4, 160)) && open(3), '玉座の騎士を倒した人には、もう現れない', seals(3));
      await until(() => entOf('pt_castle'), 200);
      P(p).tT = -99;
      touch(p, entOf('pt_castle'));
      ok(
        await until(() => D.boss && D.bossRoom === 5, 300),
        '玉座のゲートから上がると、最後の戦いが始まる',
        D.boss?.type,
      );
      await deserted(p);
      d.main = STEP.NOX + 1;
      ok(!(await meets(p, 5, 160)), '夜明けをむかえた人には、最後のボスも現れない');
      ok(await until(() => entOf('exit_castle'), 200), 'かわりに、外への光がある');
      P(p).tT = -99;
      touch(p, entOf('exit_castle'));
      await wait(60);
      ok(hd(p.location, MD.warps.town) < 5, 'そこから街へ帰れる', p.location);
      ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
      return;
    }
    const p = await player('Ichi', STEP.LIGHTS),
      d = P(p).d;
    if (k === 'volcano') {
      const V = R[2].devices,
        press = async j => {
          await until(() => entOf(`pz_${k}_${j}`), 200);
          P(p).tT = -99;
          touch(p, entOf(`pz_${k}_${j}`));
          await wait(4);
        };
      await tp(p, mid(2));
      await until(() => D.rs[2], 100);
      await press(0);
      ok(left(2).length === 3, '最初の弁を回すと、敵が出る', left(2).length);
      for (const f of left(2)) removeFoe(f);
      D.rs[2].end = now();
      await until(() => !D.rs[2].end, 100);
      await press(0);
      ok(D.rs[2].end && !left(2).length, '時間切れのあと、もう一度回しても、倒した敵は出てこない', left(2).length);
      for (let j = 1; j < V.length; j++) await press(j);
      ok(D.open.has(2) && won(p).includes(2), '四つとも回すと、道が開く', won(p));
      await deserted(p);
      await tp(p, mid(2));
      await until(() => D.rs[2] && !D.open.has(2), 100);
      await press(0);
      ok(D.rs[2].end && !left(2).length, '別の日に来ても、仕掛けは解き直せて、敵は出てこない', left(2).length);
      ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
      return;
    }
    ok(await meets(p, 0, 200), 'はじめて入った部屋には、敵が出る', left(0).length);
    ok(closed(0), '倒すまで、扉は閉じている', seals(0));
    ok((await clearOut(p, 0)) && open(0) && String(won(p)) === '0', '倒すと、扉が開き、記録が付く', won(p));
    ok(await deserted(p), '迷宮を出てしばらくすると、元に戻る');
    ok(closed(0), '扉も閉じる', seals(0));
    ok(!(await meets(p, 0, 120)) && open(0), '戻ってきた人の前には、敵が出ない。扉は開いている', seals(0));
    ok((await meets(p, 1, 200)) && closed(1), '次の部屋には、敵が出る', left(1).length);
    await clearOut(p, 1);
    ok(await meets(p, 4, 300), 'はじめてのボスは、現れる', D.boss?.type);
    await until(() => !D.boss?.scene, 400);
    for (let i = 0; i < 40 && !D.beaten[4]; i++) {
      const f = D.boss?.f;
      if (f && alive(f)) {
        f.mod = 1;
        f.invul = false;
        setFoeR(f, 0.002);
        strike(p, f, 50);
      }
      await wait(5);
    }
    ok(D.beaten[4] && won(p).includes(4) && !d.clear[k], 'ボスを倒し、星灯に触れずに出る', won(p));
    await deserted(p);
    ok(!(await meets(p, 4, 160)) && open(3), '戻ってきても、ボスは出てこない。扉は開いている', seals(3));
    const lamp = () => entOf('lamp_' + k),
      seen = (q, sid) => JSON.parse(P(q).ov?.[sid]?.replace(/^[^{]*/, '') ?? '{}').hide;
    ok(await until(() => lamp() && entOf('exit_' + k), 200), '星灯と、外への光がある');
    await wait(20);
    ok(seen(p, 'lamp_' + k) === 0, '倒した人には、見えている', P(p).ov);
    const q = await player('Nii', STEP.LIGHTS);
    await tp(q, mid(3));
    await wait(30);
    ok(seen(q, 'lamp_' + k) !== 0 && !D.boss, 'まだの人には、見えない', P(q).ov?.['lamp_' + k]);
    ok(closed(0) && closed(1) && closed(3), 'まだの人が入ると、扉が閉じる', [0, 1, 2, 3].map(seals));
    P(p).tT = -99;
    touch(p, lamp());
    await wait(20);
    ok(d.clear[k] === 1, 'あとからでも、星灯をとり戻せる', d.clear);
    ok((await meets(q, 0, 200)) && !D.boss, 'まだの人が入った部屋には、敵が出る', left(0).length);
    ok(await meets(q, 4, 300), 'まだの人がボスの間に入ると、ボスが現れる', D.boss?.type);
    ok(!has('lamp_' + k) && !has('exit_' + k), '戦いのあいだ、星灯と外への光は消えている');
    await home(q);
    await home(p);
    await until(() => !D.boss, 300);
    await tp(p, mid(4));
    ok(!(await until(() => D.boss, 160)), 'まだの人が帰ると、ボスはもう出てこない');
    await deserted(p);
    // この記録のない版から続ける人。灯をとり戻していれば、すべて倒したことにする
    save(p);
    p.setDynamicProperty('aster:data', JSON.stringify({ ...d, won: undefined }));
    drop(p.id);
    P(p).dg = k;
    P(p).invul = now() + 1e6;
    refresh(p);
    ok(JSON.stringify(P(p).d.won) === '{}' && P(p).d.clear[k], '前の版の記録には、空の記録が足される', P(p).d.won);
    ok(!(await meets(p, 1, 120)) && open(0) && open(1), '灯をとり戻した迷宮には、敵が出ない', [0, 1, 2, 3].map(seals));
    reset(D);
    ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
  },
  /** 畑でとびはねても、たたいても、作物がなくならないか */
  async farm() {
    await area('t', -72, -72, 72, 72);
    await wait(30);
    const p = await join('Hata', MD.warps.town);
    await begin(p);
    await tp(p, MD.warps.town);
    setup(p, 'sword', 5, 1, 0, 1, 0);
    P(p).d.main = STEP.LIGHTS;
    const all = t => {
      const o = [];
      for (let x = -72; x < 72; x += 16)
        for (let z = -72; z < 72; z += 16)
          for (const q of d0()
            .getBlocks(
              new mc.BlockVolume({ x, y: 60, z }, { x: x + 15, y: 90, z: z + 15 }),
              { includeTypes: [t] },
              true,
            )
            .getBlockLocationIterator())
            o.push({ ...q });
      return o;
    };
    const F = all('aster:field'),
      C0 = all('aster:crop');
    ok(
      F.length > 20 && C0.length > 20 && !all('minecraft:farmland').length,
      '畑と作物がある(本体のこわれる畑は使っていない)',
      { 畑: F.length, 作物: C0.length },
    );
    const kinds = [
      ...new Set(
        C0.map(q =>
          d0()
            .getBlock(q)
            .permutation.getState(/** @type {any} */ ('aster:kind')),
        ),
      ),
    ].sort();
    log('作物の種類', kinds);
    const S0 = C0.filter((_, i) => i % Math.ceil(C0.length / 8) === 0);
    let hops = 0,
      low = 0;
    for (const q of S0) {
      await tp(p, { x: q.x + 0.5, y: q.y, z: q.z + 0.5 });
      const on = Math.abs(p.location.y - q.y) < 0.1;
      if (!on) low++;
      for (let i = 0; i < 5; i++) {
        p.jump();
        let top = 0;
        for (let j = 0; j < 12; j++) {
          await wait(1);
          top = Math.max(top, p.location.y - q.y);
        }
        if (top > 0.8) hops++;
      }
      await tp(p, { x: q.x + 0.5, y: q.y + 6, z: q.z + 0.5 });
      await wait(30);
      p.breakBlock(q);
      await wait(20);
      p.stopBreakingBlock();
    }
    const F1 = all('aster:field'),
      C1 = all('aster:crop');
    ok(hops > 20 && !low, '作物の上に立って、とびはねた', { とんだ回数: hops, 立てなかった所: low });
    ok(
      F1.length === F.length && C1.length === C0.length,
      'とびはねても、高い所から落ちても、たたいても、畑と作物は減らない',
      [F1.length, C1.length],
    );
    ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
  },
  /** 住人が、水の中や宙にいないか。祠と宿営地の人は、4つの区切りの居場所をすべて見る */
  async npcs() {
    await area('t', -72, -72, 72, 72);
    await area('s', -24, 184, 40, 248);
    await wait(20);
    const p = await join('Mina', MD.warps.town);
    await begin(p);
    setup(p, 'sword', 5, 1, 0, 1, 0);
    P(p).d.main = STEP.LIGHTS;
    P(p).invul = now() + 1e6;
    // 街へあとから来る人も呼ぶ
    WD().lights.desert = 1;
    mark('gift_yuki');
    const inTown = l => Math.abs(l.x) < 68 && Math.abs(l.z) < 68,
      inShrine = l => l.x > -20 && l.x < 36 && l.z > 188 && l.z < 244;
    let n = 0,
      all = 0;
    for (const ph of [2, 3, 0, 1]) {
      // 区切りの終わりから始めると、みんな最後の居場所にいる。見て回る間は、時を止める
      turnTo(ph);
      WD().life.left = 5;
      for (const id of [...residents.keys()]) {
        residents.delete(id);
        undefine('n_' + id);
      }
      ok(
        await until(() => residents.size === Object.keys(LIFE).length, 80),
        PHASES[ph].name + 'の住人',
        residents.size,
      );
      WD().life.left = 1e6;
      for (const id of ph === 2 ? [...Object.keys(LIFE), 'tomori'] : Object.keys(LIFE)) {
        const l = whereIs(id),
          near = inTown(l) || inShrine(l),
          who = `${id} ${PHASES[ph].name} ${residents.get(id)?.spot ?? ''}`;
        if (ph !== 2 && inTown(l)) continue;
        all++;
        if (!near) {
          if (w.tickingAreaManager.hasTickingArea('far')) w.tickingAreaManager.removeTickingArea('far');
          await area('far', l.x - 18, l.z - 18, l.x + 18, l.z + 18);
        }
        await tp(p, besides(l) ?? up(l, 0.2));
        if (!(await until(() => entOf('n_' + id), 260))) {
          ok(false, '住人がいない ' + who);
          continue;
        }
        await wait(24);
        const e = entOf('n_' + id),
          q = e.location,
          b = y => d0().getBlock({ x: q.x, y: q.y + y, z: q.z }),
          wet = e.isInWater || [0.1, 1.2, 1.7].some(y => b(y)?.isLiquid),
          f = b(-0.3),
          firm = f && !f.isAir && !f.isLiquid;
        if (!wet && firm && d3(q, whereIs(id)) < 0.4) n++;
        else
          ok(false, '立ち位置 ' + who, {
            水: wet,
            足もと: f?.typeId,
            体のマス: [0.6, 1.6].map(y => b(y)?.typeId.slice(10)),
            ずれ: +d3(q, whereIs(id)).toFixed(2),
          });
      }
    }
    ok(n === all && all > 40, '住人全員が、かわいた床の上にいる', [n, all]);
    ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
  },
  /** 頼みごとのうち、街の人を訪ねる物と、街の人から引き受ける物。引き受けて、会いに行き、報告すると、街が変わる */
  async asks() {
    await area('t', -72, -72, 72, 72);
    await area('s', -24, 184, 40, 248);
    await wait(20);
    const p = await join('Tsukai', MD.warps.town);
    await begin(p);
    await tp(p, MD.warps.town);
    setup(p, 'sword', 12, 2, 1, 2, 0);
    const d = P(p).d,
      vis = visit(p);
    d.main = STEP.LIGHTS;
    P(p).invul = now() + 1e6;
    ok(
      subState(d, 'mei') === 'hidden' && subState(d, 'johan') === 'hidden',
      '星灯が戻るまで出ない頼みごとは、まだない',
    );
    d.clear = { forest: 1, desert: 1, snow: 1 };
    Object.assign(WD().lights, d.clear);
    for (const k of ['marta', 'lunch', 'mei', 'johan', 'toto', 'gand']) {
      const s = SUBS[k];
      ok(subState(d, k) === 'open' && markOf(d, s.npc) === 1, `「${s.name}」: 頼む人に、しるしが付く`);
      pf(new RegExp(s.name), /引き受ける/);
      await vis(s.npc);
      if (!ok(subState(d, k) === 'active', '  引き受ける', d.sub[k])) continue;
      if (s.type === 'visit')
        for (const id of s.who) {
          ok(markOf(d, id) === 2, `  訪ねる相手 ${id} に、しるしが付く`);
          pf(new RegExp(s.hand));
          await vis(id);
          ok(!awaited(d, k, id), '  渡した', [id, residents.get(id)?.spot, d.sub[k]]);
        }
      else d.mats[s.mat] = s.n;
      ok(subState(d, k) === 'ready', '  あとは報告だけ', d.sub[k]);
      pf(new RegExp(s.name));
      await vis(s.npc);
      ok(d.sub[k] === 'done' && happened('gift_' + k), '  報告して終わる', d.sub[k]);
      const l = MD.turns.at['gift_' + k] ?? [];
      await wait(4);
      ok(l.every(turned), '  街に、そのしるしが残る', l.length);
    }
    ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
  },
  /** 星のかけら: 置いた所で見えて拾えるか。頼みごとにゆかりの物は、終えるまで見えず、拾えないか。ルナが手がかりとお礼をくれるか */
  async stars() {
    await area('t', -72, -72, 72, 72);
    const p = await join('Hoshi', MD.warps.town);
    await begin(p);
    setup(p, 'sword', 20, 3, 2, 3, 2);
    await tp(p, MD.warps.town);
    const d = P(p).d,
      vis = visit(p),
      /** その人から見えなくしてあるか */
      hidden = i => JSON.parse(/\{.*/.exec(P(p).ov?.['s_' + i] ?? '')?.[0] ?? '{}').hide,
      /** ルナに話しかけて、読んだ文 */
      luna = async (...l) => {
        const n = read.length;
        pf(/星のかけらのこと/, ...l);
        await vis('astro');
        return read.slice(n).map(plain).join('\n');
      },
      tells = (t, s) => t.includes(plain(s));
    d.main = STEP.LIGHTS;
    P(p).invul = now() + 1e6;
    const first = await luna(/ほかの星/),
      open = STARS.filter(s => !s.sub),
      told = open.filter(s => tells(first, s.hint)).map(s => s.id);
    ok(told.join() === [open[0], open[1]].map(s => s.id).join(), 'ルナが、手がかりを1つずつ順に話す', told);
    const next = await luna(...open.map(() => /ほかの星/));
    ok(open.every(s => tells(next, s.hint)) && tells(next, STAR_LATER), '聞きつづけると、残りの手がかりも全部聞ける');
    ok(!STARS.some(s => s.sub && tells(next, s.hint)), '頼みごとを終えるまで、ゆかりの星の手がかりは出ない');
    for (const [i, s] of STARS.entries()) {
      const l = MD.stars[i],
        id = 's_' + i;
      await area('star' + i, l.x - 14, l.z - 14, l.x + 14, l.z + 14);
      await until(() => d0().isChunkLoaded(l), 200);
      await tp(p, l);
      if (!ok(await until(() => entOf(id) && hidden(i) !== undefined, 300), `${i + 1} ${s.name}`, l)) continue;
      ok(d3(p.location, l) < 1.2, '  そこに立てる', p.location);
      if (s.id === 'cove') {
        await tp(p, { x: 0.5, y: 62, z: -238.5 });
        await wait(110);
        ok(p.location.z < -232 && p.location.y < 68, '  外の海を泳いでいても、がけの上へ戻されない', p.location);
        await tp(p, l);
      }
      if (s.sub) {
        touch(p, entOf(id));
        await wait(12);
        ok(hidden(i) === 1 && !d.stars.includes(i), '  頼みごとを終えるまで、見えず、拾えない');
        const { type, mat, n } = SUBS[s.sub];
        d.sub[s.sub] = type === 'mat' ? 0 : n;
        if (type === 'mat') d.mats[mat] = n;
        subFinish(p, s.sub);
        const near = (MD.turns.at['gift_' + s.sub] ?? []).filter(c => d3({ x: c[0], y: c[1], z: c[2] }, l) < 14);
        if (near.length) ok(await until(() => near.every(turned), 100), '  まわりの様子が変わる', near.length);
        if (s.id === 'cave') ok(near.length === 9, '  ふさいでいた雪がなくなる');
      }
      ok(await until(() => hidden(i) === 0, 60), '  見える');
      touch(p, entOf(id));
      ok(d.stars.includes(i) && (await until(() => hidden(i) === 1, 60)), '  拾うと、見えなくなる');
      w.tickingAreaManager.removeTickingArea('star' + i);
    }
    ok(d.stars.length === STARS.length, '全部そろう', d.stars.length);
    await tp(p, MD.warps.town);
    const last = await luna();
    ok(
      d.starR === STAR_REWARDS.length && STAR_REWARDS.every(s => tells(last, s.text)),
      'ルナが、お礼を全部くれる',
      d.starR,
    );
    ok((await luna()).includes('もう迷子の星はいない'), 'そのあとは、迷子の星はいないと言う');
    ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
  },
  /** 流れの形で置いた溶岩と水が、更新が届いても動かないか。静かなままだと、となりのマスが変わったときに、止まって途切れる */
  async flow(k = 'lava') {
    const { name, box, least, spring } = {
        lava: { name: '溶岩', box: [84, 60, 60, 232, 125, 240], least: 600, spring: 112 },
        water: { name: '滝の水', box: [78, 56, -184, 106, 92, -148], least: 60, spring: 78 },
      }[k],
      [x0, y0, z0, x1, y1, z1] = box,
      D = d0(),
      KIND = ['minecraft:' + k, 'minecraft:flowing_' + k],
      deep = b => (KIND.includes(b.typeId) ? b.permutation.getState('liquid_depth') : -1),
      cells = [],
      /** 湧き口の、もとになる水や溶岩の全部 */
      mouth = [],
      sides = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
    await area('v', x0 - 1, z0 - 1, x1 + 1, z1 + 1);
    await wait(100);
    for (let x = x0; x <= x1; x += 16) {
      for (let z = z0; z <= z1; z += 16) {
        const part = new mc.BlockVolume({ x, y: y0, z }, { x: Math.min(x + 15, x1), y: y1, z: Math.min(z + 15, z1) });
        // 火口の湖や滝つぼは、中のほうを除く。まわりがすべて同じ物なので、動きようがない
        for (const q of D.getBlocks(part, { includeTypes: KIND }, true).getBlockLocationIterator()) {
          const b = D.getBlock(q);
          if (deep(b) === 0 && q.y > spring) mouth.push(q);
          if (
            deep(b) > 0 ||
            sides.some(([a, c]) => !KIND.includes(D.getBlock({ x: q.x + a, y: q.y, z: q.z + c }).typeId))
          )
            cells.push({ q, was: deep(b) });
        }
      }
      await wait(1);
    }
    const flows = cells.filter(c => c.was > 0);
    ok(flows.length > least, `${name}の流れがある`, { 流れ: flows.length, 縁と流れ: cells.length });
    // ゲームは、となりのマスが変わったときに流れを計算し直す。横か下の壁を、別の石にして戻す
    for (const [i, { q }] of cells.entries()) {
      for (const [a, b, c] of [[0, -1, 0], [0, 1, 0], ...sides.map(([a, c]) => [a, 0, c])]) {
        const n = D.getBlock({ x: q.x + a, y: q.y + b, z: q.z + c });
        if (KIND.includes(n.typeId)) continue;
        const was = n.permutation;
        n.setType(n.isAir ? 'minecraft:glass' : 'minecraft:obsidian');
        n.setPermutation(was);
        break;
      }
      if (i % 60 === 59) await wait(1);
    }
    await wait(400);
    const moved = cells.filter(c => deep(D.getBlock(c.q)) !== c.was);
    ok(
      !moved.length,
      `更新が届いても、${name}の形が変わらない`,
      moved.slice(0, 6).map(c => [c.q.x, c.q.y, c.q.z, c.was, deep(D.getBlock(c.q))].join(',')),
    );
    let spilt = 0;
    for (const { q } of cells)
      for (const [a, b, c] of [[0, -1, 0], ...sides.map(([a, c]) => [a, 0, c])]) {
        const at = { x: q.x + a, y: q.y + b, z: q.z + c };
        if (deep(D.getBlock(at)) > 0 && !cells.some(o => o.q.x === at.x && o.q.y === at.y && o.q.z === at.z)) spilt++;
      }
    ok(!spilt, `${name}が、筋の外へ流れ出さない`, spilt);
    // 確かめ方そのものが働いていれば、源をふさいだ筋はここで短くなる
    ok(mouth.length > 0, '湧き口がある', mouth.length);
    for (const q of mouth) D.getBlock(q).setType('minecraft:obsidian');
    await wait(400);
    const left = flows.filter(c => deep(D.getBlock(c.q)) > 0).length;
    ok(left < flows.length, '湧き口をふさぐと、流れが引いていく', [flows.length, left]);
  },
  /** 街の草花・きのこ・つるした根が、置いた所で生きていられるか。となりのマスが変わると、ゲームは置ける場所かを確かめなおす */
  async plants() {
    await area('t', -72, -72, 72, 72);
    await wait(40);
    const HANG = ['hanging_roots', 'cave_vines', 'cave_vines_body_with_berries', 'cave_vines_head_with_berries'],
      KINDS = [
        ...['short_grass', 'fern', 'tall_grass', 'large_fern', 'bush', 'firefly_bush', 'leaf_litter', 'wildflowers'],
        ...['poppy', 'dandelion', 'cornflower', 'oxeye_daisy', 'azure_bluet', 'allium', 'lily_of_the_valley'],
        ...['white_tulip', 'orange_tulip', 'pink_tulip', 'red_tulip', 'sunflower', 'lilac', 'rose_bush', 'peony'],
        ...['short_dry_grass', 'tall_dry_grass', 'deadbush', 'brown_mushroom', 'red_mushroom', 'pink_petals'],
        ...HANG,
      ].map(k => 'minecraft:' + k),
      D = d0(),
      /** 植物と、それを支えるマスの組み合わせごとに、1か所ずつ */
      found = new Map(),
      side = q =>
        [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]
          .map(([x, z]) => D.getBlock({ x: q.x + x, y: q.y, z: q.z + z }))
          .find(b => b.isAir);
    for (let x = -64; x < 64; x += 16) {
      for (let z = -64; z < 64; z += 16) {
        const box = new mc.BlockVolume({ x, y: 60, z }, { x: x + 15, y: 100, z: z + 15 });
        for (const q of D.getBlocks(box, { includeTypes: KINDS }, true).getBlockLocationIterator()) {
          const b = D.getBlock(q),
            on = HANG.includes(b.typeId.slice(10)) ? b.above() : b.below(),
            key = `${b.typeId.slice(10)} / ${on.typeId.slice(10)}`,
            s = found.has(key) ? null : side(q);
          if (s && !KINDS.includes(on.typeId)) found.set(key, { b, id: b.typeId, s });
        }
      }
      await wait(1);
    }
    // 石の上の花。確かめ方そのものが働いていれば、これだけは抜け落ちる
    const at = { x: 0, y: 140, z: 0 };
    D.getBlock(at).setType('minecraft:stone');
    const wrong = D.getBlock(up(at, 1));
    wrong.setType('minecraft:poppy');
    found.set('wrong', { b: wrong, id: 'minecraft:poppy', s: D.getBlock({ ...up(at, 1), x: 1 }) });
    for (const f of found.values()) f.s.setType('minecraft:glass');
    await wait(4);
    for (const f of found.values()) f.s.setType('minecraft:air');
    await wait(20);
    ok(wrong.isAir, '石の上の花は、抜け落ちる(確かめ方が働いている)', wrong.typeId);
    found.delete('wrong');
    const lost = [...found].filter(([, f]) => f.b.typeId !== f.id).map(([k, f]) => [k, f.b.location]);
    log('植物と、支えるマス', [...found.keys()]);
    ok(found.size > 15 && !lost.length, '街の草花が、抜け落ちない', [found.size, lost]);
  },
  /** 星灯が戻るたびに、街が変わり、帰ってきた灯守を街の人が迎える */
  async home() {
    await area('t', -72, -72, 72, 72);
    await wait(20);
    const p = await join('Kaeri', MD.warps.town);
    await begin(p);
    await tp(p, MD.warps.town);
    setup(p, 'sword', 12, 2, 1, 2, 0);
    const d = P(p).d,
      W = WD(),
      tags = id => entOf('n_' + id)?.nameTag ?? '';
    d.main = STEP.LIGHTS;
    P(p).invul = now() + 1e6;
    await until(() => residents.size > 20, 200);
    for (const [i, k] of ['forest', 'desert', 'snow', 'volcano'].entries()) {
      // その灯で変わる所と、灯の数で変わる所(街灯、灯守の庭)
      const l = [...(MD.turns.at[k] ?? []), ...MD.turns.at['lamp' + (i + 1)]],
        r = RETURNS.find(r => r.on === k);
      ok(!l.some(turned), `${k}: 灯が戻る前は、まだ変わっていない`, l.length);
      await tp(p, { x: 0.5, y: 120, z: 66.5 });
      W.lights[k] = 1;
      stage(k);
      ok(
        await until(() => r.who.every((id, i) => residents.get(id)?.spot === STAGE[i]), 1500),
        '  迎える人が、星門の前に集まる',
        r.who.map(id => [id, residents.get(id)?.spot]),
      );
      ok(l.every(turned), '  街のようすが変わる', l.length);
      await tp(p, MD.warps.town);
      const said = [];
      await until(() => {
        const [i, t] = r.t[said.length] ?? [];
        if (t && tags(r.who[i]).includes(t)) said.push(t);
        return said.length === r.t.length;
      }, 700);
      ok(said.length === r.t.length, '  帰ると、街の人が話しかけてくる', [said.length, r.t.length]);
      ok(await until(() => !W.stage, 100), '  場面は1度だけ');
      ok(await until(() => r.who.every(id => !residents.get(id).call), 100), '  終わると、ふだんの暮らしに戻る');
    }
    ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
  },
  /** 留守の店の呼び鈴、灯守の家のベッド、手帳の「街の人」 */
  async manners() {
    await area('t', -72, -72, 72, 72);
    await wait(20);
    const { openMenu } = await import('./systems/menu.js');
    const p = await join('Reigi', MD.warps.town);
    await begin(p);
    await tp(p, MD.warps.town);
    setup(p, 'sword', 12, 2, 1, 2, 0);
    const r = P(p),
      d = r.d;
    d.main = STEP.LIGHTS;
    d.gold = 9000;
    r.invul = now() + 1e6;
    turnTo(2);
    await until(
      () => ['smith', 'armorer', 'item', 'guild'].every(k => residents.get(k)?.spot?.startsWith('inn')),
      1600,
    );
    for (const [k, l] of Object.entries(MD.bells)) {
      const at = besides(up(l, -1));
      ok(at, `呼び鈴 ${k} のそばに立てる`);
      if (at) await tp(p, at);
      ok(await until(() => entOf('b_' + k), 100), '  呼び鈴がある');
      const n0 = auto.log.length;
      pf();
      r.tT = -99;
      touch(p, entOf('b_' + k));
      await wait(6);
      await until(() => !r.ui, 200);
      const t = auto.log.slice(n0);
      ok(
        k === 'inn' ? t[0]?.startsWith('ハンナ') : t[0]?.endsWith('の書き置き'),
        k === 'inn' ? '  近くにいれば、本人が答える' : '  留守なら、書き置きと店の用が出る',
        t,
      );
    }
    // 灯守の家
    const B = MD.home.bed,
      at = besides(up(B, 0.2));
    ok(at, '灯守の家のベッドのそばに立てる');
    await tp(p, at);
    const beds = [
      ...d0()
        .getBlocks(
          new mc.BlockVolume({ x: B.x - 3, y: B.y - 1, z: B.z - 3 }, { x: B.x + 3, y: B.y + 1, z: B.z + 3 }),
          { includeTypes: ['minecraft:bed'] },
          true,
        )
        .getBlockLocationIterator(),
    ];
    hpC(p).setCurrentValue(1);
    pf(/^働きどきまで/);
    const day = WD().life.n;
    // interactWithBlock では、触れたときのイベントが起きない
    p.useItemInSlotOnBlock(0, beds[0], mc.Direction.Up);
    await wait(60);
    ok(phase() === 1 && hpR(p) > 0.99 && d.rest === 'town', '灯守の家で休むと、選んだ区切りまで時が進む', [
      PHASES[phase()].name,
      hpR(p),
      d.rest,
    ]);
    {
      // 動き出すのが遅い人は、まだ起きどきの最後の居場所にいるところ
      const l = [...residents.values()].filter(n => lag(n.id, 1) > 60 && !n.call),
        off = l.filter(
          n =>
            ![].concat(LIFE[n.id].day[0].at(-1)[0]).includes(n.spot) ||
            (entOf(n.sid) && d3(entOf(n.sid).location, n.loc) > 0.3),
        );
      ok(
        l.length > 6 && !off.length && WD().life.n === day + 1,
        `街の人も、飯どきから翌朝までを過ごしている(${l.length}人)`,
        off.map(n => [n.id, n.spot]),
      );
    }
    // 手帳
    const o = auto.log.length;
    pf(/^街の人/, /^バルト/, /^この人をさがす/);
    openMenu(p);
    await wait(10);
    await until(() => !r.ui, 200);
    ok(r.find === 'guard_s' && /バルトをさがす/.test(objective(p).t), '手帳の「街の人」で、さがす人を決める', [
      auto.log.slice(o),
      objective(p).t,
    ]);
    await tp(p, up(whereIs('guard_s'), 0.1));
    ok(await until(() => !r.find, 100), '会うと、矢印は元の目的に戻る', objective(p).t);
    ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
  },
  /** 街の話し声: 近づくと声をかけられ、飯どきの灯火亭では立ち話が聞こえる */
  async voices() {
    await area('t', -72, -72, 72, 72);
    await wait(20);
    const p = await join('Mimi', MD.warps.town);
    await begin(p);
    await tp(p, MD.warps.town);
    setup(p, 'sword', 5, 1, 0, 1, 0);
    P(p).d.main = STEP.LIGHTS;
    P(p).invul = now() + 1e6;
    const tag = id => entOf('n_' + id)?.nameTag ?? '';
    // 時の知らせ。飯どきの拍子木は、三つ続けて打つ
    await until(() => entOf('n_teo'), 200);
    {
      const hat = listen('note.hat'),
        teo = signals('teo');
      pass(2);
      await wait(150);
      teo.stop();
      ears.on = null;
      const late = lateness(hat, teo.l);
      ok(
        hat.length === 9 && late.every(n => Math.abs(n - SNAP.clap) <= 1),
        '拍子木は、テオが打ち合わせた瞬間に鳴る',
        late,
      );
    }
    pass(1);
    // 声をかけられる
    ok(await until(() => residents.get('marta')?.spot?.startsWith('bakery'), 900), 'マルタがパン屋にいる');
    await tp(p, besides(whereIs('marta')));
    const hi = choose(PEOPLE.marta.hi[1], P(p).d);
    ok(await until(() => tag('marta').includes(hi), 100), '近づくと、声をかけられる', [hi, tag('marta')]);
    ok(await until(() => !tag('marta').includes(hi), 120), '少しすると、ふきだしは消える', tag('marta'));
    // 仕事の音。画面の側の動きは、aster:beat が変わる時に合わせて振り下ろされる
    {
      const g = () => residents.get('smith');
      ok(await until(() => g()?.spot === 'forge_anvil', 900), 'ガンドが、金床の前にいる', g()?.spot);
      await tp(p, besides(whereIs('smith')));
      const gaps = [];
      let was, last;
      for (let i = 0; i < 180 && g().spot === 'forge_anvil'; i++) {
        await wait(1);
        const b = entOf('n_smith')?.getProperty('aster:beat');
        // 話をしている間は、手が止まる
        if (g().chat > now()) last = undefined;
        else if (was !== undefined && b !== was) {
          if (last) gaps.push(now() - last);
          last = now();
        }
        was = b;
      }
      ok(gaps.length > 3 && gaps.every(n => n === BEAT.hammer), '槌を振り下ろす合図が、拍どおりに続く', gaps);
    }
    // 立ち話。同じ人の番には、その人の頭の上にだけ出る
    turnTo(2);
    await until(() => residents.get('inn')?.spot?.startsWith('inn') && phase() === 2, 600);
    await tp(p, besides(whereIs('inn')));
    const done = [],
      mixed = [],
      run = new Map();
    const T0 = now();
    while (now() - T0 < 1700 && done.length < 2) {
      await wait(4);
      for (const c of CHATS.filter(c => c.who.length > 1)) {
        const i = c.t.findIndex(
          ([k, t]) => tag(c.who[k]).includes(String(t)) && !tag(c.who[1 - +k]).includes(String(t)),
        );
        if (i < 0) continue;
        const was = run.get(c) ?? -1;
        if (i !== was && i !== was + 1 && !(i === 0 && was < 0)) mixed.push([c.t[0][1], was, i]);
        run.set(c, i);
        if (i === c.t.length - 1 && !done.includes(c)) done.push(c);
      }
    }
    ok(
      done.length >= 2,
      '飯どきの灯火亭で、立ち話が最後まで聞こえる',
      done.map(c => c.who.join('と')),
    );
    ok(!mixed.length, '話は、順番どおりに進む', mixed);
    log(
      '聞こえた話',
      [...run].map(([c, i]) => `${c.who.join('と')} ${i + 1}/${c.t.length}`),
    );
    ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
  },
  /** 夜明けの朝: みんなで朝日を見て、長老と話すと、ふだんの暮らしに戻る */
  async morning() {
    await area('t', -72, -72, 72, 72);
    await area('c', -24, -244, 24, -190);
    await wait(20);
    const { ending } = await import('./systems/story.js');
    const p = await join('Asa', MD.warps.town);
    await begin(p);
    await tp(p, MD.warps.town);
    setup(p, 'sword', 30, 5, 8, 5, 8);
    const r = P(p),
      d = r.d,
      W = WD(),
      vis = visit(p);
    d.main = STEP.FORGE; // 星灯が4つある人は、とちゅうの段階を残していても、いっしょに夜明けへ進む
    d.clear = { forest: 1, desert: 1, snow: 1, volcano: 1 };
    Object.assign(W.lights, d.clear);
    r.invul = now() + 1e6;
    ending([p]);
    // 日の出が見えるかは、世界の検査(generator/audit.mjs)が調べる。ここでは、そこへ浮かび、日の出のほうを向くかを見る
    const { at, yaw, pitch } = MD.sunrise,
      mode = m => p.getGameMode() === mc.GameMode[m];
    let see;
    ok(
      await until(() => d3(p.location, at[0]) < 0.6 && (see = p.getRotation()), 200, 1),
      '結末で、街の中央の塔の上へ移る',
      p.location,
    );
    // 自動プレイの人は、上を向けても、1ティックに10度ずつ前へ向き直る。着いてすぐの向きを見る
    ok(Math.abs(see?.y - yaw) < 3 && see.x < pitch + 11 && see.x > pitch - 1, '日の出のほうを向いている', [
      p.location,
      see,
    ]);
    ok(mode('Spectator'), 'スペクテイターモードになる', p.getGameMode());
    await wait(100);
    ok(
      d3(p.location, at[0]) < 0.6 && p.inputPermissions.isPermissionCategoryEnabled(mc.InputPermissionCategory.Camera),
      '塔の上に浮かんだまま、見まわせる',
      p.location,
    );
    r.skip = true;
    ok(await until(() => d.main === STEP.DAWN && !r.scene, 900), '結末のあと、街の広場へ戻る');
    ok(mode('Adventure') && d3(p.location, MD.dawn) < 1.5, 'もとの遊び方に戻って、広場に立つ', [
      p.getGameMode(),
      p.location,
    ]);
    r.skip = false;
    await wait(40);
    const all = Object.entries(DAWN).filter(([id]) => residents.has(id)),
      night = WATCH.map(ids => ids[1]),
      off = all.filter(([id, s]) => !night.includes(id) && !(residents.get(id).spot === s && entOf('n_' + id)));
    ok(
      !off.length,
      '街のみんなが、朝日の見える所に並んでいる',
      off.map(([id]) => [id, residents.get(id).spot]),
    );
    // 門は遠い。個体が出てくるのは、灯守が街に着いて数秒たってから
    ok(
      await until(() => standing(night, p).length === night.length, 100),
      '夜の番は、門に残っている',
      night.map(id => [id, residents.get(id).spot, entOf('n_' + id) ? 1 : 0]),
    );
    ok(!residents.has('leo') && residents.has('nadi'), '街に来ていない人は、いない');
    for (const id of ['mei', 'guild', 'fisher']) {
      const n0 = auto.log.length;
      pf();
      await vis(id);
      ok(auto.log.length === n0 + 1, `${id} が、朝の話をする`);
    }
    ok(MD.turns.at.dawn.every(turned), '街が、朝のようすに変わる', MD.turns.at.dawn.length);
    ok(!has('sword'), '剣は、まだない');
    await vis('elder');
    ok(d.main === STEP.FREE, '長老と話し終える', d.main);
    ok(await until(() => entOf('sword'), 200), '星台のふちに、剣が現れる');
    ok(
      (await until(() => all.every(([id]) => !residents.get(id).call), 100)) && !W.gather,
      'みんな、ふだんの暮らしに戻る',
    );
    // 夜が明けてから受けた頼みごとは、朝に合う文になる
    for (const [k, what] of [
      ['lunch', 'ask'],
      ['mei', 'ask'],
      ['johan', 'done'],
    ]) {
      const s = SUBS[k],
        // 夜明けのあとの文 [出来事, 1つの文か、文の並び] の、1つめの文のおわり
        t = /** @type {any[][]} */ (s[what])
          .find(([when]) => when === 'dawn')
          .flat()[1]
          .split('\n')
          .at(-1);
      if (what === 'done') Object.assign(d, { sub: { ...d.sub, [k]: 0 }, mats: { ...d.mats, [s.mat]: s.n } });
      read.length = 0;
      pf(new RegExp(s.name));
      await vis(s.npc);
      ok(
        read.some(x => x.includes(t)),
        `夜明けのあとの「${s.name}」は、朝に合う文`,
        read.map(x => x.slice(0, 40)),
      );
    }
    const go = [...residents.values()].filter(n => n.path).length;
    await wait(200);
    log('歩き出した人', go, [...residents.values()].filter(n => n.path).length);
    // 街灯の火。数は [灯っている, 消えている, まだ灯の入っていない]
    const lamps = Object.keys(MD.lamps),
      lampIs = (k, id) => flames(k).every(l => d0().getBlock(l)?.typeId === id),
      fires = () =>
        ['minecraft:lantern', 'aster:unlit_lantern', 'minecraft:iron_chain'].map(
          id => lamps.filter(k => lampIs(k, id)).length,
        ),
      teo = () => residents.get('teo');
    // 夜が明けてからの朝は、ヨハンの鐘で始まる
    pass(3);
    await wait(40);
    ok(fires().join() === '23,0,0', '夜のあいだ、街灯はぜんぶ灯っている', fires());
    {
      const bell = listen('block.bell.hit'),
        rope = signals('oldman');
      pass(0);
      ok(
        await until(() => r.pops?.some(x => /ゴーン/.test(x.t)), 100),
        '起きどきは、鐘で知らされる',
        r.pops?.map(x => x.t),
      );
      await wait(130);
      rope.stop();
      ears.on = null;
      const late = lateness(bell, rope.l);
      ok(
        bell.length >= 3 && bell.every(b => d3(b.at, MD.bell) < 1 && b.v * 16 > 72),
        '朝の鐘が、鐘楼の上から街じゅうに鳴る',
        bell.map(b => [b.at, b.v]),
      );
      ok(late.length && late.every(n => n === late[0] && n > 8), '鐘は、綱を引いて、ひと息おくれて鳴る', late);
    }
    // テオが、朝に街灯を消し、夕方に灯して回る
    {
      const hiss = listen('extinguish.candle');
      ok(await until(() => hiss.length, 900), '朝、街灯を消す音がする', teo().to);
      ok(
        lampIs(teo().spot, 'aster:unlit_lantern') &&
          fires()[1] === 1 &&
          d3(up(teo().loc, 3), hiss[0]?.at ?? p.location) < 1,
        'テオが手をのばした街灯だけ、火が消える',
        [teo().spot, fires()],
      );
      ears.on = null;
      // 休んで時を進めると、その時刻までにテオが回り終えた様子になっている
      for (const [ph, n, name] of /** @type {[number, number, string][]} */ ([
        [1, 8, '朝の働きどきには、広場の街灯が消えている'],
        [2, 23, '昼の飯どきには、街灯がぜんぶ消えている'],
        [1, 23, '昼すぎの働きどきにも、街灯はぜんぶ消えている'],
        [2, 8, '夕方の飯どきには、大通りの街灯が灯っている'],
      ])) {
        pass(ph);
        ok(fires().join() === [23 - n, n, 0].join(), name, [w.getTimeOfDay(), fires()]);
        await wait(10);
      }
      const spark = listen('fire.ignite');
      ok(await until(() => spark.length, 600), '夕方、街灯を灯す音がする', teo().to);
      const first = teo().spot;
      ok(lampIs(first, 'minecraft:lantern') && fires()[1] === 7, 'テオが手をのばした街灯に、火が灯る', [
        first,
        fires(),
      ]);
      ears.on = null;
      // 灯し残したまま休みどきになったら、もう灯っている街灯は飛ばして、続きから回る
      w.setTimeOfDay(14300);
      await until(() => phase() === 3 && teo().spot === 'plaza_call', 300);
      await until(() => teo().to?.startsWith('lamp_'), 300);
      const next = teo().to ?? '';
      ok(
        next.startsWith('lamp_') && lampIs(next, 'aster:unlit_lantern'),
        '休みどきになっても、灯し残した街灯から続ける',
        [first, next],
      );
    }
    // 空の時刻で、区切りが変わる
    for (const [t, ph] of [
      [1500, 1],
      [6100, 2],
      [14300, 3],
      [22900, 0],
    ]) {
      w.setTimeOfDay(t);
      ok(await until(() => phase() === ph, 60), `空の時刻 ${t} は、${PHASES[ph].name}`, PHASES[phase()].name);
    }
    r.tT = -99;
    await tp(p, besides(MD.sword) ?? MD.sword);
    pf();
    const n0 = auto.log.length;
    touch(p, entOf('sword'));
    await wait(20);
    ok(auto.log.length > n0, '剣に触れると、文が出る', auto.log.slice(n0));
    // 手帳から「はじめからやり直す」と、街灯もはじめの様子に戻る
    w.setTimeOfDay(5000);
    pass(2);
    const out = fires(),
      { openMenu } = await import('./systems/menu.js');
    pf(/設定/, /はじめからやり直す/, /消してやり直す/, /やめる/);
    openMenu(p);
    await until(() => !r.ui, 200);
    ok(P(p).d === d && d.cls, '最後の確認でやめると、何も消えない');
    pf(/設定/, /はじめからやり直す/, /消してやり直す/, /はい、消します/);
    openMenu(p);
    ok(await until(() => fires().join() === '8,0,15', 200), 'やり直すと、広場の街灯だけが灯った、はじめの街に戻る', [
      out,
      fires(),
    ]);
    ok(!P(p).d.cls && P(p).d.lv === 1, 'やり直すと、記録もはじめに戻る', P(p).d.lv);
    ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
  },
  /** 区切り ph の from 秒めから to 秒めまで、街じゅうの住人を見張る。
   *  壁にめりこまず、道をたどって、決まった居場所に着くか */
  async life(ph, from = 0, to = 999) {
    ph = +ph;
    from = +from;
    to = Math.min(+to, PHASES[ph].sec);
    await area('t', -72, -72, 72, 72);
    await wait(30);
    const p = await join('Mihari', MD.warps.town);
    await begin(p);
    setup(p, 'sword', 5, 1, 0, 1, 0);
    P(p).d.main = STEP.LIGHTS;
    P(p).invul = now() + 1e6;
    const c = { x: 0.5, y: 82, z: 6.5 };
    p.setGameMode(mc.GameMode.Spectator);
    await tp(p, c);
    // 1つ前の区切りの終わりか、見たい時刻に街へ着いたところから始める
    const at = from ? ph : (ph + 3) % 4;
    turnTo(at);
    WD().life.left = from ? PHASES[ph].sec - from : 4;
    await arrive();
    const town = () => [...residents.values()].filter(n => d3(n.loc, MD.townCenter) < 75);
    await until(() => town().every(n => entOf(n.sid)), 80);
    ok(
      town().every(n => entOf(n.sid)),
      '街の住人が、みんな姿を見せる',
      town()
        .filter(n => !entOf(n.sid))
        .map(n => n.id),
    );
    await until(() => phase() === ph, 200);
    const seen = new Map(town().map(n => [n.id, []])),
      bad = [],
      open = [],
      T0 = now() - (from ? (PHASES[ph].sec - WD().life.left) * 20 : 0),
      far = { n: 0, max: 0, sum: 0 },
      jump = { max: 0, who: '' };
    const was = new Map();
    while (now() - T0 < to * 20 - 30) {
      await wait(2);
      p.teleport(c);
      for (const ids of WATCH)
        if (!standing(ids, p).length) open.push([LIFE[ids[0]].post, Math.round((now() - T0) / 20)]);
      for (const n of town()) {
        const e = entOf(n.sid);
        if (!e) {
          bad.push([n.id, 'いない']);
          continue;
        }
        const l = e.location,
          o = d3(l, n.loc);
        if (n.path) {
          far.n++;
          far.sum += o;
          far.max = Math.max(far.max, o);
        }
        const q = was.get(n.id);
        if (q) {
          const m = d3(q, l);
          if (m > jump.max) Object.assign(jump, { max: m, who: n.id });
        }
        was.set(n.id, l);
        const s = seen.get(n.id);
        if (n.spot && s && s.at(-1)?.[0] !== n.spot) s.push([n.spot, Math.round((now() - T0) / 20)]);
        // 体のまん中と頭が、ふさがったマスに入っていないか
        if (n.path && (now() - T0) % 6 < 2)
          for (const h of [0.9, 1.6]) {
            const b = d0().getBlock(up(l, h));
            if (b && !b.isAir && !HOLLOW.test(b.typeId) && !/door|gate|stairs|slab|lantern|chain|bed$/.test(b.typeId))
              bad.push([n.id, n.to, b.typeId.slice(10), ...['x', 'y', 'z'].map(k => +l[k].toFixed(1))]);
          }
      }
    }
    const want = n => {
      let l = LIFE[n.id].day[ph];
      return l.map(([s]) => s).at(-1);
    };
    ok(!bad.length, '歩いている間、壁や物にめりこまない', bad.slice(0, 12));
    ok(!open.length, '4つの門に、いつも門番がいる', open.slice(0, 12));
    ok(far.max < 0.8 && far.sum / far.n < 0.15, '個体の位置が、日課の計算と合っている', {
      平均: +(far.sum / far.n).toFixed(3),
      最大: +far.max.toFixed(2),
    });
    log('いちばん大きく動いた一歩', jump);
    const late = town().filter(n => ![].concat(want(n)).includes(n.spot));
    if (to === PHASES[ph].sec)
      ok(
        !late.length,
        '区切りの終わりには、みんな決まった居場所に着いている',
        late.map(n => [n.id, n.spot, n.to, want(n)]),
      );
    const off = town().filter(n => {
      const e = entOf(n.sid),
        s = MD.spots[n.spot];
      return n.spot && (!e || d3(e.location, s) > 0.3 || (e.getProperty('aster:pose') ?? 0) !== (s.pose ?? 0));
    });
    ok(
      !off.length,
      '着いた人は、その居場所の位置と姿勢になっている',
      off.map(n => [n.id, n.spot, entOf(n.sid)?.location, entOf(n.sid)?.getProperty('aster:pose')]),
    );
    const twice = {};
    for (const e of d0().getEntities({ type: 'aster:npc' })) {
      const k = /** @type {string} */ (e.getDynamicProperty('sid'));
      twice[k] = (twice[k] ?? 0) + 1;
    }
    ok(
      Object.values(twice).every(n => n === 1),
      '同じ人が2人いない',
      Object.entries(twice).filter(([, n]) => n > 1),
    );
    const ajar = () =>
      MD.paths.doors.filter(([x, y, z]) => {
        const b = d0().getBlock({ x, y, z });
        return (
          b?.permutation.getState('open_bit') &&
          !town().some(n => hd(n.loc, { x: x + 0.5, z: z + 0.5 }) < 2.4 && Math.abs(n.loc.y - y) < 2)
        );
      });
    // 扉を閉めるのは1秒ごとの見回りなので、だれかが通ったすぐあとなら、まだ開いている
    ok(await until(() => !ajar().length, 40), '通ったあとの扉は、閉まっている', ajar());
    log('回った所', Object.fromEntries([...seen].map(([k, v]) => [k, v.map(q => q.join(' ')).join(', ')])));
    ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
  },
  /** 門の番の交代。どの門も、空く時間がないか
   *  when: wake=夜が明ける前の朝(カイがおくれる)  dawn=夜が明けたあとの朝  eve=夜が明けたあとの夕方 */
  async gates(when) {
    await area('t', -72, -72, 72, 72);
    await wait(30);
    const p = await join('Mon', MD.warps.town);
    await begin(p);
    setup(p, 'sword', 5, 1, 0, 1, 0);
    P(p).d.main = when === 'wake' ? STEP.LIGHTS : STEP.FREE;
    P(p).invul = now() + 1e6;
    p.setGameMode(mc.GameMode.Spectator);
    let at = { x: 0.5, y: 82, z: 6.5 };
    await tp(p, at);
    if (when === 'wake') {
      turnTo(0);
      WD().life.left = PHASES[0].sec - 105;
    } else {
      WD().dawn = true;
      w.setTimeOfDay(when === 'dawn' ? 23100 : 11900);
      await wait(40);
    }
    await arrive();
    await until(() => WATCH.every(ids => standing(ids, p).length), 80);
    const open = [],
      both = Object.fromEntries(WATCH.map(ids => [LIFE[ids[0]].post, 0])),
      who = id => residents.get(id);
    /** f が合うまで、max ティックまで、4つの門を見張る */
    const look = async (max, f = () => false) => {
      for (let i = 0; i < max; i += 4) {
        if (f()) return true;
        await wait(4);
        p.teleport(at);
        for (const ids of WATCH) {
          const k = LIFE[ids[0]].post,
            n = standing(ids, p).length;
          if (!n) open.push([k, phase(), ...ids.map(id => [who(id).spot, who(id).to])]);
          if (n > 1) both[k] += 4;
        }
      }
      return f();
    };
    if (when === 'wake') {
      // 槍を忘れて門へ来るカイを、道で足止めする
      ok(await look(900, () => who('guard_w').path && who('guard_w').to === 'gate_w'), 'カイが、西門へ歩き出す');
      const go = detain('guard_w', p),
        rest = ['night_s', 'night_n', 'night_e'];
      ok(
        await look(2600, () => phase() === 1 && rest.every(id => !standing([id], p).length)),
        'ほかの3つの門では、夜の番が昼の番に代わる',
        rest.map(id => who(id).spot),
      );
      await look(200);
      ok(who('night_w').spot === 'gate2_w', 'カイが来るまで、ブルーノは西門を離れない', who('night_w').spot);
      at = up(MD.spots.gate_w, 3);
      p.teleport(at);
      go();
      ok(await look(1200, () => who('guard_w').spot === 'gate_w'), 'カイが、西門に着く', who('guard_w').spot);
      const T0 = now(),
        chats = CHATS.filter(c => c.who.join() === 'guard_w,night_w'),
        heard = new Set(),
        holds = () => entOf('n_guard_w')?.getProperty('aster:hold');
      ok(holds() === 0, '着いたとき、カイは槍を持っていない', holds());
      await look(900, () => {
        for (const [k, t] of chats.flatMap(c => c.t))
          if (entOf('n_' + chats[0].who[k])?.nameTag.includes(String(t))) heard.add(t);
        return !standing(['night_w'], p).length;
      });
      const took = now() - T0;
      ok(took >= RELIEF && took < RELIEF + 80, '2人が並んで、引きつぎをしてから代わる', took);
      const talk = chats.find(c => c.ph === 0).t.map(l => l[1]);
      ok(
        heard.size === talk.length && talk.every(t => heard.has(t)),
        '引きつぎの間に、朝の立ち話が最後まで聞こえる。夕方の話はまじらない',
        [...heard],
      );
      ok(holds() === HOLD.spear, 'カイの手に、槍が戻っている', holds());
    } else {
      await look(when === 'dawn' ? 2600 : 2800);
      const [on, off] = when === 'dawn' ? [0, 1] : [1, 0];
      ok(
        WATCH.every(ids => standing([ids[on]], p).length && !standing([ids[off]], p).length),
        when === 'dawn' ? '朝、夜の番が昼の番に代わる' : '夕方、昼の番が夜の番に代わる',
        WATCH.flat().map(id => [id, who(id).spot]),
      );
      ok(
        Object.values(both).every(n => n >= RELIEF - 20),
        'どの門でも、2人が並んで引きつぎをする',
        both,
      );
    }
    ok(!open.length, '4つの門に、いつも門番がいる', open.slice(0, 8));
    if (when === 'dawn') {
      // 昼の飯どき。夜の番は眠っているので、昼の番は門でパンをかじる
      pass(2);
      await wait(40);
      ok(
        WATCH.every(([a, b]) => standing([a], p).length && who(a).hold === 'bread' && who(b).pose === POSE.sleep),
        '昼の飯どきにも、昼の番は門にいる',
        WATCH.flat().map(id => [id, who(id).spot, who(id).hold]),
      );
    }
    ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
  },
  /** 街の人の個体は、日課の計算の位置にいるか、いないか。遠くに残った個体に、いまの姿勢だけが伝わらないか */
  async apart() {
    await area('t', -72, -72, 72, 72);
    await wait(30);
    const p = await join('Tooi', MD.warps.town);
    await begin(p);
    setup(p, 'sword', 5, 1, 0, 1, 0);
    P(p).d.main = STEP.FREE;
    P(p).invul = now() + 1e6;
    p.setGameMode(mc.GameMode.Spectator);
    let at = { x: 0.5, y: 82, z: 6.5 };
    await tp(p, at);
    WD().dawn = true;
    w.setTimeOfDay(23100);
    await wait(40);
    await arrive();
    const all = () => [...residents.values()].filter(n => d3(n.loc, MD.townCenter) < 75);
    await until(() => all().every(n => entOf(n.sid)), 80);
    /** 計算の位置とちがう所に見えている人。1秒ごとの見回りの間に歩く分は、数えない */
    const stray = () =>
      d0()
        .getEntities({ type: 'aster:npc' })
        .map(e => ({ e, n: residents.get(/** @type {string} */ (e.getDynamicProperty('sid')).slice(2)) }))
        .filter(({ e, n }) => n && d3(e.location, n.loc) > 5)
        .map(({ e, n }) => [n.id, n.spot ?? '→' + n.to, `${Math.round(e.location.x)},${Math.round(e.location.z)}`]);
    ok(all().every(n => entOf(n.sid)) && !stray().length, '街の人が、日課どおりの所にいる', stray());
    // 東門の外から、街の人が歩いていくのを見る。遠い人の個体は、道の途中に残らない
    at = { x: 100.5, y: 82, z: 0.5 };
    await tp(p, at);
    const left = [];
    turnTo(1);
    for (let i = 0; i < 700; i += 20) {
      await wait(20);
      p.teleport(at);
      left.push(...stray());
    }
    ok(!left.length, '遠くへ歩いていった人の個体が、道の途中に残らない', [left.length, ...left.slice(-6)]);
    // 夜の番が門に立っている間に、灯守が遠くへ行く。門のまわりは読み込まれなくなり、個体は門で眠りにつく
    at = { x: 40.5, y: 82, z: 0.5 };
    await tp(p, at);
    w.setTimeOfDay(23100);
    await until(() => phase() === 0, 60);
    pass(0);
    const post = MD.spots.gate2_e;
    ok(
      await until(() => standing(['night_e'], p).length && d3(entOf('n_night_e').location, post) < 1, 300),
      'ニルスが、東門に立っている',
      residents.get('night_e').spot,
    );
    const away = async () => {
      await tp(p, { x: 0.5, y: 82, z: 205.5 });
      w.tickingAreaManager.removeTickingArea('t');
      ok(await until(() => !d0().isChunkLoaded(post), 600), '遠くへ行くと、東門のまわりは読み込まれていない');
    };
    /** 東門へ戻って、しばらくの間に門の前に見えた人 */
    const back = async () => {
      at = { x: 90.5, y: 82, z: 0.5 };
      p.teleport(at);
      await area('t', -72, -72, 100, 72);
      const seen = [];
      for (let i = 0; i < 200; i += 2) {
        await wait(2);
        p.teleport(at);
        for (const e of d0().getEntities({ type: 'aster:npc', location: post, maxDistance: 8 }))
          seen.push([e.getDynamicProperty('sid'), e.getProperty('aster:pose')]);
      }
      return seen;
    };
    // 昼の飯どき、ニルスは寝台で眠っている
    for (const [what, f] of /** @type {[string, () => any][]} */ ([
      ['昼に戻ると', () => pass(2)],
      [
        'ワールドを開き直した形で戻ると',
        () => {
          for (const id of [...residents.keys()]) {
            residents.delete(id);
            undefine('n_' + id);
          }
          w.setTimeOfDay(6100);
        },
      ],
    ])) {
      await away();
      f();
      await wait(60);
      const n = residents.get('night_e');
      ok(n.pose === POSE.sleep && n.spot === 'guard_bed_n', '灯守のいない間に、ニルスは寝台へ移っている', n.spot);
      const seen = await back();
      ok(
        seen.some(([k]) => k === 'n_guard_e'),
        what + '、昼の番のフリーダが東門に立っている',
      );
      const bad = seen.filter(([, v]) => v === POSE.sleep);
      ok(!bad.length, what + '、東門の前で眠っている人がいない', [bad.length, bad[0]]);
      ok(!stray().length, what + '、日課とちがう所に残っている人がいない', stray());
      // もう一度、門に立たせてから試す
      p.teleport({ x: 40.5, y: 82, z: 0.5 });
      w.setTimeOfDay(23100);
      await until(() => phase() === 0, 60);
      pass(0);
      await until(() => standing(['night_e'], p).length && entOf('n_night_e'), 300);
    }
    ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
  },
  /** スキルを覚えると、その枠にあった持ち物がどこへ行くか */
  async hotbar() {
    await area('t', -24, -24, 24, 40);
    await wait(20);
    const p = await join('Waku', MD.warps.town);
    await begin(p);
    setup(p, 'sword', 1, 1, 0, 1, 0);
    const c = p.getComponent('minecraft:inventory').container,
      d = P(p).d,
      ids = skillsOf('sword'),
      row = () => Array.from({ length: 9 }, (_, i) => c.getItem(i)?.typeId.replace(/^aster:/, '') ?? '-'),
      find = id =>
        Array.from({ length: c.size }, (_, i) => c.getItem(i)).filter(x => x?.typeId === id && x.nameTag !== 'うめ草'),
      sum = id => find(id).reduce((a, x) => a + x.amount, 0),
      grow = lv => {
        while (d.lv < lv) gainExp(p, need(d.lv) - d.exp);
      },
      /** 空いている枠を、残り n 個になるまでうめる */
      fill = n => {
        for (let i = 0; i < c.size && c.emptySlotsCount > n; i++)
          if (!c.getItem(i) && !(i > 1 && i < 5)) {
            const s = new mc.ItemStack('minecraft:stick', 1);
            s.nameTag = 'うめ草';
            c.setItem(i, s);
          }
      };
    give(p, 'potion_s', 5);
    ok(c.getItem(2)?.typeId === 'aster:potion_s', 'もらった道具は、まだ覚えていないスキルの枠に入る', row());
    grow(5);
    ok(c.getItem(2)?.typeId === 'aster:skill_' + ids[1], '覚えたスキルが、枠に入る', row());
    ok(sum('aster:potion_s') === 5, '枠にあった道具が、消えない', [sum('aster:potion_s'), row()]);
    ok(row().includes('potion_s'), '道具は、ホットバーの空いた枠へ移る', row());
    // 本体の持ち物(グロウベリーなど)も、名前や数がそのまま残る
    for (let i = 0; i < c.size; i++) if (c.getItem(i)?.typeId === 'aster:potion_s') c.setItem(i);
    const s = new mc.ItemStack('minecraft:glow_berries', 7);
    s.nameTag = 'おみやげ';
    c.setItem(3, s);
    grow(12);
    ok(c.getItem(3)?.typeId === 'aster:skill_' + ids[2], '次のスキルも、枠に入る', row());
    const g = find('minecraft:glow_berries');
    ok(g.length === 1 && g[0].amount === 7 && g[0].nameTag === 'おみやげ', '本体の持ち物も、そのまま残る', row());
    // 持ち物がいっぱいのとき
    for (let i = 0; i < c.size; i++) if (c.getItem(i)?.typeId === 'minecraft:glow_berries') c.setItem(i);
    fill(0);
    c.setItem(4);
    give(p, 'ether_s', 3);
    ok(c.getItem(4)?.typeId === 'aster:ether_s' && !c.emptySlotsCount, '持ち物が、いっぱいになる', row());
    grow(20);
    ok(c.getItem(4)?.typeId === 'aster:skill_' + ids[3], '最後のスキルも、枠に入る', row());
    {
      const name = () => c.getItem(4)?.nameTag,
        a = name();
      d.sk[ids[3]] = 2;
      gearSync(p, true);
      ok(
        a === '§r§f星墜斬 Lv1' && name() === '§r§f星墜斬 Lv2',
        '持ち物の名前には、フリガナを付けない(上の行が、HUDに重なる)',
        [a, name()],
      );
    }
    ok(sum('aster:ether_s') === 0 && d.box?.ether_s === 3, '入りきらない道具は、あずかり箱へ入る', d.box);
    const b = new mc.ItemStack('minecraft:glow_berries', 7);
    c.setItem(8, b);
    gearSync(p);
    const near = d0().getEntities({ type: 'minecraft:item', location: p.location, maxDistance: 4 });
    ok(
      c.getItem(8)?.typeId === 'aster:notebook' &&
        near.some(e => {
          const x = e.getComponent('minecraft:item')?.itemStack;
          return x?.typeId === 'minecraft:glow_berries' && x.amount === 7;
        }),
      '入りきらない本体の持ち物は、足もとに置かれる',
      [row(), near.length],
    );
    ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
  },
  /** 名札は近くの敵だけに出るか。目盛りの幅がいつも同じか */
  /** 壁の見分け(core/util.js の wall)と、それを使う弾・名札・敵のねらい。向きや速さを変えても、壁の向こうへは届かない */
  async walls() {
    await area('g', -24, 90, 24, 150);
    await area('t', -24, -24, 24, 40);
    await area('s', -8, 200, 8, 224);
    await wait(20);
    const p = await join('Kabe', MD.warps.town);
    await begin(p);
    setup(p, 'bow', 5, 1, 0, 1, 0);
    P(p).d.main = STEP.LIGHTS;
    P(p).invul = now() + 1e6;
    // ほかの物のじゃまが入らないように、草原の上の、何もない空で試す
    const Y = d0().getTopmostBlock({ x: 0, z: 118 }).y + 41,
      Z = 118,
      lay = (a, b, t) =>
        d0().fillBlocks(
          new mc.BlockVolume({ x: a[0], y: Y + a[1], z: Z + a[2] }, { x: b[0], y: Y + b[1], z: Z + b[2] }),
          'minecraft:' + t,
        );
    await tp(p, { x: 0.5, y: Y - 40, z: Z + 0.5 });
    {
      // 1マスの石を、まわりのあらゆる向きと遠さからねらう。当たるはずの長さは、計算で分かる
      lay([0, 0, 0], [0, 0, 0], 'stone');
      const n = 600,
        bad = [];
      for (let i = 0; i < n; i++) {
        const h = 1 - (2 * i + 1) / n,
          r = Math.sqrt(1 - h * h),
          d = { x: r * Math.cos(i * 2.4), y: h, z: r * Math.sin(i * 2.4) },
          far = 1.8 + ((i * 7.3) % 17),
          at = {
            x: 0.5 + 0.37 * Math.sin(i * 1.7),
            y: Y + 0.5 + 0.37 * Math.sin(i * 2.3),
            z: Z + 0.5 + 0.37 * Math.sin(i * 3.1),
          },
          o = add(at, d, -far),
          t = Math.max(
            ...[
              [o.x, d.x, 0],
              [o.y, d.y, Y],
              [o.z, d.z, Z],
            ].map(([a, v, b]) => Math.min((b - a) / v, (b + 1 - a) / v)),
          ),
          hit = wall(o, d, t + 0.05);
        if (!hit || Math.abs(hit.dist - t) > 0.01 || wall(o, d, t - 0.05))
          bad.push([i, +t.toFixed(2), hit ? +hit.dist.toFixed(2) : '見落とし']);
      }
      ok(!bad.length, '壁は、どの向きと遠さから調べても、当たる所が正しく分かる', [
        `${bad.length}/${n}`,
        ...bad.slice(0, 4),
      ]);
    }
    // 床と、厚さ1マスの壁
    lay([-18, -1, -12], [18, -1, 14], 'stone');
    lay([-18, 0, 0], [18, 6, 0], 'stone');
    await tp(p, { x: 17.5, y: Y, z: Z + 12.5 });
    {
      const over = [],
        past = [],
        speeds = [0.38, 0.5, 0.64, 0.75, 1, 1.5, 1.9, 2.6], // 敵とボスと人の弾の、遅い物から速い物まで
        turns = [0, 20, 45, 65],
        { shot } = fx;
      // 弾の光は、弾とは別に、消えるまでまっすぐ飛ぶ。その行き先も見る
      fx.shot = (l, d, v, c, r) => {
        if (l.z + d.z * v * GLOW < Z + 0.99) past.push([+v.toFixed(2), +(l.z + d.z * v * GLOW - Z).toFixed(1)]);
        shot(l, d, v, c, r);
      };
      let n = 0,
        end = 0;
      for (const speed of speeds)
        for (const a of turns)
          for (let i = 0; i < 6; i++, n++) {
            const d = rotY({ x: 0, z: -1 }, a),
              far = 2 + i * 0.37;
            shoot({
              pos: add({ x: 0.5, y: Y + 1.3, z: Z + 1 }, d, -far),
              dir: { x: d.x, y: 0, z: d.z },
              speed,
              life: Math.ceil((far + 4) / speed),
              onEnd: q => {
                end++;
                if (q.z < Z + 0.99) over.push([speed, a, +(q.z - Z).toFixed(1)]);
              },
            });
          }
      await until(() => end === n, 200);
      fx.shot = shot;
      ok(end === n && !over.length, '弾は、どの速さと向きでも、壁で止まる', {
        撃った: n,
        終わった: end,
        抜けた: over.length,
        例: over.slice(0, 4),
      });
      ok(!past.length, '弾の光も、壁の向こうには見えない', [past.length, past.slice(0, 4)]);
    }
    const behind = { x: 0.5, y: Y, z: Z - 0.5 }; // 壁のすぐ裏
    let f = spawnFoe('goblin', behind, { lv: 5 });
    /** 敵 f を at に、人をそこから [x, z] だけ離れた所に立たせて、n ティック待つ。ほかの敵は消す(人を押して動かすため) */
    const hold = async (n, /** @type {number[]} */ [x, z], at = behind) => {
      for (let i = 0; i < n; i++) {
        if (!alive(f)) return '倒れた';
        f.e.teleport(at);
        p.teleport({ x: at.x + x, y: Y, z: at.z + z });
        for (const g of [...foes.values()]) if (g !== f) removeFoe(g);
        await wait(1);
      }
      return f.e.nameTag;
    };
    {
      // 壁へ向けて、人の胸の高さに撃った弾が、当たった数。人は、壁の面から z マスの所にいる
      const hits = async z => {
        let n = 0;
        for (const speed of [0.5, 0.64, 0.75, 1]) {
          const at = { x: -12.5, y: Y, z: Z + 10.5 },
            go = [0.5 - at.x, Z + 1 + z - at.z];
          await hold(6, go, at);
          P(p).invul = P(p).mercy = 0;
          shoot({
            src: f,
            pos: { x: 0.5, y: Y + 1.3, z: Z + 7 },
            dir: { x: 0, y: 0, z: -1 },
            speed,
            mult: 0.01,
            life: Math.ceil(12 / speed),
            onHit: () => n++,
          });
          await hold(Math.ceil(12 / speed), go, at);
        }
        P(p).invul = now() + 1e6;
        return n;
      };
      const back = await hits(-2.2),
        front = await hits(2.5);
      ok(!back && front === 4, '弾は、壁の裏の人には当たらず、手前の人には当たる', { 裏: back, 手前: front });
    }
    const spots = [
        [0, 9],
        [4, 5],
        [7, 7],
        [6.5, 7.5],
        [-9, 5],
      ],
      names = [];
    for (const s of spots) names.push(await hold(42, s));
    ok(
      names.every(t => t === ''),
      '壁のすぐ裏にいる敵の名札は、まっすぐでも斜めでも出ない',
      names.map((t, i) => [...spots[i], t.replace(/\n.*/, '')]),
    );
    removeFoe(f);
    // 弓の敵が、壁のすぐ裏に隠れた人を、斜めから撃ちはじめないか
    const open = { x: 7.5, y: Y, z: Z + 6.5 };
    f = spawnFoe('goblin_archer', open, { lv: 5 });
    const was = probe.shot;
    let shots = 0;
    probe.shot = o => {
      was?.(o);
      if (o.src === f) shots++;
    };
    await hold(130, [-7, -7], open);
    const hidden = shots;
    lay([-18, 0, 0], [18, 6, 0], 'air');
    shots = 0;
    await hold(130, [-7, -7], open);
    ok(!hidden && shots, '弓の敵は、壁の裏の人には撃たず、壁がなければ撃つ', { 壁あり: hidden, 壁なし: shots });
    probe.shot = was;
    const t = await hold(20, [7, 7]);
    ok(/弓ゴブリン/.test(t), '壁がなければ、同じ所から名札が見える', t);
  },
  async tags() {
    await area('g', -24, 90, 24, 150);
    await area('t', -24, -24, 24, 40);
    await area('s', -8, 200, 8, 224);
    await wait(20);
    const { bar, tagBar } = await import('./core/combat.js'),
      G = (await import('./data/glyph.js')).default,
      all = f => Array.from({ length: 101 }, (_, i) => f(i / 100));
    for (const [k, n, name] of /** @type {[string, number, string][]} */ ([
      ['h', 8, '自分のHP'],
      ['m', 6, '自分のMP'],
    ])) {
      const set = [0, 1, 2, 3, 4].map(i => G[k + i]),
        bs = all(v => bar(v, k, n)),
        sum = b => [...b].reduce((a, c) => a + set.indexOf(c), 0);
      ok(
        bs.every((b, i) => b.length === n && [...b].every(c => set.includes(c)) && (!i || sum(b) >= sum(bs[i - 1]))) &&
          sum(bs[0]) === 0 &&
          sum(bs[1]) === 1 &&
          sum(bs[100]) === n * 4,
        name + 'の目盛りは、残りの量にかかわらず同じ数のアイコンが並び、量に合わせて減る',
        [0, 1, 37, 63, 100].map(i => `${i}%→${sum(bs[i])}`),
      );
    }
    {
      const bs = all(v => tagBar(v));
      ok(
        bs.every(b => b.replace(/§./g, '') === G.tagCell.repeat(10)),
        '敵の名札の目盛りは、残りの量にかかわらず同じ文字が同じ数だけ並ぶ',
        [bs[0], bs[37], bs[100]],
      );
    }
    const p = await join('Fuda', MD.warps.town);
    await begin(p);
    const c = { x: 0.5, y: d0().getTopmostBlock({ x: 0, z: 118 }).y + 1, z: 118.5 };
    await tp(p, c);
    setup(p, 'bow', 5, 1, 0, 1, 0);
    P(p).d.main = STEP.LIGHTS;
    P(p).invul = now() + 1e6;
    const only = () => {
      for (const g of [...foes.values()]) if (g !== f) removeFoe(g);
    };
    const y = z => d0().getTopmostBlock({ x: 0, z: Math.floor(z) }).y + 1;
    let f = spawnFoe('goblin', { x: 0.5, y: y(c.z - 8), z: c.z - 8 }, { lv: 5 });
    const hold = async (n, dist) => {
      const z = c.z - dist,
        l = { x: 0.5, y: y(z), z };
      for (let i = 0; i < n; i++) {
        if (!alive(f)) return '倒れた';
        f.e.teleport(l);
        if (i % 5 === 0) {
          only();
          p.teleport(c);
        }
        await wait(1);
      }
      return f.e.nameTag;
    };
    let t = await hold(40, 8);
    ok(/ゴブリン/.test(t), '8マス: 名札が出る', t);
    t = await hold(50, 14);
    ok(t === '', '14マス: 出ない', t);
    t = await hold(40, 22);
    ok(t === '', '22マス: 出ない', t);
    {
      const zz = Math.floor(c.z - 4),
        y0 = Math.min(y(zz), c.y),
        set = [];
      for (let a = -3; a <= 3; a++)
        for (let b = 0; b < 6; b++) {
          const k = d0().getBlock({ x: a, y: y0 + b, z: zz });
          if (k.isAir || !/grass_block|dirt/.test(k.typeId)) {
            set.push([k.location, k.permutation]);
            k.setType('minecraft:stone');
          }
        }
      t = await hold(50, 8);
      ok(t === '', '8マスでも、壁の向こうなら出ない', t);
      for (const [l, q] of set) d0().getBlock(l).setPermutation(q);
    }
    await hold(10, 22);
    strike(p, f, 0.05);
    await wait(2);
    ok(/ゴブリン/.test(f.e.nameTag), '遠くても、攻撃を当てた相手には出る', f.e.nameTag.replace('\n', ' '));
    t = await hold(130, 22);
    ok(t === '', '当ててからしばらくすると消える', t);
    f = spawnFoe('sand_shaman', { x: 0.5, y: y(c.z - 8), z: c.z - 8 }, { lv: 5 });
    const kana = t => t.includes(OVER.呪い師);
    t = await hold(20, 8);
    ok(/砂の呪い師\n/.test(t) && kana(t), '倒したことのない敵の名前には、フリガナがある', t);
    await hold(50, 22);
    P(p).d.book.sand_shaman = 1; // 近くで見るより先に、遠くから当てる
    strike(p, f, 0.05);
    t = f.e.nameTag;
    ok(/砂の呪い師\n/.test(t) && !kana(t), '倒したことのある敵なら、遠くから当てた時も、フリガナがない', t);
    t = await hold(20, 8);
    ok(/砂の呪い師\n/.test(t) && !kana(t), '倒したことのある敵の名前には、フリガナがない', t);
    {
      const R = MD.dungeons.forest.rooms[3],
        l = R.rest;
      await area('f', l.x - 24, l.z - 24, l.x + 24, l.z + 24);
      const top = { x: l.x, y: d0().getTopmostBlock({ x: l.x, z: l.z }).y + 1, z: l.z };
      await tp(p, top);
      await until(() => entOf('rest_forest') && entOf('leave_forest'), 200);
      await wait(50);
      const g = () => ['rest_forest', 'leave_forest'].map(s => entOf(s)?.nameTag.split('\n')[0]);
      ok(
        g().every(x => x === ''),
        '迷宮の真上の地上からは、中の名札が透けて見えない',
        [Math.round(top.y - l.y), g()],
      );
      await tp(p, { x: l.x, y: l.y, z: l.z + 1.8 });
      await wait(50);
      ok(/灯の泉/.test(g()[0]) && /外への光/.test(g()[1]), '泉の前では、名札が見える', g());
    }
    ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
  },
  /** 画面に出る文をそのまま書き出す(文字の見え方の見本を描くため)。矢印の向きも確かめる */
  async texts() {
    await area('t', -72, -72, 72, 72);
    await area('s', -8, 200, 8, 224);
    await wait(20);
    const { hudText, arrow } = await import('./core/hud.js'),
      { note } = await import('./core/screen.js'),
      { openMenu } = await import('./systems/menu.js'),
      G = (await import('./data/glyph.js')).default;
    const p = await join('Moji', MD.warps.town);
    await begin(p);
    await tp(p, MD.warps.town);
    setup(p, 'sword', 12, 2, 1, 2, 0);
    const r = P(p),
      d = r.d;
    r.invul = now() + 1e6;
    Object.assign(d, {
      main: STEP.LIGHTS,
      gold: 1350,
      cnt: 0,
      stars: [0, 1, 2],
      chests: ['plains_f0'],
      clear: { forest: 1 },
      hunts: [
        { k: 'goblin', n: 5, c: 5 },
        { k: 'wolf', n: 7, c: 3 },
      ],
      ap: 3,
      sp: 2,
    });
    for (const k of ['gel', 'fang', 'wood']) d.mats[k] = 12;
    d.sub.toto = 2;
    const o = p.location,
      seen = [];
    for (let i = 0; i < 8; i++) {
      p.teleport(o, { rotation: { x: 0, y: i * 45 } });
      await wait(3);
      const v = p.getViewDirection(),
        a = arrow(p, { x: o.x, y: o.y, z: o.z + 50 }),
        fr = v.z,
        ri = v.x;
      /* 南の目印は、前へ v.z・右へ v.x の向きにある */ const want =
          (Math.round((Math.atan2(ri, fr) / Math.PI) * 4) + 8) % 8,
        got = [0, 1, 2, 3, 4, 5, 6, 7].findIndex(q => G['dir' + q] === a);
      /* dir0=前 から時計回り */ seen.push(got);
      ok(got === want, `体の向き${i * 45}度のとき、南の目印の矢印`, {
        矢印: ['前', '右前', '右', '右後ろ', '後ろ', '左後ろ', '左', '左前'][got],
        番号: [got, want],
      });
    }
    ok(new Set(seen).size === 8, '矢印は8方向とも違う', seen.join(' '));
    const f0 = auto.fn,
      out = (k, t) => log('TEXT', { k, t });
    const h = hpC(p);
    for (const v of [1, 0.63, 0.04]) {
      h.setCurrentValue(h.effectiveMax * v);
      d.mp = S(p).maxMp * v;
      out('HUD', hudText(p));
    }
    note(p, `§e${G.star} 星のかけら 4 / ${MD.stars.length}`);
    out('HUD', hudText(p));
    note(p, '§6灯籠 2 / 4');
    out('HUD', hudText(p));
    full(p);
    auto.fn = (q, s) => {
      out('FORM', { title: s.title, body: s.body, buttons: s.buttons ?? s.fields?.map(f => f.t) });
      return f0(q, s);
    };
    const vis = visit(p);
    pf(/能力・スキル/, /装備・持ち物/, /クエスト/, /地図/, /遊び方/);
    openMenu(p);
    await wait(10);
    await until(() => !r.ui, 400);
    pf(/武器を鍛える/);
    await vis('smith');
    pf(/ギルドの仕事/);
    await vis('guild');
    pf(/報告する/);
    await vis('kid');
    auto.fn = f0;
    ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
  },
  /** 光の橋: 落ち葉や草があっても全部のマスにかかり、歩いて渡れるか */
  async bridge() {
    await area('c', -20, -306, 20, -205);
    await area('t', -24, -24, 24, 40);
    await area('s', -8, 200, 8, 224);
    await wait(20);
    const p = await join('Hashi', MD.warps.town);
    await begin(p);
    await tp(p, MD.warps.town);
    setup(p, 'sword', 26, 5, 0, 5, 0);
    P(p).d.main = STEP.CAPE;
    P(p).invul = now() + 1e6;
    const moon = w.getMoonPhase();
    for (const k of LIGHT_IDS) WD().lights[k] = 1;
    await wait(10);
    ok(w.getTimeOfDay() === TIMES[4], '4つの星灯が戻ったときの空', w.getTimeOfDay());
    const cs = MD.bridge.steps.map(([z, S]) => ({ z, y: Math.ceil(S / 2) - 1 })),
      junk = ['leaf_litter', 'short_grass', 'azalea_leaves', 'snow_layer', 'red_mushroom'];
    let put = 0;
    for (const [i, c] of cs.entries())
      for (let x = -MD.bridge.w; x <= MD.bridge.w; x++) {
        const b = d0().getBlock({ x: MD.bridge.x + x, y: c.y, z: c.z });
        if (b?.isAir && (i < 8 || i % 9 === 0)) {
          b.setType('minecraft:' + (i < 8 ? junk[(i + x + 5) % 5] : 'azalea_leaves'));
          put++;
        }
      }
    log('じゃまな物を置いた', put);
    const W = WD();
    await tp(p, MD.cape);
    ok(await until(() => W.bridge && !P(p).scene, 700), '光の橋がかかる場面が終わる');
    await wait(20);
    const hole = [];
    for (const c of cs)
      for (let x = -MD.bridge.w; x <= MD.bridge.w; x++) {
        const b = d0().getBlock({ x: MD.bridge.x + x, y: c.y, z: c.z });
        if (b?.typeId !== 'aster:bridge' && !/stone|dirt|grass_block|brick|quartz|sand|deepslate/.test(b?.typeId ?? ''))
          hole.push([x, c.y, c.z, b?.typeId]);
      }
    ok(!hole.length, '橋のマスは、ひとつも欠けていない', hole.slice(0, 8));
    let low = 99;
    const t0 = now();
    await tp(p, { x: 0.5, y: MD.cape.y, z: MD.cape.z });
    for (let i = 0; i < 260 && p.location.z > -293; i++) {
      if (i % 5 === 0) p.moveToLocation({ x: 0.5, y: p.location.y, z: Math.max(-296, p.location.z - 8) }, { speed: 1 });
      await wait(2);
      low = Math.min(low, p.location.y);
    }
    p.stopMoving();
    ok(p.location.z <= -292 && p.location.y > 99 && low > MD.cape.y - 1.2, '岬から城まで、歩いて渡れる', {
      秒: (now() - t0) / 20,
      着いた所: ['x', 'y', 'z'].map(k => +p.location[k].toFixed(1)),
      いちばん低い所: +low.toFixed(1),
    });
    ok(w.getTimeOfDay() === NIGHT && w.getMoonPhase() === moon, '城では夜が深くなり、月の形は変わらない', [
      w.getTimeOfDay(),
      moon,
      w.getMoonPhase(),
    ]);
    await tp(p, MD.warps.town);
    await wait(10);
    ok(w.getTimeOfDay() === TIMES[4], '街へ帰ると、空も元の明るさに戻る', w.getTimeOfDay());
    // 街で「はじめからやり直す」と、遠くて読みこまれていない橋は、その場では消せない
    const built = () =>
        cs.flatMap(c =>
          Array.from({ length: MD.bridge.w * 2 + 1 }, (_, i) =>
            d0().getBlock({ x: MD.bridge.x + i - MD.bridge.w, y: c.y, z: c.z }),
          ).filter(b => b?.typeId === 'aster:bridge'),
        ).length,
      glow = () => LIGHT_IDS.filter(k => d0().getBlock(MD.beacons[k])?.typeId.includes(MD.beacons[k].glass));
    ok(built() > 250 && glow().length === 4, 'やり直す前: 橋がかかり、4つの星台に灯がともっている', [built(), glow()]);
    w.tickingAreaManager.removeTickingArea('c');
    ok(await until(() => cs.every(c => !loaded({ x: 0, y: c.y, z: c.z })), 1200), '橋の所が、読みこまれていない');
    (await import('./systems/player.js')).restart(p);
    ok(!glow().length, 'やり直すと、星台の灯は消える', glow());
    await begin(p);
    await area('c', -20, -306, 20, -205);
    await tp(p, { x: 0.5, y: MD.cape.y, z: MD.cape.z + 10 });
    ok(await until(() => cs.every(c => loaded({ x: 0, y: c.y, z: c.z })), 400), 'もう一度、橋の所を読みこむ');
    await wait(90);
    ok(!built(), 'やり直したあとに岬へ行くと、光の橋はなくなっている', built());
    ok(!errors.length, 'スクリプトエラーなし', errors.slice(0, 3));
  },
  /**
   * ボスの技と変わり目を、1つずつ使わせる。dungeon:<迷宮>:<職業>:moves から動く。L は setup に渡す強さ
   *   part … 'moves' なら技と変わり目だけ、'traits' なら、よけ方と反撃の決まりだけ。最後のボスは技が多く、時間がかかるので、2つに分けて同時に動かす
   */
  async moves(p, B, L, part) {
    if (part === 'doom') return void (await T.doom(p, B));
    const { f, K, D, A } = B,
      nox = /nox/.test(B.type),
      both = [p],
      // 2人とも、よけずに受け続ける。倒れるとボスの間から出されてしまうので、確かめる間は、いつも満タンにしておく
      nurse = sys.runInterval(() => {
        for (const x of both) if (x.isValid && P(x).d.cls) full(x);
      }, 1),
      // 当たればかならず倒れる大技では、倒れたことだけを書きとめて、その場で起こす
      fell = new Set(),
      ko = on.knockout,
      q = await join('Ban', B.R.spots[0]);
    both.push(q);
    on.knockout = (x, src) => {
      if (!both.some(y => y.id === x.id)) return ko(x, src);
      fell.add(x.id);
      P(x).ko = false;
    };
    const hits = new Map(both.map(x => [x.id, []])),
      hurt = probe.hurt,
      things = () => d0().getEntities({ type: 'aster:scenery' }),
      last = K.phases.length;
    await begin(q);
    setup(q, 'bow', ...L);
    probe.hurt = (x, d, k, m, src) => {
      hurt(x, d, k, m, src);
      if (k === 'skill') hits.get(x.id)?.push(m);
    };
    await tp(q, add(A, { x: 0, y: 0, z: -1 }, 9));
    ok(await until(() => P(q).dg === D.k, 100), '2人目が加わる');
    /** いまの技が終わるまで待つ。each は、待つ間に2ティックごとに呼ぶ */
    const finish = async (what, each, max = 700) => {
      await until(() => B.busy, 60, 1);
      const t0 = now(),
        done = await until(() => (each?.(now() - t0), !B.busy), max),
        tick = now() - t0;
      // 性質(姿勢)の変更は、次のティックに届く
      await wait(2);
      const l = f.e.location;
      ok(
        done &&
          alive(f) &&
          !f.invul &&
          !f.away &&
          (f.onHit ?? null) === hook &&
          f.mod === 1 &&
          !B.tipT &&
          !f.e.getProperty('aster:pose') &&
          hd(l, A) < A.r &&
          // 城の舞台には、玉座へ上がる段がある
          Math.abs(l.y - B.y) < 2.5,
        what,
        { tick, 距離: +hd(l, A).toFixed(1), 高さ: +(l.y - B.y).toFixed(1), 物: things().length },
      );
    };
    const only = async (id, what, each, max) => {
      const free = { when: () => true, needs: null, fill: null, many: null, few: null, cool: 0, late: 0 };
      B.K = { ...K, moves: { [id]: { ...K.moves[id], ...free } } };
      B.last = null;
      for (const l of hits.values()) l.length = 0;
      fell.clear();
      f.next = 0;
      await finish(what, each, max);
      f.next = Infinity;
    };
    /** 段階 n+1 への変わり目 */
    const turn = async (n, each) => {
      f.next = Infinity;
      for (const l of hits.values()) l.length = 0;
      fell.clear();
      setFoeR(f, K.phases[n - 1].at - 0.02);
      await finish(`${n}つめの変わり目`, each, 1200);
      f.next = Infinity;
      setFoeR(f, n < last ? K.phases[n].at + 0.05 : 0.2);
      dismiss();
    };
    /** 呼ばれた敵を消す。ほかの技の確かめの、じゃまになるため */
    const dismiss = () => {
      for (const x of [...foes.values()]) if (x !== f) removeFoe(x);
    };
    const got = (x, m) => hits.get(x.id).includes(m);
    f.next = Infinity;
    await until(() => !B.busy, 400, 1);
    // 終わった技が、次の技の時刻を入れている
    f.next = Infinity;
    // 離れた所から撃つ人への撃ち返し(bosses/index.js)は、戦いの間、ずっと付いている。技の途中で見ると、構えの間だけの処理と取りちがえる
    const hook = f.onHit ?? null;
    if (part === 'traits') {
      B.phase = last;
      setFoeR(f, 0.2);
    }
    for (let n = part === 'traits' ? Infinity : 0; n <= last; n++) {
      if (n) {
        let hid = false;
        // ノクスの変わり目: 奇数番めは灯籠をともし、偶数番めは何もしない。真体の闇では、1人だけが灯籠のそばにいる
        const lamps = nox && n % 2 ? B.R.lamps : [],
          need = B.type === 'boss_nox' ? 4 : 1,
          mods = new Set();
        await turn(n, t => {
          mods.add(f.mod);
          const j = lamps.findIndex((_, j) => !B.lamps[j]);
          if (/灯籠/.test(B.tipT ?? '') && t % 10 < 2 && B.lamps.filter(v => v).length < need && j >= 0)
            touch(p, entOf('dl_' + j));
          if (lamps.length && B.lamps.some(v => v)) p.teleport(lamps[B.lamps.findLastIndex(v => v)]);
          // 吹雪: 1人は氷の柱の陰へ、1人は何もない所に立つ
          if (!/氷の柱の陰/.test(B.tipT ?? '')) return;
          hid = true;
          p.moveToLocation(shade(B, p), { speed: 1 });
          if (hd(q.location, A) > 6) q.teleport(add(A, { x: 0, y: 0, z: -1 }, 5));
        });
        if (hid) ok(!got(p, 2.8) && got(q, 2.8), '吹雪は、氷の柱の陰でだけしのげる', [...hits.values()]);
        if (nox)
          ok(
            lamps.length
              ? !fell.has(p.id) && fell.has(q.id) === (need === 1) && [1.35, 1.25].some(m => mods.has(m))
              : fell.size === 2 && B.lamps.every(v => v),
            !lamps.length
              ? '灯籠をともさないと、みんな倒れる'
              : need > 1
                ? '四つの灯籠をともせば、だれも倒れず、攻めどきになる'
                : 'ともした灯籠のそばにいる人だけが助かり、攻めどきになる',
            [fell.size, ...mods],
          );
      }
      // 2つめの段階は、技の中身が3つめと同じで、回数だけが違う
      if (n === 1) continue;
      for (const id in K.moves) {
        const m = K.moves[id];
        if (![0, 20].some(d => m.when(d, B))) continue;
        await tp(p, add(A, { x: 1, y: 0, z: 0.2 }, 5));
        await tp(q, add(A, { x: -0.3, y: 0, z: -1 }, 9));
        const first = m.needs?.[2] ?? m.many?.[1];
        if (first) await only(first, `段階${n + 1} ${id} の前の ${first}`);
        if (m.many)
          ok(await until(() => crowd(B).length >= m.many[0], 100), `${id} の前に、手下がそろう`, crowd(B).length);
        await only(id, `段階${n + 1} ${id}`);
        await wait(16);
        dismiss();
        if (nox) {
          const doom = ['cage', 'fangs', 'comet', 'feast'].includes(id);
          ok(
            doom === fell.size > 0,
            doom ? '大技は、立っていると、かならず倒れる' : 'ふつうの技では、1度では倒れない',
            [fell.size, ...hits.values()],
          );
        }
      }
    }
    if (part !== 'moves') await T.traits(p, q, B, { only, got, hits, fell });
    // 倒すと、舞台の物はみな片付く
    raise('root', add(A, { x: 1, z: 0 }, 6), { stay: 20 });
    f.next = Infinity;
    await until(() => !B.busy, 400);
    B.props.add(raise('ice', add(A, { x: 0, z: 1 }, 6), { stay: Infinity, solid: true }));
    await wait(10);
    strike(p, f, 1e6);
    // ノクスは、倒すと真体が現れる
    ok(await until(() => D.boss !== B, 400), 'ボス撃破');
    sys.clearRun(nurse);
    on.knockout = ko;
    ok(await until(() => !things().length, 100), '舞台に出した物が、残らない', things().length);
  },
  /**
   * 最後のボスの大技を、ほかの技にまぜて、何度も使わせる。前の技の残り・鼓動・薬への喰らいつきが、どう重なっても、見てすぐに走る人は倒れない
   *   traits の試験では、ほかの攻撃が何も残っていない所から始まるので、重なりは分からない
   */
  async doom(p, B) {
    const { f, K, A } = B,
      ko = on.knockout,
      big = ['cage', 'fangs', 'comet', 'feast'],
      caught = [],
      steps = []; // さいごの2秒ほどの足どり
    let n = 0,
      last = null,
      fell = false,
      leaps = 0,
      sip = now() + 60;
    on.knockout = (x, src) => {
      if (x.id !== p.id) return ko(x, src);
      fell = true;
      P(x).ko = false;
    };
    B.K = {
      ...K,
      moves: Object.fromEntries(
        Object.entries(K.moves).map(([k, m]) => [k, big.includes(k) ? { ...m, w: 20, cool: 0, late: 0 } : m]),
      ),
    };
    B.phase = K.phases.length;
    const t0 = now();
    while (now() - t0 < 20 * 150) {
      setFoeR(f, 0.2);
      full(p);
      if (B.last !== last) {
        last = B.last;
        if (big.includes(last)) n++;
      }
      if (now() > sip && !B.quiet) {
        sip = now() + 160;
        give(p, 'potion_s', 1);
        P(p).cd.item = 0;
        consume(p, 'potion_s');
      }
      bot(p, { range: 60, dodge: 1, quick: true, A, ...obey(B, p) });
      const red = zones.some(z => z.m === FATAL && z.end > now() - 3),
        air = !p.isOnGround;
      if (red && air) leaps++;
      steps.push(
        [
          now() - t0,
          (p.location.x - A.x).toFixed(1),
          (p.location.z - A.z).toFixed(1),
          red ? '赤' : '',
          air ? '跳' : '',
        ].join(' '),
      );
      if (steps.length > 40) steps.shift();
      if (fell) {
        fell = false;
        caught.push(last);
        log('  倒れるまでの足どり [ティック, 場所]', last, B.tipT, steps.join(' / '));
      }
      await wait(2);
    }
    on.knockout = ko;
    // 回数は、職業と技の順で変わる。何度も使わせていることが分かればよい
    ok(n > 4 && !caught.length, '大技は、ほかの技にまざっても、見てすぐに走りだせば、かならずよけられる', {
      大技: n,
      倒れた: caught,
      赤い間に跳んだ: leaps,
    });
  },
  /** ボスごとの、よけ方と反撃の決まり */
  async traits(p, q, B, { only, got, hits, fell }) {
    const { f, A, type } = B,
      both = [p, q],
      run = (x, l) => x.moveToLocation(l, { speed: 1 }),
      at = (x, z) => ({ x: A.x + x, y: A.y, z: A.z + z }),
      beating = () => mouths(B).length && shocks.some(s => now() - s.t0 < 12),
      /** 呼んだ手下がそろうか。n は1人で戦うときの数で、2人なら2体ふえる。倒しても、お金と素材は出ない */
      gang = async (kind, n) => {
        const all = () => crowd(B).filter(x => x.type === kind),
          { d } = P(p),
          purse = () => JSON.stringify([d.gold, d.mats]);
        ok(await until(() => all().length === n + 2, 100), `手下が${n + 2}体そろう`, all().length);
        const [x] = all(),
          had = purse();
        strike(p, x, 1e6);
        await until(() => !alive(x), 40);
        ok(!alive(x) && purse() === had, '手下を倒しても、お金と素材は出ない', [had, purse()]);
      };
    // 技の間も続く攻撃は、ほかの確かめのじゃまになるので、さいごにまとめて見る
    f.next = Infinity;
    B.solo = true;
    await wait(40);
    if (type === 'boss_anubir') {
      // 人を追って、舞台の端まで歩いていることがある
      f.e.teleport(at(0, 8));
      await tp(p, at(5, 0));
      await tp(q, at(-6, 0));
      await only('army', '墓の軍勢');
      await gang('mummy', 12);
      // 1人のそばの兵は、破裂する前に倒す。もう1人のそばの兵は、残しておく
      const [a, b, ...rest] = crowd(B);
      for (const x of rest) removeFoe(x);
      await tp(p, at(8, 0));
      // なぐられると、押されて円から出たり、傷のあとの無敵で破裂に当たらなかったりする。ボスと兵を手の届かない所に置き、すぐに始める
      f.e.teleport(at(0, 8));
      a.e.teleport(at(9, 0));
      b.e.teleport(at(-9, 0));
      q.teleport(at(-6.5, 0));
      await only('ruin', '砂に還れ', t => t > 14 && alive(a) && strike(p, a, 1e6));
      ok(!got(p, 2.1) && got(q, 2.1) && !crowd(B).length, '先に倒した兵は破裂せず、残った兵は破裂して消える', [
        ...hits.values(),
        crowd(B).length,
      ]);
      // 流砂: 走り続けた人は逃げられ、立っていた人は噴き上げられる
      await tp(p, at(5, 0));
      await tp(q, at(-6, 0));
      f.e.teleport(at(0, 8));
      await only('quicksand', '流砂', t => t > 8 && run(p, at(16, 0)));
      await wait(40);
      ok(!got(p, 2.3) && got(q, 2.3), '流砂は、走り続ければ逃げられる', [...hits.values()]);
    }
    if (type === 'boss_fenris') {
      f.e.teleport(at(-7, 0));
      await tp(p, at(7, 0));
      await tp(q, at(7, 1));
      const s = raise('ice', at(0, 0), { stay: Infinity, solid: true });
      B.props.add(s);
      await until(() => s.solid, 60);
      let down = false;
      await only('dash', '氷の柱への突進', () => (down ||= f.mod > 1 && f.e.getProperty('aster:pose') === 2));
      ok(down && s.over && f.e.isValid, '突進が氷の柱にぶつかると、氷の柱が砕け、ひるむ', [down, s.over]);
      await only('hunt', '群れの狩り');
      await gang('frost_wolf', 9);
    }
    if (type === 'boss_volga') {
      // なぐられると、傷のあとの無敵で焼かれず、押されて場所も変わる。確かめる間は、手の届かない所に止めておく
      f.e.teleport(at(0, 0));
      f.e.triggerEvent('aster:hold');
      // 溶岩に変わったふち: 立ち続けると焼かれ、すぐに出れば傷つかない
      const burnt = async (x, l, n) => {
        // 前の技で押されて、もう溶岩の上にいることがあるので、先に足場へ戻す
        await tp(x, at(0, 8));
        hits.get(x.id).length = 0;
        for (let i = 0; i < n; i++) {
          x.teleport(l);
          await wait(1);
        }
        x.teleport(at(0, 8));
        await wait(4);
        return got(x, BURN);
      };
      ok(B.rim === 2 && !molten(B, at(8, 0)) && molten(B, at(11, 0)), '足場が、ふちから2段、溶岩に変わっている', B.rim);
      ok(!(await burnt(p, at(12, 0), 5)), '溶岩の床は、すぐに出れば傷つかない', hits.get(p.id));
      ok(await burnt(q, at(-12, 0), 14), '溶岩の床に立っていると、焼かれる', hits.get(q.id));
      // 焼かれるたびにヴォルガから離れる向きへ弾かれると、奥へ押しもどされて、出られない
      await tp(p, at(14, 0));
      run(p, at(3, 0));
      ok(await until(() => !molten(B, p.location), 40, 1), '焼かれても、走れば溶岩の床から出られる', hd(p.location, A));
      p.stopMoving();
      f.e.teleport(at(0, -5));
      await tp(p, at(0, 5));
      hits.get(p.id).length = 0;
      pool(B, at(0, 5), 2, 40);
      await wait(34);
      ok(got(p, 0.32) && hd(p.location, at(0, 5)) < 0.5, '燃える床に立っていると、焼かれるが、弾かれない', [
        ...hits.get(p.id),
        hd(p.location, at(0, 5)),
      ]);
      f.e.triggerEvent('aster:go');
      // 溶岩の絵は、個体が消える前に、新しい物と入れかわる
      const old = B.brim.map(b => b.s);
      for (const b of B.brim) b.t -= 2000;
      await wait(20);
      ok(
        old.every(s => s.over) && props(B, 'rim').length === 1 && props(B, 'rim2').length === 1,
        '溶岩の絵が入れかわる',
        [old.map(s => s.over), props(B, 'rim').length, props(B, 'rim2').length],
      );
      f.e.teleport(at(0, 0));
      await tp(p, at(8.5, 0));
      await tp(q, at(-6, 0));
      let far = 0;
      await only('gust', '翼の突風', t => {
        if (t > 8) run(p, at(0, 0));
        far = Math.max(far, hd(q.location, A));
      });
      ok(!got(p, 2.7) && got(q, 2.7), '突風は、まん中へ走れば耐えられ、立っていると燃えるふちへ運ばれる', [
        ...hits.values(),
        far,
      ]);
    }
    if (type === 'boss_zephyr') {
      f.e.teleport(at(0, 0));
      await tp(p, at(3, 0));
      await tp(q, at(-8, 0));
      await only('muster', '黒騎士の召集');
      ok(got(q, 2), '囲まれたまま立っていると、いっせいに突かれる', [...hits.values()]);
      ok(
        await until(() => both.some(x => got(x, 1.7) || got(x, 1.8)), 300),
        '召集された騎士は、大きく払うか、長く突きぬける',
        [...hits.values()],
      );
      await gang('black_knight', 9);
      for (const x of crowd(B)) removeFoe(x);
      await only('muster', '黒騎士の召集をしりぞける', t => {
        if (t > 14) for (const x of crowd(B)) strike(p, x, 1e6);
      });
      ok(!got(q, 2) && !crowd(B).length, '先に倒した騎士は、突いてこない', [...hits.values()]);
      f.e.teleport(at(4, 0));
      await tp(p, at(4, 3));
      await tp(q, at(-5, 0));
      let stuck = 0;
      await only('toss', '投げ剣', () => (stuck = Math.max(stuck, props(B, 'blade').length)));
      ok(stuck === 5 && got(q, 2.3) && got(q, 2.1), '投げた5本の剣が壁に刺さり、人をつらぬいて戻ってくる', [
        stuck,
        ...hits.values(),
      ]);
      for (const hit of [true, false]) {
        f.e.teleport(at(0, 0));
        await tp(p, at(2.5, 0));
        await tp(q, at(-9, 0));
        const mods = new Set(),
          poses = new Set();
        let struck = false;
        await only('ward', hit ? '構えに斬りかかる' : '構えを見送る', t => {
          mods.add(f.mod);
          poses.add(f.e.getProperty('aster:pose'));
          if (!hit || t <= 18 || struck) return;
          struck = true;
          strike(p, f, 1);
        });
        await wait(20);
        ok(mods.has(0.1) && poses.has(3), '受けの構えの間は、ほとんど効かない', [...mods]);
        ok(
          hit ? got(p, 3) && !poses.has(2) : !got(p, 3) && mods.has(1.3) && poses.has(2),
          hit ? '構えに斬りかかると、背後から斬り返される' : '手を出さなければ、構えがくずれて攻めどきになる',
          [[...mods], [...poses], hits.get(p.id)],
        );
      }
    }
    if (/nox/.test(type)) {
      // 大技は、なぐられる近さに立っていても、見てすぐに走りだせば、かならず逃げきれる
      const near = type === 'boss_nox' ? 2.4 : 3.6,
        caught = [];
      for (const id of [type === 'boss_nox' ? 'cage' : 'comet', 'fangs', 'feast'])
        for (let i = 0; i < 3; i++) {
          f.e.teleport(at(0, 0));
          await tp(p, at(near, 0));
          await tp(q, at(0, near));
          for (const x of both) P(x).B = null;
          // 走りながら撃つので、倒してしまわないように、体力をもどす
          setFoeR(f, 0.2);
          await only(id, `大技 ${id} を走ってよける`, () => {
            for (const x of both) bot(x, { range: 60, dodge: 1, quick: true, calm: true, A, ...stream(B, x) });
          });
          if (fell.size) caught.push([id, i, ...both.map(x => fell.has(x.id))]);
        }
      ok(!caught.length, '大技は、見てすぐに走りだせば、かならずよけられる', caught);
      const r = P(p),
        top = B.K.phases.at(-1).at,
        /** 残りの体力が from のとき、1度当てて、ふえた分 */
        eaten = async (from, guard = 0) => {
          setFoeR(f, from);
          Object.assign(r, { mercy: 0, invul: 0, guard: guard && now() + guard });
          hurtPlayer(p, f, 1);
          await wait(2);
          const n = foeR(f) - from;
          r.guard = 0;
          await wait(12);
          return +n.toFixed(4);
        },
        fed = [await eaten(0.1), await eaten(0.1, 20), await eaten(top - 0.001), await eaten(top + 0.02)];
      ok(
        fed[0] > 0.002 && fed[1] === 0 && fed[2] > 0 && fed[2] < 0.002 && fed[3] === 0,
        '攻撃が当たると、体力を取りもどす。受け流したときと、段階のはじまりまでもどったあとは、ふえない',
        fed,
      );
      setFoeR(f, 0.2);
      /** 薬を使う。足もとに開いた口の広さ(使った時と、技が終わったあと)と、追う弾が飛んできたか */
      const drink = async o => {
        give(p, 'potion_s', 1);
        hpC(p).setCurrentValue(hpC(p).effectiveMax * 0.4);
        Object.assign(r, { invul: now() + 60, cd: { ...r.cd, item: 0 } });
        B.bites.length = 0;
        Object.assign(B, o);
        const l = { ...p.location },
          open = () => mouths(B).find(s => hd(s.l, l) < 0.5)?.r ?? 0,
          used = consume(p, 'potion_s'),
          first = open();
        await wait(8);
        const shot = flying().some(s => s.target?.id === p.id);
        Object.assign(B, { quiet: false, apart: false });
        await wait(4);
        const then = open();
        await wait(40);
        return used && [first, then, shot];
      };
      // 歩いて近づくと、撃たれない間合いに入ってしまうので、止めておく
      f.e.teleport(at(0, 0));
      f.e.triggerEvent('aster:hold');
      await tp(p, at(10, 0));
      B.sips?.clear();
      const bit = [await drink({}), await drink({}), await drink({ apart: true }), await drink({ quiet: true })];
      ok(
        `${bit}` === '4.2,4.2,false,5.2,5.2,true,0,6.2,true,0,0,false',
        '戦いの中で薬を使うと、喰らいついてくる。続けて使うと、大きな口が開き、追う弾も来る。逃げ道のせまい技の間は、終わってから口が開き、大技の間は、来ない',
        bit,
      );
    }
    if (type === 'boss_nox') {
      /** 大技を受けて倒れるか。k は、効かせておく守り */
      const falls = async k => {
        const r = P(p);
        r.guard = r.mercy = r.invul = 0;
        if (k) r[k] = now() + 40;
        fell.clear();
        hurtPlayer(p, f, FATAL);
        await wait(4);
        r.guard = r.mercy = r.invul = 0;
        return fell.has(p.id);
      };
      const l = [];
      for (const k of [null, 'guard', 'mercy', 'invul']) l.push(await falls(k));
      ok(`${l}` === 'true,true,true,false', '大技は、受け流しでも防げない。スキルの無敵だけが効く', l);
    }
    const [what, seen] = {
      boss_anubir: ['ミイラ兵が、砂の中から起き上がる', () => crowd(B).length > 1],
      boss_fenris: ['群れの幻が走りぬける', () => props(B, 'wolf').length],
      boss_volga: ['噴石が降り続ける', () => B.falls.length > 1],
      boss_zephyr: ['残影が斬りかかる', () => props(B, 'shade').length],
      boss_nox: ['足もとに口が開き、影の波が広がる', beating],
      boss_nox2: ['足もとに口が開き、影の波が広がる', beating],
    }[type] ?? [null];
    if (!what) return;
    for (const x of crowd(B)) removeFoe(x);
    await until(() => !B.busy, 400);
    B.solo = false;
    ok(await until(seen, 160), `技を使っていない間も、${what}`);
    if (!/nox/.test(type)) return;
    // ほかの技を使わせずに、大技の間と同じにする
    B.busy = B.quiet = true;
    await wait(50);
    ok(!(await until(() => mouths(B).length || shocks.some(s => now() - s.t0 < 12), 160)), '大技の間は、鼓動が止まる');
  },
  async solve(p, D, i) {
    const R = D.R[i],
      k = D.k,
      s = () => D.rs[i],
      dv = j => entOf(`pz_${k}_${j}`);
    await until(() => dv(0) && entOf('hint_' + k) && s(), 200);
    const press = async j => {
      P(p).tT = -99;
      touch(p, dv(j));
      await wait(4);
    };
    if (R.puzzle === 'simon') {
      P(p).tT = -99;
      touch(p, entOf('hint_' + k));
      for (let r = 0; r < 3; r++) {
        await until(() => s().seq.length && !s().play && s().round === r, 300);
        await wait(6);
        for (let q = 0; q < r + 2; q++) {
          await press(s().seq[q]);
          await wait(8);
        }
      }
    } else if (R.puzzle === 'riddle') {
      await press(0);
      await wait(5);
      for (const j of [1, 2, 3, 0]) await press(j);
    } else if (R.puzzle === 'lights') {
      const n = 5,
        st = s().on.slice();
      let best = null;
      for (let m = 0; m < 32; m++) {
        const a = st.slice();
        for (let j = 0; j < n; j++) if ((m >> j) & 1) for (const q of [j, (j + 1) % n, (j + 4) % n]) a[q] ^= 1;
        if (a.every(v => v) && (!best || m.toString(2).split('1').length < best.toString(2).split('1').length))
          best = m;
      }
      log('氷灯籠の最短手', best?.toString(2));
      for (let j = 0; j < n; j++) if ((best >> j) & 1) await press(j);
    } else
      for (let j = 0; j < 4; j++) {
        await tp(p, R.devices[j]);
        await press(j);
      }
    await wait(30);
    ok(D.open.has(i), `仕掛け ${R.puzzle} を解く`);
    for (const f of [...foes.values()]) if (f.room === k) strike(p, f, 999);
  },
};
w.afterEvents.worldLoad.subscribe(async () => {
  await wait(10);
  const [k, ...a] = cfg.split(':');
  try {
    await T[k](...a);
  } catch (e) {
    bad++;
    log('NG  例外', String(e), String(e?.stack).replace(/\n/g, ' | '));
  }
  if (long.size) ok(false, 'ボタンの字が、色なしで2行に収まる', [...long].slice(0, 6));
  // ゲームのスクリプトの中で起きた例外(util.js の safe が受け止めた物)
  if (errors.length) ok(false, 'スクリプトの中で例外が起きない', [errors.length, ...errors.slice(0, 6)]);
  for (const [m, n] of muted) log('無視した例外 ×' + n, m.replace(/\n/g, ' | '));
  log('TESTDONE', cfg, 'NG=' + bad);
});

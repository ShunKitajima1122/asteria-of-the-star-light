// 旅人の灯火。出会いと白い花は保存する。一緒に戦う約束と戦闘中の効果はその場限り。
import { TRAVELERS, travelerName, travelerAnswers } from '../data/travelers.js';
import { STEP } from '../data/steps.js';
import { P, save } from '../core/store.js';
import { full, refresh } from '../core/stats.js';
import { clear, d3, dirTo, loaded, now, safe, up, yawOf, later, script } from '../core/util.js';
import { banner, tell, footer } from '../core/screen.js';
import { menu, pages, session } from '../core/ui.js';
import { fx, psnd } from '../core/fx.js';
import { DV, define, undefine, syncEntities } from './entities.js';
import { within } from './place.js';

const keyOf = B => (B?.type === 'boss_nox2' ? 'boss_nox' : B?.type);
const sid = key => 'spirit_' + key;
const READY = 3,
  PASSED = 4,
  FLOWER = 5;
export const progress = (d, key) => {
  const n = d.flags[sid(key)] ?? 0;
  if (n === FLOWER) return n;
  if (
    key === 'boss_nox'
      ? d.flags.end || d.main > STEP.NOX
      : key === 'boss_zephyr'
        ? d.main > STEP.ZEPHYR
        : d.clear[TRAVELERS[key].k]
  )
    return PASSED;
  return n;
};
export const withZephyr = d => progress(d, 'boss_nox') === FLOWER;

/** fight=いっしょに戦っている戦いの控え(B.opt)。戦っていなければ null */
function setAid(p, fight) {
  const r = P(p);
  if (!!r.aid === !!fight) return;
  r.aid = fight;
  refresh(p);
}
export function partWays(p) {
  P(p).flame = null;
  setAid(p, null);
}
/** 倒れるはずの傷を受けた人を、同行している灯火が支える。支えたら true。1つの戦いで一度だけで、ノクスの2つの姿は1つの戦いに数える。
 *  本体のイベントの中から呼ばれるので、世界を変えることは、次のティックにする */
export function uphold(p) {
  const r = P(p);
  if (!r.aid || r.aid.upheld?.has(p.id)) return false;
  (r.aid.upheld ??= new Set()).add(p.id);
  r.invul = now() + 60;
  later(1, () => {
    if (!p.isValid || r.ko) return;
    full(p);
    r.poison = null;
    const l = p.location,
      who = r.flame === 'boss_nox' ? '騎士' : '旅人';
    banner(p, `§b${who}の灯が、あなたを支えた`, '§fHPとMPが、すべて戻った。§7力を借りられるのは、一度きり', 34, 2, 10);
    fx.beam(l, 'cyan', 5, 1.2, 1.4);
    fx.wave(l, 5, 'cyan', 0.6);
    fx.burst('rise', up(l, 0.4), 'cyan', 26, 1);
    psnd(p, 'random.totem', 0.7, 1.2);
  });
  return true;
}
const inside = (B, p) => B && !B.opt.rematch && within(B.D.k, B.i, p.location, 2.5);
export function fell(p, D) {
  const B = D?.boss,
    key = keyOf(B),
    r = P(p);
  partWays(p);
  if (!inside(B, p) || B.f.dead || !TRAVELERS[key]) return;
  const n = progress(r.d, key);
  // 仲間が残って戦っている間に何度も戻っても、一戦分。ノクスの変身後も opt は共通。
  const losses = (B.opt.losses ??= new Set());
  if (n >= READY || losses.has(p.id)) return;
  losses.add(p.id);
  r.d.flags[sid(key)] = n + 1;
  save(p);
  if (n + 1 === READY) return key;
}

/** 部屋 i のボスが、いま倒されたか、もう出てこないか */
const gone = (D, i) => D.beaten[i] || D.past.has(i);
// 一度だけ現れる影も、同行中の空席も、花も本人にだけ見える。
export function travelerView(p, D, key) {
  const r = P(p),
    n = progress(r.d, key),
    a = TRAVELERS[key];
  if (!r.d.cls || D.rematch || r.flame === key) return { hide: 1 };
  if (n === FLOWER) return { hide: 0, v: DV.white_flower };
  if (n !== READY && n !== 2) return { hide: 1 };
  // 城に入り直して玉座の戦いが復活したとき、生きている騎士とその灯を同時に出さない。
  if (key === 'boss_nox' && !gone(D, 4)) return { hide: 1 };
  if (gone(D, key === 'boss_nox' ? 5 : 4)) return { hide: 1 };
  if (n === 2 && (r.faded === key || d3(p.location, a.loc) < 4)) return { hide: 1 };
  return { hide: 0, v: DV[sid(key)] };
}

function canTalk(p, D, key) {
  if (!p.isValid) return false;
  const r = P(p);
  return (
    !r.ko &&
    !r.scene &&
    !r.flame &&
    r.dg === D.k &&
    !travelerView(p, D, key).hide &&
    progress(r.d, key) === READY &&
    d3(p.location, TRAVELERS[key].loc) < 6
  );
}
async function speak(p, D, key) {
  const a = TRAVELERS[key],
    name = travelerName(key),
    [yes, no] = travelerAnswers(key);
  if (!canTalk(p, D, key)) return;
  const d = P(p).d;
  if (!d.flags['heard_' + key]) {
    for (const line of a.lines) {
      if (!(await menu(p, name, line, [{ t: 'つぎへ ＞' }])) || !canTalk(p, D, key)) return;
    }
    d.flags['heard_' + key] = 1;
    save(p);
  }
  const info =
    (d.flags.frail
      ? '攻撃のダメージとMPの自然回復量が増えます。HPの上限は1のままです。'
      : '最大HP、攻撃のダメージ、MPの自然回復量が増え、敵の攻撃に耐えやすくなります。') +
    '\nHPが0になっても、一度だけ、HPとMPが全回復して立ち上がれます。';
  const choice = await menu(p, name, a.ask + '\n\n§7この先のボス戦で、' + info, [
    { t: yes, v: 1 },
    { t: no, v: 2 },
  ]);
  if (!choice || !canTalk(p, D, key) || d !== P(p).d) return;
  if (choice === 2) return pages(p, name, [a.no]);
  if (!(await pages(p, name, [a.yes])) || !canTalk(p, D, key) || d !== P(p).d) return;
  P(p).flame = key;
  syncEntities();
  const knight = key === 'boss_nox';
  psnd(p, 'chime.amethyst_block', 0.8, 1.3);
  banner(p, knight ? '§b騎士の灯が宿った' : '§b旅人の灯が宿った', '§f小さな灯が、あなたの灯に寄り添っている。');
  script(
    (function* () {
      const l = up(a.loc, 1);
      for (let j = 0; j <= 10; j++) {
        const t = j / 10,
          q = p.location;
        fx.personal(
          p,
          'rise',
          {
            x: l.x + (q.x - l.x) * t,
            y: l.y + (q.y + 1 - l.y) * t + 0.55 * Math.sin(t * Math.PI),
            z: l.z + (q.z - l.z) * t,
          },
          'cyan',
          4,
          0.15,
        );
        yield 2;
      }
    })(),
    () => p.isValid && P(p).flame === key,
    'joinLight',
  );
}

export function initTravelers(dungeons) {
  for (const [key, a] of Object.entries(TRAVELERS)) {
    const D = dungeons[a.k];
    define({
      sid: sid(key),
      type: 'device',
      v: DV[sid(key)],
      loc: a.loc,
      yaw: a.yaw,
      hidden: true,
      when: p => !travelerView(p, D, key).hide,
      view: p => travelerView(p, D, key),
      use: p => canTalk(p, D, key) && session(p, () => speak(p, D, key)),
    });
  }
}

export function tickTraveler(p, D) {
  const r = P(p);
  if (r.flame) {
    const B = D?.boss;
    if (D?.k !== TRAVELERS[r.flame].k || D.rematch || r.ko || (B && keyOf(B) !== r.flame) || (!B && r.aid)) {
      partWays(p);
    } else {
      const active = inside(B, p);
      setAid(p, active ? B.opt : null);
      if (active) (B.opt.led ??= new Set()).add(p.id);
    }
  }
  if (!D || D.rematch || r.ko || r.scene || !r.d.cls) return;
  for (const [key, a] of Object.entries(TRAVELERS)) {
    if (a.k !== D.k || r.flame === key) continue;
    if (key === 'boss_nox' && !gone(D, 4)) continue;
    const n = progress(r.d, key);
    if (!n || n >= PASSED) continue;
    const dist = d3(p.location, a.loc);
    if (dist > 17 || !loaded(a.loc)) continue;
    if (n === 2 && dist < 4 && r.faded !== key && clear(p.getHeadLocation(), up(a.loc, 1))) {
      r.faded = key;
      fx.personal(p, 'rise', up(a.loc, 0.6), 'cyan', 18, 0.45);
      syncEntities();
    }
    if (n > 1 && travelerView(p, D, key).hide) continue;
    fx.personal(p, 'rise', up(a.loc, n === 1 ? 0.15 : 0.55), 'cyan', n === 1 ? 2 : 5, 0.35);
    if (n === READY && dist < 5 && !r.ui && clear(p.getHeadLocation(), up(a.loc, 1))) {
      footer(p, '§b' + travelerName(key) + '  §f話しかける');
      r.silent = now() + 11;
    }
  }
}

/** 王の言葉の後に灯が離れる。ゼフィル自身の言葉は夜明けの字幕で。 */
export function finishTravelers(B, ps, center) {
  const key = keyOf(B),
    a = TRAVELERS[key];
  if (!a || B.opt.rematch) return;
  const led = new Set();
  for (const p of ps) {
    const r = P(p);
    if (r.flame === key) partWays(p);
    if (progress(r.d, key) >= PASSED) continue;
    if (B.opt.led?.has(p.id)) led.add(p.id);
    r.d.flags[sid(key)] = led.has(p.id) ? FLOWER : PASSED;
    save(p);
  }
  if (!led.size || key === 'boss_nox') return;
  const viewers = ps.filter(p => led.has(p.id));
  later(key === 'boss_zephyr' ? 128 : 34, () => {
    if (!B.D.beaten[B.i] || B.D.rematch) return;
    const id = 'farewell_' + key;
    const l = { ...center, x: center.x + 2.5 };
    const see = p => led.has(p.id) && progress(P(p).d, key) === FLOWER;
    const here = () => viewers.filter(p => p.isValid && see(p) && d3(p.location, l) < 40);
    const q = here()[0];
    if (q && loaded(l)) {
      define({
        sid: id,
        type: 'device',
        v: DV[sid(key)],
        loc: l,
        yaw: yawOf(dirTo(l, q.location)),
        hidden: true,
        lit: 1,
        when: see,
        view: p => ({ hide: see(p) ? 0 : 1 }),
      });
      syncEntities();
    }
    for (const p of viewers)
      if (p.isValid && see(p)) {
        tell(p, '§b' + a.who + '§f「' + a.last + '」');
        psnd(p, 'chime.amethyst_block', 0.8, 1);
      }
    later(72, () => {
      undefine(id);
      for (const p of here()) safe(() => fx.personal(p, 'rise', up(l, 0.9), 'white', 42, 0.6), 'farewell');
    });
  });
}

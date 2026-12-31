// 本編・サブクエスト・討伐依頼の進行と、画面に出す目的地
import MD from '../data/mapdata.js';
import { MAIN, STEP, SUBS, RANKS, STAR_REWARDS, huntReward, tasks } from '../data/quests.js';
import { LIGHTS, LIGHT_IDS, REGIONS } from '../data/world.js';
import { ENEMIES, SPAWNS } from '../data/enemies.js';
import { NPCS } from '../data/npcs.js';
import { STARS } from '../data/stars.js';
import { P, dirty, save } from '../core/store.js';
import { reward } from '../core/stats.js';
import { banner, pop2, tell } from '../core/screen.js';
import { whereIs } from '../core/where.js';
import { hd, d3, later } from '../core/util.js';
import { psnd, fx } from '../core/fx.js';
import G from '../data/glyph.js';
export const cleared = d => LIGHT_IDS.filter(k => d.clear[k]).length;
export const main = d => MAIN[d.main];
/** 本編が、いま会うようにすすめている人 */
export const hosts = d => {
  const m = main(d);
  return m.type === 'talk' ? [m.npc] : m.type === 'forge' ? tasks(d).flatMap(w => w.who) : [];
};
/** ほかの仕組みへの知らせ。step(p, 進んだ先の段階)  gift(p, 終えた頼みごとの鍵) */
export const evt = { step: [], gift: [] };
const next = p => {
  const d = P(p).d,
    m = main(d);
  if (!m) return;
  tell(p, `§6${G.quest} 次の目的 §e${m.title}\n§7   ${m.goal}`);
};
/** 本編を1つ進める。by は、終わりの言葉(after)が人によって違うときに、だれの物か */
export function advance(p, from, by) {
  const r = P(p),
    d = r.d;
  if (d.main !== from) return false;
  const m = MAIN[from];
  d.main++;
  d.cnt = 0;
  dirty(p);
  banner(p, '§6クエスト達成', `§e${m.title}`, 40, 5, 10);
  psnd(p, 'random.levelup', 0.7, 1.3);
  const after = typeof m.after === 'object' ? m.after[by] : m.after;
  if (after) tell(p, `§f${after}`);
  reward(p, m.reward, 'クエスト報酬');
  save(p);
  for (const f of evt.step) f(p, d.main);
  later(30, () => p.isValid && next(p));
  return true;
}
export const subState = (d, k) => {
  const s = SUBS[k],
    v = d.sub[k];
  if (v === 'done') return 'done';
  if (v === undefined) return d.main >= s.need && cleared(d) >= (s.light ?? 0) ? 'open' : 'hidden';
  return subHave(d, k) >= s.n ? 'ready' : 'active';
};
export const subHave = (d, k) => {
  const s = SUBS[k];
  return s.type === 'mat'
    ? (d.mats[s.mat] ?? 0)
    : s.type === 'book'
      ? Object.keys(d.book).filter(e => ENEMIES[e] && !ENEMIES[e].prop).length
      : (d.sub[k] ?? 0);
};
export function subAccept(p, k) {
  P(p).d.sub[k] = 0;
  dirty(p);
  tell(p, `§e${G.quest} 「${SUBS[k].name}」を引き受けた。`);
  psnd(p, 'random.orb', 0.7, 1.4);
}
/** 訪ねる頼みごとで、まだ会っていない人か */
export const awaited = (d, k, id) =>
  SUBS[k].type === 'visit' && SUBS[k].who.includes(id) && subState(d, k) === 'active' && !d.vis[k]?.includes(id);
/** 訪ねた人に会ったことを記録する */
export function subMeet(p, k, id) {
  const d = P(p).d,
    s = SUBS[k];
  if (!awaited(d, k, id)) return false;
  (d.vis[k] ??= []).push(id);
  d.sub[k]++;
  dirty(p);
  pop2(p, `§e${s.name} ${d.sub[k]}/${s.n}`);
  psnd(p, 'random.orb', 0.7, 1.4);
  if (d.sub[k] === s.n) tell(p, `§a${G.check} 「${s.name}」の目標を達成! 依頼主に報告しよう。`);
  return true;
}
export function subFinish(p, k) {
  const d = P(p).d,
    s = SUBS[k];
  if (subState(d, k) !== 'ready') return false;
  if (s.type === 'mat') d.mats[s.mat] -= s.n;
  d.sub[k] = 'done';
  delete d.vis[k];
  d.gp += 2;
  psnd(p, 'random.levelup', 0.7, 1.5);
  tell(p, `§6${G.check} 「${s.name}」を終えた!`);
  reward(p, s.reward);
  for (const f of evt.gift) f(p, k);
  return true;
}
// ---- ギルドの討伐依頼 ----
/** 野外にいる敵。迷宮だけの敵は、倒した人の前にはもう出てこないので、依頼にしない */
const WILD = new Set(Object.values(SPAWNS).flatMap(l => l.map(([k]) => k)));
export const huntOffers = d => {
  const l = Object.entries(ENEMIES)
    .filter(([k, e]) => WILD.has(k) && e.lv <= d.lv + 2 && (e.region !== 'castle' || d.main >= STEP.ZEPHYR))
    .sort((a, b) => b[1].lv - a[1].lv)
    .slice(0, 7);
  const s = d.hseed ?? 0,
    o = [];
  for (let i = 0; i < l.length && o.length < 3; i++) {
    const [k, e] = l[(i * 3 + s) % l.length];
    if (o.some(x => x.k === k) || d.hunts.some(h => h.k === k)) continue;
    const n = 5 + ((s + i) % 3) * 2;
    o.push({ k, n, r: huntReward(e.lv, n) });
  }
  return o;
};
export const huntAccept = (p, h) => {
  const d = P(p).d;
  if (d.hunts.length >= 3) return false;
  d.hunts.push({ k: h.k, n: h.n, c: 0 });
  d.hseed = (d.hseed ?? 0) + 1;
  dirty(p);
  return true;
};
export function huntFinish(p, i) {
  const d = P(p).d,
    h = d.hunts[i];
  if (!h || h.c < h.n) return false;
  d.hunts.splice(i, 1);
  d.gp += 1;
  d.hdone = (d.hdone ?? 0) + 1;
  reward(p, huntReward(ENEMIES[h.k].lv, h.n), '討伐報酬');
  rankUp(p);
  return true;
}
export function rankUp(p) {
  const d = P(p).d;
  while (d.rank + 1 < RANKS.length && d.gp >= RANKS[d.rank + 1].p) {
    d.rank++;
    const r = RANKS[d.rank];
    banner(p, `§6ギルドランク ${r.n}`, '§eギルドでの働きが認められた!', 40, 5, 10);
    psnd(p, 'random.totem', 0.5, 1.2);
    reward(p, r.reward, `ランク${r.n}のごほうび`);
  }
}
// ---- 敵を倒したとき ----
export function onKill(p, f) {
  const r = P(p),
    d = r.d,
    m = main(d),
    k = f.type;
  let ch = false;
  if (m.type === 'kill' && k === m.kind) {
    d.cnt++;
    ch = true;
    pop2(p, `§e${G.quest} 目標 ${d.cnt}/${m.n}`);
    if (d.cnt >= m.n) advance(p, d.main);
  }
  for (const q in SUBS) {
    const s = SUBS[q],
      v = d.sub[q];
    if (typeof v !== 'number') continue;
    if ((s.type === 'kill' && s.kinds.includes(k)) || (s.type === 'elite' && f.elite)) {
      if (v < s.n) {
        d.sub[q]++;
        ch = true;
        pop2(p, `§e${s.name} ${d.sub[q]}/${s.n}`);
        if (d.sub[q] === s.n) {
          tell(p, `§a${G.check} 「${s.name}」の目標を達成! 依頼主に報告しよう。`);
          psnd(p, 'random.orb', 0.8, 0.9);
        }
      }
    }
  }
  for (const h of d.hunts)
    if (h.k === k && h.c < h.n) {
      h.c++;
      ch = true;
      pop2(p, `§e討伐 ${h.c}/${h.n}`);
      if (h.c === h.n) {
        tell(p, `§a${G.check} ${ENEMIES[k].name}の討伐完了! ギルドのミナに報告しよう。`);
        psnd(p, 'random.orb', 0.8, 0.9);
      }
    }
  if (ch) dirty(p);
}
/** まだ拾っていなくて、その人に見えるかけらか。頼みごとにゆかりのかけらは、終えるまで落ちてこない */
export const starOpen = (d, i) => !d.stars.includes(i) && (!STARS[i].sub || d.sub[STARS[i].sub] === 'done');
export const starReady = d => STAR_REWARDS.findIndex((s, i) => i >= d.starR && d.stars.length >= s.n);
/** 頭上の印: 0なし 1=「!」 2=「?」 */
export function markOf(d, id) {
  if (hosts(d).includes(id)) return 1;
  if (!d.cls) return 0;
  let o = 0;
  for (const k in SUBS)
    if (SUBS[k].npc === id) {
      const s = subState(d, k);
      if (s === 'ready') return 2;
      if (s === 'open') o = 1;
    }
  for (const k in SUBS) if (awaited(d, k, id)) return 2;
  if (id === 'guild' && d.hunts.some(h => h.c >= h.n)) return 2;
  if (id === 'astro' && d.main > STEP.CLASS && starReady(d) >= 0) return 2;
  return o;
}
export const nextLight = d => (d.clear[d.track] || !LIGHTS[d.track] ? LIGHT_IDS.find(k => !d.clear[k]) : d.track);
/** 今の目的 {t:文字, l:場所}。手帳で人をさがしている間は、その人のいる所 */
export function objective(p) {
  const r = P(p),
    d = r.d,
    m = main(d);
  if (r.find) return { t: `${NPCS[r.find].name}をさがす`, l: whereIs(r.find) };
  if (m.type === 'talk') return { t: m.goal, l: whereIs(m.npc) };
  if (m.type === 'forge') {
    const w = tasks(d)[0];
    // 2人のどちらでもよいことは、近いほうを指す
    return w
      ? { t: w.t, l: w.who.map(whereIs).sort((a, b) => hd(p.location, a) - hd(p.location, b))[0] }
      : { t: m.goal };
  }
  if (m.type === 'kill')
    return { t: `${m.goal} (${d.cnt}/${m.n})`, l: hd(p.location, MD.start) > 60 ? MD.start : null };
  if (m.type === 'lights') {
    const k = nextLight(d);
    return k
      ? { t: `${LIGHTS[k].color}${LIGHTS[k].place}§f をめざす §7(推奨Lv${LIGHTS[k].lv})`, l: MD.dungeons[k].entry }
      : { t: m.goal };
  }
  if (m.type === 'reach') return { t: m.goal, l: MD.cape };
  if (m.type === 'boss')
    return {
      t: m.goal,
      l:
        p.location.z > -290
          ? hd(p.location, MD.cape) > 12 && p.location.z > MD.cape.z
            ? MD.cape
            : MD.dungeons.castle.entry
          : null,
    };
  return { t: '自由に冒険しよう' };
}
/** いまの様子だけで終わる段階を、進める。目的地に着いたときは、場面を見せてから進めるので、true を返すだけ */
export function reachCheck(p) {
  const r = P(p),
    d = r.d,
    m = main(d);
  if (m.type === 'reach' && d3(p.location, MD[m.at]) <= m.r) return true;
  if (m.type === 'lights' && m.of.every(k => d.clear[k])) advance(p, d.main);
  if (m.type === 'forge' && !tasks(d).length) {
    advance(p, d.main, r.maker ?? 'made');
    r.maker = null;
  }
  return false;
}

// 住人と仕掛けの配置。足りなければ出し、重複や迷子は消す
import { world } from '@minecraft/server';
import MD from '../data/mapdata.js';
import { NPCS } from '../data/npcs.js';
import { TRAVELERS } from '../data/travelers.js';
import { CHEST_LOOT, CHEST_FIXED, REGIONS } from '../data/world.js';
import { LIFE } from '../data/life.js';
import { STARS } from '../data/stars.js';
import { P, dirty, save } from '../core/store.js';
import { foes } from '../core/combat.js';
import { reward } from '../core/stats.js';
import { dim, now, players, d3, safe, loaded, irnd, later, up, clear } from '../core/util.js';
import { note, footer, tell } from '../core/screen.js';
import { plain, ruby } from '../core/ruby.js';
import { fx, snd, psnd } from '../core/fx.js';
import { talk } from './dialogue.js';
import { markOf, starOpen } from './quest.js';
import { register, openWarp } from './warp.js';
import G from '../data/glyph.js';
export const DV = Object.fromEntries(
  [
    'warp',
    'chest',
    'star',
    'simon_r',
    'simon_b',
    'simon_g',
    'simon_y',
    'brazier',
    'icelamp',
    'valve',
    'tablet',
    'portal',
    'darklamp',
    'lamp_forest',
    'lamp_desert',
    'lamp_snow',
    'lamp_volcano',
    'board',
    'bell',
    'sword',
    'white_flower',
    ...Object.keys(TRAVELERS).map(k => 'spirit_' + k),
  ].map((k, i) => [k, i]),
);
const NEAR = 72, // 遊ぶ人がこの距離まで近づいた物だけを置く
  defs = new Map(),
  ents = new Map();
const nearTo = (ps, l) => ps.filter(p => d3(p.location, l) < NEAR);
export const entOf = sid => {
  const e = ents.get(sid);
  return e?.isValid ? e : null;
};
export const has = sid => defs.has(sid);
/** def = {sid, type:'npc'|'device', v, loc, yaw, lit, name, see?, live?, use(p,e), view(p) → {lit?,hide?,mark?}}
 *   see  … その距離までで、さえぎる物がないときだけ名札を出す(迷宮の名札が地上から透けて見えないように)
 *   when … 近くに姿を見る人がいる間だけ置く。hidden なら、view で本人に見せるまで姿を隠す
 *   live … 歩き回る住人。loc は systems/life.js が書きかえ続ける。個体は、どこにいても sid で見つけて引き取る。born(e) は、姿を伝え直す関数 */
export function define(def) {
  defs.set(def.sid, { seen: 0, lit: 0, yaw: 0, ...def });
  if (def.now) safe(() => spawn(defs.get(def.sid)), 'define');
}
export function undefine(sid) {
  defs.delete(sid);
  const e = ents.get(sid);
  ents.delete(sid);
  if (e?.isValid) e.remove();
}
export function setLit(sid, v) {
  const d = defs.get(sid);
  if (!d) return;
  d.lit = v ? 1 : 0;
  const e = entOf(sid);
  if (e) e.setProperty('aster:lit', d.lit);
}
export const litOf = sid => defs.get(sid)?.lit;
function dress(e, d) {
  e.setProperty('aster:v', d.v);
  if (d.type === 'device') e.setProperty('aster:lit', d.lit ? 1 : 0);
  if (d.hidden) e.setProperty('aster:hide', 1);
  e.nameTag = d.see && !d.now ? '' : nameOf(d);
  e.setRotation({ x: 0, y: d.yaw });
  ents.set(d.sid, e);
  d.eid = e.id;
  d.vis = false;
  if (d.hidden) {
    // 本体の初期値を送るティックと、本人ごとの上書きを送るティックを分ける。
    d.dressed = now();
    later(
      2,
      () => {
        if (entOf(d.sid) !== e) return;
        for (const p of nearTo(players(), d.loc)) showTo(p, e, d, true);
      },
      'spiritView',
    );
  }
  d.born?.(e);
}
function showTo(p, e, d, force) {
  const v = d.view(p),
    r = P(p),
    key = e.id + JSON.stringify(v);
  r.ov ??= {};
  if (!force && r.ov[d.sid] === key) return;
  r.ov[d.sid] = key;
  for (const k in v) safe(() => p.setPropertyOverrideForEntity(e, 'aster:' + k, v[k]), 'ov');
}
/** 名札の文。住人がしゃべっている間は、その言葉を上にのせる */
const nameOf = d => (d.say ? `§f「${plain(d.say)}」\n` : '') + ruby(d.name ?? '', true);
/** 名札が見えているか */
export const visible = sid => !!defs.get(sid)?.vis;
/** 住人の頭の上に、言葉を出す。空にすると消える */
export function speak(sid, t) {
  const d = defs.get(sid),
    e = entOf(sid);
  if (!d) return;
  d.say = t;
  if (e && (d.vis || !d.see)) e.nameTag = nameOf(d);
}
function spawn(d) {
  const e = dim().spawnEntity('aster:' + d.type, d.loc);
  e.setDynamicProperty('sid', d.sid);
  dress(e, d);
  return e;
}
export function syncEntities(force) {
  const ps = players();
  if (!ps.length) return;
  let live = null;
  /** 読み込まれている住人を、名前ごとに集める(1回だけ) */
  const folk = sid => {
    if (!live) {
      live = new Map();
      for (const x of dim().getEntities({ type: 'aster:npc' })) {
        const k = x.getDynamicProperty('sid');
        live.set(k, [...(live.get(k) ?? []), x]);
      }
    }
    return live.get(sid) ?? [];
  };
  for (const d of defs.values()) {
    const nearP = nearTo(ps, d.loc);
    if (!nearP.length) continue;
    if (d.when && !nearP.some(d.when)) {
      const old = entOf(d.sid);
      if (old) old.remove();
      ents.delete(d.sid);
      d.seen = 0;
      continue;
    }
    if (!loaded(d.loc)) {
      d.seen = 0;
      continue;
    }
    let e = entOf(d.sid);
    if (!e) {
      d.seen++;
      const l = d.live
        ? folk(d.sid)
        : dim()
            .getEntities({ type: 'aster:' + d.type, location: d.loc, maxDistance: 6 })
            .filter(x => x.getDynamicProperty('sid') === d.sid);
      if (l.length) {
        e = l[0];
        dress(e, d);
        for (const x of l.slice(1)) x.remove();
      } else if (d.when || d.seen >= 3) e = spawn(d);
      else continue;
    } else if (!d.live && d3(e.location, d.loc) > 0.3) e.teleport(d.loc, { rotation: { x: 0, y: d.yaw } });
    if (d.see) {
      d.vis = nearP.some(
        p => d3(p.location, d.loc) < d.see && [0.6, 1.7].some(h => clear(p.getHeadLocation(), up(d.loc, h))),
      );
      const n = d.vis ? nameOf(d) : '';
      if (e.nameTag !== n) e.nameTag = n;
    }
    if (d.view && d.dressed !== now()) for (const p of nearP) showTo(p, e, d, force);
  }
}
export function cleanup(e) {
  try {
    if (!e.isValid || !e.typeId.startsWith('aster:')) return;
    const t = e.typeId;
    if (t === 'aster:npc' || t === 'aster:device') {
      const sid = e.getDynamicProperty('sid'),
        d = defs.get(sid);
      if (
        !d ||
        (ents.get(sid)?.isValid && ents.get(sid).id !== e.id) ||
        (d.when && !nearTo(players(), d.loc).some(d.when))
      )
        e.remove();
      else if (d.live && ents.get(sid)?.id !== e.id) {
        // 前にいた場所で読み込まれた住人。いまいるはずの場所へ動かせないなら、いったん消す
        if (loaded(d.loc) && nearTo(players(), d.loc).length) dress(e, d);
        else e.remove();
      }
    } else if (!foes.has(e.id)) e.remove();
  } catch {}
}
export function touch(p, e) {
  const r = P(p),
    t = now(),
    sid = e.getDynamicProperty('sid'),
    d = defs.get(sid);
  if (!d || r.ko || r.scene || (r.tE === e.id && t - r.tT < 9) || r.ui) return;
  r.tE = e.id;
  r.tT = t;
  safe(() => d.use?.(p, e, d), 'use');
}
export function initEntities() {
  for (const id in MD.npcs) {
    if (LIFE[id]) continue; // 街の住人は systems/life.js が置く
    const n = NPCS[id],
      l = MD.npcs[id];
    define({
      sid: 'n_' + id,
      type: 'npc',
      v: n.v,
      loc: l,
      yaw: l.yaw,
      name: `§e${n.name}\n§7${n.title}`,
      use: p => talk(p, id),
      view: p => ({ mark: markOf(P(p).d, id) }),
    });
  }
  for (const id in MD.warps) {
    const w = MD.warps[id];
    define({
      sid: 'w_' + id,
      type: 'device',
      v: DV.warp,
      loc: w.crystal,
      lit: 0,
      name: `§b${id === 'shrine' ? '{星門}' : '星門'}\n§7${w.name}`, // 祠の星門は、だれもが初めに見る
      view: p => ({ lit: P(p).d.warps.includes(id) ? 1 : 0 }),
      use: p => {
        if (!P(p).d.cls) return void tell(p, '§7水晶の奥で、かすかに光が揺れている。');
        if (register(p, id)) {
          fx.beam(w.crystal, 'cyan', 5, 1, 1.2);
          syncEntities();
        } else openWarp(p, id);
      },
    });
  }
  for (const c of MD.chests)
    define({
      sid: 'c_' + c.id,
      type: 'device',
      v: DV.chest,
      loc: c,
      yaw: c.yaw,
      view: p => ({ lit: P(p).d.chests.includes(c.id) ? 1 : 0 }),
      use: p => openChest(p, c),
    });
  MD.stars.forEach((s, i) =>
    define({
      sid: 's_' + i,
      type: 'device',
      v: DV.star,
      loc: s,
      view: p => ({ hide: starOpen(P(p).d, i) ? 0 : 1 }),
      use: p => takeStar(p, i),
    }),
  );
  const go = (p, e) => {
    if (p?.isValid && e?.isValid) touch(p, e);
  };
  const prop = e => e?.isValid && (e.typeId === 'aster:npc' || e.typeId === 'aster:device');
  world.afterEvents.playerInteractWithEntity.subscribe(ev => {
    if (prop(ev.target)) go(ev.player, ev.target);
  });
  world.afterEvents.entityHitEntity.subscribe(ev => {
    if (ev.damagingEntity?.typeId === 'minecraft:player' && prop(ev.hitEntity)) go(ev.damagingEntity, ev.hitEntity);
  });
  // 触れた人が分からない通知には、その方向を見ている一番近い人を当てる
  world.afterEvents.dataDrivenEntityTrigger.subscribe(ev => {
    if (ev.eventId !== 'aster:touched' || !prop(ev.entity)) return;
    const l = ev.entity.location,
      c = players()
        .filter(p => d3(p.location, l) < 7)
        .map(p => {
          const h = p.getHeadLocation(),
            v = p.getViewDirection(),
            q = { x: l.x - h.x, y: l.y + 0.9 - h.y, z: l.z - h.z },
            n = Math.hypot(q.x, q.y, q.z) || 1;
          return /** @type {[any, number]} */ ([p, (q.x * v.x + q.y * v.y + q.z * v.z) / n]);
        })
        .sort((a, b) => b[1] - a[1])[0];
    if (c) go(c[0], ev.entity);
  });
  world.afterEvents.entityLoad.subscribe(ev => later(3, () => cleanup(ev.entity)));
}
export function openChest(p, c) {
  const d = P(p).d;
  if (!d.cls) return;
  if (d.chests.includes(c.id)) {
    footer(p, '§7からっぽだ。');
    P(p).silent = now() + 20;
    return;
  }
  d.chests.push(c.id);
  dirty(p);
  snd('random.chestopen', c, 1, 1);
  fx.burst('burst', up(c, 0.8), 'gold', 18, 0.4);
  const { gold, items, deep, mats } = CHEST_LOOT[c.tier],
    k = c.n ?? 1, // 迷宮の宝箱は、数が少ないぶん、お金と素材は何個分かが入っている
    times = l => l.map(([id, n]) => [id, n * k]);
  reward(
    p,
    {
      gold: irnd(gold[0] * k, gold[1] * k),
      items: (c.n ? deep : items).filter(([, , rate = 1]) => Math.random() < +rate),
      mats: times(mats),
      acc: CHEST_FIXED[c.id],
    },
    '宝箱',
  );
  syncEntities();
}
export function takeStar(p, i) {
  const d = P(p).d;
  if (!d.cls || !starOpen(d, i)) return;
  d.stars.push(i);
  dirty(p);
  const l = MD.stars[i];
  fx.beam(l, 'gold', 8, 0.8, 1.2);
  fx.burst('rise', up(l, 0.5), 'gold', 24, 0.8);
  psnd(p, 'random.levelup', 0.5, 1.9);
  note(p, `§e${G.star} 星のかけら ${d.stars.length} / ${MD.stars.length}`);
  if (d.stars.length === 1) tell(p, '§7指先で、星のかけらがまたたいた。街の星読みルナに見せてみよう。');
  save(p);
  syncEntities();
}
/** 頼みごと k を終えると、ゆかりの場所に、星のかけらが落ちてくる */
export function starFall(p, k) {
  const i = STARS.findIndex(s => s.sub === k);
  if (i < 0) return;
  fx.beam(MD.stars[i], 'gold', 8, 0.8, 1.2);
  tell(p, `§e${G.star} どこかへ、星のかけらがひとつ落ちていった。`);
  syncEntities();
}

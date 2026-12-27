// 星門の水晶・帰還・復帰地点
import MD from '../data/mapdata.js';
import { DUNGEONS } from '../data/world.js';
import { P, dirty, save } from '../core/store.js';
import { menu, session } from '../core/ui.js';
import { now, later, safe, up } from '../core/util.js';
import { footer, tell } from '../core/screen.js';
import { fx, psnd, snd } from '../core/fx.js';
import { full } from '../core/stats.js';
import { regionAt } from './spawner.js';
import G from '../data/glyph.js';
export const fade = (p, i = 0.4, h = 0.4, o = 0.6) =>
  safe(() =>
    p.camera.fade({
      fadeColor: { red: 0, green: 0, blue: 0 },
      fadeTime: { fadeInTime: i, holdTime: h, fadeOutTime: o },
    }),
  );
/** 暗転して移動する */
export function warpTo(p, l, o = {}) {
  const r = P(p);
  if (r.warping) return;
  r.warping = true;
  r.invul = now() + 80;
  fade(p, 0.35, 0.5, 0.7);
  psnd(p, 'mob.endermen.portal', 0.6, 1.2);
  fx.burst('rise', up(p.location, 0.3), 'cyan', 20, 0.8);
  later(
    9,
    () => {
      if (!p.isValid) return;
      p.teleport({ x: l.x, y: l.y, z: l.z }, { rotation: { x: 0, y: l.yaw ?? p.getRotation().y } });
      r.lastSafe = null;
      later(
        4,
        () => {
          r.warping = false;
          if (!p.isValid) return;
          fx.burst('rise', up(p.location, 0.3), 'cyan', 16, 0.8);
          o.then?.();
        },
        'warp2',
      );
    },
    'warp',
  );
  later(40, () => {
    r.warping = false;
  });
}
export const restList = () => {
  const o = {};
  for (const k in MD.dungeons) {
    const D = MD.dungeons[k],
      i = D.rooms.findIndex(r => r.rest);
    const t = D.rooms[i].rest;
    o['d_' + k] = {
      x: t.x,
      y: t.y,
      z: t.z + 1.8,
      yaw: 180,
      name: `${DUNGEONS[k].name}・${k === 'castle' ? '中庭' : '灯の泉'}`,
    };
  }
  for (const r of MD.rests) o['c_' + r.id] = { ...MD.warps[r.id], name: MD.warps[r.id].name };
  return o;
};
const RL = restList();
export const placeOf = id => MD.warps[id] ?? RL[id] ?? MD.warps.town;
/** 倒れたときに戻る所。迷宮の中の泉(d_…)へ戻すのは、その迷宮の中で倒れたときだけ。外で倒れた人を、閉じた迷宮の奥へ送りこまないように、ふだんは最後に休んだ外の場所(base)へ戻す */
export const backId = p => {
  const r = P(p),
    d = r.d,
    k = d.rest.startsWith('d_') ? d.rest.slice(2) : '';
  return !k ||
    r.dg === k ||
    (r.dgWas === k && now() - r.dgAt < 200) ||
    (k === 'castle' && regionAt(p.location).id === 'castle')
    ? d.rest
    : d.base;
};
export function register(p, id) {
  const d = P(p).d;
  if (d.warps.includes(id)) return false;
  d.warps.push(id);
  dirty(p);
  tell(p, `§b${G.star} 星門に「${placeOf(id).name}」を記録した。ほかの星門からここへ飛べる。`);
  psnd(p, 'beacon.activate', 0.8, 1.5);
  return true;
}
export const setRest = (p, id, quiet) => {
  const d = P(p).d,
    dg = id.startsWith('d_');
  if (!dg && d.base !== id) {
    d.base = id;
    dirty(p);
  }
  if (d.rest !== id) {
    d.rest = id;
    dirty(p);
    if (!quiet)
      tell(
        p,
        `§a${G.star} 倒れたときの戻り先が「${placeOf(id).name}」になった。${dg ? `§7(この${id === 'd_castle' ? '城' : '迷宮'}で倒れると、ここへ戻ります)` : ''}`,
      );
  }
};
/** 灯の泉: 全回復+復帰地点 */
export function spring(p, id) {
  full(p);
  setRest(p, id);
  fx.wave(p.location, 3, 'gold', 0.6);
  fx.burst('rise', up(p.location, 0.2), 'gold', 26, 1);
  psnd(p, 'beacon.power', 0.8, 1.6);
  footer(p, '§aあたたかな灯に包まれ、HPとMPが全回復した');
  P(p).silent = now() + 40;
  register(p, id);
  save(p);
}
/** 星門と、迷宮の灯の泉。旅の順 */
export const ORDER = [
  'town',
  'shrine',
  'forest',
  'd_forest',
  'desert',
  'd_desert',
  'snow',
  'd_snow',
  'volcano',
  'd_volcano',
  'cape',
  'castle',
  'd_castle',
];
export const openWarp = (p, from) =>
  session(p, async () => {
    const d = P(p).d,
      l = ORDER.filter(k => d.warps.includes(k) && k !== from);
    if (!l.length) {
      await menu(
        p,
        '星門',
        '\nほかの星門はまだ記録されていません。\n旅先で青い水晶を見つけたら、触れてみましょう。\n',
        [{ t: 'とじる' }],
      );
      return;
    }
    await menu(p, '星門', 'どこへ飛びますか?', [
      ...l.map(k => ({
        t: placeOf(k).name,
        i: k === 'town' ? 'm_bed' : k.startsWith('d_') ? 'm_star' : 'm_warp',
        f: () => {
          warpTo(p, placeOf(k));
        },
      })),
      { t: 'とじる', i: 'm_exit' },
    ]);
  });

// 画面下の表示: HP・MP・レベル・お金・目的地の方向
import { P } from './store.js';
import { S, hp, hpR } from './stats.js';
import { bar } from './combat.js';
import { footer } from './screen.js';
import { objective } from '../systems/quest.js';
import { pulled } from '../systems/skills.js';
import { now, fmt, hd } from './util.js';
import G from '../data/glyph.js';
export const arrow = (p, l) => {
  const o = p.location,
    a = (Math.atan2(-(l.x - o.x), l.z - o.z) * 180) / Math.PI - p.getRotation().y;
  return G['dir' + (((Math.round(a / 45) % 8) + 8) % 8)];
};
export function hud(p) {
  const r = P(p);
  if (r.silent > now() || r.scene || r.ko || (!r.d.cls && !r.hint) || !r.d.opt.hud) return;
  footer(p, hudText(p));
}
export function hudText(p) {
  const r = P(p),
    d = r.d,
    t = now(),
    L = [];
  if (r.pops?.length) {
    r.pops = r.pops.filter(x => x.end > t);
    for (const x of r.pops) L.push(x.t);
  }
  if (d.cls) {
    const s = S(p),
      b = [],
      // 引いていないときも出しておく。出たり消えたりすると、中央にそろう行が、左右にゆれる
      bow = d.cls === 'bow' ? `  ${G.bow}${bar(pulled(r), 'd', 4)}` : '';
    if (r.guard > t) b.push('§9受け流し');
    if (r.oath > t) b.push('§6誓い');
    if (r.gale > t) b.push('§a疾風');
    if (r.bento > t) b.push('§eべんとう');
    if (r.flame) b.push(r.aid ? '§b灯火' : '§7同行');
    if (r.poison) b.push('§2毒');
    L.push(
      `${G.hp}${bar(hpR(p), 'h', d.flags.frail ? 1 : 8)} §f${fmt(hp(p))}§7/${fmt(s.maxHp)}  ${G.mp}${bar(d.mp / s.maxMp, 'm', 6)} §b${Math.floor(d.mp)}${bow}${b.length ? '  ' + b.join(' ') : ''}`,
    );
  }
  const o = r.hint ?? objective(p);
  let g = o.t;
  if (o.l) {
    const n = hd(p.location, o.l);
    g = n > 5 ? `§e${arrow(p, o.l)} §f${o.t} §7${Math.round(n)}m` : `§f${o.t}`;
  }
  L.push(d.cls ? `§eLv${d.lv}  ${G.gold} §f${fmt(d.gold)}   ${g}` : g);
  return L.join('\n');
}

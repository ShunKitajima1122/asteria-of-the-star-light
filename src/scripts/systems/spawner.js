// フィールドの敵の湧き・地方の判定
import MD from '../data/mapdata.js';
import { REGIONS } from '../data/world.js';
import { SPAWNS, ENEMIES } from '../data/enemies.js';
import { P } from '../core/store.js';
import { foes, spawnFoe, removeFoe, alive } from '../core/combat.js';
import { dim, players, hd, d3, rnd, wpick, irnd, safe, loaded } from '../core/util.js';
import { dungeonAt } from './place.js';
import { STEP } from '../data/quests.js';
export const regionAt = l => {
  const g = MD.grid,
    r = g.rows[Math.floor((l.z - g.z0) / g.size)];
  return REGIONS[+(r?.[Math.floor((l.x - g.x0) / g.size)] ?? 6)];
};
/** 敵が出ない所と、その半径 */
const SAFE = /** @type {[{ x: number, z: number }, number][]} */ ([
  ...MD.rests.map(r => [r, 16]),
  ...Object.values(MD.warps).map(w => [w, 12]),
  ...Object.values(MD.dungeons).map(d => [d.entry, 7]),
]);
export const calm = l => hd(l, MD.townCenter) < MD.townCenter.r + 9 || SAFE.some(([a, r]) => hd(l, a) < r);
const BAD = /leaves|water|lava|magma|fire|cactus|log|wood|fence|glass|slab|stairs|vine|carpet_fake|cobweb|powder/;
export function groundNear(l, a, d) {
  const x = Math.floor(l.x + Math.cos(a) * d) + 0.5,
    z = Math.floor(l.z + Math.sin(a) * d) + 0.5;
  const q = { x, y: l.y + 7, z };
  if (!loaded(q)) return null;
  const s = dim().getBlock(q);
  if (!s || !s.isAir) return null;
  const b = dim().getBlockBelow(q, { maxDistance: 16, includePassableBlocks: false, includeLiquidBlocks: true });
  if (!b || BAD.test(b.typeId)) return null;
  const u = b.above(1),
    w = b.above(2);
  if (!u || !w || u.isLiquid || !w.isAir || /water|lava|fire/.test(u.typeId)) return null;
  return { x, y: b.y + 1, z };
}
export function tickSpawner(max = 7) {
  const ps = players().filter(p => P(p).d.cls && !P(p).ko);
  for (const f of [...foes.values()]) {
    if (!f.field) continue;
    if (!alive(f)) {
      foes.delete(f.id);
      continue;
    }
    const l = f.e.location;
    if (!ps.some(p => d3(p.location, l) < 56) || l.y < 50 || (calm(l) && hd(l, MD.townCenter) < MD.townCenter.r + 4))
      removeFoe(f);
  }
  for (const p of ps) {
    const l = p.location,
      r = P(p);
    if (dungeonAt(l) || (calm(l) && !(r.d.main === STEP.FIRST && hd(l, MD.start) < 26))) continue;
    let n = 0;
    for (const f of foes.values()) if (f.field && hd(f.e.location, l) < 42) n++;
    const cap = r.d.main <= STEP.ELDER ? 4 : max;
    for (let t = 0; t < 5 && n < cap; t++) {
      const g = groundNear(l, rnd(6.283), r.d.main <= STEP.FIRST ? rnd(7, 14) : rnd(14, 26));
      if (!g || calm(g) || Math.abs(g.y - l.y) > 9 || dungeonAt(g)) continue;
      const reg = regionAt(g);
      const tb = SPAWNS[reg.id === 'plains' && g.z > 120 ? 'plains_s' : reg.id];
      if (!tb) continue;
      const k = r.d.main === STEP.FIRST ? 'slime' : wpick(tb);
      const el = r.d.main >= STEP.LIGHTS && Math.random() < 0.055;
      safe(() => spawnFoe(k, g, { field: true, elite: el, lv: ENEMIES[k].lv + irnd(0, 1) + (el ? 1 : 0) }), 'spawn');
      n++;
      if (t > 2) break;
    }
  }
}

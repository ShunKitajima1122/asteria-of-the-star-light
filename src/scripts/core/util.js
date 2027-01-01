import { world, system } from '@minecraft/server';
export const dim = () => world.getDimension('overworld');
export const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const irnd = (a, b) => Math.floor(rnd(a, b + 1));
export const pick = l => l[Math.floor(Math.random() * l.length)];
export const wpick = l => {
  let s = 0;
  for (const [, w] of l) s += w;
  let r = Math.random() * s;
  for (const [v, w] of l) if ((r -= w) <= 0) return v;
  return l[0][0];
};
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const hd = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const d3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const add = (a, b, k = 1) => ({ x: a.x + b.x * k, y: a.y + (b.y ?? 0) * k, z: a.z + b.z * k });
export const up = (a, y) => ({ x: a.x, y: a.y + y, z: a.z });
export const flat = v => {
  const l = Math.hypot(v.x, v.z) || 1;
  return { x: v.x / l, y: 0, z: v.z / l };
};
export const unit = v => {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
};
/** 面の名前ごとの、向いている軸と、ふつうのブロックでのその面の座標 */
const FACES = { East: ['x', 1], West: ['x', 0], Up: ['y', 1], Down: ['y', 0], South: ['z', 1], North: ['z', 0] };
/**
 * 場所 o から、長さ1の向き d へ n マス進む間に、はじめに当たる壁や床 {block, dist(そこまでの長さ)}。なければ undefined
 *   本体に渡す maxDistance は、長さでなく、線がまたぐブロックの境目の数(1未満は0)。長さをそのまま渡すと、
 *   斜めの向きの壁と、遅い弾の目の前の壁を見落とす
 */
export function wall(o, d, n) {
  const hit = dim().getBlockFromRay(o, d, {
    maxDistance: (Math.abs(d.x) + Math.abs(d.y) + Math.abs(d.z)) * n + 3,
    includeLiquidBlocks: false,
    includePassableBlocks: false,
  });
  if (!hit) return;
  // 1のはずの面の座標が、0か、0にごく近い数で返ることがある。はしの面なら、向きから決め直す
  const [k, edge] = FACES[hit.face],
    f = hit.faceLocation[k],
    dist = Math.max(0, (hit.block[k] + (Math.abs(f - Math.round(f)) < 0.001 ? edge : f) - o[k]) / d[k]);
  if (dist <= n) return { block: hit.block, dist };
}
/** aからbまでが、壁などでさえぎられていないか */
export const clear = (a, b) => {
  const v = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z },
    n = Math.hypot(v.x, v.y, v.z);
  try {
    return n < 0.3 || !wall(a, unit(v), n);
  } catch {
    return false;
  }
};
export const dirTo = (a, b) => flat({ x: b.x - a.x, z: b.z - a.z });
export const rotY = (v, deg) => {
  const r = (deg * Math.PI) / 180,
    c = Math.cos(r),
    s = Math.sin(r);
  return { x: v.x * c - v.z * s, y: 0, z: v.x * s + v.z * c };
};
export const yawOf = v => (Math.atan2(-v.x, v.z) * 180) / Math.PI;
let errs = 0;
export const errors = [],
  muted = new Map(); // muted: 読み込み外・消えた相手など、無視してよいはずの例外(テストで中身を確認する)
/** 例外をログに残して処理を続ける */
export const suspended = new Set();
export const safe = (f, tag = '') => {
  if (suspended.has(tag)) return;
  try {
    const r = f();
    if (r && typeof r.catch === 'function') r.catch(e => report(e, tag));
    return r;
  } catch (e) {
    report(e, tag);
  }
};
export function report(e, tag) {
  const m = `${tag} ${e?.name === 'LocationInUnloadedChunkError' ? 'unloaded' : e} ${e?.stack ?? ''}`;
  if (/unloaded|InvalidEntity|invalid|isValid/i.test(m)) {
    const k = m.slice(0, 220);
    if (muted.size < 40 || muted.has(k)) muted.set(k, (muted.get(k) ?? 0) + 1);
    return;
  }
  errors.push(m);
  if (errs++ < 60) console.warn('[Asteria] ' + m);
}
export const every = (n, f, tag) => system.runInterval(() => safe(f, tag), n);
export const later = (n, f, tag) => system.runTimeout(() => safe(f, tag), Math.max(1, Math.round(n)));
export const now = () => system.currentTick;
export const players = () => world.getAllPlayers().filter(p => p?.isValid);
export const near = (loc, r, l = players()) => l.filter(p => d3(p.location, loc) <= r);
export const loaded = l => {
  try {
    return dim().isChunkLoaded(l);
  } catch {
    return false;
  }
};
export const fmt = n =>
  Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** 段階的に進む処理。yield した数だけ tick を待つ */
export function script(gen, alive = () => true, tag = 'script') {
  let stop = false;
  const step = () => {
    if (stop || !alive()) return;
    if (suspended.has(tag)) {
      system.runTimeout(step, 1);
      return;
    }
    let r;
    try {
      r = gen.next();
    } catch (e) {
      report(e, tag);
      return;
    }
    if (!r.done) system.runTimeout(step, Math.max(1, Math.round(r.value ?? 1)));
  };
  step();
  return () => {
    stop = true;
  };
}

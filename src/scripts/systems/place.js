// 迷宮の部屋・通路の内外判定
import MD from '../data/mapdata.js';
import { hd } from '../core/util.js';
export const DK = Object.keys(MD.dungeons);
export const inRoom = (R, l, m = 0) =>
  l.y >= R.y0 - 1 &&
  l.y <= R.y1 + 1 &&
  (R.shape === 'cyl' ? hd(R, l) <= R.r + m : l.x >= R.x0 - m && l.x <= R.x1 + m && l.z >= R.z0 - m && l.z <= R.z1 + m);
const seg = (l, a, b, r) => {
  const vx = b.x - a.x,
    vz = b.z - a.z,
    L = vx * vx + vz * vz || 1,
    t = Math.max(0, Math.min(1, ((l.x - a.x) * vx + (l.z - a.z) * vz) / L));
  const y = (a.y0 ?? a.y) + ((b.y0 ?? b.y) - (a.y0 ?? a.y)) * t;
  return Math.hypot(l.x - a.x - vx * t, l.z - a.z - vz * t) < r && l.y > y - 9 && l.y < y + 13;
};
// 宝箱の小部屋は、つながっている部屋の一部として扱う
const edge = (R, l) =>
  R.shape === 'cyl'
    ? Math.max(0, hd(R, l) - R.r)
    : Math.hypot(Math.max(R.x0 - l.x, 0, l.x - R.x1), Math.max(R.z0 - l.z, 0, l.z - R.z1));
const NOOK = Object.fromEntries(
  DK.map(k => [
    k,
    MD.chests
      .filter(c => c.id.startsWith(k + '_d'))
      .flatMap(c => {
        const R = MD.dungeons[k].rooms,
          o = R.map((r, i) => [i, edge(r, c)])
            .filter(([i, e]) => e > 0 && e < 9 && Math.abs(R[i].y0 - c.y) < 5)
            .sort((a, b) => a[1] - b[1])[0];
        return o ? [{ i: o[0], c, R: R[o[0]] }] : [];
      }),
  ]),
);
const nookAt = (k, l) =>
  NOOK[k].find(({ c, R }) => {
    if (l.y < c.y - 2.5 || l.y > c.y + 5) return false;
    if (hd(l, c) < 4.2) return true;
    const vx = c.x - R.x,
      vz = c.z - R.z,
      t = Math.max(0, Math.min(1, ((l.x - R.x) * vx + (l.z - R.z) * vz) / (vx * vx + vz * vz)));
    return edge(R, l) < 9 && Math.hypot(l.x - R.x - vx * t, l.z - R.z - vz * t) < 2.8;
  })?.i ?? -1;
/** 部屋i(小部屋もふくむ)の中にいるか */
export const within = (k, i, l, m = 0) => inRoom(MD.dungeons[k].rooms[i], l, m) || nookAt(k, l) === i;
export const roomAt = (k, l) => {
  const i = MD.dungeons[k].rooms.findIndex(R => inRoom(R, l, 1));
  return i >= 0 ? i : nookAt(k, l);
};
export function dungeonAt(l) {
  for (const k of DK) {
    const D = MD.dungeons[k],
      R = D.rooms;
    if (R.some(r => inRoom(r, l, 2)) || nookAt(k, l) >= 0) return k;
    if (k === 'castle') {
      if (Math.abs(l.x) < 45 && l.z < -308 && l.z > -402 && l.y > 90) return k;
      continue;
    }
    for (let i = 0; i + 1 < R.length; i++) if (!R[i + 1].arrive && seg(l, R[i], R[i + 1], 6)) return k;
    if (l.y < D.entry.y - 5 && seg(l, D.entry, R[0], 7)) return k;
  }
  return null;
}

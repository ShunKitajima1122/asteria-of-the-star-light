// 水と溶岩の流れ: ゲームと同じ決まりで、落ち着いた形を計算する(決まりは docs/bedrock-notes.md の「水と溶岩」)
//   step(w, x, y, z)  … そのマスに更新が届いたとき、書きかわるマス [x, y, z, 深さ]。空なら、流れは落ち着いている
//   pour(w, cells)    … cells から流し、落ち着くまで進める。流れたマスを返す
//   restless(w)       … 落ち着いていない水と溶岩。遊ぶ人が近くのマスを変えたとたんに流れ出す所(audit.mjs が調べる)
//   dam(w, cells)     … cells の溶岩が流れ出さないように、空いた横と下をふさぐ
//   stream(w, path, hi) … 斜面をけずって、溶岩の筋を通す
import { P, PAL, AIR, info } from './lib/world.mjs';
import { hash3 } from './lib/noise.mjs';

const WATER = 1,
  LAVA = 2,
  THIN = { [WATER]: 1, [LAVA]: 2 }, // 1マス進むごとに、浅くなる段の数
  FALL = 8, // 上から落ちてきた流れの印。深さに足してある
  SIDES = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ],
  names = { [WATER]: 'water', [LAVA]: 'lava' },
  classes = [];
/** ブロックの種類ごとの、流れから見た性質。k: 水か溶岩、d: 深さ(0が源)、stop: 流れが入れない */
const look = id =>
  (classes[id] ??= (() => {
    const { name: n, states } = PAL[id],
      k = /^(flowing_)?water$/.test(n) ? WATER : /^(flowing_)?lava$/.test(n) ? LAVA : 0;
    return { k, d: states.liquid_depth ?? 0, stop: !k && (info(id).solid || /sign$|ladder|banner|web|reeds/.test(n)) };
  })());
const wetAt = (w, x, y, z) => w.wet.size > 0 && w.wet.has(`${x},${y},${z}`);
/** その種類の流れの深さ。なければ -1 */
const depth = (w, k, x, y, z) => {
  const c = look(w.get(x, y, z));
  return c.k === k ? c.d : k === WATER && wetAt(w, x, y, z) ? 0 : -1;
};
const stops = (w, x, y, z) => look(w.get(x, y, z)).stop;
/** 流れが通れるマスか。源は通り道にならない */
const passes = (w, k, x, y, z) => !stops(w, x, y, z) && depth(w, k, x, y, z) !== 0;
/** いちばん近い落ち口までの歩数。5歩より先は見ない */
function toFall(w, k, x, y, z, n, from) {
  let best = 99;
  for (const [i, [a, c]] of SIDES.entries()) {
    if (i === (from ^ 1) || !passes(w, k, x + a, y, z + c)) continue;
    if (!stops(w, x + a, y - 1, z + c)) return n;
    if (n < 4) best = Math.min(best, toFall(w, k, x + a, y, z + c, n + 1, i));
  }
  return best;
}
export function step(w, x, y, z) {
  const out = [],
    { k } = look(w.get(x, y, z));
  if (!k) return out;
  let d = depth(w, k, x, y, z);
  if (d > 0) {
    let near = -1,
      springs = 0;
    for (const [a, c] of SIDES) {
      const e = depth(w, k, x + a, y, z + c);
      if (e < 0) continue;
      if (e === 0) springs++;
      const v = e >= FALL ? 0 : e;
      if (near < 0 || v < near) near = v;
    }
    let to = near < 0 || near + THIN[k] >= FALL ? -1 : near + THIN[k];
    const up = depth(w, k, x, y + 1, z);
    if (up >= 0) to = up >= FALL ? up : up + FALL;
    if (k === WATER && springs >= 2 && (stops(w, x, y - 1, z) || depth(w, k, x, y - 1, z) === 0)) to = 0;
    if (to !== d) out.push([x, y, z, to]);
    if (to < 0) return out;
    d = to;
  }
  const can = (a, b, c) => !stops(w, a, b, c) && depth(w, k, a, b, c) < 0;
  if (can(x, y - 1, z)) out.push([x, y - 1, z, d >= FALL ? d : d + FALL]);
  else if (d === 0 || stops(w, x, y - 1, z)) {
    const n = (d >= FALL ? 0 : d) + THIN[k];
    if (n >= FALL) return out;
    const far = SIDES.map(([a, c], i) =>
        !passes(w, k, x + a, y, z + c) ? 100 : stops(w, x + a, y - 1, z + c) ? toFall(w, k, x + a, y, z + c, 1, i) : 0,
      ),
      best = Math.min(...far);
    SIDES.forEach(
      ([a, c], i) => far[i] === best && best < 100 && can(x + a, y, z + c) && out.push([x + a, y, z + c, n]),
    );
  }
  return out;
}
export function pour(w, cells) {
  const q = [...cells],
    wet = new Map(),
    { k } = look(w.get(...cells[0]));
  for (let i = 0; i < q.length; i++) {
    if (i > 2e5) throw new Error('流れが落ち着かない: ' + cells[0]);
    for (const [x, y, z, d] of step(w, ...q[i])) {
      w.set(x, y, z, d < 0 ? AIR : P(names[k], { liquid_depth: d }));
      if (d < 0) wet.delete(`${x},${y},${z}`);
      else wet.set(`${x},${y},${z}`, [x, y, z]);
      q.push([x, y, z], [x, y - 1, z], [x, y + 1, z], ...SIDES.map(([a, c]) => [x + a, y, z + c]));
    }
  }
  return [...wet.values()];
}
export function restless(w) {
  const out = [],
    { sy, sz, wall, b } = w,
    kind = PAL.map((_, id) => look(id)),
    calm = PAL.map((_, id) => kind[id].stop || (kind[id].k && kind[id].d === 0));
  for (let i = 0; i < b.length; i++) {
    const c = kind[b[i]];
    if (!c.k) continue;
    // 源で、まわりも源か壁だけなら、動かない
    if (
      c.d === 0 &&
      [i - 1, i + wall, i - wall, i + sy, i - sy].every(
        t => t < 0 || t >= b.length || (calm[b[t]] && !(kind[b[t]].k && kind[b[t]].k !== c.k)),
      )
    )
      continue;
    const y = i % sy,
      n = (i / sy) | 0,
      [X, Y, Z] = [((n / sz) | 0) + w.x0, y + w.y0, (n % sz) + w.z0];
    if (y === 0 || !w.inside(X - 1, Y, Z) || !w.inside(X + 1, Y, Z) || !w.inside(X, Y, Z - 1) || !w.inside(X, Y, Z + 1))
      continue;
    const other = c.k === LAVA ? WATER : LAVA;
    if (SIDES.some(([a, e]) => depth(w, other, X + a, Y, Z + e) >= 0)) out.push([X, Y, Z, '水と溶岩が触れている']);
    const s = step(w, X, Y, Z);
    if (s.length) out.push([X, Y, Z, `${names[c.k]} → ${s[0].join(',')}`]);
  }
  return out;
}

const rock = (x, y, z) => P(hash3(x, y, z) < 0.35 ? 'magma' : hash3(x, y + 60, z) < 0.6 ? 'blackstone' : 'basalt');
/** 下の地面から y までを、岩でうめる */
const fill = (w, x, y, z) => {
  for (let k = 0; k < 24 && !stops(w, x, y - k, z); k++) w.set(x, y - k, z, rock(x, y - k, z));
};
export function dam(w, cells) {
  for (const [x, y, z] of cells) {
    if (look(w.get(x, y, z)).k !== LAVA) continue;
    for (const [a, c] of SIDES) if (depth(w, LAVA, x + a, y, z + c) < 0) fill(w, x + a, y, z + c);
    if (depth(w, LAVA, x, y - 1, z) < 0) fill(w, x, y - 1, z);
  }
}
/** path は、湧き口から下への道([x, z] を1歩ずつ)。hi は、けずる前の地面の高さ。
 *  溶岩は平らな所を3マスまでしか進まない。湧き口から流れが進むマス数(n)で段を決め、3マスごとに、かならず1段下げる。
 *  終わりは溶岩だまりで受ける */
export function stream(w, path, hi, { half = 1.5, pool = 2.7 } = {}) {
  const cells = new Map(),
    at = (x, z) => cells.get(x + ',' + z),
    around = ({ x, z }) => SIDES.map(([a, c]) => at(x + a, z + c)).filter(Boolean),
    disc = (px, pz, R, f) => {
      for (let x = Math.ceil(px - R); x <= px + R; x++)
        for (let z = Math.ceil(pz - R); z <= pz + R; z++) {
          const d = Math.hypot(x - px, z - pz);
          if (d <= R) f(x, z, d);
        }
    };
  path.forEach(([px, pz], t) =>
    disc(px, pz, half, (x, z, d) => d < (at(x, z)?.d ?? 99) && cells.set(x + ',' + z, { x, z, t, d })),
  );
  const rows = [[...cells.values()].filter(c => c.t < 2)];
  for (const c of rows[0]) c.n = 0;
  for (let n = 0; rows[n]?.length; n++)
    for (const c of rows[n].flatMap(around)) if (c.n === undefined) ((c.n = n + 1), (rows[n + 1] ??= []).push(c));
  const low = rows.map(l => Math.min(...l.map(c => hi(c.x, c.z)))),
    bed = [];
  for (const [n, g] of low.entries()) bed.push(Math.min(n ? bed[n - 1] : 999, g - 1, n > 2 ? bed[n - 3] - 1 : 999));
  // ふもとの平らな所まで掘り進むと、深いみぞになる。地面より1段低い所までで終える
  let end = path.length - 4;
  const rowOf = t => Math.max(...[...cells.values()].filter(c => c.t === t).map(c => c.n));
  while (end > 8 && !(low[rowOf(end)] - bed[rowOf(end)] <= 2)) end--;
  for (const [k, c] of cells) {
    c.bed = bed[c.n];
    if (c.t > end) cells.delete(k);
  }
  const level = Math.min(...[...cells.values()].map(c => c.bed)); // 溶岩だまりの面。筋の終わりより1段低い
  disc(...path[end + 2], pool, (x, z) => at(x, z) || cells.set(x + ',' + z, { x, z, bed: level - 1, still: true }));
  const all = [...cells.values()];
  for (const c of all) {
    for (let y = c.bed + 1; y <= Math.max(hi(c.x, c.z), c.bed) + 3; y++) w.set(c.x, y, c.z, AIR);
    for (let k = 0; k < 2; k++) w.set(c.x, c.bed - k, c.z, P(k ? 'blackstone' : 'magma'));
  }
  // 岸: となりの溶岩のいちばん高い面まで
  for (const c of all) {
    const top = Math.max(c.bed, ...around(c).map(o => o.bed)) + 1;
    for (const [a, e] of SIDES) if (!at(c.x + a, c.z + e)) fill(w, c.x + a, top, c.z + e);
  }
  const springs = all.filter(c => c.still || c.t < 2).map(c => [c.x, c.bed + 1, c.z]);
  for (const s of springs) w.set(...s, P('lava'));
  // 流れの来ないくぼみは、固まった岩でうめて、流し直す
  for (let round = 0; ; round++) {
    const wet = pour(w, springs),
      on = new Set([...springs, ...wet].map(([x, , z]) => x + ',' + z)),
      dry = all.filter(c => !on.has(c.x + ',' + c.z) && !c.dry);
    for (const [x, , z] of wet) if (!at(x, z)) throw new Error(`溶岩の筋から流れ出した: ${x},${z}`);
    if (!dry.length) return;
    if (round > 30) throw new Error('溶岩の筋が決まらない');
    for (const c of wet) w.set(...c, AIR);
    for (const c of dry) {
      c.dry = true;
      fill(w, c.x, c.bed + 1, c.z);
    }
  }
}

// 自動テスト(src/test)で実際に歩かせる道順を作る: node generator/build.mjs --routes src/test/routes.js
//   街 → 迷宮の入口 → いちばん奥 → 入口。飛び降り・よじ登り・泳ぎは遠回りとして数え、ふつうの道を選ぶ
import { steps } from './walk.mjs';

export function routes(w, MD) {
  const { next, cell, K, at } = steps(w, MD),
    sy = w.sy,
    W = w.wall,
    solid = k => k === 2 || k === 7;
  const hot = i => K[i + W] === 6 || K[i - W] === 6 || K[i + sy] === 6 || K[i - sy] === 6; // 溶岩や火のすぐ横
  const cost = (i, j) => {
    const up = (j % sy) - (i % sy);
    return (
      1 +
      (up > 0 ? 1 : 0) +
      (up < -1 ? (-up - 1) * 12 : 0) +
      (K[j] === 5 && !solid(K[j - 1]) ? 25 : 0) +
      (K[j] === 4 ? 25 : 0) +
      (hot(j) ? 20 : 0)
    );
  };
  const path = (a, b) => {
    const s = cell(a),
      goal = cell(b),
      D = new Map([[s, 0]]),
      from = new Map(),
      Q = [[s]];
    for (let c = 0; c < Q.length; c++) {
      for (const i of Q[c] ?? []) {
        if (D.get(i) !== c) continue;
        if (i === goal) {
          const o = [];
          for (let q = goal; q !== undefined; q = from.get(q)) o.push(q);
          return o.reverse();
        }
        next(i, j => {
          const e = c + cost(i, j);
          if (e < (D.get(j) ?? Infinity)) {
            D.set(j, e);
            from.set(j, i);
            (Q[e] ??= []).push(j);
          }
        });
      }
      Q[c] = null;
    }
    throw new Error(`道がない: ${JSON.stringify([a, b])}`);
  };
  const spot = r =>
      r.boss ??
      r.rest ??
      r.hint ??
      r.crystal ??
      r.spots.slice().sort((a, b) => Math.hypot(a.x - r.x, a.z - r.z) - Math.hypot(b.x - r.x, b.z - r.z))[0],
    out = {};
  for (const [k, D] of Object.entries(MD.dungeons)) {
    // 奥へ進む部屋の順。城は大広間(1)から枝分かれする。光のゲートで飛ぶ部屋(arrive)へは歩かない
    const go =
      k === 'castle'
        ? [0, 1, 2, 1, 3, 1, 4, 1, 0]
        : (n => [...n, ...n.slice(0, -1).reverse()])(D.rooms.slice(0, 5).flatMap((r, i) => (r.arrive ? [] : [i])));
    const stops = [
      ...(k === 'castle'
        ? [['入口', D.exit]]
        : [
            ['街', MD.warps.town],
            ['入口', D.entry],
          ]),
      ...go.map(i => ['部屋' + i, spot(D.rooms[i])]),
      ['入口', k === 'castle' ? D.exit : D.entry],
    ];
    out[k] = stops.slice(1).map(([name, l], i) => [
      stops[i][0] + '→' + name,
      path(stops[i][1], l).map(q => {
        const [x, y, z] = at(q);
        return [x, K[q] === 1 ? y + 0.5 : y, z];
      }),
    ]);
  }
  return '// 歩く試験の道順(generator/routes.mjs で作成)\nexport default ' + JSON.stringify(out) + ';\n';
}

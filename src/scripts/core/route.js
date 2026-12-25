// 住人の道の図(MD.paths)の上で、いちばん近い道をたどる。ゲームの機能を使わない計算だけなので、検査(tools/check/day.mjs)からも使う
//   図: n=点 [x,y,z] の一覧  e=線 [点, 点, 道のり, 折れ線] の一覧。折れ線の4つめの数は、次の点までの道の種類(1=広い 2=はしご)
const LEFT = 0.35; // 広い所では、左へ寄って歩く。向かいから来る人とすれちがえる

/** 折れ線 [{x,y,z,w,n}] から、進んだ距離で位置を引ける道を作る */
export function track(pts) {
  const at = [0];
  for (let i = 1; i < pts.length; i++)
    at.push(at[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, (pts[i].y - pts[i - 1].y) * 0.8, pts[i].z - pts[i - 1].z));
  return { pts, at, len: at[at.length - 1], i: 0 };
}
/** 道 t を s マス進んだ位置。yaw は進む向き、climb ははしごの上か */
export function along(t, s) {
  while (t.i < t.pts.length - 2 && t.at[t.i + 1] <= s) t.i++;
  while (t.i > 0 && t.at[t.i] > s) t.i--;
  const a = t.pts[t.i],
    b = t.pts[t.i + 1] ?? a,
    l = t.at[t.i + 1] - t.at[t.i] || 1,
    k = Math.max(0, Math.min(1, (s - t.at[t.i]) / l)),
    dx = b.x - a.x,
    dz = b.z - a.z;
  return {
    x: a.x + dx * k,
    y: a.y + (b.y - a.y) * k,
    z: a.z + dz * k,
    yaw: Math.abs(dx) + Math.abs(dz) > 0.05 ? (Math.atan2(-dx, dz) * 180) / Math.PI : null,
    climb: a.w === 2,
  };
}

export function roads({ n: nodes, e: edges }) {
  const links = nodes.map(() => []);
  edges.forEach(([a, b, d], i) => {
    links[a].push([b, d, i]);
    links[b].push([a, d, i]);
  });
  const spot = (i, w) => ({ x: nodes[i][0] + 0.5, y: nodes[i][1], z: nodes[i][2] + 0.5, w, n: i });
  /** 点 a から点 b までに通る線の並び。道がなければ null */
  const find = (a, b) => {
    const D = new Map([[a, 0]]),
      from = new Map(),
      q = [a],
      done = new Set();
    while (q.length) {
      let m = 0;
      for (let k = 1; k < q.length; k++) if (D.get(q[k]) < D.get(q[m])) m = k;
      const u = q.splice(m, 1)[0];
      if (u === b) break;
      if (done.has(u)) continue;
      done.add(u);
      for (const [v, d, e] of links[u]) {
        const c = D.get(u) + d;
        if (c < (D.get(v) ?? Infinity)) {
          D.set(v, c);
          from.set(v, [u, e]);
          q.push(v);
        }
      }
    }
    if (a !== b && !from.has(b)) return null;
    const out = [];
    for (let v = b; v !== a;) {
      const [u, e] = from.get(v);
      out.push([u, v, e]);
      v = u;
    }
    return out.reverse();
  };
  /** 点 a から点 b までの折れ線。lane は、左へ寄る幅の倍率 */
  const path = (a, b, lane = 1) => {
    const l = find(a, b);
    if (!l) return null;
    const raw = [];
    for (const [u, v, e] of l) {
      const P = edges[e][3],
        on = edges[e][0] === u,
        list = on ? P : [...P].reverse();
      list.forEach((p, k) => {
        // 折り返してたどるときは、道の種類を1つずらす
        const w = on ? (p[3] ?? 0) : (list[k + 1]?.[3] ?? 0),
          last = raw[raw.length - 1];
        // 線どうしのつなぎ目は同じ点なので、1つにまとめる
        if (k === 0 && last) last.w = w;
        else raw.push({ x: p[0], y: p[1], z: p[2], w, n: k === 0 ? u : k === list.length - 1 ? v : undefined });
      });
    }
    if (!raw.length) return [spot(a, 0)];
    const out = [];
    raw.forEach((p, k) => {
      const q = raw[k + 1],
        push = (x, z, o) => {
          const t = out[out.length - 1];
          if (!t || Math.hypot(t.x - x, t.z - z, t.y - p.y) > 0.02)
            out.push({ x, y: p.y, z, w: p.w, n: undefined, ...o });
          else if (o.n !== undefined) t.n = o.n;
        };
      const side = (r, s) => {
        const h = Math.hypot(s.x - r.x, s.z - r.z) || 1,
          m = Math.min(1, h / 3) * LEFT * lane;
        return [((s.z - r.z) / h) * m, (-(s.x - r.x) / h) * m];
      };
      const before = raw[k - 1];
      if (before?.w === 1) {
        const [a1, b1] = side(before, p);
        push(p.x + a1, p.z + b1, { n: p.n });
      }
      if (p.w === 1 && q) {
        const [a1, b1] = side(p, q);
        push(p.x + a1, p.z + b1, { n: p.n });
      } else if (before?.w !== 1) push(p.x, p.z, { n: p.n });
    });
    return out;
  };
  return { find, path, spot };
}

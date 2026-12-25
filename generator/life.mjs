// 住人の道: 居場所・扉・通りの角を点として、その間の歩ける道を線で結んだ図を作る
//   どの居場所からどの居場所へも行けること、体が入ること、日課の表(src/scripts/data/life.js)に抜けがないことも、ここで調べる
//   できた図は MD.paths に入る。歩かせるのは src/scripts/systems/life.js
import { PAL, DATA } from './lib/world.mjs';
import { gait } from './walk.mjs';
import { TOWN, SHRINE, CAMPS, ROADS } from './layout.mjs';
import { LIFE, DAWN, STAGE, ACT, HOLD } from '../src/scripts/data/life.js';
import { RETURNS } from '../src/scripts/data/chats.js';

const REACH = 62, // 1本の線の長さの上限(道のり)
  DETOUR = 1.12, // 遠回りがこれより小さければ、直接の線を足さない
  BODY = 0.3; // 体の幅の半分
const ROAD =
    /^(stone_bricks|cracked_stone_bricks|polished_andesite|andesite|smooth_stone|calcite|gravel|grass_path|coarse_dirt|.*planks|polished_deepslate|cobblestone|stone_brick_stairs)$/,
  SOIL =
    /^(grass_block|dirt|coarse_dirt|podzol|sand|gravel|grass_path|.*concrete_powder|snow|snow_layer|red_sand|.*terracotta|stone|andesite|sandstone|netherrack|blackstone|basalt|tuff|moss_block)$/,
  RISE = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

/** 通りの角。ここを通る道を、みんなで使う */
function corners() {
  const l = [];
  for (const k of [18, 27, 37, 46]) l.push([0, k], [0, -k], [k, 0], [-k, 0]);
  for (const [x, z] of [
    [7, 0],
    [-7, 0],
    [0, -7],
    [5, 7],
    [-5, 7],
    [13, 0],
    [-13, 0],
    [0, -13],
    [4, 14],
    [-4, 14],
    [13, 5],
    [-13, 5],
    [13, -5],
    [-13, -5],
  ])
    l.push([x, z]);
  for (let k = 0; k < 16; k++) if (k % 4) l.push([Math.cos((k * Math.PI) / 8) * 37, Math.sin((k * Math.PI) / 8) * 37]);
  // 南の街道。桟橋のゲンが、夜明けのあとに歩いて帰る
  const south = ROADS.find(r => r.id === 'south').pts;
  for (let i = 0; i + 1 < south.length; i++)
    for (const t of [0, 0.5])
      l.push([south[i][0] * (1 - t) + south[i + 1][0] * t, south[i][1] * (1 - t) + south[i + 1][1] * t]);
  l.push([SHRINE.x, SHRINE.z - 9], [SHRINE.x + 9, SHRINE.z - 4], [SHRINE.x + 10, SHRINE.z + 6]);
  return l;
}

export function buildLife(w, MD) {
  const kinds = PAL.map((_, id) => gait(id)),
    sy = w.sy,
    W = w.wall,
    over = new Map();
  // 物語で置きかわるマスは、前と後のどちらかがふさがるなら、道にしない
  for (const l of Object.values(MD.turns))
    for (const [x, y, z, id] of l) {
      const i = w.idx(x, y, z);
      if (kinds[id]) over.set(i, 2);
    }
  const chair = new Set(MD.chairs.map(c => w.idx(...c)));
  const K = i => over.get(i) ?? kinds[w.b[i]],
    name = i => PAL[w.b[i]].name,
    open = i => K(i) === 0,
    pass = i => open(i) || K(i) === 5,
    half = i => K(i) === 1 && !chair.has(i) && /slab$/.test(name(i));
  /** その面に立てるか。家具の上は道にしない */
  const stand = i => {
    if (half(i)) return open(i + 1) && open(i + 2);
    if (!open(i) || !pass(i + 1)) return false;
    const k = K(i - 1);
    return (k === 2 || k === 7) && !chair.has(i - 1);
  };
  const top = i => !stand(i) && open(i) && open(i + 1) && K(i - 1) === 5, // はしごの上はし
    climb = i => K(i) === 5 && pass(i + 1);
  const stairs = i => /stairs$/.test(name(i)) && !PAL[w.b[i]].states.upside_down_bit && !chair.has(i);
  const DIR = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  /** 低い面 a から、1段高い面 b へ上がれるか(下りも同じ) */
  const rises = (b, dx, dz) => {
    if (stairs(b - 1)) {
      const [x, z] = DIR[PAL[w.b[b - 1]].states.weirdo_direction];
      return x === dx && z === dz;
    }
    return SOIL.test(name(b - 1));
  };
  const priceAt = new Map();
  const price = i => {
    let c = priceAt.get(i);
    if (c !== undefined) return c;
    const under = name(half(i) ? i : i - 1);
    c = ROAD.test(under) ? 1 : SOIL.test(under) ? 1.7 : 1.1;
    if (name(i) === 'aster:crop') c += 2.5;
    for (const [a, b] of RISE) if (!open(i + a * W + b * sy) && !half(i + a * W + b * sy)) c += 0.22;
    priceAt.set(i, c);
    return c;
  };
  /** 1歩で行ける面と、かかる道のり */
  const next = (i, f) => {
    const on = stand(i);
    if (on)
      for (const [a, b] of RISE) {
        const n = i + a * W + b * sy;
        if (stand(n)) f(n, price(n));
        else if (climb(n)) f(n, 2);
        else if (top(n)) f(n, 1.5);
        // 上がる・下りる
        if (stand(n + 1) && open(i + 2) && rises(n + 1, a, b)) f(n + 1, price(n + 1) + 0.6);
        if (stand(n - 1) && open(n + 1) && rises(i, -a, -b)) f(n - 1, price(n - 1) + 0.6);
      }
    if (on)
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          const n = i + a * W + b * sy;
          if (stand(n) && stand(i + a * W) && stand(i + b * sy) && !half(n) && !half(i)) f(n, price(n) * 1.41);
        }
    if (climb(i) || top(i)) {
      if (climb(i) && (climb(i + 1) || top(i + 1))) f(i + 1, 2.5);
      if (climb(i - 1)) f(i - 1, 2.5);
      for (const [a, b] of RISE) if (stand(i + a * W + b * sy)) f(i + a * W + b * sy, 1.5);
    }
  };
  const at = i => [((i / W) | 0) + w.x0, (i % sy) + w.y0, (((i / sy) | 0) % w.sz) + w.z0];
  // ---- 点 ----
  const nodes = [],
    index = new Map(),
    add = i => {
      if (!index.has(i)) {
        index.set(i, nodes.length);
        nodes.push(i);
      }
      return index.get(i);
    },
    bad = [];
  const doors = [];
  const boxes = [
    [TOWN.x - 60, TOWN.x + 60, TOWN.y - 2, TOWN.y + 24, TOWN.z - 60, TOWN.z + 60],
    [SHRINE.x + 10, SHRINE.x + 30, 60, 72, SHRINE.z - 8, SHRINE.z + 10],
    ...Object.values(CAMPS).map(c => [c.x - 18, c.x + 18, c.y - 3, c.y + 18, c.z - 18, c.z + 18]),
  ];
  for (const [x0, x1, y0, y1, z0, z1] of boxes)
    for (let x = x0; x <= x1; x++)
      for (let z = z0; z <= z1; z++)
        for (let y = y0; y <= y1; y++) {
          const p = PAL[w.get(x, y, z)];
          if (!/_door$|fence_gate$/.test(p.name) || p.states.upper_block_bit || p.name.startsWith('iron')) continue;
          doors.push([x, y, z]);
          if (stand(w.idx(x, y, z))) add(w.idx(x, y, z));
        }
  for (const [x, z] of corners()) {
    // その柱でいちばん近い、立てる面
    let best = null,
      far = 9;
    for (let a = -3; a <= 3; a++)
      for (let b = -3; b <= 3; b++) {
        const X = Math.floor(x + a),
          Z = Math.floor(z + b),
          d = Math.hypot(a, b) + (ROAD.test(w.name(X, w.top(X, Z, 90), Z)) ? 0 : 1.5);
        if (d >= far) continue;
        const i = w.idx(X, w.top(X, Z, 90) + 1, Z);
        if (stand(i)) {
          far = d;
          best = i;
        }
      }
    if (best === null) bad.push(`通りの角に立てない ${x},${z}`);
    else add(best);
  }
  for (const [id, s] of Object.entries(MD.spots)) {
    const [x, y, z] = s.cell,
      i = w.idx(x, y, z);
    if (over.has(i) || over.has(i + 1)) bad.push(`居場所が、置きかわるマスの上にある ${id}`);
    if (s.on !== 'chair' && s.on !== 'bed') {
      if (stand(i)) s.n = add(i);
      else bad.push(`居場所に立てない ${id} ${x},${y},${z} (${name(i)} / 下 ${name(i - 1)} / 上 ${name(i + 1)})`);
      continue;
    }
    if (!open(i + 1) && K(i + 1) !== 1) bad.push(`居場所の上がふさがっている ${id} ${x},${y},${z} ${name(i + 1)}`);
    // いすは前・横・後ろの順、ベッドはどこからでも、となりの面から入る
    const [fx, fz] = s.front,
      side = [
        [x + fx, z + fz],
        [x + fz, z - fx],
        [x - fz, z + fx],
        [x - fx, z - fz],
      ];
    if (s.on === 'bed')
      for (const [a, b] of [
        [fz, -fx],
        [-fz, fx],
      ])
        side.push([x - fx + a, z - fz + b]);
    s.ways = side.filter(([a, b]) => stand(w.idx(a, y, b))).map(([a, b]) => w.idx(a, y, b));
    if (!s.ways.length) bad.push(`居場所に入れない ${id} ${x},${y},${z}`);
  }
  // ---- 道のり ----
  const spread = s => {
    const D = new Map([[s, 0]]),
      from = new Map(),
      heap = [[0, s]];
    const push = e => {
      let i = heap.push(e) - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    };
    const pop = () => {
      const r = heap[0],
        l = heap.pop();
      if (heap.length) {
        heap[0] = l;
        for (let i = 0; ;) {
          let c = 2 * i + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
          if (heap[i][0] <= heap[c][0]) break;
          [heap[c], heap[i]] = [heap[i], heap[c]];
          i = c;
        }
      }
      return r;
    };
    while (heap.length) {
      const [d, i] = pop();
      if (d > D.get(i) || d > REACH) continue;
      next(i, (j, c) => {
        const e = d + c;
        if (e < (D.get(j) ?? Infinity)) {
          D.set(j, e);
          from.set(j, i);
          push([e, j]);
        }
      });
    }
    return { D, from };
  };
  // いすとベッドは、ほかの点とつながっている側から入る
  for (const s of Object.values(MD.spots)) if (s.ways) s.n = s.ways.length ? add(s.ways[0]) : -1;
  const trees = nodes.map(spread);
  // ---- 線。近い組から見て、いまの図で遠回りになるときだけ足す ----
  const pairs = [];
  trees.forEach(({ D }, a) => {
    for (let b = a + 1; b < nodes.length; b++) {
      const d = D.get(nodes[b]);
      if (d !== undefined && d <= REACH) pairs.push([d, a, b]);
    }
  });
  pairs.sort((p, q) => p[0] - q[0]);
  const links = nodes.map(() => []),
    edges = [];
  const within = (a, b, max) => {
    const D = new Map([[a, 0]]),
      q = [a];
    // 図は小さいので、近い順に並べ直しながらたどる
    while (q.length) {
      let m = 0;
      for (let k = 1; k < q.length; k++) if (D.get(q[k]) < D.get(q[m])) m = k;
      const u = q.splice(m, 1)[0],
        d = D.get(u);
      if (u === b) return true;
      for (const [v, c] of links[u])
        if (d + c <= max && d + c < (D.get(v) ?? Infinity)) {
          if (!D.has(v)) q.push(v);
          else if (!q.includes(v)) q.push(v);
          D.set(v, d + c);
        }
    }
    return false;
  };
  for (const [d, a, b] of pairs) {
    if (d > 0.01 && within(a, b, d * DETOUR + 0.6)) continue;
    links[a].push([b, d]);
    links[b].push([a, d]);
    const cells = [];
    for (let q = nodes[b]; q !== undefined; q = trees[a].from.get(q)) cells.push(q);
    edges.push([a, b, Math.round(d * 10) / 10, smooth(cells.reverse())]);
  }
  // ---- 折れ線。同じ高さの所は、体の幅で見通せる限りまっすぐにする ----
  function clear(p, q, i, r) {
    const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.2) || 1,
      y = i % sy,
      cells = new Set();
    let c = 0;
    for (let k = 0; k <= n; k++) {
      const x = p[0] + ((q[0] - p[0]) * k) / n,
        z = p[1] + ((q[1] - p[1]) * k) / n;
      for (const a of [-r, r])
        for (const b of [-r, r]) {
          const j = w.idx(Math.floor(x + a), 0, Math.floor(z + b)) - (0 - w.y0) + y;
          if (!cells.has(j)) {
            if (!stand(j) || half(j)) return null;
            cells.add(j);
          }
        }
      c += price(w.idx(Math.floor(x), 0, Math.floor(z)) - (0 - w.y0) + y);
    }
    return (c / (n + 1)) * Math.hypot(q[0] - p[0], q[1] - p[1]);
  }
  function smooth(cells) {
    const P = cells.map(i => {
        const [x, y, z] = at(i);
        return {
          i,
          x: x + 0.5,
          // 階段では、段の角ではなく、のぼりの線の上を歩かせる
          y: half(i) ? y + 0.5 : stand(i) && stairs(i - 1) ? y - 0.25 : y,
          z: z + 0.5,
          flat: stand(i) && !half(i) && !stairs(i - 1),
          up: climb(i) || top(i),
        };
      }),
      out = [P[0]];
    for (let k = 0; k < P.length - 1;) {
      let j = k + 1;
      if (P[k].flat && !P[k].up)
        for (let m = Math.min(P.length - 1, k + 40); m > k + 1; m--) {
          if (!P[m].flat || P[m].up || P[m].y !== P[k].y) continue;
          let same = true,
            sum = 0;
          for (let q = k + 1; q <= m && same; q++) {
            same = P[q].flat && !P[q].up && P[q].y === P[k].y;
            sum += price(P[q].i) * Math.hypot(P[q].x - P[q - 1].x, P[q].z - P[q - 1].z);
          }
          if (!same) continue;
          const c = clear([P[k].x, P[k].z], [P[m].x, P[m].z], P[k].i, BODY);
          if (c !== null && c <= sum * 1.03 + 0.3) {
            j = m;
            break;
          }
        }
      const last = out[out.length - 1],
        prev = out[out.length - 2],
        n = P[j];
      // 同じ向きに続く点は、まとめる
      if (prev) {
        const ax = last.x - prev.x,
          ay = last.y - prev.y,
          az = last.z - prev.z,
          bx = n.x - last.x,
          by = n.y - last.y,
          bz = n.z - last.z,
          la = Math.hypot(ax, ay, az),
          lb = Math.hypot(bx, by, bz);
        if (la && lb && (ax * bx + ay * by + az * bz) / la / lb > 0.99999 && last.up === n.up && prev.up === last.up)
          out.pop();
      }
      out.push(n);
      k = j;
    }
    return out.map((p, k) => {
      const q = out[k + 1],
        wide = q && p.flat && q.flat && p.y === q.y && clear([p.x, p.z], [q.x, q.z], p.i, 0.85) !== null;
      return p.up && q?.up ? [p.x, p.y, p.z, 2] : wide ? [p.x, p.y, p.z, 1] : [p.x, p.y, p.z];
    });
  }
  // ---- 仕上げ: 住人ごとに、日課の居場所がひとつながりか ----
  const zone = new Array(nodes.length).fill(-1);
  let zones = 0;
  nodes.forEach((_, s) => {
    if (zone[s] >= 0) return;
    const q = [s];
    zone[s] = zones;
    for (const u of q)
      for (const [v] of links[u])
        if (zone[v] < 0) {
          zone[v] = zones;
          q.push(v);
        }
    zones++;
  });
  const used = new Set();
  for (const [id, L] of Object.entries(LIFE)) {
    const stops = [...L.day, ...Object.values(L.after ?? {}).flatMap(Object.values)].flat(),
      list = [L.post, ...stops.flatMap(s => s[0]), ...(DAWN[id] ? [DAWN[id]] : [])];
    for (const [k, , o] of stops) {
      if (o?.act && !(o.act in ACT)) bad.push(`表にないしぐさ ${id}: ${k} ${o.act}`);
      for (const h of [o?.go, o?.hold]) if (h && !(h in HOLD)) bad.push(`表にない持ち物 ${id}: ${k} ${h}`);
    }
    for (const r of RETURNS) if (r.who.includes(id)) list.push(STAGE[r.who.indexOf(id)]);
    let z = null;
    for (const k of list) {
      const s = MD.spots[k];
      used.add(k);
      if (!s) bad.push(`日課の居場所がない ${id}: ${k}`);
      else if (s.n >= 0) {
        z ??= zone[s.n];
        if (zone[s.n] !== z) bad.push(`歩いて行けない居場所 ${id}: ${k} ${s.cell}`);
      }
    }
    // いすが持ち場の人は、いすの前の、立てる所を持ち場として書き出す
    const p = MD.spots[L.post];
    if (!p) continue;
    const way = p.ways?.length && at(p.ways[0]);
    MD.npcs[id] = { x: way ? way[0] + 0.5 : p.x, y: p.cell[1], z: way ? way[2] + 0.5 : p.z, yaw: p.yaw };
  }
  for (const [k, s] of Object.entries(MD.spots)) {
    if (!used.has(k)) bad.push('だれも使わない居場所 ' + k);
    if (s.act && !(s.act in ACT)) bad.push(`表にないしぐさ ${k}: ${s.act}`);
    if (s.hold && !(s.hold in HOLD)) bad.push(`表にない持ち物 ${k}: ${s.hold}`);
  }
  if (bad.length) {
    console.log(`住人の道の問題 ${bad.length}件\n  ` + bad.join('\n  '));
    process.exitCode = 1;
  }
  for (const s of Object.values(MD.spots)) {
    if (s.ways?.length) {
      const [x, , z] = at(nodes[s.n]);
      s.from = [x + 0.5, z + 0.5];
    }
    for (const k of ['cell', 'on', 'front', 'ways']) delete s[k];
  }
  delete MD.chairs;
  MD.paths = { n: nodes.map(i => at(i)), e: edges, doors };
  // 置きかわるマスの、いまの姿を書きそえる
  const states = [],
    known = new Map(),
    st = id => {
      if (!known.has(id)) {
        known.set(id, states.length);
        const p = PAL[id];
        states.push([
          p.name.includes(':') ? p.name : 'minecraft:' + p.name,
          // Script API は、はい・いいえの状態を true と false で受け取る
          Object.fromEntries(Object.entries(p.states).map(([k, v]) => [k, DATA.states[k]?.[0] === 'b' ? !!v : v])),
        ]);
      }
      return known.get(id);
    };
  const turns = {},
    turned = new Map();
  for (const [k, l] of Object.entries(MD.turns))
    for (const [x, y, z] of l) {
      const at = `${x},${y},${z}`;
      // やり直したときに、もとの様子へ戻らなくなる
      if (turned.has(at)) throw new Error(`${at} を、2つの出来事(${turned.get(at)} と ${k})で変えている`);
      turned.set(at, k);
    }
  for (const [k, l] of Object.entries(MD.turns))
    turns[k] = l.map(([x, y, z, id]) => [x, y, z, st(w.get(x, y, z)), st(id)]);
  MD.turns = { states, at: turns };
  return { 居場所: Object.keys(MD.spots).length, 点: nodes.length, 線: edges.length, 島: zones, 扉: doors.length };
}

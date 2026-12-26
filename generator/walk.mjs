// 歩いて行けて、歩いて戻れるか: 街から歩いて行ける面をすべてたどり、戻れなくなる場所を見つける
//   体の高さは1.8。半ブロックは歩いて、1段はジャンプでのぼれる。落ちるのは24段まで。柵と塀は越えられない
//   escape(w, MD) … 落ちると出られない所を手当てする。火口の岩棚は溶岩湖に変え、小さな穴は底を上げる
//   strand(w, MD) … 残った問題を { 種類: ['x,y,z 説明', …] } で返す。audit.mjs から呼ばれ、1件でもあれば作成が止まる
//   leaks(w, MD)  … 迷宮の扉を全部閉じても先の部屋へ回りこめてしまう抜け道を、同じ形で返す
//   灯火モード(傷を1つ受けると倒れる)のために、傷つかない歩き方だけでも、どこへでも行けて街へ戻れるかを見る
import { P, PAL, info, AIR } from './lib/world.mjs';
import { VOLCANO } from './layout.mjs';
import { STARS } from '../src/scripts/data/stars.js';
const DROP = 24,
  SOFT = 3, // 傷つかずに落ちられる高さ。3.5段からは傷つく(公式サーバーで測った)
  LAKE = 110, // 溶岩湖の水面の高さ
  OUTSIDE = 40000; // 迷宮の部屋の広さ(面の数)は、いちばん広くてもこれよりずっと少ない

/** 0=通れる 1=下半分がふさがる 2=ふさがる 3=柵(高さ1.5) 4=水 5=つたって登れる 6=溶岩・火 7=上半分がふさがる 8=上に乗ると傷つく(soft のときだけ) */
export function gait(id, soft = false) {
  const i = info(id),
    { name: n, states: s } = PAL[id];
  if (soft && (/^(magma|cactus)$/.test(n) || (/campfire$/.test(n) && !s.extinguished))) return 8;
  if (i.liquid) return n.includes('lava') ? 6 : 4;
  if (/^(soul_)?fire$/.test(n)) return 6;
  if (/^(ladder|vine|cave_vines.*|weeping_vines|twisting_vines)$/.test(n)) return 5;
  if (/^(seagrass|kelp)$/.test(n)) return 4;
  if (!i.solid) return 0;
  if (/double.*slab/.test(n)) return 2;
  if (/slab$/.test(n)) return s['minecraft:vertical_half'] === 'top' ? 7 : 1;
  if (n === 'snow_layer') return s.height >= 6 ? 2 : s.height >= 3 ? 1 : 0;
  if (/fence_gate$|_door$/.test(n)) return n.startsWith('iron') ? 2 : 0;
  if (/trapdoor$/.test(n)) return s.open_bit ? 0 : s.upside_down_bit ? 7 : 1;
  return /(fence|wall|pane|bars)$/.test(n) ? 3 : 2;
}

/** 頼みごとを終えると開く、星のかけらへの入り口。開いたあとの形で調べる。turns は、life.mjs を通ると { states, at } の形に変わる */
const opened = ({ turns: { states, at, ...raw } }) =>
  STARS.flatMap(s => (s.sub && (at ?? raw)['gift_' + s.sub]) || []).filter(c =>
    at ? states[c[4]][0] === 'minecraft:air' : c[3] === AIR,
  );
/** 面から面への動き方。next(面, f) は1歩で行ける面ごとに f を呼び、cell(位置) はそこに立つ面を返す。soft なら、傷つく動きを除く */
export function steps(w, MD, soft = false) {
  const kinds = PAL.map((_, id) => gait(id, soft)),
    K = new Uint8Array(w.b.length),
    W = w.wall,
    sy = w.sy,
    sz = w.sz,
    sx = w.sx;
  for (let i = 0; i < K.length; i++) K[i] = kinds[w.b[i]];
  {
    const { x: X, w: B, steps } = MD.bridge;
    for (const [z, S] of steps) for (let a = -B; a <= B; a++) K[w.idx(X + a, Math.ceil(S / 2) - 1, z)] = S & 1 ? 1 : 2;
  } // 光の橋は、架かったあとの形で調べる
  for (const [x, y, z] of opened(MD)) K[w.idx(x, y, z)] = 0;
  const free = i => K[i] === 0 || K[i] === 4 || K[i] === 5,
    low = i => free(i) || K[i] === 7,
    held = i => K[i] === 1 || K[i] === 4 || K[i] === 5 || K[i - 1] === 2 || K[i - 1] === 3 || K[i - 1] === 7,
    fits = i => (K[i] === 1 ? free(i + 1) && low(i + 2) : free(i) && free(i + 1));
  const next = (i, f) => {
    const y = i % sy;
    if (y < 3 || y > sy - 5) return;
    const c = (i / sy) | 0,
      z = c % sz,
      x = (c / sz) | 0,
      up = K[i] === 1,
      on = held(i),
      wet = K[i] === 4 || K[i] === 5;
    if (wet && fits(i + 1)) f(i + 1);
    if ((wet || !on) && (K[i - 1] === 4 || K[i - 1] === 5) && fits(i - 1)) f(i - 1);
    for (const [d, ok] of [
      [W, x < sx - 1],
      [-W, x > 0],
      [sy, z < sz - 1],
      [-sy, z > 0],
    ]) {
      if (!ok) continue;
      const n = i + d;
      if (K[n] === 1) {
        if (fits(n) && (up || low(i + 2))) f(n);
      } // 半ブロックへ
      else if (fits(n) && (!up || low(n + 2))) {
        let q = n,
          h = 0;
        while (!held(q) && h < DROP && q % sy > 2 && (free(q - 1) || K[q - 1] === 1)) {
          q--;
          h++;
        }
        const fall = h + (up ? 0.5 : 0) - (K[q] === 1 ? 0.5 : 0);
        if (held(q) && !(soft && fall > SOFT && K[q] !== 4 && K[q] !== 5)) f(q);
      } // 同じ高さへ。足場がなければ落ちる
      if (!on || K[n] === 3 || !free(i + 2) || !fits(n + 1) || !held(n + 1)) continue;
      if (K[n + 1] !== 1) f(n + 1);
      else if (up && low(i + 3)) f(n + 1); // 1段上へ
    }
  };
  const cell = l => {
    const i = w.idx(Math.floor(l.x), Math.floor(l.y + 0.01), Math.floor(l.z));
    for (const d of [0, 1, -1, 2, -2]) if (fits(i + d) && held(i + d)) return i + d;
    return i;
  };
  const stands = i => K[i] !== undefined && fits(i) && held(i);
  return { next, cell, stands, K, at: i => [((i / W) | 0) + w.x0, (i % sy) + w.y0, (((i / sy) | 0) % sz) + w.z0] };
}
/** 街から歩いて行ける面(seen)と、そこから街へ歩いて戻れる面(back)。soft なら、傷つかない歩き方だけで */
function survey(w, MD, soft = false) {
  const { next, cell, K, at } = steps(w, MD, soft),
    W = w.wall,
    sy = w.sy;
  const arenas = Object.values(MD.dungeons)
      .flatMap(D => D.rooms)
      .filter(r => r.arrive)
      .map(r => cell(r.arrive)),
    seen = new Uint8Array(K.length),
    list = [];
  for (const s of [cell(MD.start), ...arenas])
    if (!seen[s]) {
      seen[s] = 1;
      list.push(s);
    }
  const from = [],
    to = [];
  for (let h = 0; h < list.length; h++)
    next(list[h], j => {
      if (!seen[j]) {
        seen[j] = 1;
        list.push(j);
      }
      from.push(list[h]);
      to.push(j);
    });
  // 逆向きにたどる。決戦の場からは、光のゲートで帰れる
  const head = new Int32Array(K.length).fill(-1),
    link = new Int32Array(to.length);
  to.forEach((j, e) => {
    link[e] = head[j];
    head[j] = e;
  });
  const back = new Uint8Array(K.length),
    q = [cell(MD.warps.town), ...arenas];
  for (const s of q) back[s] = 1;
  for (let h = 0; h < q.length; h++)
    for (let e = head[q[h]]; e >= 0; e = link[e])
      if (!back[from[e]]) {
        back[from[e]] = 1;
        q.push(from[e]);
      }
  // 戻れない面を、つながった固まりごとにまとめる
  const rest = new Set(list.filter(i => !back[i])),
    lost = [];
  for (const s of rest) {
    rest.delete(s);
    const g = [s];
    for (let h = 0; h < g.length; h++)
      for (const a of [-W, 0, W])
        for (const b of [-sy, 0, sy])
          for (const c of [-1, 0, 1]) if (rest.delete(g[h] + a + b + c)) g.push(g[h] + a + b + c);
    lost.push(g);
  }
  return { seen, back, lost, at };
}
const bowl = (x, z) => Math.hypot(x - VOLCANO.x, z - VOLCANO.z);

export function escape(w, MD) {
  const n = { lava: 0, fill: 0 },
    lava = P('lava'),
    rock = P('blackstone');
  for (let round = 0; round < 6; round++) {
    const { lost, at } = survey(w, MD);
    if (!lost.length) break;
    const cols = new Map(),
      poured = [];
    for (const g of lost)
      for (const i of g) {
        const [x, y, z] = at(i);
        if (bowl(x, z) < 32 && y > LAKE) {
          const k = x + ',' + z;
          cols.set(k, Math.max(cols.get(k) ?? 0, y));
        } else if (g.length <= 6 && w.info(x, y - 1, z).full && w.isAir(x, y, z)) {
          w.set(x, y, z, w.get(x, y - 1, z));
          n.fill++;
        }
      }
    for (const [k, y] of cols) {
      const [x, z] = k.split(',').map(Number);
      for (let b = LAKE - 2; b <= y; b++) w.set(x, b, z, b > LAKE ? AIR : lava);
      poured.push([x, z]);
      n.lava++;
    }
    for (const [x, z] of poured)
      for (const [a, c] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        for (let b = LAKE - 2; b <= LAKE; b++)
          if (!w.info(x + a, b, z + c).solid && w.name(x + a, b, z + c) !== 'lava') w.set(x + a, b, z + c, rock); // 外へ流れ出さないように
  }
  return n;
}

export function strand(w, MD) {
  const bad = {},
    hit = (k, t) => (bad[k] ??= []).push(t),
    { seen, lost, at } = survey(w, MD),
    gentle = survey(w, MD, true);
  const near = (l, r, ok) => {
    const R = Math.ceil(r),
      X = Math.floor(l.x),
      Y = Math.round(l.y),
      Z = Math.floor(l.z);
    for (let x = X - R; x <= X + R; x++)
      for (let z = Z - R; z <= Z + R; z++)
        if (Math.hypot(x + 0.5 - l.x, z + 0.5 - l.z) <= r)
          for (let y = Y - 2; y <= Y + 2; y++) if (w.inside(x, y, z) && ok(w.idx(x, y, z))) return true;
    return false;
  };
  const go = (name, l, r) => {
    if (!l) return;
    if (!near(l, r, i => seen[i])) hit('歩いて行けない', `${l.x},${l.y},${l.z} ${name}`);
    else if (!near(l, r, i => gentle.seen[i] && gentle.back[i]))
      hit('傷つかずには行って戻れない', `${l.x},${l.y},${l.z} ${name}`);
  };
  for (const k in MD.npcs) go('住人 ' + k, MD.npcs[k], 3);
  for (const k in MD.warps) {
    go('星門 ' + k, MD.warps[k].crystal, 3);
    go('星門の行き先 ' + k, MD.warps[k], 1);
  }
  for (const c of MD.chests) go('宝箱 ' + c.id, c, 2.6);
  MD.stars.forEach((s, i) => go('星のかけら ' + i, s, 2.6));
  for (const r of MD.rests) go('宿営地 ' + r.id, r, 3);
  for (const [k, D] of Object.entries(MD.dungeons)) {
    go(k + ' 入口', D.entry, 1.5);
    D.rooms.forEach((R, i) => {
      for (const f of ['rest', 'hint', 'boss', 'crystal', 'portal', 'arrive', 'leave'])
        go(`${k} 部屋${i} ${f}`, R[f], 3);
      for (const f of ['devices', 'lamps', 'spots'])
        for (const l of R[f] ?? []) go(`${k} 部屋${i} ${f}`, l, f === 'spots' ? 1 : 2.6);
    });
  }
  for (const g of lost) hit('入ると歩いて戻れない', `${at(g[0])} から ${g.length}面`);
  return bad;
}

export function leaks(w, MD) {
  const { next, cell, stands, K } = steps(w, MD),
    bad = [];
  for (const D of Object.values(MD.dungeons))
    for (const g of D.gates) for (const [x, y, z] of g.cells) K[w.idx(x, y, z)] = 2;
  for (const [k, D] of Object.entries(MD.dungeons)) {
    // step: 入口からその部屋までに通る扉の数。同じ数の部屋どうし(城の大広間と両わきの塔)は、扉なしで行き来してよい
    const rooms = D.rooms.map((r, i) => ({
      i,
      at: cell(r.arrive ?? r.boss ?? r.rest ?? r.hint ?? r.crystal ?? r.spots[0]),
      step: D.gates.filter(g => g.from < i).length,
    }));
    for (const r of rooms) {
      if (!r.step) continue;
      // その部屋へ歩いて来られる面を、逆向きにたどる。部屋の広さをこえて広がったら、外とつながっている
      const seen = new Set([r.at]);
      for (const j of seen) {
        if (seen.size > OUTSIDE) break;
        for (const d of [0, w.wall, -w.wall, w.sy, -w.sy])
          for (let h = -1; h <= DROP; h++) {
            const i = j + d + h;
            if (!seen.has(i) && stands(i)) next(i, q => q === j && seen.add(i));
          }
      }
      if (seen.size > OUTSIDE) bad.push(`${k} 部屋${r.i} は、外とつながっている`);
      for (const q of rooms) if (q.step < r.step && seen.has(q.at)) bad.push(`${k} 部屋${q.i} → 部屋${r.i}`);
    }
  }
  return bad.length ? { 扉を閉じても入れる抜け道: bad } : {};
}

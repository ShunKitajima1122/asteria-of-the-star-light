// 世界を絵にする。1点ずつ、目から出た線が最初に当たるブロックを探す。CPUの数だけ手分けして描く
//   render([{ out, w, h, eye, at, … }]) … 目の位置 eye から at を見た絵を、PNGで out に書く
//     fov: 広さ(度)  ortho: 真上などから遠近なしで見るときの、縦の半分の広さ(ブロック)  cut: この高さより上を取りのぞく
//     night: 夜の明るさにして、灯りを計算する
//   世界の中身は build/snapshot.* から読む(npm run build が書き出す)
import fs from 'fs';
import os from 'os';
import path from 'path';
import zlib from 'zlib';
import { Worker, isMainThread, workerData, parentPort } from 'worker_threads';
import { fileURLToPath } from 'url';
import { ROOT, readJson } from '../lib/files.mjs';
import { encodePng } from '../../generator/art/canvas.mjs';
import { KIND, shapesOf } from './shapes.mjs';

/** 草と葉の色は、土地(バイオーム)で変わる */
const GRASS = {
    0: [142, 185, 113],
    1: [145, 189, 89],
    2: [191, 183, 85],
    4: [121, 192, 90],
    5: [134, 183, 131],
    6: [106, 112, 57],
    12: [128, 180, 151],
    16: [145, 189, 89],
    27: [136, 187, 103],
    29: [80, 122, 50],
    37: [144, 129, 77],
    132: [121, 192, 90],
    181: [191, 183, 85],
    184: [128, 180, 151],
    192: [182, 219, 97],
    193: [119, 130, 114],
  },
  LEAVES = {
    1: [119, 171, 47],
    2: [174, 164, 42],
    4: [89, 174, 48],
    6: [106, 112, 57],
    12: [96, 161, 123],
    29: [89, 174, 48],
    181: [174, 164, 42],
    184: [96, 161, 123],
    193: [135, 141, 118],
  };

export function loadWorld(prefix = path.join(ROOT, 'build/snapshot')) {
  if (!fs.existsSync(prefix + '.json')) throw new Error('先に npm run build を実行してください');
  const meta = readJson(prefix + '.json'),
    raw = zlib.inflateSync(fs.readFileSync(prefix + '.bin')),
    shared = new SharedArrayBuffer(raw.length);
  new Uint8Array(shared).set(raw);
  return { meta, shared, cells: new Uint16Array(shared), biome: fs.readFileSync(prefix + '.biome') };
}

/** 灯りを、1マスごとに1ずつ弱めながら広げる */
function spreadLight(cells, blocks, { sy, sz }) {
  const shared = new SharedArrayBuffer(cells.length),
    L = new Uint8Array(shared),
    lamp = blocks.map(b => b.light),
    clear = blocks.map(b => b.kind !== KIND.cube || b.light > 0);
  let q = [];
  for (let i = 0; i < cells.length; i++)
    if (lamp[cells[i]]) {
      L[i] = lamp[cells[i]];
      q.push(i);
    }
  const steps = [1, -1, sy, -sy, sy * sz, -sy * sz];
  while (q.length) {
    const next = [];
    for (const i of q)
      for (const d of steps) {
        const j = i + d,
          l = L[i] - 1;
        if (l <= 0 || j < 0 || j >= cells.length || L[j] >= l || !clear[cells[j]]) continue;
        L[j] = l;
        next.push(j);
      }
    q = next;
  }
  return shared;
}

export async function render(views, world = loadWorld()) {
  const { meta, shared, cells, biome } = world,
    { blocks, pictures, unknown } = shapesOf(meta.pal),
    tex = new Uint8Array(pictures.length * 1024),
    light = views.some(v => v.night) ? spreadLight(cells, blocks, meta) : new SharedArrayBuffer(0),
    n = Math.max(1, Math.min(16, os.cpus().length - 2)),
    bufs = views.map(v => new SharedArrayBuffer(v.w * v.h * 4));
  pictures.forEach((p, i) => tex.set(p, i * 1024));
  if (unknown.length) console.log('色の一覧にないブロック(紫で描きます): ' + unknown.join(' '));
  await Promise.all(
    Array.from(
      { length: n },
      (_, k) =>
        new Promise((ok, ng) => {
          const w = new Worker(fileURLToPath(import.meta.url), {
            workerData: { k, n, shared, light, meta, biome, blocks, tex, views, bufs },
          });
          w.on('message', ok);
          w.on('error', ng);
        }),
    ),
  );
  views.forEach((v, i) => {
    fs.mkdirSync(path.dirname(v.out), { recursive: true });
    fs.writeFileSync(v.out, encodePng(v.w, v.h, new Uint8Array(new Uint8Array(bufs[i]))));
  });
}

if (!isMainThread) {
  const { k, n, shared, light, meta, biome, blocks, tex, views, bufs } = workerData,
    cells = new Uint16Array(shared),
    L = new Uint8Array(light),
    { sx, sy, sz, x0, y0, z0 } = meta,
    wall = sz * sy,
    kinds = Uint8Array.from(blocks, b => b.kind);
  const NX = [0, 0, 0, 0, -1, 1],
    NY = [-1, 1, 0, 0, 0, 0],
    NZ = [0, 0, -1, 1, 0, 0],
    SHADE = [0.55, 1, 0.8, 0.8, 0.65, 0.65],
    EPS = 1e-5,
    SKY = -1,
    DEEP = -2; // 水だけに当たった
  const inside = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < sx && y < sy && z < sz,
    kindAt = (x, y, z) => (inside(x, y, z) ? kinds[cells[x * wall + z * sy + y]] : 0);
  const texel = (b, f, u, v) =>
    b.tex[f] * 1024 + (Math.min(15, Math.max(0, (v * 16) | 0)) * 16 + Math.min(15, Math.max(0, (u * 16) | 0))) * 4;
  const hit = { f: 0, u: 0, v: 0, id: 0, x: 0, y: 0, z: 0, water: -1, cross: false };
  const mark = (id, x, y, z, f, u, v, water) => Object.assign(hit, { id, x, y, z, f, u, v, water });

  /** 線をたどり、当たった所までの長さを返す。shadow は影を調べるだけのとき(当たった場所を残さない) */
  function trace(ox, oy, oz, dx, dy, dz, max, shadow, cut) {
    let x = Math.floor(ox),
      y = Math.floor(oy),
      z = Math.floor(oz),
      t = 0,
      f = dy > 0 ? 0 : 1,
      water = -1;
    const ix = 1 / dx,
      iy = 1 / dy,
      iz = 1 / dz,
      ax = Math.abs(ix),
      ay = Math.abs(iy),
      az = Math.abs(iz);
    if (!inside(x, y, z)) {
      // 外から見ているときは、世界に入る所まで進める
      let a = 0,
        b = max;
      for (const [o, i, m] of [
        [ox, ix, sx],
        [oy, iy, sy],
        [oz, iz, sz],
      ]) {
        a = Math.max(a, Math.min(-o * i, (m - o) * i));
        b = Math.min(b, Math.max(-o * i, (m - o) * i));
      }
      if (a >= b) return SKY;
      t = a;
      a += 1e-4;
      x = Math.floor(ox + dx * a);
      y = Math.floor(oy + dy * a);
      z = Math.floor(oz + dz * a);
    }
    let tx = ((dx > 0 ? x + 1 : x) - ox) * ix,
      ty = ((dy > 0 ? y + 1 : y) - oy) * iy,
      tz = ((dz > 0 ? z + 1 : z) - oz) * iz;
    for (let step = 0; step < 1600; step++) {
      if (x < 0 || z < 0 || x >= sx || z >= sz || y < 0 || (y >= sy && dy > 0)) break;
      const id = y < sy && !(cut !== undefined && y + y0 > cut) ? cells[x * wall + z * sy + y] : 0,
        kind = kinds[id],
        b = blocks[id];
      if (kind === KIND.cube || kind === KIND.holes) {
        const px = ox + dx * t - x,
          py = oy + dy * t - y,
          pz = oz + dz * t - z,
          u = f < 4 ? px : pz,
          v = f < 2 ? pz : 1 - py;
        if (kind === KIND.cube || tex[texel(b, f, u, v) + 3] > 100) {
          if (!shadow) mark(id, x, y, z, f, u, v, water);
          return t;
        }
      } else if (kind === KIND.boxes) {
        let best = Infinity,
          face = 0;
        for (const q of b.boxes) {
          const [a, fa] = dx > 0 ? [(x + q[0] - ox) * ix, 4] : [(x + q[3] - ox) * ix, 5],
            [c, fc] = dy > 0 ? [(y + q[1] - oy) * iy, 0] : [(y + q[4] - oy) * iy, 1],
            [e, fe] = dz > 0 ? [(z + q[2] - oz) * iz, 2] : [(z + q[5] - oz) * iz, 3],
            near = Math.max(a, c, e),
            far = Math.min(
              ((dx > 0 ? x + q[3] : x + q[0]) - ox) * ix,
              ((dy > 0 ? y + q[4] : y + q[1]) - oy) * iy,
              ((dz > 0 ? z + q[5] : z + q[2]) - oz) * iz,
            );
          if (near <= far && far > EPS && near > -EPS && near < best) {
            best = near;
            face = near === a ? fa : near === c ? fc : fe;
          }
        }
        if (best < Infinity) {
          const px = ox + dx * best - x,
            py = oy + dy * best - y,
            pz = oz + dz * best - z,
            u = face < 4 ? px : pz,
            v = face < 2 ? pz : 1 - py;
          // see: 絵の透ける所から、向こうが見える
          if (!b.see || (face > 1 && tex[texel(b, face, u, v) + 3] > 100)) {
            if (!shadow) mark(id, x, y, z, face, u, v, water);
            return best;
          }
        }
      } else if (kind === KIND.cross && !shadow) {
        // 2枚の板をななめに組んだ形
        for (const s of [-1, 1]) {
          const den = dx + s * dz;
          if (Math.abs(den) < 1e-6) continue;
          const at = ((s > 0 ? x + z + 1 : x - z) - (ox + s * oz)) / den,
            px = ox + dx * at - x,
            py = oy + dy * at - y,
            pz = oz + dz * at - z;
          if (at < t - EPS || px < 0 || px > 1 || py < 0 || py > 1 || pz < 0 || pz > 1) continue;
          if (tex[texel(b, 2, px, 1 - py) + 3] > 100) {
            mark(id, x, y, z, 1, px, 1 - py, water);
            hit.cross = true;
            return at;
          }
        }
      } else if (kind === KIND.water && !shadow && water < 0) water = t;
      if (tx < ty && tx < tz) {
        x += dx > 0 ? 1 : -1;
        t = tx;
        tx += ax;
        f = dx > 0 ? 4 : 5;
      } else if (ty < tz) {
        y += dy > 0 ? 1 : -1;
        t = ty;
        ty += ay;
        f = dy > 0 ? 0 : 1;
      } else {
        z += dz > 0 ? 1 : -1;
        t = tz;
        tz += az;
        f = dz > 0 ? 2 : 3;
      }
      if (t > max) break;
    }
    if (water >= 0) hit.water = water;
    return water >= 0 ? DEEP : SKY;
  }

  const unit = v => {
    const l = Math.hypot(...v) || 1;
    return v.map(c => c / l);
  };
  views.forEach((v, vi) => {
    const out = new Uint8Array(bufs[vi]),
      eye = [v.eye[0] - x0, v.eye[1] - y0, v.eye[2] - z0],
      F = unit(v.at.map((c, i) => c - v.eye[i])),
      // 真下を見るときは、北を上にする
      R = Math.hypot(F[0], F[2]) < 1e-3 ? [1, 0, 0] : unit([-F[2], 0, F[0]]),
      U = [-R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1]],
      sun = unit(v.sun ?? [-0.45, 0.75, 0.4]),
      wide = Math.tan(((v.fov ?? 70) * Math.PI) / 360),
      ratio = v.w / v.h,
      sky = v.night ? [20, 24, 58] : [135, 180, 235],
      base = v.night ? 0.16 : 0.45,
      sunlight = v.night ? 0.12 : 0.75;
    for (let j = k; j < v.h; j += n)
      for (let i = 0; i < v.w; i++) {
        const a = ((2 * (i + 0.5)) / v.w - 1) * ratio,
          b = 1 - (2 * (j + 0.5)) / v.h;
        let o = eye,
          d = F;
        if (v.ortho) o = eye.map((c, q) => c + (R[q] * a + U[q] * b) * v.ortho);
        else d = unit(F.map((c, q) => c + (R[q] * a + U[q] * b) * wide));
        d = d.map(c => c || 1e-9);
        hit.cross = false;
        const t = trace(...o, ...d, 3000, false, v.cut),
          p = (j * v.w + i) * 4;
        let c = sky;
        if (t === DEEP) c = [40, 80, 150];
        else if (t !== SKY) {
          const B = blocks[hit.id],
            q = texel(B, hit.f, hit.u, hit.v),
            land = biome[hit.x * sz + hit.z];
          c = [tex[q], tex[q + 1], tex[q + 2]];
          const tint = [
            null,
            GRASS[land] ?? GRASS[1],
            LEAVES[land] ?? LEAVES[1],
            [97, 153, 97],
            [128, 167, 85],
            [32, 128, 48],
          ][B.tint];
          if (tint && !(B.tint === 1 && B.kind === KIND.cube && hit.f === 0))
            c =
              B.tint === 1 && B.kind === KIND.cube && hit.f > 1
                ? tint.map(x => x * 0.62)
                : c.map((x, m) => (x * tint[m]) / 255);
          const at = o.map((x, m) => x + d[m] * t + [NX, NY, NZ][m][hit.f] * 0.002),
            [cx, cy, cz] = at.map(Math.floor),
            face = hit.cross ? 0.7 : Math.max(0, NX[hit.f] * sun[0] + NY[hit.f] * sun[1] + NZ[hit.f] * sun[2]);
          let l = base * SHADE[hit.f];
          if (face > 0 && trace(...at, ...sun, 400, true, v.cut) < 0) l += sunlight * face;
          if (!hit.cross && B.kind === KIND.cube) {
            // すみを少し暗くする
            let shut = 0;
            for (const axis of hit.f < 2 ? [0, 2] : hit.f < 4 ? [0, 1] : [1, 2]) {
              const off = at[axis] - Math.floor(at[axis]) - 0.5,
                s = [0, 0, 0];
              s[axis] = off > 0 ? 1 : -1;
              if (kindAt(cx + s[0], cy + s[1], cz + s[2]) === KIND.cube) shut += Math.max(0, Math.abs(off) * 2 - 0.35);
            }
            l *= 1 - Math.min(0.45, shut * 0.28);
          }
          if (v.night) {
            const g = Math.pow((inside(cx, cy, cz) ? L[cx * wall + cz * sy + cy] : 0) / 15, 1.6) * SHADE[hit.f];
            c = [c[0] * (l + g * 1.05), c[1] * (l + g * 0.92), c[2] * (l + g * 0.72)];
          } else c = c.map(x => x * l);
          if (B.light > 8) c = c.map((x, m) => x * 1.6 + [40, 30, 15][m]);
          if (v.fog) {
            const m = Math.min(1, (t / v.fog) ** 2 * 0.9);
            c = c.map((x, q) => x + (sky[q] - x) * m);
          }
        }
        if (hit.water >= 0 && t !== SKY) {
          const m = Math.min(0.85, 0.42 + (t === DEEP ? 20 : Math.min(20, t - hit.water)) * 0.05),
            w = v.night ? 0.3 : 0.95;
          c = c.map((x, q) => x * (1 - m) + [58, 105, 190][q] * m * w);
        }
        hit.water = -1;
        for (let q = 0; q < 3; q++) out[p + q] = Math.min(255, c[q]);
        out[p + 3] = 255;
      }
  });
  parentPort.postMessage('done');
}

// 敵・ボス・住人・仕掛けの形を、ゲームを開かずに絵にする
import { Canvas } from '../../generator/art/canvas.mjs';
const RAD = Math.PI / 180;
const mul = (a, b) =>
  Array.from({ length: 16 }, (_, n) => {
    const i = n >> 2,
      j = n & 3;
    return a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j] + a[i * 4 + 3] * b[12 + j];
  });
const move = (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z, 0, 0, 0, 1];
const spin = (axis, deg) => {
  const c = Math.cos(deg * RAD),
    s = Math.sin(deg * RAD);
  return {
    x: [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, 0, 0, 1],
    y: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1],
    z: [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  }[axis];
};
/** ゲームの回し方: x と y は向きが逆で、z → y → x の順にかける。at は位置のずれ、s は大きさ */
const turn = (r, p, at = [0, 0, 0], s = [1, 1, 1]) =>
  [
    move(...p.map((v, i) => v + at[i])),
    spin('z', r[2]),
    spin('y', -r[1]),
    spin('x', -r[0]),
    [s[0], 0, 0, 0, 0, s[1], 0, 0, 0, 0, s[2], 0, 0, 0, 0, 1],
    move(-p[0], -p[1], -p[2]),
  ].reduce(mul);
/** 形のファイルは、左右を逆にして書く決まり(右手が x のマイナス側)。絵にするときに戻す */
const flip = ([x, y, z]) => [-x, y, z];
const put = (m, [x, y, z]) => [0, 4, 8].map(i => m[i] * x + m[i + 1] * y + m[i + 2] * z + m[i + 3]);

/** 形を、面(4つの角と、絵の中の場所)の一覧にする。pose は、骨ごとの動き(pose.mjs) */
function faces(model, pose = { lids: { scale: [1, 0, 1] }, cat_lids: { scale: [1, 0, 1] } }) {
  const at = {},
    out = [];
  for (const b of model.bones) {
    const q = pose[b.name] ?? {},
      r = [0, 1, 2].map(i => (b.rot?.[i] ?? 0) + (q.rotation?.[i] ?? 0));
    let m = turn(r, flip(b.pivot), flip(q.position ?? [0, 0, 0]), q.scale);
    if (b.parent) m = mul(at[b.parent], m);
    at[b.name] = m;
    for (const c of b.cubes) {
      const q = c.rot ? mul(m, turn(c.rot, flip(c.pivot ?? c.o.map((v, i) => v + c.s[i] / 2)))) : m,
        [x0, y0, z0] = [-c.o[0] - c.s[0], c.o[1], c.o[2]],
        [x1, y1, z1] = [x0 + c.s[0], y0 + c.s[1], z0 + c.s[2]],
        [w, h, d] = c.s.map(v => Math.max(1, Math.ceil(v))),
        // 絵の場所は、箱で1つか、面ごと。面ごとのときは、書いていない面は見えない
        own = !Array.isArray(c.uv) && c.uv,
        [u, v] = own ? [0, 0] : c.uv;
      for (const [side, corners, ...box] of [
        ['north', [x1, y1, z0, x0, y1, z0, x0, y0, z0, x1, y0, z0], u + d, v + d, w, h],
        ['south', [x0, y1, z1, x1, y1, z1, x1, y0, z1, x0, y0, z1], u + 2 * d + w, v + d, w, h],
        ['east', [x1, y1, z1, x1, y1, z0, x1, y0, z0, x1, y0, z1], u, v + d, d, h],
        ['west', [x0, y1, z0, x0, y1, z1, x0, y0, z1, x0, y0, z0], u + d + w, v + d, d, h],
        ['up', [x1, y1, z1, x0, y1, z1, x0, y1, z0, x1, y1, z0], u + d, v, w, d],
        ['down', [x1, y0, z0, x0, y0, z0, x0, y0, z1, x1, y0, z1], u + d + w, v, w, d],
      ])
        if (!own || own[side])
          out.push({
            P: [0, 3, 6, 9].map(i => put(q, corners.slice(i, i + 3))),
            uv: own ? [...own[side].uv, ...own[side].uv_size] : box,
            canvas: model.canvas,
          });
    }
  }
  return out;
}

/** 形 model を、背景が透明な size×size の絵にする。{ layers: [形…], pose, box: [小さい角, 大きい角], hidden } も渡せる。
 *  hidden(x, y, z) が真になる所は描かない(床や壁の中) */
export function drawModel(model, { size = 240, yaw = 32, pitch = 14 } = {}) {
  const { layers = [model], pose, box, hidden } = model,
    F = layers.flatMap(m => faces(m, pose)),
    all = F.flatMap(f => f.P),
    lo = box?.[0] ?? [0, 1, 2].map(i => Math.min(...all.map(p => p[i]))),
    hi = box?.[1] ?? [0, 1, 2].map(i => Math.max(...all.map(p => p[i]))),
    tall = Math.max(hi[1] - lo[1], Math.hypot(hi[0] - lo[0], hi[2] - lo[2]) * 0.8),
    k = (size * 0.84) / tall,
    view = [spin('x', pitch), spin('y', 180 + yaw), move(...lo.map((v, i) => -(v + hi[i]) / 2))].reduce(mul),
    depth = new Float32Array(size * size).fill(Infinity),
    out = new Canvas(size);
  for (const { P, uv, canvas } of F) {
    const S = P.map(p => {
        const q = put(view, p);
        // 細かい端数を落とす。計算の仕方がわずかに違うパソコンでも、同じ絵になる
        return [size / 2 + q[0] * k, size / 2 - q[1] * k, -q[2]].map(v => Math.round(v * 1024) / 1024);
      }),
      a = S[1].map((v, i) => v - S[0][i]),
      b = S[3].map((v, i) => v - S[0][i]),
      det = a[0] * b[1] - a[1] * b[0],
      xs = S.map(s => s[0]),
      ys = S.map(s => s[1]);
    if (Math.abs(det) < 1e-6) continue;
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(size - 1, Math.max(...ys)); y++)
      for (let x = Math.max(0, Math.floor(Math.min(...xs))); x <= Math.min(size - 1, Math.max(...xs)); x++) {
        const dx = x + 0.5 - S[0][0],
          dy = y + 0.5 - S[0][1],
          s = (dx * b[1] - dy * b[0]) / det,
          t = (a[0] * dy - a[1] * dx) / det,
          z = S[0][2] + a[2] * s + b[2] * t;
        if (s < 0 || t < 0 || s >= 1 || t >= 1 || z >= depth[y * size + x]) continue;
        const c = canvas.get(uv[0] + Math.floor(s * uv[2]), uv[1] + Math.floor(t * uv[3]));
        if (!c[3] || hidden?.(...P[0].map((v, i) => v + (P[1][i] - v) * s + (P[3][i] - v) * t))) continue;
        depth[y * size + x] = z;
        // 透明度が低い点は、自分で光る点
        const l = c[3] < 128 ? 1.12 : 0.96;
        out.set(x, y, [...c.slice(0, 3).map(v => Math.min(255, v * l)), 255]);
      }
  }
  return out;
}
/** models: { 名前: 形 } を、1マス size の絵にして、格子もようの上に並べる */
export function drawModels(models, { cols = 6, size = 240, ...o } = {}) {
  const all = Object.values(models),
    sheet = new Canvas(Math.min(cols, all.length) * size, Math.ceil(all.length / cols) * size);
  sheet.rect(0, 0, sheet.w, sheet.h, (x, y) =>
    (Math.floor(x / size) + Math.floor(y / size)) & 1 ? '#5c6a78' : '#667686',
  );
  all.forEach((m, n) => sheet.blit(drawModel(m, { size, ...o }), (n % cols) * size, Math.floor(n / cols) * size));
  return sheet;
}

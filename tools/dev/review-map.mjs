import fs from 'node:fs';
import { Canvas, encodePng } from '../../generator/art/canvas.mjs';
import { loadWorld, render } from '../preview/world.mjs';

// ブロック番号は版によって違う。状態まで含む値で照合し、地下も含めて真上から見た一列を塗る。
export function difference(a, b) {
  const { sx, sy, sz, x0, y0, z0 } = b.meta;
  if (['sx', 'sy', 'sz', 'x0', 'y0', 'z0'].some(k => a.meta[k] !== b.meta[k]))
    throw Error('地図の範囲が変わりました。新旧の座標を確認してください');
  const ids = new Map(b.meta.pal.map((p, i) => [JSON.stringify(p), i]));
  const same = Int32Array.from(a.meta.pal, p => ids.get(JSON.stringify(p)) ?? -1);
  const colors = ['#192b3b', '#43e68a', '#fe6179', '#ffca57'];
  const canvas = new Canvas(sx, sz);
  const count = [0, 0, 0, 0],
    areas = new Map();
  for (let x = 0; x < sx; x++)
    for (let z = 0; z < sz; z++) {
      let mark = 0;
      const start = (x * sz + z) * sy;
      for (let y = 0; y < sy; y++) {
        const i = start + y,
          old = a.cells[i],
          next = b.cells[i];
        if (same[old] === next) continue;
        const type = a.meta.pal[old].name === 'air' ? 1 : b.meta.pal[next].name === 'air' ? 2 : 3;
        count[type]++;
        mark = mark && mark !== type ? 3 : type;
        const key = [x >> 4, y >> 4, z >> 4].join('/');
        let area = areas.get(key);
        if (!area) {
          area = { n: 0, x: 0, y: 0, z: 0 };
          areas.set(key, area);
        }
        area.n++;
        area.x += x + x0;
        area.y += y + y0;
        area.z += z + z0;
      }
      canvas.set(x, z, colors[mark]);
    }
  const groups = [...areas.values()]
    .sort((l, r) => r.n - l.n)
    .slice(0, 6)
    .map(g => ({ blocks: g.n, x: Math.round(g.x / g.n), y: Math.round(g.y / g.n), z: Math.round(g.z / g.n) }));
  const focus = groups[0] ?? { x: 0, y: 71, z: 0 };
  return {
    changes: { added: count[1], removed: count[2], changed: count[3], total: count[1] + count[2] + count[3], groups },
    focus,
    canvas,
  };
}
export async function maps(old, dir) {
  const a = loadWorld(old + '/build/snapshot'),
    b = loadWorld();
  const { changes, focus, canvas } = difference(a, b);
  fs.writeFileSync(dir + '/changes.png', encodePng(canvas.w, canvas.h, canvas.d));
  const { x, y, z } = focus;
  const center = changes.total ? [x, y, z] : [0, 71, 0];
  const size = changes.total ? 32 : 106;
  const position = [center[0] + size * 0.42, center[1] + size * 0.76, center[2] + size];
  for (const [side, world] of [
    ['before', a],
    ['after', b],
  ]) {
    const { x0, z0, sx, sz } = world.meta;
    await render(
      [
        {
          out: dir + '/' + side + '.png',
          eye: position,
          at: center,
          w: 880,
          h: 520,
          fov: 57,
          ...(changes.total ? { cut: y + 9 } : {}),
        },
        {
          out: dir + '/' + side + '-map.png',
          eye: [x0 + sx / 2, 420, z0 + sz / 2],
          at: [x0 + sx / 2, 0, z0 + sz / 2],
          w: sx,
          h: sz,
          ortho: sz / 2,
        },
      ],
      world,
    );
  }
  return { ...changes, focus };
}

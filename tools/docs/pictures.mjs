// 仕様書の絵。ゲームの形とアイコン(generator/art)を、その場で描く
import zlib from 'zlib';
import { Canvas, encodePng } from '../../generator/art/canvas.mjs';
import { M as FOES } from '../../generator/art/enemies.mjs';
import '../../generator/art/bosses.mjs';
import { M as DEVICES } from '../../generator/art/devices.mjs';
import { ICONS } from '../../generator/art/icons.mjs';
import { drawModel } from '../preview/models.mjs';
import { face, person } from '../preview/people.mjs';
import { DATA, MD } from './game.mjs';
const { NPCS, LIFE, ENEMIES, BOSSES } = DATA;

/** まわりの透明な所を切り落とす */
function trim(c) {
  let [x0, y0, x1, y1] = [c.w, c.h, 0, 0];
  for (let y = 0; y < c.h; y++)
    for (let x = 0; x < c.w; x++)
      if (c.d[(y * c.w + x) * 4 + 3])
        [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x + 1), Math.max(y1, y + 1)];
  return new Canvas(x1 - x0, y1 - y0).rect(0, 0, x1 - x0, y1 - y0, (x, y) => c.get(x + x0, y + y0));
}
/** { 名前: 絵 }。f=顔 p=住人(持ち場での姿) e=敵 b=ボス i=アイコン */
export const pictures = () => ({
  ...Object.fromEntries(
    Object.keys(NPCS).flatMap(k => [
      [`f-${k}`, trim(drawModel(face(k), { size: 72, yaw: 24, pitch: 8 }))],
      [`p-${k}`, trim(drawModel(person(k, MD.spots[LIFE[k]?.post]), { size: 300 }))],
    ]),
  ),
  ...Object.fromEntries(
    Object.keys(ENEMIES).map(k => [`e-${k}`, trim(drawModel(FOES[k] ?? DEVICES[k], { size: 180 }))]),
  ),
  ...Object.fromEntries(
    Object.keys(BOSSES).map(k => [k.replace('boss_', 'b-'), trim(drawModel(FOES[k], { size: 340 }))]),
  ),
  ...Object.fromEntries(Object.entries(ICONS).map(([k, c]) => [`i-${k}`, c])),
});

/** PNGの、大きさと画素。同じ絵でも、縮め方はパソコンによって違うことがあるので、くらべるときはほどいて見る */
export function pixels(b) {
  const data = [];
  for (let i = 8; i < b.length; i += b.readUInt32BE(i) + 12)
    if (b.toString('latin1', i + 4, i + 8) === 'IDAT') data.push(b.subarray(i + 8, i + 8 + b.readUInt32BE(i)));
  return b.toString('latin1', 16, 24) + zlib.inflateSync(Buffer.concat(data)).toString('latin1');
}
export const png = c => encodePng(c.w, c.h, c.d);

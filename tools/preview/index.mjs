// ゲームを開かずに、できあがりを絵で確かめる: npm run preview -- <見たい物>
import path from 'path';
import { ROOT, args, readJson } from '../lib/files.mjs';
import { M as ENEMIES } from '../../generator/art/enemies.mjs';
import '../../generator/art/bosses.mjs';
import '../../generator/art/people.mjs';
import { M as DEVICES } from '../../generator/art/devices.mjs';
import { drawModels } from './models.mjs';
import { drawIcons } from './icons.mjs';
import { render } from './world.mjs';

const HELP = `見たい物を選んでください(絵は build/preview/ にできます)

  npm run preview -- models              敵・ボス・住人・仕掛けの形をすべて
  npm run preview -- models wolf         名前に wolf を含む物だけを大きく
  npm run preview -- icons               アイコンと、文字に混ぜる印と、粒子
  npm run preview -- map                 世界全体を真上から
  npm run preview -- town                街を真上から
  npm run preview -- room forest 2       迷宮の部屋を、天井を外して上から
                                         (forest desert snow volcano castle。部屋は0から)
  npm run preview -- look 30,90,60 0,72,0       目の位置から、見る先を見た景色
  npm run preview -- look 30,90,60 0,72,0 --night --fov 60 --cut 95 --size 1600x900

地形の絵は、最後に npm run build したときの世界を描きます。色は面ごとの平均なので、
ゲームの画面とは見え方が違います。形・位置・抜けを確かめるために使ってください。`;
const opt = args(process.argv.slice(2), ['night']),
  [what, ...rest] = opt._,
  out = f => path.join(ROOT, 'build/preview', f + '.png'),
  [w, h] = String(opt.size ?? '1200x800')
    .split('x')
    .map(Number),
  done = f => console.log('build/preview/' + f + '.png'),
  common = {
    w,
    h,
    night: !!opt.night,
    ...(opt.fov ? { fov: +opt.fov } : {}),
    ...(opt.cut ? { cut: +opt.cut } : {}),
  };
const save = (canvas, f) => {
  canvas.save(out(f));
  done(f);
};
const see = async (view, f) => {
  await render([{ ...common, ...view, out: out(f) }]);
  done(f);
};
const sheet = (all, test, f, o) => {
  const some = Object.fromEntries(Object.entries(all).filter(([k]) => test(k)));
  if (Object.keys(some).length) save(drawModels(some, o), f);
  return Object.keys(some).length;
};
if (what === 'models' && rest[0]) {
  if (!sheet({ ...ENEMIES, ...DEVICES }, k => k.includes(rest[0]), 'models-' + rest[0], { cols: 4, size: 420 })) {
    console.error('その名前の形はありません。あるのは:\n' + Object.keys({ ...ENEMIES, ...DEVICES }).join(' '));
    process.exitCode = 1;
  }
} else if (what === 'models') {
  sheet(ENEMIES, k => !/^(boss|npc)_/.test(k), 'models-enemies');
  sheet(ENEMIES, k => k.startsWith('boss_'), 'models-bosses', { cols: 4, size: 360 });
  sheet(ENEMIES, k => k.startsWith('npc_'), 'models-people');
  sheet(DEVICES, k => !k.endsWith('_on'), 'models-devices');
} else if (what === 'icons') save(drawIcons(), 'icons');
// 次の2つは、遊び方ガイド(generator/guide.mjs)の地図と同じ範囲
else if (what === 'map') await see({ w: 1400, h: 1966, eye: [0, 420, -90], at: [0, 0, -90], ortho: 330 }, 'map');
else if (what === 'town') await see({ w: 1200, h: 1200, eye: [0.5, 300, 0.5], at: [0.5, 0, 0.5], ortho: 72 }, 'town');
else if (what === 'room') {
  const D = readJson(path.join(ROOT, 'build/mapdata.json')).dungeons[rest[0]],
    r = D?.rooms[+rest[1]];
  if (!r) {
    console.error(HELP);
    process.exit(1);
  }
  await see(
    { eye: [r.x, r.y0 + 26, r.z + 17], at: [r.x, r.y0 + 1, r.z + 1], cut: +(opt.cut ?? r.y0 + 5), sun: [0.2, 1, 0.3] },
    `room-${rest[0]}-${rest[1]}`,
  );
} else if (what === 'look' && rest.length === 2) {
  const [eye, at] = rest.map(p => p.split(',').map(Number));
  await see({ eye, at, fog: 700 }, 'look');
} else {
  console.log(HELP);
  if (what) process.exitCode = 1;
}

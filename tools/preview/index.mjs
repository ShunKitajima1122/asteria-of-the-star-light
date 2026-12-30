// ゲームを開かずに、できあがりを絵で確かめる: npm run preview -- <見たい物>
import path from 'path';
import { ROOT, args, readJson } from '../lib/files.mjs';
import { M as ENEMIES } from '../../generator/art/enemies.mjs';
import '../../generator/art/bosses.mjs';
import { M as DEVICES } from '../../generator/art/devices.mjs';
import { M as SCENERY, shapeOf } from '../../generator/art/scenery.mjs';
import { SCENERY as STAGE } from '../../src/scripts/data/scenery.js';
import '../../generator/art/people.mjs';
import { MAPS } from '../../generator/layout.mjs';
import { ACT, LIFE } from '../../src/scripts/data/life.js';
import { drawModels } from './models.mjs';
import { person } from './people.mjs';
import { stageOf } from './pose.mjs';
import { drawIcons } from './icons.mjs';
import { render } from './world.mjs';

const HELP = `見たい物を選んでください(絵は build/preview/ にできます)

  npm run preview -- models              敵・ボス・住人・仕掛け・技で出てくる物の形をすべて
  npm run preview -- models wolf         名前に wolf を含む物だけを大きく
  npm run preview -- people              住人が、日課の姿勢としぐさをしている所
  npm run preview -- people smith        1人だけを大きく(名前は src/scripts/data/npcs.js の鍵)
  npm run preview -- acts                しぐさを、少しずつ時間をずらして全部
  npm run preview -- stage               技で出てくる物が、突き出てから引っこむまで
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
/** しぐさに合う持ち物 */
const PROPS = {
  hammer: 'hammer',
  sweep: 'broom',
  read: 'book',
  write: 'pen',
  stir: 'ladle',
  eat: 'spoon',
  drink: 'mug',
  guard: 'spear',
  clap: 'clapper',
  polish: 'cloth',
  hoe: 'hoe',
  pick: 'basket',
  pour: 'can',
  reach: 'oilcan',
  wash: 'cloth',
  hang: 'cloth',
  mend: 'cloth',
  draw: 'brush',
  play: 'stick',
  spar: 'sword',
  aim: 'bow',
  strum: 'lute',
  fish: 'rod',
  poke: 'tongs',
  carry: 'tray',
  grind: 'sword',
  sow: 'sack',
  chop: 'axe',
};
const save = (canvas, f) => {
  canvas.save(out(f));
  done(f);
};
const see = async (view, f) => {
  await render([{ ...common, ...view, out: out(f) }]);
  done(f);
};
/** 地図の範囲を、ちょうど真上から写す。px=絵の横幅 */
const above = ({ x0, z0, w, h }, px) => {
  const [x, z] = [x0 + w / 2, z0 + h / 2];
  return { w: px, h: Math.round((px * h) / w), eye: [x, 420, z], at: [x, 0, z], ortho: h / 2 };
};
const sheet = (all, test, f, o) => {
  const some = Object.fromEntries(Object.entries(all).filter(([k]) => test(k)));
  if (Object.keys(some).length) save(drawModels(some, o), f);
  return Object.keys(some).length;
};
if (what === 'models' && rest[0]) {
  const all = { ...ENEMIES, ...DEVICES, ...SCENERY };
  if (!sheet(all, k => k.includes(rest[0]), 'models-' + rest[0], { cols: 4, size: 420 })) {
    console.error('その名前の形はありません。あるのは:\n' + Object.keys(all).join(' '));
    process.exitCode = 1;
  }
} else if (what === 'models') {
  sheet(ENEMIES, k => !/^(boss|npc)_/.test(k), 'models-enemies');
  sheet(ENEMIES, k => k.startsWith('boss_'), 'models-bosses', { cols: 4, size: 360 });
  sheet(ENEMIES, k => k.startsWith('npc_'), 'models-people');
  sheet(DEVICES, k => !k.endsWith('_on'), 'models-devices');
  sheet(SCENERY, () => true, 'models-scenery', { cols: 4, size: 360 });
} else if (what === 'people') {
  const spots = readJson(path.join(ROOT, 'build/mapdata.json')).spots,
    all = {};
  for (const [id, L] of Object.entries(LIFE)) {
    if (rest[0] && rest[0] !== id) continue;
    if (L.go) all[id + ' 歩く'] = person(id, { pose: 1, hold: L.go });
    for (const l of [...L.day, ...Object.values(L.after ?? {}).flatMap(Object.values)])
      for (const [s, , o] of l) {
        const k = Array.isArray(s) ? s[0] : s;
        all[`${id} ${k}`] = person(id, { ...spots[k], ...o });
      }
  }
  if (!Object.keys(all).length) {
    console.error('その名前の住人はいません。いるのは:\n' + Object.keys(LIFE).join(' '));
    process.exitCode = 1;
  } else
    save(
      drawModels(all, rest[0] ? { cols: 5, size: 300 } : { cols: 14, size: 130 }),
      'people' + (rest[0] ? '-' + rest[0] : ''),
    );
} else if (what === 'acts') {
  const all = {};
  for (const a in ACT)
    for (const t of [2.2, 2.7, 3.1]) all[`${a} ${t}`] = person('guild', { act: a, hold: PROPS[a] ?? '' }, t);
  save(drawModels(all, { cols: 12, size: 150 }), 'acts');
} else if (what === 'stage') {
  // 予兆の間(8ティック)、突き出たあと、引っこむところ。根のように長さのある物は、4マス分だけ
  const all = {};
  for (const k in STAGE) {
    if (rest[0] && rest[0] !== k) continue;
    const { move, fall } = STAGE[k],
      // 星喰いの口(maw)では、牙がかみ合うまでの長さ
      len = move === 'lance' ? 16 : /run|dash/.test(move) ? 4 : k === 'maw' ? 8 : 0;
    // 倒れる物は、引っこむ代わりに、右ななめ前へ倒す
    const end = fall ? { fall: 25, len: 10 } : { drop: 25, len };
    for (const t of fall ? [4, 9, 12, 24, 36, 41, 45, 47] : [4, 9, 10, 12, 16, 24, 27, 31])
      all[`${k} ${t}`] = {
        layers: [SCENERY[shapeOf(k)]],
        pose: stageOf(k, t, { wait: 8, ...end }).bones,
        // 床の下と、壁の中は見えない
        hidden: move === 'lance' ? (x, y, z) => z > 0 : (x, y) => y < 0,
        box: [
          [-40, 0, move === 'lance' ? -250 : -70],
          [40, 110, 40],
        ],
      };
  }
  save(drawModels(all, { cols: 8, size: rest[0] ? 260 : 170, yaw: 55 }), 'stage' + (rest[0] ? '-' + rest[0] : ''));
} else if (what === 'icons') save(drawIcons(), 'icons');
// 次の2つは、遊び方ガイドと仕様書の地図のもと
else if (what === 'map') await see(above(MAPS.world, 1400), 'map');
else if (what === 'town') await see(above(MAPS.town, 1200), 'town');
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

// ゲームを開かずに、できあがりを絵で確かめる: npm run preview -- <見たい物>
import path from 'path';
import { ROOT, args, readJson } from '../lib/files.mjs';
import { M as ENEMIES } from '../../generator/art/enemies.mjs';
import '../../generator/art/bosses.mjs';
import { M as DEVICES } from '../../generator/art/devices.mjs';
import { NPCS, M as PEOPLE } from '../../generator/art/people.mjs';
import { HANDS } from '../../generator/art/hands.mjs';
import { ACT, BEAT, SNAP, HOLD, HOLDS, LIFE, POSE } from '../../src/scripts/data/life.js';
import { NPCS as PEOPLE_DATA } from '../../src/scripts/data/npcs.js';
import { Model } from '../../generator/art/model.mjs';
import { drawModels } from './models.mjs';
import { poseOf } from './pose.mjs';
import { drawIcons } from './icons.mjs';
import { render } from './world.mjs';

const HELP = `見たい物を選んでください(絵は build/preview/ にできます)

  npm run preview -- models              敵・ボス・住人・仕掛けの形をすべて
  npm run preview -- models wolf         名前に wolf を含む物だけを大きく
  npm run preview -- people              住人が、日課の姿勢としぐさをしている所
  npm run preview -- people smith        1人だけを大きく(名前は src/scripts/data/npcs.js の鍵)
  npm run preview -- acts                しぐさを、少しずつ時間をずらして全部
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
/** 住人を、姿勢・しぐさ・持ち物つきで描く。座る人には、いすの代わりの箱を置く */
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
const seat = new Model('seat', {}).bone('seat', [0, 0, 0]).box([-8, 0, -10], [16, 8, 16], 'bark', '#8a6a44').build();
function person(id, { pose = 0, act = '', hold = '' }, t = 2.2) {
  const v = PEOPLE_DATA[id]?.v ?? NPCS.indexOf(id),
    { bones, size } = poseOf({ v, pose, act: ACT[act], hold: HOLD[hold], every: BEAT[act] ?? (SNAP[act] && 50) }, t),
    root = (bones.root ??= { rotation: [0, 0, 0], position: [0, 0, 0], scale: [1, 1, 1] });
  // 大きさは、足もとを中心にかかる
  root.scale = root.scale.map(k => k * size);
  root.position = root.position.map(k => k * size);
  return {
    layers: [
      PEOPLE['npc_' + NPCS[v]],
      ...(hold ? [HANDS[HOLDS.indexOf(hold) - 1]] : []),
      ...(pose === POSE.sit ? [seat] : []),
    ],
    pose: bones,
    box:
      pose === POSE.sleep
        ? [
            [-16, 0, -20],
            [16, 24, 18],
          ]
        : [
            [-14, -1, -14],
            [14, 39, 14],
          ],
  };
}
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

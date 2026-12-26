// 生成の入口: node generator/build.mjs [--snapshot <prefix>] [--out <dir>] [--routes <file>]
//   snapshot は、絵にする道具(tools/preview)と、前の版と比べる道具(tools/compare.mjs)が読む、全部のマスの写し
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { World, PAL, lintErrors } from './lib/world.mjs';
import { BOUNDS } from './layout.mjs';
import { buildTerrain } from './terrain.mjs';
import { buildFlora } from './flora.mjs';
import { buildTown, buildShrine } from './town.mjs';
import { buildForest, buildDesert, buildSnow, buildVolcano } from './dungeons.mjs';
import { buildPlaces } from './places.mjs';
import { buildStars } from './stars.mjs';
import { buildCastle } from './castle.mjs';
import { exportWorld, mapData } from './export.mjs';
import { audit, settle } from './audit.mjs';
import { escape } from './walk.mjs';
import { routes } from './routes.mjs';
import { buildLife } from './life.mjs';
const arg = n => {
  const i = process.argv.indexOf('--' + n);
  return i > 0 ? process.argv[i + 1] : null;
};
const t0 = Date.now(),
  log = m => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${m}`);
const w = new World(BOUNDS);
const T = buildTerrain(w);
log('terrain');
log('flora ' + JSON.stringify(buildFlora(w, T)));
const MD = {
  npcs: {},
  warps: {},
  chests: [],
  stars: [],
  dungeons: {},
  traps: [],
  rests: [],
  spots: {}, // 住人の居場所
  turns: {}, // 物語で置きかわるマス
  bells: {}, // 店の呼び鈴
  chairs: [], // いす。住人が道にしない段差
};
buildTown(w, T, MD);
buildShrine(w, T, MD);
log('town');
buildForest(w, T, MD);
buildDesert(w, T, MD);
buildSnow(w, T, MD);
buildVolcano(w, T, MD);
log('dungeons');
log('castle ' + JSON.stringify(buildCastle(w, T, MD)));
log('places ' + JSON.stringify(buildPlaces(w, T, MD)));
log('stars ' + buildStars(w, T, MD));
log('settle ' + JSON.stringify(settle(w)));
log('escape ' + JSON.stringify(escape(w, MD)) + ' ' + JSON.stringify(settle(w)));
log('connect ' + w.connect());
log('autoBE ' + w.autoBE());
if (lintErrors.size) {
  console.log('ブロック指定の誤り:\n' + [...lintErrors].join('\n'));
  process.exitCode = 1;
}
const snap = arg('snapshot');
if (snap) {
  fs.mkdirSync(path.dirname(snap), { recursive: true });
  // 圧縮は、このあとの検査や書き出しと並んで進む
  zlib.deflate(Buffer.from(w.b.buffer.slice(0)), { level: 1 }, (e, d) => {
    if (e) throw e;
    fs.writeFileSync(snap + '.bin', d);
  });
  fs.writeFileSync(snap + '.biome', w.biome);
  fs.writeFileSync(
    snap + '.json',
    JSON.stringify({
      sx: w.sx,
      sy: w.sy,
      sz: w.sz,
      x0: w.x0,
      y0: w.y0,
      z0: w.z0,
      pal: PAL.map(p => ({ name: p.name, states: p.states })),
    }),
  );
  log('snapshot');
}
log('life ' + JSON.stringify(buildLife(w, MD)));
const md = mapData(w, T, MD);
{
  const bad = Object.entries(audit(w, md)),
    n = bad.reduce((a, [, l]) => a + l.length, 0);
  if (n) {
    console.log(`検査で見つかった問題 ${n}件`);
    for (const [k, l] of bad)
      console.log(`  ${k}: ${l.length}件\n    ${l.slice(0, +(arg('show') ?? 6)).join('\n    ')}`);
    if (!arg('show')) process.exitCode = 1;
  }
  log('検査');
}
fs.mkdirSync('build', { recursive: true });
fs.writeFileSync('build/mapdata.json', JSON.stringify(md));
log('mapdata ' + JSON.stringify(md).length + ' bytes');
const rt = arg('routes');
if (rt) {
  fs.mkdirSync(path.dirname(rt), { recursive: true });
  fs.writeFileSync(rt, routes(w, md));
  log('歩く試験の道順');
}
const out = arg('out');
if (out) {
  const trial = process.env.ASTERIA_TRIAL,
    n = exportWorld(w, out, {
      name: '星灯のアステリア' + (trial ? `(確認用 ${trial})` : ''),
      spawn: MD.start,
    });
  log('world: ' + n + ' files, ' + w.be.size + ' block entities');
}

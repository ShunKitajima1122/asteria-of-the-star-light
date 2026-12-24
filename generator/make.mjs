// すべてを作り直して配布用ファイルにする: node generator/make.mjs
//   ワールド → 音楽(作成済みなら省略。--music で作り直し) → パック → dist/星灯のアステリア.mcworld → dist/あそびかた.html
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  t0 = Date.now();
const run = (label, ...args) => {
  console.log(`\n== ${label}`);
  const r = spawnSync(
    process.execPath,
    args.map((a, i) => (i ? a : path.join('generator', a))),
    { cwd: ROOT, stdio: 'inherit' },
  );
  if (r.status !== 0) {
    console.error(`${label} で失敗しました`);
    process.exit(1);
  }
};
run('ワールド', 'build.mjs', '--out', 'build/world');
if (process.argv.includes('--music') || !fs.existsSync(path.join(ROOT, 'build/music/town.ogg')))
  run('音楽(ffmpegが必要)', 'music.mjs');
else console.log('\n== 音楽は作成済みのものを使います');
run('パック', 'packs.mjs');
run('配布ファイル', 'dist.mjs');
run('遊び方ガイド', 'guide.mjs');
console.log(`\n完了 ${((Date.now() - t0) / 1000).toFixed(0)}秒`);

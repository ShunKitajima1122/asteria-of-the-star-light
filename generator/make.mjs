// すべてを作り直して配布用ファイルにする: npm run build
//   ワールド(と、歩く試験の道順) → パック → dist/星灯のアステリア.mcworld → dist/あそびかた.html
//   曲は assets/music にある書き出し済みの物を使う。曲を直したときは npm run music で書き出しておく
import { spawnSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  t0 = Date.now();
if (process.argv.length > 2) {
  console.error('npm run build は、何も付けずに使います(dist と build を作り直します)');
  process.exit(1);
}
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
run('ワールド', 'build.mjs', '--out', 'build/world', '--routes', 'build/routes.js', '--snapshot', 'build/snapshot');
run('パック', 'packs.mjs');
run('配布ファイル', 'dist.mjs');
run('遊び方ガイド', 'guide.mjs');
console.log(`\n完了 ${((Date.now() - t0) / 1000).toFixed(0)}秒`);

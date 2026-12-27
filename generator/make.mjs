// すべてを作り直して配布用ファイルにする: npm run build
//   ワールド(と、歩く試験の道順) → パック → dist/星灯のアステリア.mcworld → dist/あそびかた.html
//   曲は assets/music にある書き出し済みの物を使う。曲を直したときは npm run music で書き出しておく
//   npm run build -- --trial <印> … 直した物を遊んで確かめるときに使う。ワールドの名前に印が付き、配布版と取り違えない。
//                                  手帳に「デバッグ」(src/debug)が付き、物語の好きな所から始められる
import { spawnSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  t0 = Date.now();
const [opt, trial = '', ...rest] = process.argv.slice(2);
if (opt && (opt !== '--trial' || !/^[A-Za-z0-9-]{1,20}$/.test(trial) || rest.length)) {
  console.error(`使い方(どちらも build と dist を作り直します)
  npm run build                    配布用のワールド
  npm run build -- --trial <印>    確認用のワールド。手帳に「デバッグ」が付く。印は半角の英数字と - で20字まで`);
  process.exit(1);
}
process.env.ASTERIA_TRIAL = trial;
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

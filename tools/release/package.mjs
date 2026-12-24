// 配布ページにのせるファイルをまとめる: npm run package   (先に npm run build)
//   dist/Asteria_v<版>/ に、mcworld・zip(ワールドのフォルダー+あそびかた+はじめに)・あそびかた.html・説明文・画像を作る
//   版の番号は generator/packs.mjs の VERSION。配るまでの手順は docs/release.md
import fs from 'fs';
import path from 'path';
import { ROOT, walk } from '../lib/files.mjs';
import { NAME, zip } from '../../generator/dist.mjs';
import { VERSION } from '../../generator/packs.mjs';
import { fill, page } from './page.mjs';
const at = (...p) => path.join(ROOT, ...p),
  version = VERSION.join('.'),
  title = `Asteria_v${version}`,
  out = at('dist', title),
  world = at('dist', NAME + '.mcworld'),
  guide = at('dist/あそびかた.html');
for (const f of [world, guide, at('build/stage/level.dat')])
  if (!fs.existsSync(f)) {
    console.error('先に npm run build を実行してください');
    process.exit(1);
  }
if (fs.readFileSync(at('build/stage/levelname.txt'), 'utf8') !== NAME) {
  console.error('いまあるのは確認用のワールドです。何も付けずに npm run build をやり直してください');
  process.exit(1);
}
const { files: extra, bad } = page();
if (bad.length) {
  console.error(bad.join('\n'));
  process.exit(1);
}
// 配布ページのファイル名は半角の英数字なので、ガイドの中のファイル名を言いかえる
const parts = fs.readFileSync(guide, 'utf8').split(`<b>${NAME}.mcworld</b>`);
if (parts.length !== 2) throw new Error('ガイドの中に、言いかえる文が見つかりません(generator/guide.mjs)');
const html = Buffer.from(parts.join('ダウンロードした<b>mcworldファイル</b>'), 'utf8');
/** Windowsのメモ帳でも読めるように、BOMとCRLFを付ける */
const text = Buffer.from('\ufeff' + fill('readme.txt').replaceAll('\n', '\r\n'));
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.copyFileSync(world, path.join(out, title + '.mcworld'));
fs.writeFileSync(path.join(out, 'あそびかた.html'), html);
fs.writeFileSync(
  path.join(out, title + '.zip'),
  zip([
    ['はじめに.txt', text],
    ['あそびかた.html', html],
    ...walk(at('build/stage')).map(f => ['Asteria/' + f, fs.readFileSync(at('build/stage', f))]),
  ]),
);
for (const [f, data] of extra) {
  fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true });
  fs.writeFileSync(path.join(out, f), data);
}
for (const f of walk(out)) {
  const n = fs.statSync(path.join(out, f)).size;
  console.log(`dist/${title}/${f}  ${n < 1e5 ? Math.ceil(n / 1024) + 'KB' : (n / 1048576).toFixed(1) + 'MB'}`);
}
console.log('説明文と画像は、まとめるたびに置きかわります。直すときは tools/release/page/ のほうを直してください');

// 配布ページにのせるファイルをまとめる: npm run package   (先に npm run build)
//   dist/Asteria_v<版>/ に、mcworld・zip(ワールドのフォルダー+あそびかた+はじめに)・あそびかた.html を作る
//   版の番号は generator/packs.mjs の VERSION。配るまでの手順は docs/release.md
import fs from 'fs';
import path from 'path';
import { ROOT, walk } from '../lib/files.mjs';
import { NAME, zip } from '../../generator/dist.mjs';
import { ENGINE, VERSION } from '../../generator/packs.mjs';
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
// 配布ページのファイル名は半角の英数字なので、ガイドの中のファイル名を言いかえる
const parts = fs.readFileSync(guide, 'utf8').split(`<b>${NAME}.mcworld</b>`);
if (parts.length !== 2) throw new Error('ガイドの中に、言いかえる文が見つかりません(generator/guide.mjs)');
const html = Buffer.from(parts.join('ダウンロードした<b>mcworldファイル</b>'), 'utf8');
/** Windowsのメモ帳でも読めるように、BOMとCRLFを付ける */
const text = Buffer.from(
  '\ufeff' +
    fs
      .readFileSync(at('tools/release/readme.txt'), 'utf8')
      .replace('{版}', version)
      .replace('{対応}', ENGINE.join('.'))
      .replace(/\r?\n/g, '\r\n'),
);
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
for (const f of walk(out))
  console.log(`dist/${title}/${f}  ${(fs.statSync(path.join(out, f)).size / 1048576).toFixed(1)}MB`);

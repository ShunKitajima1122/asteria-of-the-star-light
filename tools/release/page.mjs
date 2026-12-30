// 配布ページにのせる文と画像を、tools/release/ から用意する
//   package.mjs が dist/ に書き出し、npm run check が、のせられる形になっているかを調べる
import fs from 'fs';
import path from 'path';
import { ROOT, walk } from '../lib/files.mjs';
import { ENGINE, VERSION } from '../../generator/packs.mjs';
const at = f => path.join(ROOT, 'tools/release', f),
  version = VERSION.join('.');
/** 元のファイルの名前と、書き出すときの名前 */
const NAMES = [
  [/^description\.txt$/, '説明文.txt'],
  [/^thumbnail\.(png|jpg)$/, 'サムネイル.$1'],
  [/^scenery(\d+)\.jpg$/, '記事用の画像/風景$1.jpg'],
];
/** 文の中の {版} と {対応} を、いまの版の番号に置きかえる。改行と先頭の印は、直した人の環境によらずそろえる */
export const fill = f =>
  fs
    .readFileSync(at(f), 'utf8')
    .replace(/^\ufeff|\r(?=\n)/g, '')
    .replaceAll('{版}', version)
    .replaceAll('{対応}', ENGINE.join('.'));

/** files は [書き出す名前, 中身] の一覧、bad は見つけた問題の一覧 */
export function page() {
  const files = [],
    bad = [];
  for (const f of walk(at('page'))) {
    const src = 'tools/release/page/' + f,
      name = NAMES.find(([re]) => re.test(f));
    if (!name) {
      bad.push(`${src}: 名前は description.txt・thumbnail.png(jpgも可)・scenery番号.jpg のどれかにしてください`);
      continue;
    }
    let data = fs.readFileSync(at('page/' + f));
    if (f.startsWith('thumbnail.') && data.length > 2e6)
      bad.push(`${src}: 配布ページにのせられるのは2MBまでです(いま${(data.length / 1e6).toFixed(1)}MB)`);
    if (f === 'description.txt') {
      const text = fill('page/' + f);
      for (const [m] of text.matchAll(/\{[^}\n]*\}/g)) bad.push(`${src}: 置きかえ方の分からない印があります ${m}`);
      const log = text.split('\n').filter(l => /^v\d/.test(l));
      if (!log.some(l => l.startsWith(`v${version}（`)))
        bad.push(`${src}: 「更新履歴」に v${version} の行がありません`);
      for (const l of log)
        if (!/^v[\d.]+（\d{4}\/\d\d\/\d\d \d\d:\d\d）\u3000\S/.test(l))
          bad.push(
            `${src}: 「更新履歴」は「v1.0.0（2026/12/24 10:41）　公開」の形（日時のあとは全角の空白）で書いてください: ${l.slice(0, 30)}`,
          );
      // 先頭の印(BOM)は、Windowsで開いたときの文字化けを防ぐ
      data = Buffer.from('\ufeff' + text);
    }
    files.push([f.replace(...name), data]);
  }
  for (const n of ['説明文', 'サムネイル'])
    if (files.filter(([f]) => f.startsWith(n + '.')).length !== 1)
      bad.push(`${n}の元のファイルを、1つだけ置いてください`);
  return { files, bad };
}

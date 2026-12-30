// 道具どうしで使う、ファイルまわりの部品
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
/** このリポジトリのいちばん上のフォルダー */
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
/** 更新ページのデータ1つの上限。旧版から引き継ぐ人が受けとる大きさなので、配布ファイル(9MB)の半分より小さく保つ */
export const UPDATE_MAX = 4e6;
/** フォルダーの中の全ファイル。区切りはどの環境でも / */
export const walk = (dir, p = '') =>
  !fs.existsSync(dir)
    ? []
    : fs
        .readdirSync(dir, { withFileTypes: true })
        .flatMap(e => (e.isDirectory() ? walk(path.join(dir, e.name), p + e.name + '/') : [p + e.name]))
        .sort();
/** 注釈つきのJSONも読む */
export const readJson = file =>
  JSON.parse(
    fs
      .readFileSync(file, 'utf8')
      .replace(/^\uFEFF/, '')
      .replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (_, s) => s ?? ''),
  );
/** --名前 値 と --名前(値なしは true)、それ以外は _ に入れる */
export function args(list = process.argv.slice(2), flags = []) {
  const o = { _: [] };
  for (let i = 0; i < list.length; i++) {
    const m = /^--([a-z-]+)(?:=(.*))?$/.exec(list[i]);
    if (!m) o._.push(list[i]);
    else o[m[1]] = m[2] ?? (flags.includes(m[1]) || list[i + 1] === undefined ? true : list[++i]);
  }
  return o;
}

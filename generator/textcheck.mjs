// 画面に出す文字の検査。見つけたら、パックの作成を止める
//   1. 画面のフォントにない記号(★ ❤ ▮ → など。✕の四角になる)と、前の文字に重なって出る漢字(渡 術 衛 件 務)
//   2. 見出しやチャットを screen.js 以外から出している所(空の見出しは黒い板だけが残り、読みの印 {星灯} はそのまま出る)
//   3. 二重の%(文には1つだけ書く。チャットと画面に渡すときに、core/ruby.js の percent が重ねる)
//   4. アイコンの絵と、本体が幅を測る場所の印が合っていない所(左右にずれて、となりの文字に重なる)
import fs from 'fs';
import path from 'path';
/** 画面のフォント(なめらかなフォント)と、名札の文字画像の両方にある範囲 */
const SHOWN = c =>
  c < 0x7f ||
  c === 0xa7 ||
  c === 0xd7 ||
  c === 0x2015 ||
  c === 0x2026 ||
  (c >= 0x3001 && c <= 0x30ff) ||
  (c >= 0x3280 && c <= 0x32ff) ||
  (c >= 0x4e00 && c <= 0x9fff) ||
  (c >= 0xff01 && c <= 0xff5e) ||
  (c >= 0xffe9 && c <= 0xffee);
/** 文のうち、画面のフォントにない文字(看板の検査にも使う) */
export const hidden = t => [...t].filter(c => !SHOWN(c.codePointAt(0)));
/** 前の文字に重なって出る漢字。本体の画面のフォントでは、前の文字に重ねる記号の番号(U+3099 など)に置かれている。1.26.71の画面に、使う文字をすべて並べて確かめた(名札と看板には正しく出る) */
const OVERLAP = '件决術卻務渡衛眾';
const walk = d =>
  fs
    .readdirSync(d, { withFileTypes: true })
    .flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const bare = t => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, ''); // 注釈は画面に出ない
const isIcon = v => v.codePointAt(0) >= 0xe000 && v.codePointAt(0) <= 0xf8ff;
/** 1マスの中で、絵のある列の [左端, 右端] */
const span = (s, X, Y, n) => {
  let a = 99,
    b = -1;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      if (s.get(X + x, Y + y)[3]) {
        a = Math.min(a, x);
        b = Math.max(b, x);
      }
  return [a, b];
};
/** アイコンの並び方の検査。決まりは art/icons.mjs の説明を参照 */
export function checkIcons(glyph, sheet) {
  const bad = [],
    used = new Set();
  for (const [k, v] of Object.entries(glyph)) {
    if (!isIcon(v)) continue;
    const n = v.codePointAt(0) - 0xe100;
    if (v.length !== 1 || n < 160 || n > 239 || used.has(n)) {
      bad.push(k + ': マスの場所');
      continue;
    }
    used.add(n);
    const [a, b] = span(sheet, (n & 15) * 16, (n >> 4) * 16, 16),
      [c, d] = span(sheet, (n & 15) * 10, (n >> 4) * 10, 10);
    if (a !== 0 || c !== 0 || d !== b - (/^[hmd]\d$/.test(k) ? 1 : 0))
      bad.push(`${k}: 絵は${a}〜${b}、幅の印は${c}〜${d}`);
  }
  if (bad.length) throw new Error('アイコンの幅の検査で問題が見つかりました\n' + bad.join('\n'));
  return used.size;
}
/** scripts: スクリプトのフォルダー  packs: パックのフォルダー */
export function checkText(scripts, packs, glyph) {
  const bad = [];
  let n = 0;
  const see = (t, at) => {
    n += t.length;
    for (const c of hidden(t))
      bad.push(`${at}: 「${c}」(U+${c.codePointAt(0).toString(16)})は、画面のフォントにありません`);
    for (const c of t)
      if (OVERLAP.includes(c))
        bad.push(`${at}: 「${c}」は、画面では前の文字に重なります(別の漢字か、ひらがなにしてください)`);
  };
  for (const f of scripts.flatMap(walk)) {
    const at = path.basename(f);
    if (!f.endsWith('.js') || at === 'glyph.js') continue;
    const t = bare(fs.readFileSync(f, 'utf8'));
    see(t, at);
    if (at !== 'ruby.js' && t.includes('%%'))
      bad.push(`${at}: %が二重です(1つだけ書けば、チャットと画面に出すときに重なります)`);
    if (at !== 'screen.js')
      for (const [k, by] of Object.entries({ setTitle: 'banner', sendMessage: 'tell', setActionBar: 'footer' }))
        if (t.includes(`.${k}(`)) bad.push(`${at}: ${k} は使わず、screen.js の ${by} で出してください`);
    if (at !== 'combat.js' && /\bG\.tag/.test(t)) bad.push(`${at}: 名札用の記号(tag…)は、画面には出せません`);
  }
  for (const [k, v] of Object.entries(glyph)) if (!k.startsWith('tag') && !isIcon(v)) see(v, 'glyph.' + k);
  for (const d of packs)
    for (const f of fs.existsSync(path.join(d, 'texts')) ? walk(path.join(d, 'texts')) : [])
      see(fs.readFileSync(f, 'utf8'), path.basename(f));
  if (bad.length)
    throw new Error('画面に出す文字の検査で問題が見つかりました\n' + [...new Set(bad)].slice(0, 20).join('\n'));
  return n;
}

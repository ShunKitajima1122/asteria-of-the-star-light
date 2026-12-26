// 読みの表(src/scripts/data/yomi.js)の言葉を、文の中から探す部品と、HTMLのルビ。あそびかた・仕様書・読みの点検(tools/check/yomi.mjs)が使う
import { YOMI } from '../src/scripts/data/yomi.js';
import { FIRST, ICON, LIKE, OVER, split } from '../src/scripts/core/ruby.js';
const KANJI = '[\\u3005\\u4e00-\\u9fff]';
/** 表の言葉のどれかに当たる、正規表現の文字。長い言葉を先に見る。
 *  1字の言葉は、名詞だけを見る。「街灯・灯籠」のようにほかの漢字と続く物と、「灯す・灯る」は、読みがちがう */
export const WORDS = Object.keys(YOMI)
  .sort((a, b) => b.length - a.length)
  .map(w => (w[1] ? w : `(?<!${KANJI})${w}(?!${KANJI}|[りるれろっさしすせそ])`))
  .join('|');

/** 言葉 w に、ルビをふったHTML。かなには付けない */
export function over(w) {
  const runs = /** @type {[string, string][]} */ ([]);
  for (const [c, y] of split(w)) {
    const last = runs.at(-1);
    if (last && !last[1] === !y) runs.splice(-1, 1, [last[0] + c, last[1] + y]);
    else runs.push([c, y]);
  }
  return runs.map(([c, y]) => (y ? `<ruby>${c}<rt>${y}</rt></ruby>` : c)).join('');
}
/** HTMLの文書 html の本文で、言葉がはじめて出る所に、ルビをふる。ゲームの文から写した印 {星灯} は消す。
 *  地図の上の札(class="area")は、せまいので飛ばす */
export function ruby(html) {
  const at = html.indexOf('<body>'),
    done = new Set(),
    word = new RegExp(`\\{?(${WORDS})\\}?`, 'g');
  let skip = false;
  return (
    html.slice(0, at) +
    html.slice(at).replace(/<[^>]*>|[^<]+/g, t => {
      if (t[0] === '<') skip = t.startsWith('<span class="area"') || (skip && t !== '</span>');
      return t[0] === '<' || skip
        ? t
        : t.replace(word, (_, w) => {
            if (done.has(w)) return w;
            done.add(w);
            return over(w);
          });
    })
  );
}
/** HTMLの中の印 {星灯} を、ルビにする。<code> の中は、書き方の見本なので、そのまま残す */
export const inked = html =>
  html.replace(new RegExp(`<(style|script|code)\\b[^]*?</\\1>|\\{(${WORDS})\\}`, 'g'), (t, _, w) => (w ? over(w) : t));

/** 画面に出た文 t の、フリガナの行を消して、漢字の所に印を戻す。ゲームの ruby(core/ruby.js)の逆。
 *  印がそのまま出ているか、読みの字が漢字の真上の番になければ、例外にする */
export function marked(t) {
  if (/[{}]/.test(t)) throw new Error(`読みの印が、そのまま画面に出る: ${t}`);
  const out = [];
  let top = '';
  for (const line of t.split('\n')) {
    const row = line.replace(/§./g, '');
    if (row && [...row].every(c => c.charCodeAt(0) - FIRST >= 0 && c.charCodeAt(0) - FIRST < 256)) {
      top = row;
      continue;
    }
    if (!top) {
      out.push(line);
      continue;
    }
    let s = '',
      i = 0, // 読みの行の、次に見る所
      wide = 0; // 読みが、次の字の上にはみ出した数
    for (let j = 0; j < line.length;) {
      const w = Object.keys(OVER).find(w => line.startsWith(w, j) && top.startsWith(OVER[w], i)),
        c = w ?? line.slice(j, j + (line[j] === '§' ? 2 : 1)),
        n = (top.charCodeAt(i) || 0) - FIRST;
      j += c.length;
      s += w ? `{${w}}` : c;
      if (w) {
        i += OVER[w].length;
        wide = OVER[w].length - w.length;
      } else if (c[0] === '§') continue;
      else if (wide) wide--;
      else if (n >= LIKE.length && n < ICON) throw new Error(`フリガナが、漢字の上にない: ${line}`);
      else i++;
    }
    if (i < top.length) throw new Error(`フリガナの行が、文より長い: ${line}`);
    out.push(s);
    top = '';
  }
  return out.join('\n');
}

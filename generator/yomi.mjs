// 読みの表(src/scripts/data/yomi.js)の言葉を、文の中から探す部品。あそびかたのルビと、読みの点検(tools/check/yomi.mjs)が使う
import { YOMI } from '../src/scripts/data/yomi.js';
const KANJI = '[\\u3005\\u4e00-\\u9fff]';
/** 表の言葉のどれかに当たる、正規表現の文字。長い言葉を先に見る。
 *  1字の言葉は、名詞だけを見る。「街灯・灯籠」のようにほかの漢字と続く物と、「灯す・灯る」は、読みがちがう */
export const WORDS = Object.keys(YOMI)
  .sort((a, b) => b.length - a.length)
  .map(w => (w[1] ? w : `(?<!${KANJI})${w}(?!${KANJI}|[りるれろっさしすせそ])`))
  .join('|');
/** HTMLの文書 html の本文で、言葉がはじめて出る所に、ルビをふる。地図の上の札(class="area")は、せまいので飛ばす */
export function ruby(html) {
  const at = html.indexOf('<body>'),
    done = new Set(),
    // ゲームの文から写した「星弾(せいだん)」は、読みの部分も置きかえる
    word = new RegExp(`(${WORDS})(?:\\([ぁ-んー]+\\))?`, 'g');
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
            return `<ruby>${w}<rt>${YOMI[w]}</rt></ruby>`;
          });
    })
  );
}

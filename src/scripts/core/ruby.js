// フリガナ: 漢字の上に出す、小さな読み
//   文の中の {星灯} は、読みを付ける印。すぐ上に1行足して、漢字の真上にあたる所に、読みの字を置く。読みは data/yomi.js の表から引く
//   読みの字と、ほかの字と同じ幅の見えない字は、この世界では使わないイ文字(U+A15A〜A259)の絵を差しかえて作る(generator/art/furigana.mjs)
import { YOMI } from '../data/yomi.js';
export const FIRST = 0xa15a;
const cell = n => String.fromCharCode(FIRST + n);
/** 見えない字の、幅の手本。番号はこの順。かなは「の」、ここにない字は「漢」と同じ幅とみなす。U+2605 は、名札に出す強敵の印 */
export const LIKE = String.fromCharCode(...Array.from({ length: 95 }, (_, i) => 32 + i)) + 'の×…―￫￭\u2605漢';
/** アイコン(U+E1A0〜E1EF)と同じ幅の、見えない字の、はじめの番号 */
export const ICON = 176;
const blank = c => {
  const k = c.charCodeAt(0),
    n = LIKE.indexOf(k > 0x3040 && k < 0x3100 ? 'の' : c);
  return cell(k >= 0xe1a0 && k < 0xe1f0 ? ICON + k - 0xe1a0 : n < 0 ? LIKE.length - 1 : n);
};
/** 言葉を1字ずつに分ける。かなには読みがない: 呪い師 → [['呪', 'まじな'], ['い', ''], ['師', 'し']] */
export const split = w => {
  const y = YOMI[w].split(' ');
  return [...w].map((c, i) => /** @type {[string, string]} */ ([c, y[i] === c ? '' : y[i]]));
};
/** 読みの絵。漢字の続きごとに、{at: はじめの番号, n: 漢字の数, l: 番号ごとの読み}。番号は、漢字1字に1つ。1字にかなが4つ以上なら、次の字の上も使う */
export const READ = /** @type {{ at: number, n: number, l: string[] }[]} */ ([]);
let end = LIKE.length;
/** 言葉 → その上に置く字 */
export const OVER = /** @type {Record<string, string>} */ ({});
for (const w in YOMI) {
  let run = null;
  OVER[w] = split(w)
    .map(([c, y]) => {
      if (!y) {
        run = null;
        return blank(c);
      }
      if (!run) READ.push((run = { at: end, n: 0, l: [] }));
      const l = y.match(/.{1,3}/g);
      run.n++;
      run.l.push(...l);
      return l.map(() => cell(end++)).join('');
    })
    .join('');
}
/** 印だけを取りのぞく。上に行を足せない所(画面の題・2行あるボタンなど)で使う */
export const plain = t => t.replace(/\{(.+?)\}/g, '$1');
/** 色の記号・印・1字ずつに分ける */
const parts = t => t.matchAll(/§.|\{(.+?)\}|[^]/g);
const size = (c, w = undefined) =>
  w ? w.length : c[0] === '§' ? 0 : c < '\x7f' ? 0.5 : c > '\ue000' && c < '\uf900' ? 1.5 : 1;
/** 文の長さ(半角は半分) */
export const width = t => [...parts(t)].reduce((n, [c, w]) => n + size(c, w), 0);
/** ゲームが行を折る字数。1.26.71の画面で、会話は20字、チャットは25字だった */
export const LINE = 20;
/** いちばん後ろの印までの字数。印がなければ0 */
export const reach = line => {
  let n = 0,
    end = 0;
  for (const [c, w] of parts(line)) {
    n += size(c, w);
    if (w) end = n;
  }
  return end;
};
/** ボタンの1行に入る字数。1.26.71の画面では、14.4〜15.4字で折られた。枠の高さは2行ぶんで、はみ出した字は、黙って切れるか「…」になる */
export const BUTTON = 14;
/** 中央の見出しの、1行の字数。横1920の画面に入るのは、GUIの大きさ3で16字、4で12字(docs/bedrock-notes.md)。
 *  もっとせまい画面でも、言葉の途中で折られない長さにする。場面の字幕(systems/story.js)を書くときと、点検が使う */
export const TITLE = 10;
/** 文が、ボタンの中で何行になるか。空白のあとの言葉は、次の1行に入るなら丸ごと送られ、入らなければ途中で折られる。点検と試験が使う */
export const rows = t =>
  t
    .replace(/§./g, '')
    .split('\n')
    .reduce((sum, line) => {
      const width = s =>
        [...s].reduce((n, c) => {
          const k = c.charCodeAt(0) - FIRST; // フリガナの行の、見えない字は、手本の字と同じ幅
          return n + (k < 0 || k >= end ? size(c) : k < 95 ? 0.5 : k >= ICON && k < ICON + 80 ? 1.5 : 1);
        }, 0);
      let n = 1,
        x = 0;
      for (const word of line.split(/(?<= )(?! )/)) {
        const w = width(word.trimEnd());
        if (x + w > BUTTON && w <= BUTTON) {
          n++;
          x = 0;
        }
        for (x += w; x > BUTTON; x -= BUTTON) n++;
        x += width(word) - w;
      }
      return sum + n;
    }, 0);
/** 色の印があるか。ボタンの字には、色を付けない: ボタンの地は、ふだんは明るい灰色、選ぶと緑になり、両方で読める色がない。
 *  付けなければ、ゲームが濃い灰色と白を使い分ける。太字(§l)などの、色を変えない印はよい。点検と試験が使う */
export const tinted = t => /§[^klor]/.test(t);
/** 行を分けて、印を LINE 字までに入れる。印の手前でゲームに折られると、読みと漢字が離れる */
const fold = line => {
  const out = [''];
  let n = 0, // いまの行の字数
    at = 0, // 分けてよい所
    m = 0; // そこまでの字数
  for (const [c, w] of parts(line)) {
    n += size(c, w);
    let l = out.pop();
    if (w && n > LINE && at) {
      out.push(l.slice(0, at));
      l = l.slice(at);
      n -= m;
      at = 0;
    }
    out.push((l += c));
    if (/[、。]/.test(c)) [at, m] = [l.length, n];
  }
  return out;
};
/** 行を分けられる所: 句読点・中黒・空白のあと、かっこの前、助詞などのかなと、漢字・カタカナ・数字の間。
 *  行の頭の中黒と空白、かっこの中の中黒(「能力・スキル」など)、読みの印の中では分けない */
const GAP =
  /(?<=[、。])(?![、。」)])|(?<=.・)(?![^「」]*」)|(?<!^ *) +|(?<=[^ ])(?=\()|(?<=[はがをにでともへのてばらただいなくかつ])(?=[0-9一-鿿ァ-ヶ「{])(?![^{}]*\})/g;
/** 分ける所の減点。文の切れ目、読点と空白、中黒、助詞の順に選ぶ */
const cost = c => (/[。!?]/.test(c) ? 0 : /[、 ]/.test(c) ? 10 : c === '・' ? 20 : 30);
/** そのまま渡すと、ゲームが折った行の頭に「、」や「。」が来るか */
export const stray = line => {
  let n = 0;
  for (const [c, w] of parts(line)) {
    const k = size(c, w);
    if (n + k > LINE && '、。」)'.includes(c)) return true;
    n = n + k > LINE ? k : n + k;
  }
  return false;
};
/** 会話と手帳の文の、LINE 字に入らない行を分ける。ゲームにまかせると、言葉の途中で折られ、「。」だけが次の行に残ることもある。
 *  行の数は増やさず(行の頭に「、」が来るときだけ、1行増やす)、長さをそろえる。字下げは、入るかぎり次の行にも引きつぐ */
export const wrap = t =>
  t
    .split('\n')
    .map(line => {
      if (width(line) <= LINE) return line;
      const pad = /^ */.exec(line)[0],
        /** [前の行の終わり, 次の行の始まり, 減点] */
        at = [[0, pad.length, 0]];
      for (const { 0: s, index: i } of line.matchAll(GAP)) at.push([i, i + s.length, cost(line[i - 1] + s)]);
      at.push([line.length, line.length, 0]);
      /** その所から先の、いちばんよい分け方 [点数(小さいほどよい), 行] */
      const best = /** @type {[number, string[]][]} */ ([]);
      best[at.length - 1] = [0, []];
      for (let i = at.length - 2; i >= 0; i--)
        for (let j = i + 1; j < at.length; j++) {
          const s = line.slice(at[i][1], at[j][0]),
            l = i && width(pad + s) > LINE ? s : pad + s,
            n = width(l) / LINE,
            rows = Math.max(1, Math.ceil(n)),
            sum = rows * 1000 + (rows - 1) * 100 + (stray(l) ? 1000 : 0) + at[j][2] + (rows - n) ** 2 + best[j][0];
          if (!best[i] || sum < best[i][0]) best[i] = [sum, [l, ...best[j][1]]];
        }
      return best[0][1].join('\n');
    })
    .join('\n');
/** 持ち物の説明の行。ゲームは折り返さず、長い行は画面の右にはみ出す */
export const lore = t =>
  wrap(plain(t))
    .split('\n')
    .map(l => '§r§7' + l);
/** チャットと、手帳や会話の画面は、「%」を訳語の名前の印と見なして消す。2つ続けると、1つ出る。
 *  見出し・画面の下・品物の説明では、書いたとおりに出るので、通さない */
export const percent = t => t.replaceAll('%', '%%');
/** 印を、フリガナにする。何も付けないと、左にそろって折り返す所(会話・手帳の本文・チャット)の形になる。
 *  wide は、折り返さずに中央へそろう所(見出し・ボタン・名札・看板など)で付ける。読みの行を、文と同じ幅にする */
export const ruby = (t, wide) => {
  if (!t.includes('{')) return t;
  let on = ''; // いま効いている色
  return t
    .split('\n')
    .flatMap(l => (wide ? l : fold(l)))
    .map(line => {
      const from = on;
      let top = '',
        cut = 0,
        over = 0; // 読みが、次の字の上にはみ出した数
      for (const [c, w] of parts(line)) {
        if (w) {
          cut = (top += OVER[w]).length;
          over = OVER[w].length - w.length;
        } else if (c[0] !== '§') {
          if (over) over--;
          else top += blank(c);
        } else {
          top += c;
          on = c === '§r' ? '' : on + c;
        }
      }
      if (!cut) return line;
      if (!wide) top = top.slice(0, cut);
      // 読みの行で変えた色を、文の始まりの色に戻す
      return `${top}${top.includes('§') ? '§r' + from : ''}\n${plain(line)}`;
    })
    .join('\n');
};

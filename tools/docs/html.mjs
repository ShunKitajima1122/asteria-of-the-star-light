// 仕様書(HTML)を組み立てる部品。文字は h`…${値}…` で埋めこむと、HTMLの記号として働かない形になる

/** HTMLとして書いた文字。もう1度埋めこんでも、そのまま使われる */
class Html {
  constructor(s) {
    this.s = s;
  }
  toString() {
    return this.s;
  }
}
const SAFE = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const raw = s => new Html(String(s));
/** 埋めこむ形の文字にする。並びはつなげ、中身のない物は何も出さない */
export const esc = v =>
  v instanceof Html
    ? v.s
    : Array.isArray(v)
      ? v.map(esc).join('')
      : v === undefined || v === null || v === false
        ? ''
        : String(v).replace(/[&<>"]/g, c => SAFE[c]);
export const h = (t, ...v) => raw(t.map((s, i) => s + (i < v.length ? esc(v[i]) : '')).join(''));
/** 中身のある物だけを、区切りの文字でつなぐ */
export const join = (l, sep = '、') => raw(l.map(esc).filter(Boolean).join(esc(sep)));
export const br = l => join(l, raw('<br>'));
export const code = t => h`<code>${t}</code>`;
/** この仕様書の中へのリンク。番地があることは、できあがりを作るときに確かめる */
export const link = (id, t) => h`<a href="#${id}">${t}</a>`;
/** 絵。中身は、名前ごとの決まりとしてファイルの終わりにまとめて入れる(pictures.mjs) */
export const pic = name => h`<i class="pic ${name}" aria-hidden="true"></i>`;

/** 記号を除いた、見える文字 */
const seen = v =>
  esc(v)
    .replace(/<br>/g, '\n')
    .replace(/<[^>]+>/g, '');
/** 中身に合わせた列の幅。n=数 s=短いので折り返さない l=長いので、狭い画面でもつぶさない */
function shape(cells) {
  const t = cells.map(seen).filter(Boolean),
    longest = Math.max(...t.flatMap(x => x.split('\n').map(y => y.length)));
  if (t.every(x => /^[+×−]?[\d,.]+(%|G|秒|分|個|マス)?$/.test(x))) return 'n';
  return longest <= 10 ? 's' : Math.max(...t.map(x => x.length)) > 34 ? 'l' : '';
}
/** 番地の付いた行 */
export const row = (id, ...cells) => Object.assign(cells, { id });
/** 表。中身のない列は出さない。1行ずつ改行するのは、変わった所を差分で見られるようにするため */
export function table(head, rows, kind = '') {
  const on = head.map((_, i) => i).filter(i => rows.some(r => esc(r[i]))),
    cls = Object.fromEntries(on.map(i => [i, shape(rows.map(r => r[i]))])),
    cell = (tag, i, v) => h`<${raw(tag)}${cls[i] && h` class="${cls[i]}"`}>${v}</${raw(tag)}>`;
  return h`<div class="scroll"><table${kind && h` class="${kind}"`}>
<thead><tr>${on.map(i => cell('th', i, head[i]))}</tr></thead>
<tbody>
${rows.map(r => h`<tr${r.id && h` id="${r.id}"`}>${on.map(i => cell('td', i, r[i]))}</tr>\n`)}</tbody></table></div>\n`;
}
/** 名前と中身の並び。中身のない物は出さない。長い物には、狭い画面で1行を使わせる */
export const facts = l =>
  h`<dl class="facts">\n${l
    .filter(([, v]) => esc(v))
    .map(([k, v]) => h`<div${seen(v).length > 12 && raw(' class="wide"')}><dt>${k}</dt><dd>${v}</dd></div>\n`)}</dl>\n`;
export const bullets = l => h`<ul>\n${l.map(x => h`<li>${x}</li>\n`)}</ul>\n`;
/** 小見出しと中身。中身がなければ何も出さない */
export const part = (n, title, body) => esc(body) && h`<h${n}>${title}</h${n}>\n${body}`;

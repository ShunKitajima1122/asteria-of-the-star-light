// 手で書いた文(pages/*.md)を、仕様書のページにする
//   # 題 {番地 絵}     ここから1ページ。ファイルの1つ目が章で、2つ目からは章の子。絵は省ける
//   {{名前}}           コードから作る表や図が入る。ページの並びを作る物なら、章の子になる
//   [文](#番地)        仕様書の中へのリンク。見出しの番地は「ページ/見出し」
//   [文](docs/x.md#見出し)  リポジトリのファイルへのリンク。仕様書だけを持ち出しても開けるように、GitHubの番地にする
//   ほかに使えるのは、## ### 段落 - 1. | > `コード` **太字** だけ
import fs from 'fs';
import path from 'path';
import { ROOT } from '../lib/files.mjs';
import { anchors } from '../lib/markdown.mjs';
import { esc, h, raw } from './html.mjs';

const REPO = 'https://github.com/ShunKitajima1122/asteria-of-the-star-light/blob/main/';
/** リポジトリのファイルの番地。なければ、書きまちがい */
function repo(to) {
  const [file, head] = to.split('#'),
    at = path.join(ROOT, file);
  if (!fs.existsSync(at)) throw new Error(`リンクの先がありません ${to}`);
  if (head && !anchors(fs.readFileSync(at, 'utf8')).has(head))
    throw new Error(`リンクの先に、その見出しがありません ${to}`);
  return REPO + to;
}
/** 段落の中の記号 */
const inline = t =>
  raw(
    esc(t).replace(/`([^`]+)`|\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g, (_, c, b, text, to) =>
      c
        ? `<code>${c}</code>`
        : b
          ? `<b>${inline(raw(b))}</b>`
          : `<a href="${/^(#|https:)/.test(to) ? to : repo(to)}">${inline(raw(text))}</a>`,
    ),
  );
/** 表の1行 → ますの並び */
const cells = l =>
  l
    .slice(1, l.lastIndexOf('|'))
    .split('|')
    .map(c => inline(c.trim()));

/** 記号で始まる行のまとまり → HTML */
const BLOCKS = [
  [/^- /, (l, r) => h`<ul>\n${l.map(x => h`<li>${inline(x.replace(r, ''))}</li>\n`)}</ul>\n`],
  [/^\d+\. /, (l, r) => h`<ol>\n${l.map(x => h`<li>${inline(x.replace(r, ''))}</li>\n`)}</ol>\n`],
  [
    /^\|/,
    ([a, , ...l]) =>
      h`<div class="scroll"><table>\n<thead><tr>${cells(a).map(c => h`<th>${c}</th>`)}</tr></thead>\n<tbody>\n${l.map(x => h`<tr>${cells(x).map(c => h`<td>${c}</td>`)}</tr>\n`)}</tbody></table></div>\n`,
  ],
  [
    /^> ?/,
    (l, r) => {
      const t = l.map(x => x.replace(r, '')),
        warn = /^\[!/.test(t[0]);
      return h`<blockquote${warn && raw(' class="warn"')}><p>${inline(t.slice(+warn).join(''))}</p></blockquote>\n`;
    },
  ],
];
/** 文 text → ページの並び [{ id, title, art, up, body, heads }]。make(名前) は、コードから作る物を返す */
export function read(text, make) {
  const pages = [],
    lines = text.split('\n');
  let now;
  const add = b => (now.body = h`${now.body}${b}`);
  for (let i = 0; i < lines.length;) {
    const l = lines[i];
    const title = /^# (.+?) \{(\S+?)(?: (\S+))?\}$/.exec(l),
      head = /^(##+) (.+)$/.exec(l),
      put = /^\{\{(.+)\}\}$/.exec(l),
      block = BLOCKS.find(([r]) => r.test(l));
    i++;
    if (title)
      pages.push((now = { title: title[1], id: title[2], art: title[3], up: pages[0]?.id, body: '', heads: [] }));
    else if (head) {
      const n = head[1].length,
        id = `${now.id}/${head[2].replace(/\s/g, '')}`;
      if (n === 2) now.heads.push([id, head[2]]);
      add(h`<h${n} id="${id}">${inline(head[2])}</h${n}>\n`);
    } else if (put) {
      const made = make(put[1]);
      if (made[0]?.id) pages.push(...made.map(p => ({ up: pages[0].id, heads: [], ...p })));
      else if (esc(made)) add(h`${made}`);
      else throw new Error(`「${l}」の中身がありません`);
    } else if (block) {
      const from = i - 1;
      while (block[0].test(lines[i] ?? '')) i++;
      add(block[1](lines.slice(from, i), block[0]));
    } else if (l.trim()) {
      const from = i - 1;
      while (lines[i]?.trim() && !/^(#|\{\{|\||>|- |\d+\. )/.test(lines[i])) i++;
      add(h`<p>${inline(lines.slice(from, i).join(''))}</p>\n`);
    }
  }
  return pages;
}

// 制作者用の仕様書 docs/spec.html を、手で書いた文(pages/*.md)とコードから作る
//   npm run docs             作り直す(先に npm run build)
//   npm run docs -- --check  書きかえずに、いまのコードや文と食いちがう所を出す(npm run check の中でも動く)
//   ネットにつながらない所でも、このファイル1つで読めるように、絵も見た目の決まりも中に入れる
import fs from 'fs';
import path from 'path';
import { ROOT, args } from '../lib/files.mjs';
import { VERSION } from '../../generator/packs.mjs';
import { inked } from '../../generator/yomi.mjs';
import { reseed } from './game.mjs';
import { h, pic, raw } from './html.mjs';
import { mapStyle } from './maps.mjs';
import { read } from './pages.mjs';
import { pictures, pixels, png } from './pictures.mjs';
import story from './story.mjs';
import people from './people.mjs';
import lines from './lines.mjs';
import foes from './foes.mjs';
import places from './places.mjs';
import player from './player.mjs';

const OUT = path.join(ROOT, 'docs/spec.html'),
  HERE = path.join(ROOT, 'tools/docs'),
  text = f => fs.readFileSync(path.join(HERE, f), 'utf8');
/** 章の並び。[文のファイル, 目印の絵, 書いてあること] */
const CHAPTERS = [
  ['about', 'i-notebook'],
  ['story', 'i-light_volcano', '世界のなりたち、本編、星灯・光の橋・結末の場面、街の変わり方、頼みごと、ギルド'],
  ['people', 'f-elder', '1人ずつの役目・話し方・日課・台詞、会話の選ばれ方、門番の交代'],
  ['lines', 'f-luca', '本編の台本、灯守を迎える場面、立ち話、歌、字幕'],
  ['foes', 'e-slime', '強さの式、敵の能力と技、湧き方、ボスの段階と技'],
  ['places', 'i-m_map', '世界の地図、部屋の並び、仕掛けの答え、宝箱、星のかけら、地方、星門'],
  ['player', 'i-sword_3', '職業・成長・スキル・装備・道具・店'],
];
const TABLES = { ...story, ...people, ...lines, ...foes, ...places, ...player, 章の一覧: chapters },
  used = new Set();
function make(name) {
  if (!TABLES[name]) throw new Error(`「{{${name}}}」に当たる物が、tools/docs にありません`);
  used.add(name);
  reseed();
  return TABLES[name]();
}
/** 章ごとの、ページの並び。「はじめに」にはほかの章の題をならべるので、最後に読む */
const books = CHAPTERS.map(([id, icon]) => ({ id, icon, pages: [] }));
for (const b of [...books.slice(1), books[0]]) b.pages = read(text(`pages/${b.id}.md`), make);
for (const k in TABLES) if (!used.has(k)) throw new Error(`「${k}」が、tools/docs/pages のどこにも使われていません`);

function chapters() {
  return h`<ul class="books">\n${CHAPTERS.slice(1).map(
    ([id, icon, about], i) =>
      h`<li><a href="#${id}">${pic(icon)}<b>${books[i + 1].pages[0].title}</b><span>${about}</span></a></li>\n`,
  )}</ul>\n`;
}

// ---- 組み立て ----
const to = (id, ...inner) => h`<a href="#${id}">${inner}</a>`,
  VER = 'v' + VERSION.join('.');
/** 同じ章の、前と次のページへのリンク */
function turn(p, all) {
  const [prev, next] = [-1, 1].map(d => all[all.indexOf(p) + d]).map(q => q?.up === p.up && q);
  return h`<nav class="turn">${prev ? to(prev.id, '← ', prev.title) : h`<span></span>`}${next && to(next.id, next.title, ' →')}</nav>\n`;
}
const update = h`<a class="update" href="update/">${pic('i-m_star')}最新版に更新する</a>`;
function page(p, _, all) {
  const chapter = all[0];
  return h`<section class="page" id="${p.id}" data-title="${p.title}"${p.up && h` data-up="${p.up}"`}>
${p.up && h`<p class="up">${to(p.up, chapter.title)}</p>\n`}${p.id === 'about' && update}<h1>${p.title}${p.sub && h` <small>${p.sub}</small>`}</h1>
${p.art && h`<div class="stage">${pic(p.art)}</div>\n`}${p.body}${p.up && turn(p, all)}</section>\n`;
}
/** 目次の、1つの章 */
function contents({ icon, pages: [top, ...rest] }) {
  const heads = top.heads.map(([id, t]) => h`<li>${to(id, t)}</li>`),
    each = rest.map(p => {
      const small = p.icon ?? p.art;
      return h`<li>${to(p.id, small && pic(small), p.title, p.sub && h`<small>${p.sub}</small>`)}</li>\n`;
    });
  return h`<div class="book" data-id="${top.id}">
<a class="name" href="#${top.id}">${pic(icon)}${top.title}</a>
<ul>${heads}</ul>
${rest.length > 0 && h`<ul class="each">\n${each}</ul>\n`}</div>\n`;
}
const body = h`<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>星灯のアステリア 仕様書</title>
<!-- npm run docs が作るファイル。じかに直しても、次に作ったときに消える。文は tools/docs/pages にある -->
<style>
${raw(text('page.css'))}</style>
</head>
<body>
<header class="bar"><a href="#about">星灯のアステリア <small>仕様書</small></a><button type="button" id="menu" aria-controls="side" aria-expanded="false">目次</button></header>
<nav id="side" aria-label="目次">
<a class="logo" href="#about"><b>星灯のアステリア</b><span>仕様書 ${VER}</span></a>
${update}
<input type="search" id="q" placeholder="言葉で探す" aria-label="言葉で探す" autocomplete="off">
${books.map(contents)}</nav>
<main>
<section id="found" hidden><h1 aria-live="polite"></h1><div></div></section>
${books.map(b => b.pages.map(page))}<footer><p>${VER} の内容です。コードから、自動で書き出しています。</p>
<p>このワールドは個人が作成した非公式のコンテンツです。NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.</p></footer>
</main>
<script>
${raw(text('page.js'))}</script>
`;

// ---- できあがりの点検 ----
/** 終わりの記号がいらない物 */
const SINGLE = new Set(['meta', 'input', 'br']);
/** 書きまちがいで、記号がくずれたり、リンクの先がなくなったりしていないか */
function wrong(html) {
  const bad = [],
    ids = new Set(),
    open = [],
    seen = html.replace(/<(style|script)>[^]*?<\/\1>/g, '');
  for (const [, id] of html.matchAll(/\sid="([^"]+)"/g)) {
    if (ids.has(id)) bad.push(`番地 ${id} が2つあります`);
    ids.add(id);
  }
  for (const [, id] of html.matchAll(/\shref="#([^"]+)"/g))
    if (!ids.has(id)) bad.push(`リンクの先 #${id} がありません`);
  for (const m of seen.matchAll(/<(\/?)([a-z][a-z0-9]*)[^>]*?(\/?)>/g)) {
    const [, end, tag, whole] = m;
    if (whole || SINGLE.has(tag)) continue;
    if (!end) open.push(tag);
    else if (open.pop() !== tag) {
      bad.push(`</${tag}> が、始まりと合いません: ${seen.slice(Math.max(0, m.index - 80), m.index)}`);
      break;
    }
  }
  // 中身のない値や、2重に置きかえた記号
  const odd = /undefined|NaN|\[object |&lt;(code|a|b|i|br)\b/.exec(seen.replace(/<code>[^<]*<\/code>/g, ''));
  if (odd) bad.push(`文にならない所があります: ${odd.input.slice(Math.max(0, odd.index - 60), odd.index + 60)}`);
  // ルビにならなかった印と、記号の中に入ったルビ
  const mark = /\{[^\x00-\x7f]+\}|="[^"]*<ruby>/.exec(seen.replace(/<code>[^<]*<\/code>/g, ''));
  if (mark) bad.push(`読みの印が残っています: ${mark[0]}`);
  return bad;
}
const html = inked(String(body)),
  bad = wrong(html);

// ---- 絵 ----
/** 前に作ったファイルの絵 { 名前: 埋めこんだ文字 }。同じ絵なら書きかえず、むだな差分を出さない */
const before = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '',
  kept = Object.fromEntries([...before.matchAll(/^\.pic\.([\w-]+)\{.*?base64,([^)]+)\)/gm)].map(m => [m[1], m[2]])),
  art = pictures(),
  fresh = Object.keys(art).filter(k => !kept[k] || pixels(Buffer.from(kept[k], 'base64')) !== pixels(png(art[k]))),
  gone = Object.keys(kept).filter(k => !art[k]);
for (const [, k] of html.matchAll(/<i class="pic ([\w-]+)"/g)) if (!art[k]) bad.push(`絵 ${k} がありません`);
for (const b of new Set(bad)) console.error(b);
if (bad.length) process.exit(1);
const put = k =>
  `.pic.${k}{--w:${art[k].w};--h:${art[k].h};background-image:url(data:image/png;base64,${fresh.includes(k) ? png(art[k]).toString('base64') : kept[k]})}`;
const all = `${html}<!-- ここから下は絵。文は、ここより上にある -->
<style>
${mapStyle()}
${Object.keys(art).map(put).join('\n')}
</style>
</body>
</html>
`;

// ---- 書き出しか、くらべるか ----
/** ページごとに分ける { 題: 中身 }。残りは「目次と見た目」 */
function split(t) {
  const o = {},
    rest = t
      .split('<!-- ここから下は絵')[0]
      .replace(/<section class="page" id="(.+?)" data-title="(.+?)"[^]*?<\/section>\n/g, (s, id, title) => {
        o[`${title} (#${id})`] = s;
        return '';
      });
  return { ...o, 目次と見た目: rest };
}
const [was, is] = [before, all].map(split),
  changed = [
    ...Object.keys({ ...was, ...is }).filter(k => was[k] !== is[k]),
    ...[...fresh, ...gone].map(k => `絵 ${k}`),
    ...(before.includes(mapStyle()) ? [] : ['地図の絵']),
  ];
if (args().check) {
  if (changed.length)
    console.error(
      `docs/spec.html が、いまのコードや文と合いません。npm run docs で作り直してください\n  ${changed.join('\n  ')}`,
    );
  process.exit(changed.length ? 1 : 0);
}
if (all !== before) fs.writeFileSync(OUT, all);
console.log(
  changed.length
    ? `docs/spec.html を新しくしました(${changed.length}か所)\n  ${changed.slice(0, 20).join('\n  ')}`
    : 'docs/spec.html は、いまのコードや文と合っています',
);
// 代用品の世界の時計が残っていても、ここで終わる
process.exit(0);

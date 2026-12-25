// 仕様書の動き: ページの切りかえと、言葉での検索。動かない所でも、全部のページが縦に並んだまま読める
const $ = s => document.querySelector(s),
  $$ = s => [...document.querySelectorAll(s)],
  root = document.documentElement,
  pages = $$('.page'),
  field = $('#q'),
  found = $('#found');
let now;

// ---- ページの切りかえ ----
function open(page) {
  found.hidden = true;
  root.classList.remove('finding');
  menu(false);
  now = page;
  for (const p of pages) {
    // しまってあるページも、ブラウザーの「ページ内を検索」で見つかるようにする
    if (p === page) p.removeAttribute('hidden');
    else p.setAttribute('hidden', 'until-found');
  }
  const book = page.dataset.up ?? page.id;
  for (const b of $$('.book')) b.classList.toggle('on', b.dataset.id === book);
  for (const a of $$('.book a'))
    if (a.getAttribute('href') === '#' + page.id) {
      a.setAttribute('aria-current', 'page');
      a.scrollIntoView({ block: 'nearest' }); // 目次は長いので、いまのページが見える所まで送る
    } else a.removeAttribute('aria-current');
  document.title = page.dataset.title + ' - 星灯のアステリア 仕様書';
}
/** 要素 el のある所を開いて、目立たせる */
function jump(el) {
  const page = el.closest('.page') ?? pages[0];
  open(page);
  if (el === page) return scrollTo(0, 0);
  el.scrollIntoView({ block: /^H\d$/.test(el.tagName) ? 'start' : 'center' });
  el.classList.remove('flash');
  void el.offsetWidth; // 続けて同じ所へ来ても、もう1度光らせる
  el.classList.add('flash');
}
const target = () => document.getElementById(decodeURIComponent(location.hash.slice(1))) ?? pages[0];
/** 履歴に残す。ほかの画面の中に入れて表示しているときは、使えないことがある */
const record = (how, ...a) => {
  try {
    history[how](...a);
  } catch {}
};
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  const el = a.unit ?? document.getElementById(a.getAttribute('href').slice(1));
  // 戻ってきたときに、同じ所から読めるように、いまの位置を残しておく
  record('replaceState', { y: scrollY, q: found.hidden ? '' : field.value }, '');
  record('pushState', null, '', a.getAttribute('href'));
  jump(el);
});
// 戻ったときの位置は、残しておいた数で合わせる。ブラウザーに任せると、ページを開く前の高さで合わせてしまう
try {
  history.scrollRestoration = 'manual';
} catch {}
addEventListener('popstate', ({ state: s }) => {
  jump(target());
  if (s?.q) {
    field.value = s.q;
    search();
  }
  if (s) scrollTo(0, s.y);
});
document.addEventListener('beforematch', e => open(e.target.closest('.page')));

function menu(on) {
  root.classList.toggle('menu', on);
  $('#menu').setAttribute('aria-expanded', on);
}
$('#menu').addEventListener('click', () => menu(!root.classList.contains('menu')));

// ---- 検索 ----
/** ひらがなとカタカナ、大文字と小文字、全角と半角の英数字を、同じに見る。文字の数は変えない(見つけた所に印を付けるため) */
const fold = s =>
  s
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt() - 0x60))
    .replace(/[！-～]/g, c => String.fromCharCode(c.charCodeAt() - 0xfee0))
    .replace(/\s/g, ' ');
/** 要素 el の文字。しまってあるページでは innerText が空になるので、改行やますの切れめを自分で足す */
function textOf(el) {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let s = '';
  while (walk.nextNode()) {
    const n = walk.currentNode;
    if (n.nodeType === Node.TEXT_NODE) s += n.data;
    else if (/^(BR|TD|DD|P|DIV|LI)$/i.test(n.tagName)) s += ' ';
  }
  return s.replace(/\s+/g, ' ').trim();
}
let units;
/** 探す単位(表の行、段落、会話など)の一覧。はじめて探すときに作る */
function collect() {
  units = [];
  for (const page of pages) {
    const up = page.dataset.up && document.getElementById(page.dataset.up).dataset.title,
      name = [up, page.dataset.title].filter(Boolean).join(' › ');
    let head = '';
    for (const el of page.querySelectorAll('h1, h2, h3, p, li, tbody tr, .facts div, .chat, figcaption')) {
      if (el.closest('[data-again], .turn, .up') || el.parentElement.closest('li, tr, .chat, .facts, .books')) continue;
      const text = textOf(el),
        title = /^H\d$/.test(el.tagName);
      if (title) head = el.tagName === 'H1' ? '' : text;
      units.push({
        el,
        title,
        where: head && !title ? `${name} › ${head}` : name,
        text,
        key: fold(text),
        all: fold(`${name} ${head} ${text}`),
      });
    }
  }
}
const LIMIT = 150;
function search() {
  const words = fold(field.value).split(' ').filter(Boolean);
  if (!words.length) {
    const menuOn = root.classList.contains('menu');
    if (!found.hidden) open(now);
    menu(menuOn);
    return;
  }
  if (!units) collect();
  // 言葉の1つ以上をふくむ所のうち、残りの言葉も、その所か、上の見出しにある物。見出しと、全部をふくむ所を先に出す
  const hits = units
      .filter(u => words.some(w => u.key.includes(w)) && words.every(w => u.all.includes(w)))
      .map(u => ({ u, rank: (words.every(w => u.key.includes(w)) ? 0 : 2) + (u.title ? 0 : 1) }))
      .sort((a, b) => a.rank - b.rank),
    [head, list] = found.children;
  head.textContent = `「${field.value.trim()}」${hits.length ? `が${hits.length}か所にあります` : 'は見つかりません'}`;
  list.replaceChildren(...hits.slice(0, LIMIT).map(({ u }) => result(u, words)));
  if (hits.length > LIMIT) list.append(`はじめの${LIMIT}か所を出しています。言葉を足すと、しぼりこめます。`);
  for (const p of pages) p.hidden = true;
  found.hidden = false;
  root.classList.add('finding');
  scrollTo(0, 0);
}
/** 見つけた所1つ分。前後の文と、言葉の印を付ける */
function result(u, words) {
  const a = document.createElement('a'),
    small = document.createElement('small'),
    first = Math.min(...words.map(w => u.key.indexOf(w)).filter(i => i >= 0)),
    from = first > 40 ? first - 24 : 0,
    to = Math.min(u.text.length, from + 130);
  a.href = '#' + u.el.closest('.page').id;
  a.unit = u.el;
  small.textContent = u.where;
  a.append(small, from ? '…' : '');
  for (let i = from; i < to;) {
    const w = words.find(w => u.key.startsWith(w, i)),
      next = w ? i + w.length : Math.min(to, ...words.map(w => u.key.indexOf(w, i)).filter(x => x > i)),
      node = document.createElement(w ? 'mark' : 'span');
    node.textContent = u.text.slice(i, next);
    a.append(node);
    i = next;
  }
  if (to < u.text.length) a.append('…');
  return a;
}
let wait;
field.addEventListener('input', () => {
  clearTimeout(wait);
  wait = setTimeout(search, 120);
});
field.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    search();
    menu(false);
  } else if (e.key === 'Escape') {
    field.value = '';
    search();
  }
});
document.addEventListener('keydown', e => {
  if (e.key !== '/' || document.activeElement === field || e.ctrlKey || e.metaKey) return;
  e.preventDefault();
  field.focus();
});

root.classList.add('js');
jump(target());

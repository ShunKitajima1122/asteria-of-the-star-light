// 文書(Markdown)の、見出しへのリンク
/** GitHubが見出しに付ける、リンクの名前。文字と数字のほかは「_」と「-」だけが残る */
export const slug = h =>
  h
    .replace(/<[^>]+>/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{Nd}\p{Pc}\- ]/gu, '')
    .replace(/ /g, '-');
/** 文書の中の見出しに付く、リンクの名前。同じ見出しの2つ目からは、うしろに番号が付く */
export function anchors(text) {
  const times = new Map(),
    all = new Set();
  let code = false;
  for (const l of text.split('\n')) {
    if (/^\s*```/.test(l)) code = !code;
    const h = !code && /^#{1,6} +(.+)$/.exec(l);
    if (!h) continue;
    const s = slug(h[1]),
      n = times.get(s) ?? 0;
    times.set(s, n + 1);
    all.add(n ? `${s}-${n}` : s);
  }
  return all;
}

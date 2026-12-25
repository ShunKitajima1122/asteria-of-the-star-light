// 仕様書の表と文を組み立てる部品
import { DATA } from './game.mjs';
import { EVENTS } from './notes.mjs';
const { MAIN, SUBS, ITEMS, MATS, ACCS, ENEMIES } = DATA;

/** 色の記号(§)と、文字に混ぜる自作のアイコンを除く */
export const plain = t =>
  String(t)
    .replace(/§./g, '')
    .replace(/[\ue000-\uf8ff]/g, '')
    .replace(/ {2,}/g, ' ')
    .trim();
/** 台詞など。Markdownの記号として働かないようにし、改行を保つ */
export const md = t =>
  plain(t)
    .replace(/[\\`*_|<>~[\]]/g, '\\$&')
    .replace(/\s*\n\s*/g, '<br>');
export const code = t => '`' + t + '`';
export const num = n => n.toLocaleString('en-US');
/** 割合を%にする */
export const pct = (v, n = 0) => +(v * 100).toFixed(n) + '%';
/** 小数の、けたの多い所を落とす */
export const fix = (v, n = 2) => +v.toFixed(n);
/** 座標。看板や床の細かな端数は出さない */
export const pos = l => `(${[l.x, l.y, l.z].map(Math.floor).join(', ')})`;
/** 表。中身のない列は出さない */
export function table(head, rows) {
  const on = head.map((_, i) => rows.some(r => r[i] !== undefined && r[i] !== null && r[i] !== '')),
    line = r => `| ${r.filter((_, i) => on[i]).join(' | ')} |`;
  return [line(head), line(head.map(() => '---')), ...rows.map(r => line(head.map((_, i) => r[i] ?? '')))].join('\n');
}
/** 街の出来事の名前 → [したあとの言い方, する前の言い方] */
export function eventText(k) {
  const m = /^(gift|back)_(\w+)$/.exec(k);
  if (m?.[1] === 'gift') return [`頼みごと「${SUBS[m[2]].name}」を終えた`, `頼みごと「${SUBS[m[2]].name}」を終える`];
  if (m) return [`${EVENTS[m[2]][0]}あと、迎えの場面を見た`, `${EVENTS[m[2]][0]}あと、迎えの場面を見る`];
  if (!EVENTS[k]) throw new Error(`tools/docs/notes.mjs の EVENTS に、出来事 ${k} の説明がありません`);
  return EVENTS[k];
}
/** 条件(systems/town.js の holds)を文にする */
export function cond(c) {
  if (c === null) return 'いつでも';
  if (typeof c === 'number') return `本編「${MAIN[c].title}」から`;
  if (c === 'pm') return '夜が明けたあとの、午後と夜';
  return c[0] === '!' ? `${eventText(c.slice(1))[1]}まで` : `${eventText(c)[0]}あと`;
}
/** 台詞。条件つきなら、条件ごとに分ける → [[条件の文, 台詞], …] */
export const says = v => (typeof v === 'string' ? [['', v]] : v.map(([c, t]) => [cond(c), t]));
export const itemName = k => ITEMS[k].name;
/** 報酬を1行の文にする */
export const reward = r =>
  !r
    ? ''
    : [
        r.gold && `${num(r.gold)}G`,
        r.exp && `経験値${num(r.exp)}`,
        r.sp && `スキル点${r.sp}`,
        r.ap && `能力点${r.ap}`,
        ...(r.items ?? []).map(([k, n]) => `${ITEMS[k].name}×${n}`),
        ...(r.mats ?? []).map(([k, n]) => `${MATS[k].name}×${n}`),
        r.acc && `装飾品「${ACCS[r.acc].name}」`,
      ]
        .filter(Boolean)
        .join('、');
export const foeName = k => ENEMIES[k].name;

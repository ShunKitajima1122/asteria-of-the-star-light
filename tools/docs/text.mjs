// 仕様書の文を組み立てる部品。名前には、くわしい説明のある所へのリンクを付ける
import { DATA, MD } from './game.mjs';
import { EVENTS } from './notes.mjs';
import { esc, h, join, link, pic, raw } from './html.mjs';
const { MAIN, SUBS, NPCS, ACTS, POSE, ITEMS, MATS, ACCS, ENEMIES, BOSSES, DUNGEONS, REGIONS, LIGHTS } = DATA;

/** 色の記号(§)と、文字に混ぜる自作のアイコンを除く */
export const plain = t =>
  String(t)
    .replace(/§./g, '')
    .replace(/[\ue000-\uf8ff]/g, '')
    .replace(/ {2,}/g, ' ')
    .trim();
/** 台詞など。改行を保つ */
export const say = t => raw(esc(plain(t)).replace(/\s*\n\s*/g, '<br>'));
export const num = n => n.toLocaleString('en-US');
/** 割合を%にする */
export const pct = (v, n = 0) => +(v * 100).toFixed(n) + '%';
/** 小数の、けたの多い所を落とす */
export const fix = (v, n = 2) => +v.toFixed(n);
/** 座標。看板や床の細かな端数は出さない */
export const pos = l => h`<span class="xyz">(${[l.x, l.y, l.z].map(Math.floor).join(', ')})</span>`;

// ---- 名前とリンク。番地の付け方は、ここで決める ----
export const name = k => NPCS[k].name;
export const who = k => link(`npc-${k}`, name(k));
/** 顔つきの名前 */
export const face = k => link(`npc-${k}`, h`${pic(`f-${k}`)}${name(k)}`);
const bossId = k => k.replace('_', '-');
const foeName = k => (ENEMIES[k] ?? BOSSES[k]).name;
export const foe = k => link(BOSSES[k] ? bossId(k) : `foe-${k}`, foeName(k));
export const dungeon = k => link(`dungeon-${k}`, DUNGEONS[k].name);
export const region = k => link(`region-${k}`, REGIONS.find(r => r.id === k).name);
export const light = k => h`${pic(`i-light_${k}`)}${link(`light-${k}`, LIGHTS[k].name)}`;
export const step = i => link(`step-${i}`, MAIN[i].title);
export const quest = k => link(`quest-${k}`, SUBS[k].name);
const some = n => n !== undefined && `×${n}`;
export const item = (k, n) => h`${link(`item-${k}`, ITEMS[k].name)}${some(n)}`;
export const mat = (k, n) => h`${link(`mat-${k}`, MATS[k].name)}${some(n)}`;
export const acc = k => link(`acc-${k}`, ACCS[k].name);

/** 居場所 id での様子。o は、日課での上書き */
export function doing(id, o = {}) {
  const s = MD.spots[id],
    act = ACTS[o.act ?? s.act ?? ''];
  return (
    act || { [POSE.sleep]: '眠っている', [POSE.sit]: '座っている', [POSE.kneel]: 'ひざをついている' }[s.pose] || ''
  );
}
/** 街の出来事の名前 → [したあとの言い方, する前の言い方] */
export function eventText(k) {
  const m = /^(gift|back)_(\w+)$/.exec(k);
  if (m?.[1] === 'gift') return [`頼みごと「${SUBS[m[2]].name}」を終えた`, `頼みごと「${SUBS[m[2]].name}」を終える`];
  if (m) return [`${EVENTS[m[2]][0]}あと、迎えの場面を見た`, `${EVENTS[m[2]][0]}あと、迎えの場面を見る`];
  if (!EVENTS[k]) throw new Error(`tools/docs/notes.mjs の EVENTS に、出来事 ${k} の説明がありません`);
  return EVENTS[k];
}
export const event = (k, before = false) => link(`event-${k}`, eventText(k)[+before]);
/** 条件(systems/town.js の holds)を文にする */
export function cond(c) {
  if (c === null) return 'いつでも';
  if (typeof c === 'number') return h`本編「${step(c)}」から`;
  if (c === 'pm') return '夜が明けたあとの、午後と夜';
  return c[0] === '!' ? h`${event(c.slice(1), true)}まで` : h`${event(c)}あと`;
}
/** 台詞。条件つきなら、条件ごとに分ける → [[条件の文, 台詞], …] */
export const says = v => (typeof v === 'string' ? [['', v]] : v.map(([c, t]) => [cond(c), t]));
/** 報酬を1行の文にする */
export const reward = r =>
  r &&
  join([
    r.gold && `${num(r.gold)}G`,
    r.exp && `経験値${num(r.exp)}`,
    r.sp && `スキル点${r.sp}`,
    r.ap && `能力点${r.ap}`,
    ...(r.items ?? []).map(l => item(...l)),
    ...(r.mats ?? []).map(l => mat(...l)),
    r.acc && h`装飾品「${acc(r.acc)}」`,
  ]);

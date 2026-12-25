// 住人の表: 一覧・時の区切り・1人ずつの日課
import { DATA, MD } from './game.mjs';
import { PEOPLE } from './notes.mjs';
import { code, cond, eventText, md, pos, table } from './text.mjs';
import { slug } from '../lib/markdown.mjs';
const { NPCS, LIFE, PHASES, HOURS, ACTS, POSE, SUBS, CHATS, RETURNS, DAWN } = DATA;

export const name = id => NPCS[id].name;
/** 1人の見出し。台詞の文書(lines.md)と同じ形にして、行き来できるようにする */
export const title = id => `${name(id)}（${NPCS[id].title}）`;
/** 住人の全員。鶏は、鳴くだけで日課もないので除く */
export const FOLK = Object.keys(NPCS).filter(k => NPCS[k].title);
const MENUS = {
  guild: '討伐依頼・ランク・追憶の戦い',
  inn: '休む',
  smith: '武器',
  armorer: '防具',
  item: '道具の売り買い',
  class: 'ふり直し・転職',
  astro: '星のかけら',
  library: '魔物図鑑',
  camp: '休む',
};

// ---- 居場所 ----
/** 居場所 id で、o の上書きをしたときの様子 */
function doing(id, o = {}) {
  const s = MD.spots[id],
    act = ACTS[o.act ?? s.act ?? ''];
  return (
    act || { [POSE.sleep]: '眠っている', [POSE.sit]: '座っている', [POSE.kneel]: 'ひざをついている' }[s.pose] || ''
  );
}
const uniq = l => [...new Set(l)];
/** 日課の1つ [居場所, 秒, 上書き] → 文 */
function stop([s, sec, o]) {
  const l = [s].flat(),
    text = uniq(l.map(id => MD.spots[id].place + (doing(id, o) && `（${doing(id, o)}）`))).join('か');
  return text + (l.length > 1 ? `［${l.length}か所を日替わりで］` : '') + (sec ? ` ${sec}秒` : '');
}
/** 1つの区切りの過ごし方。同じことの続く所は、回数にまとめる */
function plan(l) {
  const out = [];
  for (const t of l.map(stop)) {
    if (out.at(-1)?.[0] === t) out.at(-1)[1]++;
    else out.push([t, 1]);
  }
  return out.map(([t, n]) => (n > 1 ? `${t}×${n}` : t)).join('<br>→ ');
}
// ---- 表 ----
const list = () =>
  table(
    ['名前', '鍵', '肩書き', '持ち場', '用', '街にいるのは'],
    FOLK.map(k => {
      const n = NPCS[k],
        L = LIFE[k],
        at = L ? MD.spots[L.post] : MD.npcs[k];
      return [
        `[${n.name}](#${slug(title(k))})`,
        code(k),
        n.title,
        `${at.place ?? '祠の前'} ${pos(at)}`,
        n.menu ? MENUS[n.menu] : '',
        !L || L.out ? '（街の外）' : L.when ? cond(L.when) : 'いつも',
      ];
    }),
  );
const minutes = s => (s % 60 ? `${s}秒` : `${s / 60}分`);
const day = () =>
  table(
    ['番号', '区切り', '長さ'],
    PHASES.map((p, i) => [i, p.name, minutes(p.sec)]),
  );
const hours = () =>
  table(
    ['空の時刻', '区切り', '長さ'],
    HOURS.map(([h, ph], i) => {
      const len = ((HOURS[i + 1]?.[0] ?? 24000) - h) / 20;
      return [h, PHASES[ph].name + (h >= HOURS[3][0] && h < HOURS.at(-1)[0] ? '（午後と夜 `pm`）' : ''), minutes(len)];
    }),
  );
const pairs = () =>
  table(
    ['門', '昼の番', '夜の番'],
    Object.entries(LIFE)
      .filter(([k, L]) => L.pair && k.startsWith('guard'))
      .map(([k, L]) => [MD.spots[L.post].place, `${name(k)} ${code(k)}`, `${name(L.pair)} ${code(L.pair)}`]),
  );
/** 住人 k と、街のことがらのつながり */
function ties(k) {
  const subs = Object.entries(SUBS),
    with_ = uniq(CHATS.filter(c => c.who.length > 1 && c.who.includes(k)).flatMap(c => c.who)).filter(x => x !== k),
    solo = CHATS.filter(c => c.who.length === 1 && c.who[0] === k).length;
  return [
    ...subs.filter(([, s]) => s.npc === k).map(([q, s]) => `頼みごと「${s.name}」 ${code(q)} を頼む`),
    ...subs
      .filter(([, s]) => s.who?.includes(k))
      .map(([, s]) => `${name(s.npc)}の頼みごと「${s.name}」で、たずねられる`),
    ...RETURNS.filter(r => r.who.includes(k)).map(r => `${eventText(r.on)[0]}あと、星門の前で灯守を迎える`),
    with_.length && `立ち話の相手: ${with_.map(name).join('、')}`,
    solo && 'ひとりごとを言う',
    DAWN[k] && '夜明けの朝、広場で朝日を見る',
  ].filter(Boolean);
}
function person(k) {
  const n = NPCS[k],
    L = LIFE[k];
  if (!PEOPLE[k]) throw new Error(`tools/docs/notes.mjs の PEOPLE に、住人 ${k} の説明がありません`);
  const [role, voice] = PEOPLE[k],
    out = [
      `### ${title(k)}`,
      [`- 鍵: ${code(k)}`, `- 役目: ${role}`, `- 話し方: ${voice}`, `- [台詞](lines.md#${slug(title(k))})`].join('\n'),
    ];
  if (n.memo)
    out.push(
      '手帳の覚え書き（遊ぶ人が読める物）:',
      n.memo.map(([c, t]) => `- ${c === null ? '' : `（${cond(c)}）`}${md(t)}`).join('\n'),
    );
  if (L) {
    const keys = Object.keys(L.after ?? {});
    out.push(
      table(
        ['区切り', 'ふだん', ...keys.map(cond)],
        PHASES.map((p, i) => [p.name, plan(L.day[i]), ...keys.map(e => (L.after[e][i] ? plan(L.after[e][i]) : ''))]),
      ),
    );
  }
  const t = ties(k);
  if (t.length) out.push('つながり:', t.map(x => `- ${x}`).join('\n'));
  return out.join('\n\n');
}
const all = () => FOLK.map(person).join('\n\n');

export default {
  住人の一覧: list,
  一日の区切り: day,
  夜明けのあとの区切り: hours,
  門番の組: pairs,
  住人ひとりずつ: all,
};

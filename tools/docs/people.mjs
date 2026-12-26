// 住人: 一覧・時の区切りの表と、1人ずつのページ
import { DATA, MD } from './game.mjs';
import { PEOPLE } from './notes.mjs';
import { bullets, code, facts, h, join, part, table } from './html.mjs';
import { cond, doing, event, face, name, pos, quest, say, who } from './text.mjs';
import { personLines } from './lines.mjs';
import { route, town } from './maps.mjs';
const { NPCS, LIFE, PHASES, HOURS, SUBS, CHATS, RETURNS, DAWN } = DATA;

/** 住人の全員。鶏は、鳴くだけで日課もないので除く */
const FOLK = Object.keys(NPCS).filter(k => NPCS[k].title);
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
  frail: '灯火モード',
};

// ---- 居場所 ----
const uniq = l => [...new Set(l)];
/** 1つの区切りの過ごし方 → [{ text, sec, at: 居場所の名前, n: 続けて何回 }]。同じことの続く所は、1つにまとめる */
function plan(l) {
  const out = [];
  for (const [s, sec, o] of l) {
    const at = [s].flat(),
      text =
        uniq(at.map(id => MD.spots[id].place + (doing(id, o) && `（${doing(id, o)}）`))).join('か') +
        (at.length > 1 ? `［${at.length}か所を日替わりで］` : ''),
      last = out.at(-1);
    if (last?.text === text && last.sec === sec) {
      last.n++;
      last.at.push(...at);
    } else out.push({ text, sec, at, n: 1 });
  }
  return out;
}
const stops = (l, ph) =>
  h`<ol class="stops ph${ph}">${l.map(
    s => h`<li>${s.text}${s.sec > 0 && h` <small>${s.sec}秒</small>`}${s.n > 1 && ` ×${s.n}`}</li>`,
  )}</ol>`;

// ---- 表 ----
const post = k => {
  const s = LIFE[k] ? MD.spots[LIFE[k].post] : MD.npcs[k];
  return h`${s.place ?? '祠の前'} ${pos(s)}`;
};
const lives = L => (!L || L.out ? '（街の外）' : L.when ? cond(L.when) : 'いつも');
const list = () =>
  table(
    ['名前', '鍵', '肩書き', '持ち場', '用', '街にいるのは'],
    FOLK.map(k => [face(k), code(k), NPCS[k].title, post(k), MENUS[NPCS[k].menu], lives(LIFE[k])]),
  );
const minutes = s => (s % 60 ? `${s}秒` : `${s / 60}分`);
const phase = i => h`<b class="phase ph${i}">${PHASES[i].name}</b>`;
const day = () =>
  table(
    ['番号', '区切り', '長さ'],
    PHASES.map((p, i) => [i, phase(i), minutes(p.sec)]),
  );
const hours = () =>
  table(
    ['空の時刻', '区切り', '長さ'],
    HOURS.map(([t, ph], i) => [
      t,
      h`${phase(ph)}${t >= HOURS[3][0] && t < HOURS.at(-1)[0] && h`（午後と夜 ${code('pm')}）`}`,
      minutes(((HOURS[i + 1]?.[0] ?? 24000) - t) / 20),
    ]),
  );
const pairs = () =>
  table(
    ['門', '昼の番', '夜の番'],
    Object.entries(LIFE)
      .filter(([k, L]) => L.pair && k.startsWith('guard'))
      .map(([k, L]) => [MD.spots[L.post].place, face(k), face(L.pair)]),
  );

// ---- 1人ずつ ----
/** 住人 k と、街のことがらのつながり */
function ties(k) {
  const subs = Object.entries(SUBS),
    pals = uniq(CHATS.filter(c => c.who.length > 1 && c.who.includes(k)).flatMap(c => c.who)).filter(x => x !== k);
  return [
    ...subs.filter(([, s]) => s.npc === k).map(([q]) => h`頼みごと「${quest(q)}」を頼む`),
    ...subs
      .filter(([, s]) => s.who?.includes(k))
      .map(([q, s]) => h`${who(s.npc)}の頼みごと「${quest(q)}」で、たずねられる`),
    ...RETURNS.filter(r => r.who.includes(k)).map(r => h`${event(r.on)}あと、星門の前で灯守を迎える`),
    pals.length && h`立ち話の相手: ${join(pals.map(face))}`,
    CHATS.some(c => c.who.length === 1 && c.who[0] === k) && 'ひとりごとを言う',
    DAWN[k] && '夜明けの朝、広場で朝日を見る',
  ].filter(Boolean);
}
function daily(L) {
  const keys = Object.keys(L.after ?? {}),
    days = L.day.map(plan);
  return h`<div class="daily">${table(
    ['区切り', 'ふだん', ...keys.map(cond)],
    PHASES.map((_, i) => [
      phase(i),
      stops(days[i], i),
      ...keys.map(e => L.after[e][i] && stops(plan(L.after[e][i]), i)),
    ]),
  )}${route(days.map(l => l.map(s => s.at)))}</div>`;
}
function person(k) {
  const n = NPCS[k],
    L = LIFE[k];
  if (!PEOPLE[k]) throw new Error(`tools/docs/notes.mjs の PEOPLE に、住人 ${k} の説明がありません`);
  const [role, voice] = PEOPLE[k];
  return {
    id: `npc-${k}`,
    title: name(k),
    sub: n.title,
    art: `p-${k}`,
    icon: `f-${k}`,
    body: h`${facts([
      ['鍵', code(k)],
      ['役目', role],
      ['話し方', voice],
      ['持ち場', post(k)],
      ['用', MENUS[n.menu]],
      ['街にいるのは', lives(L)],
    ])}${part(2, 'つながり', bullets(ties(k)))}${part(
      2,
      '手帳の覚え書き',
      n.memo &&
        h`<p>遊ぶ人が、手帳の「街の人」で読める文です。</p>\n${bullets(n.memo.map(([c, t]) => h`${c !== null && h`（${cond(c)}）`}${say(t)}`))}`,
    )}${part(2, '一日', L && daily(L))}${part(2, '台詞', personLines(k))}`,
  };
}

export default {
  住人の一覧: list,
  街の地図: town,
  一日の区切り: day,
  夜明けのあとの区切り: hours,
  門番の組: pairs,
  住人ひとりずつ: () => FOLK.map(person),
};

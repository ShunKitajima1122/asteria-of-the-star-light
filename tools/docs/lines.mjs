// 台詞: 住人・本編・頼みごと・立ち話・ボス・字幕
import { DATA, MD, BOSS, speeches, captions } from './game.mjs';
import { TRAVELERS, travelerAnswers } from '../../src/scripts/data/travelers.js';
import { code, h, join, part, table } from './html.mjs';
import { cond, doing, event, face, name, say, says, step } from './text.mjs';
const { NPCS, LIFE, PHASES, MAIN, SUBS, CHATS, RETURNS, SONG, STUCK, STAR_REWARDS, STAR_LATER } = DATA;
const uniq = l => [...new Set(l)];
/** 居場所の名前の始まり key に当たる所。住人 id が使う所だけにする。
 *  keys(「いましていることの話」の鍵の全部)を渡すと、いちばん長く合う鍵が key の所だけにし、そこでの様子も添える */
function place(id, key, keys) {
  if (key === 'go') return '歩いているとき';
  const L = LIFE[id],
    plans = L ? [...L.day, ...Object.values(L.after ?? {}).flatMap(o => Object.values(o))].flat() : [],
    used = [...plans.flatMap(([s, , o]) => [s].flat().map(x => [x, o])), ...(L ? [[L.post]] : [])],
    best = x => keys.filter(k => x.startsWith(k)).sort((a, b) => b.length - a.length)[0],
    fit = l => l.filter(([x]) => (keys ? best(x) === key : x.startsWith(key))),
    l = fit(used).length ? fit(used) : fit(Object.keys(MD.spots).map(x => [x])),
    acts = p => uniq(l.filter(([x]) => MD.spots[x].place === p).map(([x, o]) => doing(x, o))).filter(Boolean);
  return uniq(l.map(([x]) => MD.spots[x].place))
    .map(p => p + (keys && acts(p).length ? `（${acts(p).join('・')}）` : ''))
    .join('・');
}
/** 場面・条件・台詞の表。狭い画面では、台詞の上に場面と条件を置く形になる */
const lines = (head, rows) => (rows.length ? table(head, rows, 'talk') : '');
/** 文(文字・ページの並び・条件つきの並び)を、[条件, 文] の並びにする */
const word = v => (Array.isArray(v) && Array.isArray(v[0]) ? says(v) : [['', [v].flat().join('\n')]]);

// ---- 会話のかたまり ----
const speak = (who, t) => h`<div>${face(who)}<p>${say(t)}</p></div>\n`;
/** 顔のならぶ会話。again は、ほかの所にもある物(さがしたときに、二重に出さない) */
const scene = (title, l, again) =>
  h`<article class="chat"${again && h` data-again`}><h4>${title}</h4>\n${l}</article>\n`;
const chat = (c, again) =>
  scene(
    join([place(c.who[0], c.at), c.ph !== undefined && PHASES[c.ph].name, c.on && cond(c.on)], '・'),
    c.t.map(([i, t]) => speak(c.who[i], t)),
    again,
  );
const welcome = (r, again) =>
  scene(
    h`${event(r.on)}あと、星門の前で`,
    r.t.map(([i, t]) => speak(r.who[i], t)),
    again,
  );
const chats = (l, again) => h`<div class="chats">\n${l.map(c => chat(c, again))}</div>\n`;

const quests = id =>
  Object.entries(SUBS)
    .filter(([, s]) => s.npc === id)
    .map(([k, s]) =>
      part(
        3,
        h`頼みごと「${s.name}」 ${code(k)}`,
        lines(
          ['場面', 'いつ', '台詞'],
          [
            ['頼むとき', s.ask],
            ['進めている間', s.wait],
            ...Object.entries(s.lines ?? {}).map(([w, t]) => [`${name(w)}の言葉`, t]),
            ['終えたとき', s.done],
          ].flatMap(([a, v]) => word(v).map(([c, t]) => [a, c, say(t)])),
        ),
      ),
    );
/** 住人 id の台詞を、出る場面ごとに */
export function personLines(id) {
  const n = NPCS[id],
    mine = CHATS.filter(c => c.who.includes(id)),
    back = RETURNS.filter(r => r.who.includes(id));
  return [
    part(
      3,
      '本編で話すこと',
      lines(
        ['段階', '台詞'],
        MAIN.flatMap((m, i) =>
          m.type === 'talk' && m.npc === id ? m.pages.map((t, j) => [j ? '' : step(i), say(t)]) : [],
        ),
      ),
    ),
    part(
      3,
      '本編の進みで変わる話',
      lines(
        ['いつから', '台詞'],
        n.talk.map(([s, t]) => [step(s), say(t)]),
      ),
    ),
    part(
      3,
      '出来事のあと、1度だけ話すこと',
      lines(
        ['出来事', '台詞'],
        (n.news ?? []).map(([e, t]) => [h`${event(e)}あと`, say(t)]),
      ),
    ),
    part(
      3,
      '灯火モードを選ぶときの話',
      lines(
        ['とき', '台詞'],
        (n.frail ?? []).map((t, i) => [i ? '選んだあと' : '選ぶ前', say(t)]),
      ),
    ),
    part(
      3,
      'いましていることの話',
      lines(
        ['どこで', 'いつ', '台詞'],
        Object.entries(n.now ?? {}).flatMap(([k, v]) =>
          word(v).map(([c, t]) => [place(id, k, Object.keys(n.now)), c, say(t)]),
        ),
      ),
    ),
    part(
      3,
      'そのほかの話',
      lines(
        ['いつ', '台詞'],
        (n.chat ?? []).map(c => (typeof c === 'string' ? ['いつでも', say(c)] : [cond(c[0]), say(c[1])])),
      ),
    ),
    part(
      3,
      'ひとこと・そのほか',
      lines(
        ['場面', 'いつ', 'ことば'],
        [
          ...(n.hi ?? []).map((v, i) => [`近づいたとき（${PHASES[i].name}）`, v]),
          ['眠っているときの様子', n.zzz],
          ['起こされたとき', n.wake],
          ['留守の書き置き', n.away],
          ['夜明けの朝、広場で', n.dawn],
        ]
          .filter(([, v]) => v)
          .flatMap(([a, v]) => word(v).map(([c, t]) => [a, c, say(t)])),
      ),
    ),
    quests(id),
    part(
      3,
      '灯守を迎える場面',
      back.map(r => welcome(r, true)),
    ),
    part(3, '立ち話とひとりごと', mine.length ? chats(mine, true) : ''),
  ];
}
/** 本編を、進む順に台本の形で */
const script = () =>
  MAIN.flatMap((m, i) =>
    m.type !== 'talk'
      ? []
      : scene(
          h`${i} ${step(i)}`,
          m.pages.map(t => speak(m.npc, t)),
          true,
        ),
  );
/** ルナが星のかけらについて言うこと。1つずつの手がかりは、場所の表(places.mjs)にある */
const stars = () =>
  lines(
    ['とき', '台詞'],
    [
      ...STAR_REWARDS.map(s => [`${s.n}個届けたとき`, say(s.text)]),
      ['ゆかりの頼みごとが残っているとき、手がかりの終わりに', say(STAR_LATER)],
    ],
  );
const song = () =>
  table(
    ['節', '歌える時', '歌詞', '続きが思い出せないとき'],
    SONG.map(([t], i) => [
      i + 1,
      i ? (i < SONG.length - 1 ? `星灯が${i}つ戻ったあと` : '夜が明けたあと') : 'はじめから',
      say(t),
      STUCK[i] && say(STUCK[i]),
    ]),
  );
export const bossLines = k =>
  lines(
    ['場面', '台詞'],
    [
      ...BOSS[k].intro.map((t, i) => [i ? '' : '登場', say(t)]),
      ...speeches(k).map(([a, t]) => [a, say(t)]),
      ['画面の下に出る助言', say(BOSS[k].tip)],
    ],
  );
const titles = () =>
  Object.entries(captions()).map(([k, l]) =>
    part(
      3,
      k,
      table(
        ['大きい文字', '小さい文字'],
        l.map(o => [say(o.t), say(o.sub)]),
      ),
    ),
  );

export default {
  '台詞 本編': script,
  '台詞 旅人': () =>
    Object.entries(TRAVELERS).map(([key, a]) => {
      const [yes, no] = travelerAnswers(key);
      return part(
        3,
        a.who,
        lines(
          ['場面', '台詞'],
          [
            ...a.lines.map((t, i) => [i ? '' : '出会い', say(t)]),
            ['願い', say(a.ask)],
            [yes, say(a.yes)],
            [no, say(a.no)],
            [key === 'boss_nox' ? '夜明け' : '別れ', say(a.last)],
            ...(key === 'boss_nox' ? [['セイランの最後の言葉', say(MAIN.find(m => m.withKnight).withKnight)]] : []),
          ],
        ),
      );
    }),
  '台詞 迎え': () => RETURNS.map(r => welcome(r)),
  '台詞 立ち話': () => chats(CHATS),
  '台詞 歌': song,
  '台詞 星のかけら': stars,
  '台詞 字幕': titles,
};

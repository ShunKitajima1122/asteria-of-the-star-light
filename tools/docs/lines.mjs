// 台詞の表: 住人・本編・頼みごと・立ち話・ボス・字幕
import { DATA, MD, BOSS, speeches, captions } from './game.mjs';
import { code, cond, eventText, md, says, table } from './text.mjs';
import { FOLK, name, title } from './people.mjs';
const { NPCS, LIFE, PHASES, MAIN, SUBS, CHATS, RETURNS, SONG, STUCK, BOSSES, STAR_REWARDS } = DATA;
const uniq = l => [...new Set(l)];
/** 居場所の名前の始まり key に当たる所。住人 id が使う所だけにする */
function place(id, key) {
  if (key === 'go') return '歩いているとき';
  const L = LIFE[id],
    used = L ? [L.day, Object.values(L.after ?? {}).map(o => Object.values(o))].flat(4).filter(x => MD.spots[x]) : [],
    fit = l => l.filter(x => x.startsWith(key)).map(x => MD.spots[x].place),
    l = fit(L ? [...used, L.post] : []);
  return uniq(l.length ? l : fit(Object.keys(MD.spots))).join('・');
}
/** 小見出しと表。中身がなければ何も出さない */
const part = (h, head, rows) => (rows.length ? [`**${h}**`, table(head, rows)] : []);
/** 文(文字・ページの並び・条件つきの並び)を、[条件, 文] の並びにする */
const word = v => (Array.isArray(v) && Array.isArray(v[0]) ? says(v) : [['', [v].flat().join('\n')]]);

function quests(id) {
  return Object.entries(SUBS)
    .filter(([, s]) => s.npc === id)
    .flatMap(([k, s]) =>
      part(
        `頼みごと「${s.name}」 ${code(k)}`,
        ['場面', 'いつ', '台詞'],
        [
          ['頼むとき', s.ask],
          ['進めている間', s.wait],
          ...Object.entries(s.lines ?? {}).map(([w, t]) => [`${name(w)}の言葉`, t]),
          ['終えたとき', s.done],
        ].flatMap(([h, v]) => word(v).map(([c, t]) => [h, c, md(t)])),
      ),
    );
}
function person(id) {
  const n = NPCS[id];
  return [
    `## ${title(id)}`,
    ...part(
      '本編で話すこと',
      ['段階', '台詞'],
      MAIN.flatMap((m, i) =>
        m.type === 'talk' && m.npc === id ? m.pages.map((t, j) => [j ? '' : `${i} ${m.title}`, md(t)]) : [],
      ),
    ),
    ...part(
      '本編の進みで変わる話',
      ['いつから', '台詞'],
      n.talk.map(([s, t]) => [`${s} ${MAIN[s].title}`, md(t)]),
    ),
    ...part(
      '出来事のあと、1度だけ話すこと',
      ['出来事', '台詞'],
      (n.news ?? []).map(([e, t]) => [`${eventText(e)[0]}あと`, md(t)]),
    ),
    ...part(
      'いましていることの話',
      ['どこで', 'いつ', '台詞'],
      Object.entries(n.now ?? {}).flatMap(([k, v]) => word(v).map(([c, t]) => [place(id, k), c, md(t)])),
    ),
    ...part(
      'そのほかの話',
      ['いつ', '台詞'],
      (n.chat ?? []).map(c => (typeof c === 'string' ? ['いつでも', md(c)] : [cond(c[0]), md(c[1])])),
    ),
    ...part(
      'ひとこと・そのほか',
      ['場面', 'いつ', 'ことば'],
      [
        ...(n.hi ?? []).map((v, i) => [`近づいたとき（${PHASES[i].name}）`, v]),
        ['眠っているときの様子', n.zzz],
        ['起こされたとき', n.wake],
        ['留守の書き置き', n.away],
        ['夜明けの朝、広場で', n.dawn],
      ]
        .filter(([, v]) => v)
        .flatMap(([h, v]) => word(v).map(([c, t]) => [h, c, md(t)])),
    ),
    ...quests(id),
  ].join('\n\n');
}
const people = () => FOLK.map(person).join('\n\n');
/** ルナが星のかけらのお礼に言うこと */
const stars = () =>
  table(
    ['届けた数', '台詞'],
    STAR_REWARDS.map(s => [`${s.n}個`, md(s.text)]),
  );
const talkers = (who, t) => t.map(([i, x]) => `${name(who[i])}「${md(x)}」`).join('<br>');
const returns = () =>
  table(
    ['いつ', '会話'],
    RETURNS.map(r => [`${eventText(r.on)[0]}あと`, talkers(r.who, r.t)]),
  );
const chats = () =>
  table(
    ['人', '場所', 'いつ', '会話'],
    CHATS.map(c => [
      c.who.map(name).join('、'),
      place(c.who[0], c.at),
      [c.ph !== undefined && PHASES[c.ph].name, c.on && cond(c.on)].filter(Boolean).join('、'),
      talkers(c.who, c.t),
    ]),
  );
const song = () =>
  table(
    ['節', '歌える時', '歌詞', '続きが思い出せないとき'],
    SONG.map(([t], i) => [
      i + 1,
      i ? (i < SONG.length - 1 ? `星灯が${i}つ戻ったあと` : '夜が明けたあと') : 'はじめから',
      md(t),
      STUCK[i] ? md(STUCK[i]) : '',
    ]),
  );
const bosses = () =>
  Object.entries(BOSSES)
    .map(([k, b]) =>
      [
        `### ${b.name}`,
        table(
          ['場面', '台詞'],
          [
            ...BOSS[k].intro.map((t, i) => [i ? '' : '登場', md(t)]),
            ...speeches(k).map(([h, t]) => [h, md(t)]),
            ['画面の下に出る助言', md(BOSS[k].tip)],
          ],
        ),
      ].join('\n\n'),
    )
    .join('\n\n');
const titles = () =>
  Object.entries(captions())
    .map(([h, l]) =>
      [
        `### ${h}`,
        table(
          ['大きい文字', '小さい文字'],
          l.map(o => [md(o.t), md(o.sub)]),
        ),
      ].join('\n\n'),
    )
    .join('\n\n');

export default {
  '台詞 住人': people,
  '台詞 星のかけら': stars,
  '台詞 迎え': returns,
  '台詞 立ち話': chats,
  '台詞 歌': song,
  '台詞 ボス': bosses,
  '台詞 字幕': titles,
};

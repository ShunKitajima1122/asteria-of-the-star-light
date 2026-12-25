// 物語の表: 本編・頼みごと・街の出来事・お礼
import { DATA, MD } from './game.mjs';
import { EVENTS, GIFTS } from './notes.mjs';
import { code, cond, eventText, foeName, md, num, plain, reward, table } from './text.mjs';
import { name } from './people.mjs';
const { MAIN, STEP, SUBS, NPCS, LIFE, PHASES, CHATS, RETURNS, STAR_REWARDS, RANKS, MATS, BOSSES, LIGHTS } = DATA,
  { TIMES, NIGHT, SUNRISE } = DATA;
const KEYS = Object.keys(STEP);

/** 本編の段階が終わる条件 */
const goal = {
  talk: m => `${name(m.npc)}と話す`,
  kill: m => `${foeName(m.kind)}を${m.n}体倒す`,
  lights: () => '4つの迷宮で、星灯に触れる（順番は自由）',
  reach: m => `${MD.warps[m.at].name}（${m.r}マス以内）に着く`,
  boss: m => `${BOSSES[m.boss].name}を倒す`,
  free: () => '（終わりはない）',
};
const story = () =>
  table(
    ['番号', '鍵', '題', '画面に出る目的', '終わる条件', '終えたときの報酬', '備考'],
    MAIN.map((m, i) => [
      i,
      code(KEYS[i]),
      m.title,
      m.goal,
      goal[m.type](m),
      reward(m.reward),
      [m.phase !== undefined && `終えると、街が${PHASES[m.phase].name}になる`, m.after && md(m.after)]
        .filter(Boolean)
        .join('<br>'),
    ]),
  );
/** 頼みごとですること */
const task = {
  mat: s => `${MATS[s.mat].name}を${s.n}個わたす`,
  kill: s => `${s.kinds.map(foeName).join('か')}を${s.n}体倒す`,
  elite: s => `金の星の魔物を${s.n}体倒す`,
  book: s => `魔物図鑑に${s.n}種類のせる`,
  visit: s => `${s.who.map(name).join('、')}をたずねる（「${s.hand}」）`,
};
const subs = () =>
  table(
    ['鍵', '頼みごと', '頼む人', '受けられる時', 'すること', 'お礼'],
    Object.entries(SUBS).map(([k, s]) => [
      code(k),
      s.name,
      name(s.npc),
      cond(s.need) + (s.light ? `、自分が星灯に${s.light}つ触れてから` : ''),
      task[s.type](s),
      reward(s.reward) + (s.reward.flag === 'freeInn' ? '、灯火亭の宿代がずっと無料' : ''),
    ]),
  );
const stars = () =>
  table(
    ['届けた数', 'お礼'],
    STAR_REWARDS.map(s => [`${s.n}個`, reward(s.reward)]),
  );
const ranks = () =>
  table(
    ['ランク', '点', '上がったときのお礼'],
    RANKS.map(r => [r.n, num(r.p), reward(r.reward)]),
  );
/** 値 v の中に出てくる、条件に使われた出来事の名前 */
function used(v) {
  if (!v || typeof v !== 'object') return [];
  if (Array.isArray(v) && v.length === 2 && typeof v[0] === 'string' && typeof v[1] === 'string') {
    const k = v[0].replace(/^!/, '');
    if (/^(gift|back)_\w+$/.test(k) || EVENTS[k]) return [k];
  }
  return Object.values(v).flatMap(used);
}
/** 街の出来事と、それで変わる物。出来事は、使われている所から集める */
function events() {
  const asked = k => Object.values(SUBS).filter(s => s.npc === k),
    say = Object.fromEntries(
      Object.entries(NPCS).map(([k, n]) => [k, new Set(used([{ ...n, news: null }, ...asked(k)]))]),
    ),
    keys = new Set([
      ...Object.keys(EVENTS),
      ...Object.keys(MD.turns.at),
      ...Object.values(NPCS).flatMap(n => (n.news ?? []).map(([e]) => e)),
      ...Object.values(say).flatMap(s => [...s]),
      ...Object.values(LIFE).flatMap(L => [L.when, ...Object.keys(L.after ?? {})]),
      ...CHATS.map(c => c.on?.replace(/^!/, '')),
    ]),
    who = f => Object.keys(NPCS).filter(f).map(name).join('、'),
    // ブロックが変わるのに説明がない物と、説明だけが残っている物を見つける
    turned = k => {
      const text = EVENTS[k]?.[2] ?? GIFTS[k.replace('gift_', '')],
        n = MD.turns.at[k]?.length;
      if (n && !text) throw new Error(`tools/docs/notes.mjs に、出来事 ${k} で変わる物の説明がありません`);
      if (!n && GIFTS[k.replace('gift_', '')])
        throw new Error(`tools/docs/notes.mjs の GIFTS.${k} は、もう何も変えません`);
      return (text ?? '') + (n ? `（${n}マス）` : '');
    },
    order = [...Object.keys(EVENTS), ...Object.keys(SUBS).map(k => 'gift_' + k)];
  keys.delete(undefined);
  keys.delete('pm'); // 午後と夜は、出来事ではなく時分
  return table(
    [
      '出来事',
      '鍵',
      '街で変わる物',
      '日課が変わる人',
      '1度だけ話す人',
      '台詞や覚え書きが変わる人',
      '立ち話',
      'そのほか',
    ],
    [...keys]
      .sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99))
      .map(k => [
        eventText(k)[0],
        code(k),
        turned(k),
        who(x => LIFE[x]?.after?.[k]),
        who(x => NPCS[x].news?.some(([e]) => e === k)),
        who(x => say[x].has(k)),
        CHATS.some(c => c.on?.replace(/^!/, '') === k)
          ? `${CHATS.filter(c => c.on?.replace(/^!/, '') === k).length}本`
          : '',
        [
          RETURNS.some(r => r.on === k) && '灯守を迎える場面',
          ...Object.keys(LIFE)
            .filter(x => LIFE[x].when === k)
            .map(x => `${name(x)}が街に来る`),
        ]
          .filter(Boolean)
          .join('、'),
      ]),
  );
}
const lights = () =>
  table(
    ['星灯', '鍵', '迷宮', '推奨Lv', 'ボス', '目的地の案内'],
    Object.entries(LIGHTS).map(([k, l]) => [l.name, code(k), l.place, l.lv, BOSSES[l.boss].name, plain(l.tip)]),
  );
const sky = () =>
  table(
    ['とき', '空の時刻'],
    [
      ...TIMES.map((t, i) => [i ? `星灯が${i}つ戻ったあと` : 'はじめ', t]),
      ['常夜の城', NIGHT],
      ['結末で、日が昇り始めるとき', SUNRISE],
    ],
  );

export default {
  本編: story,
  頼みごと: subs,
  星のかけらのお礼: stars,
  ギルドのランク: ranks,
  街の出来事: events,
  星灯: lights,
  空の時刻: sky,
};

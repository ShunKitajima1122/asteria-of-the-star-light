// 物語の表: 本編・頼みごと・街の出来事・お礼
import { DATA, MD } from './game.mjs';
import { EVENTS, GIFTS } from './notes.mjs';
import { WORDS } from '../../generator/yomi.mjs';
import { br, code, h, join, link, pic, row, table } from './html.mjs';
import { cond, dungeon, event, eventText, face, foe, mat, num, plain, region, reward, say, who } from './text.mjs';
const { MAIN, STEP, WORKS, SUBS, NPCS, LIFE, PHASES, CHATS, RETURNS, STARS, STAR_REWARDS, RANKS, LIGHTS } = DATA,
  { TIMES, NIGHT, SUNRISE, YOMI, DUNGEONS, MATS, TIERS, SKILLS, ENEMIES, BOSSES } = DATA;
const KEYS = Object.keys(STEP);

/** 本編の段階が終わる条件 */
const goal = {
  talk: m => h`${who(m.npc)}と話す`,
  kill: m => h`${foe(m.kind)}を${m.n}体倒す`,
  lights: m =>
    m.of.length > 1 ? `${m.of.length}つの迷宮で、星灯に触れる（順番は自由）` : h`${dungeon(m.of[0])}で、星灯に触れる`,
  forge: () => br(WORKS.map(w => w.t)),
  reach: m => `${MD.warps[m.at].name}（${m.r}マス以内）に着く`,
  boss: m => h`${foe(m.boss)}を倒す`,
  free: () => '（終わりはない）',
};
const story = () =>
  table(
    ['番号', '題', '鍵', '画面に出る目的', '終わる条件', '終えたときの報酬', '備考'],
    MAIN.map((m, i) =>
      row(
        `step-${i}`,
        i,
        h`<b>${m.title}</b>`,
        code(KEYS[i]),
        m.goal,
        goal[m.type](m),
        reward(m.reward),
        br([m.phase !== undefined && `終えると、街が${PHASES[m.phase].name}になる`, ...after(m)]),
      ),
    ),
  );
/** 段階を終えたときの言葉。人によって違う物は、いつの言葉かを添える */
const AFTER = { smith: '鍛冶屋で終えたとき', armorer: '防具屋で終えたとき', made: '先に作ってあった人' };
const after = m =>
  typeof m.after === 'object'
    ? Object.entries(m.after).map(([k, t]) => h`${AFTER[k]}: ${say(t)}`)
    : [m.after && say(m.after)];
/** 頼みごとですること */
const task = {
  mat: s => h`${mat(s.mat)}を${s.n}個わたす`,
  kill: s => h`${join(s.kinds.map(foe), 'か')}を${s.n}体倒す`,
  elite: s => `金の星の魔物を${s.n}体倒す`,
  book: s => `魔物図鑑に${s.n}種類のせる`,
  visit: s => h`${join(s.who.map(who))}をたずねる（「${s.hand}」）`,
};
const subs = () =>
  table(
    ['頼みごと', '鍵', '頼む人', '受けられる時', 'すること', 'お礼'],
    Object.entries(SUBS).map(([k, s]) =>
      row(
        `quest-${k}`,
        h`<b>${s.name}</b>`,
        code(k),
        face(s.npc),
        h`${cond(s.need)}${s.light && `、自分が星灯に${s.light}つ触れてから`}`,
        task[s.type](s),
        join([
          reward(s.reward),
          s.reward.flag === 'freeInn' && '灯火亭の宿代がずっと無料',
          ...STARS.flatMap((x, i) => (x.sub === k ? h`${link(`star-${i + 1}`, x.name)}に、星のかけらが現れる` : [])),
        ]),
      ),
    ),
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
    talk = Object.fromEntries(
      Object.entries(NPCS).map(([k, n]) => [k, new Set(used([{ ...n, news: null }, ...asked(k)]))]),
    ),
    keys = new Set([
      ...Object.keys(EVENTS),
      ...Object.keys(MD.turns.at),
      ...Object.values(NPCS).flatMap(n => (n.news ?? []).map(([e]) => e)),
      ...Object.values(talk).flatMap(s => [...s]),
      ...Object.values(LIFE).flatMap(L => [L.when, ...Object.keys(L.after ?? {})]),
      ...CHATS.map(c => c.on?.replace(/^!/, '')),
    ]),
    folk = f => join(Object.keys(NPCS).filter(f).map(who)),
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
      .map(k => {
        const chats = CHATS.filter(c => c.on?.replace(/^!/, '') === k).length;
        return row(
          `event-${k}`,
          h`<b>${eventText(k)[0]}</b>`,
          code(k),
          turned(k),
          folk(x => LIFE[x]?.after?.[k]),
          folk(x => NPCS[x].news?.some(([e]) => e === k)),
          folk(x => talk[x].has(k)),
          chats ? `${chats}本` : '',
          join([
            RETURNS.some(r => r.on === k) && '灯守を迎える場面',
            ...Object.keys(LIFE)
              .filter(x => LIFE[x].when === k)
              .map(x => h`${who(x)}が街に来る`),
          ]),
        );
      }),
  );
}
/** 読みを添える言葉と、それが付く名前 */
function words() {
  const names = [
      ...[LIGHTS, DUNGEONS, ENEMIES, BOSSES, MATS, SKILLS].flatMap(o => Object.values(o).map(x => x.name)),
      ...TIERS.flatMap(t => (t ? [...Object.values(t.w), t.a] : [])),
    ],
    has = (n, w) => [...n.matchAll(new RegExp(WORDS, 'g'))].some(m => m[0] === w);
  return table(
    ['言葉', '読み', 'この言葉の付く名前'],
    Object.entries(YOMI).map(([w, y]) => [h`<b>${w}</b>`, y.replaceAll(' ', ''), join(names.filter(n => has(n, w)))]),
  );
}
const lights = () =>
  table(
    ['星灯', '鍵', '地方', '迷宮', '推奨Lv', 'ボス', '目的地の案内'],
    Object.entries(LIGHTS).map(([k, l]) =>
      row(
        `light-${k}`,
        h`${pic(`i-light_${k}`)}<b>${l.name}</b>`,
        code(k),
        region(k),
        dungeon(k),
        l.lv,
        foe(l.boss),
        plain(l.way),
      ),
    ),
  );
const sky = () =>
  table(
    ['とき', '空の時刻'],
    [
      ...TIMES.map((t, i) => [i ? `星灯が${i}つ戻ったあと` : 'はじめ', t]),
      [dungeon('castle'), NIGHT],
      ['結末で、日が昇り始めるとき', SUNRISE],
    ],
  );

export default {
  言葉の読み: words,
  本編: story,
  頼みごと: subs,
  星のかけらのお礼: stars,
  ギルドのランク: ranks,
  街の出来事: events,
  星灯: lights,
  空の時刻: sky,
};

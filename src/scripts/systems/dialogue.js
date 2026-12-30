// 住人との会話と、留守の店の呼び鈴
import { NPCS, PITCH } from '../data/npcs.js';
import { MAIN, SUBS, STEP } from '../data/quests.js';
import { P, WD, dirty } from '../core/store.js';
import { session, pages, menu, confirm } from '../core/ui.js';
import { residents, asleep } from '../core/where.js';
import { d3, later } from '../core/util.js';
import { tell } from '../core/screen.js';
import { psnd } from '../core/fx.js';
import { main, advance, subState, subHave, subAccept, subFinish, subMeet, awaited } from './quest.js';
import { MENUS, pickClass, setClass } from './shop.js';
import { withZephyr } from './travelers.js';
import { happened, holds, choose } from './town.js';
import { detain, turnTo } from './life.js';
import G from '../data/glyph.js';

const BYE = { t: 'さようなら', i: 'm_exit' };
/** その人にたのめる用 */
const shopOf = (n, d) => (n.menu && !MENUS[n.menu].off?.(d) ? MENUS[n.menu] : null);
/** 夜が明けたあとは、星灯が戻ったころの知らせはもう古い */
const OLD = /^(lamp\d|forest|desert|snow|volcano)$/;

/** 頼みごとの文。条件つきで書いた物は、いまに合う1つを選ぶ(文字だけの並びは、続けて出すページ) */
const word = (v, d) => (Array.isArray(v[0]) ? choose(v, d) : v);
/** いましていることの話。[どの話か, 文]。居場所の名前に、いちばん長く合う物を選ぶ */
function doing(id, d) {
  const n = residents.get(id),
    now = NPCS[id].now ?? {};
  if (!n) return [];
  const k = n.path
    ? 'go'
    : Object.keys(now)
        .filter(x => n.spot?.startsWith(x))
        .sort((a, b) => b.length - a.length)[0];
  return now[k] ? [k, choose(now[k], d)] : [];
}
/** 聞ける話を、聞かせたい順に並べる。t=文 f=聞いたあとの記録 */
function topics(p, id, woke) {
  const n = NPCS[id],
    r = P(p),
    d = r.d,
    heard = (d.heard[id] ??= [-1]),
    told = ((r.told ??= {})[id] ??= { now: null, chat: 0 }),
    at = n.talk.findLastIndex(([s]) => d.main >= s),
    stage = {
      t: n.talk[at][1],
      f: () => {
        heard[0] = at;
        dirty(p);
      },
    },
    [k, t] = doing(id, d),
    now = t && { t, f: () => (told.now = k) },
    l = [];
  // みんなで朝日を見ている間は、その話だけ
  if (WD().gather && n.dawn) return [{ t: choose(n.dawn, d) }];
  if (woke) l.push({ t: n.wake });
  if (heard[0] !== at) l.push(stage);
  for (const [e, x] of n.news ?? [])
    if (!heard.includes(e) && happened(e) && !(WD().dawn && OLD.test(e)))
      l.push({
        t: x,
        f: () => {
          heard.push(e);
          dirty(p);
        },
      });
  if (now && told.now !== k) l.push(now);
  const chat = (n.chat ?? [])
      .map((c, i) => ({ t: typeof c === 'string' ? c : holds(c[0], d) ? c[1] : null, f: () => (told.chat = i + 1), i }))
      .filter(c => c.t),
    from = Math.max(
      0,
      chat.findIndex(c => c.i >= told.chat),
    );
  l.push(...chat.slice(from), ...chat.slice(0, from));
  if (now && told.now === k) l.push(now);
  if (heard[0] === at) l.push(stage);
  return l;
}
const voice = (p, id) =>
  NPCS[id].beast
    ? psnd(p, 'mob.cat.meow', 0.5, 1)
    : psnd(p, 'mob.villager.idle', 0.35, (PITCH[id] ?? 1) * (0.97 + Math.random() * 0.06));

export const talk = (p, id) =>
  session(p, async () => {
    const n = NPCS[id],
      d = P(p).d,
      free = [detain(id, p)];
    if (P(p).find === id) P(p).find = null;
    try {
      let woke = false;
      if (d.cls && asleep(id)) {
        const v = await menu(p, `${n.name}  §8${n.title}`, `\n§7${choose(n.zzz, d)}§r\n\n`, [
          { t: '起こす', i: 'm_talk', v: true },
          { t: 'そっとしておく', i: 'm_exit', v: 'no' },
        ]);
        if (v !== true) return;
        free.push(detain(id, p, true));
        woke = true;
      }
      voice(p, id);
      await converse(p, id, woke);
    } finally {
      for (const f of free) f();
    }
  });
async function converse(p, id, woke) {
  const n = NPCS[id],
    d = P(p).d,
    m = main(d),
    nm = `${n.name}  §8${n.title}`;
  if (m.type === 'talk' && m.npc === id) {
    const at = d.main;
    const lines = m.withKnight && withZephyr(d) ? [...m.pages.slice(0, -1), m.withKnight] : m.pages;
    if (!(await pages(p, nm, lines, at === STEP.WAKE ? '力を選ぶ' : 'わかった'))) return;
    if (at === STEP.WAKE) {
      const c = await pickClass(
        p,
        'その灯を、どんな力に変えようか?\n\n§7職業はあとで、街の導師オルドに頼むと変えられます。',
      );
      if (c === 'no') return;
      setClass(p, c);
    }
    if (advance(p, at) && MAIN[at].phase !== undefined && !WD().dawn) turnTo(MAIN[at].phase);
    if (at === STEP.WAKE)
      later(
        60, // 「次の目的」のあと
        () => p.isValid && tell(p, '§7トモリにもう一度話しかけると、\n§7HPの上限が1になる「{灯火}モード」も選べます。'),
      );
    return;
  }
  if (!d.cls) {
    await pages(p, nm, [
      id === 'tomori' || n.beast
        ? n.talk[0][1]
        : 'はじまりの祠で、光る精霊が誰かを待っていたよ。\n……もしかして、きみのことかな?',
    ]);
    return;
  }
  const quest = async k => {
    const s = SUBS[k],
      st = subState(d, k);
    if (st === 'ready') {
      if (await pages(p, nm, [].concat(word(s.done, d)), '受け取る')) subFinish(p, k);
    } else if (st === 'active')
      await pages(p, nm, [`${word(s.wait, d)}\n\n§7「${s.name}」 ${Math.min(subHave(d, k), s.n)} / ${s.n}`]);
    else if (await confirm(p, nm, `\n${word(s.ask, d)}\n\n§e${G.quest} ${s.name}`, '引き受ける', 'また今度'))
      subAccept(p, k);
  };
  const asks = Object.keys(SUBS).filter(
      k => SUBS[k].npc === id && ['open', 'active', 'ready'].includes(subState(d, k)),
    ),
    visits = Object.keys(SUBS).filter(k => awaited(d, k, id)),
    shop = shopOf(n, d);
  // 用が1つだけなら、すぐにその話から始める
  if (!woke && !shop && !visits.length && asks.length === 1 && subState(d, asks[0]) !== 'active') return quest(asks[0]);
  const list = topics(p, id, woke);
  let i = 0;
  while (p.isValid) {
    const x = list[i];
    x.f?.();
    if (list.length === 1 && !shop && !asks.length && !visits.length) return void (await pages(p, nm, [x.t]));
    const v = await menu(p, nm, `\n${x.t}\n\n`, [
      ...asks.map(k => ({
        t: `${subState(d, k) === 'ready' ? `${G.ask} 報告する` : subState(d, k) === 'open' ? `${G.quest} 頼みごと` : '進みぐあい'}\n${SUBS[k].name}`,
        i: 'm_talk',
        f: () => quest(k),
      })),
      ...visits.map(k => ({
        t: `${G.ask} ${SUBS[k].hand}\n${SUBS[k].name}`,
        i: 'm_talk',
        f: async () => {
          await pages(p, nm, [word(SUBS[k].lines[id], d)]);
          subMeet(p, k, id);
        },
      })),
      shop && { t: shop.t, i: shop.i, f: () => shop.f(p) },
      i < list.length - 1 && { t: 'もっと話す', i: 'm_talk', v: 'more' },
      BYE,
    ]);
    if (v !== 'more') return;
    i++;
  }
}
/** 店の台の呼び鈴。店の人が近くにいれば呼び、留守なら書き置きを読んで用をすませる */
export function ring(p, id, at) {
  psnd(p, 'note.bell', 0.8, 1.6);
  const n = residents.get(id),
    d = P(p).d;
  if (n && !asleep(id) && d3(n.loc, at) < 8) return talk(p, id);
  return session(p, async () => {
    if (!d.cls) return void (await pages(p, '書き置き', [NPCS[id].away]));
    await menu(p, `${NPCS[id].name}の書き置き`, `\n${NPCS[id].away}\n\n`, [
      shopOf(NPCS[id], d) && { t: MENUS[id].t, i: MENUS[id].i, f: () => MENUS[id].f(p) },
      { t: 'とじる', i: 'm_exit' },
    ]);
  });
}

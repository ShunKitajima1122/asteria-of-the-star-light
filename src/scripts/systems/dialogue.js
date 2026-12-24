// 住人との会話
import { NPCS } from '../data/npcs.js';
import { MAIN, SUBS, STEP } from '../data/quests.js';
import { P, dirty } from '../core/store.js';
import { session, pages, menu, confirm } from '../core/ui.js';
import { main, advance, subState, subHave, subAccept, subFinish } from './quest.js';
import { MENUS, pickClass, setClass } from './shop.js';
import { psnd } from '../core/fx.js';
import { safe } from '../core/util.js';
import G from '../data/glyph.js';
const line = (n, d) => {
  let t = n.talk[0][1];
  for (const [s, x] of n.talk) if (d.main >= s) t = x;
  return t;
};
export const talk = (p, id, e) =>
  session(p, async () => {
    const n = NPCS[id],
      d = P(p).d,
      m = main(d),
      nm = `${n.name}  §8${n.title}`;
    psnd(p, 'mob.villager.idle', 0.35, id === 'tomori' ? 1.9 : id === 'kid' ? 1.6 : 1);
    if (e) safe(() => e.playAnimation('animation.aster.talk', { blendOutTime: 0.2 }));
    if (m.type === 'talk' && m.npc === id) {
      const at = d.main;
      if (!(await pages(p, nm, m.pages, at === STEP.WAKE ? '力を選ぶ' : 'わかった'))) return;
      if (at === STEP.WAKE) {
        const c = await pickClass(
          p,
          'その灯を、どんな力に変えようか?\n\n§7職業はあとで、街の導師オルドに頼むと変えられます。',
        );
        if (c === 'no') return;
        setClass(p, c);
      }
      advance(p, at);
      return;
    }
    if (!d.cls) {
      await pages(p, nm, [
        id === 'tomori' ? line(n, d) : 'はじまりの祠で、光る精霊が誰かを待っていたよ。\n……もしかして、きみのことかな?',
      ]);
      return;
    }
    const qs = Object.keys(SUBS).filter(
      k => SUBS[k].npc === id && ['open', 'active', 'ready'].includes(subState(d, k)),
    );
    const quest = async k => {
      const s = SUBS[k],
        st = subState(d, k);
      if (st === 'ready') {
        await pages(p, nm, [s.done], '受け取る');
        subFinish(p, k);
      } else if (st === 'active')
        await pages(p, nm, [`${s.wait}\n\n§7「${s.name}」 ${Math.min(subHave(d, k), s.n)} / ${s.n}`]);
      else if (await confirm(p, nm, `\n${s.ask}\n\n§e${G.quest} ${s.name}`, '引き受ける', 'また今度')) subAccept(p, k);
    };
    const mn = n.menu && !(n.menu === 'guild' && d.main < STEP.LIGHTS) ? MENUS[n.menu] : null;
    if (!mn && !qs.length) {
      await pages(p, nm, [line(n, d)]);
      return;
    }
    if (!mn && qs.length === 1) {
      await quest(qs[0]);
      return;
    }
    await menu(p, nm, `\n${line(n, d)}\n\n`, [
      ...qs.map(k => ({
        t: `${subState(d, k) === 'ready' ? `§2${G.ask} 報告する` : subState(d, k) === 'open' ? `§6${G.quest} 頼みごと` : '進みぐあい'}\n§8${SUBS[k].name}`,
        i: 'm_talk',
        f: () => quest(k),
      })),
      mn && { t: mn.t, i: mn.i, f: () => mn.f(p) },
      { t: 'さようなら', i: 'm_exit' },
    ]);
  });

// 街の施設
import { P, dirty, save } from '../core/store.js';
import { S, derive, refresh, gold, mat, hasMats, give, full, reward, learned } from '../core/stats.js';
import { loop, menu, confirm, pages, session } from '../core/ui.js';
import {
  TIERS,
  plusCost,
  PLUS_MAX,
  MATS,
  ITEMS,
  ACCS,
  WEAPON_ATK,
  ARMOR_DEF,
  weaponName,
  armorName,
} from '../data/items.js';
import { CLASSES, FRAIL } from '../data/classes.js';
import { named } from '../data/yomi.js';
import { ENEMIES, BOSSES } from '../data/enemies.js';
import { RANKS, STAR_REWARDS, STEP, tasks } from '../data/quests.js';
import { LIGHTS, LIGHT_IDS } from '../data/world.js';
import { STARS, STAR_LATER } from '../data/stars.js';
import { NPCS } from '../data/npcs.js';
import MD from '../data/mapdata.js';
import { cleared, huntOffers, huntAccept, huntFinish, starOpen, starReady } from './quest.js';
import { setRest, fade, warpTo, register } from './warp.js';
import { fmt, later, now, players, hd } from '../core/util.js';
import { banner, tell } from '../core/screen.js';
import { psnd, fx } from '../core/fx.js';
import G from '../data/glyph.js';
import { gearSync } from './gear.js';
import { rematch } from './dungeon.js';
import { pass, phase } from './life.js';
import { hudSet } from './story.js';
import { PHASES } from '../data/life.js';
const D = p => P(p).d,
  wallet = d => `${G.gold} 所持金 §e${fmt(d.gold)}G§r`;
const no = p => psnd(p, 'note.bass', 0.7, 0.7);
const need = (d, m) =>
  Object.entries(m ?? {})
    .map(([k, n]) => {
      const t = `${(d.mats[k] ?? 0) >= n ? '§a' : '§c'}${MATS[k].name} ${d.mats[k] ?? 0}/${n}§r §8(${MATS[k].from})§r`;
      return named(t, k in d.mats);
    })
    .join('\n  ');
const cost = (d, g) => `${d.gold >= g ? '§a' : '§c'}${fmt(g)}G§r`;
export const statLine = (a, b, k, t, f = Math.round) =>
  f(a[k]) === f(b[k]) ? '' : `${t} ${f(a[k])} ${G.to} §a${f(b[k])}§r`;
/** 本編で装備を作っている人への手引き。この店で、いま選ぶボタンを示す */
const lesson = (d, w) =>
  !tasks(d).some(x => x.who.includes(w ? 'smith' : 'armorer'))
    ? `次は、となりの${w ? '防具屋' : '鍛冶屋'}へ`
    : (w ? d.wT : d.aT) < 2
      ? `「新しく作る」で、新しい${w ? '武器' : '防具'}を作ろう`
      : `「強化する」で、${w ? '武器' : '防具'}を鍛えよう`;
function forge(p, w) {
  const T = w ? 'wT' : 'aT',
    L = w ? 'wP' : 'aP';
  return loop(p, () => {
    const d = D(p),
      lead = d.main === STEP.FORGE;
    if (lead && !tasks(d).length) return; // 本編が進む。知らせが見えるように、画面をとじる
    const t = d[T],
      n = d[L],
      nm = w ? weaponName(CLASSES[d.cls].weapon, t, n) : armorName(t, n),
      s = S(p),
      k = w ? 'atk' : 'def',
      kn = w ? '攻撃力' : '守り';
    const c = n < PLUS_MAX ? plusCost(t, n) : null,
      u = TIERS[t + 1];
    const a = c && derive({ ...d, [L]: n + 1 }),
      b = u && derive({ ...d, [T]: t + 1, [L]: Math.floor(n / 2) });
    const body =
      (lead ? `§6${G.quest} ${lesson(d, w)}§r\n\n` : '') +
      `${wallet(d)}\n\n§f装備中: §b${nm}§r\n\n` +
      (c
        ? `§e${G.mark} 強化 +${n + 1}§r  ${statLine(s, a, k, kn)}\n  ${cost(d, c.gold)}\n  ${need(d, { [c.mat]: c.count })}\n\n`
        : '§7これ以上は強化できません。§r\n\n') +
      (u
        ? `§e${G.mark} ${w ? u.w[CLASSES[d.cls].weapon] : named(u.a)}§r  ${statLine(s, b, k, kn)}\n  ${cost(d, u.gold)}\n  ${need(d, u.mats)}\n  §7(今の強化値の半分を引き継ぎます。端数は切り捨てます。)§r`
        : '§6これが最上位の装備です。§r');
    return {
      title: w ? '鍛冶屋' : '防具工房',
      body,
      buttons: [
        c && {
          t: `強化する (+${n + 1})`,
          i: w ? `${CLASSES[d.cls].weapon}_${t}` : `chest_${t}`,
          f: () => {
            if (d.gold < c.gold || !hasMats(d, { [c.mat]: c.count })) {
              no(p);
              tell(p, '§cお金か素材が足りません。');
              return;
            }
            gold(p, -c.gold);
            mat(p, c.mat, -c.count);
            d[L]++;
            done(p, `${nm} を +${n + 1} に強化した!`, w);
          },
        },
        u && {
          t: '新しく作る',
          i: w ? `${CLASSES[d.cls].weapon}_${t + 1}` : `chest_${t + 1}`,
          f: () => {
            if (d.gold < u.gold || !hasMats(d, u.mats)) {
              no(p);
              tell(p, '§cお金か素材が足りません。');
              return;
            }
            gold(p, -u.gold);
            for (const m in u.mats) mat(p, m, -u.mats[m]);
            d[T]++;
            d[L] = Math.floor(n / 2);
            done(p, `${w ? weaponName(CLASSES[d.cls].weapon, d[T], d[L]) : armorName(d[T], d[L])} を手に入れた!`, w);
          },
        },
        { t: '素材を売る', i: 'coin', f: () => sell(p) },
        { t: 'やめる', i: 'm_exit', v: 'end' },
      ],
    };
  });
}
const done = (p, t, w) => {
  if (D(p).main === STEP.FORGE) P(p).maker = w ? 'smith' : 'armorer';
  refresh(p);
  gearSync(p, true);
  save(p);
  psnd(p, 'random.anvil_use', 0.8, 1.1);
  fx.burst('sparks', { ...p.location, y: p.location.y + 1.2 }, 'gold', 18, 0.6);
  tell(p, `§6${G.star} ${t}`);
};
const sell = p =>
  loop(p, () => {
    const d = D(p),
      l = Object.keys(MATS).filter(k => d.mats[k] > 0);
    return {
      title: '素材を売る',
      body: `${wallet(d)}\n\n${l.length ? '売る素材を選んでください。§7装備を作ったり鍛えたりする分は残しておきましょう。§r' : '売れる素材がありません。'}`,
      buttons: [
        ...l.map(k => ({
          t: `${MATS[k].name} ×${d.mats[k]}\n1つ ${MATS[k].sell}G`,
          i: k,
          f: async () => {
            const n = d.mats[k],
              v = await menu(
                p,
                MATS[k].name,
                `いくつ売りますか?  §7(所持 ${n})`,
                [...new Set([1, 5, 10, n])]
                  .filter(x => x <= n)
                  .map(x => ({ t: `${x === n ? 'ぜんぶ ' : ''}${x}個  ${fmt(x * MATS[k].sell)}G`, v: x }))
                  .concat([{ t: 'もどる', v: 0 }]),
              );
            if (v) {
              mat(p, k, -v);
              gold(p, v * MATS[k].sell);
              psnd(p, 'random.orb', 0.7, 1.2);
            }
          },
        })),
        { t: 'もどる', i: 'm_exit', v: 'end' },
      ],
    };
  });
export function healCost(d) {
  return d.flags.freeInn ? 0 : 6 + d.lv * 2;
}
const buy = (p, title, ids) =>
  loop(p, () => {
    const d = D(p);
    return {
      title,
      body: `${wallet(d)}\n\n何にしますか?`,
      buttons: [
        ...ids(d).map(k => ({
          t: `${ITEMS[k].name}  ${ITEMS[k].price}G\n${ITEMS[k].tip ?? ITEMS[k].desc}`,
          i: k,
          f: async () => {
            const v = await menu(
              p,
              ITEMS[k].name,
              `${wallet(d)}\n\n${ITEMS[k].desc}\n\nいくつ買いますか?`,
              [1, 3, 5, 10]
                .map(n => ({
                  t: `${n}個  ${fmt(n * ITEMS[k].price)}G${d.gold >= n * ITEMS[k].price ? '' : ' (足りない)'}`,
                  v: n,
                }))
                .concat([{ t: 'もどる', v: 0 }]),
            );
            if (!v) return;
            if (d.gold < v * ITEMS[k].price) {
              no(p);
              tell(p, '§cお金が足りません。');
              return;
            }
            gold(p, -v * ITEMS[k].price);
            give(p, k, v);
            psnd(p, 'random.orb', 0.7, 1);
          },
        })),
        { t: '素材を売る', i: 'coin', f: () => sell(p) },
        { t: 'やめる', i: 'm_exit', v: 'end' },
      ],
    };
  });
const stock = d => Object.keys(ITEMS).filter(k => (ITEMS[k].need ?? 0) <= cleared(d));
/** 住人にたのめる用。t=ボタンの字 i=アイコン f=開く画面 off=まだ(もう)たのめない人 */
export const MENUS = {
  smith: { t: '武器を鍛える', i: 'm_sword', f: p => forge(p, true) },
  armorer: { t: '防具を仕立てる', i: 'chest_3', f: p => forge(p, false) },
  item: { t: '買い物をする', i: 'm_bag', f: p => buy(p, 'ポポの道具屋', stock) },
  inn: {
    t: '宿に泊まる',
    i: 'm_bed',
    f: async p => {
      const d = D(p),
        c = healCost(d);
      if (
        !(await confirm(
          p,
          '灯火亭',
          `${wallet(d)}\n\n一泊 ${c ? c + 'G' : '§a無料§r'}\nHPとMPが全回復し、街は起きどきになります。\n旅先で倒れたときの戻り先が、街に変わります。`,
          '泊まる',
        ))
      )
        return;
      if (d.gold < c) {
        no(p);
        tell(p, '§cお金が足りません。');
        return;
      }
      gold(p, -c);
      fade(p, 0.5, 1.2, 0.8);
      later(20, () => {
        if (!p.isValid) return;
        full(p);
        setRest(p, 'town');
        skip(0);
        psnd(p, 'random.levelup', 0.5, 1.8);
        tell(p, '§a干したてのシーツにくるまって眠った。HPとMPが全回復した!');
        save(p);
      });
      return 'end';
    },
  },
  camp: {
    t: 'ひと休み・買い物',
    i: 'm_bed',
    f: p =>
      menu(
        p,
        '旅の宿営地',
        `${wallet(D(p))}\n\nたき火で休むとHPとMPが全回復します。\n旅先で倒れたときは、この宿営地に戻ります。`,
        [
          {
            t: '休む(無料)',
            i: 'm_bed',
            f: () => {
              full(p);
              setRest(p, 'c_' + nearCamp(p));
              register(p, nearCamp(p));
              fx.burst('rise', p.location, 'gold', 20, 0.8);
              psnd(p, 'beacon.power', 0.7, 1.6);
              tell(p, '§aたき火で体が温まった。HPとMPが全回復した!');
              save(p);
            },
          },
          { t: '道具を買う', i: 'm_bag', f: () => buy(p, '旅の道具', d => stock(d).filter(k => k !== 'elixir')) },
          { t: 'やめる', i: 'm_exit' },
        ],
      ),
  },
  class: {
    t: '導師に教えを請う',
    i: 'm_star',
    f: p =>
      loop(p, () => {
        const d = D(p),
          a = 20 * d.lv,
          b = 60 * d.lv;
        return {
          title: '導師オルド',
          body: `${wallet(d)}\n\n職業: §b${CLASSES[d.cls].name}§r  Lv${d.lv}\n能力点 §e${d.ap}§r  スキル点 §e${d.sp}§r\n\n§7点の割りふりは手帳の「能力・スキル」で行えます。`,
          buttons: [
            {
              t: `ふり直し  ${a}G\n能力とスキルの点をすべて戻す`,
              i: 'm_status',
              f: async () => {
                if (d.gold < a) return void (no(p), tell(p, '§cお金が足りません。'));
                if (!(await confirm(p, 'ふり直し', '使った能力点とスキル点がすべて戻ります。\nふり直しますか?')))
                  return;
                gold(p, -a);
                respec(d);
                refresh(p);
                save(p);
                psnd(p, 'random.levelup', 0.6, 0.9);
                tell(p, '§a能力点とスキル点が戻った。手帳から割りふろう。');
              },
            },
            {
              t: `転職  ${b}G\nレベルと装備の強さはそのまま`,
              i: 'cls_' + d.cls,
              f: async () => {
                if (d.gold < b) return void (no(p), tell(p, '§cお金が足りません。'));
                const c = await pickClass(
                  p,
                  `今の職業は${CLASSES[d.cls].name}です。\n転職すると、使った能力点とスキル点がすべて戻ります。`,
                  d.cls,
                );
                if (!c || c === 'no') return;
                gold(p, -b);
                respec(d);
                setClass(p, c);
              },
            },
            { t: 'やめる', i: 'm_exit', v: 'end' },
          ],
        };
      }),
  },
  guild: {
    t: 'ギルドの仕事',
    i: 'm_quest',
    off: d => d.main < STEP.TABLE, // 登録がすむまで
    f: p =>
      loop(p, () => {
        const d = D(p);
        if (d.main < STEP.TABLE) return void tell(p, '§7まずは登録をすませよう。');
        const n = RANKS[d.rank + 1],
          of = huntOffers(d);
        return {
          title: '冒険者ギルド',
          body: `ランク §6${RANKS[d.rank].n}§r  点数 ${d.gp}${n ? ` / ${n.p}(次のランク)` : ''}\n\n§e${G.mark} 受けている依頼§r\n${d.hunts.map(h => ` ${named(ENEMIES[h.k].name, d.book[h.k])} ${h.c}/${h.n}${h.c >= h.n ? ' §a達成!§r' : ''}`).join('\n') || ' §7なし§r'}\n\n§e${G.mark} 新しい依頼§r §7(同時に3つまで)`,
          buttons: [
            ...d.hunts.map((h, i) =>
              h.c >= h.n
                ? {
                    t: `報告: ${ENEMIES[h.k].name}討伐`,
                    i: 'coin',
                    f: () => {
                      huntFinish(p, i);
                      psnd(p, 'random.levelup', 0.6, 1.4);
                    },
                  }
                : {
                    t: `取り消す: ${ENEMIES[h.k].name} ${h.c}/${h.n}`,
                    i: 'm_exit',
                    f: async () => {
                      if (
                        await confirm(
                          p,
                          '依頼の取り消し',
                          '依頼を取り消すと、ここまでの討伐数が失われます。\n取り消しますか?',
                        )
                      ) {
                        d.hunts.splice(i, 1);
                        dirty(p);
                      }
                    },
                  },
            ),
            ...(d.hunts.length < 3
              ? of.map(o => ({
                  t: `${ENEMIES[o.k].name} ×${o.n}  Lv${ENEMIES[o.k].lv}\n${fmt(o.r.gold)}G / 経験値${fmt(o.r.exp)}`,
                  i: 'm_sword',
                  f: () => {
                    huntAccept(p, o);
                    psnd(p, 'random.orb', 0.7, 1.3);
                  },
                }))
              : []),
            d.main >= STEP.FREE && { t: '追憶の戦い\n強くなったボスと再び戦う', i: 'm_star', f: () => memory(p) },
            { t: 'やめる', i: 'm_exit', v: 'end' },
          ],
        };
      }),
  },
  astro: {
    t: '星のかけらのこと\nわたす・手がかりを聞く',
    i: 'm_star',
    f: async p => {
      const d = D(p),
        r = P(p),
        nm = '星読みルナ',
        count = `見つけた星のかけら: §e${d.stars.length} / ${MD.stars.length}§r\n\n`,
        n = STAR_REWARDS[d.starR];
      let i = starReady(d);
      if (i >= 0) {
        while (i >= 0) {
          d.starR = i + 1;
          await pages(p, nm, [STAR_REWARDS[i].text]);
          reward(p, STAR_REWARDS[i].reward, '星のお礼');
          i = starReady(d);
        }
        return;
      }
      if (!n) return void (await pages(p, nm, [`${count}もう迷子の星はいないわ。……ありがとう。`]));
      // 手がかりは、話すたびに、ひとつ先の星から始める
      const tips = STARS.filter((_, k) => starOpen(d, k)).map(x => x.hint);
      if (STARS.some(x => x.sub && d.sub[x.sub] !== 'done')) tips.push(STAR_LATER);
      const more = () => void (r.starTip = ((r.starTip ?? -1) + 1) % tips.length);
      more();
      await loop(p, () => ({
        title: nm,
        body: `\n${count}あと${n.n - d.stars.length}個で、次の星を空に帰せるわ。\n\n${tips[r.starTip]}\n\n`,
        buttons: [
          tips.length > 1 && { t: 'ほかの星のことを聞く', i: 'm_star', f: more },
          { t: 'さようなら', i: 'm_exit', v: 'end' },
        ],
      }));
    },
  },
  library: { t: '魔物図鑑を見る', i: 'm_book', f: p => book(p) },
  frail: {
    t: '{灯火}モードのこと',
    i: 'm_flame',
    off: d => d.flags.frail,
    f: async p => {
      const [ask, thanks] = NPCS.tomori.frail,
        r = P(p);
      if (
        !(await confirm(
          p,
          NPCS.tomori.name,
          `\n${ask}\n\n§6{灯火}モード§r\n${FRAIL.join('\n')}\n\n`,
          '灯火モードにする',
          'やめておく',
        )) ||
        !(await confirm(
          p,
          '最後の確認',
          '\n一度選ぶと、はじめからやり直すまで、やめられません。\n灯火モードにしますか?\n\n',
          'はい、灯火モードにします',
          'やめておく',
        ))
      )
        return;
      r.d.flags.frail = 1;
      r.invul = now() + 1200; // 言葉を読んでいる間に、祠のそばのスライムに倒されないように
      refresh(p);
      full(p);
      hudSet(p, false);
      save(p);
      psnd(p, 'random.totem', 0.4, 1.7);
      fx.burst('gather', { ...p.location, y: p.location.y + 1 }, 'gold', 24, 1.4);
      await pages(p, NPCS.tomori.name, [thanks]);
      r.invul = now() + 60;
      banner(p, '§6{灯火}モード', '§e小さな灯をひとつ、夜明けまで');
    },
  },
};
/** 街の時を、その区切りまで進める。街の外にいる人がいる間は、進めない */
const skip = ph => {
  if (players().every(q => hd(q.location, MD.townCenter) < 64)) pass(ph);
};
/** 灯守の家のベッド。街の時を進めて休める */
export const restHome = p =>
  session(p, async () => {
    if (!P(p).d.cls) return;
    const ph = phase(),
      go = to => () => {
        fade(p, 0.5, 1.2, 0.8);
        later(20, () => {
          if (!p.isValid) return;
          full(p);
          setRest(p, 'town');
          skip(to);
          psnd(p, 'random.levelup', 0.4, 1.6);
          tell(p, `§a自分のベッドで、ゆっくり休んだ。HPとMPが全回復した! §7(${PHASES[phase()].name})`);
          save(p);
        });
      };
    await menu(
      p,
      '灯守の家',
      `いまは §e${PHASES[ph].name}§r。\nいつまで休みますか?\n\n§7休むと、HPとMPが全回復します。\n旅先で倒れたときの戻り先が、街に変わります。§r`,
      [
        ...[1, 2, 3].map(k => {
          const to = (ph + k) % PHASES.length;
          return { t: `${PHASES[to].name}まで`, i: 'm_bed', f: go(to) };
        }),
        { t: 'やめる', i: 'm_exit' },
      ],
    );
  });
const nearCamp = p =>
  MD.rests
    .map(r => /** @type {[string, number]} */ ([r.id, Math.hypot(r.x - p.location.x, r.z - p.location.z)]))
    .sort((a, b) => a[1] - b[1])[0][0];
export const book = p =>
  loop(p, () => {
    const d = D(p);
    return {
      title: '魔物図鑑',
      body: `倒した魔物(ボスを除く): ${Object.keys(d.book).filter(k => ENEMIES[k] && !ENEMIES[k].prop).length} / ${Object.values(ENEMIES).filter(e => !e.prop).length}`,
      buttons: [
        ...Object.entries({ ...ENEMIES, ...BOSSES })
          .filter(([, e]) => !e.prop)
          .map(([k, e]) =>
            d.book[k]
              ? {
                  t: `${e.name}  Lv${e.lv}`,
                  f: () =>
                    pages(p, e.name, [
                      `Lv${e.lv}  倒した数: ${fmt(d.book[k])}\n\n${named(e.note ?? `〈${e.title}〉`, d.main > STEP.ELDER)}${
                        e.drops && Object.keys(e.drops).length
                          ? `\n\n落とす物: ${Object.keys(e.drops)
                              .map(m => named(MATS[m].name, m in d.mats))
                              .join('、')}`
                          : ''
                      }`,
                    ]).then(() => {}),
                }
              : BOSSES[k]
                ? null
                : { t: '? ? ?', f: () => {} },
          )
          .filter(Boolean),
        { t: 'とじる', i: 'm_exit', v: 'end' },
      ],
    };
  });
/** 使った能力点・スキル点をすべて戻す(スキルは Lv n→n+1 に n 点) */
export const respec = d => {
  for (const k in d.st) d.ap += d.st[k];
  for (const k in d.sk) d.sp += (d.sk[k] * (d.sk[k] - 1)) / 2;
  d.st = { str: 0, vit: 0, dex: 0, int: 0 };
  d.sk = {};
};
export async function pickClass(p, text, now) {
  while (p.isValid) {
    const c = await menu(
      p,
      '灯の力を選ぶ',
      text,
      Object.entries(CLASSES)
        .filter(([k]) => k !== now)
        .map(([k, c]) => ({ t: `§l${c.name}`, i: c.icon, v: k }))
        .concat(now ? [{ t: 'やめる', i: 'm_exit', v: 'no' }] : []),
    );
    if (c === 'no') return 'no';
    if (!CLASSES[c]) {
      if (now) return 'no';
      continue;
    }
    const K = CLASSES[c];
    if (
      await confirm(
        p,
        K.name,
        `\n${K.desc}\n\n§b操作§r\n${K.how}\n\nスキルはホットバーの2〜5番に並びます。\nスキルを手に持ち、「使う」で発動します。\n\nこの力を選びますか?`,
        'この力にする',
        'ほかも見る',
      )
    )
      return c;
  }
  return 'no';
}
export function setClass(p, c) {
  const d = D(p);
  d.cls = c;
  d.sk = {};
  refresh(p);
  full(p);
  gearSync(p, true);
  save(p);
  psnd(p, 'random.totem', 0.5, 1.3);
  fx.beam(p.location, 'gold', 5, 1.2, 1.4);
  banner(p, `§6${CLASSES[c].name}`, '§e手のひらの灯が、力に変わった');
}
const memory = p =>
  menu(
    p,
    '追憶の戦い',
    'あの日の強敵に、もう一度挑みます。\n追憶の中では、挑む人のレベルに応じてボスが強くなります。\n同じ部屋にいる仲間も戦いに加われます。',
    [
      ...LIGHT_IDS.map(k => ({
        t: `${BOSSES[LIGHTS[k].boss].name}\n${LIGHTS[k].place}`,
        i: 'light_' + k,
        f: () => {
          rematch(p, k);
          return 'end';
        },
      })),
      {
        t: `${BOSSES.boss_nox.name}\n常夜の城・決戦の間`,
        i: 'night',
        f: () => {
          rematch(p, 'castle');
          return 'end';
        },
      },
      { t: 'もどる', i: 'm_exit' },
    ],
  );

// 灯守の手帳
import { P, dirty, save } from '../core/store.js';
import { S, hp, refresh, need as needExp, LV_MAX, learned, skillPow, give, derive } from '../core/stats.js';
import { loop, menu, pages, modal, session, confirm } from '../core/ui.js';
import { CLASSES, STATS, SKILLS, SKILL_MAX, skillsOf } from '../data/classes.js';
import { MATS, ITEMS, ACCS, TIERS, weaponName, armorName } from '../data/items.js';
import { MAIN, SUBS, STEP, RANKS } from '../data/quests.js';
import { LIGHTS, LIGHT_IDS, REGIONS } from '../data/world.js';
import { NPCS } from '../data/npcs.js';
import { ENEMIES } from '../data/enemies.js';
import MD from '../data/mapdata.js';
import { cleared, objective, subState, subHave, main } from './quest.js';
import { book, statLine } from './shop.js';
import { gearSync } from './gear.js';
import { arrow } from '../core/hud.js';
import { fmt, hd, now } from '../core/util.js';
import { psnd } from '../core/fx.js';
import { warpTo, placeOf } from './warp.js';
import { hudSet } from './story.js';
import { restart } from './player.js';
import G from '../data/glyph.js';
const pct = v => (v * 100).toFixed(1).replace('.0', '') + '%';
const end = { t: 'もどる', i: 'm_exit', v: 'end' };
export const openMenu = p =>
  session(p, () => {
    const d = P(p).d;
    if (!d.cls)
      return pages(p, '灯守の手帳', ['まだ、なにも書かれていない。\nまずは光る精霊トモリに話しかけてみよう。']);
    return loop(p, () => {
      const o = objective(p),
        s = S(p);
      return {
        title: '灯守の手帳',
        body: `§b${CLASSES[d.cls].name}§r  Lv §e${d.lv}§r   ${G.gold} §e${fmt(d.gold)}G§r\n次のLvまで §a${d.lv >= LV_MAX ? '―' : fmt(needExp(d.lv) - d.exp)}§r\n\n§6${G.quest} ${main(d).title}§r\n${o.t}${o.l ? `\n§7${arrow(p, o.l)} ${Math.round(hd(p.location, o.l))}m` : ''}`,
        buttons: [
          { t: `能力・スキル${d.ap || canUp(d) ? ' §c！' : ''}`, i: 'm_status', f: () => growth(p) },
          { t: '装備・持ち物', i: 'm_bag', f: () => bag(p) },
          { t: 'クエスト', i: 'm_quest', f: () => quests(p) },
          { t: '地図', i: 'm_map', f: () => map(p) },
          { t: '魔物図鑑', i: 'm_book', f: () => book(p) },
          { t: '遊び方', i: 'm_help', f: () => help(p) },
          { t: '設定', i: 'm_gear', f: () => options(p) },
          { t: 'とじる', i: 'm_exit', v: 'end' },
        ],
      };
    });
  });
const upCost = l => l;
const canUp = d => learned(d).some(k => (d.sk[k] ?? 1) < SKILL_MAX && d.sp >= upCost(d.sk[k] ?? 1));
const growth = p =>
  loop(p, () => {
    const d = P(p).d,
      s = S(p);
    return {
      title: '能力・スキル',
      body: `§e${G.mark} ステータス§r\nHP ${fmt(hp(p))}/${fmt(s.maxHp)}   MP ${Math.floor(d.mp)}/${s.maxMp}\n攻撃力 §c${Math.round(s.atk)}§r   守り §9${Math.round(s.def)}§r\n会心率 ${pct(s.crit)}   会心ダメージ ${Math.round(s.critd * 100)}%\nスキル威力 +${pct(s.skill - 1)}\n\n能力点 §e${d.ap}§r   スキル点 §e${d.sp}§r`,
      buttons: [
        {
          t: 'おまかせで割りふる\n§8職業に合わせて能力点を使う',
          i: 'm_star',
          f: () => {
            if (!d.ap) return void p.sendMessage('§7いまは能力点がありません。');
            const a = CLASSES[d.cls].auto;
            let i = Object.values(d.st).reduce((x, y) => x + y, 0);
            while (d.ap > 0) {
              d.st[a[i++ % a.length]]++;
              d.ap--;
            }
            applied(p, '能力点を割りふった。');
          },
        },
        ...Object.entries(STATS).map(([k, v]) => ({
          t: `${v.name} ${d.st[k]}  §2+\n§8${v.desc}`,
          i: 'st_' + k,
          f: async () => {
            if (!d.ap) return void p.sendMessage('§7能力点がありません。レベルが上がると3点もらえます。');
            const n =
              d.ap === 1
                ? [1]
                : await modal(p, `${v.name}を上げる`, [
                    { k: 'slider', t: `${v.desc}(1点ごと)`, min: 1, max: d.ap, v: 1 },
                  ]);
            if (!n) return;
            d.st[k] += n[0];
            d.ap -= n[0];
            applied(p, `${v.name}が ${n[0]} 上がった!`);
          },
        })),
        ...skillsOf(d.cls).map(k => {
          const K = SKILLS[k],
            l = d.sk[k] ?? 1,
            ok = d.lv >= K.lv,
            c = upCost(l);
          return {
            t: ok
              ? `${K.name} Lv${l}${l < SKILL_MAX ? `  §2${G.to} ${l + 1} (${c}点)` : ' §6最大'}\n§8MP${K.mp} ${K.desc.slice(0, 22)}${K.desc.length > 22 ? '…' : ''}`
              : `§8${K.name}  (Lv${K.lv}で習得)`,
            i: 'sk_' + k,
            f: async () => {
              if (!ok || l >= SKILL_MAX)
                return void (await pages(p, K.name, [`${K.desc}\n\nMP ${K.mp}  待ち時間 ${K.cd}秒`]));
              if (
                !(await confirm(
                  p,
                  `${K.name}  Lv${l} ${G.to} ${l + 1}`,
                  `\n${K.desc}\n\nMP ${K.mp}  待ち時間 ${K.cd}秒${K.pow ? `\n威力 §c${Math.round(s.atk * skillPow(p, k))}§r ${G.to} 約 §a${Math.round((s.atk * skillPow(p, k) * (1 + 0.12 * l)) / (1 + 0.12 * (l - 1)))}§r` : ''}\n\nスキル点を ${c} 使います (所持 ${d.sp})`,
                  '強くする',
                ))
              )
                return;
              if (d.sp < c) return void p.sendMessage('§cスキル点が足りません。');
              d.sp -= c;
              d.sk[k] = l + 1;
              applied(p, `${K.name}が Lv${l + 1} になった!`);
            },
          };
        }),
        end,
      ],
    };
  });
const applied = (p, t) => {
  refresh(p);
  gearSync(p, true);
  save(p);
  psnd(p, 'random.levelup', 0.6, 1.7);
  p.sendMessage('§a' + t);
};
const bag = p =>
  loop(p, () => {
    const d = P(p).d,
      s = S(p),
      box = Object.entries(d.box ?? {}).filter(([, n]) => n > 0);
    return {
      title: '装備・持ち物',
      body: `§e${G.mark} 装備§r\n武器: §b${weaponName(CLASSES[d.cls].weapon, d.wT, d.wP)}§r\n防具: §b${armorName(d.aT, d.aP)}§r\n装飾: §d${d.acc.map(a => (a ? ACCS[a].name : '―')).join(' / ')}§r\n\n§e${G.mark} 素材§r\n${
        Object.keys(MATS)
          .filter(k => d.mats[k])
          .map(k => `${MATS[k].name} ×${d.mats[k]}`)
          .join('\n') || '§7なし§r'
      }`,
      buttons: [
        ...[0, 1].map(i => ({
          t: `装飾品 ${i + 1}: ${d.acc[i] ? ACCS[d.acc[i]].name : 'なし'}\n§8${d.acc[i] ? ACCS[d.acc[i]].desc : 'えらんで付ける'}`,
          i: d.acc[i] ?? 'a_power',
          f: () => accs(p, i),
        })),
        box.length && {
          t: 'あずかり箱から受け取る',
          i: 'm_bag',
          f: () => {
            const b = d.box;
            d.box = {};
            for (const [k, n] of box) if (ITEMS[k]) give(p, k, n);
            dirty(p);
          },
        },
        end,
      ],
    };
  });
const accs = (p, i) => {
  const d = P(p).d;
  return menu(p, '装飾品', d.accOwn.length ? 'どれを付けますか?' : '装飾品は、宝箱やクエストで手に入ります。', [
    ...d.accOwn.map(k => ({
      t: `${ACCS[k].name}${d.acc.includes(k) ? ' §2(装備中)' : ''}\n§8${ACCS[k].desc}`,
      i: k,
      f: () => {
        const j = d.acc.indexOf(k);
        if (j >= 0) d.acc[j] = d.acc[i];
        d.acc[i] = k;
        refresh(p);
        gearSync(p, true);
        save(p);
      },
    })),
    d.acc[i] && {
      t: 'はずす',
      f: () => {
        d.acc[i] = null;
        refresh(p);
        gearSync(p, true);
        save(p);
      },
    },
    { t: 'もどる', i: 'm_exit' },
  ]);
};
const quests = p =>
  loop(p, () => {
    const d = P(p).d,
      m = main(d),
      ac = Object.keys(SUBS).filter(k => ['active', 'ready'].includes(subState(d, k))),
      op = Object.keys(SUBS).filter(k => subState(d, k) === 'open');
    return {
      title: 'クエスト',
      body: `§6${G.mark} 本編: ${m.title}§r\n${m.goal}${m.type === 'kill' ? ` (${d.cnt}/${m.n})` : ''}\n${m.type === 'lights' ? LIGHT_IDS.map(k => ` ${G[d.clear[k] ? 'l_' + k : 'l_off']} ${LIGHTS[k].name} ${d.clear[k] ? '§a取りもどした§r' : `§7推奨Lv${LIGHTS[k].lv}§r`}`).join('\n') + '\n' : ''}\n§e${G.mark} 頼まれごと§r\n${ac.map(k => `${subState(d, k) === 'ready' ? `§a${G.check}` : G.dot} ${SUBS[k].name}§r §7${Math.min(subHave(d, k), SUBS[k].n)}/${SUBS[k].n} (${NPCS[SUBS[k].npc].name})§r`).join('\n') || '§7なし§r'}\n\n§e${G.mark} 討伐依頼§r\n${d.hunts.map(h => `${h.c >= h.n ? `§a${G.check}` : G.dot} ${ENEMIES[h.k].name}§r §7${h.c}/${h.n}§r`).join('\n') || '§7なし§r'}${op.length ? `\n\n§7頼みごとがありそうな人: ${[...new Set(op.map(k => NPCS[SUBS[k].npc].name))].join('、')}` : ''}`,
      buttons: [
        ...(m.type === 'lights'
          ? LIGHT_IDS.filter(k => !d.clear[k]).map(k => ({
              t: `${LIGHTS[k].name}をめざす${objTrack(d) === k ? ' §2(いまの目的地)' : ''}\n§8${LIGHTS[k].tip}`,
              i: 'light_' + k,
              f: () => {
                d.track = k;
                dirty(p);
                p.sendMessage(`§e目的地を「${LIGHTS[k].place}」にした。`);
              },
            }))
          : []),
        end,
      ],
    };
  });
const objTrack = d => (d.track && !d.clear[d.track] ? d.track : LIGHT_IDS.find(k => !d.clear[k]));
const map = p => {
  const d = P(p).d,
    L = [
      ['灯の街ルーメン', MD.warps.town, '大陸の中央'],
      ...LIGHT_IDS.map(k => [LIGHTS[k].place, MD.dungeons[k].entry, `推奨Lv${LIGHTS[k].lv}`]),
      ['はじまりの祠', MD.warps.shrine, '街の南'],
      ['星わたりの岬', MD.cape, '街の北'],
    ];
  return pages(p, '地図', [
    `§e今いる所から見た方向と距離§r\n\n${L.map(([n, l, t]) => `${arrow(p, l)} §f${n}§r  §e${Math.round(hd(p.location, l))}m§r §7${t}§r`).join('\n')}\n\n§7      白銀山脈(北東)\n エルダの森(北西)   街   ヴォルガ火山(南東)\n      サフラ砂漠(南西)§r\n\n星のかけら ${d.stars.length} / ${MD.stars.length}   宝箱 ${d.chests.length} / ${MD.chests.length}`,
  ]);
};
export const HELP = [
  '§e【たたかい】§r\n・剣士は敵を直接なぐります。剣を「使う」と受け流しの構えになります。\n・弓使いと魔導士は、攻撃か「使う」で弾を放ちます。\n・ホットバー2〜5番目のスキルは、持って「使う」で発動。MPを使います。\n・通常攻撃を当てるとMPが回復します。',
  '§e【よけ方】§r\n・敵の大技は、地面の光る円で予告されます。円の外へ出ましょう。\n・広がる波は、ジャンプでよけられます。\n・弓や魔法の敵は、光を集めてから弾を撃ちます。横へ動くか、物かげへ。\n・戦いから少し離れると、HPが自然に回復します。',
  '§e【強くなるには】§r\n・レベルが上がると能力点3とスキル点1がもらえます。\n・街の鍛冶屋と防具工房で、素材を使って強化できます。\n・ギルドの討伐依頼は、何度でも受けられます。\n・宝箱、装飾品、星のかけらも探してみましょう。',
  '§e【旅のしかた】§r\n・青い水晶(星門)に触れると、記録した場所へ飛べます。\n・「帰還の羽」を使うと、どこからでも街へ帰れます。\n・迷宮の「灯の泉」に触れると全回復し、その迷宮で倒れたときに戻る場所になります。\n・泉のそばの「外への光」に触れると、いつでも迷宮の外へ出られます。\n・倒れると、お金の5%を失います。迷宮の外なら、最後に休んだ宿や宿営地へ戻ります。',
  '§e【いっしょに遊ぶ】§r\n・何人でも遊べます。経験値もお金も、近くの全員がもらえます。\n・人数が増えると、敵の体力も増えます。\n・進み具合は一人ひとり記録されます。',
];
const help = p => pages(p, '遊び方', HELP);
const options = p =>
  loop(p, () => ({
    title: '設定',
    body: '',
    buttons: [
      { t: '操作と表示', i: 'm_gear', f: () => prefs(p) },
      {
        t: '画面の表示を直す\n§8表示が消えたときに',
        i: 'm_help',
        f: () => {
          hudSet(p, false);
          gearSync(p, true);
          p.sendMessage('§a表示と持ち物をととのえた。');
        },
      },
      {
        t: '動けなくなったとき\n§8迷宮の中なら入口の外へ、外なら休んだ所へ(失うものはありません)',
        i: 'm_warp',
        f: () => {
          if (P(p).ko || P(p).scene) return;
          if (now() - (P(p).stuck ?? -9999) < 600)
            return void p.sendMessage('§7少し待ってから、もう一度えらんでください。');
          if (now() - P(p).combat < 100) return void p.sendMessage('§c戦っているあいだは使えません。');
          P(p).stuck = now();
          warpTo(p, P(p).dg ? MD.dungeons[P(p).dg].exit : placeOf(P(p).d.base));
          return 'end';
        },
      },
      {
        t: '§cはじめからやり直す',
        i: 'm_warp',
        f: async () => {
          if (
            !(await confirm(
              p,
              'はじめからやり直す',
              '\n§cあなたの記録(レベル・装備・進み具合)がすべて消えます。§r\n元には戻せません。\n',
              '§c消してやり直す',
            ))
          )
            return;
          if (!(await confirm(p, '最後の確認', '\nほんとうに消しますか?\n', '§cはい、消します'))) return;
          restart(p);
          return 'end';
        },
      },
      end,
    ],
  }));
const prefs = async p => {
  const o = P(p).d.opt,
    v = await modal(
      p,
      '操作と表示',
      [
        { k: 'toggle', t: 'クイック発動\n§7スキルの欄を選ぶだけで発動し、武器にもどる', v: o.quick },
        { k: 'toggle', t: 'ダメージの数字を出す', v: o.dmg },
        { k: 'toggle', t: 'HPや目的地の表示を出す', v: o.hud },
        { k: 'toggle', t: '音楽を鳴らす', v: o.bgm },
      ],
      '保存',
    );
  if (!v) return;
  [o.quick, o.dmg, o.hud, o.bgm] = v;
  P(p).track = null;
  if (!o.bgm) p.stopMusic();
  hudSet(p, false);
  dirty(p);
  save(p);
  psnd(p, 'random.orb', 0.6, 1.4);
};

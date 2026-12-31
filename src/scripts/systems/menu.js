// 灯守の手帳
import { P, dirty, save } from '../core/store.js';
import { S, hp, refresh, need as needExp, LV_MAX, learned, skillPow, give, derive } from '../core/stats.js';
import { loop, menu, pages, modal, session, confirm } from '../core/ui.js';
import { CLASSES, FRAIL, STATS, SKILLS, SKILL_MAX, SKILL_UP, skillsOf } from '../data/classes.js';
import { MATS, ITEMS, ACCS, TIERS, weaponName, armorName } from '../data/items.js';
import { named } from '../data/yomi.js';
import { MAIN, SUBS, STEP, RANKS, WORKS } from '../data/quests.js';
import { LIGHTS, LIGHT_IDS, REGIONS } from '../data/world.js';
import { NPCS } from '../data/npcs.js';
import { ENEMIES } from '../data/enemies.js';
import MD from '../data/mapdata.js';
import { cleared, objective, subState, subHave, main, awaited } from './quest.js';
import { book, statLine } from './shop.js';
import { gearSync } from './gear.js';
import { arrow } from '../core/hud.js';
import { fmt, hd, now } from '../core/util.js';
import { BUTTON, width } from '../core/ruby.js';
import { tell } from '../core/screen.js';
import { psnd } from '../core/fx.js';
import { warpTo, placeOf } from './warp.js';
import { hudSet } from './story.js';
import { restart } from './player.js';
import { LIFE, PHASES, ACTS, POSE } from '../data/life.js';
import { residents } from '../core/where.js';
import { phase } from './life.js';
import { holds } from './town.js';
import G from '../data/glyph.js';
/** ボタンに出す、短い説明(長さの決まりは core/ruby.js の BUTTON) */
const brief = o => o.tip ?? o.desc;
const pct = v => (v * 100).toFixed(1).replace('.0', '') + '%';
const end = { t: 'もどる', i: 'm_exit', v: 'end' };
/** 手帳に足すボタン。確認用のワールドに付く、デバッグの画面(src/debug)のための口で、配布用では、いつも空 */
export const extra = [];
export const openMenu = p =>
  session(p, () => {
    const d = P(p).d;
    if (!d.cls) {
      const t = '最初のページは、まだ白紙だ。\n光る精霊トモリに話しかけよう。';
      return extra.length ? menu(p, '灯守の手帳', t, [...extra.map(b => b(p)), end]) : pages(p, '灯守の手帳', [t]);
    }
    return loop(p, () => {
      const o = objective(p),
        s = S(p);
      return {
        title: '灯守の手帳',
        body: `${d.flags.frail ? '§6灯火モード§r\n' : ''}§b${CLASSES[d.cls].name}§r  Lv §e${d.lv}§r   ${G.gold} §e${fmt(d.gold)}G§r\n次のLvまで §a${d.lv >= LV_MAX ? '―' : fmt(needExp(d.lv) - d.exp)}§r\n\n§6${G.quest} ${main(d).title}§r\n${o.t}${o.l ? `\n§7${arrow(p, o.l)} ${Math.round(hd(p.location, o.l))}m` : ''}`,
        buttons: [
          { t: `能力・スキル${d.ap || canUp(d) ? ' ！' : ''}`, i: 'm_status', f: () => growth(p) },
          { t: '装備・持ち物', i: 'm_bag', f: () => bag(p) },
          { t: 'クエスト', i: 'm_quest', f: () => quests(p) },
          { t: '地図', i: 'm_map', f: () => map(p) },
          {
            t: `街の人\nいまは${PHASES[phase()].name}`,
            i: 'm_town',
            f: async () => {
              const was = P(p).find;
              await folk(p);
              if (P(p).find !== was) return 'end';
            },
          },
          { t: '魔物図鑑', i: 'm_book', f: () => book(p) },
          { t: '遊び方', i: 'm_help', f: () => help(p) },
          { t: '設定', i: 'm_gear', f: () => options(p) },
          ...extra.map(b => b(p)),
          { t: 'とじる', i: 'm_exit', v: 'end' },
        ],
      };
    });
  });
const upCost = l => l;
const canUp = d => learned(d).some(k => (d.sk[k] ?? 1) < SKILL_MAX && d.sp >= upCost(d.sk[k] ?? 1));
/** 残っている能力点を、職業に合わせて割りふる */
export const spread = d => {
  const a = CLASSES[d.cls].auto.filter(k => k !== 'vit' || !d.flags.frail);
  for (let i = Object.values(d.st).reduce((x, y) => x + y, 0); d.ap > 0; d.ap--) d.st[a[i++ % a.length]]++;
};
const growth = p =>
  loop(p, () => {
    const d = P(p).d,
      s = S(p);
    return {
      title: '能力・スキル',
      body: `§e${G.mark} ステータス§r\nHP ${fmt(hp(p))}/${fmt(s.maxHp)}   MP ${Math.floor(d.mp)}/${s.maxMp}\n攻撃力 §c${Math.round(s.atk)}§r   守り §9${Math.round(s.def)}§r\n会心率 ${pct(s.crit)}   会心ダメージ ${Math.round(s.critd * 100)}%\nスキル威力 +${pct(s.skill - 1)}\n\n能力点 §e${d.ap}§r   スキル点 §e${d.sp}§r`,
      buttons: [
        {
          t: 'おまかせで割りふる\n職業に合わせて能力点を使う',
          i: 'm_star',
          f: () => {
            if (!d.ap) return void tell(p, '§7能力点は残っていません。レベルを上げると3点もらえます。');
            spread(d);
            applied(p, '能力点を割りふった。');
          },
        },
        ...Object.entries(STATS).map(([k, v]) => ({
          t: `${v.name} ${d.st[k]}  +\n${(d.flags.frail && v.tipFrail) || (d.cls === 'mage' && v.tipMage) || brief(v)}`,
          i: 'st_' + k,
          f: async () => {
            if (!d.ap) return void tell(p, '§7能力点は残っていません。レベルを上げると3点もらえます。');
            const n =
              d.ap === 1
                ? [1]
                : await modal(p, `${v.name}を上げる`, [
                    {
                      k: 'slider',
                      t: (d.flags.frail && v.tipFrail) || `${v.desc}(1点ごと)`,
                      min: 1,
                      max: d.ap,
                      v: 1,
                    },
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
            c = upCost(l),
            read = named(K.name, d.sk[k]);
          return {
            t: ok
              ? `${K.name} Lv${l}${l < SKILL_MAX ? `  ${G.to} ${l + 1} (${c}点)` : ' 最大'}\nMP${K.mp} ${K.tip}`
              : `${named(K.name)}  (Lv${K.lv}で習得)`,
            i: 'sk_' + k,
            f: async () => {
              if (!ok || l >= SKILL_MAX)
                return void (await pages(p, K.name, [`${K.desc}\n\nMP ${K.mp}  待ち時間 ${K.cd}秒`]));
              if (
                !(await confirm(
                  p,
                  `${K.name}  Lv${l} ${G.to} ${l + 1}`,
                  // 題と一覧には、フリガナを出せない。転職した人は、覚えた知らせも見ないので、ここで読みを見せる
                  `${read === K.name ? '' : `§b${read}§r`}\n${K.desc}\n\nMP ${K.mp}  待ち時間 ${K.cd}秒${K.pow ? `\n威力 §c${Math.round(s.atk * skillPow(p, k))}§r ${G.to} 約 §a${Math.round((s.atk * skillPow(p, k) * (1 + SKILL_UP * l)) / (1 + SKILL_UP * (l - 1)))}§r` : ''}\n\nスキル点を ${c} 使います (所持 ${d.sp})`,
                  '強くする',
                ))
              )
                return;
              if (d.sp < c) return void tell(p, '§cスキル点が足りません。');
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
  tell(p, '§a' + t);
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
          t: `装飾品 ${i + 1}: ${d.acc[i] ? ACCS[d.acc[i]].name : 'なし'}\n${d.acc[i] ? brief(ACCS[d.acc[i]]) : 'えらんで付ける'}`,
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
  const list = d.accOwn.map(k => `§d${ACCS[k].name}§r\n ${ACCS[k].desc}`).join('\n');
  return menu(p, '装飾品', list ? `どれを付けますか?\n\n${list}` : '装飾品は、宝箱やクエストで手に入ります。', [
    ...d.accOwn.map(k => ({
      t: `${ACCS[k].name}${d.acc.includes(k) ? ' (装備中)' : ''}\n${brief(ACCS[k])}`,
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
/** 訪ねる頼みごとで、まだ会っていない人 */
const left = (d, k) => {
  const l = (SUBS[k].who ?? []).filter(id => awaited(d, k, id));
  return l.length ? `\n   §8あと ${l.map(id => NPCS[id].name).join('、')}§r` : '';
};
/** 四つの星灯の一覧。読みのない名前の上は1行あけて、読みの行がある名前と間をそろえる */
const lanterns = d =>
  LIGHT_IDS.map(k => {
    const name = named(LIGHTS[k].name, d.clear[k]);
    return `${name.includes('{') ? '' : '\n'} ${G[d.clear[k] ? 'l_' + k : 'l_off']} ${name} ${d.clear[k] ? '§a取り戻した§r' : `§7推奨Lv${LIGHTS[k].lv}\n   ${LIGHTS[k].way}§r`}`;
  }).join('\n');
/** 本編の段階ごとの、すんだこととまだのこと */
const progress = d => {
  const m = main(d);
  if (m.type === 'lights') return lanterns(d) + '\n';
  if (m.type === 'forge') return WORKS.map(w => `${w.ok(d) ? `§a${G.check}` : G.dot} ${w.t}§r\n`).join('');
  return '';
};
const quests = p =>
  loop(p, () => {
    const d = P(p).d,
      m = main(d),
      ac = Object.keys(SUBS).filter(k => ['active', 'ready'].includes(subState(d, k))),
      op = Object.keys(SUBS).filter(k => subState(d, k) === 'open');
    return {
      title: 'クエスト',
      body: `§6${G.mark} 本編: ${m.title}§r\n${m.goal}${m.type === 'kill' ? ` (${d.cnt}/${m.n})` : ''}\n${progress(d)}\n§e${G.mark} 頼みごと§r\n${ac.map(k => `${subState(d, k) === 'ready' ? `§a${G.check}` : G.dot} ${SUBS[k].name}§r §7${Math.min(subHave(d, k), SUBS[k].n)}/${SUBS[k].n} (${NPCS[SUBS[k].npc].name})§r${left(d, k)}`).join('\n') || '§7なし§r'}\n\n§e${G.mark} 討伐依頼§r\n${d.hunts.map(h => `${h.c >= h.n ? `§a${G.check}` : G.dot} ${named(ENEMIES[h.k].name, d.book[h.k])}§r §7${h.c}/${h.n}§r`).join('\n') || '§7なし§r'}${op.length ? `\n\n§7頼みごとがある人: ${[...new Set(op.map(k => NPCS[SUBS[k].npc].name))].join('、')}` : ''}`,
      buttons: [
        ...(m.type === 'lights'
          ? LIGHT_IDS.filter(k => !d.clear[k]).map(k => ({
              t: `${LIGHTS[k].name}をめざす\n${objTrack(d) === k ? 'いまの目的地' : LIGHTS[k].tip}`,
              i: 'light_' + k,
              f: () => {
                d.track = k;
                dirty(p);
                tell(p, `§e「${LIGHTS[k].place}」を目的地にした。`);
              },
            }))
          : []),
        end,
      ],
    };
  });
const objTrack = d => (d.track && !d.clear[d.track] ? d.track : LIGHT_IDS.find(k => !d.clear[k]));
/** その人が、いまどこで何をしているか。short は、ボタンの1行に入る長さ:
 *  入らなければ「掃きそうじ」のように言い切り、それでも長ければ、いる所だけにする */
const doing = (id, short = false) => {
  const n = residents.get(id),
    at = MD.spots[n.to].place,
    act = ACTS[n.act];
  if (n.path) return `${at}へ向かっている`;
  if (n.pose === POSE.sleep) return `${at}で眠っている`;
  if (!act) return `${at}にいる`;
  const l = [act, act.replace(/(?<=...)(をし|つい)ている$/, '')].map(a => `${at}で${a}`);
  return short ? (l.find(t => width(t) <= BUTTON) ?? `${at}にいる`) : l[0];
};
const folk = p =>
  loop(p, () => {
    const r = P(p),
      d = r.d;
    return {
      title: '街の人',
      body: `いまは §e${PHASES[phase()].name}§r。\n街の人は、時に合わせて居場所を変えます。`,
      buttons: [
        r.find && {
          t: `${NPCS[r.find].name}をさがすのをやめる`,
          i: 'm_exit',
          f: () => {
            r.find = null;
            return 'end';
          },
        },
        ...Object.keys(LIFE)
          .filter(
            id => residents.has(id) && (!LIFE[id].out || d.heard[id] || Object.keys(SUBS).some(k => awaited(d, k, id))),
          )
          .map(id => ({
            t: `${NPCS[id].name}  ${NPCS[id].title}\n${doing(id, true)}`,
            i: 'm_talk',
            f: () => person(p, id),
          })),
        end,
      ],
    };
  });
/** 1人分の覚え書き。話したことのある人だけ、中身が書きこまれる */
const person = (p, id) => {
  const r = P(p),
    d = r.d,
    n = NPCS[id],
    asks = Object.keys(SUBS).filter(k => SUBS[k].npc === id && ['active', 'ready'].includes(subState(d, k))),
    memo = d.heard[id] ? (n.memo ?? []).filter(([c]) => holds(c, d)).map(([, t]) => `・${t}`) : [];
  return menu(
    p,
    `${n.name}  §8${n.title}`,
    `§e${G.mark} いま§r\n${doing(id)}\n\n§e${G.mark} 覚え書き§r\n${memo.join('\n') || '§7まだ、話したことがない。§r'}${asks.length ? `\n\n§e${G.mark} 頼まれていること§r\n${asks.map(k => `・${SUBS[k].name}`).join('\n')}` : ''}`,
    [
      {
        t: 'この人をさがす\n矢印で、いまいる所を示す',
        i: 'm_map',
        f: () => {
          r.find = id;
          psnd(p, 'random.orb', 0.6, 1.4);
          return 'end';
        },
      },
      { t: 'もどる', i: 'm_exit' },
    ],
  );
};
const map = p => {
  const d = P(p).d,
    L = [
      ['灯の街ルーメン', MD.warps.town, '大陸の中央'],
      ...LIGHT_IDS.map(k => [
        named(LIGHTS[k].place, d.main > STEP.ELDER),
        MD.dungeons[k].entry,
        `推奨Lv${LIGHTS[k].lv}`,
      ]),
      ['はじまりの祠', MD.warps.shrine, '街の南'],
      ['星わたりの岬', MD.cape, '街の北'],
    ];
  return pages(p, '地図', [
    `§e今いる所から見た方向と距離§r\n\n${L.map(([n, l, t]) => `${arrow(p, l)} §f${n}§r  §e${Math.round(hd(p.location, l))}m§r §7${t}§r`).join('\n')}\n\n§7エルダの森(北西)     白銀山脈(北東)\n             ルーメン\nサフラ砂漠(南西)     ヴォルガ火山(南東)§r\n\n星のかけら ${d.stars.length} / ${MD.stars.length}   宝箱 ${d.chests.length} / ${MD.chests.length}`,
  ]);
};
export const HELP = [
  '§e【たたかい】§r\n・剣士は「攻撃」で斬り、「使う」で受け流します。\n・弓使いは、「使う」を押し続けて弓を引き、離すと矢を放ちます。いっぱいまで引いた矢は、敵を貫いて押し返します。\n・魔導士は、「攻撃」か「使う」で{星弾}を放ちます。1発ごとに、MPを少し使います。\n・ホットバーの2〜5番からスキルを選び、「使う」で発動します。MPが必要です。\n・MPは、少しずつしか戻りません。街やたき火のそばなら、早く戻ります。剣士は、斬っても戻ります。',
  '§e【よけ方】§r\n・足もとが光ったら、攻撃の合図。すぐに外へ出ましょう。\n・地面を広がる波は、ジャンプで跳び越えます。\n・敵が光を集め始めたら、横に動くか、物陰へ。矢や魔法が飛んできます。\n・しばらく戦わずにいると、HPが自然に回復します。',
  '§e【強くなるには】§r\n・レベルが上がると、能力点が3点、スキル点が1点もらえます。\n・魔物の素材とお金で、新しい武器や防具を作れます。\n・作った物は、+10まで強化できます。\n・武器は街の鍛冶屋、防具は防具屋へ。\n・討伐依頼はギルドで何度でも受けられます。\n・旅の途中では、宝箱や装飾品、星のかけらを探してみましょう。\n・星のかけらのある所は、星読みルナが手がかりを話してくれます。',
  '§e【旅のしかた】§r\n・青い水晶「{星門}」に触れて場所を記録し、もう一度触れて行き先を選びます。\n・「帰還の羽」で街へ戻れます。ボス戦中は使えません。\n・「灯の泉」に触れると全回復し、その迷宮で倒れたときに泉へ戻れます。\n・四つの迷宮は、泉のそばの「外への光」から出られます。\n・迷宮で一度倒した敵やボスは、もう出てきません。まだ倒していない仲間が来ると、また出てきます。\n・倒れると所持金の5%を失います(最大2000G)。迷宮の外では、最後に休んだ宿や宿営地などで目を覚まします。',
  '§e【街の一日】§r\n・街の人は、起きどき、働きどき、飯どき、休みどきに合わせて動いています。\n・手帳の「街の人」で、いまいる所と、知ったことを見られます。\n・店の人が留守のときは、台の上の呼び鈴を鳴らしましょう。\n・眠っている人も、起こせば話せます。\n・街の西の「灯守の家」のベッドで休むと、街の時が進みます。',
  `§e【{灯火}モード】§r\n・職業を選んだあと、はじまりの祠にいるトモリに話すと選べます。\n${FRAIL.join('\n')}`,
  '§e【いっしょに遊ぶ】§r\n・ひとりでも、仲間と一緒でも遊べます。敵を倒すと、近くの仲間も経験値とお金をもらえます。\n・大勢で挑むと、敵の体力も増えます。\n・冒険の記録は一人ずつ残ります。空の明るさや光の橋は、みんなに共通です。',
];
const help = p => pages(p, '遊び方', HELP);
const options = p =>
  loop(p, () => ({
    title: '設定',
    body: '「動けなくなったとき」は、迷宮なら入口の外へ、それ以外は休んだ場所へ戻ります。失うものはありません。',
    buttons: [
      { t: '操作と表示', i: 'm_gear', f: () => prefs(p) },
      {
        t: '画面の表示を直す\n表示が消えたときに',
        i: 'm_help',
        f: () => {
          hudSet(p, false);
          gearSync(p, true);
          tell(p, '§a画面の表示と持ち物を整えました。');
        },
      },
      {
        t: '動けなくなったとき\n入口の外か、休んだ所へ戻る',
        i: 'm_warp',
        f: () => {
          if (P(p).ko || P(p).scene) return;
          if (now() - (P(p).stuck ?? -9999) < 600) return void tell(p, '§7少し待ってから、もう一度えらんでください。');
          if (now() - P(p).combat < 100) return void tell(p, '§c戦っているあいだは使えません。');
          P(p).stuck = now();
          warpTo(p, P(p).dg ? MD.dungeons[P(p).dg].exit : placeOf(P(p).d.base));
          return 'end';
        },
      },
      {
        t: 'はじめからやり直す',
        i: 'm_warp',
        f: async () => {
          if (
            !(await confirm(
              p,
              'はじめからやり直す',
              `\n§cあなたのレベル、装備、持ち物、冒険の記録がすべて消えます。§r\n${P(p).d.flags.frail ? '灯火モードも、ここで終わります。\n' : ''}今この世界にいるのがあなただけなら、星灯、光の橋、夜明けも最初の状態に戻ります。\n元には戻せません。\n`,
              '消してやり直す',
            ))
          )
            return;
          if (!(await confirm(p, '最後の確認', '\n記録を消して、最初からやり直しますか?\n', 'はい、消します'))) return;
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
        { k: 'toggle', t: 'クイック発動\n§7スキルを選ぶとすぐに発動し、自動で武器に持ち替える', v: o.quick },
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

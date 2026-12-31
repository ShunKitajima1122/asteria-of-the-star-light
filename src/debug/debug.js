// デバッグの画面: 物語のどの地点へも移れ、お金・強さ・持ち物・街の様子を、自由に決められる。手帳の「デバッグ」から開く
//   確認用のワールド(npm run build -- --trial 印)にだけ入る。配布用のワールドには、このフォルダーごと入らない
//   作るときに src/scripts と同じ所へ置かれるので、import は src/scripts から見た場所で書く
import { installPhotos, photoMenu, takingPhoto } from './debug_photo.js';
import { installReplay, replayMenu } from './debug_replay.js';
import { world } from '@minecraft/server';
import MD from './data/mapdata.js';
import { CLASSES, SKILL_MAX } from './data/classes.js';
import { ACCS, ITEMS, MATS, PLUS_MAX, TIERS, armorName, weaponName } from './data/items.js';
import { BOSSES, ENEMIES } from './data/enemies.js';
import { LIGHTS, LIGHT_IDS } from './data/world.js';
import { STAR_REWARDS, STEP, SUBS } from './data/quests.js';
import { PHASES } from './data/life.js';
import { P, WD, save, saveAll, wdirty } from './core/store.js';
import { LV_MAX, S, count, full, give, learned, refresh, syncXp, take } from './core/stats.js';
import { confirm, menu, modal } from './core/ui.js';
import { d3, every, fmt, later, now, players } from './core/util.js';
import { tell } from './core/screen.js';
import { psnd } from './core/fx.js';
import { alive, foeR, foes, setFoeR } from './core/combat.js';
import { cleared, main, subFinish, subState } from './systems/quest.js';
import { extra, spread } from './systems/menu.js';
import { gearSync, giveBook } from './systems/gear.js';
import { pickClass, respec, setClass } from './systems/shop.js';
import { ORDER, placeOf, warpTo } from './systems/warp.js';
import { DG, openUp, reset } from './systems/dungeon.js';
import { ending, hudSet, syncWorld } from './systems/story.js';
import { gather, pass, phase, resetLife, stage } from './systems/life.js';
import { resetChatter } from './systems/chatter.js';
import { syncTown } from './systems/town.js';
import { syncEntities } from './systems/entities.js';
import { restart } from './systems/player.js';
import { TRAVELERS } from './data/travelers.js';
import { partWays } from './systems/travelers.js';

const BACK = { t: 'もどる', i: 'm_exit', v: 'back' };
/** もどるまで開き直す画面。中で 'end' が返ったら(ほかの場所へ移るとき)、手帳ごととじる */
async function screen(p, make) {
  while (p.isValid) {
    const m = make(),
      v = await menu(p, m.title, m.body, [...m.buttons, BACK]);
    if (v === 'end') return 'end';
    if (v === null || v === 'back') return;
  }
}
const said = (p, t) => {
  psnd(p, 'random.orb', 0.6, 1.4);
  tell(p, `§b[デバッグ]§f ${t}`);
};
/** 書きこまれた数。全角の数字と「,」も読む。数でなければ null */
const number = t => {
  const s = String(t)
    .replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[,，\s]/g, '');
  return /^\d+$/.test(s) ? +s : null;
};
/** 数を書きこむ画面。l = [{ t: 名前, v: いまの数, max: 上限 }]。やめるか、数でない物があれば null */
async function ask(p, title, l) {
  const v = await modal(
    p,
    title,
    l.map(o => ({ k: 'text', t: `${o.t} (0〜${fmt(o.max)})`, v: o.v })),
  );
  if (!v) return null;
  const n = v.map(number);
  if (!n.includes(null)) return n.map((x, i) => Math.min(x, l[i].max));
  tell(p, '§c数字だけで書いてください。');
  return null;
}

// ---- 強さ ----
/** レベルと装備を決める。fit = [レベル, 武器の段階, 武器の強化, 防具の段階, 防具の強化]
 *   points: spread=点を、職業に合わせて割りふる  left=割りふらずに残す  keep=いまのまま */
export function outfit(p, [lv, wT, wP, aT, aP], points = 'spread') {
  const d = P(p).d;
  Object.assign(d, { lv, exp: 0, wT, wP, aT, aP });
  if (points !== 'keep') {
    // ふつうに遊んだ人と同じ数。レベルのほかに、導師の教えで能力点3とスキル点1、星灯ごとにスキル点1がもらえる
    Object.assign(d, { st: { str: 0, vit: 0, dex: 0, int: 0 }, sk: {}, ap: 3 * lv, sp: lv + cleared(d) });
    if (points === 'spread') {
      spread(d);
      const at = k => d.sk[k] ?? 1;
      for (;;) {
        const k = learned(d)
          .filter(k => at(k) < SKILL_MAX)
          .sort((a, b) => at(a) - at(b))[0];
        if (!k || d.sp < at(k)) break;
        d.sp -= at(k);
        d.sk[k] = at(k) + 1;
      }
    }
  }
  refresh(p);
  syncXp(p);
  full(p);
  gearSync(p, true);
}
const look = (d, [lv, wT, wP, aT, aP]) => `Lv${lv}\n${weaponName(CLASSES[d.cls].weapon, wT, wP)}\n${armorName(aT, aP)}`;

// ---- 物語の地点 ----
const boss = k => BOSSES[LIGHTS[k].boss].name,
  R = DG.castle.R,
  /** 城の広間と、玉座の間のゲートの前 */
  HALL = { x: R[1].x, y: R[1].y0 + 1, z: R[1].z, yaw: 180 },
  THRONE = { x: R[4].x, y: R[4].y0 + 1, z: R[4].portal.z - 6, yaw: 0 },
  /** ボスの手前に来た人と、倒した人の強さ */
  FIT = {
    forest: [
      [7, 1, 3, 1, 3],
      [8, 1, 3, 1, 3],
    ],
    desert: [
      [13, 3, 4, 3, 3],
      [14, 3, 5, 3, 4],
    ],
    snow: [
      [19, 4, 4, 4, 3],
      [20, 4, 5, 4, 4],
    ],
    volcano: [
      [25, 5, 4, 5, 4],
      [26, 5, 6, 5, 5],
    ],
  };
/** 物語の順。main: 本編の段階  lit: 戻した星灯の数(LIGHT_IDS の順)  to: 立つ所  fit: 合わせる強さ
 *   dg: 立つ所が迷宮の中なら、その名前。ボスの手前まで、部屋を開けておく  home: 星灯が戻って、街へ帰ったところ
 *   again: 記録を消して、はじめからやり直す  run: 移ったあとにすること
 *  @type {{ t: string, i: string, main?: number, lit?: number, to?: any, fit?: any, dg?: string, home?: boolean, again?: boolean, run?: (p: any) => void }[]} */
export const POINTS = [
  { t: 'はじまりの祠\n記録を消して、はじめから', i: 'm_flame', again: true },
  { t: '長老に会う前\n街に着いたところ', i: 'm_town', main: STEP.ELDER, lit: 0, fit: [2, 1, 0, 1, 0] },
  { t: '導師に会う前\n導きの神殿', i: 'm_town', main: STEP.CLASS, lit: 0, fit: [2, 1, 0, 1, 0] },
  { t: 'ギルドに登録する前', i: 'm_town', main: STEP.GUILD, lit: 0, fit: [2, 1, 0, 1, 0] },
  { t: '灯火亭の夕飯の前', i: 'm_town', main: STEP.TABLE, lit: 0, fit: [2, 1, 0, 1, 0] },
  { t: '森へ向かう前\nはじめの星灯', i: 'm_town', main: STEP.FOREST, lit: 0, fit: [3, 1, 0, 1, 0] },
  ...LIGHT_IDS.flatMap((k, i) => [
    {
      t: `${boss(k)}の手前\n灯の泉`,
      i: 'light_off',
      main: i ? STEP.LIGHTS : STEP.FOREST,
      lit: i,
      to: placeOf('d_' + k),
      dg: k,
      fit: FIT[k][0],
    },
    {
      t: `${boss(k)} 討伐後\n${['鍛冶師に会う前', '残りは雪山と火山', '残りは火山', '長老に知らせる前'][i]}`,
      i: 'light_' + k,
      main: [STEP.SMITH, STEP.LIGHTS, STEP.LIGHTS, STEP.REPORT][i],
      lit: i + 1,
      home: true,
      fit: FIT[k][1],
    },
    ...(i
      ? []
      : [
          { t: '武器と防具を作る前', i: 'sword_2', main: STEP.FORGE, lit: 1, fit: FIT[k][1] },
          { t: '武器と防具を作ったあと\n残りの星灯へ', i: 'chest_2', main: STEP.LIGHTS, lit: 1, fit: [8, 2, 2, 2, 1] },
        ]),
  ]),
  { t: '光の橋がかかる前\n星わたりの岬', i: 'm_star', main: STEP.CAPE, lit: 4, to: 'cape', fit: [27, 5, 7, 5, 6] },
  { t: '常夜の城の門前\n橋をこえたところ', i: 'night', main: STEP.ZEPHYR, lit: 4, to: 'castle', fit: [27, 5, 7, 5, 6] },
  {
    t: `${BOSSES.boss_zephyr.name}の手前\n大広間`,
    i: 'night',
    main: STEP.ZEPHYR,
    lit: 4,
    to: HALL,
    dg: 'castle',
    fit: [28, 5, 8, 5, 7],
  },
  {
    t: `${BOSSES.boss_nox.name}の手前\n玉座の間のゲートの前`,
    i: 'night',
    main: STEP.NOX,
    lit: 4,
    to: THRONE,
    dg: 'castle',
    fit: [29, 5, 8, 5, 7],
  },
  {
    t: `${BOSSES.boss_nox.name} 討伐後\n結末の場面を見る`,
    i: 'm_star',
    main: STEP.NOX,
    lit: 4,
    to: THRONE,
    dg: 'castle',
    fit: [31, 5, 8, 5, 7],
    run: p => ending([p]),
  },
  { t: '夜明けの朝\n長老に会う前', i: 'm_star', main: STEP.DAWN, lit: 4, to: MD.dawn, fit: [31, 5, 8, 5, 7] },
  { t: '物語のあと\n自由に冒険する', i: 'm_star', main: STEP.FREE, lit: 4, fit: [31, 5, 8, 5, 7] },
];
const ones = l => Object.fromEntries(l.map(k => [k, 1]));
/** 物語の地点 o へ移る。本編の段階と世界の様子を、ふつうに遊んでそこまで来たときと同じにする。前へも戻れる。
 *  頼みごと・宝箱・星のかけら・持ち物は変えない。fit: 強さも合わせるか */
export function go(p, o, fit) {
  const r = P(p),
    d = r.d,
    w = WD(),
    lit = LIGHT_IDS.slice(0, o.lit),
    to = o.to ?? 'town',
    inCastle = o.dg === 'castle';
  Object.assign(d, {
    main: o.main,
    cnt: 0,
    clear: ones(lit),
    track: LIGHTS[o.dg] ? o.dg : null,
    heard: {},
    warps: [
      'town',
      'shrine',
      ...lit.flatMap(k => [k, 'd_' + k]),
      ...(LIGHTS[o.dg] ? [o.dg, 'd_' + o.dg] : []),
      ...(o.main > STEP.CAPE ? ['cape'] : []),
      ...(inCastle || o.main > STEP.NOX ? ['castle', 'd_castle'] : []),
    ],
    rest: o.dg ? 'd_' + o.dg : 'town',
    base: 'town',
  });
  d.flags.intro = 1;
  partWays(p);
  r.faded = null;
  for (const key in TRAVELERS) {
    delete d.flags['spirit_' + key];
    delete d.flags['heard_' + key];
  }
  if (o.traveler) d.flags['spirit_' + o.traveler] = 3;
  delete d.flags.end;
  if (o.main > STEP.NOX) d.flags.end = 1;
  if (fit) outfit(p, o.fit);
  r.find = null;
  r.arena = null;

  // ここからは、この世界にいるみんなに共通のこと
  w.lights = ones(lit);
  w.bridge = o.main > STEP.CAPE;
  w.dawn = o.main > STEP.NOX;
  for (const k in w.done) if (/^(back_|zephyr$|sword$)/.test(k)) delete w.done[k];
  if (o.main > STEP.ZEPHYR) w.done.zephyr = 1;
  if (o.main > STEP.DAWN) w.done.sword = 1;
  resetLife();
  resetChatter();
  if (o.home) stage(lit.at(-1));
  if (w.dawn) world.setTimeOfDay(23800); // 結末の場面が終わる時刻
  for (const k in DG) {
    reset(DG[k]);
    DG[k].cool = now() + 40; // 飛ぶまでの間は、まだボスの部屋にいることがある。そこで戦いを始めさせない
  }
  if (o.dg) openUp(DG[o.dg], o.main > STEP.ZEPHYR);
  wdirty();
  syncWorld(true);
  syncTown();
  saveAll(true);
  warpTo(p, typeof to === 'string' ? placeOf(to) : to, {
    then: () => {
      if (o.main === STEP.DAWN) gather(true);
      syncEntities(true);
      said(p, `「${o.t.replace('\n', '・')}」へ移った。`);
      if (o.run) later(20, () => p.isValid && o.run(p));
    },
  });
}
const points = p =>
  screen(p, () => ({
    title: '物語の地点',
    body: '選んだ地点の様子に、世界ごと変わります。前の地点へも戻れます。\n頼みごと、宝箱、星のかけら、持ち物は、そのままです。',
    buttons: POINTS.map(o => ({
      t: o.t,
      i: o.i,
      f: async () => {
        if (o.again) {
          if (!(await confirm(p, 'はじめから', '\nレベル、装備、持ち物、記録をすべて消します。\n', '消してはじめる')))
            return;
          restart(p);
          return 'end';
        }
        const spirit = o.dg && !o.run && (LIGHTS[o.dg]?.boss ?? (o.main === STEP.NOX ? 'boss_nox' : 'boss_zephyr'));
        const v = await menu(
          p,
          o.t.split('\n')[0],
          `強さも合わせると、次のようになります。\n\n§e${look(P(p).d, o.fit)}§r\n\n能力点とスキル点は、職業に合わせて割りふります。`,
          [
            { t: '強さも合わせて移る', i: 'm_status', v: 'fit' },
            { t: 'いまの強さのまま移る', i: 'm_warp', v: 'keep' },
            spirit && { t: '旅人の灯火を見る\n3回敗れた状態に合わせる', i: 'm_flame', v: 'traveler' },
            { t: 'やめる', i: 'm_exit', v: 'no' },
          ],
        );
        if (v === 'traveler' && spirit) {
          go(p, { ...o, traveler: spirit }, true);
          return 'end';
        }
        if (v !== 'fit' && v !== 'keep') return;
        go(p, o, v === 'fit');
        return 'end';
      },
    })),
  }));

// ---- 自由に決める ----
const power = async p => {
  const d = P(p).d,
    tiers = TIERS.map((_, i) => i).slice(1),
    v = await modal(p, '強さと装備', [
      { k: 'slider', t: 'レベル', min: 1, max: LV_MAX, v: d.lv },
      { k: 'pick', t: '武器', list: tiers.map(i => weaponName(CLASSES[d.cls].weapon, i, 0)), v: d.wT - 1 },
      { k: 'slider', t: '武器の強化', min: 0, max: PLUS_MAX, v: d.wP },
      { k: 'pick', t: '防具', list: tiers.map(i => armorName(i, 0)), v: d.aT - 1 },
      { k: 'slider', t: '防具の強化', min: 0, max: PLUS_MAX, v: d.aP },
      {
        k: 'pick',
        t: '能力点とスキル点',
        list: ['いまのまま変えない', 'レベルの分を、おまかせで割りふる', 'レベルの分を、割りふらずに残す'],
        v: 0,
      },
    ]);
  if (!v) return;
  const [lv, wT, wP, aT, aP, points] = v;
  outfit(p, [lv, wT + 1, wP, aT + 1, aP], ['keep', 'spread', 'left'][points]);
  save(p);
  said(p, `強さを決めた。§7 ${look(d, [lv, wT + 1, wP, aT + 1, aP]).replaceAll('\n', '・')}`);
};
const money = async p => {
  const d = P(p).d,
    n = await ask(p, 'お金と点', [
      { t: 'お金(G)', v: d.gold, max: 9999999 },
      { t: '能力点', v: d.ap, max: 999 },
      { t: 'スキル点', v: d.sp, max: 999 },
    ]);
  if (!n) return;
  [d.gold, d.ap, d.sp] = n;
  save(p);
  said(p, `お金を${fmt(d.gold)}G、能力点を${d.ap}、スキル点を${d.sp}にした。`);
};
const mats = p =>
  screen(p, () => {
    const d = P(p).d,
      set = async (t, ids, v) => {
        const n = await ask(p, t, [{ t: '数', v, max: 999 }]);
        if (!n) return;
        for (const k of ids) d.mats[k] = n[0];
        save(p);
        said(p, `${t}を${n[0]}個にした。`);
      };
    return {
      title: '素材',
      body: '数を決める素材を選びます。',
      buttons: [
        { t: 'すべての素材\nまとめて同じ数にする', i: 'm_bag', f: () => set('すべての素材', Object.keys(MATS), 99) },
        ...Object.keys(MATS).map(k => ({
          t: `${MATS[k].name}\nいまは${d.mats[k] ?? 0}個`,
          i: k,
          f: () => set(MATS[k].name, [k], d.mats[k] ?? 0),
        })),
      ],
    };
  });
const items = p =>
  screen(p, () => {
    const d = P(p).d,
      all = Object.keys(ACCS),
      has = d.accOwn.length;
    return {
      title: '道具と装飾品',
      body: '持ち物に入らない分は、手帳のあずかり箱に入ります。',
      buttons: [
        {
          t: `装飾品 ${has}/${all.length}\n${has < all.length ? 'すべて手に入れる' : 'すべて手放す'}`,
          i: 'a_power',
          f: () => {
            d.accOwn = has < all.length ? all : [];
            if (!d.accOwn.length) d.acc = [null, null];
            refresh(p);
            gearSync(p, true);
            save(p);
            said(
              p,
              d.accOwn.length
                ? '装飾品をすべて手に入れた。手帳の「装備・持ち物」で付けられる。'
                : '装飾品をすべて手放した。',
            );
          },
        },
        ...Object.keys(ITEMS).map(k => ({
          t: `${ITEMS[k].name}\nいまは${count(p, k)}個`,
          i: k,
          f: async () => {
            const n = await ask(p, ITEMS[k].name, [{ t: '数', v: count(p, k), max: 99 }]);
            if (!n) return;
            take(p, k, count(p, k));
            if (n[0]) give(p, k, n[0]);
            save(p);
          },
        })),
      ],
    };
  });
/** 頼みごと k を、終えたことにするか、まだ受けていないことにする。街の変わりようも合わせる */
const settle = (d, k, done) => {
  delete d.vis[k];
  if (done) {
    d.sub[k] = 'done';
    WD().done['gift_' + k] = 1;
  } else {
    delete d.sub[k];
    delete WD().done['gift_' + k];
  }
};
/** 頼みごと k を、次の段階へ進める。終えたあとは、はじめに戻る */
export function turnSub(p, k) {
  const d = P(p).d,
    s = SUBS[k],
    st = subState(d, k);
  if (st === 'ready') subFinish(p, k);
  else if (st === 'done') settle(d, k, false);
  else if (st !== 'active') d.sub[k] = 0;
  else if (s.type === 'mat') d.mats[s.mat] = Math.max(d.mats[s.mat] ?? 0, s.n);
  else if (s.type === 'book') for (const e in ENEMIES) d.book[e] ??= 1;
  else {
    d.sub[k] = s.n;
    if (s.type === 'visit') d.vis[k] = [...s.who];
  }
}
const subs = p =>
  screen(p, () => {
    const d = P(p).d,
      /** 変えたことを、街と画面に合わせる */
      sync = f => () => {
        f();
        wdirty();
        save(p);
        syncTown();
        syncEntities();
      },
      each = done =>
        sync(() => {
          for (const k in SUBS) settle(d, k, done);
        }),
      NOW = { hidden: 'まだ頼まれない', open: 'まだ', active: '引き受けた', ready: '目標を達成', done: '終えた' };
    return {
      title: '頼みごと',
      body: '選ぶたびに、引き受ける、目標を達成する、終える、はじめに戻る、の順に変わります。',
      buttons: [
        { t: 'すべて終える\nお礼はもらわない', i: 'm_quest', f: each(true) },
        { t: 'すべて、まだにする', i: 'm_exit', f: each(false) },
        ...Object.keys(SUBS).map(k => ({
          t: `${SUBS[k].name}\n${NOW[subState(d, k)]}`,
          i: 'm_talk',
          f: sync(() => turnSub(p, k)),
        })),
      ],
    };
  });
const finds = p =>
  screen(p, () => {
    const d = P(p).d;
    return {
      title: '星のかけらと宝箱',
      body: '宝箱を閉じると、もう一度開けられます。',
      buttons: [
        {
          t: `星のかけら\n${d.stars.length}/${MD.stars.length}個 見つけた`,
          i: 'm_star',
          f: async () => {
            const v = await modal(p, '星のかけら', [
              { k: 'slider', t: '見つけた数', min: 0, max: MD.stars.length, v: d.stars.length },
            ]);
            if (!v) return;
            d.stars = MD.stars.map((_, i) => i).slice(0, v[0]);
            d.starR = Math.min(d.starR, STAR_REWARDS.filter(s => s.n <= v[0]).length);
            save(p);
            syncEntities();
          },
        },
        {
          t: `宝箱\n${d.chests.length}/${MD.chests.length}個 開けた`,
          i: 'm_bag',
          f: () => {
            d.chests = [];
            save(p);
            syncEntities();
            said(p, 'すべての宝箱を閉じた。');
          },
        },
      ],
    };
  });
const fight = p =>
  screen(p, () => {
    const r = P(p),
      o = (r.debug ??= {}),
      turn = (k, t, i, f) => ({
        t: `${t}\nいまは「${o[k] ? '入' : '切'}」`,
        i,
        f: () => {
          o[k] = !o[k];
          f?.();
        },
      }),
      near = [...foes.values()].filter(f => alive(f) && d3(f.e.location, p.location) < 48),
      l = near.some(f => f.boss) ? near.filter(f => f.boss) : near;
    return {
      title: '戦いを楽にする',
      body: 'ワールドを開き直すと、「切」に戻ります。',
      buttons: [
        turn('safe', '傷つかない', 'm_flame'),
        turn('strong', '一撃で倒す', 'm_sword', () => refresh(p)),
        turn('free', 'スキルを使い放題', 'm_status'),
        l.length && {
          t: '相手の体力を決める\nボスがいれば、ボスだけ',
          i: 'm_book',
          f: async () => {
            const v = await modal(p, '相手の体力', [
              { k: 'slider', t: '残りの体力(%)', min: 1, max: 100, v: Math.max(1, Math.round(foeR(l[0]) * 100)) },
            ]);
            if (v) for (const f of l) if (alive(f)) setFoeR(f, v[0] / 100);
          },
        },
        { t: 'HPとMPを全回復', i: 'potion_l', f: () => full(p) },
        {
          t: `灯火モード\nいまは「${r.d.flags.frail ? '入' : '切'}」`,
          i: 'm_flame',
          f: () => {
            if (r.d.flags.frail) delete r.d.flags.frail;
            else r.d.flags.frail = 1;
            refresh(p);
            full(p);
            hudSet(p, false);
            save(p);
          },
        },
      ],
    };
  });
const places = p =>
  screen(p, () => ({
    title: '好きな場所へ飛ぶ',
    body: '本編の段階は変わりません。',
    buttons: [
      {
        t: 'すべての星門を記録する',
        i: 'm_star',
        f: () => {
          P(p).d.warps = [...ORDER];
          save(p);
          syncEntities();
          said(p, 'すべての星門を記録した。');
        },
      },
      ...ORDER.map(k => ({
        t: placeOf(k).name,
        i: 'm_warp',
        f: () => {
          warpTo(p, placeOf(k));
          return 'end';
        },
      })),
    ],
  }));
const hours = p =>
  screen(p, () => ({
    title: '街の時',
    body: `いまは §e${PHASES[phase()].name}§r。`,
    buttons: PHASES.map((h, i) => ({
      t: `${h.name}にする`,
      i: 'm_bed',
      f: () => {
        gather(false);
        pass(i);
      },
    })),
  }));
/** 職業を選び直す。能力点とスキル点は、新しい職業に合わせて割りふり直す */
const change = async (p, text) => {
  const d = P(p).d,
    c = await pickClass(p, text, d.cls ?? 'none');
  if (!CLASSES[c]) return false;
  respec(d);
  setClass(p, c);
  outfit(p, [d.lv, d.wT, d.wP, d.aT, d.aP]);
  save(p);
  return true;
};
export async function openDebug(p) {
  // 職業がないと、強さも持ち物も決められない
  if (!P(p).d.cls && !(await change(p, 'デバッグを始める前に、職業を選びます。'))) return;
  return screen(p, () => {
    const d = P(p).d,
      w = WD();
    return {
      title: 'デバッグ',
      body: `§7確認用のワールドにだけある画面です。§r\n\n本編: §e${main(d).title}§r\n星灯: ${cleared(d)}/4  光の橋: ${w.bridge ? 'あり' : 'なし'}  夜明け: ${w.dawn ? 'あと' : '前'}`,
      buttons: [
        { t: '物語の地点へ移る', i: 'm_quest', f: () => points(p) },
        { t: 'お金と点', i: 'coin', f: () => money(p) },
        { t: '強さと装備', i: 'm_status', f: () => power(p) },
        { t: '素材', i: 'fang', f: () => mats(p) },
        { t: '道具と装飾品', i: 'm_bag', f: () => items(p) },
        { t: '戦いを楽にする', i: 'm_sword', f: () => fight(p) },
        { t: '好きな場所へ飛ぶ', i: 'm_warp', f: () => places(p) },
        { t: '頼みごと', i: 'm_talk', f: () => subs(p) },
        { t: '星のかけらと宝箱', i: 'm_star', f: () => finds(p) },
        { t: '街の時', i: 'm_bed', f: () => hours(p) },
        { t: '自動プレイ観戦', i: 'm_map', f: () => replayMenu(p) },
        { t: takingPhoto() ? '撮影を終える' : '撮影モード', i: 'm_map', f: () => photoMenu(p) },
        {
          t: '職業を変える',
          i: 'cls_' + d.cls,
          f: async () => {
            await change(p, `今の職業は${CLASSES[d.cls].name}です。\n能力点とスキル点は、割りふり直します。`);
          },
        },
      ],
    };
  });
}
/** 「入」にしたことを、効かせ続ける */
function tick() {
  for (const p of players()) {
    const r = P(p),
      o = r.debug ?? {};
    // 手帳は職業を選ぶともらえるが、はじめから飛べるように、先に渡しておく
    if (!r.d.cls) {
      if (r.d.flags.intro && !r.scene) giveBook(p);
      continue;
    }
    if (o.safe) {
      r.invul = Math.max(r.invul, now() + 40);
      r.poison = null;
    }
    // 能力値は、装備やレベルが変わるたびに作り直される
    if (o.strong && !S(p).strong) Object.assign(S(p), { atk: S(p).atk * 100, strong: true });
    if (o.free) {
      r.d.mp = S(p).maxMp;
      r.cd = {};
    }
  }
}
/** 手帳にボタンを足して、動かし始める */
export function start() {
  installPhotos();
  installReplay();
  extra.push(p => ({ t: 'デバッグ', i: 'm_gear', f: () => openDebug(p) }));
  every(10, tick, 'debug');
}

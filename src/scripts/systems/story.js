// 物語の場面: はじまり・星灯の復活・光の橋・夜明け
import {
  world,
  system,
  BlockPermutation,
  GameMode,
  InputPermissionCategory,
  HudVisibility,
  HudElement,
} from '@minecraft/server';
import MD from '../data/mapdata.js';
import { LIGHTS, LIGHT_IDS, TIMES, NIGHT, SUNRISE, MORNING, DUNGEONS } from '../data/world.js';
import { STEP, RELIC } from '../data/quests.js';
import { P, WD, wdirty, dirty, save, saveAll } from '../core/store.js';
import { reward, full } from '../core/stats.js';
import { dim, now, players, d3, hd, up, later, safe, script, loaded, rnd } from '../core/util.js';
import { banner, footer, solo, tell } from '../core/screen.js';
import { fx, snd, psnd } from '../core/fx.js';
import { advance, cleared, main, reachCheck } from './quest.js';
import { placeLamp, placeExit, DG } from './dungeon.js';
import { warpTo, fade, setRest, register } from './warp.js';
import { shake } from './skills.js';
import { syncEntities } from './entities.js';
import { mark } from './town.js';
import { gather, stage } from './life.js';
import { TRAVELERS } from '../data/travelers.js';
import { withZephyr } from './travelers.js';
import G from '../data/glyph.js';
export const HIDE = [HudElement.Health, HudElement.Hunger, HudElement.Armor];
export const hudSet = (p, all) =>
  safe(() => {
    if (all) p.onScreenDisplay.hideAllExcept([HudElement.TouchControls]);
    else {
      p.onScreenDisplay.resetHudElementsVisibility();
      p.onScreenDisplay.setHudVisibility(HudVisibility.Hide, P(p).d.opt.hud && P(p).d.cls ? HIDE : HIDE.slice(1));
    }
  });
export function scene(p, on) {
  const r = P(p);
  r.scene = on;
  r.skip = false;
  for (const c of [InputPermissionCategory.Movement, InputPermissionCategory.Camera])
    safe(() => p.inputPermissions.setPermissionCategory(c, !on));
  hudSet(p, on);
  if (on) r.invul = now() + 2400;
  else {
    r.invul = now() + 40;
    safe(() => p.camera.clear());
  }
}
const T = (p, t, s, stay = 50) => banner(p, t, s, stay, 14, 14);
/** 場面を進める。ジャンプで飛ばせる。list は [大きい文字, 小さい文字(なければ空), 長さ] の並び。
 *  大きい文字は、1行に TITLE 字まで(core/ruby.js)。長い文は、切りのよい所に改行を入れる */
function* lines(p, list) {
  const r = P(p);
  for (const [t, s, w = 74] of list) {
    if (r.skip) return;
    if (s) T(p, t, s, w - 26);
    else {
      yield 8; // 前の見出しが消えきるまで
      solo(p, t, w - 26, 14, 14);
    }
    for (let i = 0; i < w && !r.skip; i += 4) yield 4;
  }
}
export function intro(p) {
  const r = P(p);
  scene(p, true);
  p.teleport(MD.start, { rotation: { x: 0, y: 180 } });
  safe(() =>
    p.camera.fade({
      fadeColor: { red: 0, green: 0, blue: 0 },
      fadeTime: { fadeInTime: 0, holdTime: 10, fadeOutTime: 3 },
    }),
  );
  script(
    (function* () {
      yield 30;
      footer(p, '§8ジャンプでとばす');
      yield* lines(p, [
        ['§7{星灯}が、奪われた。', '', 104],
        ['§e小さな{灯}だけが\n残っていた。', '', 104],
      ]);
      safe(() =>
        p.camera.fade({
          fadeColor: { red: 0, green: 0, blue: 0 },
          fadeTime: { fadeInTime: 0, holdTime: 0.2, fadeOutTime: 2 },
        }),
      );
      T(p, '§6星灯のアステリア', '§e― 夜明けを取り戻す物語 ―', 70);
      psnd(p, 'beacon.activate', 0.8, 0.8);
      yield 60;
      scene(p, false);
      r.d.flags.intro = 1;
      save(p);
      r.hint = null;
      yield 20;
      tell(p, `§e${G.quest} 光る精霊に近づいて、話しかけよう。\n§7(精霊を長押し、右クリック、または攻撃)`);
    })(),
    () => p.isValid,
    'intro',
  );
}
// ---- 街の星台と時刻 ----
export const lightCount = () => LIGHT_IDS.filter(k => WD().lights[k]).length;
const DAWN = -1;
let tm = null; // いま合わせてある空の時刻。夜が明けたあとは DAWN
/** 夜が明けるまでの空の時刻。光の橋を渡るにつれて夜が深くなり、城では日の気配が消える */
const skyTime = () => {
  const t = TIMES[lightCount()],
    [z0] = MD.bridge.steps[0],
    [z1] = MD.bridge.steps.at(-1),
    far = Math.max(0, ...players().map(p => (z0 - p.location.z) / (z0 - z1)));
  return Math.round(t + (NIGHT - t) * Math.min(1, far));
};
/** 空の明るさを、物語の進み具合に合わせる */
export function syncSky(force) {
  if (WD().dawn) {
    if (tm === DAWN) return;
    tm = DAWN;
    world.gameRules.doDayLightCycle = true;
    return;
  }
  const t = skyTime();
  if (!force && t === tm && Math.abs(world.getTimeOfDay() - t) < 60) return;
  tm = t;
  world.gameRules.doDayLightCycle = false;
  world.setAbsoluteTime(t); // setTimeOfDay で時刻を戻すと、日付が1日進み、月の形が変わってしまう
}
export function syncWorld(force) {
  const w = WD();
  syncSky(force);
  for (const k of LIGHT_IDS) {
    const b = MD.beacons[k];
    if (!loaded(b)) continue;
    const e = dim().getBlock(b);
    if (!e) continue;
    const id = `minecraft:${w.lights[k] ? b.glass : 'gray'}_stained_glass`;
    if (e.typeId !== id) e.setType(id);
    if (w.lights[k]) {
      const a = e.above(1);
      if (a?.isAir) safe(() => a.setType('minecraft:light_block_15'));
      if (players().some(p => d3(p.location, b) < 48)) {
        fx.beam(
          { x: b.x + 0.5, y: b.y + 1, z: b.z + 0.5 },
          { forest: 'green', desert: 'gold', snow: 'cyan', volcano: 'red' }[k],
          8,
          0.7,
          2.2,
        );
      }
    }
  }
  syncBridge();
}
// ---- 光の橋 ----
const cells = MD.bridge.steps.map(([z, S]) => ({ z, y: Math.ceil(S / 2) - 1, top: S % 2 === 0 }));
let bp = null;
const SOFT =
  /litter|leaves|_grass$|fern|flower|petals|tulip|poppy|dandelion|daisy|orchid|allium|bluet|lily|lilac|peony|rose|bush|sapling|(red|brown)_mushroom$|snow_layer|carpet|vine|hanging_roots/;
/* 地面ではなく、上にのっているだけのもの */ const row = c => {
  const l = { x: MD.bridge.x, y: c.y, z: c.z };
  if (!loaded(l)) return false;
  bp ??= [false, true].map(t => BlockPermutation.resolve('aster:bridge', { 'aster:top': t }));
  let n = false;
  for (let x = -MD.bridge.w; x <= MD.bridge.w; x++) {
    const b = dim().getBlock({ x: MD.bridge.x + x, y: c.y, z: c.z });
    if (b && b.typeId !== 'aster:bridge' && (b.isAir || b.isLiquid || SOFT.test(b.typeId))) {
      b.setPermutation(bp[c.top ? 1 : 0]);
      n = true;
    }
    if (b) for (const u of [b.above(1), b.above(2)]) if (u && SOFT.test(u.typeId)) u.setType('minecraft:air');
  }
  return n;
};
/** はじめからやり直した世界に残っている、橋のマスを消す */
const clearRow = c => {
  if (!loaded({ x: MD.bridge.x, y: c.y, z: c.z })) return;
  for (let x = -MD.bridge.w; x <= MD.bridge.w; x++) {
    const b = dim().getBlock({ x: MD.bridge.x + x, y: c.y, z: c.z });
    if (b?.typeId === 'aster:bridge') b.setType('minecraft:air');
  }
};
/** 橋のマスを、かかっているかどうかに合わせる。遠くて読み込まれていないマスは、近づいたときに変える */
export function syncBridge() {
  if (!players().some(p => Math.abs(p.location.x) < 60 && p.location.z < -170 && p.location.z > -350)) return;
  for (const c of cells) (WD().bridge ? row : clearRow)(c);
}
export function bridgeScene(p) {
  const w = WD(),
    at = STEP.CAPE;
  if (w.bridge) {
    advance(p, at);
    register(p, 'cape');
    return;
  }
  w.bridge = true;
  wdirty();
  saveAll();
  const ps = players().filter(q => d3(q.location, MD.cape) < 40);
  for (const q of ps) {
    scene(q, true);
    T(q, '§6光の橋', '§e四つの光が、城へと伸びていく', 60);
    safe(() =>
      q.camera.setCamera('minecraft:free', {
        location: { x: 26, y: 88, z: -212 },
        facingLocation: { x: 0, y: 84, z: -262 },
        easeOptions: { easeTime: 1.6, easeType: /** @type {any} */ ('InOutSine') },
      }),
    );
  }
  script(
    (function* () {
      yield 20;
      for (const [i, k] of LIGHT_IDS.entries()) {
        fx.beam({ x: -6 + i * 4, y: MD.cape.y, z: MD.cape.z + 3 }, ['green', 'gold', 'cyan', 'red'][i], 14, 0.9, 2.4);
        snd('beacon.activate', MD.cape, 1, 0.9 + i * 0.15);
        yield 12;
      }
      for (const [i, c] of cells.entries()) {
        row(c);
        if (i % 3 === 0) {
          fx.burst('rise', { x: 0.5, y: c.y + 1, z: c.z + 0.5 }, 'white', 10, 2);
          snd('chime.amethyst_block', { x: 0, y: c.y, z: c.z }, 1, 0.7 + i / 80);
        }
        yield 1;
      }
      yield 20;
      for (const q of ps)
        if (q.isValid) {
          scene(q, false);
          if (main(P(q).d).type === 'reach') advance(q, at);
          register(q, 'cape');
        }
    })(),
    () => true,
    'bridge',
  );
}
// ---- 星灯の復活 ----
const LINES = {
  forest: ['……聞コエル。森ノ歌ダ。', 'オマエモ……歌ッテクレタノカ。ありがとう、小さな灯守よ。'],
  desert: [
    '……そなたの灯に、わが都の朝が見えた。黄金の屋根が、どこまでも……。',
    '見事な灯だ。ゆけ、灯守よ。砂はもう、そなたの道をふさがぬ。',
  ],
  snow: ['……アタタカイ。もう、寒くない……。', 'ユキを……ふもとの、あの子を頼む……。'],
  volcano: ['長イ……夢ヲ見テイタ。', '……そうだ。わが炎は、凍えた者を暖めるためにあったのだ。'],
};
const MATR = {
  forest: [
    ['wood', 4],
    ['fang', 4],
  ],
  desert: [
    ['sandgem', 4],
    ['shell', 4],
  ],
  snow: [
    ['icecore', 4],
    ['fur', 4],
  ],
  volcano: [
    ['ember', 4],
    ['scale', 4],
  ],
};
export function onBossDown(D, i, f, l, ps) {
  const k = D.k;
  if (k !== 'castle') {
    for (const p of ps) {
      for (const t of LINES[k]) tell(p, `§5${f.def.name}§f「${t.replace('\n', '')}」`);
      reward(p, { mats: MATR[k] }, '守り手の素材');
    }
    const again = ps.filter(p => P(p).d.clear[k]).length;
    later(30, () => placeLamp(D, l, again > 0 && again === ps.length));
    /* 灯をとり戻し済みの人は星灯に触れても先へ進まないので、出口も出す */ if (D.rematch || again)
      later(60, () => placeExit(D, { ...l, z: l.z + 5 }));
    return;
  }
  if (i === 4) {
    for (const p of ps) {
      tell(p, '§5ゼフィル§f「……強いな。あの夜の私より、ずっと。」');
      later(
        50,
        () =>
          p.isValid &&
          tell(
            p,
            '§5ゼフィル§f「ノクスはこの上だ。消された灯籠は、四つともつけ直せ。\n闇をまとった奴には、刃もろくに通らぬ。」',
          ),
      );
      later(110, () => {
        if (!p.isValid) return;
        tell(p, '§5ゼフィル§f「……セイランに、伝えてくれ。\n私も、覚えていた。約束を守れず、すまなかったと。」');
        reward(p, RELIC, 'ゼフィルの遺品');
        advance(p, STEP.ZEPHYR);
        mark('zephyr');
      });
    }
    return;
  }
  if (D.rematch) {
    for (const p of ps) reward(p, { mats: [['night', 5]] }, '追憶の報酬');
    placeExit(D, { ...l, z: l.z + 6 }, MD.warps.town);
    return;
  }
  later(30, () => ending(ps.filter(p => p.isValid)));
  later(
    200,
    () => D.beaten[i] && placeExit(D, { ...l, z: l.z + 6 }, MD.warps.town),
  ); /* 結末に加わらなかった仲間が、あとから来ても出られるように */
}
export function lampTouched(D, p, l) {
  const k = D.k,
    d = P(p).d,
    L = LIGHTS[k],
    w = WD();
  if (d.clear[k]) {
    footer(p, `§7${L.name}は、今もあたたかい`);
    P(p).silent = now() + 30;
    placeExit(D, { ...l, z: l.z + 5 });
    return;
  }
  d.clear[k] = 1;
  if (d.track === k) d.track = null;
  dirty(p);
  const first = !w.lights[k];
  if (first) {
    w.lights[k] = 1;
    wdirty();
    stage(k);
  }
  const c = { forest: 'green', desert: 'gold', snow: 'cyan', volcano: 'red' }[k];
  fx.beam(l, c, 16, 2, 2.4);
  fx.wave(l, 14, c, 1);
  fx.burst('rise', up(l, 0.5), c, 40, 1.6);
  snd('random.totem', l, 0.8, 1);
  shake(l, 0.3, 0.5);
  full(p);
  T(p, `${L.color}${L.name}`, '§f手のひらに、灯がともる', 60);
  tell(p, `§6${G.star} ${L.name}を取り戻した! §7(${cleared(d)} / 4)`);
  reward(p, { sp: 1 }, '灯の力');
  register(p, 'd_' + k);
  if (first) {
    syncWorld(true);
    for (const q of players()) if (q.id !== p.id) tell(q, `§6${G.star} ${L.name}が空に戻った!`);
    later(70, () => {
      for (const q of players()) tell(q, '§7東の空が、ほんの少し白んだ。');
    });
  }
  reachCheck(p);
  save(p);
  later(50, () => placeExit(D, { ...l, z: l.z + 5 }));
}
// ---- 夜明け ----
/** 朝日を見る間は、塔の上に浮かべる。もとの遊び方は控えておく */
function lift(p) {
  const m = p.getGameMode();
  P(p).mode = m === GameMode.Spectator ? GameMode.Adventure : m;
  p.setGameMode(GameMode.Spectator);
}
/** 塔の上から下ろした人を、もとの遊び方に戻す。見ている途中でゲームを閉じた人は、次に入ったときに戻す(player.js の join) */
export function land(p) {
  const r = P(p);
  delete r.d.flags.aloft;
  p.setGameMode(r.mode ?? GameMode.Adventure);
  dirty(p);
}
/** 結末。ps は、いっしょにノクスを倒した人 */
export function ending(ps) {
  /** いま、この世界にいる人だけに、1人ずつする。だれかで例外が起きても、ほかの人を塔の上に残さない */
  const each = f => ps.forEach((p, i) => p.isValid && safe(() => f(p, i), 'ending'));
  for (const p of ps) {
    const d = P(p).d;
    d.flags.end = 1;
    d.flags.aloft = 1;
    if (cleared(d) === 4 && d.main >= STEP.FOREST && d.main < STEP.NOX) d.main = STEP.NOX;
    save(p);
  }
  const w = WD();
  if (!w.dawn) {
    w.dawn = true;
    wdirty();
    saveAll();
  }
  tm = DAWN;
  world.gameRules.doDayLightCycle = false;
  for (const p of ps) {
    scene(p, true);
    P(p).track = null;
    P(p).forceTrack = 'ending';
    safe(() =>
      p.camera.fade({
        fadeColor: { red: 1, green: 0.96, blue: 0.86 },
        fadeTime: { fadeInTime: 2.5, holdTime: 2, fadeOutTime: 3 },
      }),
    );
  }
  script(
    (function* () {
      yield 26; // ノクスを倒したときの「レベルアップ!」が、消えきるまで。残っていると、その小さい文字もいっしょに出る
      each(p => solo(p, '§f夜が明ける', 54, 14, 14));
      yield 28; // 画面が、すっかり白くなるまで
      each(lift);
      yield 6;
      world.setTimeOfDay(SUNRISE);
      each((p, i) => {
        const { at, yaw, pitch } = MD.sunrise;
        p.teleport(at[i % at.length], { rotation: { x: pitch, y: yaw } });
        setRest(p, 'town', true);
      });
      yield 60;
      const go = system.runInterval(
        () =>
          safe(() => {
            const t = world.getTimeOfDay();
            world.setTimeOfDay((t + 4) % 24000);
          }),
        2,
      );
      each(p =>
        script(
          lines(p, [
            ['§e明るい線が、\nすっと伸びた。', '', 120],
            ['§e窓を開ける音が、\nひとつ、またひとつ。', '', 120],
            // 同時に見ている仲間と、鐘を鳴らす時刻と街に戻る時刻を合わせる
            ...(withZephyr(P(p).d)
              ? [
                  ['§e何十年ぶりかの、\n朝の鐘だ。', '', 72],
                  ['§bゼフィル', '§f' + TRAVELERS.boss_nox.last, 80],
                  ['§6星灯のアステリア', '§e― 夜明け ―', 144],
                ]
              : [
                  ['§e何十年ぶりかの、\n朝の鐘だ。', '', 120],
                  ['§6星灯のアステリア', '§e― 夜明け ―', 176],
                ]),
          ]),
          () => p.isValid,
          'end',
        ),
      );
      for (let i = 0; i < 560; i += 10) {
        // 白い画面が晴れたら、見まわせるようにする。動けるようにはしない。上へ行くジャンプが、場面を飛ばすジャンプとぶつかるため
        if (i === 30) each(p => p.inputPermissions.setPermissionCategory(InputPermissionCategory.Camera, true));
        // 「何十年ぶりかの、朝の鐘だ。」
        if (i >= 260 && i <= 470 && (i - 260) % 70 === 0) each(p => P(p).skip || psnd(p, 'block.bell.hit', 0.8, 0.72));
        yield 10;
        if (ps.every(p => !p.isValid || P(p).skip)) break;
      }
      system.clearRun(go);
      // 街の広場では、東門の上に日が出てくるところ
      world.setTimeOfDay(MORNING);
      world.gameRules.doDayLightCycle = true;
      each(p => fade(p, 0.6, 1.4, 1.2));
      yield 14;
      gather(true);
      yield 4;
      each((p, i) => {
        const { x, y, z, yaw } = MD.dawn;
        p.teleport({ x, y, z: z + [0, 1, -1][i % 3] }, { rotation: { x: -4, y: yaw } });
        land(p);
        scene(p, false);
        P(p).forceTrack = null;
        full(p);
        advance(p, STEP.NOX);
        save(p);
      });
    })(),
    () => true,
    'ending',
  );
}

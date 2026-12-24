// 物語の場面: はじまり・星灯の復活・光の橋・夜明け
import { world, system, BlockPermutation, InputPermissionCategory, HudVisibility, HudElement } from '@minecraft/server';
import MD from '../data/mapdata.js';
import { LIGHTS, LIGHT_IDS, TIMES, DUNGEONS } from '../data/world.js';
import { STEP } from '../data/quests.js';
import { P, WD, wdirty, dirty, save, saveAll } from '../core/store.js';
import { reward, full } from '../core/stats.js';
import { dim, now, players, d3, hd, up, later, safe, script, loaded, rnd } from '../core/util.js';
import { banner } from '../core/screen.js';
import { fx, snd, psnd } from '../core/fx.js';
import { advance, cleared, main } from './quest.js';
import { placeLamp, placeExit, DG } from './dungeon.js';
import { warpTo, fade, setRest, register } from './warp.js';
import { shake } from './skills.js';
import { syncEntities } from './entities.js';
import { pages } from '../core/ui.js';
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
/** 場面を進める。ジャンプで飛ばせる */
function* lines(p, list) {
  const r = P(p);
  for (const [t, s, w = 74] of list) {
    if (r.skip) return;
    T(p, t, s, w - 26);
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
      p.onScreenDisplay.setActionBar('§8ジャンプでとばす');
      yield* lines(p, [
        ['§7夜明けが、消えた', '§7星を喰らう者が、四つの灯を奪ったから。', 110],
        ['§7それでも、まだ――', '§e小さな灯が、ひとつだけ残っていた。', 110],
      ]);
      safe(() =>
        p.camera.fade({
          fadeColor: { red: 0, green: 0, blue: 0 },
          fadeTime: { fadeInTime: 0, holdTime: 0.2, fadeOutTime: 2 },
        }),
      );
      T(p, '§6星灯のアステリア', '§e― 夜明けを取りもどす物語 ―', 70);
      psnd(p, 'beacon.activate', 0.8, 0.8);
      yield 60;
      scene(p, false);
      r.d.flags.intro = 1;
      save(p);
      r.hint = null;
      yield 20;
      p.sendMessage(`§e${G.quest} 光る精霊のそばへ行き、話しかけてみよう。\n§7(精霊を長押し/右クリック、または攻撃)`);
    })(),
    () => p.isValid,
    'intro',
  );
}
// ---- 街の星台と時刻 ----
export const lightCount = () => LIGHT_IDS.filter(k => WD().lights[k]).length;
let tm = -1;
export function syncWorld(force) {
  const w = WD(),
    n = lightCount();
  if (w.dawn) {
    if (tm !== 99) {
      tm = 99;
      world.gameRules.doDayLightCycle = true;
    }
  } else {
    const t = TIMES[n];
    if (force || tm !== n || Math.abs(world.getTimeOfDay() - t) > 60) {
      tm = n;
      world.gameRules.doDayLightCycle = false;
      world.setTimeOfDay(t);
    }
  }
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
  if (w.bridge) syncBridge();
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
export function syncBridge() {
  if (!players().some(p => Math.abs(p.location.x) < 60 && p.location.z < -170 && p.location.z > -350)) return;
  for (const c of cells) row(c);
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
    T(q, '§6光の橋', '§e星灯の光が、空へのびていく――', 60);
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
  forest: ['……アア……ソウカ……。', 'モリノ……コエガ……キコエル……。\nアリガトウ……チイサナ、トモリビト……。'],
  desert: ['見事なり……。\nそなたの灯に、わが砂の都の朝を見た。', 'ゆけ、灯守よ。\n砂はもう、そなたの道をさまたげぬ。'],
  snow: ['……アタタカイ……。\nワタシハ……ズット、サムカッタノダ……。', 'ユキヲ……フモトノ、アノ子ヲ……タノム……。'],
  volcano: [
    '……グ……ナガイ、ユメヲ……ミテイタ……。',
    'ホノオハ……モトハ、ダレカヲ……アタタメルモノ……。\nオマエガ……オモイダサセテクレタ……。',
  ],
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
      for (const t of LINES[k]) p.sendMessage(`§5${f.def.name}§f「${t.replace('\n', '')}」`);
      reward(p, { mats: MATR[k] }, 'ボスの素材');
    }
    const again = ps.filter(p => P(p).d.clear[k]).length;
    later(30, () => placeLamp(D, l, again > 0 && again === ps.length));
    /* 灯をとり戻し済みの人は星灯に触れても先へ進まないので、出口も出す */ if (D.rematch || again)
      later(60, () => placeExit(D, { ...l, z: l.z + 5 }));
    return;
  }
  if (i === 4) {
    for (const p of ps) {
      p.sendMessage('§5ゼフィル§f「……強いな。お前の灯は、昔の私よりも……ずっと。」');
      later(
        50,
        () =>
          p.isValid &&
          p.sendMessage(
            '§5ゼフィル§f「ノクスは、この上だ。広間の灯籠を……消させるな。\n闇の中の奴には、刃が届かない。」',
          ),
      );
      later(110, () => {
        if (!p.isValid) return;
        p.sendMessage('§5ゼフィル§f「……セイランに、伝えてくれ。\n約束を守れず、すまなかった……と。」');
        reward(
          p,
          {
            items: [
              ['potion_l', 2],
              ['ether_m', 2],
            ],
            mats: [['night', 4]],
          },
          'ゼフィルの遺品',
        );
        advance(p, STEP.ZEPHYR);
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
    p.onScreenDisplay.setActionBar(`§7${L.name}は、あたたかく光っている`);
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
  }
  const c = { forest: 'green', desert: 'gold', snow: 'cyan', volcano: 'red' }[k];
  fx.beam(l, c, 16, 2, 2.4);
  fx.wave(l, 14, c, 1);
  fx.burst('rise', up(l, 0.5), c, 40, 1.6);
  snd('random.totem', l, 0.8, 1);
  shake(l, 0.3, 0.5);
  full(p);
  T(p, `${L.color}${L.name}`, '§f灯がもどった!', 60);
  p.sendMessage(`§6${G.star} ${L.name} をとり戻した! §7(${cleared(d)} / 4)`);
  reward(p, { sp: 1 }, '灯の力');
  register(p, 'd_' + k);
  if (first) {
    syncWorld(true);
    for (const q of players()) if (q.id !== p.id) q.sendMessage(`§6${G.star} ${L.name} が空にもどった!`);
    later(70, () => {
      for (const q of players()) q.sendMessage('§7空が、すこし明るくなった気がする……。');
    });
  }
  if (cleared(d) === 4) advance(p, STEP.LIGHTS);
  save(p);
  later(50, () => placeExit(D, { ...l, z: l.z + 5 }));
}
// ---- 夜明け ----
export function ending(ps) {
  for (const p of ps) {
    const d = P(p).d;
    d.flags.end = 1;
    if (d.main > STEP.LIGHTS && d.main < STEP.NOX) d.main = STEP.NOX;
    save(p);
  }
  const w = WD();
  if (!w.dawn) {
    w.dawn = true;
    wdirty();
    saveAll();
  }
  tm = 99;
  world.gameRules.doDayLightCycle = false;
  for (const p of ps) {
    scene(p, true);
    P(p).track = null;
    P(p).forceTrack = 'ending';
    T(p, '§f夜が、ほどけていく', '§f……長い、長い夜だった。', 60);
    safe(() =>
      p.camera.fade({
        fadeColor: { red: 1, green: 0.96, blue: 0.86 },
        fadeTime: { fadeInTime: 2.5, holdTime: 2, fadeOutTime: 3 },
      }),
    );
  }
  script(
    (function* () {
      yield 60;
      world.setTimeOfDay(22600);
      for (const p of ps)
        if (p.isValid) {
          p.teleport({ x: 0.5, y: MD.cape.y, z: MD.cape.z + 8 }, { rotation: { x: -6, y: -90 } });
          setRest(p, 'town', true);
        }
      yield 60;
      const go = system.runInterval(
        () =>
          safe(() => {
            const t = world.getTimeOfDay();
            world.setTimeOfDay((t + 9) % 24000);
          }),
        2,
      );
      for (const p of ps)
        if (p.isValid)
          script(
            lines(p, [
              ['§e光が、のぼってくる', '§e海のむこうから、金色の光が。', 105],
              ['§eだれもが空を見あげ', '§eだれもが、声を失っていた。', 105],
              ['§e街の鐘が鳴る', '§e何十年ぶりの、朝の鐘が。', 105],
              ['§6星灯のアステリア', '§e― 夜明け ―', 115],
              ['§6おわり', '§7遊んでくれて、ありがとう。', 110],
            ]),
            () => p.isValid,
            'end',
          );
      for (let i = 0; i < 560; i += 10) {
        yield 10;
        if (ps.every(p => !p.isValid || P(p).skip)) break;
      }
      system.clearRun(go);
      world.setTimeOfDay(1000);
      world.gameRules.doDayLightCycle = true;
      for (const p of ps) if (p.isValid) fade(p, 0.6, 1.4, 1.2);
      yield 18;
      for (const p of ps)
        if (p.isValid) {
          p.teleport({ x: 1.5, y: 71, z: 22.5 }, { rotation: { x: 0, y: 180 } });
          scene(p, false);
          P(p).forceTrack = null;
          full(p);
          advance(p, STEP.NOX);
          save(p);
        }
    })(),
    () => true,
    'ending',
  );
}

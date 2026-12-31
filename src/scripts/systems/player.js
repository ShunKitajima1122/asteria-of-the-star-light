// プレイヤーの参加・道具の使用・力尽きたとき・毎秒の世話
import { world, system, GameMode, EffectTypes } from '@minecraft/server';
import MD from '../data/mapdata.js';
import { REGIONS } from '../data/world.js';
import { ITEMS } from '../data/items.js';
import { STEP } from '../data/quests.js';
import { named } from '../data/yomi.js';
import { P, WD, wdirty, dirty, save, saveAll, drop, fresh } from '../core/store.js';
import { S, hpC, hpR, heal, full, mp, refresh, syncXp, take, count, gold, inv, hooks } from '../core/stats.js';
import { hurtPlayer } from '../core/combat.js';
import { now, players, hd, d3, up, later, safe, fmt } from '../core/util.js';
import { banner, footer, tell } from '../core/screen.js';
import { fx, snd, psnd } from '../core/fx.js';
import { gearSync } from './gear.js';
import { cast, star, guard, cleave, draw, loose, relax, swingBow } from './skills.js';
import { skillsOf } from '../data/classes.js';
import { openMenu } from './menu.js';
import { warpTo, backId, placeOf, fade } from './warp.js';
import { restHome } from './shop.js';
import { whereIs } from '../core/where.js';
import { regionAt } from './spawner.js';
import { DG, reset } from './dungeon.js';
import { fell, partWays } from './travelers.js';
import { reachCheck, main, advance } from './quest.js';
import { intro, hudSet, bridgeScene, syncWorld, scene, land } from './story.js';
import { resetLife } from './life.js';
import { resetChatter } from './chatter.js';
import { syncEntities } from './entities.js';
const say = (p, t, n = 30) => {
  footer(p, t);
  P(p).silent = now() + n;
};
export function join(p, first) {
  const r = P(p);
  r.ko = false;
  r.scene = false;
  r.ui = false;
  r.track = null;
  r.fog = null;
  r.region = null;
  r.ov = {};
  r.hint = null;
  r.warping = false;
  r.find = null;
  safe(() => {
    if (p.getGameMode() === GameMode.Survival) p.setGameMode(GameMode.Adventure);
  });
  for (let i = 1; i <= 12; i++)
    safe(() => {
      p.inputPermissions.setPermissionCategory(i, true);
    });
  safe(() => p.camera.clear());
  hudSet(p, false);
  refresh(p);
  // 結末の途中でゲームを閉じた人は、塔の上に浮かんだまま入ってくる。先に下ろしてから、もとの遊び方に戻す
  if (r.d.flags.aloft)
    later(2, () => {
      if (!p.isValid) return;
      const l = placeOf('town');
      p.teleport(l, { rotation: { x: 0, y: l.yaw } });
      land(p);
    });
  if (!r.d.flags.intro) {
    safe(() => {
      const c = inv(p);
      for (let i = 0; i < c.size; i++) if (c.getItem(i)?.typeId.startsWith('aster:')) c.setItem(i);
    });
    if (first) later(10, () => p.isValid && intro(p));
  } else {
    gearSync(p, true);
    syncXp(p);
    if (first && r.d.flags.end && r.d.main === STEP.NOX) {
      r.d.rest = r.d.base = 'town';
      advance(p, STEP.NOX);
      later(20, () => p.isValid && warpTo(p, placeOf('town')));
    }
    if (first)
      tell(
        p,
        '§6『星灯のアステリア』§f おかえりなさい、灯守さん。\n§7「灯守の手帳」を手に持ち、「使う」で旅の続きを確認できます。',
      );
  }
}
/** データを消して最初から始める */
export function restart(p) {
  const r = P(p);
  partWays(p);
  r.faded = null;
  r.d = fresh();
  r.st = null;
  r.cd = {};
  const c = inv(p);
  for (let i = 0; i < c.size; i++) c.setItem(i);
  const eq = p.getComponent('minecraft:equippable');
  for (const s of ['Head', 'Chest', 'Legs', 'Feet']) eq.setEquipment(s);
  p.resetLevel();
  if (players().length === 1) {
    const w = WD();
    w.lights = {};
    w.bridge = false;
    w.dawn = false;
    w.first = {};
    w.done = {}; // 街のブロックは syncTown が、光の橋は syncWorld が、もとに戻す
    resetLife();
    resetChatter();
    wdirty();
    for (const k in DG) reset(DG[k]);
    syncWorld(true);
  }
  save(p);
  saveAll();
  const h = hpC(p);
  h.setCurrentValue(h.effectiveMax);
  r.ov = {};
  later(5, () => intro(p));
}
// ---- 道具 ----
export function useItem(p, s) {
  const r = P(p),
    t = now();
  if (!s?.typeId?.startsWith('aster:') || r.ko || r.scene || t - (r.useT ?? -9) < 3) return;
  r.useT = t;
  const id = s.typeId.slice(6);
  if (id === 'notebook') {
    if (t - (r.tT ?? -99) > 4) openMenu(p);
    return;
  }
  if (r.ui) return;
  if (id.startsWith('skill_')) return void cast(p, id.slice(6));
  if (/^sword_/.test(id)) return void guard(p);
  if (/^staff_/.test(id)) return void star(p);
  // 弓は itemStartUse で引く。手の届くブロックへ向けて使い、それが届かなかったときだけ、ここで引く
  if (/^bow_/.test(id)) return void later(3, () => p.isValid && (r.drawT ?? -9) < t && draw(p, true));
  if (ITEMS[id]) consume(p, id);
}
export function consume(p, id) {
  const r = P(p),
    I = ITEMS[id],
    s = S(p),
    t = now();
  if ((r.cd.item ?? 0) > t) return false;
  if (id === 'feather') {
    if (r.dg && DG[r.dg].boss) {
      say(p, '§c羽が光らない! ボス戦中は帰還できない');
      return false;
    }
    if (r.warping) return false;
    if (!take(p, id)) return false;
    r.cd.item = t + 60;
    warpTo(p, MD.warps.town);
    return true;
  }
  const fh = hpR(p) >= 0.999,
    fm = r.d.mp >= s.maxMp - 0.5;
  if (I.hp && I.mp ? fh && fm : I.hp ? fh : I.mp ? fm : false) {
    say(p, `§7${I.mp && !I.hp ? 'MP' : 'HP'}は満タンだ`);
    return false;
  }
  if (!take(p, id)) return false;
  r.cd.item = t + 20;
  if (I.hp) heal(p, s.maxHp * I.hp + (I.flat ?? 0));
  if (I.mp) mp(p, s.maxMp * I.mp);
  if (I.buff) {
    r.bento = t + I.buff * 20;
    heal(p, s.maxHp * 0.2);
    tell(p, '§eおなかが満ちて、力がわいてきた! §73分間、攻撃力+10%・HPの自然回復量アップ');
  }
  if (I.hp || I.buff) DG[r.dg]?.boss?.sip?.(p);
  r.poison = null;
  psnd(p, I.buff ? 'random.eat' : 'random.drink', 0.8, 1.1);
  fx.burst('rise', up(p.location, 0.4), I.mp && !I.hp ? 'blue' : I.buff ? 'gold' : 'green', 14, 0.7);
  dirty(p);
  return true;
}
// ---- 力尽きたとき ----
export function knockout(p, f) {
  const r = P(p),
    d = r.d,
    l = placeOf(backId(p)),
    lost = Math.min(2000, Math.floor(d.gold * 0.05));
  const spirit = fell(p, DG[r.dg]);
  r.ko = true;
  r.poison = null;
  r.guard = r.oath = r.gale = r.pull = 0;
  d.dead++;
  gold(p, -lost);
  snd('mob.wither.break_block', p.location, 0.5, 1.4);
  fx.burst('gather', up(p.location, 1), 'gold', 24, 1.4);
  safe(() => {
    for (const c of [2, 6]) p.inputPermissions.setPermissionCategory(c, false);
  });
  banner(p, '§c力尽きた……', '§7それでも、灯火は消えず', 40, 6, 10);
  fade(p, 1, 1, 1);
  later(
    26,
    () => {
      if (!p.isValid) return;
      p.teleport({ x: l.x, y: l.y, z: l.z }, { rotation: { x: 0, y: l.yaw ?? 0 } });
      safe(() => {
        for (const c of [2, 6]) p.inputPermissions.setPermissionCategory(c, true);
      });
      full(p);
      r.invul = now() + 100;
      r.ko = false;
      r.dg = null;
      safe(() => p.extinguishFire());
      tell(
        p,
        `§e「${l.name}」で目を覚ました。${lost ? `§7 (${fmt(lost)}Gを落とした)` : ''}${f?.boss ? '\n§7街で装備を強化するか、レベルを上げてからもう一度挑もう。' : ''}`,
      );
      if (spirit)
        tell(
          p,
          spirit === 'boss_nox'
            ? '§b決戦の間へ続く光のゲートに、見覚えのある騎士が立っている。'
            : spirit === 'boss_volga'
              ? '§b火口へ続く光のゲートのそばに、淡い人影が見える。'
              : spirit === 'boss_zephyr'
                ? '§bさっきの扉の前に、誰かが座っている……。'
                : '§bあの扉へ続く通路の入口に、誰かが座っている……。',
        );
      save(p);
    },
    'ko',
  );
}
// ---- 毎秒の世話 ----
const track = (p, r, g) =>
  r.forceTrack ??
  (r.dg
    ? DG[r.dg].boss && !DG[r.dg].boss.f.dead && r.room === DG[r.dg].bossRoom
      ? DG[r.dg].boss.track
      : r.dg === 'castle'
        ? 'castle'
        : 'dungeon'
    : g.music);
export function tickPlayer(p) {
  const r = P(p),
    d = r.d,
    t = now(),
    l = p.location;
  safe(() => {
    const h = p.getComponent('minecraft:player.hunger');
    if (h && h.currentValue < 20) h.setCurrentValue(20);
  });
  d.time++;
  const g = regionAt(l);
  if (d.opt.bgm && (d.flags.intro || r.scene)) {
    const k = track(p, r, g);
    if (k !== r.track) {
      r.track = k;
      safe(() => p.playMusic('aster.' + k, { loop: true, fade: 1.2, volume: 1 }), 'music');
    }
  }
  const fg =
    'aster:fog_' +
    (r.dg && r.dg !== 'castle'
      ? 'dungeon'
      : g.id === 'castle'
        ? 'castle'
        : ['plains', 'town', 'sea'].includes(g.id)
          ? WD().dawn
            ? 'dawn'
            : 'plains'
          : g.id);
  if (fg !== r.fog) {
    safe(() => {
      if (r.fog) p.fogSettings.remove('aster');
      p.fogSettings.push(fg, 'aster');
    }, 'fog');
    r.fog = fg;
  }
  if (!d.cls || r.scene || r.ko) return;
  const s = S(p);
  if (g.id !== r.region && !r.dg) {
    const first = r.region === null;
    r.region = g.id;
    if (g.id === 'town' && !d.warps.includes('town') && d.main >= STEP.ELDER)
      later(60, () => p.isValid && tell(p, '§7広場の青い水晶は「{星門}」。触れておくと、旅先の星門から街に帰れます。'));
    if (g.id !== 'sea' && !first) {
      const name = named(g.name, d.main > STEP.REPORT);
      banner(p, g.color + name, `§7${g.sub}${g.lv ? `  Lv${g.lv}` : ''}`, 36, 8, 14);
    }
  }
  const idle = t - r.combat > 100,
    tw = g.id === 'town' && !r.dg,
    fire = MD.rests.some(c => d3(c, l) < 4.5),
    b = r.bento > t ? 2 : 1;
  if (hpR(p) < 1) {
    if (tw || fire) heal(p, s.maxHp * 0.08, false);
    else if (idle) heal(p, s.maxHp * 0.03 * b, false);
    else if (b > 1) heal(p, s.maxHp * 0.01, false);
  }
  if (d.mp < s.maxMp) mp(p, (0.4 + s.maxMp * (tw || fire ? 0.1 : 0.012)) * s.mpr);
  if (r.poison) {
    if (--r.poison.n < 0) r.poison = null;
    else {
      const h = hpC(p),
        v = h.effectiveMax * 0.025;
      if (h.currentValue > v + 0.5) h.setCurrentValue(h.currentValue - v);
      fx.burst('smoke', up(l, 1), 'venom', 4, 0.3);
    }
  }
  safe(() => {
    const m = p.getComponent('minecraft:movement'),
      v = 0.1 * (1 + s.spd);
    if (m && Math.abs(m.defaultValue - 0.1) < 0.01 && s.spd !== (r.spd ?? 0)) {
      m.setCurrentValue(v);
      r.spd = s.spd;
    }
  });
  if (r.find && d3(whereIs(r.find) ?? l, l) < 4) r.find = null; // さがしていた人に会えた
  gearSync(p);
  bounds(p, r, l, g);
  if (reachCheck(p)) bridgeScene(p);
}
function bounds(p, r, l, g) {
  const B = MD.bounds,
    m = 7;
  if (l.x < B.x0 + m || l.x > B.x1 - m || l.z < B.z0 + m || l.z > B.z1 - m) {
    if (p.getGameMode() === GameMode.Creative) return;
    say(p, '§7霧が深くて、これ以上は進めない', 40);
    const q = {
      x: Math.max(B.x0 + m + 4, Math.min(B.x1 - m - 4, l.x)),
      y: l.y,
      z: Math.max(B.z0 + m + 4, Math.min(B.z1 - m - 4, l.z)),
    };
    p.teleport(q);
    return;
  }
  const cs = l.z < -250 && l.y < 68; // 岬の足もとの海は、泳いで戻れるので、すくい上げない
  if ((l.y < 20 && !r.dg) || cs) {
    if (cs && l.y > 60 && (r.fall = (r.fall ?? 0) + 1) < 3) return;
    r.fall = 0;
    warpTo(
      p,
      r.d.warps.includes('castle') && l.z < -285 ? placeOf('castle') : l.z < -200 ? placeOf('cape') : MD.warps.town,
    );
    tell(p, '§7落ちていく体を、やわらかな光がすくい上げた。');
  } else r.fall = 0;
}
const isBow = s => !!s?.typeId.startsWith('aster:bow_');
export function initPlayers() {
  world.afterEvents.playerSpawn.subscribe(e =>
    safe(() => {
      join(e.player, e.initialSpawn);
      if (!e.initialSpawn) {
        const p = e.player,
          l = placeOf(backId(p));
        later(2, () => {
          if (!p.isValid) return;
          p.teleport(l, { rotation: { x: 0, y: l.yaw ?? 0 } });
          full(p);
        });
      }
    }, 'spawn'),
  );
  world.beforeEvents.playerLeave.subscribe(e => {
    const p = e.player;
    try {
      save(p);
    } catch {}
    const id = p.id;
    system.run(() => drop(id));
  });
  world.afterEvents.itemUse.subscribe(e => safe(() => useItem(e.source, e.itemStack), 'use'));
  // 弓。離すと itemReleaseUse と itemStopUse が、枠を替えるなどして途中でやめると itemStopUse だけが届く(実測で確認)
  world.afterEvents.itemStartUse.subscribe(e => safe(() => isBow(e.itemStack) && draw(e.source), 'draw'));
  world.afterEvents.itemReleaseUse.subscribe(e => safe(() => loose(e.source), 'loose'));
  world.afterEvents.itemStopUse.subscribe(e => safe(() => relax(e.source), 'relax'));
  world.afterEvents.playerSwingStart.subscribe(e =>
    safe(() => {
      const p = e.player,
        r = P(p);
      if (!['Attack', 'Mine', 'None'].includes(e.swingSource) || r.ko || r.scene || r.ui || p.selectedSlotIndex !== 0)
        return;
      if (r.d.cls === 'sword') cleave(p);
      else if (r.d.cls === 'mage') star(p);
      else if (r.d.cls === 'bow') swingBow(p);
    }, 'swing'),
  );
  world.afterEvents.playerHotbarSelectedSlotChange.subscribe(e =>
    safe(() => {
      const p = e.player,
        r = P(p),
        n = e.newSlotSelected;
      if (!r.d.opt.quick || !r.d.cls || n < 1 || n > 4 || r.ui || r.scene || r.ko) return;
      cast(p, skillsOf(r.d.cls)[n - 1]);
      system.run(() => {
        if (p.isValid) p.selectedSlotIndex = 0;
      });
    }, 'slot'),
  );
  const OPEN = /door$|fence_gate$|button$|lever$/;
  world.beforeEvents.playerInteractWithBlock.subscribe(e => {
    const p = e.player;
    if (p.getGameMode() === GameMode.Creative) return;
    const ok = OPEN.test(e.block.typeId) && !/trapdoor/.test(e.block.typeId);
    if (!ok) {
      e.cancel = true;
      // 灯守の家のベッド
      if (e.block.typeId === 'minecraft:bed' && d3(e.block.location, MD.home.bed) < 3) {
        if (e.isFirstEvent) system.run(() => restHome(p));
        return;
      }
      if (e.isFirstEvent && e.itemStack) {
        const s = e.itemStack;
        system.run(() => safe(() => useItem(p, s), 'useOn'));
      }
    }
  });
  world.afterEvents.playerButtonInput.subscribe(e => {
    if (e.button === 'Jump' && e.newButtonState === 'Pressed') {
      const r = P(e.player);
      if (r.scene) r.skip = true;
    }
  });
  hooks.level.push(p => gearSync(p, true));
}

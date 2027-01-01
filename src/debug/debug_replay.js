// 観戦は一人用。物語や戦闘を進めず、同じ部屋で記録に沿って演じさせる。
import { system, world, GameMode } from '@minecraft/server';
import MD from './data/mapdata.js';
import { CLASSES } from './data/classes.js';
import { DG } from './systems/dungeon.js';
import { P } from './core/store.js';
import { clamp, every, later, loaded, now, players, safe, suspended, up } from './core/util.js';
import { footer, tell } from './core/screen.js';
import { menu, modal } from './core/ui.js';
import { stopTags, takingPhoto } from './debug_photo.js';
import records from './debug_records.js';
import { hide, hold, leave, show, sit } from './debug_seat.js';
import { camera, clearStage, render, views } from './debug_stage.js';
import { clock, openRecord } from './debug_timeline.js';

const KEY = 'aster:replayReturn';
const speeds = [0.25, 0.5, 1, 1.5, 2];
let playing;
export const watching = () => playing;
function releaseArea(s) {
  const manager = world.tickingAreaManager;
  if (manager.hasTickingArea(s.area)) manager.removeTickingArea(s.area);
}
// カメラだけでは観戦位置の外にある床が読み込まれない。登場する全員の足元を確保する。
async function loadArena(s) {
  const { p, room } = s;
  try {
    const x = Math.floor(room.x),
      z = Math.floor(room.z);
    await world.tickingAreaManager.createTickingArea(s.area, {
      dimension: p.dimension,
      from: { x: x - 26, y: 0, z: z - 26 },
      to: { x: x + 26, y: 0, z: z + 26 },
    });
    if (playing !== s) return releaseArea(s);
    if (!p.isValid) return finishReplay();
    p.teleport(up(room.boss, 5));
    s.arrived = now();
  } catch (e) {
    if (playing !== s) return;
    finishReplay();
    if (p.isValid) tell(p, '観戦する部屋を読み込めませんでした。');
    throw e;
  }
}
function recover(p) {
  const back = p.getDynamicProperty(KEY);
  if (!back) return;
  const { location, rotation, mode, slot } = JSON.parse(String(back));
  // 座ったままワールドを閉じた人は、席ごと戻ってくる
  safe(leave, '観戦の席');
  p.teleport(location, { rotation });
  p.setGameMode(mode);
  safe(() => {
    show(p);
    p.selectedSlotIndex = slot;
  }, '観戦の姿を戻す');
  safe(() => p.camera.setFov(), '観戦の視野を戻す');
  safe(() => p.camera.clear(), '観戦の視点を戻す');
  // 統合版では最後のカメラ指定や転送と同じティックの解除が画面に反映されないことがある。
  later(
    2,
    () => {
      if (p.isValid && !playing && !P(p).scene && !takingPhoto()) p.camera.clear();
    },
    '観戦後の視点',
  );
  p.setDynamicProperty(KEY, undefined);
  footer(p, '');
}
export function finishReplay() {
  const s = playing;
  if (!s) return;
  playing = null;
  safe(leave, '観戦の席');
  clearStage(s);
  safe(() => releaseArea(s), '観戦の部屋を解放');
  for (const k of s.tags) suspended.delete(k);
  if (!s.p.isValid) return;
  Object.assign(P(s.p), s.before);
  recover(s.p);
}
function available(p) {
  const r = P(p);
  return (
    !playing &&
    players().length === 1 &&
    !r.scene &&
    !r.ko &&
    !r.warping &&
    !takingPhoto() &&
    now() - r.combat >= 100 &&
    !Object.values(DG).some(d => d.boss)
  );
}
export function startReplay(p, record, view = 0, speed = 1, time = 0) {
  if (!available(p)) return false;
  const room = MD.dungeons[record.k].rooms[record.room],
    r = P(p);
  const tags = [...stopTags, 'entities', 'debug', 'use', 'useOn', 'swing', 'slot'].filter(k => !suspended.has(k));
  const s = {
    p,
    record,
    room,
    ...openRecord(record),
    tags,
    view,
    speed,
    time,
    changed: true,
    rooms: [],
    actors: new Map(),
    drawn: new WeakMap(),
    kept: new Set(),
    ticks: 0,
    ready: false,
    area: 'aster_replay_' + now(),
    arrived: 0,
    paused: false,
    dialog: false,
    ending: 0,
    next: 0,
    active: [],
    seeking: time > 0,
    raised: -1,
    until: -1,
    before: { silent: r.silent, invul: r.invul, scene: r.scene, skip: r.skip },
  };
  // ワールドを閉じても、次に入ったときに観戦前の場所と遊び方へ戻せるようにする。
  p.setDynamicProperty(
    KEY,
    JSON.stringify({
      location: p.location,
      rotation: p.getRotation(),
      mode: p.getGameMode(),
      slot: p.selectedSlotIndex,
    }),
  );
  playing = s;
  try {
    for (const k of tags) suspended.add(k);
    r.scene = true;
    r.silent = r.invul = now() + 40;
    hide(p);
    // 部屋を読み込むまでは、席を置けない
    p.setGameMode(GameMode.Spectator);
    safe(() => loadArena(s), '観戦の部屋');
    footer(p, '§b観戦の準備中…');
    return true;
  } catch (e) {
    finishReplay();
    throw e;
  }
}
export function adjustReplay(s, view, speed, time, paused) {
  if (s !== playing) return;
  s.changed = s.changed || view !== s.view;
  s.view = view;
  s.speed = speed;
  s.paused = paused;
  if (time !== s.time) {
    s.seeking = true;
    s.time = clamp(time, 0, s.record.ticks);
    s.ending = 0;
  }
}
function options(duration, view, speed, time) {
  return [
    { k: 'list', t: '視点', list: views, v: view },
    { k: 'list', t: '速さ', list: speeds.map(v => v + '倍'), v: speeds.indexOf(speed) },
    { k: 'slider', t: '見る位置 (秒)', min: 0, max: Math.max(1, Math.ceil(duration / 20)), v: Math.floor(time / 20) },
  ];
}
async function controls(s) {
  if (s !== playing || s.dialog || !s.ready) return;
  s.dialog = true;
  try {
    const value = await menu(
      s.p,
      '自動プレイ観戦',
      clock(s.time) + ' / ' + clock(s.record.ticks) + '  ' + views[s.view] + '  ' + s.speed + '倍',
      [
        { t: s.paused ? '再生' : '一時停止', v: 'toggle' },
        { t: '視点・速さ・見る位置', v: 'settings' },
        { t: '10秒もどす', v: 'back' },
        { t: '10秒進める', v: 'forward' },
        { t: 'はじめから見る', v: 'restart' },
        { t: '観戦を終える', i: 'm_exit', v: 'exit' },
      ],
    );
    if (s !== playing) return;
    if (value === 'exit') return finishReplay();
    if (value === 'settings') {
      const a = await modal(s.p, '観戦の設定', options(s.record.ticks, s.view, s.speed, s.time), '決定');
      if (a) adjustReplay(s, a[0], speeds[a[1]], a[2] === Math.floor(s.time / 20) ? s.time : a[2] * 20, s.paused);
    }
    if (value === 'toggle') s.paused = !s.paused;
    if (value === 'back' || value === 'forward' || value === 'restart')
      adjustReplay(
        s,
        s.view,
        s.speed,
        value === 'restart' ? 0 : s.time + (value === 'back' ? -200 : 200),
        value === 'restart' ? false : s.paused,
      );
  } finally {
    s.dialog = false;
  }
}
function tick(s) {
  const { p, room, record } = s;
  if (!p.isValid || players().length !== 1 || !P(p).scene || P(p).ko) return finishReplay();
  s.ticks++;
  // 最低速で長い戦いを見ても、途中で保護が切れないようにする。
  P(p).silent = P(p).invul = now() + 40;
  if (!s.ready) {
    if (s.ticks > 160) {
      finishReplay();
      return tell(p, '部屋を読み込めませんでした。');
    }
    if (!s.arrived || now() - s.arrived < 5 || !loaded(room.boss)) return;
    s.ready = true;
    sit(s);
  }
  hold(s);
  if (s.ending >= 39 && !s.paused && !s.dialog) return finishReplay();
  const a = render(s);
  camera(s, a);
  const end = s.time >= record.ticks;
  if (s.ticks % 4 === 0 || end) {
    const status = end
      ? record.clip
        ? '見本終了'
        : record.won
          ? '§e撃破'
          : '§c記録終了'
      : s.paused || s.dialog
        ? '停止中'
        : s.speed + '倍';
    const skill = s.until > s.time ? '  §e' + s.skill : '';
    const lamps = room.lamps ? '  §6灯籠 ' + a[13].filter(Boolean).length + '/' + room.lamps.length : '';
    const alert = s.active.findLast(e => e[1] === 'alarm');
    const warning = alert ? '\n§6' + alert[3] + '  §e' + alert[4] : '';
    footer(
      p,
      `§f${clock(s.time)}/${clock(record.ticks)}  ${status}§r  右クリック: 操作\n§aHP ${Math.round(a[3] / 10)}%  §bMP ${a[5]}  §f薬 ${a[6]}回  §c敵 ${Math.round(a[4] / 10)}%${skill}${lamps}${warning}`,
    );
  }
  if (s.paused || s.dialog) return;
  if (end) s.ending++;
  else s.time = Math.min(record.ticks, s.time + s.speed);
}
export function installReplay() {
  every(
    1,
    () => {
      if (!playing) return;
      try {
        tick(playing);
      } catch (e) {
        const p = playing?.p;
        finishReplay();
        if (p?.isValid) tell(p, '観戦を中断しました。');
        throw e;
      }
    },
    '観戦',
  );
  // 右クリックの通知は、向けた先で分かれる。観戦の間は、どれも画面を開くだけにする
  const press = (e, p) => {
    const s = playing;
    if (s?.p.id !== p.id) return;
    e.cancel = true;
    system.run(() => safe(() => controls(s), '観戦の操作'));
  };
  world.beforeEvents.itemUse.subscribe(e => press(e, e.source));
  world.beforeEvents.playerInteractWithBlock.subscribe(e => press(e, e.player));
  world.beforeEvents.playerInteractWithEntity.subscribe(e => press(e, e.player));
  world.afterEvents.playerLeave.subscribe(() => safe(finishReplay, '観戦の終了'));
  world.afterEvents.playerSpawn.subscribe(({ player }) =>
    safe(() => {
      finishReplay();
      recover(player);
    }, '観戦から戻る'),
  );
}
const names = { forest: 'グランベル', desert: 'アヌビル', snow: 'フェンリス', volcano: 'ヴォルガ', castle: 'ゼフィル' };
const which = r => (r.room === 5 ? 'ノクス' : names[r.k]);
export async function replayMenu(p) {
  if (!available(p)) {
    tell(p, '観戦は一人で、戦闘や撮影を終えてから始めてください。');
    return;
  }
  const bosses = [...new Set(records.map(which))];
  const name = await menu(
    p,
    '自動プレイ観戦',
    '見たい戦いを選んでください。\n観戦中は、右クリックで操作できます。',
    bosses.map(b => ({ t: b + '戦', v: b })),
  );
  if (!name) return;
  const list = records.filter(r => which(r) === name);
  const r = await menu(
    p,
    name + '戦',
    '職業と記録を選んでください。',
    list.map((r, i) => ({
      t:
        (r.sample ? '見本' : String(i + 1)) +
        '  ' +
        CLASSES[r.cls].name +
        ' Lv.' +
        r.level +
        '\n' +
        clock(r.ticks) +
        '  ' +
        (r.clip ?? (r.won ? '勝利' : '敗北・中断')) +
        (r.mode === 'nox1' ? ' 前半' : r.mode === 'nox2' ? ' 後半' : ''),
      i: 'cls_' + r.cls,
      v: r,
    })),
  );
  if (!r) return;
  const v = await modal(p, '右クリックで操作できます', options(r.ticks, 0, 1, 0), '観戦する');
  if (!v) return;
  if (startReplay(p, r, v[0], speeds[v[1]], Math.min(r.ticks, v[2] * 20))) return 'end';
  tell(p, '今は観戦を始められません。');
}

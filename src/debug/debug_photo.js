// 試遊専用。構図だけは開き直しても残す。装備の見た目や空の時刻は終了時に戻す。
import { world, HudVisibility } from '@minecraft/server';
import { P } from './core/store.js';
import { d3, every, now, players, safe, suspended } from './core/util.js';
import { footer, tell } from './core/screen.js';
import { modal } from './core/ui.js';
import { gearSync } from './systems/gear.js';
import { DG } from './systems/dungeon.js';
import { alive } from './core/combat.js';
const KEY = 'aster:photo';
const views = ['今の視点', '背後から', '正面から', '高い所から', 'ボスと向き合う', '保存した構図'];
const times = [null, 23000, 1000, 6000, 12500, 18000];
export const stopTags = [
  'sky',
  'spawner',
  'hud',
  'player',
  'tags',
  'life',
  'near',
  'residents',
  'chatter',
  'bustle',
  'ai',
  'shots',
  'dungeon',
  'bossloop',
  'intro',
];
let shot;
export const takingPhoto = () => !!shot;
const closeBoss = p =>
  Object.values(DG)
    .map(d => d.boss)
    .filter(b => b && alive(b.f) && d3(b.f.e.location, p.location) < 46)
    .sort((a, b) => d3(a.f.e.location, p.location) - d3(b.f.e.location, p.location))[0];

export function frame(p, view, dist, boss) {
  const head = p.getHeadLocation(),
    angle = p.getRotation();
  const dir = (angle.y * Math.PI) / 180;
  const front = { x: -Math.sin(dir), z: Math.cos(dir) };
  if (view === 0) return { location: head, rotation: angle };
  const target = view === 4 ? boss.f.e.getHeadLocation() : head;
  const range = Math.hypot(target.x - head.x, target.z - head.z) || 1;
  const a = view === 4 ? (target.x - head.x) / range : front.x,
    b = view === 4 ? (target.z - head.z) / range : front.z;
  const back = view === 2 ? -dist : view === 3 ? dist * 0.35 : dist,
    side = view === 4 ? dist * 0.42 : 0;
  return {
    location: {
      x: head.x - back * a + side * b,
      y: head.y + (view === 3 ? dist : view === 4 ? -0.3 : 0.5),
      z: head.z - back * b - side * a,
    },
    facingLocation: { x: target.x, y: target.y - (view === 4 ? 0 : 0.5), z: target.z },
  };
}
function restore(e) {
  if (!e?.isValid) return;
  const r = P(e);
  r.silent = 0;
  safe(() => e.camera.setFov(), '視野を戻す');
  if (!r.scene) safe(() => e.camera.clear(), '視点を戻す');
}
export function endPhoto() {
  const state = shot;
  if (!state) return;
  shot = null;
  const { p, stamp, daylight, hidden, boss, stop, slot, silent, invul, gear } = state;
  for (const tag of stop) suspended.delete(tag);
  safe(() => world.setAbsoluteTime(stamp), '時を戻す');
  safe(() => {
    world.gameRules.doDayLightCycle = daylight;
  }, '空を戻す');
  if (boss?.e.isValid)
    safe(() => {
      boss.e.nameTag = boss.name;
    }, '名前を戻す');
  if (!p.isValid) return;
  const r = P(p);
  restore(p);
  if (!r.scene) {
    r.silent = silent;
    r.invul = invul;
    safe(() => {
      p.onScreenDisplay.resetHudElementsVisibility();
      if (hidden.length) p.onScreenDisplay.setHudVisibility(HudVisibility.Hide, hidden);
    }, '表示を戻す');
  }
  if (gear) safe(() => gearSync(p, true), '装備を戻す');
  safe(() => {
    p.selectedSlotIndex = slot;
  }, '手に持つ物を戻す');
}
export function startPhoto(p, { camera, fov, time = 0, duration = 30, gear = false, particles = false }) {
  if (shot || players().length !== 1 || P(p).scene || P(p).ko) return false;
  const r = P(p),
    b = closeBoss(p);
  const stop = [...stopTags, ...(particles ? [] : ['particles']), ...(b ? ['boss ' + b.type] : [])].filter(
    t => !suspended.has(t),
  );
  const boss = b ? { e: b.f.e, name: b.f.e.nameTag, location: b.f.e.location, rotation: b.f.e.getRotation() } : null;
  const stamp = world.getAbsoluteTime();
  shot = {
    p,
    boss,
    stop,
    stamp,
    hidden: p.onScreenDisplay.getHiddenHudElements(),
    daylight: world.gameRules.doDayLightCycle,
    slot: p.selectedSlotIndex,
    silent: r.silent,
    invul: r.invul,
    gear,
    until: now() + duration * 20,
    sneak: 0,
  };
  try {
    for (const tag of stop) suspended.add(tag);
    world.gameRules.doDayLightCycle = false;
    if (times[time] !== null) world.setAbsoluteTime(Math.floor(stamp / 24000) * 24000 + times[time]);
    r.invul = r.silent = shot.until + 2;
    if (gear) gearSync(p, true, { ...r.d, aT: 1, aP: 0, wT: 1, wP: 0 });
    p.selectedSlotIndex = 0;
    if (boss) boss.e.nameTag = '';
    footer(p, '');
    p.onScreenDisplay.hideAllExcept([]);
    p.camera.setCamera('minecraft:free', camera);
    p.camera.setFov({ fov });
    return true;
  } catch (e) {
    endPhoto();
    throw e;
  }
}
function tick() {
  if (!shot) return;
  const { p, boss, until } = shot;
  if (!p.isValid || players().length !== 1 || P(p).scene || P(p).ko || now() >= until) return endPhoto();
  shot.sneak = p.isSneaking ? shot.sneak + 1 : 0;
  if (shot.sneak >= 12) return endPhoto();
  if (boss?.e.isValid) boss.e.teleport(boss.location, { rotation: boss.rotation });
}
export function installPhotos() {
  every(
    1,
    () => {
      try {
        tick();
      } catch (e) {
        endPhoto();
        throw e;
      }
    },
    '撮影',
  );
  world.afterEvents.playerLeave.subscribe(() => endPhoto());
  world.afterEvents.playerSpawn.subscribe(() => endPhoto());
}
export async function photoMenu(p) {
  if (shot) {
    endPhoto();
    return 'end';
  }
  if (players().length !== 1) return tell(p, '撮影は一人でいる時に使えます。');
  const saved = JSON.parse(String(p.getDynamicProperty(KEY) ?? '{}'));
  const fields = [
    { t: '構図', list: views, v: 1 },
    { k: 'slider', t: 'カメラの距離', min: 2, max: 14, v: 5 },
    { k: 'slider', t: '視野角', min: 30, max: 100, v: 65 },
    { t: '空の時刻', list: ['今のまま', '夜明け', '朝', '昼', '夕方', '夜'] },
    { k: 'toggle', t: '最初の装備に見せる', v: false },
    { k: 'toggle', t: '光や煙を出す', v: false },
    { k: 'slider', t: '撮影する秒数', min: 10, max: 90, step: 10, v: 30 },
    { t: '構図の保存先・読み出し先', list: ['一番', '二番', '三番'] },
  ];
  const values = await modal(p, '撮影中は、しゃがむと終了', fields, '撮影する');
  if (!values || !p.isValid) return;
  const [view, dist, fov, time, gear, particles, duration, slot] = values;
  const boss = closeBoss(p);
  if (view === 4 && !boss) return tell(p, '近くにボスがいません。');
  const shotData = view === 5 ? saved[slot] : { camera: frame(p, view, dist, boss), fov, time, gear, particles };
  if (!shotData?.camera) return tell(p, 'そこにはまだ構図がありません。');
  if (d3(shotData.camera.location, p.location) > 48) return tell(p, '前に撮った場所に、もう少し近づいてください。');
  if (!startPhoto(p, { ...shotData, duration })) return tell(p, '今は撮影できません。');
  if (view !== 5) {
    saved[slot] = shotData;
    p.setDynamicProperty(KEY, JSON.stringify(saved));
  }
  return 'end';
}

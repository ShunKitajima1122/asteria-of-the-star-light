// 見た目と音
import { world, MolangVariableMap, TextPrimitive } from '@minecraft/server';
import { dim, rnd, suspended } from './util.js';
export const COL = {
  red: [1, 0.22, 0.16],
  orange: [1, 0.55, 0.15],
  gold: [1, 0.82, 0.3],
  green: [0.4, 1, 0.4],
  cyan: [0.45, 0.9, 1],
  blue: [0.35, 0.55, 1],
  purple: [0.72, 0.4, 1],
  white: [1, 1, 1],
  pink: [1, 0.5, 0.85],
  brown: [0.75, 0.5, 0.28],
  gray: [0.6, 0.6, 0.65],
  sand: [0.95, 0.8, 0.45],
  venom: [0.6, 0.95, 0.3],
  dark: [0.28, 0.14, 0.45],
};
const C = (m, c, a = 1) => {
  const [r, g, b] = Array.isArray(c) ? c : (COL[c] ?? COL.white);
  m.setColorRGBA('variable.color', { red: r, green: g, blue: b, alpha: a });
  return m;
};
const vars = (c, o) => {
  const m = C(new MolangVariableMap(), c);
  for (const k in o) m.setFloat('variable.' + k, o[k]);
  return m;
};
const sp = (id, l, m) => {
  if (suspended.has('particles')) return;
  try {
    dim().spawnParticle('aster:' + id, l, m);
  } catch {}
};
/** 弾の光が飛び続ける長さ(ティック)。とぎれて見えないように、次のコマの光と重ねる */
export const GLOW = 1.6;
export const fx = {
  // 人によって出会った旅人が違うので、同行の光も本人だけに見せる
  personal: (p, k, l, c, count, radius) => {
    if (!suspended.has('particles')) p.spawnParticle('aster:' + k, l, vars(c, { count, radius }));
  },
  tele: (l, r, ticks, c = 'red') => {
    const p = { x: l.x, y: l.y + 0.12, z: l.z };
    sp('tele', p, vars(c, { radius: r, life: ticks / 20 }));
    sp('tele_in', { ...p, y: p.y + 0.03 }, vars(c, { radius: r, life: ticks / 20 }));
  },
  wave: (l, r, c = 'white', life = 0.5) => sp('wave', { x: l.x, y: l.y + 0.2, z: l.z }, vars(c, { radius: r, life })),
  pool: (l, r, c, life) => sp('pool', { x: l.x, y: l.y + 0.1, z: l.z }, vars(c, { radius: r, life })),
  rune: (l, r, c, life = 1) => sp('rune', { x: l.x, y: l.y + 0.15, z: l.z }, vars(c, { radius: r, life })),
  burst: (k, l, c = 'white', count = 12, radius = 0.4) => sp(k, l, vars(c, { count, radius })),
  beam: (l, c, h = 6, r = 0.8, life = 0.8) => sp('beam', l, vars(c, { height: h, radius: r, life })),
  bolt: (l, c = 'gold', h = 5, r = 1) => sp('bolt_v', l, vars(c, { height: h, radius: r, life: 0.3 })),
  fall: (l, c, h, r, life) => sp('fall', l, vars(c, { height: h, radius: r, life })),
  slash: (l, c = 'white', r = 1.6) => sp('slash', l, vars(c, { radius: r, angle: rnd(360) })),
  trail: (l, c, r = 0.25, life = 0.35) => sp('trail', l, vars(c, { radius: r, life })),
  shot: (l, d, speed, c, r = 0.25) => {
    const m = vars(c, { radius: r, life: GLOW / 20 });
    m.setSpeedAndDirection('variable.dir', speed * 20, d);
    sp('bolt', l, m);
  },
  ambient: (l, c, count = 6, radius = 6) => sp('ambient', l, vars(c, { count, radius })),
};
const shapes = [];
/** 浮かぶ文字(ダメージなど)。上へ動いて消える */
export function floatText(l, text, { scale = 1, life = 18, rise = 0.045 } = {}) {
  try {
    const t = new TextPrimitive(
      { x: l.x + rnd(-0.4, 0.4), y: l.y + rnd(-0.1, 0.3), z: l.z + rnd(-0.4, 0.4), dimension: dim() },
      text,
    );
    t.timeLeft = life / 20;
    t.scale = scale;
    t.backgroundColorOverride = { red: 0, green: 0, blue: 0, alpha: 0 };
    t.depthTest = false;
    t.maximumRenderDistance = 32;
    world.primitiveShapesManager.addText(t);
    shapes.push({ t, end: life, rise, n: 0 });
    if (shapes.length > 70) shapes.shift();
  } catch (e) {
    /** @type {any} */ (floatText).err = String(e);
  }
}
export function tickText() {
  for (let i = shapes.length - 1; i >= 0; i--) {
    const s = shapes[i];
    if (++s.n >= s.end) {
      shapes.splice(i, 1);
      continue;
    }
    if (s.n % 2) continue;
    try {
      const p = s.t.location;
      s.t.setLocation({ x: p.x, y: p.y + s.rise * 2 * (1 - s.n / s.end), z: p.z, dimension: dim() });
    } catch {
      shapes.splice(i, 1);
    }
  }
}
/** 自動プレイの試験が、鳴った音を確かめるための口。ふだんは空 */
export const ears = { /** @type {((id: string, l: any, volume: number) => void) | null} */ on: null };
export const snd = (id, l, volume = 1, pitch = 1) => {
  ears.on?.(id, l, volume);
  try {
    dim().playSound(id, l, { volume, pitch });
  } catch {}
};
export const psnd = (p, id, volume = 1, pitch = 1) => {
  try {
    p.playSound(id, { volume, pitch });
  } catch {}
};
/** 種類ごとの声 [声, 倒れた時, 音程] */
export const VOICE = {
  slime: ['mob.slime.big', 'mob.slime.squish', 1.3],
  rabbit: ['mob.rabbit.hurt', 'mob.rabbit.death', 0.8],
  goblin: ['mob.pillager.idle', 'mob.pillager.death', 1.5],
  wolf: ['mob.wolf.growl', 'mob.wolf.death', 1],
  mushroom: ['mob.slime.small', 'mob.slime.squish', 0.7],
  wood: ['dig.wood', 'mob.irongolem.crack', 0.6],
  spider: ['mob.spider.say', 'mob.spider.death', 0.9],
  husk: ['mob.husk.ambient', 'mob.husk.death', 0.9],
  witch: ['mob.witch.ambient', 'mob.witch.death', 0.8],
  golem: ['mob.irongolem.hit', 'mob.irongolem.death', 0.7],
  ice: ['random.glass', 'random.glass', 1.5],
  ravager: ['mob.ravager.roar', 'mob.ravager.death', 1.2],
  salamander: ['mob.strider.idle', 'mob.strider.death', 0.7],
  blaze: ['mob.blaze.breathe', 'mob.blaze.death', 1.1],
  skeleton: ['mob.skeleton.say', 'mob.skeleton.death', 0.8],
  vindicator: ['mob.vindicator.idle', 'mob.vindicator.death', 0.7],
  evoker: ['mob.evocation_illager.ambient', 'mob.evocation_illager.death', 0.8],
  phantom: ['mob.phantom.idle', 'mob.phantom.death', 0.8],
  glass: ['chime.amethyst_block', 'random.glass', 0.7],
  dragon: ['mob.enderdragon.growl', 'mob.enderdragon.death', 0.9],
  wither: ['mob.wither.ambient', 'mob.wither.death', 0.8],
};

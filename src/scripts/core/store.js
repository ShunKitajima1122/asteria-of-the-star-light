// セーブデータ。プレイヤーごと/ワールド共通をJSONで動的プロパティに保存
import { world } from '@minecraft/server';
import { STEP, tasks } from '../data/quests.js';
import { players, safe } from './util.js';
export const fresh = () => ({
  v: 2, // 保存の形の番号。変えたら、古い物を renew で直す
  cls: null,
  lv: 1,
  exp: 0,
  ap: 0,
  sp: 0,
  st: { str: 0, vit: 0, dex: 0, int: 0 },
  sk: {},
  mp: 30,
  gold: 0,
  wT: 1,
  wP: 0,
  aT: 1,
  aP: 0,
  acc: [null, null],
  accOwn: [],
  mats: {},
  main: 0,
  cnt: 0,
  sub: {},
  vis: {}, // 訪ねる頼みごとで、もう会った人
  heard: {}, // 住人ごとに、もう聞いた話 [段階の話の番号, 出来事の名前…]
  hunts: [],
  gp: 0,
  rank: 0,
  chests: [],
  stars: [],
  starR: 0,
  warps: [],
  clear: {},
  won: {}, // 迷宮ごとに、敵を倒した部屋の番号(systems/dungeon.js の hasWon)
  rest: 'shrine',
  base: 'shrine',
  book: {},
  flags: {},
  dead: 0,
  kills: 0,
  time: 0,
  opt: { quick: false, dmg: true, hud: true, bgm: true },
});
/** 古い形で保存された記録 o を、いまの形に直す */
export function renew(o) {
  if ((o.v ?? 1) < 2) {
    // 本編の6番は「四つの星灯」だった。その前に3つの段階が入ったので、あとの番号をずらす
    if (o.main > 6) o.main += 3;
    else if (o.main === 6) o.main = !o.clear?.forest ? STEP.FOREST : tasks(o).length ? STEP.SMITH : STEP.LIGHTS;
  }
  o.v = 2;
  // 黒騎士は城の中にしかいない。一度倒すと、もう出てこないので、前に受けた討伐依頼は、果たしたことにする
  for (const h of o.hunts ?? []) if (h.k === 'black_knight') h.c = h.n;
  delete o.flags?.frail; // HPの上限が1になる「灯火モード」の印。もうないので、選んでいた人も、ふつうの体力に戻る
  return o;
}
const ps = new Map();
let W = null;
export function P(player) {
  let r = ps.get(player.id);
  if (!r) {
    let d = fresh();
    try {
      const s = player.getDynamicProperty('aster:data');
      if (s) {
        const o = renew(JSON.parse(/** @type {string} */ (s)));
        d = { ...d, ...o, st: { ...d.st, ...o.st }, opt: { ...d.opt, ...o.opt } };
        if (!o.base) d.base = !d.rest.startsWith('d_') ? d.rest : d.warps.includes('town') ? 'town' : 'shrine';
      }
    } catch (e) {
      console.warn('[Asteria] load ' + e);
    }
    r = {
      id: player.id,
      player,
      d,
      dirty: false,
      st: null,
      cd: {},
      combat: -999,
      invul: 0,
      guard: 0,
      oath: 0,
      gale: 0,
      bento: 0,
      next: 0,
      region: null,
      silent: 0,
    };
    ps.set(player.id, r);
  }
  r.player = player;
  return r;
}
export const drop = id => ps.delete(id);
export const dirty = p => {
  P(p).dirty = true;
};
export const save = p => {
  const r = P(p);
  player0(r);
};
function player0(r) {
  if (!r.player?.isValid) return;
  r.player.setDynamicProperty('aster:data', JSON.stringify(r.d));
  r.dirty = false;
}
export const saveAll = force => {
  for (const p of players()) {
    const r = P(p);
    if (r.dirty || force) safe(() => player0(r), 'save');
  }
  if (wd) {
    wd = false;
    safe(() => world.setDynamicProperty('aster:world', JSON.stringify(W)), 'saveW');
  }
};
let wd = false;
export const WD = () => {
  if (!W) {
    // done: 街に起きた出来事  town: 置きかえが済んだ場所  life: 一日の区切り
    W = { lights: {}, bridge: false, dawn: false, first: {}, done: {}, town: {} };
    try {
      const s = world.getDynamicProperty('aster:world');
      if (s) W = { ...W, ...JSON.parse(/** @type {string} */ (s)) };
    } catch {}
  }
  return W;
};
export const wdirty = () => {
  wd = true;
};

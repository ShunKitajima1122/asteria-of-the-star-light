// 街の変わりよう: 星灯が戻る・頼みごとを終える・夜が明けるたびに、街のブロックを置きかえる。街灯の火も、ここで点け消しする
import { BlockPermutation } from '@minecraft/server';
import MD from '../data/mapdata.js';
import { WD, wdirty } from '../core/store.js';
import { dim, loaded, safe } from '../core/util.js';
/** 街に起きた出来事。k: 星灯の名前・lampN(星灯がN個以上)・dawn・pm(夜が明けたあとの、午後と夜)・そのほか WD().done に記録した名前 */
export const happened = k => {
  const w = WD();
  if (k === 'dawn') return !!w.dawn;
  if (k === 'pm') return !!w.life?.pm;
  if (k.startsWith('lamp')) return Object.keys(w.lights).length >= +k.slice(4) || w.dawn;
  return !!(w.lights[k] || w.done?.[k]);
};
/** 台詞や覚え書きの条件。null=いつでも 数=本編のこの段階から '名前'=その出来事のあと '!名前'=その出来事の前 */
export const holds = (c, d) =>
  c === null || (typeof c === 'number' ? d.main >= c : c[0] === '!' ? !happened(c.slice(1)) : happened(c));
/** 台詞。[[条件, 台詞], …] なら、条件に合う最後の物 */
export const choose = (v, d) => (typeof v === 'string' ? v : v?.findLast(([c]) => holds(c, d))?.[1]);
/** 出来事を記録する。1度だけ true を返す */
export function mark(k) {
  const w = WD();
  if (w.done[k]) return false;
  w.done[k] = 1;
  wdirty();
  syncTown();
  return true;
}
const perms = [];
const perm = i => {
  const [id, states] = /** @type {[string, any]} */ (/** @type {unknown} */ (MD.turns.states[i]));
  return (perms[i] ??= BlockPermutation.resolve(id, states));
};
/** まだ変わっていないマスを、いまの出来事に合わせる。遠くて読み込まれていないマスは、近づいたときに変える */
export function syncTown() {
  const w = WD();
  w.town ??= {};
  for (const [k, list] of Object.entries(MD.turns.at)) {
    const on = happened(k) ? 1 : 0;
    if ((w.town[k] ?? 0) === on) continue;
    let left = 0;
    for (const [x, y, z, before, after] of list) {
      if (!loaded({ x, y, z })) {
        left++;
        continue;
      }
      safe(() => {
        const b = dim().getBlock({ x, y, z }),
          to = perm(on ? after : before);
        if (b && b.permutation !== to) b.setPermutation(to);
      }, 'turn');
    }
    if (!left) {
      w.town[k] = on;
      wdirty();
    }
  }
  for (const k in MD.lamps) syncLamp(k);
}

// ---- 街灯の火 ----
const LIT = 'minecraft:lantern',
  UNLIT = 'aster:unlit_lantern',
  SIDES = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
/** 街灯 k の、4つの灯の位置 */
export const flames = k => SIDES.map(([a, c]) => ({ x: MD.lamps[k][0] + a, y: MD.lamps[k][1], z: MD.lamps[k][2] + c }));
/** 街灯 k の火を、いまの様子に合わせる。まだ灯の入っていない街灯(鎖だけの物)には触れない */
function syncLamp(k) {
  const out = !!WD().out?.[k];
  for (const l of flames(k))
    if (loaded(l))
      safe(() => {
        const b = dim().getBlock(l);
        if (b?.typeId !== (out ? LIT : UNLIT)) return;
        b.setPermutation(out ? BlockPermutation.resolve(UNLIT) : BlockPermutation.resolve(LIT, { hanging: true }));
      }, 'lamp');
}
/** 街灯 k の火を、灯すか消す。変わったときだけ true を返す */
export function flame(k, lit) {
  const out = (WD().out ??= {});
  if (!out[k] === lit) return false;
  if (lit) delete out[k];
  else out[k] = 1;
  wdirty();
  syncLamp(k);
  return true;
}

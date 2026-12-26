// 手帳や店の画面を、代用品の世界で開いてまわる。点検(tools/check/yomi.mjs・buttons.mjs・forms.mjs)が使う
import { DATA, MD, player } from '../docs/game.mjs';
const load = f => import(`../../src/scripts/${f}.js`),
  { P, fresh } = await load('core/store'),
  { auto } = await load('core/ui'),
  { residents } = await load('core/where'),
  { MENUS } = await load('systems/shop'),
  { openMenu } = await load('systems/menu');
/** 画面の名前 → 開く命令 */
export const OPEN = { 手帳: openMenu, ...Object.fromEntries(Object.values(MENUS).map(m => [m.t, m.f])) };
/** 表 o の名前のすべてに、v を付けた記録 */
export const every = (o, v = 1) => Object.fromEntries(Object.keys(o).map(k => [k, v]));
/** 記録を d にして始める */
export const begin = d => (P(player).d = { ...fresh(), cls: Object.keys(DATA.CLASSES)[0], ...structuredClone(d) });
/** 画面 open を開き、ボタンを2つ先まで、あらゆる順に押す。1つの順ごとに、開いた画面 {title, body, buttons} の並びを返す。
 *  どの順も、記録 d から始める。only を渡すと、はじめに押すボタンを、その文に合う物だけにする */
export async function tour(open, d, only = /** @type {RegExp | null} */ (null)) {
  const out = [],
    todo = [[]];
  for (const press of todo) {
    const seen = [];
    let i = 0;
    begin(d);
    auto.fn = (_, s) => {
      seen.push(s);
      if (s.kind === 'page') return { selection: 0 };
      if (i < press.length) return { selection: press[i++] };
      if (i++ === press.length && i < 3)
        (s.buttons ?? []).forEach((b, k) => (press.length || !only || only.test(b)) && todo.push([...press, k]));
      return { canceled: true };
    };
    await open(player);
    out.push(seen);
  }
  return out;
}
for (const id in DATA.LIFE) residents.set(id, { to: Object.keys(MD.spots)[0], act: 0, pose: 0 });

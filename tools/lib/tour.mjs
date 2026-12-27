// 手帳・店・会話などの画面を、代用品の世界で開いてまわる。点検(tools/check/yomi.mjs・buttons.mjs・forms.mjs)が使う
import { DATA, MD, player } from '../docs/game.mjs';
const load = f => import(`../../src/scripts/${f}.js`),
  { P, fresh } = await load('core/store'),
  { auto } = await load('core/ui'),
  { residents } = await load('core/where'),
  { MENUS, restHome } = await load('systems/shop'),
  { talk, ring } = await load('systems/dialogue'),
  { openWarp } = await load('systems/warp'),
  { openMenu } = await load('systems/menu');
/** 画面の名前 → 開く命令 */
export const OPEN = { 手帳: openMenu, ...Object.fromEntries(Object.values(MENUS).map(m => [m.t, m.f])) };
/** 表 o の名前のすべてに、v を付けた記録 */
export const every = (o, v = 1) => Object.fromEntries(Object.keys(o).map(k => [k, v]));
/** 記録を d にして始める */
export const begin = d => (P(player).d = { ...fresh(), cls: Object.keys(DATA.CLASSES)[0], ...structuredClone(d) });
/** 画面 open を開き、ボタンを deep 回まで、あらゆる順に押す。1つの順ごとに、開いた画面 {title, body, buttons} の並びを返す。
 *  どの順も、記録 d から始める。only を渡すと、はじめに押すボタンを、その文に合う物だけにする */
export async function tour(open, d, only = /** @type {RegExp | null} */ (null), deep = 2) {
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
      if (i++ === press.length && i <= deep)
        (s.buttons ?? []).forEach((b, k) => (press.length || !only || only.test(b)) && todo.push([...press, k]));
      return { canceled: true };
    };
    await open(player);
    out.push(seen);
  }
  return out;
}
for (const id in DATA.LIFE)
  residents.set(id, { to: Object.keys(MD.spots)[0], act: '', pose: 0, loc: { x: 0, y: 0, z: 0 } });
/** 日課 v に出てくる、[居場所の名前, そこでのしぐさ] のすべて */
const stays = v => {
  const s = MD.spots[typeof v === 'string' ? v : typeof v?.[1] === 'number' ? v[0] : ''];
  if (s) return typeof v === 'string' ? [[v, s.act ?? '']] : [[v[0], v[2]?.act ?? s.act ?? '']];
  return v && typeof v === 'object' ? Object.values(v).flatMap(stays) : [];
};
/** 手帳と店の画面を、どの職業・装飾品・敵・住人の居場所でも開いてまわる。開いた画面の並びを、1つずつ返す */
export async function* round() {
  const { LIFE, CLASSES, SKILLS, ACCS, MATS, ENEMIES, BOSSES, LIGHTS, LIGHT_IDS, NPCS, STEP } = DATA,
    look = async function* (at, d, only = null) {
      yield* await tour(OPEN[at], d, only);
    },
    accs = Object.keys(ACCS),
    foes = Object.keys(ENEMIES),
    /** 数字の桁がいちばん多くなる、旅の終わりの記録 */
    rich = { mats: every(MATS, 999), gold: 9999999, lv: 40, ap: 100, sp: 40, book: every({ ...ENEMIES, ...BOSSES }) };
  for (const cls of Object.keys(CLASSES)) {
    for (const l of [1, 5]) yield* look('手帳', { ...rich, cls, main: STEP.FREE, sk: every(SKILLS, l) }, /能力/);
    yield* look('手帳', { ...rich, cls, main: STEP.FREE, flags: { frail: 1 } }, /能力/);
    yield* look('手帳', { cls, main: STEP.LIGHTS }, /能力/);
  }
  for (const [i, a] of accs.entries())
    yield* look('手帳', { main: STEP.FREE, accOwn: accs, acc: [a, accs[(i + 1) % accs.length]] }, /装備/);
  for (const track of LIGHT_IDS) yield* look('手帳', { main: STEP.LIGHTS, track }, /クエスト/);
  for (const main of [STEP.FOREST, STEP.FORGE]) yield* look('手帳', { main }, /クエスト/);
  yield* look('手帳', { main: STEP.LIGHTS }, /地図|設定|図鑑|遊び方/);
  yield* look('手帳', { ...rich, main: STEP.FREE }, /図鑑/);
  // 店。装備と品ぞろえは、はじめ・途中・終わりで見る
  const LIT = every(LIGHTS);
  for (const at in OPEN)
    if (at !== '手帳')
      for (const cls of Object.keys(CLASSES))
        for (const [main, clear, T] of [
          [STEP.TABLE, {}, 1],
          [STEP.LIGHTS, {}, 3],
          [STEP.FREE, LIT, 6],
        ])
          yield* look(at, { ...rich, cls, main, clear, aT: T, wT: T });
  // 本編で装備を作っている間は、店の画面に手引きが付く
  for (const [wT, aT] of [
    [1, 1],
    [2, 1],
    [1, 2],
    [2, 2],
  ])
    for (const { t } of [MENUS.smith, MENUS.armorer]) yield* look(t, { ...rich, main: STEP.FORGE, wT, aT });
  // 受けている依頼は、どの敵でも
  for (let i = 0; i < foes.length; i += 3)
    for (const c of [0, 12])
      yield* look('ギルドの仕事', { main: STEP.FREE, hunts: foes.slice(i, i + 3).map(k => ({ k, n: 12, c })) });
  // 街の人: 日課に出てくる居場所としぐさのすべてと、そこへ歩いている途中を見る
  const all = Object.fromEntries(
      Object.keys(LIFE).map(id => [
        id,
        [
          ...new Map(
            stays(LIFE[id]).map(([to, act]) => [MD.spots[to].place + act + MD.spots[to].pose, { to, act }]),
          ).values(),
        ],
      ]),
    ),
    most = Math.max(...Object.values(all).map(l => l.length)),
    was = new Map(residents);
  for (let i = 0; i < most; i++)
    for (const path of [null, []]) {
      for (const id in LIFE) {
        const n = all[id][i % all[id].length];
        residents.set(id, { ...n, path, pose: MD.spots[n.to].pose ?? 0 });
      }
      yield* look('手帳', { main: STEP.FREE, heard: every(NPCS, [0]) }, /街の人/);
    }
  for (const [id, r] of was) residents.set(id, r);
}
/** round で開かない画面を開いてまわる: 頼みごとのどの段階でもの会話、眠っている人、留守の店の呼び鈴、星門、灯守の家のベッド、やり直しの確認 */
export async function* talks() {
  const { SUBS, MATS, ENEMIES, LIGHTS, STEP, POSE } = DATA,
    end = { main: STEP.FREE, clear: every(LIGHTS), warps: Object.keys(MD.warps) };
  for (const [k, s] of Object.entries(SUBS))
    for (const now of [
      {},
      { sub: { [k]: 0 } }, // 引き受けた
      { sub: { [k]: s.n }, mats: every(MATS, 99), book: every(ENEMIES) }, // やりとげた
    ])
      for (const id of [s.npc, ...(s.who ?? [])]) yield* await tour(p => talk(p, id), { ...end, ...now });
  for (const [id, l] of Object.entries(MD.bells)) {
    yield* await tour(p => ring(p, id, l), end);
    const n = residents.get(id);
    residents.set(id, { ...n, pose: POSE.sleep });
    yield* await tour(p => talk(p, id), end);
    residents.set(id, n);
  }
  yield* await tour(p => openWarp(p, null), end);
  yield* await tour(restHome, end);
  yield* await tour(openMenu, end, /設定/, 3);
}
/** デバッグの画面(src/debug)を開いてまわる。確認用のワールドにだけ付く */
export async function* debug() {
  const { openDebug } = await import('../../src/debug/debug.js'),
    { ACCS, CLASSES, STEP } = DATA;
  yield* await tour(openDebug, { cls: null }, null, 1);
  yield* await tour(openDebug, { main: STEP.LIGHTS }, null, 1);
  // 数字の桁がいちばん多いとき
  const rich = { main: STEP.FREE, gold: 9999999, mats: every(DATA.MATS, 999), accOwn: Object.keys(ACCS) };
  yield* await tour(openDebug, rich, null, 1);
  for (const cls of Object.keys(CLASSES)) yield* await tour(openDebug, { cls }, /物語/, 2);
}

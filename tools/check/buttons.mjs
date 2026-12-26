// ボタンの字の点検: node tools/check/buttons.mjs  (npm run check の中でも動く)
//   ボタンの枠には2行しか入らず、はみ出した字は、黙って切れるか「…」になる。手帳と店の画面を代用品の世界で開いてまわり、
//   どの職業・装飾品・敵・住人の居場所でも、2行に収まるかを見る。会話のボタンは、頼みごとの表から見る
import { DATA, MD, icons } from '../docs/game.mjs';
import { OPEN, every, tour } from '../lib/tour.mjs';
const { rows } = await import('../../src/scripts/core/ruby.js'),
  { residents } = await import('../../src/scripts/core/where.js'),
  { ACT, POSE, LIFE } = DATA,
  { CLASSES, SKILLS, ACCS, MATS, ENEMIES, BOSSES, LIGHTS, LIGHT_IDS, NPCS, SUBS, STEP } = DATA,
  bad = new Set();
icons.w = '\ue1a0'; // アイコンも、字と並んで幅をとる
let n = 0;
const see = (at, b) => {
  n++;
  if (rows(b) > 2)
    bad.add(`${at}: ボタンの字が${rows(b)}行になる(2行まで): ${b.replace(/§./g, '').replace('\n', ' / ')}`);
};
/** 記録 d で画面 at を開いてまわり、出たボタンをすべて見る */
const look = async (at, d, only = null) => {
  for (const l of await tour(OPEN[at], d, only))
    for (const s of l) if (s.kind === 'menu') for (const b of s.buttons) see(`画面「${s.title}」`, b);
};
const accs = Object.keys(ACCS),
  foes = Object.keys(ENEMIES),
  /** 数字の桁がいちばん多くなる、旅の終わりの記録 */
  rich = { mats: every(MATS, 999), gold: 9999999, lv: 40, ap: 100, sp: 40, book: every({ ...ENEMIES, ...BOSSES }) };
for (const cls of Object.keys(CLASSES)) {
  for (const l of [1, 5]) await look('手帳', { ...rich, cls, main: STEP.FREE, sk: every(SKILLS, l) }, /能力/);
  await look('手帳', { ...rich, cls, main: STEP.FREE, flags: { frail: 1 } }, /能力/);
  await look('手帳', { cls, main: STEP.LIGHTS }, /能力/);
}
for (const [i, a] of accs.entries())
  await look('手帳', { main: STEP.FREE, accOwn: accs, acc: [a, accs[(i + 1) % accs.length]] }, /装備/);
for (const track of LIGHT_IDS) await look('手帳', { main: STEP.LIGHTS, track }, /クエスト/);
await look('手帳', { main: STEP.LIGHTS }, /設定|図鑑/);
await look('手帳', { ...rich, main: STEP.FREE }, /図鑑/);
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
        await look(at, { ...rich, cls, main, clear, aT: T, wT: T });
// 受けている依頼は、どの敵でも
for (let i = 0; i < foes.length; i += 3)
  for (const c of [0, 12])
    await look('ギルドの仕事', { main: STEP.FREE, hunts: foes.slice(i, i + 3).map(k => ({ k, n: 12, c })) });
// 街の人: 日課で行く所のすべてで、していることと、歩いている途中を見る
{
  const spots = Object.fromEntries(
      Object.keys(LIFE).map(id => [
        id,
        [
          ...new Set(
            JSON.stringify(LIFE[id])
              .match(/"[a-z][a-z0-9_]*"/g)
              .map(s => s.slice(1, -1)),
          ),
        ].filter(s => MD.spots[s]),
      ]),
    ),
    most = Math.max(...Object.values(spots).map(l => l.length)),
    was = new Map(residents);
  for (let i = 0; i < most; i++)
    for (const path of [null, []]) {
      for (const id in LIFE) {
        const to = spots[id][i % spots[id].length],
          s = MD.spots[to];
        residents.set(id, { to, path, act: ACT[s.act ?? ''] ?? 0, pose: s.pose ?? 0 });
      }
      await look('手帳', { main: STEP.FREE, heard: every(NPCS, [0]) }, /街の人/);
    }
  for (const [id, r] of was) residents.set(id, r);
}
for (const s of Object.values(SUBS)) {
  for (const t of ['報告する', '頼みごと', s.hand].filter(Boolean))
    see(`頼みごと「${s.name}」`, `${icons.w} ${t}\n${s.name}`);
}
if (n < 1000) bad.add(`ボタンを${n}個しか見ていない(tools/check/buttons.mjs の見てまわり方を直す)`);
console.log([...bad].join('\n') || `ボタン${n}個は、どれも2行に収まります`);
process.exitCode = bad.size ? 1 : 0;

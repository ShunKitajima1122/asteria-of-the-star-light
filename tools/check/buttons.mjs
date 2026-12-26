// ボタンの字の点検: node tools/check/buttons.mjs  (npm run check の中でも動く)
//   ボタンの枠には2行しか入らず、はみ出した字は、黙って切れるか「…」になる。手帳と店の画面を代用品の世界で開いてまわり、
//   どの職業・装飾品・敵・住人の居場所でも、2行に収まるかを見る。会話のボタンは、頼みごとの表から見る
import { DATA, icons } from '../docs/game.mjs';
import { round } from '../lib/tour.mjs';
const { rows } = await import('../../src/scripts/core/ruby.js'),
  bad = new Set();
icons.w = '\ue1a0'; // アイコンも、字と並んで幅をとる
let n = 0;
const see = (at, b) => {
  n++;
  if (rows(b) > 2)
    bad.add(`${at}: ボタンの字が${rows(b)}行になる(2行まで): ${b.replace(/§./g, '').replace('\n', ' / ')}`);
};
for await (const l of round())
  for (const s of l) if (s.kind === 'menu') for (const x of s.buttons) see(`画面「${s.title}」`, x);
for (const s of Object.values(DATA.SUBS)) {
  for (const t of ['報告する', '頼みごと', s.hand].filter(Boolean))
    see(`頼みごと「${s.name}」`, `${icons.w} ${t}\n${s.name}`);
}
if (n < 1000) bad.add(`ボタンを${n}個しか見ていない(tools/check/buttons.mjs の見てまわり方を直す)`);
console.log([...bad].join('\n') || `ボタン${n}個は、どれも2行に収まります`);
process.exitCode = bad.size ? 1 : 0;

// ボタンの字の点検: node tools/check/buttons.mjs  (npm run check の中でも動く)
//   手帳・店・会話などの画面を代用品の世界で開いてまわり、どの職業・装飾品・敵・住人の居場所・頼みごとの段階でも、次のとおりかを見る
//   1. 2行に収まるか。ボタンの枠には2行しか入らず、はみ出した字は、黙って切れるか「…」になる
//   2. 色が付いていないか(わけは、core/ruby.js の tinted)
import { icons } from '../docs/game.mjs';
import { debug, round, talks } from '../lib/tour.mjs';
const { rows, tinted } = await import('../../src/scripts/core/ruby.js'),
  bad = new Set();
icons.w = '\ue1a0'; // アイコンも、字と並んで幅をとる
let n = 0;
const see = (at, b) => {
  n++;
  const t = b.replace(/§./g, '').replace('\n', ' / ');
  if (rows(b) > 2) bad.add(`${at}: ボタンの字が${rows(b)}行になる(2行まで): ${t}`);
  if (tinted(b)) bad.add(`${at}: ボタンの字に、色の印がある(付けると読めない): ${t}`);
};
for (const all of [round(), talks(), debug()])
  for await (const l of all)
    for (const s of l)
      if (s.kind === 'menu') for (const x of s.buttons) see(`画面「${s.title.replace(/§./g, '')}」`, x);
if (n < 1000) bad.add(`ボタンを${n}個しか見ていない(tools/check/buttons.mjs の見てまわり方を直す)`);
console.log([...bad].join('\n') || `ボタン${n}個は、どれも2行に収まり、色も付いていません`);
process.exitCode = bad.size ? 1 : 0;

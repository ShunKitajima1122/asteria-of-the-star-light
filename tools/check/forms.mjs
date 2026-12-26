// 画面に渡す文の点検: node tools/check/forms.mjs  (npm run check の中でも動く)
//   手帳と店の画面を代用品の世界で開いてまわり、ゲームに渡した文を見る
//   「%」を、チャットと画面には2つ続けて、見出しと画面の下には1つのまま渡しているか(core/ruby.js の percent)
import { any, own } from '../lib/stub.mjs';
const bad = new Set(),
  /** ゲームに渡した文 [出した命令, 文] */
  sent = /** @type {[string, string][]} */ ([]);
/** 命令に渡された文をすべて書きとめる、画面の代用品 */
const form = new Proxy(
  {},
  {
    get:
      (_, k) =>
      (...a) => {
        for (const t of a.flat()) if (typeof t === 'string') sent.push([String(k), t]);
        return form;
      },
  },
);
own.ActionFormData = own.ModalFormData = function () {
  return form;
};
const { DATA } = await import('../docs/game.mjs'),
  { OPEN, every, tour } = await import('../lib/tour.mjs'),
  load = f => import(`../../src/scripts/${f}.js`),
  { plain } = await load('core/ruby'),
  { banner, footer, tell } = await load('core/screen'),
  { modal } = await load('core/ui'),
  { STEP, CLASSES, MATS } = DATA;
const show = t => plain(t).replace(/§./g, '').replaceAll('\n', ' / ');

let n = 0;
/** 渡した文 t の「%」が、times 個ずつ続いているか */
const signs = (at, t, times) => {
  for (const [s] of t.matchAll(/%+/g)) {
    n++;
    if (s.length !== times)
      bad.add(`${at}: 「%」は${times > 1 ? '2つ続けて' : '1つのまま'}渡す(core/ruby.js の percent): ${show(t)}`);
  }
};
{
  const p = any({
    sendMessage: t => signs('チャット', t, 2),
    onScreenDisplay: any({
      setTitle: (t, o) => [t, o.subtitle].forEach(x => signs('見出し', x, 1)),
      setActionBar: t => signs('画面の下', t, 1),
    }),
  });
  tell(p, '攻撃力+10%');
  footer(p, '攻撃力+10%');
  banner(p, '攻撃力+10%', '守り+10%');
  if (n !== 4) bad.add('チャット・見出し・画面の下に出した「%」を、見つけられない(tools/check/forms.mjs の見方を直す)');
}

const look = async (at, d) => {
  sent.length = 0;
  await tour(OPEN[at], d);
  for (const [k, t] of sent) signs(`画面「${at}」の ${k}`, t, 2);
};
for (const cls of Object.keys(CLASSES))
  for (const at in OPEN)
    await look(at, { cls, main: STEP.FREE, lv: 40, gold: 9999, mats: every(MATS, 9), flags: { frail: 1 } });
// 設定の入力の画面
sent.length = 0;
await modal(
  any(),
  '10%',
  [
    { k: 'toggle', t: '10%' },
    { k: 'slider', t: '10%', min: 0, max: 1 },
    { k: 'list', t: '10%', list: ['10%'] },
  ],
  '10%',
);
for (const [k, t] of sent) signs(`入力の画面の ${k}`, t, 2);
if (sent.length !== 6) bad.add(`入力の画面に渡した文が、6つではなく${sent.length}`);

if (n < 200) bad.add(`「%」を${n}個しか見ていない(tools/check/forms.mjs の見てまわり方を直す)`);
console.log([...bad].join('\n') || `「%」${n}個は、正しく出ます`);
process.exitCode = bad.size ? 1 : 0;

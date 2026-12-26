// 画面に渡す文の点検: node tools/check/forms.mjs  (npm run check の中でも動く)
//   手帳と店の画面を代用品の世界で開いてまわり、ゲームに渡した文を見る。会話は、文の表から見る
//   1. 「%」を、チャットと画面には2つ続けて、見出しと画面の下には1つのまま渡しているか(core/ruby.js の percent)
//   2. 長い行を分けても(core/ruby.js の wrap)、字が欠けず、フリガナが漢字の上にあるか。1、2字だけが次の行に残らないか
//   3. 持ち物の説明(core/ruby.js の lore)に、画面の右へはみ出す長い行がないか
import { marked } from '../../generator/yomi.mjs';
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
  { LINE, lore, plain, width, wrap } = await load('core/ruby'),
  { banner, footer, tell } = await load('core/screen'),
  { modal } = await load('core/ui'),
  { STEP, CLASSES, ITEMS, MATS, SKILLS } = DATA;
const show = t => plain(t).replace(/§./g, '').replaceAll('\n', ' / ');

// ---- 「%」----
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

// ---- 長い行 ----
for (const w in DATA.YOMI)
  for (let k = 0; k < LINE; k++)
    if (!wrap(`${'字'.repeat(k)}{${w}}${'字'.repeat(k)}`).includes(`{${w}}`))
      bad.add(`読みの印 {${w}} の途中で、行が分かれる`);
let lines = 0;
/** 文 t を分けた行に、1、2字だけ次の行へ残る物がないか */
const tail = (at, t) => {
  for (const l of wrap(t).split('\n')) {
    lines++;
    const over = width(l) % LINE;
    if (width(l) > LINE && over && over <= 2)
      bad.add(`${at}: 最後の${over}字だけが次の行に残る(「、」か改行を足す): ${show(l)}`);
  }
};
/** 印とフリガナの行と空白をのぞいた文。フリガナが漢字の上になければ、marked が例外にする */
const bare = t => marked(t).replace(/[\s{}]/g, '');
const look = async (at, d) => {
  sent.length = 0;
  const l = (await tour(OPEN[at], d)).flat().filter(s => s.kind !== 'modal'),
    bodies = sent.filter(([k]) => k === 'body').map(([, t]) => t);
  for (const [k, t] of sent) signs(`画面「${at}」の ${k}`, t, 2);
  if (l.length !== bodies.length)
    bad.add(`画面「${at}」: 渡した本文${bodies.length}と、開いた画面${l.length}の数が合わない`);
  l.forEach((s, i) => {
    const where = `画面「${s.title}」`;
    try {
      if (bare(bodies[i].replaceAll('%%', '%')) !== bare(s.body))
        bad.add(`${where}: 行を分けたら、字が変わった: ${show(s.body)}`);
      tail(where, marked(s.body));
    } catch (e) {
      bad.add(`${where}: ${e.message}`);
    }
  });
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
/** 表 v の中の文を、すべて見る */
const dig = (at, v) => {
  if (typeof v === 'string') tail(at, v);
  else if (v && typeof v === 'object') for (const k in v) dig(`${at}.${k}`, v[k]);
};
for (const k of ['NPCS', 'SUBS', 'STARS', 'STAR_LATER', 'STAR_REWARDS']) dig(k, DATA[k]);
DATA.MAIN.forEach((m, i) => dig(`MAIN.${i}`, m.pages));

// ---- 持ち物の説明 ----
for (const { name, desc } of [...Object.values(SKILLS), ...Object.values(ITEMS)])
  for (const l of lore(desc))
    if (width(l) > LINE)
      bad.add(`「${name}」の説明の行が${width(l)}字ある(${LINE}字まで。「、」を足すか、短くする): ${show(l)}`);

if (n < 200 || lines < 2000)
  bad.add(`「%」を${n}個、行を${lines}しか見ていない(tools/check/forms.mjs の見てまわり方を直す)`);
console.log([...bad].join('\n') || `「%」${n}個と、${lines}行は、正しく出ます`);
process.exitCode = bad.size ? 1 : 0;

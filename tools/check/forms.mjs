// 画面に渡す文の点検: node tools/check/forms.mjs  (npm run check の中でも動く)
//   手帳と店の画面を代用品の世界で開いてまわり、ゲームに渡した文を見る。会話は、文の表から見る
//   1. 「%」を、チャットと画面には2つ続けて、見出しと画面の下には1つのまま渡しているか(core/ruby.js の percent)
//   2. 長い行を分けても(core/ruby.js の wrap)、字が欠けず、フリガナが漢字の上にあるか
//      1、2字だけの行、空の行、「、」や「。」で始まる行ができないか
//   3. 持ち物の説明(core/ruby.js の lore)に、画面の右へはみ出す長い行がないか
import { marked } from '../../generator/yomi.mjs';
import { any, own } from '../lib/stub.mjs';
const bad = new Set(),
  /** もう見た文 */
  seen = new Set(),
  /** ゲームに渡した本文。画面を開いた順に並ぶ */
  bodies = /** @type {string[]} */ ([]);
let sent = 0;
/** 命令に渡された文をすべて見る、画面の代用品 */
const form = new Proxy(
  {},
  {
    get:
      (_, k) =>
      (...a) => {
        for (const t of a.flat())
          if (typeof t === 'string') {
            sent++;
            if (k === 'body') bodies.push(t);
            signs(`画面の ${String(k)}`, t, 2);
          }
        return form;
      },
  },
);
own.ActionFormData = own.ModalFormData = function () {
  return form;
};
const { DATA } = await import('../docs/game.mjs'),
  { debug, round } = await import('../lib/tour.mjs'),
  load = f => import(`../../src/scripts/${f}.js`),
  { LINE, lore, plain, stray, width, wrap } = await load('core/ruby'),
  { banner, footer, solo, tell } = await load('core/screen'),
  { auto, modal } = await load('core/ui'),
  { ITEMS, SKILLS } = DATA;
const show = t => plain(t).replace(/§./g, '').replaceAll('\n', ' / ');

// ---- 「%」----
let n = 0;
/** 渡した文 t の「%」が、times 個ずつ続いているか */
function signs(at, t, times) {
  if (seen.has(times + t)) return;
  seen.add(times + t);
  for (const [s] of t.matchAll(/%+/g)) {
    n++;
    if (s.length !== times)
      bad.add(`${at}: 「%」は${times > 1 ? '2つ続けて' : '1つのまま'}渡す(core/ruby.js の percent): ${show(t)}`);
  }
}
{
  const p = any({
    sendMessage: t => signs('チャット', t, 2),
    onScreenDisplay: any({
      setTitle: (t, o) => [t, o.subtitle ?? ''].forEach(x => signs('見出し', x, 1)),
      setActionBar: t => signs('画面の下', t, 1),
    }),
  });
  tell(p, '攻撃力+10%');
  banner(p, '攻撃力+20%', '守り+30%');
  footer(p, '攻撃力+40%');
  solo(p, '攻撃力+50%');
  if (n !== 5) bad.add('チャット・見出し・画面の下に出した「%」を、見つけられない(tools/check/forms.mjs の見方を直す)');
  // 設定の入力の画面。何も押さずに閉じる
  const was = sent;
  auto.fn = () => ({ canceled: true });
  await modal(
    p,
    '10%',
    [
      { k: 'toggle', t: '20%' },
      { k: 'slider', t: '30%', min: 0, max: 1 },
      { k: 'list', t: '40%', list: ['50%'] },
    ],
    '60%',
  );
  if (sent !== was + 6) bad.add(`入力の画面に渡した文が、6つではなく${sent - was}`);
}

// ---- 長い行 ----
for (const w in DATA.YOMI)
  for (let k = 0; k < LINE; k++)
    if (!wrap(`${'字'.repeat(k)}{${w}}${'字'.repeat(k)}`).includes(`{${w}}`))
      bad.add(`読みの印 {${w}} の途中で、行が分かれる`);
let lines = 0;
/** 文 t を分けた行に、おかしな所がないか */
const tail = (at, t) => {
  for (const line of t.split('\n'))
    for (const [i, l] of wrap(line).split('\n').entries()) {
      lines++;
      const over = width(l) % LINE,
        s = show(l).trim();
      if (width(l) > LINE && over && over <= 2)
        bad.add(`${at}: 最後の${over}字だけが次の行に残る(「、」か改行を足す): ${s}`);
      if (stray(l) || (i && /^[、。」)]/.test(s)))
        bad.add(`${at}: 行の頭に、「、」や「。」が来る(「、」か改行を足す): ${s}`);
      if (!s && (i || show(line).trim())) bad.add(`${at}: 行を分けたら、空の行ができた: ${show(line)}`);
    }
};
/** 印とフリガナの行と空白をのぞいた文。フリガナが漢字の上になければ、marked が例外にする */
const bare = t => marked(t).replace(/[\s{}]/g, '');
let screens = 0;
for (const all of [round(), debug()])
  for await (const l of all)
    for (const s of l) {
      if (s.kind === 'modal') continue;
      const body = bodies.shift() ?? '',
        at = `画面「${s.title}」`;
      if (seen.has(at + s.body)) continue;
      seen.add(at + s.body);
      screens++;
      try {
        if (bare(body.replaceAll('%%', '%')) !== bare(s.body))
          bad.add(`${at}: 行を分けたら、字が変わった: ${show(s.body)}`);
        tail(at, marked(s.body));
      } catch (e) {
        bad.add(`${at}: ${e.message}`);
      }
    }
if (bodies.length) bad.add(`渡した本文のうち${bodies.length}個を、開いた画面と合わせられない`);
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

if (n < 100 || screens < 500 || lines < 5000)
  bad.add(`「%」を${n}個、画面を${screens}、行を${lines}しか見ていない(tools/check/forms.mjs の見てまわり方を直す)`);
console.log([...bad].join('\n') || `「%」${n}個と、${screens}画面・${lines}行は、正しく出ます`);
process.exitCode = bad.size ? 1 : 0;

// 場面の字幕の点検: node tools/check/titles.mjs  (npm run check の中でも動く)
//   始まり・星灯・光の橋・結末の場面を代用品の世界で動かして、中央の見出しを見る
//   1. 大きい文字の1行が、TITLE 字までか(core/ruby.js)。長いと画面の端で折られ、「。」だけが次の行に残る
//   2. 小さい文字のない見出しを、前の小さい文字が消えてから出しているか(core/screen.js の solo)
import { DATA, DG, MD, captions, player, run, watch } from '../docs/game.mjs';
import { begin, every } from '../lib/tour.mjs';
const load = f => import(`../../src/scripts/${f}.js`),
  { TITLE, plain, width } = await load('core/ruby'),
  { gainExp } = await load('core/stats'),
  { onBossDown } = await load('systems/story'),
  bad = [],
  scenes = captions();
// ノクスを倒すと「レベルアップ!」が出て、消えないうちに結末が始まる。ゼフィルと戦った人は、字幕が1つ多い
for (const [who, flags] of /** @type {[string, any][]} */ ([
  ['一人で', {}],
  ['ゼフィルと', { spirit_boss_nox: 5 }],
])) {
  begin({ main: DATA.STEP.NOX, lv: 30, clear: every(DATA.LIGHTS), flags });
  scenes[`${who}ノクスを倒したあと`] = watch(() => {
    gainExp(player, 1e6);
    onBossDown(DG.castle, DG.castle.last, null, MD.cape, [player]);
    run(900);
  }).filter(o => o.k === 'title');
}
let n = 0;
for (const [at, l] of Object.entries(scenes))
  l.forEach((o, i) => {
    n++;
    const t = plain(o.t).replace(/§./g, '');
    for (const line of t.split('\n'))
      if (width(line) > TITLE) bad.push(`${at}: 大きい文字の1行が${width(line)}字ある(${TITLE}字まで): ${line}`);
    const left = !o.sub && l.slice(0, i).find(x => x.sub && x.to > o.from);
    if (left) bad.push(`${at}: 「${plain(left.sub)}」が消える前に、小さい文字のない「${t}」を出している`);
  });
const zephyr = scenes['ゼフィルとノクスを倒したあと'].filter(o => o.t.includes('ゼフィル')).length;
if (n < 24 || zephyr !== 1) bad.push(`字幕を${n}個しか見ていない(tools/check/titles.mjs の見方を直す)`);
console.log(bad.join('\n').replace(/§./g, '') || `字幕${n}個の長さと順は、正しく出ます`);
process.exitCode = bad.length ? 1 : 0;

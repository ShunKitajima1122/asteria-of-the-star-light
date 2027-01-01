// 点検: npm run check   (先に npm run build。30秒ほどで終わる)
//   書式・型・パックの中の参照・粒子・スクリプトの読み込み・仕様書・リポジトリの中身を調べ、1つでも問題があれば失敗で終わる
//   本体のファイルと照らし合わせて名前の一覧を更新する: npm run check -- --vanilla "<本体のリソースパックのフォルダー>"
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { ROOT, args, readJson, walk } from '../lib/files.mjs';
import { checkPacks } from './packs.mjs';
import { checkParticles } from './particles.mjs';
import { checkRepo, checkWorldAge } from './repo.mjs';
import { fromList, fromGame } from './vanilla.mjs';
import { page } from '../release/page.mjs';
import { checkDay } from './day.mjs';
import { checkBeat } from './beat.mjs';
import { checkGlide } from './glide.mjs';
import { checkSky } from './sky.mjs';
import { checkGifts } from './gifts.mjs';
import { checkStars } from './stars.mjs';
import { BOSSES } from '../../src/scripts/data/enemies.js';

const opt = args(),
  BP = path.join(ROOT, 'build/BP'),
  RP = path.join(ROOT, 'build/RP');
/** Nodeのスクリプトを動かして、出力を受け取る */
const node = (...a) =>
  new Promise(done => {
    const p = spawn(process.execPath, a, { cwd: ROOT });
    let out = '';
    for (const s of [p.stdout, p.stderr]) s.setEncoding('utf8').on('data', d => (out += d));
    p.on('close', code => done({ code, out: out.replace(/\x1b\[[0-9;]*m/g, '').trim() }));
  });
const bin = (pack, file) => path.join(ROOT, 'node_modules', pack, file);
let failed = 0;
/** f は、見つけた問題の一覧(なければ空)を返す */
const item = async (name, f) => {
  const t = Date.now();
  let bad;
  try {
    bad = await f();
  } catch (e) {
    bad = [String(e?.stack ?? e)];
  }
  if (bad.length) failed++;
  console.log(`${bad.length ? '✕' : '○'} ${name} (${((Date.now() - t) / 1000).toFixed(1)}秒)`);
  for (const b of bad.slice(0, 30)) console.log('    ' + b.replace(/\n/g, '\n    '));
  if (bad.length > 30) console.log(`    ほか${bad.length - 30}件`);
};

if (!fs.existsSync(path.join(ROOT, 'build/mapdata.json'))) {
  console.error('先に npm run build を実行してください');
  process.exit(1);
}
if (!fs.existsSync(path.join(ROOT, 'docs/spec.html')))
  await item('仕様書を初めて作る', async () => {
    const r = await node('tools/docs/index.mjs');
    return r.code ? r.out.split('\n') : [];
  });
await item('世界は、いまのコードから作った物か', () => checkWorldAge());
// パックは今のコードで作り直す。画面に出す文字とアイコンの検査は、この中で行われる
await item('パックの作成(文字とアイコンの検査を含む)', async () => {
  const r = await node('generator/packs.mjs');
  // 検査からの知らせは、文だけを出す。思わぬ止まり方をしたときは、場所が分かるように全部出す
  return r.code ? [/^Error: ([\s\S]*?)\n\s+at /m.exec(r.out)?.[1] ?? r.out] : [];
});
await Promise.all([
  item('書式 (直すには npm run format)', async () => {
    const r = await node(bin('prettier', 'bin/prettier.cjs'), '--check', '.');
    if (!r.code) return [];
    const files = r.out.split('\n').filter(l => /^\[(warn|error)\]/.test(l) && !/Code style/.test(l));
    return files.length ? files : [r.out];
  }),
  item('型', async () => {
    const r = await node(bin('typescript', 'bin/tsc'), '-p', '.');
    return r.code ? r.out.split('\n') : [];
  }),
  // 本体の命令に長さをそのまま渡すと、斜めの先の壁を見落とす(docs/bedrock-notes.md)
  item('壁や床を、util.js の wall か clear で調べているか', () =>
    walk(path.join(ROOT, 'src'))
      .filter(f => f.endsWith('.js') && f !== 'scripts/core/util.js')
      .filter(f => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8').includes('getBlockFromRay'))
      .map(f => `src/${f}: getBlockFromRay は使わず、core/util.js の wall か clear で調べてください`),
  ),
  item('スクリプトの読み込みと、粒子に渡す変数', async () => {
    const r = await node('tools/check/load.mjs', path.join(BP, 'scripts'));
    try {
      return JSON.parse(r.out.split('\n').at(-1)).bad;
    } catch {
      return [r.out || '読み込みの点検が途中で止まりました'];
    }
  }),
  item('パックの中の参照', () => {
    const v = opt.vanilla ? fromGame(path.resolve(String(opt.vanilla))) : fromList(),
      r = checkPacks(BP, RP, v);
    if (opt.vanilla && !r.bad.length) v.save();
    for (const n of r.notes) console.log('  参考: ' + n);
    return r.bad;
  }),
  item('粒子の書き方', () => checkParticles(RP).bad),
  // デバッグの画面(src/debug)と試験の台本は、配る物に入れない
  item('配布用のパックに、確認用の物が入っていないか', () => {
    const { entry } = readJson(path.join(BP, 'manifest.json')).modules.find(m => m.type === 'script'),
      bad = [...walk(BP).filter(f => /debug|test|replay/i.test(f)), ...walk(RP).filter(f => /replay/i.test(f))];
    if (entry !== 'scripts/main.js') bad.push(`入口が ${entry}`);
    return bad.map(t => `${t}(generator/packs.mjs)`);
  }),
  item('住人の一日(居場所の重なり・立ち話・時間割り)', () => checkDay(readJson(path.join(ROOT, 'build/mapdata.json')))),
  item('仕事の音と、手の動きの拍', () => checkBeat()),
  item('観戦の、手足と仕掛けのなめらかさ', () => checkGlide()),
  item('夜が明けるまでの、空の明るさ', () => checkSky()),
  item('もらえる薬の数と、べんとうの出どころ', () => checkGifts(readJson(path.join(ROOT, 'build/mapdata.json')))),
  item('星のかけらの表', () => checkStars(readJson(path.join(ROOT, 'build/mapdata.json')))),
  item('言葉の読み', async () => {
    const r = await node('tools/check/yomi.mjs');
    return r.code ? r.out.split('\n') : [];
  }),
  item('場面の字幕の長さと、出る順', async () => {
    const r = await node('tools/check/titles.mjs');
    return r.code ? r.out.split('\n') : [];
  }),
  item('ボタンの字の長さと色', async () => {
    const r = await node('tools/check/buttons.mjs');
    return r.code ? r.out.split('\n') : [];
  }),
  item('予兆の光が、当たる所を覆っているか', async () => {
    const r = await node('tools/check/tells.mjs');
    return r.code ? r.out.split('\n') : [];
  }),
  // 時間がかかるので、ボスごとに分けて、同時に動かす
  item('ボスの技を、予兆を見てから走ってよけられるか', async () => {
    const l = await Promise.all(Object.keys(BOSSES).map(k => node('tools/check/dodge.mjs', k)));
    return l.flatMap(r => (r.code ? r.out.split('\n') : []));
  }),
  item('画面に渡す文の、「%」と長い行', async () => {
    const r = await node('tools/check/forms.mjs');
    return r.code ? r.out.split('\n') : [];
  }),
  item('仕様書とコードの食いちがい (直すには npm run docs)', async () => {
    const r = await node('tools/docs/index.mjs', '--check');
    return r.code ? r.out.split('\n') : [];
  }),
  item('配布済みのセーブの識別子と保存形式', async () => {
    const r = await node('tools/check/saves.mjs');
    return r.code ? r.out.split('\n') : [];
  }),
  item('ワールドの更新とセーブデータの保持', async () => {
    const r = await node('--test', 'tools/update/test.mjs', 'tools/update/legacy-test.mjs');
    return r.code ? r.out.split('\n') : [];
  }),
  item('リポジトリの中身', () => checkRepo()),
  item('配布ページの説明文と画像', () => page().bad),
]);
console.log(failed ? `\n${failed}項目で問題が見つかりました` : '\n問題はありません');
process.exitCode = failed ? 1 : 0;

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { readJson, ROOT } from '../lib/files.mjs';
import { baseCommit, changed, fingerprint, exec, git, main, node, npm, write } from './common.mjs';
import { plan } from './plan.mjs';
import { maps } from './review-map.mjs';

const dir = 'build/review';
const esc = v =>
  String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
async function content(root) {
  const data = async f => import(pathToFileURL(path.resolve(root, 'build/BP/scripts/data', f + '.js')).href);
  const { NPCS, PITCH } = await data('npcs'),
    { LIFE } = await data('life'),
    { SUBS, MAIN } = await data('quests'),
    { CHATS } = await data('chats');
  return { 住人: NPCS, 声: PITCH, 日課: LIFE, 頼みごと: SUBS, 本編: MAIN, 立ち話: CHATS };
}
export function textChanges(before, after) {
  const changed = [];
  function visit(a, b, at) {
    if (a === b) return;
    if (a && b && typeof a === 'object' && typeof b === 'object') {
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) visit(a[k], b[k], at + '.' + k);
    } else changed.push({ at, before: a ?? null, after: b ?? null });
  }
  for (const k of Object.keys(after)) visit(before[k], after[k], k);
  return changed;
}
const value = v => esc(typeof v === 'string' ? v : JSON.stringify(v));
function report({ base, p, diff, land, lines, checks, play }) {
  const image = (f, desc) =>
    '<figure><figcaption>' +
    esc(desc) +
    '</figcaption><img alt="' +
    esc(desc) +
    '" src="data:image/png;base64,' +
    fs.readFileSync(dir + '/' + f + '.png').toString('base64') +
    '"></figure>';
  const intro = [
    '# 星灯のアステリア　変更の確認',
    '',
    '比較元 ' +
      base.slice(0, 9) +
      '　変更ファイル ' +
      p.files.length +
      '　ブロック ' +
      land.total +
      '　会話や日課など ' +
      lines.length,
    '',
    '点検 ' + checks + '　自動プレイ ' + play + '（対象 ' + p.tests.length + ' 本）',
    '',
    ...diff.split('\n'),
  ].join('\n');
  write(dir + '/review.md', intro + '\n');
  const { x, y, z } = land.focus;
  const html = [
    '<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>星灯のアステリア　変更の確認</title><style>',
    fs.readFileSync('tools/dev/review.css', 'utf8'),
    '</style><main>',
    '<header><span>星灯のアステリア　/　' +
      esc(base.slice(0, 9)) +
      '</span><h1>変更の確認</h1><p>' +
      esc(p.groups.join(' ・ ')) +
      '</p></header>',
    '<section class="counts">' +
      [
        ['変更ファイル', p.files.length],
        ['ブロック', land.total],
        ['会話・日課など', lines.length],
        ['試験対象', p.tests.length],
      ]
        .map(([n, v]) => '<div>' + n + '<b>' + v + '</b></div>')
        .join('') +
      '</section>',
    '<h2>点検と試験</h2><p>点検　' + esc(checks) + '　 /　自動プレイ　' + esc(play) + '</p>',
    '<details><summary>試験の一覧</summary><pre>' +
      esc(p.tests.length ? 'npm test -- ' + p.tests.join(' ') : 'ゲーム内の試験は対象外') +
      '</pre></details>',
    '<h2>同じ視点で見比べる</h2><p>' +
      (land.total
        ? '変更が最も多い区画の中心　(' + [x, y, z].join(', ') + ')　高さ ' + (y + 9) + ' より上を省略'
        : 'ブロックの変更はありません。灯の街ルーメンを表示しています。') +
      '</p>',
    '<div class="pair">' + image('before', '変更前') + image('after', '変更後') + '</div>',
    '<h2>地形の変更</h2><p><i class="green"></i> 追加 ' +
      land.added +
      '　<i class="red"></i> 削除 ' +
      land.removed +
      '　<i class="yellow"></i> 置換 ' +
      land.changed +
      '</p>',
    '<p>真上から見た全域。地下の変更も表示し、同じ位置に追加と削除がある場合は黄色で示します。</p>',
    '<div class="triple">' +
      image('before-map', '変更前') +
      image('changes', '変更地点') +
      image('after-map', '変更後') +
      '</div>',
    '<h2>住人と物語</h2>',
    lines.length
      ? '<p>先頭から最大80行を表示。全件は review.json に収録。</p>' +
        lines
          .slice(0, 80)
          .map(
            l =>
              '<details open><summary>' +
              esc(l.at) +
              '</summary><div class="pair"><pre>' +
              value(l.before) +
              '</pre><pre>' +
              value(l.after) +
              '</pre></div></details>',
          )
          .join('')
      : '<p>台詞、立ち話、日課、声の高さ、本編と頼みごとの値に変更はありません。</p>',
    '<h2>配置とパック</h2><pre>' +
      esc(diff) +
      '</pre><details><summary>変更したファイル</summary><pre>' +
      esc(p.files.join('\n')) +
      '</pre></details>',
    '<footer>コードから描いた比較用の画像です。画面の見え方や操作感は、試遊用ワールドでも確認してください。</footer></main></html>',
  ].join('\n');
  write(dir + '/index.html', html);
}
main(async () => {
  const {
    values: v,
    positionals: [from],
  } = parseArgs({ allowPositionals: true, options: { base: { type: 'string' }, reuse: { type: 'boolean' } } });
  const base = baseCommit(v.base);
  if (!base) throw Error('比較元を --base で指定してください');
  const files = changed(base);
  if (!v.reuse) node('tools/dev/cli.mjs', 'verify', '--base', base);
  const checked = fs.existsSync('build/verify.json') ? readJson('build/verify.json') : null;
  const same =
    checked?.base === base &&
    checked.checks === '合格' &&
    JSON.stringify(checked.files) === JSON.stringify(files) &&
    checked.fingerprint === fingerprint(files);
  if (v.reuse && !same) throw Error('変更内容に対応する点検結果がありません。--reuse を外して再実行してください');
  const p = same ? checked : plan(files);
  if (!fs.existsSync('build/snapshot.bin') || !p.world) node('generator/make.mjs');
  fs.mkdirSync(dir, { recursive: true });
  const before = from ? path.resolve(from) : path.join(ROOT, 'build', 'review-base-' + base.slice(0, 10));
  let created = false;
  try {
    if (!from) {
      if (fs.existsSync(before)) throw Error('比較用の作業先が既にあります。生成済みの比較元を引数で指定してください');
      exec('git', ['worktree', 'add', '--detach', '-q', before, base]);
      created = true;
      npm(['ci', '--ignore-scripts'], before);
      exec(process.execPath, ['generator/make.mjs'], { cwd: before });
    }
    const diff = exec(process.execPath, ['tools/compare.mjs', before], { stdio: 'pipe' });
    const lines = textChanges(await content(before), await content(ROOT));
    const land = await maps(before, dir);
    const result = {
      base,
      p,
      diff,
      land,
      lines,
      checks: same ? checked.checks : '未確認',
      play: same ? checked.play : '未確認',
    };
    write(dir + '/review.json', result);
    report(result);
    console.log('build/review/index.html　変更ブロック', land.total, '会話・日課など', lines.length);
  } finally {
    if (created) exec('git', ['worktree', 'remove', before]);
  }
});

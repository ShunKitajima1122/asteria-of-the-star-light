// 版やタグを変更せず、配布前の作業をまとめて行う。公開は作者が実機で確認した後に限る。
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { parseArgs } from 'node:util';
import { createHash } from 'node:crypto';
import { NAME } from '../../generator/dist.mjs';
import { VERSION, UUID, TRIAL } from '../../generator/packs.mjs';
import { readPatch } from '../../docs/update/update.js';
import { openZip, unpack } from '../../docs/update/archive.js';
import { readJson, walk } from '../lib/files.mjs';
import { git, write, node, main } from '../dev/common.mjs';
import { scenarios } from '../dev/plan.mjs';
import { aggregate } from '../server/balance.mjs';
import { page } from './page.mjs';
const version = VERSION.join('.'),
  folder = 'Asteria_v' + version;
export const sha = buf => createHash('sha256').update(buf).digest('hex');

export async function checkArchive(bytes, prefix = '') {
  const zip = openZip(bytes),
    list = walk('build/stage');
  const exact = [...list.map(f => prefix + f), ...(prefix ? ['はじめに.txt', 'あそびかた.html'] : [])].sort();
  assert.deepEqual([...zip.keys()].sort(), exact, '配布物に過不足があります');
  for (const [file, entry] of zip) {
    const actual = await unpack(entry);
    assert.ok(!/\/(?:debug|test)[^/]*\.js$/.test(file), '試験用のスクリプトが残っています ' + file);
    if (file.startsWith(prefix)) {
      const expected = fs.readFileSync('build/stage/' + file.slice(prefix.length));
      assert.ok(expected.equals(actual), file + ' が作成時の内容と一致しません');
    }
  }
}
export function validatePlay(rows) {
  const first = rows.filter(r => !r.retry);
  assert.deepEqual(first.map(r => r.name).sort(), scenarios.map(s => s.name).sort(), '全件を実行した記録が必要です');
  for (const r of first) {
    const last = rows.find(x => x.retry && x.name === r.name) ?? r;
    assert.equal(last.passed, true, '自動プレイ不合格 ' + r.name);
    if (r.name.startsWith('boss-')) assert.ok(last.battle?.won, r.name + ' の撃破記録がありません');
  }
}
export function notes(text, v) {
  const sections = text.split(/^## /m).slice(1);
  const next = sections.find(s => s.startsWith('次の版'));
  const section = sections.find(s => s.startsWith(v + '(') || s.startsWith(v + '\n'));
  const body = s => s?.split('\n').slice(1).join('\n').trim() ?? '';
  assert.ok(section && body(section), '変更の記録に版の見出しと本文がありません');
  return { current: body(section), upcoming: body(next) };
}
// 版上げの下書きを作った後に追記したスクリプトや地形を取りこぼさない。
export function matchUpdate(map, delta, root = 'build') {
  for (const [folder, expected] of [
    ['world/db', map.db],
    ['BP', map.packs.BP],
    ['RP', map.packs.RP],
  ]) {
    const dir = path.join(root, folder);
    const list = walk(dir).filter(f => !f.startsWith('sounds/'));
    assert.deepEqual(list.sort(), Object.keys(expected).sort(), folder + ' の構成が更新データと一致しません');
    for (const f of list) {
      const content = fs.readFileSync(path.join(dir, f)),
        key = folder + '/' + f;
      assert.ok(content.equals(Buffer.from(expected[f], 'base64')), key + ' の変更を更新データにも反映してください');
      if (folder === 'world/db') continue;
      const text = delta.files[key],
        old = delta.required[folder].includes(f) && (!delta.hashes[key] || delta.hashes[key] === sha(content));
      // 絵などは files に null、data に中身がある
      const patched = text === null ? Buffer.from(delta.data[key], 'base64') : Buffer.from(text ?? '');
      assert.ok(text === undefined ? old : content.equals(patched), key + ' の差分更新データも確認してください');
    }
  }
}
async function prepare() {
  const { values: v } = parseArgs({ options: { rehearsal: { type: 'boolean' }, results: { type: 'string' } } });
  if (TRIAL || (v.rehearsal && v.results)) throw Error('試遊の印と引数を確認してください');
  const log = notes(fs.readFileSync('CHANGELOG.md', 'utf8'), version);
  const web = readJson('docs/update/release.json');
  assert.equal(web.to, version, '配布版と更新ページの版が違います。更新データも用意してください');
  assert.equal(web.bp, UUID.bp);
  assert.equal(web.rp, UUID.rp);
  const revision = git('rev-parse', 'HEAD');
  const out = 'build/release';
  if (!v.rehearsal && git('status', '--porcelain'))
    throw Error('未コミットの変更があります。作成だけを試すときは --rehearsal を指定してください');
  // 遊ぶ人と同じ速さでも、1回は通しておく
  node('tools/dev/cli.mjs', 'verify', '--all', ...(v.results || v.rehearsal ? ['--no-play'] : ['--speed', '1']));
  const tagged = !!git('tag', '--list', 'v' + version);
  if (!tagged) {
    const source = f => fs.readFileSync('docs/update/' + f + '-' + version + '.bin');
    matchUpdate(await readPatch(source('map'), web, true), await readPatch(source(web.from), web));
  }
  fs.rmSync(out, { recursive: true, force: true });
  if (!v.rehearsal) {
    const results = v.results || 'build/test';
    const rows = walk(results)
      .filter(f => path.basename(f) === 'result.json')
      .flatMap(file => {
        const filePath = path.join(results, file);
        if (v.results)
          assert.equal(fs.readFileSync(path.join(path.dirname(filePath), 'revision.txt'), 'utf8').trim(), revision);
        return readJson(filePath);
      });
    validatePlay(rows);
    aggregate(rows);
    write(out + '/play.json', rows);
    fs.copyFileSync('build/balance.md', out + '/balance.md');
  }
  node('tools/release/pages.mjs');
  node('tools/release/package.mjs');
  const pack = 'dist/' + folder;
  for (const [dir, uuid] of [
    ['BP', UUID.bp],
    ['RP', UUID.rp],
  ]) {
    const m = readJson('build/' + dir + '/manifest.json');
    assert.equal(m.header.uuid, uuid);
    assert.deepEqual(m.header.version, VERSION);
    if (dir === 'BP') assert.equal(m.modules.find(x => x.type === 'script').entry, 'scripts/main.js');
  }
  assert.equal(fs.readFileSync('build/stage/levelname.txt', 'utf8'), NAME);
  await checkArchive(fs.readFileSync(pack + '/' + folder + '.mcworld'));
  await checkArchive(fs.readFileSync(pack + '/' + folder + '.zip'), 'Asteria/');
  for (const f of ['あそびかた.html', ...page().files.map(([n]) => n)])
    assert.ok(fs.statSync(pack + '/' + f).size > 0, f);
  const hashes = walk(pack).map(f => sha(fs.readFileSync(pack + '/' + f)) + '  ' + f);
  const label = v.rehearsal ? '動作確認用。自動プレイは省略' : tagged ? '既存タグの版。再配布不可' : '実機確認待ち';
  const note = [
    '# 星灯のアステリア v' + version,
    '',
    label,
    '',
    '対象コミット ' + revision,
    '',
    '## 配布ページの変更履歴',
    '',
    log.current,
    '',
    '## 作者の確認',
    '',
    '- [ ] 実機で新規開始と旧版からの再開を確認',
    '- [ ] 画像・説明文・サムネイル・変更履歴を確認',
    '- [ ] ワールドと更新ページの版が一致することを確認',
    '- [ ] 最新版の公開後にタグを確認',
    '',
  ].join('\n');
  write(out + '/release-notes.md', note);
  if (log.upcoming) write(out + '/next.md', '# 次の版の下書き\n\n' + log.upcoming + '\n');
  write(out + '/SHA256SUMS.txt', hashes.join('\n') + '\n');
  write(out + '/manifest.json', {
    version,
    revision,
    label,
    tagged,
    play: v.rehearsal ? null : scenarios.length,
    files: hashes.length,
    from: readJson('build/migrations.json').map(m => m.version),
  });
  fs.copyFileSync('build/migrations.json', out + '/migrations.json');
  fs.copyFileSync('build/pages-hashes.json', out + '/pages-hashes.json');
  console.log(label, '\n' + pack, '\n' + out);
}
if (path.resolve(process.argv[1] ?? '') === path.resolve('tools/release/prepare.mjs')) main(prepare);

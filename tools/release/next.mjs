// 次の版に必要な変更だけを build/next に用意する。元のファイルには触れない。
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { parseArgs } from 'node:util';
import { format, resolveConfig } from 'prettier';
import { VERSION } from '../../generator/packs.mjs';
import { readPatch } from '../../docs/update/update.js';
import { UPDATE_MAX, readJson, walk } from '../lib/files.mjs';
import { main, node, write } from '../dev/common.mjs';
import { sha } from './prepare.mjs';
const read = f => fs.readFileSync(f, 'utf8');
const existing = readJson('docs/update/release.json');
const output = 'build/next/';
function dateJST() {
  const s = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString();
  return s.slice(0, 10).replaceAll('-', '/') + ' ' + s.slice(11, 16);
}
export function nextText(version, text, date, log = read('CHANGELOG.md')) {
  assert.match(version, /^(?:0|[1-9]\d{0,3})(?:\.(?:0|[1-9]\d{0,3})){2}$/);
  const newer = version.split('.').map(Number);
  const i = newer.findIndex((n, i) => n !== VERSION[i]);
  assert.ok(i >= 0 && newer[i] > VERSION[i], '配布済みの版より新しい番号を指定してください');
  assert.equal(VERSION.join('.'), existing.to, '現在の版と更新ページが一致しません');
  const section = log.match(/^## 次の版\r?\n([\s\S]*?)(?=^## |(?![\s\S]))/m);
  const bullets = section?.[1].trim();
  assert.ok(bullets?.startsWith('- '), '次の版の変更履歴が空です');
  const summary =
    text ??
    bullets
      .split('\n')
      .map(s => s.replace(/^-\s*/, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'))
      .join(' ')
      .slice(0, 180);
  assert.match(summary, /^\S[^\r\n{}]{0,239}$/, '説明文は1行240文字までです');
  assert.match(date, /^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}$/);
  const packs = read('generator/packs.mjs'),
    description = read('tools/release/page/description.txt'),
    page = read('docs/update/index.html');
  const result = {
    'CHANGELOG.md': log.replace(section[0], () => '## 次の版\n\n## ' + version + '(配布版)\n\n' + bullets + '\n\n'),
    'generator/packs.mjs': packs.replace(
      /export const VERSION = \[[^\]]+\]/,
      'export const VERSION = [' + newer.join(', ') + ']',
    ),
    'tools/release/page/description.txt': description.replace(
      /^(■ 更新履歴\r?\n(?:\r?\n)?)/m,
      (_, title) => title + 'v' + version + '（' + date + '）　' + summary + '\n',
    ),
    'docs/update/index.html': page.replace('id="to">' + existing.to + '<', 'id="to">' + version + '<'),
  };
  for (const [f, s] of Object.entries(result))
    if (f !== 'CHANGELOG.md') assert.notEqual(s, read(f), f + ' の挿入位置を確認してください');
  return result;
}
export async function patches(version) {
  const old = existing.to,
    from = existing.from;
  const source = async (file, legacy) => readPatch(fs.readFileSync('docs/update/' + file + '.bin'), existing, legacy);
  const map = await source('map-' + old, true),
    delta = await source(from + '-' + old, false);
  const same = (a, b) => Buffer.from(a, 'base64').equals(b);
  const files = d => walk('build/' + d).filter(f => !f.startsWith('sounds/'));
  const bytes = (d, f) => fs.readFileSync('build/' + d + '/' + f);
  const pending = '地形や保存形式に変更があります。移行手順を決めてから更新データを作り直してください';
  assert.deepEqual(files('world/db').sort(), Object.keys(map.db).sort(), pending);
  for (const f in map.db) assert.ok(same(map.db[f], bytes('world/db', f)), pending);
  delta.data ??= {};
  const next = version.split('.').map(Number);
  for (const k of ['BP', 'RP']) {
    const uuid = k === 'BP' ? existing.bp : existing.rp;
    const actual = files(k);
    for (const f of Object.keys(map.packs[k])) assert.ok(actual.includes(f), f + ' の削除に対応する移行処理が必要です');
    for (const f of actual) {
      const key = k + '/' + f;
      let b = bytes(k, f);
      if (f === 'manifest.json') {
        const m = JSON.parse(b);
        assert.equal(m.header.uuid, uuid);
        assert.deepEqual(m.header.version, VERSION);
        if (k === 'BP') assert.equal(m.modules.find(t => t.type === 'script').entry, 'scripts/main.js');
        for (const o of [m.header, ...m.modules, ...(m.dependencies ?? []).filter(x => x.uuid === existing.rp)])
          o.version = next;
        const previous = b.toString();
        const indent = previous.match(/\n( +)"/)?.[1]?.length;
        b = Buffer.from(JSON.stringify(m, null, indent) + (previous.endsWith('\n') ? '\n' : ''));
      }
      if (map.packs[k][f] && same(map.packs[k][f], b)) continue;
      map.packs[k][f] = b.toString('base64');
      if (/\.(?:png|fontdata)$/.test(f)) {
        delta.files[key] = null;
        delta.data[key] = map.packs[k][f];
        continue;
      }
      assert.match(f, /\.(?:js|json|lang)$/, '引き継ぎ方を決めていない種類のファイルです ' + key);
      const text = new TextDecoder('utf-8', { fatal: true }).decode(b);
      if (f.endsWith('.json')) JSON.parse(text);
      delta.files[key] = text;
    }
  }
  delta.to = version;
  const compressed = o => gzipSync(JSON.stringify(o), { level: 9 });
  const a = compressed(delta),
    b = compressed(map);
  for (const buf of [a, b]) assert.ok(buf.length <= UPDATE_MAX, `更新ファイルが${UPDATE_MAX / 1e6}MBを超えました`);
  const ice = {
    uuid: JSON.parse(delta.helper['manifest.json']).header.uuid,
    files: Object.fromEntries(Object.entries(delta.helper).map(([f, s]) => [f, sha(Buffer.from(s))])),
  };
  const release = {
    ...existing,
    to: version,
    sha256: sha(a),
    legacy: { ...existing.legacy, ice, sameMap: [...existing.legacy.sameMap, old], sha256: sha(b) },
  };
  await readPatch(a, release);
  await readPatch(b, release, true);
  const config = 'docs/update/release.json';
  return {
    ['docs/update/' + from + '-' + version + '.bin']: a,
    ['docs/update/map-' + version + '.bin']: b,
    [config]: await format(JSON.stringify(release), { ...(await resolveConfig(config)), filepath: config }),
  };
}
if (path.resolve(process.argv[1] ?? '') === path.resolve('tools/release/next.mjs'))
  main(async () => {
    const {
      positionals: [version, ...other],
      values,
    } = parseArgs({ allowPositionals: true, options: { text: { type: 'string' } } });
    if (!version || other.length) throw Error('新しい版の番号を指定してください');
    if (fs.existsSync(output) && fs.readdirSync(output).length)
      throw Error('build/next に前の下書きがあります。必要なファイルを別の場所に移してからやり直してください');
    const text = nextText(version, values.text, dateJST());
    node('generator/make.mjs');
    node('tools/docs/index.mjs');
    node('tools/check/index.mjs');
    const files = { ...text, ...(await patches(version)) };
    for (const [f, s] of Object.entries(files)) {
      if (Buffer.isBuffer(s)) {
        fs.mkdirSync(path.dirname(output + f), { recursive: true });
        fs.writeFileSync(output + f, s);
      } else write(output + f, s);
      console.log(output + f);
    }
    console.log('まだ適用していません。出力を確認してから、版を上げる提案に含めてください。');
  });

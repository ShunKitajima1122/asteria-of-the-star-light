// 仕様書、更新ツール、元から公開していた案内だけを渡す。配布物や試験記録は含めない。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { readJson, walk } from '../lib/files.mjs';
import { write } from '../dev/common.mjs';
const out = 'build/pages';
const conf = readJson('docs/update/release.json');
const { from, to, sha256, legacy } = conf;
for (const v of [from, to]) assert.match(v, /^\d+\.\d+\.\d+$/);
const delta = from + '-' + to + '.bin',
  map = 'map-' + to + '.bin';
const files = [
  'index.html',
  'spec.html',
  ...walk('docs').filter(n => /^[\w-]+\.md$/.test(n)),
  ...walk('docs/update')
    .filter(f => /^[\w.-]+\.(?:js|css|html|jpg|png|json)$/.test(f) || f === delta || f === map)
    .map(f => 'update/' + f),
];
const checksum = b => createHash('sha256').update(b).digest('hex');
const hashes = {};
assert.ok(fs.readFileSync('docs/index.html', 'utf8').includes('url=spec.html'));
assert.ok(fs.readFileSync('docs/update/index.html', 'utf8').includes('id="to">' + to + '</strong>'));
assert.ok(fs.statSync('docs/spec.html').size > 100000);
for (const [name, expected] of [
  [delta, sha256],
  [map, legacy.sha256],
])
  assert.equal(checksum(fs.readFileSync('docs/update/' + name)), expected, name);
for (const required of [
  'index.html',
  'release.json',
  'page.js',
  'worker.js',
  'update.js',
  'archive.js',
  'database.js',
  'progress.js',
  'legacy.js',
  'page.css',
])
  assert.ok(files.includes('update/' + required), required);
fs.rmSync(out, { recursive: true, force: true });
for (const name of files) {
  const file = path.join('docs', name);
  assert.ok(fs.lstatSync(file).isFile(), name);
  const data = fs.readFileSync(file);
  hashes[name] = checksum(data);
  fs.mkdirSync(path.dirname(out + '/' + name), { recursive: true });
  fs.writeFileSync(out + '/' + name, data);
}
write('build/pages-hashes.json', hashes);
console.log('Pages 用のファイル', files.length, '個　更新先', to);

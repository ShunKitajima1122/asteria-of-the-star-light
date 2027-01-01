import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { walk, readJson } from '../lib/files.mjs';
import { write } from '../dev/common.mjs';
import { aggregate, markdown } from './balance.mjs';

const dir = 'build/parts';
const rows = walk(dir)
  .filter(f => path.basename(f) === 'result.json')
  .flatMap(f => {
    const file = path.join(dir, f);
    assert.equal(fs.readFileSync(path.join(path.dirname(file), 'revision.txt'), 'utf8').trim(), process.env.GITHUB_SHA);
    return readJson(file);
  });
const tests = process.env.TESTS.split(' ').filter(Boolean);
assert.ok(tests.length);
assert.deepEqual(
  rows
    .filter(r => !r.retry)
    .map(r => r.name)
    .sort(),
  tests.sort(),
  '選んだ試験に漏れか重複があります',
);
for (const name of tests)
  assert.ok(
    rows.some(r => r.name === name && r.passed),
    name,
  );
const report = aggregate(rows);
write('build/play.json', rows);
console.log('### 自動プレイ ' + tests.length + ' 本に合格\n');
const again = rows.filter(r => r.retry);
if (again.length) console.log('再試験で合格　' + again.map(r => r.name).join('、') + '\n');
const fell = rows.filter(r => r.fell);
if (fell.length) console.log('サーバーが落ち、起動し直した物　' + fell.map(r => r.name).join('、') + '\n');
if (report.groups.length) console.log(markdown(report));

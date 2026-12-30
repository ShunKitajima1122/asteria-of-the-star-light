// 二つの配布版を作ってから node tools/update/build.mjs <旧版のフォルダー>
// ワールド本体は配らず、パックの変更と照明の座標だけをページに載せる。
import { legacy } from './legacy.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { gzipSync, inflateSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { ROOT, readJson, walk } from '../lib/files.mjs';
import { UUID, VERSION } from '../../generator/packs.mjs';

const from = '1.3.0',
  to = '1.4.0';
assert.equal(VERSION.join('.'), to);
if (!process.argv[2]) throw Error('作り直した旧版のフォルダーを指定してください');
const old = path.resolve(process.argv[2], 'build'),
  now = path.join(ROOT, 'build');
const out = path.join(ROOT, 'docs/update');
const sha = b => createHash('sha256').update(b).digest('hex');
const read = (base, f) => fs.readFileSync(path.join(base, f));
const files = {},
  required = {},
  hashes = {};
for (const [kind, id] of [
  ['BP', UUID.bp],
  ['RP', UUID.rp],
]) {
  const paths = base => walk(path.join(base, kind)).filter(f => !f.startsWith('sounds/'));
  const list = paths(old);
  assert.deepEqual(list, paths(now), 'ファイルの増減には個別の対応が必要です');
  required[kind] = list;
  for (const [base, ver] of [
    [old, from],
    [now, to],
  ]) {
    const { header } = readJson(path.join(base, kind, 'manifest.json'));
    assert.equal(header.uuid, id, '確認用パックは使えません');
    assert.equal(header.version.join('.'), ver);
  }
  for (const f of list) {
    const name = kind + '/' + f,
      a = read(old, name),
      b = read(now, name);
    if (f.endsWith('.js')) hashes[name] = sha(a);
    if (!a.equals(b)) {
      assert.match(f, /\.(js|json)$/);
      files[name] = b.toString('utf8');
    }
  }
}
assert.ok(read(old, 'mapdata.json').equals(read(now, 'mapdata.json')), '配置が変わっています');
assert.ok(read(old, 'snapshot.biome').equals(read(now, 'snapshot.biome')));
function snapshot(dir) {
  const { pal, ...size } = readJson(path.join(dir, 'snapshot.json'));
  const data = inflateSync(read(dir, 'snapshot.bin'));
  return { size, pal, blocks: new Uint16Array(data.buffer, data.byteOffset, data.length / 2) };
}
const a = snapshot(old),
  b = snapshot(now);
assert.deepEqual(a.size, b.size);
assert.equal(a.blocks.length, b.blocks.length);
const { sy, sz, x0, y0, z0 } = a.size;
const names = b.pal.map(p => JSON.stringify(p));
const ids = a.pal.map(p => names.indexOf(JSON.stringify(p)));
const chunks = new Map();
let count = 0;
for (let i = 0; i < a.blocks.length; i++) {
  if (ids[a.blocks[i]] === b.blocks[i]) continue;
  const x = Math.floor(i / sy / sz) + x0,
    y = (i % sy) + y0,
    z = (Math.floor(i / sy) % sz) + z0;
  const before = a.pal[a.blocks[i]].name,
    after = b.pal[b.blocks[i]].name;
  assert.match(before, /^(air|light_block_9)$/);
  assert.match(after, /^(air|light_block_1[45])$/);
  const key = (x >> 4) + ',' + (z >> 4);
  if (!chunks.has(key)) chunks.set(key, { id: 'ice_' + chunks.size, at: { x, y, z }, changes: [] });
  chunks.get(key).changes.push([x, y, z, 'minecraft:' + before, 'minecraft:' + after]);
  count++;
}
assert.equal(count, 495);
const version = [1, 0, 0];
const ice = {
  format_version: 2,
  header: {
    name: '星灯のアステリア　氷晶洞の照明',
    description: '1.3.0から更新したワールドの照明を、近づいたときに一度だけ直します。',
    uuid: '1d1e6423-bcf8-4980-95e2-d3ccf9761e9a',
    version,
    min_engine_version: [1, 26, 70],
  },
  modules: [
    { type: 'data', uuid: '9588d398-2607-4b2d-bc7c-888c566110c5', version },
    {
      type: 'script',
      language: 'javascript',
      entry: 'scripts/main.js',
      uuid: 'a698d7e6-d665-4278-8b27-75b19e2cf82a',
      version,
    },
  ],
  dependencies: [{ module_name: '@minecraft/server', version: '2.12.0' }],
};
const helper = {
  'manifest.json': JSON.stringify(ice),
  'scripts/main.js': read(ROOT, 'tools/update/ice.js').toString(),
  'scripts/chunks.js': 'export default ' + JSON.stringify([...chunks.values()]) + ';\n',
};
const data = gzipSync(JSON.stringify({ from, to, required, hashes, files, helper }), { level: 9 });
const release = { from, to, bp: UUID.bp, rp: UUID.rp, sha256: sha(data) };
fs.writeFileSync(path.join(out, from + '-' + to + '.bin'), data);
fs.writeFileSync(path.join(out, 'release.json'), JSON.stringify(release, null, 2) + '\n');
fs.copyFileSync(path.join(ROOT, 'tools/release/page/scenery1.jpg'), path.join(out, 'lumen.jpg'));
for (const name of ['notebook', 'm_star'])
  fs.copyFileSync(path.join(now, 'RP/textures/aster/items/' + name + '.png'), path.join(out, name + '.png'));
console.log(Object.keys(files).length + 'ファイル、光源' + count + 'マス、' + data.length + 'バイト');
await legacy();

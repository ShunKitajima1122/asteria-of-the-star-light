// node --test tools/update/test.mjs。ゲームも旧版のダウンロードも必要ない。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { zip } from '../../generator/dist.mjs';
import { inspect, upgrade, readPatch } from '../../docs/update/update.js';
import { openZip, unpack } from '../../docs/update/archive.js';

const read = f => fs.readFileSync(new URL('../../docs/update/' + f, import.meta.url));
const release = JSON.parse(read('release.json'));
const payload = read(release.from + '-' + release.to + '.bin');
const patch = await readPatch(payload, release);
const text = async e => new TextDecoder().decode(await unpack(e));
const bp = 'behavior_packs/renamed/',
  rp = 'resource_packs/pack/';
const record = Buffer.from('記録を変えずに引き継ぐ'.repeat(100));
const script = 'export default 1;';
const sample = {
  ...patch,
  required: { BP: ['manifest.json', 'scripts/main.js'], RP: ['manifest.json'] },
  hashes: { 'BP/scripts/main.js': createHash('sha256').update(script).digest('hex') },
  // 文字として読めないファイルは、files に null を置き、中身を data に入れる
  files: { ...patch.files, 'RP/textures/new.png': null },
  data: { ...patch.data, 'RP/textures/new.png': Buffer.from([137, 80, 78, 71, 0, 255, 128]).toString('base64') },
};
function fixture({ version = [1, 3, 0], uuid = release.bp, extra = {}, folder = '' } = {}) {
  const pack = id => JSON.stringify([{ pack_id: id, version }]);
  const header = id => JSON.stringify({ header: { uuid: id, version } });
  const files = {
    'level.dat': Buffer.from([10, 0, 0, 0, 4, 0, 0, 0, 10, 0, 0, 0]),
    'db/CURRENT': 'MANIFEST-000007\n',
    'db/MANIFEST-000007': 'manifest',
    'db/000005.ldb': record,
    'db/000006.log': 'save',
    'levelname.txt': '私の冒険',
    'world_behavior_packs.json': pack(uuid),
    'world_resource_packs.json': pack(release.rp),
    [bp + 'manifest.json']: header(uuid),
    [bp + 'scripts/main.js']: script,
    [rp + 'manifest.json']: header(release.rp),
    ...extra,
  };
  return zip(Object.entries(files).map(([k, v]) => [folder + k, Buffer.from(v)]));
}

test('公開差分の整合性と補助パックの照明座標を確認する', async () => {
  assert.equal(patch.helper['scripts/main.js'], fs.readFileSync(new URL('./ice.js', import.meta.url), 'utf8'));
  const chunks = JSON.parse(patch.helper['scripts/chunks.js'].slice('export default '.length, -2));
  const positions = new Set();
  for (const c of chunks)
    for (const [x, y, z, before, after] of c.changes) {
      assert.equal(c.at.x >> 4, x >> 4);
      assert.equal(c.at.z >> 4, z >> 4);
      assert.match(before, /^minecraft:(air|light_block_9)$/);
      assert.match(after, /^minecraft:(air|light_block_1[45])$/);
      positions.add([x, y, z].join(','));
    }
  assert.equal(positions.size, 495);
  for (const [kind, files] of Object.entries(patch.required)) {
    for (const f of files.filter(f => f.endsWith('.js'))) assert.match(patch.hashes[kind + '/' + f], /^[0-9a-f]{64}$/);
  }
  assert(Object.keys(patch.files).every(k => !k.includes('sounds/')));
  for (const [k, v] of Object.entries(patch.files)) assert.equal(typeof (v ?? patch.data[k]), 'string', k);
  await assert.rejects(readPatch(payload.subarray(5), release), /更新データ/);
});
test('名前が異なるパックと親フォルダーにも対応し、記録は圧縮したまま保つ', async () => {
  const input = fixture({ folder: '冒険/' });
  const before = await inspect(input, release);
  const output = new Uint8Array(await (await upgrade(before, sample)).arrayBuffer());
  const result = openZip(output);
  for (const [k, e] of before.zip)
    if (k.startsWith('db/') || k.startsWith('level')) {
      assert.deepEqual(Buffer.from(result.get(k).body), Buffer.from(e.body));
    }
  assert.deepEqual(Buffer.from(await unpack(result.get('db/000005.ldb'))), record);
  for (const [k, v] of Object.entries(sample.files)) {
    const entry = result.get((k.startsWith('BP/') ? bp : rp) + k.slice(3));
    if (v === null) assert.deepEqual(Buffer.from(await unpack(entry)), Buffer.from(sample.data[k], 'base64'), k);
    else assert.equal(await text(entry), v, k);
  }
  const packs = JSON.parse(await text(result.get('world_behavior_packs.json')));
  assert.equal(packs[0].version.join('.'), release.to);
  assert.equal(packs[1].pack_id, JSON.parse(patch.helper['manifest.json']).header.uuid);
  assert.equal(
    await text(result.get('behavior_packs/Asteria_Ice140/scripts/main.js')),
    patch.helper['scripts/main.js'],
  );
  await assert.rejects(inspect(output, release), /すでに/);
});
test('別作品、未対応版、混在した版、壊れた記録は更新しない', async () => {
  await assert.rejects(inspect(fixture({ uuid: 'other' }), release), /配布版専用/);
  await assert.rejects(inspect(fixture({ version: [9, 9, 9] }), release), /9\.9\.9/);
  await assert.rejects(
    inspect(
      fixture({
        extra: { [bp + 'manifest.json']: JSON.stringify({ header: { uuid: release.bp, version: [1, 4, 0] } }) },
      }),
      release,
    ),
    /一致/,
  );
  await assert.rejects(inspect(fixture({ extra: { 'db/CURRENT': 'MANIFEST-999999' } }), release), /記録/);
  const wrong = await inspect(fixture({ extra: { [bp + 'scripts/main.js']: '変更' } }), release);
  await assert.rejects(upgrade(wrong, sample), /配布版と内容/);
  const corrupt = await inspect(fixture(), release);
  corrupt.zip.get('db/000006.log').body[0] ^= 1;
  await assert.rejects(upgrade(corrupt, sample), /壊れて/);
});
test('範囲外のパス、名前の重複、途切れたZIPは受け付けない', () => {
  for (const name of ['../out', '/outside', 'C:/test', 'a\\b', 'a/./b', 'LEVEL.DAT'])
    assert.throws(() => openZip(fixture({ extra: { [name]: 'x' } })));
  assert.throws(() => openZip(fixture().subarray(0, -1)));
});
test('一度更新したワールドの照明用パックは公式の内容がそろう場合だけ次の版に引き継ぐ', async () => {
  const src = await inspect(fixture(), release);
  const bytes = new Uint8Array(await (await upgrade(src, sample)).arrayBuffer());
  const ice = {
    uuid: JSON.parse(patch.helper['manifest.json']).header.uuid,
    files: Object.fromEntries(
      Object.entries(patch.helper).map(([f, s]) => [f, createHash('sha256').update(s).digest('hex')]),
    ),
  };
  const future = { ...release, to: '99.0.0', legacy: { ...release.legacy, ice, sameMap: [release.to] } };
  assert.equal((await inspect(bytes, future)).active.BP.length, 2);
  ice.files['scripts/main.js'] = 'invalid';
  await assert.rejects(inspect(bytes, future), /配布版と内容/);
});

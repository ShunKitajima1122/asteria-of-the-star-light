import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { zip } from '../../generator/dist.mjs';
import { readDb, writeDb } from '../../generator/lib/leveldb.mjs';
import { B, C, T, List, Str, readNbt, writeNbt } from '../../generator/lib/nbt.mjs';
import { openZip, unpack } from '../../docs/update/archive.js';
import { records } from '../../docs/update/database.js';
import { convertPlayer } from '../../docs/update/progress.js';
import { inspect, readPatch } from '../../docs/update/update.js';
import { rebuild } from '../../docs/update/legacy.js';

const read = f => fs.readFileSync(new URL('../../docs/update/' + f, import.meta.url));
const release = JSON.parse(read('release.json'));
const patch = await readPatch(read('map-' + release.to + '.bin'), release, true);
const data = (main = 6) => ({
  v: 1,
  main,
  cls: 'bow',
  lv: 28,
  exp: 710,
  gold: 1493,
  stars: [0, 4, 5, 15, 18],
  starR: 1,
  chests: ['forest_d0', 'forest_d1'],
  sub: { rob: 'done' },
});
test('公開した全版の進行を判別し、夕飯を挟む前の章番号だけを補う', async () => {
  assert.deepEqual(release.legacy.versions, ['1.0.0', '1.1.0', '1.2.0', '1.2.1', '1.2.2', '1.2.3']);
  for (const version of release.legacy.versions) {
    const early = /^1\.[01]\./.test(version);
    for (let i = 0; i <= (early ? 11 : 12); i++) {
      const d = convertPlayer(data(i), version, patch.chests);
      assert.equal(d.main, early && i >= 5 ? i + 1 : i);
      assert.equal(d.v, 1);
    }
  }
  const all = Array.from({ length: 19 }, (_, i) => i);
  const d = convertPlayer({ ...data(), stars: all }, '1.1.0', patch.chests);
  assert.deepEqual(
    d.stars.toSorted((a, b) => a - b),
    all,
  );
  assert.throws(() => convertPlayer(data(50), '1.2.0', patch.chests));
  assert(!Object.keys(patch.packs.RP).some(f => f.startsWith('sounds/')));
});
const props = (name, value) => C({ [release.bp]: C({ [name]: Str(JSON.stringify(value)) }) });
const player = main =>
  writeNbt(
    C({
      Inventory: List(T.Compound, [C({ Name: Str('aster:potion_s'), Count: B(17) })]),
      Pos: List(T.Float, [23, 90, -75]),
      Motion: List(T.Float, [0, 1, 1]),
      DynamicProperties: props('aster:data', data(main)),
      Note: Str('a'.repeat(19000)),
    }),
  );
function fixture(dir) {
  const entries = [
    [
      'DynamicProperties',
      writeNbt(props('aster:world', { lights: { forest: 1 }, dawn: true, bridge: true, town: { forest: 1 } })),
    ],
    ['~local_player', player(11)],
    ['player_server_42', player(5)],
    ['actorprefix_1', Buffer.from('old')],
  ];
  writeDb(
    dir,
    entries.map(([k, v]) => [Buffer.from(k), v]),
  );
  const list = fs.readdirSync(dir).map(f => ['db/' + f, fs.readFileSync(path.join(dir, f))]);
  list.push(['level.dat', Buffer.from([10, 0, 0, 0, 4, 0, 0, 0, 10, 0, 0, 0])]);
  for (const [kind, uuid] of [
    ['behavior', release.bp],
    ['resource', release.rp],
  ]) {
    const version = [1, 0, 0];
    list.push(['world_' + kind + '_packs.json', Buffer.from(JSON.stringify([{ pack_id: uuid, version }]))]);
    list.push([kind + '_packs/pack/manifest.json', Buffer.from(JSON.stringify({ header: { uuid, version } }))]);
  }
  list.push(
    ['behavior_packs/pack/scripts/main.js', Buffer.from('old')],
    ['resource_packs/pack/sounds/original.txt', Buffer.from('keep')],
  );
  return zip(list);
}
test('初版のデータベースから2人と街の記録を移し、ブロック境界をまたぐログを読み直す', async t => {
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'asteria-db-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const src = await inspect(fixture(path.join(dir, 'old')), release);
  const blob = await rebuild(src, patch, release);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  await assert.rejects(inspect(bytes, release), /すでに/);
  const result = openZip(bytes);
  const out = path.join(dir, 'updated');
  fs.mkdirSync(out);
  for (const [k, e] of result) if (k.startsWith('db/')) fs.writeFileSync(path.join(out, k.slice(3)), await unpack(e));
  const db = readDb(out);
  assert(!db.has('actorprefix_1'));
  const w = JSON.parse(readNbt(db.get('DynamicProperties')).v[release.bp].v['aster:world'].v);
  assert(w.lights.forest && w.bridge && w.dawn && w.done.gift_rob);
  assert.deepEqual(w.town, {});
  for (const [id, chapter] of [
    ['~local_player', 12],
    ['player_server_42', 6],
  ]) {
    const fields = readNbt(db.get(id)).v;
    const d = JSON.parse(fields.DynamicProperties.v[release.bp].v['aster:data'].v);
    assert.equal(d.main, chapter);
    assert.equal(d.gold, 1493);
    assert.equal(d.lv, 28);
    assert.equal(d.stars.length, 5);
    assert.equal(d.starR, 1);
    assert.deepEqual(d.chests, ['forest_d0']);
    assert.equal(fields.Inventory.v[0].v.Count.v, 17);
    assert.equal(fields.Pos.v[0].v, patch.town.x);
    assert.equal(fields.Note.v.length, 19000);
  }
  assert.equal(new TextDecoder().decode(await unpack(result.get('resource_packs/pack/sounds/original.txt'))), 'keep');
  const readBack = await records(result);
  assert(db.get('~local_player').equals(readBack.get('~local_player').v));
});

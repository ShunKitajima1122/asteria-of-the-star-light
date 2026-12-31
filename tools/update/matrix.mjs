// 公開中の変換を通してから、次の版の本当の読み込み・書き込み処理に渡す。
import fs from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { gunzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { readNbt } from '../../generator/lib/nbt.mjs';
import { openZip, unpack } from '../../docs/update/archive.js';
import { records } from '../../docs/update/database.js';
import { inspect, readPatch, upgrade } from '../../docs/update/update.js';
import { rebuild } from '../../docs/update/legacy.js';
import { convertPlayer } from '../../docs/update/progress.js';
import { readJson } from '../lib/files.mjs';
import { fixture, data } from './fixture.mjs';
import { stubGame, own } from '../lib/stub.mjs';
import { STEP } from '../../src/scripts/data/quests.js';
import { write } from '../dev/common.mjs';
const release = readJson('docs/update/release.json');
const { from, to, legacy } = release;
const versions = [...legacy.versions, from, ...legacy.sameMap];
const known = ['1.0.0', '1.1.0', '1.2.0', '1.2.1', '1.2.2', '1.2.3', '1.3.0', '1.3.1'];
const published = [...fs.readFileSync('CHANGELOG.md', 'utf8').matchAll(/^## (\d+\.\d+\.\d+)\(配布版\)/gm)].map(
  m => m[1],
);
for (const version of [...known, ...published])
  if (version !== to) assert.ok(versions.includes(version), '移行試験に版がありません ' + version);
assert.ok(!versions.includes(to) && new Set(versions).size === versions.length);
const patch = await readPatch(fs.readFileSync('docs/update/map-' + to + '.bin'), release, true);
const delta = await readPatch(fs.readFileSync('docs/update/' + from + '-' + to + '.bin'), release);
let world;
own.world = {
  getDynamicProperty: key => (key === 'aster:world' ? JSON.stringify(world) : undefined),
  setDynamicProperty: (k, s) => {
    assert.equal(k, 'aster:world');
    world = JSON.parse(s);
  },
  getAllPlayers: () => [],
};
stubGame();
const { P, renew, save, drop, WD, wdirty, saveAll } = await import('../../src/scripts/core/store.js');
const digest = b => createHash('sha256').update(b).digest('hex');
// 配った版のうち、いちばん古い更新データのパック。1.3.0の代わりに使い、差分に入れ忘れた物を見つける
const oldest = fs
  .readdirSync('docs/update')
  .map(f => /^map-(\d+)\.(\d+)\.(\d+)\.bin$/.exec(f))
  .filter(Boolean)
  .sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[3] - b[3])[0][0];
const base = JSON.parse(gunzipSync(fs.readFileSync('docs/update/' + oldest))).packs;
// 差分更新は旧版の全スクリプトを照合する。変更済みの分だけ固定した配布元から読む。実行はしない。
function oldFiles() {
  const files = {};
  for (const kind of ['BP', 'RP']) {
    const dir = kind === 'BP' ? 'behavior_packs/pack/' : 'resource_packs/pack/';
    for (const f of delta.required[kind]) {
      if (f === 'manifest.json') continue;
      let buf = Buffer.from(base[kind][f], 'base64');
      const sha = delta.hashes[kind + '/' + f];
      if (sha && digest(buf) !== sha) {
        const source = 'src/' + f;
        try {
          buf = process.env.ASTERIA_130
            ? fs.readFileSync(path.join(process.env.ASTERIA_130, source))
            : execFileSync('git', ['--no-lazy-fetch', 'show', 'd83b94f1cc2a6939ee3924e43e8119e1ef77e3f5:' + source], {
                stdio: ['ignore', 'pipe', 'ignore'],
              });
        } catch {
          throw Error(
            '1.3.0のソースが必要です。git fetch origin tag v1.3.0 または ASTERIA_130 に展開先を指定してください',
          );
        }
      }
      if (sha) assert.equal(digest(buf), sha, f);
      files[dir + f] = buf;
    }
  }
  return files;
}
function loadTwice(d) {
  let value = JSON.stringify(d);
  const player = {
    id: 'fixture',
    isValid: true,
    getDynamicProperty: k => (k === 'aster:data' ? value : undefined),
    setDynamicProperty: (k, s) => {
      assert.equal(k, 'aster:data');
      value = s;
    },
  };
  const first = P(player).d;
  save(player);
  drop(player.id);
  assert.deepEqual(JSON.parse(value), first);
  assert.deepEqual(P(player).d, first);
  drop(player.id);
  return first;
}
const result = [];
const work = fs.mkdtempSync(path.join(tmpdir(), 'asteria-matrix-'));
try {
  for (const version of versions) {
    const move = legacy.versions.includes(version),
      early = /^1\.[01]\./.test(version);
    const modern = !known.includes(version);
    const bytes = fixture(path.join(work, version), version, version === from ? oldFiles() : {}, modern);
    const src = await inspect(bytes, release);
    const blob = version === from ? await upgrade(src, delta) : await rebuild(src, patch, release);
    const zip = openZip(new Uint8Array(await blob.arrayBuffer()));
    for (const kind of ['behavior', 'resource']) {
      const ref = JSON.parse(new TextDecoder().decode(await unpack(zip.get('world_' + kind + '_packs.json'))));
      assert.equal(ref[0].version.join('.'), to);
    }
    // どの版から更新しても、新しい版のパックと同じになる
    for (const [kind, dir] of [
      ['BP', 'behavior_packs/pack/'],
      ['RP', 'resource_packs/pack/'],
    ])
      for (const [f, s] of Object.entries(patch.packs[kind]))
        assert.ok(Buffer.from(s, 'base64').equals(await unpack(zip.get(dir + f))), version + ' ' + kind + '/' + f);
    if (!move)
      for (const [key, entry] of src.zip)
        if (key.startsWith('db/'))
          assert.deepEqual(Buffer.from(await unpack(zip.get(key))), Buffer.from(await unpack(entry)), key);
    const db = await records(zip);
    world = JSON.parse(readNbt(Buffer.from(db.get('DynamicProperties').v)).v[release.bp].v['aster:world'].v);
    assert.ok(world.lights.forest && world.dawn && world.bridge);
    if (move) assert.ok(world.done.gift_rob);
    if (!result.length) {
      const w = structuredClone(world);
      assert.ok(WD().lights.forest && WD().dawn);
      wdirty();
      saveAll(true);
      for (const k in w) assert.deepEqual(world[k], w[k]);
    }
    for (const [id, main] of [
      ['~local_player', 11],
      ['player_server_42', 5],
    ]) {
      const nbt = readNbt(Buffer.from(db.get(id).v)).v;
      const d = loadTwice(JSON.parse(nbt.DynamicProperties.v[release.bp].v['aster:data'].v));
      assert.equal(d.main, main === 11 ? (early ? STEP.FREE : STEP.DAWN) : early ? STEP.FOREST : STEP.TABLE);
      for (const key of ['lv', 'cls', 'exp', 'wT', 'wP', 'aT', 'acc', 'mats', 'gold', 'starR', 'sub', 'warps'])
        assert.deepEqual(d[key], data()[key], key);
      assert.deepEqual(d.stars, move ? [1, 7, 9, 0, 12] : data().stars);
      assert.deepEqual(d.chests, move ? ['forest_d0'] : data().chests);
      assert.equal(nbt.Inventory.v[0].v.Count.v, 17);
      assert.equal(nbt.Inventory.v[0].v.Name.v, 'aster:potion_s');
      assert.equal(nbt.Pos.v[0].v, move ? patch.town.x : 23);
    }
    const chapters = modern ? 16 : early ? 12 : 13;
    for (let i = 0; i < chapters; i++) {
      if (modern) {
        assert.equal(renew({ ...data(i), v: 2 }).main, i);
        continue;
      }
      const d = move ? convertPlayer(data(i), version, patch.chests) : data(i);
      const before = i + Number(early && i >= 5);
      assert.equal(renew(d).main, before + (before > 6 ? 3 : 0));
    }
    result.push({ version, to, chapters, players: 2, terrain: move ? '新しい地形' : '保持' });
    console.log(version, '→', to, chapters + '段階、2人の再入室と共有記録を照合');
  }
  assert.equal(renew({ ...data(), clear: { forest: true }, wT: 1, aT: 1 }).main, STEP.SMITH);
  assert.equal(renew({ ...data(), clear: { forest: true } }).main, STEP.LIGHTS);
  // なくなった「灯火モード」の印だけを消す。印の入れ物がない記録でも、止まらない
  assert.deepEqual(renew({ ...data(), flags: { intro: 1, frail: 1 } }).flags, { intro: 1 });
  assert.ok(!renew({ ...data(), flags: undefined }).flags);
  write('build/migrations.json', result);
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}

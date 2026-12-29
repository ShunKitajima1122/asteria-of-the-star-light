// 既に配ったワールドの中には番号と識別子だけが残る。古い一覧は上書きしない。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readJson } from '../lib/files.mjs';
import { stubGame, own } from '../lib/stub.mjs';
import { UUID } from '../../generator/packs.mjs';
import { CLASSES, SKILLS } from '../../src/scripts/data/classes.js';
import { ITEMS, MATS, ACCS, TIERS } from '../../src/scripts/data/items.js';
import { NPCS } from '../../src/scripts/data/npcs.js';
import { STEP, SUBS, MAIN } from '../../src/scripts/data/quests.js';
import { STARS } from '../../src/scripts/data/stars.js';
import { LIGHTS, DUNGEONS } from '../../src/scripts/data/world.js';
import { ENEMIES, BOSSES } from '../../src/scripts/data/enemies.js';
own.world = { getDynamicProperty: () => undefined };
stubGame();
const { fresh, WD } = await import('../../src/scripts/core/store.js');
const map = readJson('build/mapdata.json');
const keys = o => Object.keys(o).sort();
const fields = o =>
  Object.fromEntries(
    Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? 'array' : v === null ? 'nullable' : typeof v]),
  );
const current = {
  bp: UUID.bp,
  rp: UUID.rp,
  version: fresh().v,
  player: fields(fresh()),
  world: fields(WD()),
  opt: fields(fresh().opt),
  stat: fields(fresh().st),
  steps: STEP,
  stars: STARS.map(s => s.id),
  tiers: TIERS.length,
  ids: {
    npcs: keys(NPCS),
    quests: keys(SUBS),
    skills: keys(SKILLS),
    classes: keys(CLASSES),
    items: keys(ITEMS),
    materials: keys(MATS),
    accessories: keys(ACCS),
    enemies: keys(ENEMIES),
    bosses: keys(BOSSES),
    lights: keys(LIGHTS),
    dungeons: keys(DUNGEONS),
    warps: keys(map.warps),
    chests: map.chests.map(c => c.id).sort(),
  },
};
if (process.argv.includes('--print')) console.log(JSON.stringify(current, null, 2));
else {
  const old = readJson('tools/update/save-1.4.0.json');
  for (const k of ['bp', 'rp', 'version'])
    assert.equal(current[k], old[k], k + ' が変わりました。移行処理と試験を確認してください');
  for (const k of ['player', 'world', 'opt', 'stat', 'steps'])
    for (const [name, v] of Object.entries(old[k]))
      assert.equal(current[k][name], v, k + '.' + name + ' の意味が変わりました');
  assert.equal(MAIN.length, keys(STEP).length);
  assert.deepEqual(current.stars.slice(0, old.stars.length), old.stars, '星の番号が変わりました');
  assert.ok(current.tiers >= old.tiers);
  for (const [group, list] of Object.entries(old.ids)) {
    const ids = new Set(current.ids[group]);
    assert.equal(ids.size, current.ids[group].length, '重複 ' + group);
    for (const id of list) assert.ok(ids.has(id), '既存の記録が参照する ' + group + ' の ' + id + ' がありません');
  }
  const source = fs.readFileSync('src/scripts/core/store.js', 'utf8');
  for (const id of ['aster:world', 'aster:data']) assert.ok(source.includes("'" + id + "'"), id + ' がありません');
  console.log('1.4.0 の保存形式、星の順序、進行、識別子に変更なし');
}

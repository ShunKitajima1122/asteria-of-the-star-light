// 誰のセーブも使わず、本体と参加者の2人分を本物の保存形式で作る。
import path from 'node:path';
import fs from 'node:fs';
import { zip } from '../../generator/dist.mjs';
import { writeDb } from '../../generator/lib/leveldb.mjs';
import { B, C, T, List, Str, writeNbt } from '../../generator/lib/nbt.mjs';
import { readJson } from '../lib/files.mjs';
const release = readJson('docs/update/release.json');
export const data = (main = 6) => ({
  v: 1,
  main,
  wT: 2,
  aT: 3,
  wP: 2,
  aP: 0,
  acc: ['a_power', null],
  mats: { wood: 3 },
  warps: ['town'],
  cls: 'bow',
  lv: 28,
  exp: 710,
  gold: 1493,
  stars: [0, 4, 5, 15, 18],
  starR: 1,
  chests: ['forest_d0', 'forest_d1'],
  sub: { rob: 'done' },
});
const props = (name, value) => C({ [release.bp]: C({ [name]: Str(JSON.stringify(value)) }) });
const player = (main, modern) =>
  writeNbt(
    C({
      Inventory: List(T.Compound, [C({ Name: Str('aster:potion_s'), Count: B(17) })]),
      Pos: List(T.Float, [23, 90, -75]),
      Motion: List(T.Float, [0, 1, 1]),
      DynamicProperties: props('aster:data', modern ? { ...data(main === 11 ? 14 : 5), v: 2 } : data(main)),
      Note: Str('a'.repeat(19000)),
    }),
  );
export function fixture(dir, versionText = '1.0.0', files = {}, modern = false) {
  const entries = [
    [
      'DynamicProperties',
      writeNbt(props('aster:world', { lights: { forest: 1 }, dawn: true, bridge: true, town: { forest: 1 } })),
    ],
    ['~local_player', player(11, modern)],
    ['player_server_42', player(5, modern)],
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
    const version = versionText.split('.').map(Number);
    list.push(['world_' + kind + '_packs.json', Buffer.from(JSON.stringify([{ pack_id: uuid, version }]))]);
    list.push([kind + '_packs/pack/manifest.json', Buffer.from(JSON.stringify({ header: { uuid, version } }))]);
  }
  list.push(
    ['behavior_packs/pack/scripts/main.js', Buffer.from('old')],
    ['resource_packs/pack/sounds/original.txt', Buffer.from('keep')],
  );
  return zip([...new Map([...list, ...Object.entries(files)])]);
}

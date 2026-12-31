// 一人の住人、一つの場所や品から、ほかの表とのつながりと試験をたどる。
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { readJson, walk } from '../lib/files.mjs';
import { NPCS, PITCH } from '../../src/scripts/data/npcs.js';
import { LIFE, DAWN } from '../../src/scripts/data/life.js';
import { CHATS } from '../../src/scripts/data/chats.js';
import { MAIN, SUBS, WORKS } from '../../src/scripts/data/quests.js';
import { STARS } from '../../src/scripts/data/stars.js';
import { ENEMIES, BOSSES, SPAWNS } from '../../src/scripts/data/enemies.js';
import { ITEMS, ACCS, MATS, TIERS } from '../../src/scripts/data/items.js';
import { DUNGEONS, REGIONS, LIGHTS } from '../../src/scripts/data/world.js';
import { scenarios } from './plan.mjs';
import { main } from './common.mjs';

const equipment = Object.fromEntries(
  TIERS.slice(1).flatMap((t, i) =>
    Object.entries({ ...t.w, armor: t.a }).map(([kind, name]) => [
      kind + '_' + (i + 1),
      { name, tier: i + 1, kind, recipe: t },
    ]),
  ),
);
const tables = {
  npc: NPCS,
  quest: SUBS,
  boss: BOSSES,
  dungeon: DUNGEONS,
  enemy: ENEMIES,
  item: { ...ACCS, ...MATS, ...ITEMS, ...equipment },
  area: Object.fromEntries(REGIONS.map(r => [r.id, r])),
};
const related = (o, pred) =>
  Object.entries(o)
    .filter(([, x]) => pred(x))
    .map(([k]) => k);
const contains = (x, id) => JSON.stringify(x)?.includes(JSON.stringify(id));
function lookup(kind, id) {
  const table = tables[kind];
  if (!Object.hasOwn(tables, kind)) throw Error('種類は ' + Object.keys(tables).join(' / '));
  if (kind === 'boss' && !id.startsWith('boss_')) id = 'boss_' + id;
  if (!Object.hasOwn(table, id)) throw Error('候補 ' + Object.keys(table).join(' '));
  const md = fs.existsSync('build/mapdata.json') ? readJson('build/mapdata.json') : {};
  const item = table[id],
    fields = {},
    area = kind === 'boss' ? item.dungeon : kind === 'enemy' ? item.region : id;
  const tests = new Set(['texts']);
  const add = (...names) => names.forEach(n => tests.add(n));
  if (kind === 'npc') {
    const day = LIFE[id];
    Object.assign(fields, {
      voice: PITCH[id] ?? 1,
      life: day,
      dawn: DAWN[id],
      home: md.npcs?.[id],
      spots: Object.fromEntries(Object.entries(md.spots ?? {}).filter(([k]) => contains(day, k))),
      chats: CHATS.filter(c => c.who.includes(id)),
      quests: related(SUBS, q => q.npc === id || q.who?.includes(id)),
      story: MAIN.filter(q => q.npc === id).map(q => q.title),
      work: WORKS.filter(q => q.who.includes(id)).map(q => q.t),
    });
    add('town', 'life-', 'voices', 'manners', 'npcs', 'asks', 'home', 'morning', 'story');
    if (day?.pair) add('gate-');
    if (fields.work.length) add('forge');
  } else if (kind === 'quest') {
    Object.assign(fields, {
      giver: NPCS[item.npc]?.name,
      stars: STARS.filter(s => s.sub === id),
      visits: item.who?.map(w => NPCS[w]?.name),
      event: 'gift_' + id,
    });
    add('asks', 'stars', 'home', 'town', 'reload');
  } else if (kind === 'item') {
    Object.assign(fields, {
      drops: related(ENEMIES, e => e.drops?.[id]),
      recipes: TIERS.flatMap((t, i) => (t?.mats?.[id] || t?.up === id ? [i] : [])),
      quests: related(SUBS, q => contains(q, id)),
    });
    add('hotbar', 'town', 'field', 'forge', 'asks');
  } else {
    const rooms = md.dungeons?.[area];
    Object.assign(fields, {
      area,
      region: tables.area[area],
      light: LIGHTS[area],
      dungeon: DUNGEONS[area],
      entry: rooms?.entry,
      rooms: rooms?.rooms,
      warp: md.warps?.[area],
      chests: md.chests?.filter(c => c.area === area),
      bosses: related(BOSSES, e => e.dungeon === area),
      enemies: related(ENEMIES, e => e.region === area),
      spawns: SPAWNS[area],
    });
    add('boss-' + area, 'dungeon-' + area, 'walk-' + area + '-', 'again-' + area, 'once-' + area, 'party', 'field');
    if (kind === 'boss')
      add('props', ...scenarios.map(s => s.name).filter(n => n.includes('-' + id.slice(5)) && !n.startsWith('debug-')));
    if (kind === 'enemy' || kind === 'area') add('enemies-');
    if (area === 'town') add('life-', 'town', 'home', 'gate-', 'voices');
    if (area === 'castle') add('door', 'bridge');
    if (area === 'volcano') add('crater', 'lava');
  }
  const refs = [];
  const keys = [id, ...(id.startsWith('boss_') ? [id.slice(5)] : [])];
  const expr = new RegExp('(?:^|[^A-Za-z0-9_])(?:' + keys.join('|') + ')(?:[^A-Za-z0-9_]|$)');
  for (const root of ['src', 'generator']) {
    for (const file of walk(root).filter(f => /\.m?js$/.test(f))) {
      const lines = fs.readFileSync(root + '/' + file, 'utf8').split('\n');
      const match = lines.findIndex(
        l =>
          expr.test(l) ||
          (kind === 'item' &&
            Object.hasOwn(equipment, id) &&
            ((file === 'scripts/data/items.js' && l.includes(item.name)) ||
              (['scripts/systems/gear.js', 'packs.mjs'].includes(file) && l.includes('TIERS')))),
      );
      if (match >= 0 || file.endsWith('/' + id + '.js'))
        refs.push(root + '/' + file + ':' + (match < 0 ? 1 : match + 1));
    }
  }
  refs.sort((a, b) => Number(!a.startsWith('src/scripts/data/')) - Number(!b.startsWith('src/scripts/data/')));
  const selected = scenarios
    .filter(s =>
      [...tests].some(t => (t.endsWith('-') ? s.name.startsWith(t) : s.name === t || s.name.startsWith(t + '-'))),
    )
    .map(s => s.name);
  return {
    kind,
    id,
    name: item.name ?? item,
    definition: item,
    related: fields,
    coordinates: md.spots ? '最後に生成した地図' : '未生成。npm run build で座標を追加',
    sources: refs,
    tests: selected,
    command: 'npm test -- ' + selected.join(' '),
  };
}
main(() => {
  const {
    positionals: [kind, id, ...rest],
    values: opt,
  } = parseArgs({ allowPositionals: true, options: { json: { type: 'boolean' } } });
  if (!id || rest.length)
    throw Error('例  npm run inspect -- npc smith  または  npm run --silent inspect -- boss nox --json');
  const result = lookup(kind, id);
  if (opt.json) return console.log(JSON.stringify(result, null, 2));
  console.log(result.name, '(' + result.kind + ' / ' + result.id + ')\n' + result.coordinates);
  console.log('関連する試験\n' + result.command);
  console.log('編集・参照先\n' + result.sources.join('\n'));
  console.log('定義と関連データ');
  console.dir({ 定義: result.definition, 関連: result.related }, { depth: null, colors: process.stdout.isTTY });
});

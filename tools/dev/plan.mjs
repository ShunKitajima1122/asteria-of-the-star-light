// 選択は許可リスト方式。知らないファイルが1つでもあれば全件調べる。
import path from 'node:path';
import { ROOT, readJson } from '../lib/files.mjs';
export const scenarios = readJson(path.join(ROOT, 'tools/server/scenarios.json'));
const names = scenarios.map(s => s.name);
if (new Set(names).size !== names.length || names.some(n => !/^[a-z][a-z0-9-]*$/.test(n)))
  throw Error('試験名は重複のない英小文字・数字・ハイフンにしてください');
const town = 'town life- voices asks manners home morning npcs gate- forge story texts frail';
const dungeons =
  'dungeon- boss- moves- traits- doom- props walk- again- once- party door crater bridge field reload travelers debug-travelers';
const rules = [
  [
    /^(?:README|AGENTS|CLAUDE|CONTRIBUTING|CHANGELOG|LICENSE|SECURITY|CODE_OF_CONDUCT)\.md$|^docs\/[^/]+\.md$|^\.github\/(?:ISSUE_TEMPLATE\/|pull_request_template\.md$)/,
    '文書',
    '',
  ],
  [/^docs\/(?:update\/|index\.html$|\.nojekyll$)|^tools\/update\/(?!save-)/, '更新', ''],
  [/^tools\/docs\//, '仕様書', ''],
  [
    /^src\/scripts\/data\/npcs\/(?:guard|night)_\w+\.js$|^src\/scripts\/(?:data\/(?:routine|life|npcs)|systems\/(?:life|town|dialogue|shop))\.js$/,
    '暮らし',
    town,
  ],
  [
    /^src\/scripts\/data\/npcs\/\w+\.js$/,
    '住人',
    'life- town voices asks manners home morning npcs forge story texts frail',
  ],
  [/^src\/scripts\/data\/chats(?:\/\w+)?\.js$/, '立ち話', 'life- town voices home morning gate- texts'],
  [/^src\/scripts\/data\/quests\/\w+\.js$/, '頼みごと', 'town asks home morning stars forge reload party voices texts'],
  [/^src\/scripts\/bosses\/\w+\.js$/, 'ボス', dungeons + ' debug- tags'],
  [
    /^src\/scripts\/(?:data\/enemies|systems\/(?:enemy|enemies|spawn))\.js$/,
    '魔物',
    dungeons + ' enemies- tags stars asks story',
  ],
  [
    /^src\/scripts\/data\/(?:items|classes)\.js$/,
    '装備',
    dungeons + ' forge town hotbar story frail asks stars debug-',
  ],
  [/^src\/debug\/[\w/]+\.js$/, '試遊', 'debug- story'],
  [/^generator\/(?:town|homes|squares|yards|rooms|timber|life)\.mjs$/, '街', town + ' farm plants walk- stars bridge'],
  [/^generator\/(?:dungeons|castle|cave)\.mjs$/, '迷宮', dungeons + ' enemies- stars lava'],
  [
    /^generator\/(?:terrain|flora|places|flow|stars)\.mjs$|^src\/scripts\/data\/stars\.js$/,
    '地形',
    dungeons + ' stars lava fall plants farm npcs home asks',
  ],
];
export function plan(files, { all = false, main = false } = {}) {
  const groups = new Set(),
    tests = new Set();
  let full = all || !files.length;
  for (const file of files) {
    const rule = rules.find(([re]) => re.test(file));
    if (!rule) {
      groups.add('共通・その他');
      full = true;
      continue;
    }
    groups.add(rule[1]);
    for (const tag of rule[2].split(' ').filter(Boolean)) {
      const matches = names.filter(n => (tag.endsWith('-') ? n.startsWith(tag) : n === tag));
      if (!matches.length) throw Error('試験名を確認してください ' + tag);
      for (const name of matches) tests.add(name);
    }
  }
  if (main && tests.size) full = true;
  const selected = full ? names : names.filter(n => tests.has(n)),
    mode = full ? 'full' : tests.size ? 'game' : groups.has('仕様書') ? 'spec' : groups.has('更新') ? 'update' : 'docs',
    parts = Math.max(
      1,
      Math.min(4, Math.ceil(scenarios.filter(s => selected.includes(s.name)).reduce((t, s) => t + s.sec, 0) / 750)),
    );
  return {
    mode,
    files,
    groups: [...groups],
    world: !['docs', 'update'].includes(mode),
    browser: full || groups.has('更新'),
    tests: selected,
    shards: Array.from({ length: Math.min(parts, selected.length) }, (_, i) => i + 1 + '/' + parts),
  };
}

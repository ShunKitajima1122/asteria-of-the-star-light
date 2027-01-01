import fs from 'node:fs';
import path from 'node:path';
import { randomBytes, createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { ROOT, walk } from '../lib/files.mjs';
import { hasServer, whyNot, SERVER_VERSION } from '../server/files.mjs';
import { checkRepo } from '../check/repo.mjs';
import { baseCommit, changed, fingerprint, git, main, node, npm, exec, write } from './common.mjs';
import { plan } from './plan.mjs';

const token = () => randomBytes(4).toString('hex');
function label(s = 'dev-' + token()) {
  if (!/^[A-Za-z0-9-]{1,20}$/.test(s)) throw Error('印は半角の英数字と - で1〜20字にしてください');
  return s;
}
function setup() {
  if (Number(process.versions.node.split('.')[0]) < 22) throw Error('Node.js 22以降を用意してください');
  console.log('Node.js', process.version, git('--version'));
  if (!fs.existsSync('assets/music/score.txt') || !walk('assets/music').some(f => f.endsWith('.ogg')))
    throw Error('assets/music がありません。ソース一式と、Gitの部分チェックアウトの設定を確認してください');
  npm(['ci']);
  const missing =
    whyNot() ||
    (!hasServer() &&
      '公式サーバー ' +
        SERVER_VERSION +
        ' は未導入です。必要な場合は docs/testing.md を読み、自分で同意して準備してください');
  console.log(missing || '公式サーバーのファイルがあります', '\n試遊は npm run trial、点検は npm run verify');
}
function task([issue, topic, ...rest]) {
  if (rest.length || !/^[1-9]\d{0,8}$/.test(issue) || !topic || !/^[a-z][a-z0-9-]{0,35}$/.test(topic))
    throw Error('例  npm run task:start -- 42 npc-smith');
  const name = issue + '-' + topic,
    branch = 'task/' + name,
    folder = path.join(path.dirname(ROOT), 'asteria-' + name);
  if (fs.existsSync(folder) || git('branch', '--list', branch)) throw Error('作業先がすでにあります ' + folder);
  exec('git', ['fetch', 'origin', 'main']);
  exec('git', ['worktree', 'add', '-b', branch, folder, 'FETCH_HEAD']);
  console.log('作業先', folder, '\nブランチ', branch);
  npm(['ci'], folder);
  console.log('このフォルダーに移動して npm run dev を実行できます。');
}
function verify(argv) {
  const { values: v } = parseArgs({
    args: argv,
    options: {
      base: { type: 'string' },
      trial: { type: 'string' },
      all: { type: 'boolean' },
      'no-play': { type: 'boolean' },
      main: { type: 'boolean' },
      plan: { type: 'boolean' },
      speed: { type: 'string' },
    },
  });
  const base = baseCommit(v.base);
  let files = [];
  if (base) files = changed(base);
  const p = { ...plan(files, v), base };
  console.log(
    '変更',
    files.length,
    'ファイル',
    p.groups.join('、') || '比較元または変更がないため全件',
    '\n点検',
    p.mode,
    '／ 自動プレイ',
    p.tests.length,
    '本',
  );
  if (p.tests.length) console.log('npm test -- ' + (p.mode === 'full' ? '' : p.tests.join(' ')));
  if (v.plan) return;
  const out = 'build/verify.json';
  const report = { ...p, fingerprint: fingerprint(files), checks: '未完了', play: '未実施' };
  write(out, report);
  if (process.env.GITHUB_OUTPUT)
    fs.appendFileSync(
      process.env.GITHUB_OUTPUT,
      [
        'mode=' + p.mode,
        'world=' + p.world,
        'browser=' + p.browser,
        'shards=' + JSON.stringify(p.shards),
        'tests=' + p.tests.join(' '),
        'count=' + p.tests.length,
        'base=' + (base || ''),
      ].join('\n') + '\n',
    );
  if (p.world) {
    if (v.trial !== undefined || v.all || !freshWorld()) buildWorld(v.trial === undefined ? '' : label(v.trial));
    node('tools/docs/index.mjs');
    node('tools/check/index.mjs');
  } else {
    node('node_modules/prettier/bin/prettier.cjs', '--check', '.');
    const errors = checkRepo({ packs: false });
    if (errors.length) throw Error(errors.join('\n'));
    if (p.browser) node('--test', 'tools/update/test.mjs', 'tools/update/legacy-test.mjs');
  }
  if (p.browser) {
    node('tools/update/matrix.mjs');
    node('tools/update/browser.mjs');
  }
  report.checks = '合格';
  write(out, report);
  if (!p.tests.length) report.play = '対象外';
  else if (v['no-play']) report.play = '別途実行';
  else if (!hasServer() && !v.all) report.play = '公式サーバー未導入。GitHub の試験結果を確認してください';
  else {
    report.play = '未完了';
    write(out, report);
    node('tools/server/test.mjs', ...p.tests, ...(v.speed ? ['--speed', v.speed] : []));
    report.play = '合格';
  }
  console.log('自動プレイ', report.play);
  write(out, report);
}
// 場所の表を読む検査にも、日課などの変更を反映する。mtimeが同じ書き戻しや削除も検知。
const inputs = () =>
  ['generator', 'src', 'assets/music', 'tools/docs', 'docs/update'].flatMap(d => walk(d).map(f => d + '/' + f));
function signature(files, world = false) {
  const h = createHash('sha256');
  for (const f of files) {
    let data = fs.readFileSync(f);
    if (world && f.startsWith('src/scripts/data/npcs/')) {
      const parts = data.toString('utf8').split('export const life =');
      if (parts.length === 2) data = parts[1];
    }
    h.update(f + '\0').update(data);
  }
  return h.digest('hex');
}
const worldInputs = () =>
  signature(
    inputs().filter(f =>
      /^(?:generator\/(?!art\/|(?:make|dist|guide|music|packs|textcheck|yomi)\.mjs)|src\/scripts\/data\/(?:world|life|routine|npcs\/.+|chats|stars)\.js)/.test(
        f,
      ),
    ),
    true,
  );
const stamp = 'build/world-inputs.json';
function freshWorld(trial) {
  if (
    ![
      stamp,
      'build/mapdata.json',
      'build/world/level.dat',
      'build/world/levelname.txt',
      'build/routes.js',
      'build/snapshot.bin',
      'build/snapshot.json',
    ].every(f => fs.existsSync(f))
  )
    return false;
  const s = JSON.parse(fs.readFileSync(stamp, 'utf8'));
  return (
    (trial === undefined || trial === s.trial) &&
    s.hash === worldInputs() &&
    s.level === fs.statSync('build/world/level.dat').mtimeMs
  );
}
function buildWorld(trial) {
  const hash = worldInputs();
  node('generator/make.mjs', ...(trial ? ['--trial', trial] : []));
  write(stamp, { hash, trial, level: fs.statSync('build/world/level.dat').mtimeMs });
}
function watch(argv) {
  const { values: v } = parseArgs({ args: argv, options: { once: { type: 'boolean' }, trial: { type: 'string' } } });
  const trial = label(v.trial || 'dev-' + createHash('sha256').update(ROOT).digest('hex').slice(0, 8));
  let last;
  function refresh() {
    const current = signature(inputs());
    if (current === last) return;
    last = current;
    try {
      if (!freshWorld(trial)) buildWorld(trial);
      else {
        for (const file of ['packs', 'dist', 'guide'])
          exec(process.execPath, ['generator/' + file + '.mjs'], { env: { ...process.env, ASTERIA_TRIAL: trial } });
      }
      node('tools/docs/index.mjs');
      console.log('試遊用 dist/Asteria-' + trial + '.mcworld と仕様書を更新しました');
    } catch (e) {
      if (v.once) throw e;
      console.error(e.message, '\n次の保存でやり直します');
    }
  }
  refresh();
  if (!v.once) {
    console.log('変更を待っています。終了は Ctrl+C');
    setInterval(refresh, 1500);
  }
}
main(() => {
  const [cmd, ...argv] = process.argv.slice(2);
  if (cmd === 'setup' && !argv.length) return setup();
  if (cmd === 'task') return task(argv);
  if (cmd === 'dev') return watch(argv);
  if (cmd === 'verify') return verify(argv);
  if (cmd === 'trial' && argv.length <= 1) return buildWorld(label(argv[0]));
  throw Error('命令と引数を確認してください');
});

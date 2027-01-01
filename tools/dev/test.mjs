import test from 'node:test';
import { battleMeter } from '../../src/test/test_battle.js';
import { AGAIN, fillProps, recordings, replayModule, warnings } from '../server/replay.mjs';
import { blend, sample, after, openRecord, duration } from '../../src/debug/debug_timeline.js';
import { REPLAY_PARTICLES } from '../../generator/art/particles.mjs';
import { SCENERY } from '../../src/scripts/data/scenery.js';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { write, fingerprint } from './common.mjs';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { plan, scenarios } from './plan.mjs';
import { scaffold } from './add.mjs';
import { difference } from './review-map.mjs';
import { fights, summary } from '../server/balance.mjs';
import { notes, validatePlay, matchUpdate, sha } from '../release/prepare.mjs';

const all = scenarios.map(s => s.name);
test('やり直した試験の記録は、ほかの試験の記録を上書きしない', () => {
  assert.deepEqual(
    all.filter(n => all.includes(n + AGAIN)),
    [],
  );
});
test('観戦は一度倒れても記録を残し、最終形態の撃破で切る', () => {
  const log = [
    'REPLAY [0,"start",{"mode":"nox"}]',
    'REPLAY [0,"frame",[],[],900,1000,0,0,"boss_nox"]',
    'REPLAY [2,"frame",[],[],0,400,0,0,"boss_nox"]',
    'REPLAY [2,"end",false]',
    'REPLAY [0,"start",{"mode":"nox"}]',
    'REPLAY [0,"frame",[],[],900,1000,0,0,"boss_nox"]',
    'REPLAY [2,"frame",[],[],900,0,0,0,"boss_nox"]',
    'REPLAY+ [4,"frame",[],[],900,',
    'REPLAY 1000,0,0,"boss_nox2"]',
    'REPLAY [6,"frame",[],[],100,0,0,0,"boss_nox2"]',
    'REPLAY [8,"frame",[],[],1000,0,0,0,"boss_nox2"]',
    'REPLAY [8,"end",true]',
  ];
  const list = recordings(log);
  assert.deepEqual(
    list.map(r => [r.won, r.frames.length, r.frames.at(-1)[3]]),
    [
      [false, 2, 0],
      [true, 4, 100],
    ],
  );
});
test('夜の牙の円は一つの記録に戻り、攻撃が出るまで残る。灯籠の変化を巻き戻せる', () => {
  const clip = JSON.parse(readFileSync('generator/data/replay-nox.json', 'utf8'));
  const hit = clip.events.find(e => e[1] === 'dots' && e[0] === 226);
  const line = JSON.stringify(hit);
  const [r] = recordings([
    'REPLAY [0,"start",{}]',
    'REPLAY [0,"frame"]',
    'REPLAY+ ' + line.slice(0, 900),
    'REPLAY ' + line.slice(900),
    'REPLAY [660,"frame"]',
  ]);
  assert.deepEqual(r.events, [hit]);
  assert.equal(hit[4].length, 81);
  assert.equal(hit[0] + duration(hit), 278);
  assert.equal(warnings(clip), clip.events);
  for (const kind of ['tele', 'tele_in', 'rune', 'wave', 'pool', 'fall', 'beam']) {
    const p = REPLAY_PARTICLES['replay_' + kind];
    assert.match(JSON.stringify(p), /variable\.progress/);
    assert.match(JSON.stringify(p), /variable\.rate/);
  }
  const { frames } = openRecord({ read: () => clip });
  assert.deepEqual(
    [330, 350, 370, 620, 350].map(t => sample(frames, t)[13].join('')),
    ['1111', '0000', '0100', '1111', '0000'],
  );
});
test('観戦の仕掛けは、現れたコマから種類と大きさが決まっている', async () => {
  const props = (frames, t) => sample(frames, t)[11];
  // 見本の牙は、出た瞬間だけ、種類も大きさも0で録れている
  const clip = JSON.parse(readFileSync('generator/data/replay-nox.json', 'utf8'));
  assert.ok(props(clip.frames, 226).length === 14 && props(clip.frames, 226).every(q => !q[1] && !q[7] && !q[8]));
  const { default: list } = await import('data:text/javascript,' + encodeURIComponent(replayModule(false)));
  const { frames, appeared } = openRecord(list.find(r => r.clip));
  assert.deepEqual(props(frames, 226), props(clip.frames, 228));
  assert.ok(props(frames, 226).every(q => q[7] > 0 && q[8] === 49 && appeared.get(q[0]) === 226));

  const row = (t, ...things) => Object.assign([t], { 11: things });
  const blank = id => [id, 0, 1, 2, 3, 90, 0, 0, 0],
    root = [1, 0, 1, 2, 3, 90, 0, 12, 20],
    old = [2, 5, 1, 2, 3, 90, 0];
  const rows = [row(0, old, blank(1)), row(2, old, root), row(4, old, blank(3))];
  fillProps(rows);
  assert.deepEqual(
    rows.map(a => a[11]),
    [[old, root], [old, root], [old]],
  );
});
test('見本の仕掛けは、氷の柱と牙。氷の柱は、予兆の円が消える時に立つ', async () => {
  const { default: list } = await import('data:text/javascript,' + encodeURIComponent(replayModule(false)));
  const games = list.map(openRecord),
    kinds = Object.keys(SCENERY);
  // 番号は data/scenery.js の並び順。種類を途中に足すと、見本の物が別の物に変わる
  assert.deepEqual(
    games.map(({ frames }) => [...new Set(frames.flatMap(a => a[11].map(q => kinds[q[1]])))]),
    [['ice'], ['fang']],
  );
  const { frames, events, appeared } = games[0];
  const pillars = new Map(frames.flatMap(a => a[11]).map(q => [q[0], q]));
  assert.equal(pillars.size, 8);
  for (const [id, , x, , z, , , , wait] of pillars.values()) {
    const end = appeared.get(id) + wait + SCENERY.ice.in;
    assert.ok(
      events.some(e => e[1] === 'zone' && e[0] + e[2] === end && Math.hypot(e[3].l.x - x, e[3].l.z - z) < 0.01),
      id + ' ' + end,
    );
  }
});
test('以前の見本でも吹雪の四つの光を補い、新しい記録には重ねない', () => {
  const r = JSON.parse(readFileSync('generator/data/replay-fenris.json', 'utf8'));
  const runes = warnings(r).filter(e => e[1] === 'effect' && e[3] === 'rune');
  assert.equal(runes.length, 4);
  assert.ok(runes.every(e => e[0] === 630 && duration(e) === 72));
  const at = [0.5, 141, -375.5];
  const row = [10];
  row[11] = [
    [1, 19, 1, 141, 2, 35, 0, 16, 49],
    [2, 19, 3, 141, 4, 35, 0, 16, 49],
  ];
  const events = [
    [10, 'sound', 'mob.wither.ambient', at],
    [62, 'sound', 'mob.evocation_fangs.attack', at],
  ];
  const old = { room: 5, frames: [row], events };
  assert.deepEqual(warnings(old)[1], [10, 'side', 52, at, 35]);
  assert.equal(warnings({ ...old, marks: true }), events);
});
test('観戦は向きの境界を短い方へ回り、転移や戦いの空白をつながない', () => {
  const a = [0, 0, 0, 179, 0],
    b = [2, 4, 6, -179, 10];
  assert.deepEqual(blend(a, b, 0.5), [1, 2, 3, 180, 5]);
  assert.deepEqual(blend(a, [22, 0, 0, 0, 0], 0.5), a);
  const row = (t, q, props) => [t, q, q, 1000, 990, 30, 0, 'boss_fenris', 0, 0, [], props, [], []];
  const { frames } = openRecord({
    read: () => ({ frames: [row(0, a, [[1]]), row(2, b, null), row(70, a, [])], events: [] }),
  });
  assert.equal(after(frames, 2), 2);
  assert.deepEqual(sample(frames, 23)[1], b);
  assert.deepEqual(sample(frames, 23)[11], [[1]]);
  assert.deepEqual(sample(frames, 1)[1], [1, 2, 3, 180, 5]);
});
test('文書・更新・仕様書はサーバーを必要としない。複数の変更には必要な点検を重ねる', () => {
  assert.equal(plan(['README.md']).world, false);
  const docs = plan(['docs/update/worker.js', 'README.md']);
  assert.equal(docs.mode, 'update');
  assert.equal(docs.browser, true);
  assert.deepEqual(docs.tests, []);
  const spec = plan(['tools/docs/pages/start.md', 'docs/update/page.css']);
  assert.ok(spec.world && spec.browser && !spec.tests.length);
});
test('住人・迷宮・ボス・撮影・地形は必要な試験を選び、共通処理と未知の変更は全件', () => {
  const samples = [
    ['src/scripts/data/npcs/smith.js', ['life-wake', 'town', 'voices', 'forge']],
    ['src/scripts/data/npcs/guard_s.js', ['gate-apart', 'life-rest-2']],
    ['src/scripts/data/quests/gand.js', ['asks', 'stars', 'reload']],
    ['src/scripts/bosses/moves.js', ['boss-castle-2', 'boss-desert', 'party']],
    ['src/scripts/bosses/nox.js', ['boss-castle-4', 'moves-nox', 'traits-nox2', 'doom-nox', 'travelers']],
    ['src/debug/debug_photo.js', ['debug-photo', 'debug-set']],
    ['generator/dungeons.mjs', ['dungeon-snow', 'walk-snow-in', 'again-snow']],
    ['generator/terrain.mjs', ['walk-forest-out', 'plants', 'lava']],
  ];
  for (const [file, expected] of samples) {
    const p = plan([file]);
    assert.notEqual(p.mode, 'full', file);
    for (const name of expected) assert.ok(p.tests.includes(name), name);
  }
  for (const files of [
    [],
    ['README.md', 'unknown'],
    ['src/scripts/core/store.js'],
    ['tools/update/save-1.4.0.json'],
    ['package.json'],
  ])
    assert.deepEqual(plan(files).tests, all);
  assert.deepEqual(plan(['README.md'], { all: true }).tests, all);
  assert.deepEqual(plan(['src/debug/debug.js'], { main: true }).tests, all);
  const mixed = plan(['docs/update/worker.js', 'generator/terrain.mjs', 'src/scripts/data/npcs/smith.js']);
  assert.ok(mixed.browser && mixed.tests.includes('town') && mixed.tests.includes('lava'));
});
test('並列実行の分割に重複も抜けもない', () => {
  for (const files of [[], ['src/debug/debug.js'], ['generator/homes.mjs']]) {
    const p = plan(files);
    const ran = p.shards.flatMap(shard =>
      execFileSync(process.execPath, ['tools/server/test.mjs', ...p.tests, '--shard', shard, '--list'], {
        encoding: 'utf8',
      })
        .trim()
        .split('\n')
        .slice(0, -1)
        .map(line => line.split(/\s/)[0]),
    );
    assert.deepEqual(ran.sort(), p.tests.sort());
  }
});
test('7種類のひな形の登録と重複・パスの拒否', async () => {
  for (const [kind, existing] of [
    ['npc', 'smith'],
    ['quest', 'gand'],
    ['enemy', 'wolf'],
    ['boss', 'nox'],
    ['item', 'potion_s'],
    ['building', null],
    ['dungeon', 'forest'],
  ]) {
    if (existing) await assert.rejects(scaffold(kind, existing), /登録済み/);
    const { files, original } = await scaffold(kind, 'sample_builder');
    assert.ok(files.size > 0);
    assert.ok([...files.values()].some(s => s.includes('@asteria-draft')));
    for (const [f, src] of original) {
      assert.notEqual(files.get(f), src);
      assert.equal(readFileSync(f, 'utf8'), src);
    }
  }
  for (const raw of ['', '../other', 'a b', '0a', 'aux', 'a;echo', '__proto__'])
    await assert.rejects(scaffold('npc', raw));
});
test('識別子から日本語名、参照ファイル、実在する試験を引ける', () => {
  for (const [kind, id, name] of [
    ['npc', 'smith', 'ガンド'],
    ['quest', 'gand', '名匠のこだわり'],
    ['boss', 'nox', '星喰いノクス'],
    ['dungeon', 'forest', '大樹の根'],
    ['item', 'sword_1', '見習いの剣'],
    ['area', 'town', '灯の街ルーメン'],
  ]) {
    const x = JSON.parse(
      execFileSync(process.execPath, ['tools/dev/inspect.mjs', kind, id, '--json'], { encoding: 'utf8' }),
    );
    assert.equal(x.name, name);
    assert.ok(x.tests.length && x.tests.every(n => all.includes(n)) && x.sources.length);
    if (id === 'nox') assert.ok(['moves-nox', 'traits-nox', 'doom-nox2'].every(n => x.tests.includes(n)));
    if (id === 'smith')
      assert.ok(x.related.quests.includes('gand') && x.sources.some(s => s.includes('npcs/smith.js:')));
  }
});
test('地形の色番号が変わっても同じブロックと判定。地下の追加・削除・置換を区別', () => {
  const make = (names, cells) => ({
    meta: { sx: 2, sy: 2, sz: 1, x0: -1, y0: -64, z0: 0, pal: names.map(name => ({ name })) },
    cells,
  });
  const a = make(['air', 'stone', 'dirt'], [0, 1, 2, 2]);
  const b = make(['stone', 'air', 'dirt'], [0, 1, 0, 2]);
  const { changes } = difference(a, b);
  assert.deepEqual([changes.added, changes.removed, changes.changed, changes.total], [1, 1, 1, 3]);
  assert.equal(difference(a, a).changes.total, 0);
});
test('戦闘計測はサーバー異常と試験の再実行を除き、死亡と不合格を区別', () => {
  const row = {
    battle: {
      boss: 'boss_fenris',
      mode: 'boss',
      cls: 'bow',
      level: 19,
      won: true,
      ticks: 900,
      deaths: 0,
      potions: 2,
      hits: 3,
      hpPercent: 80,
    },
    errors: [],
  };
  const [r] = summary(
    [
      row,
      { ...row, battle: { ...row.battle, won: false, deaths: 2 } },
      { ...row, retry: true },
      { ...row, errors: ['起動失敗'] },
    ],
    [{ key: 'boss_fenris/boss/bow', seconds: 48 }],
  );
  assert.deepEqual([r.runs, r.first, r.winPercent, r.seconds, r.secondsDelta, r.deaths], [2, 1, 50, 45, -3, 1]);
  assert.equal(new Set(fights().map(f => f.scenario)).size, 18);
  const scene = (o, name) => fights(o).find(f => f.name === name)?.scenario;
  assert.match(scene({ lean: true }, 'snow-bow'), /^dungeon:snow:bow:boss:0\.75:\d+,\d+,\d+$/);
  assert.match(scene({ aid: true }, 'nox-mage'), /^dungeon:castle:mage:nox:1\.0:\d+,\d+,\d+,1$/);
  assert.match(scene({ again: '60' }, 'forest-sword'), /^dungeon:forest:sword:boss:0\.75:60,\d+,\d+,2$/);
  assert.equal(scene({ again: '60' }, 'zephyr-bow'), undefined);
});
test('配布準備は未実施・失敗・重複を拒否し、変更履歴を版ごとに選ぶ', () => {
  const rows = all.map(name => ({ name, passed: true, battle: { won: true } }));
  validatePlay(rows);
  assert.throws(() => validatePlay(rows.slice(1)));
  assert.throws(() => validatePlay([...rows, rows[0]]));
  assert.throws(() => validatePlay([{ ...rows[0], passed: false }, ...rows.slice(1)]));
  assert.throws(() => notes('## 次の版\n未配布', '1.4.0'));
  assert.deepEqual(notes('## 次の版\nA\n## 1.4.0(配布版)\nB\n', '1.4.0'), { current: 'B', upcoming: 'A' });
});
test('試遊の印、作業名、回数に不正な値を渡したときは開始しない', () => {
  for (const args of [
    ['tools/dev/cli.mjs', 'trial', '../x'],
    ['tools/dev/cli.mjs', 'task', '1', '../x'],
    ['tools/server/balance.mjs', '--repeat', '0'],
  ]) {
    const r = spawnSync(process.execPath, args, { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /印|例|回数/);
  }
});
test('次の版の番号重複、変更履歴の空欄、説明文の改行を拒否する', async () => {
  const { nextText } = await import('../release/next.mjs');
  const date = '2026/12/30 12:00',
    log = '## 次の版\n\n- 確認用の履歴\n\n';
  const files = nextText('98.7.6', undefined, date, log);
  // 見出しのあとの空行を残し、前の版の行のすぐ上に入れる
  assert.match(
    files['tools/release/page/description.txt'],
    /■ 更新履歴\n\nv98\.7\.6（2026\/12\/30 12:00）　確認用の履歴\nv\d/,
  );
  assert.match(files['CHANGELOG.md'], /## 98\.7\.6\(配布版\)/);
  assert.throws(() => nextText('0.0.0', '内容', date, log));
  assert.throws(() => nextText('98.7.6', '題\n追記', date, log));
  assert.throws(() => nextText('98.7.6', '題', date, '## 次の版\n'));
});

test('点検後の再編集・削除と、配布前の更新データの作り忘れを検出する', () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'asteria-compare-'));
  try {
    const script = path.join(folder, 'BP', 'story.js');
    const missing = fingerprint([script]);
    const files = { 'story.js': Buffer.from('a').toString('base64') };
    const map = { db: files, packs: { BP: files, RP: files } };
    const delta = {
      files: { 'BP/story.js': 'a' },
      required: { BP: ['story.js'], RP: ['story.js'] },
      hashes: { 'RP/story.js': sha('a') },
    };
    for (const dir of ['world/db', 'BP', 'RP']) write(path.join(folder, dir, 'story.js'), 'a');
    const first = fingerprint([script]);
    assert.notEqual(first, missing);
    matchUpdate(map, delta, folder);
    assert.throws(() => matchUpdate(map, { ...delta, files: { 'BP/story.js': 'b' } }, folder), /差分更新/);
    // 増えたファイルや変わったスクリプトを、差分に入れ忘れたとき
    assert.throws(() => matchUpdate(map, { ...delta, required: { BP: ['story.js'], RP: [] } }, folder), /差分更新/);
    assert.throws(() => matchUpdate(map, { ...delta, hashes: { 'RP/story.js': sha('b') } }, folder), /差分更新/);
    const picture = { ...delta, files: { 'BP/story.js': null } };
    matchUpdate(map, { ...picture, data: { 'BP/story.js': files['story.js'] } }, folder);
    assert.throws(() => matchUpdate(map, { ...picture, data: { 'BP/story.js': 'Yg==' } }, folder), /差分更新/);
    write(script, 'b');
    assert.notEqual(first, fingerprint([script]));
    assert.throws(() => matchUpdate(map, delta, folder), /変更を更新/);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test('撃破の瞬間のHPと時間を固定し、全回復と演出中の薬を数えない', () => {
  const boss = { type: 'boss_fenris', scene: false, f: { dead: false } };
  let state = { tick: 10, cls: 'bow', level: 19, deaths: 0, potions: 4, hits: 1, hpPercent: 100 };
  const meter = battleMeter('boss', boss.type, () => ({ ...state }));
  meter.observe(boss);
  assert.equal(meter.result(true), null);
  boss.f.dead = true;
  Object.assign(state, { tick: 910, potions: 6, hits: 4, hpPercent: 31 });
  meter.observe(boss);
  Object.assign(state, { tick: 966, potions: 7, hpPercent: 100, level: 20 });
  meter.observe(boss);
  const battle = meter.result(true);
  assert.deepEqual(battle, {
    timing: 'before-reward',
    boss: 'boss_fenris',
    mode: 'boss',
    cls: 'bow',
    level: 19,
    won: true,
    ticks: 900,
    deaths: 0,
    potions: 2,
    hits: 3,
    hpPercent: 31,
  });
  const [group] = summary([{ battle, errors: [] }], [{ key: 'boss_fenris/boss/bow', seconds: 50 }]);
  assert.equal(group.secondsDelta, null);
  assert.equal(summary([{ battle, errors: [] }], [{ ...group, seconds: 50 }])[0].secondsDelta, -5);
});
test('ノクスの通し戦、第一形態、第二形態の計測範囲を分ける', () => {
  let tick = 0;
  const sample = () => ({ tick, cls: 'mage', level: 28, deaths: 0, potions: 0, hits: 0, hpPercent: 60 });
  const first = { type: 'boss_nox', scene: false, f: { dead: false } },
    second = { type: 'boss_nox2', scene: true, f: { dead: false } };
  const meters = ['nox', 'nox1', 'nox2'].map(mode => battleMeter(mode, first.type, sample));
  const observe = (boss, t) => {
    tick = t;
    for (const meter of meters) meter.observe(boss);
  };
  observe(first, 10);
  first.f.dead = true;
  observe(first, 400);
  observe(second, 486);
  assert.equal(meters[2].result(false), null);
  second.scene = false;
  observe(second, 560);
  second.f.dead = true;
  observe(second, 1200);
  assert.deepEqual(
    meters.map(m => m.result(true).ticks),
    [1190, 390, 640],
  );
});
test('再挑戦で消えたボスを倒した扱いにせず、二戦目の撃破を記録する', () => {
  const first = { type: 'boss_granbel', f: { dead: false } },
    next = { type: first.type, f: { dead: false } };
  let tick = 0;
  const meter = battleMeter('boss', first.type, () => ({
    tick,
    level: 7,
    cls: 'sword',
    deaths: tick > 200 ? 1 : 0,
    potions: 0,
    hits: 0,
    hpPercent: 55,
  }));
  meter.observe(first);
  first.f.dead = true;
  tick = 200;
  meter.observe(first);
  tick = 300;
  meter.observe(next);
  assert.equal(meter.result(true), null);
  assert.equal(meter.result(false).won, false);
  next.f.dead = true;
  tick = 740;
  meter.observe(next);
  assert.equal(meter.result(true).ticks, 740);
  assert.equal(meter.result(true).deaths, 1);
});

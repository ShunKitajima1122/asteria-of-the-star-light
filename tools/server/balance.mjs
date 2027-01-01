// 時間はシナリオ起動からではなく、出現演出の終わりからゲーム内のティックで測る。
import path from 'node:path';
import { parseArgs } from 'node:util';
import { spawnSync } from 'node:child_process';
import { readJson, walk } from '../lib/files.mjs';
import { write, main } from '../dev/common.mjs';

/** 推奨レベルに届かないまま来た人。レベルが低く、薬も少ない [レベル, 回復薬, エーテル]。灯守べんとうを1つ食べてから挑む */
const LEAN = {
  forest: [6, 6, 2],
  desert: [11, 6, 3],
  snow: [17, 6, 3],
  volcano: [22, 6, 3],
  zephyr: [25, 6, 4],
  nox: [26, 8, 4],
};
/** 戦いの一覧。lean は推奨レベルに届かない人。aid は、同じ人が「旅人の灯火」と戦う。
 *  again は、本編を終えてこのレベルになった人が、薬を16個ずつ持って「追憶の戦い」に挑む(ゼフィルはいない) */
export function fights({ lean, aid, again } = {}) {
  const names = { forest: '森', desert: '砂漠', snow: '雪山', volcano: '火山', zephyr: 'ゼフィル', nox: 'ノクス' };
  if (again) delete names.zephyr;
  const kit = id => (again ? [again, 16, 16, 2] : aid ? [...LEAN[id], 1] : lean && LEAN[id]);
  return Object.keys(names).flatMap(id =>
    ['sword', 'bow', 'mage'].map(cls => ({
      name: id + '-' + cls,
      // ノクスは、床の光を見のがさない人で測る。見のがすと、大技で倒れて、ほとんど勝てない
      scenario: [
        'dungeon',
        ['zephyr', 'nox'].includes(id) ? 'castle' : id,
        cls,
        id === 'nox' ? 'nox:1.0' : 'boss:0.75',
        ...(kit(id) ? [kit(id)] : []),
      ].join(':'),
      sec: (id === 'nox' ? 420 : 190) * (again ? 2 : 1),
      about: names[id] + ' ' + cls + ' の戦闘計測',
    })),
  );
}
const mean = a => (a.length ? Number((a.reduce((s, x) => s + x, 0) / a.length).toFixed(2)) : null);
export function summary(rows, baseline = []) {
  const groups = new Map();
  for (const row of rows) {
    // 試験のやり直しを含めると、不合格だった戦いほど重みが大きくなってしまう。
    if (row.retry || !row.battle || row.errors.length) continue;
    const m = row.battle;
    const key = [m.boss, m.mode, m.cls].join('/');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  }
  return [...groups]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, ms]) => {
      const wins = ms.filter(m => m.won);
      const timing = ms[0].timing ?? 'after-reward';
      if (ms.some(m => (m.timing ?? 'after-reward') !== timing))
        throw Error('計測の終了時点が異なる記録は分けて集計してください');
      const previous = baseline.find(x => x.key === key && (x.timing ?? 'after-reward') === timing);
      const sec = mean(wins.map(m => m.ticks / 20));
      return {
        key,
        timing,
        level: ms[0].level,
        runs: ms.length,
        wins: wins.length,
        first: wins.filter(m => !m.deaths).length,
        winPercent: mean(ms.map(m => (m.won ? 100 : 0))),
        seconds: sec,
        secondsDelta: previous?.seconds != null && sec != null ? Number((sec - previous.seconds).toFixed(2)) : null,
        deaths: mean(ms.map(m => m.deaths)),
        potions: mean(ms.map(m => m.potions)),
        hits: mean(ms.map(m => m.hits)),
        hpPercent: mean(wins.map(m => m.hpPercent)),
      };
    });
}
export function markdown(report) {
  const lines = [
    '## ボス戦の計測',
    '',
    '職業別。勝利秒と残りHPは勝った回、ほかの平均は全戦。戦闘中のやり直しを含みます。試験の再実行とサーバー異常は集計から除きます。',
    report.groups.every(g => g.timing === 'before-reward')
      ? 'ボスの撃破を検出した時の値です。撃破後の演出と報酬による回復は含みません。'
      : '報酬を受け取った後に計測した古い記録が含まれます。',
    '',
    '| 対戦 / 区間 / 職業 | Lv | 勝利 | 勝率% | 初回勝利 | 勝利秒 | 秒の差 | 倒れた回数 | 薬 | 被弾 | 残りHP% |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
  ];
  for (const r of report.groups)
    lines.push(
      '| ' +
        [
          r.key,
          r.level,
          r.wins + '/' + r.runs,
          r.winPercent,
          r.first,
          r.seconds,
          r.secondsDelta,
          r.deaths,
          r.potions,
          r.hits,
          r.hpPercent,
        ]
          .map(v => v ?? '—')
          .join(' | ') +
        ' |',
    );
  lines.push('', '試験の再実行 ' + report.retries + ' 本 / サーバー異常・記録なし ' + report.missing + ' 本', '');
  return lines.join('\n');
}
export function aggregate(rows, baseline) {
  const report = {
    groups: summary(rows, baseline),
    retries: rows.filter(r => r.retry).length,
    missing: rows.filter(r => !r.retry && r.expected && (!r.battle || r.errors.length)).length,
  };
  write('build/balance.json', report);
  write('build/balance.md', markdown(report));
  return report;
}
if (path.resolve(process.argv[1] ?? '') === path.resolve('tools/server/balance.mjs'))
  main(() => {
    const { values: v, positionals: ids } = parseArgs({
      allowPositionals: true,
      options: {
        class: { type: 'string' },
        jobs: { type: 'string' },
        speed: { type: 'string' },
        repeat: { type: 'string', default: '3' },
        list: { type: 'boolean' },
        lean: { type: 'boolean' },
        aid: { type: 'boolean' },
        again: { type: 'string' },
        report: { type: 'string' },
        baseline: { type: 'string' },
      },
    });
    let rows;
    if (v.report) {
      const dir = v.report;
      rows = walk(dir)
        .filter(f => path.basename(f) === 'result.json')
        .flatMap(f => readJson(path.join(dir, f)));
      if (!rows.length) throw Error('集計する試験の記録がありません');
    } else {
      if (v.again && !/^[1-9]\d?$/.test(v.again)) throw Error('--again には、挑む人のレベルを書く');
      const names = fights(v).map(f => f.name);
      if (ids.some(id => !names.some(n => n === id || n.startsWith(id + '-'))))
        throw Error('試験一覧は npm run balance -- --list');
      const selected = names.filter(
        n =>
          (!v.class || n.endsWith('-' + v.class)) &&
          (!ids.length || ids.some(id => n === id || n.startsWith(id + '-'))),
      );
      if (
        !selected.length ||
        !/^(?:[1-9]|[1-9]\d|100)$/.test(v.repeat) ||
        (v.jobs !== undefined && !/^(?:[1-9]|1[0-6])$/.test(v.jobs))
      )
        throw Error('職業は sword, bow, mage、回数は1〜100、同時実行は1〜16');
      const r = spawnSync(
        process.execPath,
        [
          'tools/server/test.mjs',
          '--balance',
          ...(v.lean ? ['--lean'] : []),
          ...(v.aid ? ['--aid'] : []),
          ...(v.again ? ['--again', v.again] : []),
          ...selected,
          ...(v.list ? ['--list'] : ['--repeat', v.repeat]),
          ...(v.jobs ? ['--jobs', v.jobs] : []),
          ...(v.speed ? ['--speed', v.speed] : []),
        ],
        { stdio: 'inherit' },
      );
      if (r.status !== 0) process.exitCode = 1;
      if (v.list) return;
      if (r.status !== 0 && r.status !== 1) throw Error('計測を開始できません');
      rows = readJson('build/test/result.json');
      if (rows.length !== selected.length * Number(v.repeat)) throw Error('記録がそろっていません');
    }
    const report = aggregate(rows, v.baseline ? readJson(v.baseline).groups : []);
    console.log(markdown(report));
    if (report.missing) process.exitCode = 1;
  });

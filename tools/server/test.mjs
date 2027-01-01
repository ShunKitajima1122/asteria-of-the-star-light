// 公式サーバーでの自動プレイ試験: npm test   (先に npm run build と npm run server)
//   src/test のスクリプトを足したワールドを起動し、サーバーの中の「シミュレートプレイヤー」に実際に遊ばせる
//   npm test -- town farm      … 名前を選んで動かす(boss- のように、名前の始まりだけでもよい)
//   npm test -- --list         … 名前と内容の一覧
//   npm test -- --jobs 4       … 同時に動かす数(1つにつきメモリを500MBほど使う)
//   npm test -- --speed 1      … ゲームをふだんの速さで進める(ふつうは16倍。しくみは fastclock.c)
//   npm test -- farm --repeat 6 … 同じ試験を何本も流し、合格の割合を見る(たまに失敗する試験を調べるとき)
//   npm test -- --shard 1/4    … 全体を4つに分けた1つめだけ(GitHub Actions用)
import fs from 'fs';
import { fights } from './balance.mjs';
import { AGAIN, archive, directory } from './replay.mjs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import { ROOT, args, readJson } from '../lib/files.mjs';
import { readNbt, writeNbt, B, C } from '../../generator/lib/nbt.mjs';
import { SERVER_VERSION, hasServer, place, prepare, run, runSync, whyNot } from './files.mjs';

const opt = args(process.argv.slice(2), ['list', 'balance', 'lean', 'aid']),
  stop = m => {
    console.error(m);
    process.exit(1);
  };
/** 長い順。空いた枠から次を始めると、全体が早く終わる */
let list = (opt.balance ? fights(opt) : readJson(path.join(ROOT, 'tools/server/scenarios.json'))).sort(
  (a, b) => b.sec - a.sec,
);
if (opt._.length) {
  const none = opt._.filter(n => !list.some(s => s.name.startsWith(n)));
  if (none.length) stop(`その名前の試験はありません: ${none.join(' ')}\n一覧は npm test -- --list`);
  list = list.filter(s => opt._.some(n => s.name === n || (s.name.startsWith(n) && !list.some(x => x.name === n))));
}
if (opt.shard) {
  // 長い物から順に、いちばん空いている組へ入れて、組ごとの時間をそろえる
  const [i, n] = String(opt.shard).split('/').map(Number),
    groups = Array.from({ length: n }, () => ({ sec: 0, list: [] }));
  for (const s of list) {
    const g = groups.reduce((a, b) => (b.sec < a.sec ? b : a));
    g.sec += s.sec;
    g.list.push(s);
  }
  list = groups[i - 1].list;
}
if (opt.repeat)
  list = list.flatMap(s =>
    Array.from({ length: +opt.repeat }, (_, i) => ({ ...s, name: i ? `${s.name}-r${i + 1}` : s.name })),
  );
if (opt.list) {
  for (const s of list) console.log(`${s.name.padEnd(20)} ${String(s.sec).padStart(3)}秒  ${s.about}`);
  console.log(`${list.length}本`);
  process.exit(0);
}
if (!list.length || !Number.isInteger(+(opt.jobs ?? 1)) || +(opt.jobs ?? 1) < 1 || +(opt.jobs ?? 1) > 32)
  stop('試験の本数と同時実行数を確認してください');
let speed = +(opt.speed ?? 16);
if (!Number.isInteger(speed) || speed < 1 || speed > 32) stop('速さは1〜32の整数で書いてください');
const output = path.join(ROOT, 'build/test/result.json');
fs.rmSync(output, { force: true });
const results = [];
const why = whyNot();
if (why) stop(why);
if (!hasServer()) stop(`公式サーバー ${SERVER_VERSION} がありません。npm run server で用意のしかたが出ます`);
for (const f of ['build/world/level.dat', 'build/mapdata.json', 'build/routes.js'])
  if (!fs.existsSync(path.join(ROOT, f))) stop('先に npm run build を実行してください');

// ---- 試験用のワールドのひな形: できあがった世界に、試験用のパックを入れ、試験の命令を使えるようにする ----
const T = p => path.join(ROOT, 'build/test', p),
  packs = spawnSync(process.execPath, ['generator/packs.mjs', '--test', '--out', 'build/test'], {
    cwd: ROOT,
    env: { ...process.env, ASTERIA_REPLAY_TEST: list.length === 1 && list[0].name === 'debug-replay' ? '1' : '0' },
    encoding: 'utf8',
  });
if (packs.status) stop(packs.stdout + packs.stderr);
fs.rmSync(T('world'), { recursive: true, force: true });
fs.cpSync(path.join(ROOT, 'build/world'), T('world'), { recursive: true });
{
  const f = T('world/level.dat'),
    root = readNbt(fs.readFileSync(f).subarray(8));
  root.v.experiments = C({ gametest: B(1), experiments_ever_used: B(1), saved_with_toggled_experiments: B(1) });
  root.v.commandsEnabled = B(1);
  const body = writeNbt(root),
    head = Buffer.alloc(8);
  head.writeInt32LE(10, 0);
  head.writeInt32LE(body.length, 4);
  fs.writeFileSync(f, Buffer.concat([head, body]));
}
for (const [d, kind] of [
  ['BP', 'behavior'],
  ['RP', 'resource'],
]) {
  const { header } = readJson(T(d + '/manifest.json'));
  fs.cpSync(T(d), T(`world/${kind}_packs/${d}`), { recursive: true });
  fs.writeFileSync(
    T(`world/world_${kind}_packs.json`),
    JSON.stringify([{ pack_id: header.uuid, version: header.version }]),
  );
}

// ---- 起動 ----
const LOGS = T('logs'),
  work = `/tmp/asteria-test-${process.pid}`,
  port = +(opt.port ?? 19400);
fs.rmSync(LOGS, { recursive: true, force: true });
fs.mkdirSync(LOGS, { recursive: true });
const base = await prepare(T('world'), work).catch(e => stop('サーバーを用意できません\n' + e.message));
if (speed > 1 && runSync('fast', work).status) {
  console.log('時計を速める部品を作れないので、ふだんの速さで動かします(Linuxに gcc を入れると、数分で終わります)');
  speed = 1;
}
// 速めると、1本がCPUを1つ近く使う。ふだんの速さでは、ほとんど待っているだけ
const most = speed > 1 ? 8 : 15,
  jobs = Math.min(list.length, +(opt.jobs ?? Math.max(1, Math.min(most, Math.floor(os.cpus().length * 0.75))))),
  slots = Array.from({ length: jobs }, (_, i) => port + i * 2),
  t0 = Date.now();
/** 1本動かして、記録を読む */
async function play(s, slot, again = '', rate = speed) {
  const log = path.join(LOGS, s.name + again + '.log'),
    // 起動と外のサービスへの接続は速くならないので、その分の1分を足す
    max = Math.ceil(Math.max(180, s.sec * 3) / rate) + (rate > 1 ? 60 : 0),
    t = Date.now(),
    once = async () => {
      const r = await run('one', base, work, s.name, s.scenario, place(log), slot, max, s.runs ?? 1, rate);
      return [r, fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : ''];
    };
  let [r, text] = await once();
  // 時計を速めると、500回に2回ほど、起動してすぐにサーバーが落ちる。遊んだ結果ではないので、1回だけ起動し直す
  const fell = rate > 1 && text.includes('\n[run.sh] ');
  if (fell) {
    fs.renameSync(log, path.join(LOGS, s.name + '-fell.log'));
    [r, text] = await once();
  }
  const lines = text.split('\n').map(l => l.replace(/\r$/, '')),
    said = lines.filter(l => l.includes('[T] ')).map(l => l.slice(l.indexOf('[T] ') + 4)),
    done = said.filter(l => l.startsWith('TESTDONE')).length,
    ng = said.filter(l => l.startsWith('NG ')),
    // スクリプトの外で出た誤り(パックの書きまちがいなど)も見のがさない
    errors = lines.filter(l => /\bERROR\]|ran with error|failed to create context/.test(l) && !l.includes('[T] '));
  if (r.code || !text) errors.push('サーバーを動かせません: ' + r.out.trim());
  else if (done < (s.runs ?? 1)) {
    const last = lines.filter(l => l.trim());
    if (!last.some(l => l.startsWith('[run.sh] '))) errors.push(`${max}秒待っても終わりませんでした`);
    errors.push('記録の最後:', ...last.slice(-25));
  }
  const expected = !!opt.balance || s.name.startsWith('boss-');
  if (expected) {
    try {
      const name = s.name + again;
      const count = archive(directory, name, said);
      if (!count) errors.push('観戦用の戦闘記録がありません');
      else {
        const dest = T('replays');
        fs.mkdirSync(dest, { recursive: true });
        fs.copyFileSync(path.join(directory, name + '.json.gz'), path.join(dest, name + '.json.gz'));
      }
    } catch (e) {
      errors.push('戦闘記録を保存できませんでした ' + e.message);
    }
  }
  const measured = said.filter(l => l.startsWith('BALANCE '));
  let battle = null;
  if (expected) {
    try {
      if (measured.length !== 1) throw Error('missing');
      battle = JSON.parse(measured[0].slice('BALANCE '.length));
      if (
        battle.timing !== 'before-reward' ||
        typeof battle.won !== 'boolean' ||
        ![battle.ticks, battle.potions, battle.deaths, battle.hits, battle.hpPercent].every(
          v => Number.isInteger(v) && v >= 0,
        ) ||
        battle.hpPercent > 100
      )
        throw Error('invalid');
    } catch {
      errors.push('ボス戦の計測記録が不完全です');
    }
  }
  results.push({
    name: s.name,
    retry: !!again,
    speed: rate,
    fell,
    expected,
    battle,
    ng: ng.length,
    errors: errors.map(e => e.slice(0, 160)),
    passed: !ng.length && !errors.length,
    seconds: Math.round((Date.now() - t) / 1000),
  });
  return {
    s,
    ok: said.filter(l => l.startsWith('OK ')).length,
    ng,
    errors,
    fell,
    sec: Math.round((Date.now() - t) / 1000),
  };
}
const good = r => !r.ng.length && !r.errors.length;
const show = (r, mark) => {
  console.log(
    `${mark} ${r.s.name.padEnd(20)} 合格${String(r.ok).padStart(3)}  ${r.sec}秒${r.fell ? '  (落ちたので起動し直した)' : ''}`,
  );
  if (!good(r)) for (const l of [...r.ng, ...r.errors].slice(0, 40)) console.log('      ' + l.slice(0, 400));
};
console.log(
  `${list.length}本を、${speed > 1 ? speed + '倍' : 'ふだん'}の速さで、同時に${jobs}本ずつ動かします(ふだんの速さで1本ずつなら合計${Math.round(list.reduce((a, s) => a + s.sec, 0) / 60)}分)`,
);
const bad = [],
  queue = [...list];
fs.rmSync(T('replays'), { recursive: true, force: true });
let passed = 0;
try {
  await Promise.all(
    slots.map(async slot => {
      while (queue.length) {
        const r = await play(queue.shift(), slot);
        if (good(r)) passed += r.ok;
        else bad.push(r);
        show(r, good(r) ? '○' : '✕');
      }
    }),
  );
  // 戦いは運やサーバーの混みぐあいに左右されるので、不合格になった物だけ、ふだんの速さでもう一度確かめる
  const again = bad.length <= 8 && !opt.repeat ? [...bad] : [];
  if (again.length) console.log(`不合格になった${again.length}本を、ふだんの速さでやり直します`);
  await Promise.all(
    slots.map(async slot => {
      while (again.length) {
        const r = again.shift(),
          q = await play(r.s, slot, AGAIN, 1);
        if (good(q)) {
          passed += q.ok;
          bad.splice(bad.indexOf(r), 1);
        }
        show(q, good(q) ? '△ 2回目で合格' : '✕ 2回とも不合格');
      }
    }),
  );
} finally {
  fs.writeFileSync(output, JSON.stringify(results, null, 2) + '\n');
  runSync('clean', work);
}
console.log(
  `\n${list.length}本 ${((Date.now() - t0) / 60000).toFixed(1)}分  確かめた項目 ${passed}  不合格 ${bad.length}本  起動し直し ${results.filter(r => r.fell).length}本`,
);
console.log('記録は build/test/logs にあります');
process.exitCode = bad.length ? 1 : 0;

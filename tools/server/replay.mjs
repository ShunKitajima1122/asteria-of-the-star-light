// サーバーが出した1戦ずつの記録を、観戦用にまとめる。再挑戦で前の敗戦を上書きしない。
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { ROOT } from '../lib/files.mjs';
import { SCENERY } from '../../src/scripts/data/scenery.js';

export const directory = path.join(ROOT, 'build/replays');
/** やり直した試験の、記録の名前に付ける印。付けた名前の試験がほかにあると、その記録を上書きしてしまう */
export const AGAIN = '-again';
export function recordings(lines) {
  const out = [];
  let part = '',
    r;
  for (const line of lines) {
    if (line.startsWith('REPLAY+ ')) {
      part += line.slice(8);
      continue;
    }
    if (!line.startsWith('REPLAY ')) continue;
    const [t, kind, ...args] = JSON.parse(part + line.slice(7));
    part = '';
    if (kind === 'start') {
      r = { ...args[0], frames: [], events: [], won: false };
      out.push(r);
    } else if (r && kind === 'frame') {
      const row = [t, ...args];
      if (!r.frames.length || t > r.frames.at(-1)[0]) r.frames.push(row);
    } else if (r && kind === 'end') {
      r.won = args[0];
      r = null;
    } else if (r) r.events.push([t, kind, ...args]);
  }
  return out
    .filter(r => r.frames.length > 1)
    .map(r => {
      const frames = r.frames;
      const last = frames.findIndex(a => a[4] === 0 && (a[7] !== 'boss_nox' || r.mode === 'nox1'));
      if (r.won && last > 0) frames.length = last + 1;
      r.events = r.events.filter(e => e[0] <= frames.at(-1)[0]);
      return r;
    });
}

export function archive(dir, name, lines) {
  const list = recordings(lines);
  if (!list.length) return 0;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, name + '.json.gz'), gzipSync(JSON.stringify(list)));
  return list.length;
}

// 初期の記録では個別に描く光が抜けている。吹雪の扇、牙の向きと発動音が残っている場合だけ補う。
export function warnings(record) {
  const { frames, events } = record;
  if (record.marks) return events;
  const list = [...events];
  if (record.k === 'snow') {
    for (const [t, kind, life, shape] of events) {
      if (kind !== 'zone' || shape.k !== 'cone' || shape.ang !== 70 || shape.r !== 18.5 || life !== 72) continue;
      const { l, d } = shape;
      const step = 10.4 / Math.sqrt(2);
      const at = [l.x + (d.x + d.z) * step, l.y, l.z + (d.z - d.x) * step];
      list.push([t, 'effect', life, 'rune', at, 'gold', 1.7]);
    }
  }
  if (record.room === 5) {
    const index = Object.keys(SCENERY).indexOf('fang');
    for (const [t, kind, name, at] of events) {
      if (kind !== 'sound' || name !== 'mob.wither.ambient') continue;
      const row = frames.find(a => a[0] >= t && a[0] <= t + 2);
      const teeth = row?.[11]?.filter(q => q[1] === index && q[8] > 0) ?? [];
      if (teeth.length < 2 || !teeth.every(q => q[5] === teeth[0][5])) continue;
      const end = events.find(
        e =>
          e[0] > t &&
          e[0] <= t + 100 &&
          e[1] === 'sound' &&
          e[2] === 'mob.evocation_fangs.attack' &&
          e[3].every((v, i) => v === at[i]),
      );
      if (end) list.push([t, 'side', end[0] - t, at, teeth[0][5]]);
    }
  }
  return list.sort((a, b) => a[0] - b[0]);
}

// 仕掛けは、出したその時に値を読むと、種類も大きさもまだ0になっている(setProperty が効くのは次のティック)。
// 途中では変わらないので、次のコマの値で埋める。次のコマがない物は、何が出たのか分からないので外す。
export function fillProps(frames) {
  const known = new Map();
  for (const row of frames.toReversed())
    row[11] = row[11]?.flatMap(q => {
      // 大きさを残していない初期の記録は、そのまま使う
      if (q[7] !== 0) known.set(q[0], q);
      return known.has(q[0]) ? [known.get(q[0])] : [];
    });
}

// 読み込み時に全試合を展開すると重い。選んだ試合だけを開く。
export function replayModule(includeLocal) {
  const all = ['fenris', 'nox'].map(id =>
    JSON.parse(fs.readFileSync(path.join(ROOT, 'generator/data/replay-' + id + '.json'), 'utf8')),
  );
  if (includeLocal && fs.existsSync(directory)) {
    for (const name of fs
      .readdirSync(directory)
      .filter(n => n.endsWith('.json.gz'))
      .sort()) {
      const records = JSON.parse(
        gunzipSync(fs.readFileSync(path.join(directory, name)), { maxOutputLength: 32 * 1024 * 1024 }).toString(),
      );
      all.push(...records);
    }
  }
  const out = all.map(({ frames, events, ...info }) => {
    fillProps(frames);
    events = warnings({ frames, events, ...info });
    const ticks = frames.at(-1)[0];
    // 柱や溶岩の位置が同じ間は、前の値を指す。途中から見る時も先頭から計算し直す必要がない。
    let props = '';
    for (const row of frames) {
      const key = JSON.stringify(row[11]);
      if (props === key) row[11] = null;
      props = key;
    }
    const data = JSON.stringify({ frames, events }, (k, v) =>
      typeof v === 'number' ? Math.round(v * 10000) / 10000 : v,
    );
    return '{...' + JSON.stringify({ ...info, ticks }) + ',read:()=>JSON.parse(' + JSON.stringify(data) + ')}';
  });
  return 'export default [\n' + out.join(',\n') + '\n];\n';
}

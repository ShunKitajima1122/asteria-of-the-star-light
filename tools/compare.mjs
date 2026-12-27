// 作り直した物が、前の版とどこが違うかを一覧にする: npm run compare -- <前の版のフォルダー>
//   前の版のフォルダー … 別の場所に取り出して npm run build した、もう1つのこのリポジトリ
//   地形は乱数で作っているので、コードを1か所変えただけで、離れた所まで変わることがある。
//   思った所だけが変わったかを、ここで確かめる
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { ROOT, args, readJson, walk } from './lib/files.mjs';
const [from] = args()._;
if (!from) {
  console.error('使い方: npm run compare -- <前の版のフォルダー>');
  process.exit(1);
}
const OLD = path.resolve(from, 'build'),
  NEW = path.join(ROOT, 'build');
for (const d of [OLD, NEW])
  if (!fs.existsSync(d + '/snapshot.bin') || !fs.existsSync(d + '/BP')) {
    console.error(`${path.dirname(d)} で npm run build を実行してから比べてください`);
    process.exit(1);
  }
const out = [],
  say = (...l) => out.push(...l),
  many = (list, n) => [...list.slice(0, n), ...(list.length > n ? [`ほか${list.length - n}件`] : [])];

// ---- 地形 ----
const load = d => {
    const { pal, ...size } = readJson(d + '/snapshot.json'),
      raw = zlib.inflateSync(fs.readFileSync(d + '/snapshot.bin'));
    return {
      size,
      names: pal.map(p => p.name),
      keys: pal.map(p => JSON.stringify(p)),
      cells: new Uint16Array(raw.buffer, raw.byteOffset, raw.length / 2),
    };
  },
  a = load(OLD),
  b = load(NEW);
say('### 地形');
if (JSON.stringify(a.size) !== JSON.stringify(b.size)) say('- 世界の広さが変わったので、比べられません');
else {
  const { sx, sy, sz, x0, y0, z0 } = b.size,
    // ブロックの番号は版ごとに違うので、中身で見分ける
    ids = new Map(b.keys.map((k, i) => [k, i])),
    same = Uint32Array.from(a.keys, k => ids.get(k) ?? 65536),
    CELL = 8,
    changed = new Map();
  for (let i = 0; i < b.cells.length; i++) {
    if (same[a.cells[i]] === b.cells[i]) continue;
    const y = i % sy,
      z = ((i - y) / sy) % sz,
      x = Math.floor(i / sy / sz),
      k = [x, y, z].map(v => Math.floor(v / CELL)).join();
    let c = changed.get(k);
    if (!c) changed.set(k, (c = { n: 0, lo: [x, y, z], hi: [x, y, z], kinds: new Map() }));
    c.n++;
    [x, y, z].forEach((v, q) => {
      c.lo[q] = Math.min(c.lo[q], v);
      c.hi[q] = Math.max(c.hi[q], v);
    });
    const kind = `${a.names[a.cells[i]]} → ${b.names[b.cells[i]]}`;
    c.kinds.set(kind, (c.kinds.get(kind) ?? 0) + 1);
  }
  // となり合う区画を、ひとまとまりにする
  const groups = [];
  while (changed.size) {
    const [first] = changed.keys(),
      g = { n: 0, lo: [sx, sy, sz], hi: [0, 0, 0], kinds: new Map() },
      todo = [first];
    while (todo.length) {
      const k = todo.pop(),
        c = changed.get(k);
      if (!c) continue;
      changed.delete(k);
      g.n += c.n;
      c.lo.forEach((v, q) => (g.lo[q] = Math.min(g.lo[q], v)));
      c.hi.forEach((v, q) => (g.hi[q] = Math.max(g.hi[q], v)));
      for (const [kind, n] of c.kinds) g.kinds.set(kind, (g.kinds.get(kind) ?? 0) + n);
      const [x, y, z] = k.split(',').map(Number);
      for (let q = 0; q < 27; q++)
        todo.push([x + (q % 3) - 1, y + (Math.floor(q / 3) % 3) - 1, z + Math.floor(q / 9) - 1].join());
    }
    groups.push(g);
  }
  groups.sort((p, q) => q.n - p.n);
  const MD = readJson(NEW + '/mapdata.json'),
    // まとまりの場所を、近くの名前で言う
    places = [
      ...Object.values(MD.warps).map(p => [p.name, p]),
      ...Object.entries(MD.dungeons).flatMap(([k, d]) => d.rooms.map((r, i) => [`${k}の部屋${i}`, r])),
    ].filter(([n]) => n),
    near = c => {
      const [name, d] = places
        .map(([n, p]) => [n, Math.round(Math.hypot(p.x - c[0], p.z - c[2]))])
        .reduce((p, q) => (q[1] < p[1] ? q : p), ['', Infinity]);
      return `${name}から${d}マス`;
    },
    at = (lo, hi, o) => (lo === hi ? lo + o : `${lo + o}〜${hi + o}`);
  if (!groups.length) say('- 変わったブロックはありません');
  else {
    say(`- 変わったブロック ${groups.reduce((n, g) => n + g.n, 0)}個、${groups.length}か所`);
    const lines = groups.map(g => {
      const mid = g.lo.map((v, q) => (v + g.hi[q]) / 2 + [x0, y0, z0][q]),
        kinds = many(
          [...g.kinds].sort((p, q) => q[1] - p[1]).map(([k, n]) => `${k} ${n}個`),
          3,
        );
      return `  - x ${at(g.lo[0], g.hi[0], x0)}、y ${at(g.lo[1], g.hi[1], y0)}、z ${at(g.lo[2], g.hi[2], z0)}(${near(mid)}) ${g.n}個: ${kinds.join('、')}`;
    });
    say(...many(lines, 25).map(l => (l.startsWith('  -') ? l : '  - ' + l)));
  }
}

// ---- 住人・宝箱・仕掛けなどの場所 ----
say('', '### 住人・宝箱・仕掛けなどの場所');
const spots = [];
(function diff(p, q, where) {
  if (JSON.stringify(p) === JSON.stringify(q)) return;
  if (p && q && typeof p === 'object' && typeof q === 'object')
    for (const k of new Set([...Object.keys(p), ...Object.keys(q)])) diff(p[k], q[k], where ? `${where}.${k}` : k);
  else spots.push(`- ${where}: ${JSON.stringify(p) ?? 'なし'} → ${JSON.stringify(q) ?? 'なし'}`.slice(0, 200));
})(readJson(OLD + '/mapdata.json'), readJson(NEW + '/mapdata.json'), '');
say(...(spots.length ? many(spots, 25) : ['- 変わっていません']));

// ---- パックの中身 ----
say('', '### パックの中のファイル');
const files = [],
  // 識別番号とデバッグの画面は、確認用のワールドかどうかで変わるので、比べない
  body = f =>
    f.endsWith('/manifest.json')
      ? Buffer.from(
          fs
            .readFileSync(f, 'utf8')
            .replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g, '')
            .replace('/debug_main.js', '/main.js'),
        )
      : fs.readFileSync(f),
  list = d => new Set(walk(d).filter(f => !/^scripts\/debug/.test(f)));
for (const pack of ['BP', 'RP']) {
  const p = list(`${OLD}/${pack}`),
    q = list(`${NEW}/${pack}`);
  for (const f of [...new Set([...p, ...q])].sort()) {
    const mark = !p.has(f)
      ? '追加'
      : !q.has(f)
        ? '削除'
        : body(`${OLD}/${pack}/${f}`).equals(body(`${NEW}/${pack}/${f}`))
          ? null
          : '変更';
    if (mark) files.push(`- ${mark} ${pack}/${f}`);
  }
}
say(...(files.length ? many(files, 60) : ['- 変わっていません']));
console.log(out.join('\n'));

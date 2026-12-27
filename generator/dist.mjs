// 配布用ファイルの組み立て: node generator/dist.mjs → dist/星灯のアステリア.mcworld (確認用は dist/Asteria-<印>.mcworld)
// 先に build.mjs(ワールド)・packs.mjs(パック)を実行しておくこと。まとめて行うには make.mjs を使う
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { TRIAL, UUID, VERSION } from './packs.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  B = p => path.join(ROOT, 'build', p);
export const NAME = '星灯のアステリア';
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = b => {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
/** 依存なしのZIP書き出し(UTF-8名・Deflate) */
export function zip(entries) {
  const parts = [],
    dir = [];
  let off = 0;
  const D = ((2026 - 1980) << 9) | (12 << 5) | 23,
    T = 12 << 11;
  for (const [name, data] of entries) {
    const n = Buffer.from(name, 'utf8'),
      z = zlib.deflateRawSync(data, { level: 9 }),
      st = z.length >= data.length,
      body = st ? data : z,
      c = crc(data);
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0);
    h.writeUInt16LE(20, 4);
    h.writeUInt16LE(0x800, 6);
    h.writeUInt16LE(st ? 0 : 8, 8);
    h.writeUInt16LE(T, 10);
    h.writeUInt16LE(D, 12);
    h.writeUInt32LE(c, 14);
    h.writeUInt32LE(body.length, 18);
    h.writeUInt32LE(data.length, 22);
    h.writeUInt16LE(n.length, 26);
    parts.push(h, n, body);
    const e = Buffer.alloc(46);
    e.writeUInt32LE(0x02014b50, 0);
    e.writeUInt16LE(20, 4);
    e.writeUInt16LE(20, 6);
    e.writeUInt16LE(0x800, 8);
    e.writeUInt16LE(st ? 0 : 8, 10);
    e.writeUInt16LE(T, 12);
    e.writeUInt16LE(D, 14);
    e.writeUInt32LE(c, 16);
    e.writeUInt32LE(body.length, 20);
    e.writeUInt32LE(data.length, 24);
    e.writeUInt16LE(n.length, 28);
    e.writeUInt32LE(off, 42);
    dir.push(e, n);
    off += 30 + n.length + body.length;
  }
  const cd = Buffer.concat(dir),
    end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, end]);
}
/** 数え上げの順はOSで違うので、名前の順にそろえる。同じソースからは、どのパソコンでも同じファイルができる */
const walk = (d, p = '') =>
  fs
    .readdirSync(d, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : 1))
    .flatMap(e =>
      e.isDirectory() ? walk(path.join(d, e.name), p + e.name + '/') : [[p + e.name, path.join(d, e.name)]],
    );
/** 遊べるワールドのフォルダを out に作る */
export function assemble(out) {
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(B('world'), out, { recursive: true });
  for (const [d, k, id] of [
    ['BP', 'behavior', UUID.bp],
    ['RP', 'resource', UUID.rp],
  ]) {
    fs.cpSync(B(d), path.join(out, k + '_packs', 'Asteria_' + d), { recursive: true });
    fs.writeFileSync(
      path.join(out, `world_${k}_packs.json`),
      JSON.stringify([{ pack_id: id, version: VERSION }], null, 1),
    );
  }
  const icon = path.join(ROOT, 'generator/data/world_icon.jpeg');
  if (fs.existsSync(icon)) fs.copyFileSync(icon, path.join(out, 'world_icon.jpeg'));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const stage = B('stage');
  assemble(stage);
  const files = walk(stage);
  // デバッグの画面があってよいのは、確認用のワールドだけ
  const bad = files.filter(([n]) => (TRIAL ? /test/i : /test|debug/i).test(path.basename(n)));
  if (bad.length) throw new Error('配ってはいけないファイルが混ざっています: ' + bad.map(f => f[0]));
  const man = JSON.parse(fs.readFileSync(path.join(stage, 'behavior_packs/Asteria_BP/manifest.json'), 'utf8'));
  if (JSON.stringify(man).includes('beta')) throw new Error('ベータ版APIへの依存が残っています');
  if (!files.some(([n]) => n.endsWith('sounds/aster/town.ogg'))) throw new Error('曲が入っていません(assets/music)');
  const o = path.join(ROOT, 'dist', (TRIAL ? 'Asteria-' + TRIAL : NAME) + '.mcworld');
  fs.mkdirSync(path.dirname(o), { recursive: true });
  const z = zip(files.map(([n, f]) => [n, fs.readFileSync(f)]));
  fs.writeFileSync(o, z);
  console.log(`${path.relative(ROOT, o)}  ${files.length}ファイル  ${(z.length / 1048576).toFixed(1)}MB`);
}

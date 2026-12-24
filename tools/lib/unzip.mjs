// zipを展開する(追加の道具なし)
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
export function unzip(file, out) {
  const b = fs.readFileSync(file);
  let e = b.length - 22;
  while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('zipファイルではありません: ' + file);
  let p = b.readUInt32LE(e + 16),
    n = 0;
  for (let i = b.readUInt16LE(e + 10); i > 0; i--) {
    if (b.readUInt32LE(p) !== 0x02014b50) throw new Error('zipの目次がこわれています: ' + file);
    const method = b.readUInt16LE(p + 10),
      size = b.readUInt32LE(p + 20),
      [nameLen, extra, comment] = [28, 30, 32].map(o => b.readUInt16LE(p + o)),
      at = b.readUInt32LE(p + 42),
      name = b.toString('utf8', p + 46, p + 46 + nameLen),
      to = path.resolve(out, name);
    p += 46 + nameLen + extra + comment;
    if (to !== path.resolve(out) && !to.startsWith(path.resolve(out) + path.sep))
      throw new Error('外を指すファイル名があります: ' + name);
    if (name.endsWith('/')) {
      fs.mkdirSync(to, { recursive: true });
      continue;
    }
    const start = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28),
      body = b.subarray(start, start + size);
    if (method !== 0 && method !== 8) throw new Error('知らない圧縮の方法: ' + name);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, method ? zlib.inflateRawSync(body) : body);
    n++;
  }
  return n;
}

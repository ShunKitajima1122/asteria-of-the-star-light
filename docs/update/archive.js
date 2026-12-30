// .mcworld は通常の ZIP。元の圧縮データを使い、保存記録を展開し直した状態で保持しない。
const mb = 1024 * 1024;
const enc = new TextEncoder();
const dec = new TextDecoder('utf-8', { fatal: true });
export const limit = 256 * mb;
const table = new Uint32Array(256).map((_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
function crc(c, b) {
  for (let i = 0; i < b.length; i++) c = table[(c ^ b[i]) & 255] ^ (c >>> 8);
  return c;
}
const check = ok => {
  if (!ok) throw Error('ファイルが壊れているか、対応していない形式です。Minecraftからもう一度書き出してください。');
};
export function openZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const word = i => view.getUint16(i, true),
    long = i => view.getUint32(i, true);
  check(bytes.length >= 22 && bytes.length <= limit);
  let end = bytes.length - 22;
  const last = Math.max(0, end - 65535);
  while (end >= last && (long(end) !== 0x06054b50 || end + 22 + word(end + 20) !== bytes.length)) end--;
  check(end >= last && !long(end + 4) && word(end + 8) === word(end + 10));
  const count = word(end + 10),
    start = long(end + 16);
  check(count > 0 && count <= 8192 && start + long(end + 12) === end);
  const entries = new Map(),
    seen = new Set(),
    spans = [];
  let off = start,
    total = 0;
  for (let i = 0; i < count; i++) {
    check(off + 46 <= end && long(off) === 0x02014b50);
    const flags = word(off + 8),
      method = word(off + 10),
      sum = long(off + 16),
      size = long(off + 20),
      length = long(off + 24);
    const n = word(off + 28),
      h = long(off + 42);
    check(!(flags & ~0x80e) && (method === 0 || method === 8) && !word(off + 34));
    check(n > 0 && n <= 1024 && off + 46 + n <= end && long(off + 38) >>> 28 !== 10);
    const name = dec.decode(bytes.subarray(off + 46, off + 46 + n));
    const parts = name.replace(/\/$/, '').split('/');
    check(!/[\\:\x00-\x1f<>|"*?]/.test(name) && parts.every(p => p && !/[. ]$/.test(p)));
    const key = parts.join('/').normalize('NFC').toLowerCase();
    check(!seen.has(key));
    seen.add(key);
    check(
      h + 30 + n <= start &&
        long(h) === 0x04034b50 &&
        word(h + 6) === flags &&
        word(h + 8) === method &&
        word(h + 26) === n,
    );
    check(dec.decode(bytes.subarray(h + 30, h + 30 + n)) === name);
    const pos = h + 30 + n + word(h + 28);
    check(pos + size <= start && (method === 8 || size === length));
    if (!(flags & 8)) check(long(h + 14) === sum && long(h + 18) === size && long(h + 22) === length);
    spans.push([h, pos + size]);
    total += length;
    if (total > 512 * mb || length > 128 * mb) throw Error('展開後のサイズが大きすぎます。');
    if (!name.endsWith('/')) entries.set(name, { sum, method, length, body: bytes.subarray(pos, pos + size) });
    else check(!length);
    off += 46 + n + word(off + 30) + word(off + 32);
  }
  check(off === end);
  spans.sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < spans.length; i++) check(spans[i][0] >= spans[i - 1][1]);
  return entries;
}
// 先に宣言された長さを超えたら、最後まで展開せずに止める。
export async function unpack(entry, keep = true) {
  check(entry);
  const { sum, method, length, body } = entry;
  if (!method) {
    check(~crc(-1, body) >>> 0 === sum);
    return keep ? body : null;
  }
  const result = keep ? new Uint8Array(length) : null;
  let actual = 0,
    c = -1;
  const stream = new Blob([body]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  await stream.pipeTo(
    new WritableStream({
      write(chunk) {
        check(actual + chunk.length <= length);
        if (keep) result.set(chunk, actual);
        actual += chunk.length;
        c = crc(c, chunk);
      },
    }),
  );
  check(actual === length && ~c >>> 0 === sum);
  return result;
}
export function plain(text) {
  const body = typeof text === 'string' ? enc.encode(text) : text;
  return { body, method: 0, length: body.length, sum: ~crc(-1, body) >>> 0 };
}
/** 更新データの中の、文字として読めないファイル(絵など) */
export const binary = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
// 付加情報や元のローカルヘッダは引き継がず、UTF-8の名前で中央ディレクトリを作り直す。
export function writeZip(entries) {
  const parts = [],
    dir = [];
  let pos = 0,
    dirSize = 0;
  for (const [file, e] of entries) {
    const name = enc.encode(file);
    const h = new DataView(new ArrayBuffer(30)),
      d = new DataView(new ArrayBuffer(46));
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true);
    h.setUint16(6, 0x800, true);
    h.setUint16(8, e.method, true);
    h.setUint16(12, ((2026 - 1980) << 9) | (12 << 5) | 23, true);
    h.setUint32(14, e.sum, true);
    h.setUint32(18, e.body.length, true);
    h.setUint32(22, e.length, true);
    h.setUint16(26, name.length, true);
    d.setUint32(0, 0x02014b50, true);
    d.setUint16(4, 20, true);
    new Uint8Array(d.buffer, 6).set(new Uint8Array(h.buffer, 4));
    d.setUint32(42, pos, true);
    parts.push(h, name, e.body);
    dir.push(d, name);
    pos += 30 + name.length + e.body.length;
    dirSize += 46 + name.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.size, true);
  end.setUint16(10, entries.size, true);
  end.setUint32(12, dirSize, true);
  end.setUint32(16, pos, true);
  return new Blob([...parts, ...dir, end], { type: 'application/octet-stream' });
}

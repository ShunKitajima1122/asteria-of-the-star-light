// 統合版のLevelDB。generator/lib/leveldb.mjsと同じ形式を、ブラウザのバイト列で扱う。
// 旧ワールドは読み取り専用。最新版の未使用のログに移行する記録だけを書き出す。
import { unpack } from './archive.js';
const decoder = new TextDecoder();
const invalid = () => {
  throw Error('セーブデータの一部を読み取れません。元のワールドを閉じてから、もう一度書き出してください。');
};
const requireData = ok => {
  if (!ok) invalid();
};
export function join(parts) {
  const data = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let i = 0;
  for (const p of parts) {
    data.set(p, i);
    i += p.length;
  }
  return data;
}
const table = new Uint32Array(256).map((_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? (n >>> 1) ^ 0x82f63b78 : n >>> 1;
  return n;
});
function checksum(...parts) {
  let c = -1;
  for (const bytes of parts) for (let i = 0; i < bytes.length; i++) c = table[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  c = ~c;
  return (((c >>> 15) | (c << 17)) + 0xa282ead8) >>> 0;
}
const view = b => new DataView(b.buffer, b.byteOffset, b.length);
class Reader {
  constructor(bytes, pos = 0) {
    this.bytes = bytes;
    this.pos = pos;
    this.v = view(bytes);
  }
  get left() {
    return this.bytes.length - this.pos;
  }
  take(n) {
    requireData(n >= 0 && n <= this.left);
    const start = this.pos;
    this.pos += n;
    return this.bytes.subarray(start, this.pos);
  }
  num() {
    let n = 0;
    for (let i = 0; i < 8; i++) {
      const b = this.bytes[this.pos++];
      n += (b & 127) * 128 ** i;
      if (b < 128) {
        requireData(Number.isSafeInteger(n));
        return n;
      }
    }
    invalid();
  }
  block() {
    return this.take(this.num());
  }
}
function* log(bytes) {
  const r = new Reader(bytes);
  let parts = [];
  while (r.left >= 7) {
    const avail = 32768 - (r.pos % 32768);
    if (avail < 7) {
      r.take(avail);
      continue;
    }
    const h = r.take(7),
      len = view(h).getUint16(4, true),
      type = h[6];
    if (!type && !len) {
      r.take(Math.min(avail - 7, r.left));
      continue;
    }
    requireData(len <= avail - 7 && type >= 1 && type <= 4);
    const p = r.take(len);
    requireData(checksum(h.subarray(6), p) === view(h).getUint32(0, true));
    requireData(type <= 2 === !parts.length);
    parts.push(p);
    if (type === 1 || type === 4) {
      yield parts.length === 1 ? p : join(parts);
      parts = [];
    }
  }
  requireData(!parts.length && !r.take(r.left).some(x => x !== 0));
}
function manifest(bytes) {
  const tables = new Map();
  let first = 0,
    prev = 0,
    seq = 0;
  for (const record of log(bytes)) {
    const r = new Reader(record);
    while (r.left) {
      const t = r.num();
      if (t === 1) r.block();
      else if (t === 2) first = r.num();
      else if (t === 3) r.num();
      else if (t === 4) seq = r.num();
      else if (t === 5) {
        r.num();
        r.block();
      } else if (t === 6) {
        r.num();
        tables.delete(r.num());
      } else if (t === 7) {
        r.num();
        const id = r.num(),
          length = r.num();
        r.block();
        r.block();
        tables.set(id, length);
      } else if (t === 9) prev = r.num();
      else invalid();
    }
  }
  requireData(tables.size && first);
  return { tables, first, prev, seq };
}
function* rows(bytes) {
  const n = view(bytes).getUint32(bytes.length - 4, true);
  const end = bytes.length - 4 * (1 + n);
  requireData(end >= 0);
  const r = new Reader(bytes.subarray(0, end));
  let key = new Uint8Array();
  while (r.left) {
    const shared = r.num(),
      extra = r.num(),
      length = r.num();
    requireData(shared <= key.length && shared + extra < 65536);
    key = join([key.subarray(0, shared), r.take(extra)]);
    yield [key, r.take(length)];
  }
}
async function block(file, handle, budget) {
  const pos = handle.num(),
    length = handle.num(),
    end = pos + length;
  requireData(end + 5 <= file.length - 48);
  const input = file.subarray(pos, end),
    type = file[end];
  requireData(checksum(file.subarray(pos, end + 1)) === view(file).getUint32(end + 1, true));
  if (type === 0) return input;
  requireData(type === 2 || type === 4);
  const out = [];
  let size = 0;
  await new Blob([input])
    .stream()
    .pipeThrough(new DecompressionStream(type === 2 ? 'deflate' : 'deflate-raw'))
    .pipeTo(
      new WritableStream({
        write(chunk) {
          size += chunk.length;
          budget.left -= chunk.length;
          requireData(size <= 32 * 1024 * 1024 && budget.left >= 0);
          out.push(chunk);
        },
      }),
    );
  return join(out);
}
const numbered = n => String(n).padStart(6, '0');
export async function records(zip) {
  const get = async name => unpack(zip.get('db/' + name));
  const current = decoder.decode(await get('CURRENT')).trim();
  requireData(/^MANIFEST-\d+$/.test(current));
  const { tables, first, prev } = manifest(await get(current));
  const selected = new Map(),
    budget = { left: 512 * 1024 * 1024 };
  // ログには削除も含まれる。連番が最も大きい操作だけを採用する。
  function put(k, seq, kind, v) {
    if (k[0] !== 126 && k[0] !== 112 && k[0] !== 68 && k[0] !== 87) return;
    const name = decoder.decode(k);
    if (!/^(~local_player|player[^\x00-\x1f]*|DynamicProperties|WorldClocks)$/.test(name)) return;
    requireData(kind === 0 || kind === 1);
    if (!selected.has(name) || selected.get(name).seq <= seq)
      selected.set(name, { k: new Uint8Array(k), seq, v: kind ? new Uint8Array(v) : null });
  }
  for (const [id, size] of tables) {
    const base = numbered(id);
    const file = await get(base + (zip.has('db/' + base + '.ldb') ? '.ldb' : '.sst'));
    requireData(file.length === size && size >= 48 && view(file).getBigUint64(size - 8, true) === 0xdb4775248b80fb57n);
    const footer = new Reader(file, size - 48);
    footer.num();
    footer.num();
    const idx = await block(file, footer, budget);
    for (const [, handle] of rows(idx)) {
      for (const [ik, v] of rows(await block(file, new Reader(handle), budget))) {
        requireData(ik.length >= 8);
        const s = view(ik).getBigUint64(ik.length - 8, true);
        put(ik.subarray(0, -8), s >> 8n, Number(s & 255n), v);
      }
    }
  }
  for (const name of zip.keys()) {
    const m = /^db\/(\d+)\.log$/.exec(name);
    if (!m || (+m[1] < first && +m[1] !== prev)) continue;
    for (const batch of log(await unpack(zip.get(name)))) {
      const r = new Reader(batch, 12),
        seq = r.v.getBigUint64(0, true),
        count = r.v.getUint32(8, true);
      for (let i = 0; i < count; i++) {
        const kind = r.take(1)[0],
          k = r.block();
        requireData(kind === 0 || kind === 1);
        put(k, seq + BigInt(i), kind, kind ? r.block() : null);
      }
      requireData(!r.left);
    }
  }
  for (const [k, item] of selected) if (!item.v) selected.delete(k);
  return selected;
}
function field(bytes) {
  let n = bytes.length;
  const size = [];
  while (n >= 128) {
    size.push((n % 128) | 128);
    n = Math.floor(n / 128);
  }
  return [Uint8Array.of(...size, n), bytes];
}
export function migrateLog(target, items) {
  const name = decoder.decode(target.get('CURRENT')).trim();
  const { first, seq } = manifest(target.get(name));
  const filename = numbered(first) + '.log';
  requireData(target.get(filename)?.length === 0);
  if (!items.size) return;
  const start = new Uint8Array(12);
  view(start).setBigUint64(0, BigInt(seq + 1), true);
  view(start).setUint32(8, items.size, true);
  const parts = [start];
  for (const { k, v } of items.values()) parts.push(Uint8Array.of(1), ...field(k), ...field(v));
  const bytes = join(parts),
    out = [];
  for (let at = 0; at < bytes.length; at += 32761) {
    const part = bytes.subarray(at, at + 32761),
      last = at + part.length === bytes.length;
    const head = new Uint8Array(7);
    head[6] = at ? (last ? 4 : 3) : last ? 1 : 2;
    view(head).setUint16(4, part.length, true);
    view(head).setUint32(0, checksum(head.subarray(6), part), true);
    out.push(head, part);
  }
  target.set(filename, join(out));
}

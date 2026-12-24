// Mojang版LevelDB(raw deflate圧縮)の読み取りと新規書き出し
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0x82f63b78 : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();
export function crc32c(...bufs) {
  let c = 0xffffffff;
  for (const b of bufs) for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
const mask = c => ((((c >>> 15) | (c << 17)) >>> 0) + 0xa282ead8) >>> 0;
const MAGIC = 0xdb4775248b80fb57n;

function varint(n) {
  const o = [];
  while (n >= 128) {
    o.push((n % 128) | 128);
    n = Math.floor(n / 128);
  }
  o.push(n);
  return Buffer.from(o);
}
function rdVar(b, p) {
  let r = 0,
    m = 1;
  for (;;) {
    const c = b[p++];
    r += (c & 127) * m;
    if (c < 128) break;
    m *= 128;
  }
  return [r, p];
}

// ---------- 読み取り ----------
function readLogRecords(buf) {
  const out = [];
  let p = 0,
    acc = [];
  while (p + 7 <= buf.length) {
    const left = 32768 - (p % 32768);
    if (left < 7) {
      p += left;
      continue;
    }
    const len = buf.readUInt16LE(p + 4),
      type = buf[p + 6];
    if (type === 0 && len === 0) {
      p += left;
      continue;
    }
    const d = buf.subarray(p + 7, p + 7 + len);
    if (d.length < len) break;
    p += 7 + len;
    if (type === 1) out.push(d);
    else if (type === 2) acc = [d];
    else if (type === 3) acc.push(d);
    else if (type === 4) {
      acc.push(d);
      out.push(Buffer.concat(acc));
      acc = [];
    }
  }
  return out;
}
function readBlock(f, off, size) {
  const raw = f.subarray(off, off + size),
    type = f[off + size];
  if (type === 0) return raw;
  if (type === 2) return zlib.inflateSync(raw);
  if (type === 4) return zlib.inflateRawSync(raw);
  throw new Error('unknown compression ' + type);
}
function* blockEntries(b) {
  const n = b.readUInt32LE(b.length - 4),
    end = b.length - 4 - 4 * n;
  let p = 0,
    key = Buffer.alloc(0);
  while (p < end) {
    let sh, ns, vl;
    [sh, p] = rdVar(b, p);
    [ns, p] = rdVar(b, p);
    [vl, p] = rdVar(b, p);
    key = Buffer.concat([key.subarray(0, sh), b.subarray(p, p + ns)]);
    p += ns;
    yield [key, b.subarray(p, p + vl)];
    p += vl;
  }
}
export function readDb(dir) {
  const map = new Map();
  const put = (k, seq, type, v) => {
    const h = k.toString('latin1');
    const o = map.get(h);
    if (!o || o.seq <= seq) map.set(h, { seq, type, v });
  };
  const cur = fs.readFileSync(path.join(dir, 'CURRENT'), 'utf8').trim();
  const live = new Set();
  let logNo = 0;
  for (const r of readLogRecords(fs.readFileSync(path.join(dir, cur)))) {
    let p = 0,
      t,
      x;
    while (p < r.length) {
      [t, p] = rdVar(r, p);
      if (t === 1) {
        [x, p] = rdVar(r, p);
        p += x;
      } else if (t === 2) [logNo, p] = rdVar(r, p);
      else if (t === 9 || t === 3 || t === 4) [x, p] = rdVar(r, p);
      else if (t === 5) {
        [x, p] = rdVar(r, p);
        [x, p] = rdVar(r, p);
        p += x;
      } else if (t === 6) {
        [x, p] = rdVar(r, p);
        [x, p] = rdVar(r, p);
        live.delete(x);
      } else if (t === 7) {
        let f;
        [x, p] = rdVar(r, p);
        [f, p] = rdVar(r, p);
        [x, p] = rdVar(r, p);
        [x, p] = rdVar(r, p);
        p += x;
        [x, p] = rdVar(r, p);
        p += x;
        live.add(f);
      } else throw new Error('manifest tag ' + t);
    }
  }
  for (const no of live) {
    let fn = path.join(dir, String(no).padStart(6, '0') + '.ldb');
    if (!fs.existsSync(fn)) fn = fn.replace('.ldb', '.sst');
    const f = fs.readFileSync(fn);
    if (f.readBigUInt64LE(f.length - 8) !== MAGIC) throw new Error('bad magic ' + fn);
    let p = f.length - 48,
      a,
      b2;
    [a, p] = rdVar(f, p);
    [b2, p] = rdVar(f, p);
    let io, is;
    [io, p] = rdVar(f, p);
    [is, p] = rdVar(f, p);
    for (const [, h] of blockEntries(readBlock(f, io, is))) {
      let q = 0,
        bo,
        bs;
      [bo, q] = rdVar(h, q);
      [bs, q] = rdVar(h, q);
      for (const [ik, v] of blockEntries(readBlock(f, bo, bs))) {
        const tag = ik.readBigUInt64LE(ik.length - 8);
        put(ik.subarray(0, ik.length - 8), Number(tag >> 8n), Number(tag & 255n), v);
      }
    }
  }
  for (const fn of fs
    .readdirSync(dir)
    .filter(n => n.endsWith('.log') && parseInt(n) >= logNo)
    .sort())
    for (const r of readLogRecords(fs.readFileSync(path.join(dir, fn)))) {
      let seq = Number(r.readBigUInt64LE(0));
      const n = r.readUInt32LE(8);
      let p = 12,
        l;
      for (let i = 0; i < n; i++) {
        const ty = r[p++];
        [l, p] = rdVar(r, p);
        const k = r.subarray(p, p + l);
        p += l;
        let v = null;
        if (ty === 1) {
          [l, p] = rdVar(r, p);
          v = r.subarray(p, p + l);
          p += l;
        }
        put(k, seq++, ty, v);
      }
    }
  const out = new Map();
  for (const [k, e] of map) if (e.type === 1) out.set(k, e.v);
  return out; // キーはlatin1文字列
}

// ---------- 書き出し ----------
class BlockBuilder {
  constructor() {
    this.parts = [];
    this.size = 0;
    this.restarts = [0];
    this.n = 0;
    this.last = Buffer.alloc(0);
  }
  add(key, val) {
    let sh = 0;
    if (this.n % 16 === 0) {
      if (this.n) this.restarts.push(this.size);
    } else {
      const m = Math.min(this.last.length, key.length);
      while (sh < m && this.last[sh] === key[sh]) sh++;
    }
    const h = Buffer.concat([varint(sh), varint(key.length - sh), varint(val.length), key.subarray(sh)]);
    this.parts.push(h, val);
    this.size += h.length + val.length;
    this.last = key;
    this.n++;
  }
  finish() {
    const t = Buffer.alloc(4 * this.restarts.length + 4);
    this.restarts.forEach((r, i) => t.writeUInt32LE(r, i * 4));
    t.writeUInt32LE(this.restarts.length, t.length - 4);
    return Buffer.concat([...this.parts, t]);
  }
}
function logFile(records) {
  const out = [];
  let pos = 0;
  for (const r of records) {
    let p = 0,
      first = true;
    do {
      let left = 32768 - (pos % 32768);
      if (left < 7) {
        out.push(Buffer.alloc(left));
        pos += left;
        left = 32768;
      }
      const n = Math.min(left - 7, r.length - p),
        last = p + n === r.length,
        type = first ? (last ? 1 : 2) : last ? 4 : 3,
        d = r.subarray(p, p + n),
        h = Buffer.alloc(7);
      h.writeUInt32LE(mask(crc32c(Buffer.from([type]), d)), 0);
      h.writeUInt16LE(n, 4);
      h[6] = type;
      out.push(h, d);
      pos += 7 + n;
      p += n;
      first = false;
    } while (p < r.length);
  }
  return Buffer.concat(out);
}
/** entries: [Buffer key, Buffer value][] を新しいDBとして dir に書き出す */
export function writeDb(dir, entries, { blockSize = 160 * 1024, fileSize = 4 * 1024 * 1024, level = 9 } = {}) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  entries = entries.slice().sort((a, b) => Buffer.compare(a[0], b[0]));
  for (let i = 1; i < entries.length; i++)
    if (Buffer.compare(entries[i - 1][0], entries[i][0]) === 0)
      throw new Error('duplicate key ' + entries[i][0].toString('hex'));
  let seq = 1,
    fileNo = 5;
  const files = [];
  let i = 0;
  while (i < entries.length) {
    const chunks = [];
    let off = 0,
      smallest = null,
      largest = null;
    const index = new BlockBuilder();
    const emit = raw => {
      const z = zlib.deflateRawSync(raw, { level });
      const t = Buffer.alloc(5);
      t[0] = 4;
      t.writeUInt32LE(mask(crc32c(z, t.subarray(0, 1))), 1);
      const h = Buffer.concat([varint(off), varint(z.length)]);
      chunks.push(z, t);
      off += z.length + 5;
      return h;
    };
    while (i < entries.length && off < fileSize) {
      const bb = new BlockBuilder();
      let last;
      while (i < entries.length && bb.size < blockSize) {
        const [k, v] = entries[i++];
        const ik = Buffer.alloc(k.length + 8);
        k.copy(ik);
        ik.writeBigUInt64LE((BigInt(seq++) << 8n) | 1n, k.length);
        bb.add(ik, v);
        smallest ??= ik;
        last = ik;
      }
      largest = last;
      index.add(last, emit(bb.finish()));
    }
    const meta = emit(new BlockBuilder().finish()),
      idx = emit(index.finish());
    const foot = Buffer.alloc(48);
    Buffer.concat([meta, idx]).copy(foot);
    foot.writeBigUInt64LE(MAGIC, 40);
    chunks.push(foot);
    const data = Buffer.concat(chunks);
    fs.writeFileSync(path.join(dir, String(fileNo).padStart(6, '0') + '.ldb'), data);
    files.push({ no: fileNo++, size: data.length, smallest, largest });
  }
  const logNo = fileNo++,
    cmp = Buffer.from('leveldb.BytewiseComparator');
  const lp = b => Buffer.concat([varint(b.length), b]);
  const edit = Buffer.concat([
    varint(1),
    lp(cmp),
    varint(2),
    varint(logNo),
    varint(9),
    varint(0),
    varint(3),
    varint(fileNo + 1),
    varint(4),
    varint(seq),
    ...files.map(f =>
      Buffer.concat([varint(7), varint(1), varint(f.no), varint(f.size), lp(f.smallest), lp(f.largest)]),
    ),
  ]);
  const mf = 'MANIFEST-' + String(fileNo).padStart(6, '0');
  fs.writeFileSync(path.join(dir, mf), logFile([edit]));
  fs.writeFileSync(path.join(dir, 'CURRENT'), mf + '\n');
  fs.writeFileSync(path.join(dir, String(logNo).padStart(6, '0') + '.log'), Buffer.alloc(0));
  return files.length;
}

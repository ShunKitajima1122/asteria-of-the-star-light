// リトルエンディアンNBT(Bedrock形式)の読み書き
export const T = {
  End: 0,
  Byte: 1,
  Short: 2,
  Int: 3,
  Long: 4,
  Float: 5,
  Double: 6,
  ByteArray: 7,
  String: 8,
  List: 9,
  Compound: 10,
  IntArray: 11,
  LongArray: 12,
};
export class Tag {
  constructor(t, v, lt) {
    this.t = t;
    this.v = v;
    if (lt !== undefined) this.lt = lt;
  }
}
export const B = v => new Tag(T.Byte, v),
  S = v => new Tag(T.Short, v),
  I = v => new Tag(T.Int, v),
  L = v => new Tag(T.Long, BigInt(v)),
  F = v => new Tag(T.Float, v),
  D = v => new Tag(T.Double, v),
  Str = v => new Tag(T.String, String(v)),
  List = (lt, arr) => new Tag(T.List, arr, lt),
  C = obj => new Tag(T.Compound, obj),
  BA = b => new Tag(T.ByteArray, b),
  IA = a => new Tag(T.IntArray, a);

export class NbtWriter {
  constructor(size = 1024) {
    this.b = Buffer.allocUnsafe(size);
    this.p = 0;
  }
  need(n) {
    if (this.p + n > this.b.length) {
      const nb = Buffer.allocUnsafe(Math.max(this.b.length * 2, this.p + n));
      this.b.copy(nb, 0, 0, this.p);
      this.b = nb;
    }
  }
  u8(v) {
    this.need(1);
    this.b[this.p++] = v & 255;
  }
  i16(v) {
    this.need(2);
    this.b.writeInt16LE(v, this.p);
    this.p += 2;
  }
  i32(v) {
    this.need(4);
    this.b.writeInt32LE(v | 0, this.p);
    this.p += 4;
  }
  i64(v) {
    this.need(8);
    this.b.writeBigInt64LE(BigInt.asIntN(64, BigInt(v)), this.p);
    this.p += 8;
  }
  f32(v) {
    this.need(4);
    this.b.writeFloatLE(v, this.p);
    this.p += 4;
  }
  f64(v) {
    this.need(8);
    this.b.writeDoubleLE(v, this.p);
    this.p += 8;
  }
  str(s) {
    const n = Buffer.byteLength(s);
    this.need(2 + n);
    this.b.writeUInt16LE(n, this.p);
    this.p += 2;
    this.b.write(s, this.p, 'utf8');
    this.p += n;
  }
  bytes(b) {
    this.need(b.length);
    Buffer.from(b.buffer, b.byteOffset, b.length).copy(this.b, this.p);
    this.p += b.length;
  }
  payload(tag) {
    const v = tag.v;
    switch (tag.t) {
      case T.Byte:
        this.u8(v);
        break;
      case T.Short:
        this.i16(v);
        break;
      case T.Int:
        this.i32(v);
        break;
      case T.Long:
        this.i64(v);
        break;
      case T.Float:
        this.f32(v);
        break;
      case T.Double:
        this.f64(v);
        break;
      case T.ByteArray:
        this.i32(v.length);
        this.bytes(v);
        break;
      case T.String:
        this.str(v);
        break;
      case T.List:
        this.u8(v.length ? tag.lt : (tag.lt ?? 0));
        this.i32(v.length);
        for (const e of v) this.payload(e instanceof Tag ? e : new Tag(tag.lt, e));
        break;
      case T.Compound:
        for (const k of Object.keys(v)) {
          const c = v[k];
          if (c === undefined) continue;
          this.u8(c.t);
          this.str(k);
          this.payload(c);
        }
        this.u8(0);
        break;
      case T.IntArray:
        this.i32(v.length);
        for (const e of v) this.i32(e);
        break;
      default:
        throw new Error('bad tag ' + tag.t);
    }
  }
  root(tag, name = '') {
    this.u8(tag.t);
    this.str(name);
    this.payload(tag);
    return this;
  }
  done() {
    return Buffer.from(this.b.subarray(0, this.p));
  }
}
export const writeNbt = (tag, name = '') => new NbtWriter().root(tag, name).done();

export class NbtReader {
  constructor(b, p = 0) {
    this.b = b;
    this.p = p;
  }
  str() {
    const n = this.b.readUInt16LE(this.p);
    this.p += 2;
    const s = this.b.toString('utf8', this.p, this.p + n);
    this.p += n;
    return s;
  }
  payload(t) {
    const b = this.b;
    let v;
    switch (t) {
      case T.Byte:
        v = b.readInt8(this.p);
        this.p += 1;
        return new Tag(t, v);
      case T.Short:
        v = b.readInt16LE(this.p);
        this.p += 2;
        return new Tag(t, v);
      case T.Int:
        v = b.readInt32LE(this.p);
        this.p += 4;
        return new Tag(t, v);
      case T.Long:
        v = b.readBigInt64LE(this.p);
        this.p += 8;
        return new Tag(t, v);
      case T.Float:
        v = b.readFloatLE(this.p);
        this.p += 4;
        return new Tag(t, v);
      case T.Double:
        v = b.readDoubleLE(this.p);
        this.p += 8;
        return new Tag(t, v);
      case T.ByteArray: {
        const n = b.readInt32LE(this.p);
        this.p += 4;
        v = b.subarray(this.p, this.p + n);
        this.p += n;
        return new Tag(t, v);
      }
      case T.String:
        return new Tag(t, this.str());
      case T.List: {
        const lt = b[this.p++];
        const n = b.readInt32LE(this.p);
        this.p += 4;
        v = [];
        for (let i = 0; i < n; i++) v.push(this.payload(lt));
        return new Tag(t, v, lt);
      }
      case T.Compound: {
        v = {};
        for (;;) {
          const ct = b[this.p++];
          if (ct === 0) break;
          const k = this.str();
          v[k] = this.payload(ct);
        }
        return new Tag(t, v);
      }
      case T.IntArray: {
        const n = b.readInt32LE(this.p);
        this.p += 4;
        v = [];
        for (let i = 0; i < n; i++) {
          v.push(b.readInt32LE(this.p));
          this.p += 4;
        }
        return new Tag(t, v);
      }
      default:
        throw new Error('bad tag type ' + t + ' at ' + this.p);
    }
  }
  root() {
    const t = this.b[this.p++];
    const name = this.str();
    return { name, tag: this.payload(t) };
  }
}
export function readNbt(b, p = 0) {
  return new NbtReader(b, p).root().tag;
}
// 人が読める素の値に変換
export function plain(tag) {
  if (tag.t === T.Compound) {
    const o = {};
    for (const k in tag.v) o[k] = plain(tag.v[k]);
    return o;
  }
  if (tag.t === T.List) return tag.v.map(plain);
  if (tag.t === T.Long) return tag.v.toString() + 'L';
  if (tag.t === T.ByteArray) return `<${tag.v.length} bytes>`;
  return tag.v;
}

import { join } from './database.js';
const decoder = new TextDecoder(),
  encoder = new TextEncoder();
const check = ok => {
  if (!ok) throw Error('冒険の記録を安全に変換できませんでした。元のワールドは変更されていません。');
};
// 新旧とも全19個。位置が同じ物を優先し、移動した物は近くの地域に一対一で対応させる。
const stars = [1, 3, 8, 6, 7, 9, 16, 10, 11, 13, 4, 14, 15, 17, 18, 0, 2, 5, 12];
export function convertPlayer(d, version, chests) {
  const early = version === '1.0.0' || version === '1.1.0';
  check(d && (d.v ?? 1) === 1 && Number.isInteger(d.main) && d.main >= 0 && d.main <= (early ? 11 : 12));
  // ここでは1.2.0で足された夕飯だけを補う。森と鍛冶の分岐は最新版のrenewが入室時に判断する。
  if (early && d.main >= 5) d.main++;
  check(Array.isArray(d.chests) && Array.isArray(d.stars));
  d.chests = [...new Set(d.chests.filter(id => chests.includes(id)))];
  check(d.stars.every(i => Number.isInteger(i) && i >= 0 && i < stars.length));
  d.stars = [...new Set(d.stars.map(i => stars[i]))];
  return d;
}
// NBTの型・順序・未知の項目を保つため、変える部分のバイト範囲だけを控える。
function fields(data) {
  const v = new DataView(data.buffer, data.byteOffset, data.length);
  let pos = 0,
    left = 500000;
  const take = n => {
    const at = pos;
    pos += n;
    check(n >= 0 && pos <= data.length);
    return at;
  };
  const byte = () => data[take(1)];
  const size = () => v.getInt32(take(4), true);
  const str = () => {
    const len = v.getUint16(take(2), true);
    return decoder.decode(data.subarray(take(len), pos));
  };
  const found = [];
  function scan(type, name, depth, parent) {
    check(depth < 64 && --left > 0);
    const start = pos;
    if (type >= 1 && type <= 6) take([0, 1, 2, 4, 8, 4, 8][type]);
    else if (type === 7 || type === 11 || type === 12) take(size() * (type === 7 ? 1 : type === 11 ? 4 : 8));
    else if (type === 8) {
      const value = str();
      if (name === 'aster:data' || name === 'aster:world') found.push({ name, parent, start, end: pos, value });
    } else if (type === 9) {
      const element = byte(),
        count = size();
      check(count >= 0 && count <= left);
      for (let i = 0; i < count; i++) scan(element, '', depth + 1, name);
      if (depth === 1 && element === 5 && count === 3 && (name === 'Pos' || name === 'Motion'))
        found.push({ name, start: start + 5, end: pos });
    } else if (type === 10) {
      for (let t = byte(); t !== 0; t = byte()) scan(t, str(), depth + 1, name);
    } else check(false);
    if (depth === 1 && name === 'FallDistance' && type === 5) found.push({ name, start, end: pos });
  }
  check(byte() === 10);
  scan(10, str(), 0, '');
  check(pos === data.length);
  return found;
}
function stringTag(value) {
  const bytes = encoder.encode(JSON.stringify(value));
  check(bytes.length <= 32767);
  const head = new Uint8Array(2);
  new DataView(head.buffer).setUint16(0, bytes.length, true);
  return join([head, bytes]);
}
function floats(values) {
  const bytes = new Uint8Array(values.length * 4);
  values.forEach((n, i) => new DataView(bytes.buffer).setFloat32(i * 4, n, true));
  return bytes;
}
function edit(item, tags, changes) {
  const parts = [];
  let at = 0;
  for (const f of tags) {
    const b = changes.get(f);
    if (!b) continue;
    parts.push(item.v.subarray(at, f.start), b);
    at = f.end;
  }
  if (at) item.v = join([...parts, item.v.subarray(at)]);
}
export function translate(items, version, patch) {
  const gifts = new Set();
  let shared;
  for (const [name, item] of items) {
    if (name === 'WorldClocks') continue;
    const common = name === 'DynamicProperties';
    // 一部のプレイヤーキーは本体への参照だけを持っている。
    if (!common && item.v[0] !== 10) continue;
    const tags = fields(item.v);
    const key = common ? 'aster:world' : 'aster:data';
    const record = tags.find(f => f.name === key && f.parent.toLowerCase() === patch.bp);
    check(record || !tags.some(f => f.name === key));
    if (common) {
      if (record) shared = { item, tags, record };
      continue;
    }
    const changes = new Map();
    let place = patch.start;
    if (record) {
      const d = convertPlayer(JSON.parse(record.value), version, patch.chests);
      for (const [id, state] of Object.entries(d.sub ?? {})) if (state === 'done') gifts.add('gift_' + id);
      if (d.main >= 3 || d.warps?.includes('town')) place = patch.town;
      changes.set(record, stringTag(d));
    }
    // 元の場所に最新版の壁や床がある場合がある。足元を安全な地点に戻す。
    for (const f of tags) {
      if (f.name === 'Pos') changes.set(f, floats([place.x, place.y + 1.62, place.z]));
      if (f.name === 'Motion') changes.set(f, floats([0, 0, 0]));
      if (f.name === 'FallDistance') changes.set(f, floats([0]));
    }
    edit(item, tags, changes);
  }
  if (shared) {
    const { item, tags, record } = shared;
    const w = JSON.parse(record.value);
    check(w && typeof w.lights === 'object');
    // 新しい街には、置き換え済みの印を持ち込まない。
    w.town = {};
    w.done ??= {};
    for (const gift of gifts) w.done[gift] = 1;
    if (w.dawn) w.done.zephyr = 1;
    edit(item, tags, new Map([[record, stringTag(w)]]));
  }
}

import { openZip, unpack, plain, writeZip, binary } from './archive.js';

const decoder = new TextDecoder('utf-8', { fatal: true });
const parse = data => JSON.parse(decoder.decode(data));
const ensure = (ok, message) => {
  if (!ok) throw Error(message);
};
const id = s => (typeof s === 'string' ? s.toLowerCase() : '');
const ver = v => (Array.isArray(v) ? v.join('.') : v);
const refs = { BP: 'world_behavior_packs.json', RP: 'world_resource_packs.json' };
const dirs = { BP: 'behavior_packs/', RP: 'resource_packs/' };
const missing = 'パックが見つかりません。星灯のアステリアの配布版を、パックを含めて書き出してください。';
const mismatch = 'パックの版が一致しません。元のワールドから書き出し直してください。';
const broken = 'ワールドの記録がそろっていません。元のワールドから書き出し直してください。';
const modified = '配布版と内容が異なるため更新できません。改変したワールドや確認用のワールドは対象外です。';
const retry = '更新データを確認できませんでした。ページを再読み込みしてください。';
async function digest(bytes) {
  const data = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(data), v => v.toString(16).padStart(2, '0')).join('');
}
export async function readPatch(bytes, release, legacy = false) {
  ensure((await digest(bytes)) === (legacy ? release.legacy.sha256 : release.sha256), retry);
  const body = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const patch = await new Response(body).json();
  ensure(
    legacy
      ? patch.bp === release.bp && patch.db && patch.packs
      : patch.from === release.from && patch.to === release.to,
    retry,
  );
  return patch;
}
async function small(entry, message) {
  ensure(entry?.length > 0 && entry.length < 1024 * 1024, message);
  return unpack(entry);
}
function root(bytes) {
  const zip = openZip(bytes);
  if (zip.has('level.dat')) return zip;
  const first = zip.keys().next().value?.split('/')[0] + '/';
  ensure(
    zip.has(first + 'level.dat') && [...zip.keys()].every(k => k.startsWith(first)),
    'Minecraftから書き出したワールド（.mcworld）を選んでください。',
  );
  return new Map([...zip].map(([k, v]) => [k.slice(first.length), v]));
}
export async function inspect(bytes, release) {
  const zip = root(bytes);
  const level = await small(zip.get('level.dat'), broken);
  ensure(
    level.length > 10 &&
      level[8] === 10 &&
      new DataView(level.buffer, level.byteOffset).getUint32(4, true) === level.length - 8,
    broken,
  );
  const current = decoder.decode(await small(zip.get('db/CURRENT'), broken)).trim();
  ensure(
    /^MANIFEST-\d+$/.test(current) &&
      zip.get('db/' + current)?.length &&
      [...zip.keys()].some(k => /^db\/\d+\.(ldb|sst)$/.test(k)),
    broken,
  );
  const paths = {},
    active = {};
  let version;
  for (const [kind, ref] of Object.entries(refs)) {
    const uuid = kind === 'BP' ? release.bp : release.rp;
    const packs = parse(await small(zip.get(ref), missing));
    ensure(Array.isArray(packs), missing);
    const pack = packs.find(p => id(p?.pack_id) === uuid);
    ensure(pack, '星灯のアステリアの配布版専用です。別のワールドや確認用のワールドには使えません。');
    const v = ver(pack.version);
    ensure(typeof v === 'string' && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(v), mismatch);
    ensure(!version || version === v, mismatch);
    version = v;
    active[kind] = packs;
    for (const name of zip.keys()) {
      if (!name.startsWith(dirs[kind]) || !/^([^/]+)\/manifest\.json$/.test(name.slice(dirs[kind].length))) continue;
      const manifest = parse(await small(zip.get(name), missing));
      if (id(manifest.header?.uuid) !== uuid) continue;
      ensure(!paths[kind] && ver(manifest.header.version) === v, mismatch);
      paths[kind] = name.slice(0, -'manifest.json'.length);
    }
    ensure(paths[kind], missing);
  }
  if (version === release.to) throw Error('このワールドはすでに ' + version + ' です。更新の必要はありません。');
  ensure(
    version === release.from || release.legacy.versions.includes(version) || release.legacy.sameMap.includes(version),
    'このワールドは ' + version + ' です。星灯のアステリアの配布版を選んでください。',
  );
  // 1.3.0から一度更新した記録には、照明を直す補助パックが残る。既知の内容と一致するときだけ引き継ぐ。
  const helper = release.legacy.ice;
  const keep =
    helper &&
    release.legacy.sameMap.includes(version) &&
    active.BP.length === 2 &&
    id(active.BP[0]?.pack_id) === release.bp &&
    id(active.BP[1]?.pack_id) === helper.uuid &&
    ver(active.BP[1]?.version) === '1.0.0';
  if (keep) {
    const dir = 'behavior_packs/Asteria_Ice140/';
    ensure(
      [...zip.keys()].filter(k => k.startsWith(dir) && !k.endsWith('/')).length === Object.keys(helper.files).length,
      modified,
    );
    for (const [name, expected] of Object.entries(helper.files))
      ensure((await digest(await small(zip.get(dir + name), modified))) === expected, modified);
  }
  ensure(
    (active.BP.length === 1 || keep) && active.RP.length === 1,
    'ほかのパックが有効なワールドには対応していません。',
  );
  ensure(
    zip.has(paths.BP + 'scripts/main.js') &&
      !zip.has(paths.BP + 'scripts/test_main.js') &&
      !zip.has(paths.BP + 'scripts/debug_main.js'),
    modified,
  );
  return { zip, paths, active, version };
}
export async function upgrade(source, patch, progress = () => {}) {
  const { paths, active } = source,
    zip = new Map(source.zip);
  const scripts = new Map();
  for (const [kind, dir] of Object.entries(paths)) {
    const list = new Set(patch.required[kind]);
    for (const name of list) ensure(zip.has(dir + name), modified);
    for (const k of zip.keys()) {
      if (k.startsWith(dir) && k.endsWith('.js')) ensure(list.has(k.slice(dir.length)), modified);
    }
  }
  const locate = name => paths[name.slice(0, 2)] + name.slice(3);
  for (const [k, h] of Object.entries(patch.hashes)) scripts.set(locate(k), h);
  // 一部のファイルだけが壊れている場合も、更新済みとして書き出さない。
  let n = 0;
  for (const [name, entry] of zip) {
    const hash = scripts.get(name);
    if (hash) ensure(entry.length <= 2 * 1024 * 1024, modified);
    const bytes = await unpack(entry, !!hash);
    if (hash) ensure((await digest(bytes)) === hash, modified);
    if (++n % 25 === 0) progress(Math.floor((95 * n) / zip.size));
  }
  const ice = 'behavior_packs/Asteria_Ice140/';
  ensure(![...zip.keys()].some(k => k.toLowerCase().startsWith(ice.toLowerCase())), modified);
  // 絵などは files に null を置き、中身を data に入れてある。この形を知らない前のページは、絵を落としたまま書き出さずに止まる
  for (const [name, text] of Object.entries(patch.files))
    zip.set(locate(name), plain(text ?? binary(patch.data[name])));
  for (const [name, text] of Object.entries(patch.helper)) zip.set(ice + name, plain(text));
  const { header } = JSON.parse(patch.helper['manifest.json']);
  for (const [kind, ref] of Object.entries(refs)) {
    const manifest = JSON.parse(patch.files[kind + '/manifest.json']);
    ensure(ver(manifest.header.version) === patch.to && manifest.header.uuid === id(active[kind][0].pack_id), retry);
    const list = [{ ...active[kind][0], version: manifest.header.version }];
    if (kind === 'BP') list.push({ pack_id: header.uuid, version: header.version });
    zip.set(ref, plain(JSON.stringify(list, null, 1)));
  }
  progress(100);
  return writeZip(zip);
}

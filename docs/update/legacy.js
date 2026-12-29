import { unpack, plain, writeZip } from './archive.js';
import { records, migrateLog } from './database.js';
import { translate } from './progress.js';
const decode = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export async function rebuild(source, patch, release, progress = () => {}) {
  const { version, paths, active, zip } = source;
  const newMap = release.legacy.versions.includes(version);
  if (!newMap && !release.legacy.sameMap.includes(version)) throw Error('この版には対応していません。');
  if (patch.bp !== release.bp) throw Error('更新先のパックを確認できません。');
  const out = new Map();
  let n = 0;
  for (const [k, entry] of zip) {
    // 旧版のスクリプトやモデルを混ぜない。音の定義と音源だけは元のファイルを引き継ぐ。
    const sound = k.startsWith(paths.RP + 'sounds/');
    const replaced = k.startsWith(paths.BP) || k.startsWith(paths.RP);
    const terrain = newMap && k.startsWith('db/');
    await unpack(entry, false);
    if ((!replaced || sound) && !terrain) out.set(k, entry);
    if (++n % 40 === 0) progress(Math.floor((30 * n) / zip.size));
  }
  if (newMap) {
    const saved = await records(zip);
    progress(55);
    translate(saved, version, patch);
    const db = new Map(Object.entries(patch.db).map(([k, s]) => [k, decode(s)]));
    migrateLog(db, saved);
    for (const [name, data] of db) out.set('db/' + name, plain(data));
  }
  progress(75);
  for (const kind of ['BP', 'RP']) {
    const files = patch.packs[kind];
    const { header } = JSON.parse(new TextDecoder().decode(decode(files['manifest.json'])));
    if (header.uuid !== active[kind][0].pack_id.toLowerCase() || header.version.join('.') !== release.to)
      throw Error('更新データの版が違います。');
    for (const [k, v] of Object.entries(files)) out.set(paths[kind] + k, plain(decode(v)));
    const ref = kind === 'BP' ? 'world_behavior_packs.json' : 'world_resource_packs.json';
    out.set(
      ref,
      plain(JSON.stringify([{ ...active[kind][0], version: header.version }, ...active[kind].slice(1)], null, 1)),
    );
  }
  progress(100);
  return writeZip(out);
}

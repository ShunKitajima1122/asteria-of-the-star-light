// 配布版1.4.0の地形とパックを用意する。音源は、遊んでいた側の物を使う。
import fs from 'node:fs';
import { format, resolveConfig } from 'prettier';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { strict as assert } from 'node:assert';
import { ROOT, readJson, walk } from '../lib/files.mjs';
import { UUID, VERSION } from '../../generator/packs.mjs';

export async function legacy() {
  const site = path.join(ROOT, 'docs/update');
  const build = path.join(ROOT, 'build');
  const target = VERSION.join('.');
  const config = readJson(path.join(site, 'release.json'));
  assert.equal(target, '1.4.0');
  assert.equal(config.to, target);
  const data = readJson(path.join(build, 'mapdata.json'));
  const get = dir =>
    Object.fromEntries(
      walk(path.join(build, dir))
        .filter(f => !f.startsWith('sounds/'))
        .map(f => [f, fs.readFileSync(path.join(build, dir, f)).toString('base64')]),
    );
  for (const [name, id] of [
    ['BP', UUID.bp],
    ['RP', UUID.rp],
  ]) {
    const { header } = readJson(path.join(build, name, 'manifest.json'));
    assert.equal(header.uuid, id);
    assert.equal(header.version.join('.'), target);
  }
  assert(!walk(path.join(build, 'BP')).some(f => /debug|test_main/.test(f)));
  const body = {
    bp: UUID.bp,
    start: data.start,
    town: data.warps.town,
    chests: data.chests.map(c => c.id),
    packs: { BP: get('BP'), RP: get('RP') },
    db: get('world/db'),
  };
  assert(body.db.CURRENT && body.db['000005.ldb']);
  const bytes = gzipSync(JSON.stringify(body), { level: 9 });
  assert(bytes.length < 3e6);
  fs.writeFileSync(path.join(site, 'map-' + target + '.bin'), bytes);
  config.legacy = {
    versions: ['1.0.0', '1.1.0', '1.2.0', '1.2.1', '1.2.2', '1.2.3'],
    sameMap: ['1.3.1'],
    sha256: createHash('sha256').update(bytes).digest('hex'),
  };
  const file = path.join(site, 'release.json');
  fs.writeFileSync(file, await format(JSON.stringify(config), { ...(await resolveConfig(file)), filepath: file }));
  console.log('地形とパック ' + bytes.length + 'バイト');
}
if (process.argv[1] && path.basename(process.argv[1]) === 'legacy.mjs') await legacy();

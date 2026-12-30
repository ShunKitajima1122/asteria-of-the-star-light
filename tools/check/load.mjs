// スクリプトを実際に読み込んでみる: node tools/check/load.mjs <scriptsのフォルダー>
//   ゲームの命令は、名前だけの代用品に置き換える。読み込む順番のまちがい(まだ作られていない物を使う)は、型の検査では見つからない
//   あわせて、粒子を出す命令を1回ずつ呼び、粒子が必要とする変数がすべて渡されているかを調べる
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { walk } from '../lib/files.mjs';
import { any, own, stubGame } from '../lib/stub.mjs';
import { checkParticles } from './particles.mjs';

const scripts = path.resolve(process.argv[2]),
  RP = path.join(scripts, '../../RP');
/** 粒子を出す命令だけは、渡された物を控える */
const seen = [];
class MolangVariableMap {
  names = new Set();
  setFloat(k) {
    this.names.add(k);
  }
  setColorRGB(k) {
    this.names.add(k);
  }
  setColorRGBA(k) {
    this.names.add(k);
  }
  setVector3(k) {
    this.names.add(k);
  }
  setSpeedAndDirection(k) {
    this.names.add(k);
  }
}
const dimension = any({ spawnParticle: (id, at, vars) => seen.push([id, [...(vars?.names ?? [])]]) });
Object.assign(own, { MolangVariableMap, world: any({ getDimension: () => dimension }) });
stubGame();

const bad = [],
  load = f => import(pathToFileURL(path.join(scripts, f)).href);
try {
  await load('main.js');
  const { fx } = await load('core/fx.js'),
    { needs } = checkParticles(RP),
    at = { x: 0, y: 0, z: 0 },
    src = walk(scripts)
      .filter(f => f.endsWith('.js'))
      .map(f => fs.readFileSync(path.join(scripts, f), 'utf8'))
      .join('\n');
  seen.length = 0;
  for (const [k, f] of Object.entries(fx)) {
    if (k === 'burst') continue;
    const n = seen.length;
    if (k === 'personal') {
      const player = { spawnParticle: dimension.spawnParticle };
      for (const [, kind] of src.matchAll(/\bfx\.personal\(\s*\w+,\s*'(\w+)'/g)) f(player, kind, at, 'cyan', 3, 1);
    } else if (k === 'shot') f(at, at, 1, 'red');
    else f(at, ...[1, 1, 1, 1]);
    if (seen.length === n) bad.push(`fx.${k} を呼んでも粒子が出ない`);
  }
  // 名前で選ぶ粒子は、スクリプトに出てくる名前をすべて試す
  const kinds = new Set([...src.matchAll(/\bfx\.burst\(\s*'(\w+)'/g)].map(m => m[1]));
  for (const k of kinds) fx.burst(k, at);
  for (const [id, vars] of seen) {
    if (!needs[id]) bad.push(`粒子がない ${id}`);
    for (const v of needs[id] ?? [])
      if (!vars.includes('variable.' + v))
        bad.push(`粒子 ${id} が使う variable.${v} を渡していない(src/scripts/core/fx.js)`);
  }
} catch (e) {
  bad.push(
    `スクリプトを読み込めない: ${e.message}\n${String(e.stack)
      .split('\n')
      .filter(l => l.includes('scripts'))
      .slice(0, 4)
      .join('\n')}`,
  );
}
console.log(JSON.stringify({ bad, tried: seen.length }));
process.exit(0); // 代用品が動かし続ける物があっても、ここで終わる

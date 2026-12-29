// ゲームの中で動くスクリプトを、ゲームを開かずに読み込む。点検と、仕様書の表を作る道具が使う
//   ゲームの命令(@minecraft/server など)は、名前だけの代用品に置き換える。使える名前は、公式の型情報から取り出す
import fs from 'fs';
import path from 'path';
import { register } from 'module';
import { ROOT } from './files.mjs';

const h = {
  get: (t, k) =>
    k === Symbol.toPrimitive ? () => 'stub' : k === 'then' ? undefined : typeof k === 'string' && k in t ? t[k] : any(),
  apply: () => any(),
  construct: () => any(),
};
/** 何をしても自分と同じ物を返す代用品。o に書いた物だけは、本物のように働く */
export const any = (o = {}) =>
  new Proxy(
    Object.assign(function () {}, o),
    h,
  );
/** 名前だけでは足りない物の代用品 { world, system, … }。スクリプトを読み込む前に入れる */
export const own = {};

const names = pack =>
  [
    ...fs
      .readFileSync(path.join(ROOT, 'node_modules', pack, 'index.d.ts'), 'utf8')
      .matchAll(/^export (?:abstract )?(?:class|enum|const|function) (\w+)/gm),
  ].map(m => m[1]);
/** このあとに読み込むスクリプトの import を差しかえる
 *   more: 作成のときにできるファイルの代わり { import に書いてある文字: own に入れた名前 } */
export function stubGame(more = {}) {
  const js = t => 'data:text/javascript,' + encodeURIComponent(t),
    top = `import { any, own } from ${JSON.stringify(import.meta.url)};\n`,
    map = Object.fromEntries([
      ...['@minecraft/server', '@minecraft/server-ui'].map(p => [
        p,
        js(
          top +
            names(p)
              .map(n => `const _${n} = own.${n} ?? any(); export { _${n} as ${n} };`)
              .join('\n'),
        ),
      ]),
      ...Object.entries(more).map(([k, n]) => [k, js(top + `export default own.${n};`)]),
    ]);
  register(
    js(`const M = ${JSON.stringify(map)};
// src/debug のスクリプトは、作るときに src/scripts と同じ所へ置かれる。import も、その場所から見て書いてある
const near = (s, c) => (/\\/src\\/debug\\//.test(c.parentURL) && !s.startsWith('./debug') ? s.replace('./', '../scripts/') : s);
export const resolve = (s, c, next) => (M[s] ? { url: M[s], shortCircuit: true } : next(near(s, c), c));`),
  );
}

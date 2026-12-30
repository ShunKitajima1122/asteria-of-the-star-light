import { limit } from './archive.js';
import { rebuild } from './legacy.js';
import { inspect, readPatch, upgrade } from './update.js';

let source, release;
self.onmessage = async ({ data }) => {
  try {
    if (data.file) {
      if (data.file.size > limit) throw Error('ファイルは256 MBまでです。');
      try {
        new DecompressionStream('deflate-raw');
      } catch {
        throw Error('このブラウザでは更新できません。新しいEdge、Chrome、Safari、Firefoxで開いてください。');
      }
      release = data.release;
      source = await inspect(new Uint8Array(await data.file.arrayBuffer()), release);
      postMessage({ ready: true, version: source.version, newMap: release.legacy.versions.includes(source.version) });
      return;
    }
    if (!source) return;
    const legacy = source.version !== release.from;
    const url = legacy ? './map-' + release.to + '.bin' : './' + release.from + '-' + release.to + '.bin';
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok) throw Error('更新データを取得できませんでした。通信状況を確認してください。');
    const patch = await readPatch(await response.arrayBuffer(), release, legacy);
    const report = progress => postMessage({ progress });
    const blob = legacy ? await rebuild(source, patch, release, report) : await upgrade(source, patch, report);
    postMessage({ blob });
    self.close();
  } catch (e) {
    postMessage({
      error:
        e.constructor === Error
          ? e.message
          : 'ファイルを読み込めませんでした。通信状況とワールドの書き出しを確認してください。',
    });
    self.close();
  }
};

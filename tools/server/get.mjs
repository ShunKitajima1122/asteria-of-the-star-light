// 公式サーバー(Bedrock Dedicated Server)を、試験のために .bds/ へ用意する。.bds/ はGitに入らない(規約で再配布できないため)
//   自分で入手したLinux版のzipを使う:   npm run server -- <zipの場所>
//   公式サイトから入手する:             npm run server -- --download --accept-eula
//     --accept-eula は、次の2つに同意したことを表す。読んで同意できる人だけが付けること
//       Minecraftの利用規約      https://www.minecraft.net/eula
//       プライバシーポリシー     https://go.microsoft.com/fwlink/?LinkId=521839
import fs from 'fs';
import path from 'path';
import { args } from '../lib/files.mjs';
import { unzip } from '../lib/unzip.mjs';
import { SERVER_DIR, SERVER_URL, SERVER_VERSION, hasServer } from './files.mjs';

const opt = args(process.argv.slice(2), ['download', 'accept-eula', 'force']),
  stop = m => {
    console.error(m);
    process.exit(1);
  };
if (hasServer() && !opt.force) {
  console.log(`用意できています: .bds/${SERVER_VERSION}`);
  process.exit(0);
}
let zip = opt._[0];
if (!zip) {
  if (!opt.download || !opt['accept-eula'])
    stop(`公式サーバー ${SERVER_VERSION} (Linux版)がありません。次のどちらかで用意してください

1. https://www.minecraft.net/download/server/bedrock から Ubuntu 版をダウンロードして
     npm run server -- <ダウンロードしたzipの場所>
2. Minecraftの利用規約(https://www.minecraft.net/eula)とプライバシーポリシーに同意して
     npm run server -- --download --accept-eula`);
  fs.mkdirSync(path.dirname(SERVER_DIR), { recursive: true });
  zip = path.join(path.dirname(SERVER_DIR), `bedrock-server-${SERVER_VERSION}.zip`);
  console.log('ダウンロードしています: ' + SERVER_URL);
  const r = await fetch(SERVER_URL, {
    headers: { 'user-agent': 'bedrock-world-test/1.0' },
    signal: AbortSignal.timeout(300000),
  }).catch(e => stop('ダウンロードできませんでした: ' + (e.cause ?? e)));
  if (!r.ok) stop(`ダウンロードできませんでした: ${r.status} ${r.statusText}`);
  fs.writeFileSync(zip, Buffer.from(await r.arrayBuffer()));
}
fs.rmSync(SERVER_DIR, { recursive: true, force: true });
const n = unzip(zip, SERVER_DIR);
if (!opt._[0]) fs.rmSync(zip); // 自分でダウンロードした物だけを片づける
if (!hasServer()) {
  fs.rmSync(SERVER_DIR, { recursive: true, force: true });
  stop('Linux版の公式サーバーのzipではないようです(bedrock_server が入っていません)');
}
console.log(`用意しました: .bds/${SERVER_VERSION} (${n}ファイル)`);

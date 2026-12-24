// 公式サーバーの置き場所と、動かし方(Linuxではそのまま、WindowsではWSLの中)
import fs from 'fs';
import path from 'path';
import { spawn, spawnSync } from 'child_process';
import { ROOT } from '../lib/files.mjs';
/** 試験に使う公式サーバーの版。ゲームの版を上げるときは、ここも変える(docs/release.md) */
export const SERVER_VERSION = '1.26.71.1';
export const SERVER_URL = `https://www.minecraft.net/bedrockdedicatedserver/bin-linux/bedrock-server-${SERVER_VERSION}.zip`;
export const SERVER_DIR = path.join(ROOT, '.bds', SERVER_VERSION);
export const hasServer = () => fs.existsSync(path.join(SERVER_DIR, 'bedrock_server'));
const WSL = process.platform === 'win32',
  distro = process.env.WSL_DISTRO ? ['-d', process.env.WSL_DISTRO] : [];
/** WSLの中から見た場所 */
export const place = p =>
  WSL
    ? path
        .resolve(p)
        .replace(/^([A-Za-z]):/, (_, d) => '/mnt/' + d.toLowerCase())
        .replace(/\\/g, '/')
    : path.resolve(p);
const command = a => {
  const script = place(path.join(ROOT, 'tools/server/run.sh'));
  return WSL ? ['wsl', [...distro, '--', 'bash', script, ...a]] : ['bash', [script, ...a]];
};
export const runSync = (...a) => {
  const [c, l] = command(a.map(String));
  return spawnSync(c, l, { encoding: 'utf8' });
};
export const run = (...a) =>
  new Promise(done => {
    const [c, l] = command(a.map(String)),
      p = spawn(c, l, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    for (const s of [p.stdout, p.stderr]) s.setEncoding('utf8').on('data', d => (out += d));
    p.on('error', e => done({ code: 1, out: String(e) }));
    p.on('close', code => done({ code, out }));
  });
/** フォルダーを、サーバーを動かす側へ送る。WSLからWindowsのファイルを1つずつ読むと遅いので、1本の流れにまとめる */
const send = (dir, to) =>
  new Promise((done, fail) => {
    const tar = WSL ? path.join(process.env.SystemRoot, 'System32/tar.exe') : 'tar',
      [c, l] = command(['receive', to]),
      from = spawn(tar, ['-C', dir, '-cf', '-', '.'], { stdio: ['ignore', 'pipe', 'inherit'] }),
      into = spawn(c, l, { stdio: ['pipe', 'inherit', 'inherit'] });
    from.stdout.pipe(into.stdin);
    for (const p of [from, into]) p.on('error', fail);
    into.on('close', code => (code ? fail(new Error('サーバーを動かす側へファイルを送れませんでした')) : done()));
  });
/** 本体と世界のひな形をそろえ、本体の場所を返す。WSLでは、本体の写しを1回だけ作って使い回す */
export async function prepare(world, work) {
  const base = WSL ? `~/.cache/asteria-server/${SERVER_VERSION}` : SERVER_DIR;
  if (WSL && runSync('check', base).status === 2) await send(SERVER_DIR, base);
  await send(world, work + '/world');
  const r = runSync('check', base);
  if (r.status) throw new Error(r.stdout + r.stderr);
  return r.stdout.trim();
}
/** この環境で公式サーバーを動かせない理由(動かせるなら null) */
export function whyNot() {
  if (process.platform === 'darwin')
    return '公式サーバーにMac版はありません。試験は、提案を出したあとにGitHubで動かすか、LinuxかWindowsで行ってください';
  if (WSL && spawnSync('wsl', [...distro, '--', 'true']).status)
    return 'WSL(Windowsの中で動くLinux)が見つかりません。管理者のPowerShellで wsl --install を実行して、再起動してください';
  return null;
}

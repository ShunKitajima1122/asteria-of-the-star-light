// シェルを介さず、空白や日本語を含むフォルダーでも同じ引数を渡す。
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { ROOT } from '../lib/files.mjs';

export function exec(command, args, opts = {}) {
  const r = spawnSync(command, args, {
    cwd: ROOT,
    stdio: 'inherit',
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
    ...opts,
  });
  if (r.error || r.status !== 0)
    throw new Error(r.error?.message || r.stderr?.trim() || command + ' ' + args.join(' ') + ' が失敗しました');
  return r.stdout;
}
export const node = (...args) => exec(process.execPath, args);
export const npm = (args, cwd = ROOT) => exec(process.execPath, [process.env.npm_execpath, ...args], { cwd });
export const git = (...args) => exec('git', args, { stdio: 'pipe' }).trimEnd();
export function resolveRef(ref) {
  return git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}');
}
export function baseCommit(base) {
  if (base) return resolveRef(base);
  for (const ref of ['origin/main', 'main']) {
    try {
      const common = git('merge-base', 'HEAD', ref);
      if (common !== resolveRef('HEAD') || git('status', '--porcelain')) return common;
      break;
    } catch {}
  }
  try {
    return resolveRef('HEAD^1');
  } catch {
    return null;
  }
}
export function changed(base) {
  if (!base) return [];
  const split = output => output.split('\0').filter(Boolean);
  // --no-renames で、移動元を消した影響と移動先を加えた影響の両方を調べる。
  return [
    ...new Set([
      ...split(git('diff', '--no-renames', '--name-only', '-z', base, '--')),
      ...split(git('diff', '--no-renames', '--cached', '--name-only', '-z', base, '--')),
      ...split(git('ls-files', '--others', '--exclude-standard', '-z')),
    ]),
  ].sort();
}
// 同名のファイルを点検後にもう一度直したとき、古い合格記録を使わない。
export function fingerprint(files) {
  const hash = createHash('sha256');
  for (const f of files) {
    if (f === 'docs/spec.html') continue;
    const stat = fs.lstatSync(f, { throwIfNoEntry: false });
    hash.update(f + '\0');
    if (stat?.isFile()) hash.update(createHash('sha256').update(fs.readFileSync(f)).digest());
    else if (stat?.isSymbolicLink()) hash.update('link:' + fs.readlinkSync(f));
    else hash.update(stat ? 'dir' : 'deleted');
    hash.update('\0');
  }
  return hash.digest('hex');
}
export function write(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
}
export function main(start) {
  Promise.resolve()
    .then(start)
    .catch(e => {
      console.error(e.message);
      process.exitCode = 1;
    });
}

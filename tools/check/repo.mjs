// リポジトリに入れてはいけない物が混ざっていないか、文書のリンクが切れていないか、曲の書き出し忘れがないか
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { ROOT, UPDATE_MAX, readJson, walk } from '../lib/files.mjs';
import { anchors } from '../lib/markdown.mjs';
import { scoreHash } from '../../generator/music.mjs';
const at = f => path.join(ROOT, f);
const BINARY = /\.(ogg|webp|jpe?g|png|gif|bin)$/i;
/** Gitで管理する物の一覧。ZIPで取り出したときなど、Gitの外では、作られる物のフォルダーを除いた全部 */
function listed() {
  try {
    return execFileSync('git', ['-c', 'core.quotepath=false', 'ls-files', '-co', '--exclude-standard'], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).split('\n');
  } catch {
    return walk(ROOT).filter(f => !/^(node_modules|build|dist|\.bds|\.git)\//.test(f));
  }
}

const heads = new Map();
/** 文書の見出しに付く、リンクの名前 */
const headings = file => {
  if (!heads.has(file)) heads.set(file, anchors(fs.readFileSync(file, 'utf8')));
  return heads.get(file);
};

export function checkRepo({ packs = true } = {}) {
  const bad = [],
    files = listed().filter(f => f && fs.existsSync(at(f)));
  for (const f of files) {
    // Minecraft本体のファイルは、規約で再配布できない。できあがったワールドは GitHub Actions が作る
    if (/\.(mcworld|mcpack|mcaddon|zip|exe|dll|so|fsb|brarchive|tga|material)$|bedrock_server/i.test(f))
      bad.push(`${f}: リポジトリに入れない種類のファイルです`);
    // このワールドの絵はすべてコードで描いている。画像ファイルは、本体の絵の写しを疑う(配布ページで見せる画像は別)
    if (/\.(png|jpe?g|webp|gif)$/i.test(f) && !/^(generator\/data|docs|tools\/release\/page)\//.test(f))
      bad.push(`${f}: 絵はコードで描きます。画像を置けるのは generator/data・docs・tools/release/page だけです`);
    const max = /^docs\/update\/.+\.bin$/.test(f) ? UPDATE_MAX : 3e6;
    if (fs.statSync(at(f)).size > max) bad.push(`${f}: 大きすぎます(${max / 1e6}MBまで)`);
    if (BINARY.test(f)) continue;
    const t = fs.readFileSync(at(f), 'utf8');
    if (/^(?:src|generator)\//.test(f) && /^\s*\/\/ @asteria-draft/m.test(t))
      bad.push(f + ' に書きかけのひな形が残っています');
    for (const [m] of t.matchAll(/[a-z]:[\\/]+users[\\/]+[^\\/\s'"<>%]+|\/(?:home|Users)\/(?!runner\b)[a-z][\w.-]*/gi))
      bad.push(`${f}: 特定のパソコンの場所が書いてあります ${m}`);
    for (const [m] of t.matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g))
      if (!/noreply|@example\./.test(m)) bad.push(`${f}: メールアドレスが書いてあります`);
    // 仕様書の文は、仕様書の中の番地へリンクする。切れていないかは tools/docs/index.mjs が調べる
    if (!f.endsWith('.md') || f.startsWith('tools/docs/pages/')) continue;
    for (const [, l] of t.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(https?:|mailto:)/.test(l)) continue;
      const [file, head] = decodeURIComponent(l).split('#'),
        to = file ? path.join(path.dirname(at(f)), file) : at(f);
      if (!fs.existsSync(to)) bad.push(`${f}: リンクの先がありません ${l}`);
      else if (head && to.endsWith('.md') && !headings(to).has(head))
        bad.push(`${f}: リンクの先に、その見出しがありません ${l}`);
    }
  }
  const saved = fs.existsSync(at('assets/music/score.txt'))
    ? fs.readFileSync(at('assets/music/score.txt'), 'utf8')
    : '';
  if (saved.trim() !== scoreHash())
    bad.push('曲の譜面(generator/music.mjs)が、書き出してある曲と合いません。npm run music で書き出してください');
  // 型を調べる版と、ゲームに求める版がずれていると、存在しない命令を見のがす
  if (!packs) return bad;
  const types = readJson(at('package.json')).devDependencies;
  for (const { module_name: m, version: v } of readJson(at('build/BP/manifest.json')).dependencies)
    if (m && types[m] !== v)
      bad.push(`${m} の版が合いません: パック ${v}(generator/packs.mjs)、型 ${types[m]}(package.json)`);
  return bad;
}

/** 地形のコードを直したのに、世界を作り直していないことに気づくため */
export function checkWorldAge() {
  const made = fs.statSync(at('build/mapdata.json')).mtimeMs,
    // 世界の形に関わらないコードと、曲・絵のコード
    other = /^(art\/|data\/(map|town)\.webp|(make|dist|guide|music|packs|textcheck)\.mjs)/;
  return walk(at('generator'))
    .filter(f => !other.test(f) && fs.statSync(at('generator/' + f)).mtimeMs > made)
    .map(f => `generator/${f} が、最後に作った世界より新しい。npm run build をやり直してください`);
}

// 制作者用の仕様書(docs/spec)の表を、コードから書き出す
//   npm run docs             表を新しくする(先に npm run build)
//   npm run docs -- --check  書きかえずに、コードと食いちがう所を出す(npm run check の中でも動く)
//   文書の中の <!-- 自動:名前 --> から <!-- /自動 --> までが、ここで作る表。その外は、手で書く
import fs from 'fs';
import path from 'path';
import { ROOT, args } from '../lib/files.mjs';
import { reseed } from './game.mjs';
import tale from './tale.mjs';
import people from './people.mjs';
import lines from './lines.mjs';
import monsters from './monsters.mjs';
import places from './places.mjs';
import hero from './hero.mjs';

const TABLES = { ...tale, ...people, ...lines, ...monsters, ...places, ...hero },
  DIR = path.join(ROOT, 'docs/spec'),
  check = !!args().check,
  used = new Set(),
  bad = [],
  old = [];
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.md'))) {
  const file = path.join(DIR, f),
    text = fs.readFileSync(file, 'utf8'),
    count = r => text.match(r)?.length ?? 0;
  if (count(/<!-- 自動:/g) !== count(/<!-- \/自動 -->/g)) {
    bad.push(`docs/spec/${f}: 「自動」の印の、始まりと終わりの数が合いません`);
    continue;
  }
  const made = text.replace(/(<!-- 自動:(.+?) -->\n)[^]*?(<!-- \/自動 -->)/g, (all, a, name, b) => {
    if (!TABLES[name]) {
      bad.push(`docs/spec/${f}: 「${name}」という表は、tools/docs にありません`);
      return all;
    }
    used.add(name);
    reseed();
    const now = `${a}\n${TABLES[name]()}\n\n${b}`;
    if (now !== all) old.push(`docs/spec/${f}: 「${name}」`);
    return now;
  });
  if (!check && made !== text) fs.writeFileSync(file, made);
}
for (const k in TABLES) if (!used.has(k)) bad.push(`表「${k}」が、docs/spec のどこにも使われていません`);
if (check) for (const o of old) bad.push(`${o}が、いまのコードと合いません`);
for (const b of bad) console.error(b);
if (!check && old.length) console.log(`${old.length}個の表を新しくしました\n  ${old.join('\n  ')}`);
if (!check && !old.length && !bad.length) console.log('どの表も、いまのコードと合っています');
// 代用品の世界の時計が残っていても、ここで終わる
process.exit(bad.length ? 1 : 0);

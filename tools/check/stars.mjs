// 星のかけらの表(data/stars.js)が、できた世界・お礼・頼みごとと合っているか。npm run check から使う
//   歩いて行けるかは、世界を作るときの検査(generator/walk.mjs)が見る
import { STARS } from '../../src/scripts/data/stars.js';
import { STAR_REWARDS, SUBS } from '../../src/scripts/data/quests.js';

const NEAR = 24; // これより近い2つは、1つを見つけたついでに見つかってしまう
export function checkStars(MD) {
  const bad = [],
    most = STAR_REWARDS.at(-1).n,
    seen = new Set();
  if (MD.stars.length !== STARS.length)
    return [`表は${STARS.length}個、世界には${MD.stars.length}個ある(npm run build で作り直す)`];
  if (most !== STARS.length)
    bad.push(`お礼の最後が${most}個で、かけらの数(${STARS.length}個)と合わない(data/quests.js の STAR_REWARDS)`);
  for (const [i, { id, sub }] of STARS.entries()) {
    for (const k of [id, sub && `頼みごと ${sub}`].filter(Boolean)) {
      if (seen.has(k)) bad.push(`${id}: 「${k}」が、ほかのかけらと重なっている`);
      seen.add(k);
    }
    if (sub && !SUBS[sub]) bad.push(`${id}: 頼みごと ${sub} がない`);
    for (let j = 0; j < i; j++) {
      const d = Math.hypot(...['x', 'y', 'z'].map(k => MD.stars[i][k] - MD.stars[j][k]));
      if (d < NEAR) bad.push(`${id}: ${STARS[j].id} まで${Math.round(d)}マスしかない(${NEAR}マス離す)`);
    }
  }
  return bad;
}

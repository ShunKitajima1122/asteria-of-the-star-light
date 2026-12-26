// もらえる回復薬とエーテルの数と、灯守べんとうの出どころ。npm run check から使う
//   物語を進めるだけで余ると、店で買う理由も、使いどころを考える楽しみもなくなる。足りない分を店で買うくらいの数にとどめる
//   入手元ごとの数を見る: node tools/check/gifts.mjs
import path from 'path';
import { ROOT, readJson } from '../lib/files.mjs';
import { ITEMS } from '../../src/scripts/data/items.js';
import { MAIN, RANKS, RELIC, STAR_REWARDS, SUBS } from '../../src/scripts/data/quests.js';
import { CHEST_LOOT } from '../../src/scripts/data/world.js';

const ONCE = 2, // 1度にもらえる、同じ薬の数
  /** 全部を集めたときの数 [名前の始まり, 呼び名, 多くてもこれまで] */
  MOST = /** @type {[string, string, number][]} */ ([
    ['potion_', '回復薬の類', 48],
    ['ether_', 'エーテルの類', 24],
  ]);
/** 宝箱 c に入っている道具 */
const inside = c => CHEST_LOOT[c.tier][c.n ? 'deep' : 'items'];
/** 薬がもらえる所のすべて [所, [道具, 数][]] */
const sources = MD => [
  ...MAIN.map(m => [`本編「${m.title}」`, m.reward?.items]),
  ['ゼフィルの遺品', RELIC.items],
  ...Object.values(SUBS).map(s => [`頼みごと「${s.name}」`, s.reward.items]),
  ...STAR_REWARDS.map(s => [`星のかけら${s.n}個のお礼`, s.reward.items]),
  ...RANKS.map(r => [`ランク${r.n}のごほうび`, r.reward?.items]),
  ...MD.chests.map(c => [`宝箱 ${c.id}`, inside(c)]),
];

export function checkGifts(MD) {
  const bad = MD.chests
      .filter(c => !inside(c))
      .map(c => `宝箱 ${c.id} の中身がない: CHEST_LOOT の段階${c.tier}に ${c.n ? 'deep' : 'items'} を足す`),
    all = sources(MD).flatMap(([from, l]) => (l ?? []).map(([id, n]) => ({ from, id, n })));
  for (const [start, name, most] of MOST) {
    const l = all.filter(g => g.id.startsWith(start)),
      sum = l.reduce((t, g) => t + g.n, 0);
    for (const g of l)
      if (g.n > ONCE) bad.push(`${g.from}で、${ITEMS[g.id].name}が1度に${g.n}個もらえる(${ONCE}個までにする)`);
    if (sum > most) bad.push(`${name}が、合わせて${sum}個もらえる(${most}個までにする)`);
  }
  for (const [i, t] of CHEST_LOOT.entries())
    if ([...(t.items ?? []), ...(t.deep ?? [])].some(([id]) => id === 'bento'))
      bad.push(`宝箱の段階${i}に、${ITEMS.bento.name}が入っている(人からだけもらえる物にする)`);
  return bad;
}

if (process.argv[1]?.endsWith('gifts.mjs')) {
  const sum = {};
  for (const [from, l] of sources(readJson(path.join(ROOT, 'build/mapdata.json'))))
    for (const [id, n] of l ?? []) {
      console.log(`${from}: ${ITEMS[id].name}×${n}`);
      sum[id] = (sum[id] ?? 0) + n;
    }
  console.log('合計');
  for (const id in ITEMS) if (sum[id]) console.log(`  ${ITEMS[id].name}×${sum[id]}`);
}

// 場所の表: 地方・星門・迷宮の部屋・宝箱・星のかけら
import { DATA, MD, DG, regionAt } from './game.mjs';
import { code, foeName, itemName, num, pos, table } from './text.mjs';
const { REGIONS, DUNGEONS, ENEMIES, CHEST_LOOT, CHEST_FIXED, MATS, ACCS } = DATA;

const regions = () =>
  table(
    ['地方', '鍵', '副題', '敵のLv'],
    REGIONS.map(r => [r.name, code(r.id), r.sub, r.lv]),
  );
const warps = () =>
  table(
    ['星門', '鍵', '場所'],
    Object.entries(MD.warps).map(([k, w]) => [w.name, code(k), pos(w)]),
  );
const KIND = {
  fight: '戦い',
  puzzle: '仕掛け',
  rest: '灯の泉',
  crystal: '闇の結晶',
  miniboss: 'ゼフィル',
  boss: 'ボス',
};
const waveText = w => w.map(([t, n]) => `${foeName(t)}×${n}`).join('、');
/** 迷宮 k の部屋。戦いの波は、戦いの部屋の順に2つずつ使う(systems/dungeon.js の wave) */
function rooms(k) {
  const D = DG[k];
  return table(
    ['番号', '部屋', '中心', '広さ', '出る敵（1人のとき）'],
    D.R.map((r, i) => {
      const f = D.fights.indexOf(i) * 2;
      return [
        i,
        KIND[r.kind] + (r.puzzle ? ` ${code(r.puzzle)}` : '') + (k === 'castle' && r.rest ? '（灯の泉もある）' : ''),
        pos({ x: r.x, y: r.y0 + 1, z: r.z }),
        r.shape === 'cyl' ? `半径${r.r}` : `${r.x1 - r.x0}×${r.z1 - r.z0}`,
        r.kind === 'fight' ? [0, 1].map(w => `${w + 1}波 ${waveText(D.info.waves[f + w])}`).join('<br>') : '',
      ];
    }),
  );
}
const levels = () =>
  table(
    ['迷宮', '鍵', '推奨Lv', '戦いの部屋の敵のLv', '入口'],
    Object.entries(DUNGEONS).map(([k, d]) => {
      const l = d.waves.flat().map(([t]) => Math.max(ENEMIES[t].lv, d.lv - 1));
      return [
        d.name,
        code(k),
        d.lv,
        [...new Set([Math.min(...l), Math.max(...l)])].join('〜'),
        pos(MD.dungeons[k].entry),
      ];
    }),
  );
// ---- 宝箱 ----
const area = c => {
  const k = Object.keys(DUNGEONS).find(d => c.id.startsWith(d + '_d'));
  return k ? DUNGEONS[k].name : REGIONS.find(r => r.id === c.area).name;
};
const chests = () =>
  table(
    ['鍵', '場所', '座標', '中身の段階', '何個分か', '決まって入っている装飾品'],
    MD.chests.map(c => [
      code(c.id),
      area(c),
      pos(c),
      c.tier,
      c.n ?? 1,
      CHEST_FIXED[c.id] ? ACCS[CHEST_FIXED[c.id]].name : '',
    ]),
  );
const loot = () =>
  table(
    ['段階', 'お金', '道具', '素材', '入っている所'],
    CHEST_LOOT.map((l, i) => [
      i,
      `${l.gold.map(num).join('〜')}G`,
      l.items.map(([k, n]) => `${itemName(k)}×${n}`).join('、'),
      l.mats.map(([k, n]) => `${MATS[k].name}×${n}`).join('、'),
      [...new Set(MD.chests.filter(c => c.tier === i).map(area))].join('、'),
    ]),
  );
const stars = () =>
  table(
    ['番号', '地方', '座標'],
    MD.stars.map((s, i) => [i + 1, regionAt(s).name, pos(s)]),
  );

export default {
  地方: regions,
  星門: warps,
  迷宮の一覧: levels,
  ...Object.fromEntries(Object.keys(DUNGEONS).map(k => [`迷宮 ${k}`, () => rooms(k)])),
  宝箱: chests,
  宝箱の中身: loot,
  星のかけら: stars,
};

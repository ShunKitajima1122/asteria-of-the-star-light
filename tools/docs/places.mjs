// 場所の表と図: 地方・星門・迷宮の部屋・宝箱・星のかけら
import { DATA, MD, DG, regionAt } from './game.mjs';
import { code, facts, h, join, part, row, table, br } from './html.mjs';
import { acc, dungeon, foe, item, light, mat, num, pos, quest, region, say } from './text.mjs';
import { plan, roomName, world } from './maps.mjs';
const { REGIONS, DUNGEONS, ENEMIES, LIGHTS, CHEST_LOOT, CHEST_FIXED, STARS } = DATA;

const regions = () =>
  table(
    ['地方', '鍵', '副題', '敵のLv'],
    REGIONS.map(r => row(`region-${r.id}`, h`<b>${r.name}</b>`, code(r.id), r.sub, r.lv)),
  );
const warps = () =>
  table(
    ['星門', '鍵', '場所'],
    Object.entries(MD.warps).map(([k, w]) => row(`warp-${k}`, w.name, code(k), pos(w))),
  );

// ---- 迷宮 ----
const waveText = w => join(w.map(([t, n]) => h`${foe(t)}×${n}`));
/** 戦いの部屋に出る敵のレベルの幅 */
function span(d) {
  const l = d.waves.flat().map(([t]) => Math.max(ENEMIES[t].lv, d.lv - 1));
  return [...new Set([Math.min(...l), Math.max(...l)])].join('〜');
}
const levels = () =>
  table(
    ['迷宮', '鍵', '推奨Lv', '戦いの部屋の敵のLv', '入口', 'ボス'],
    Object.entries(DUNGEONS).map(([k, d]) => [
      h`<b>${dungeon(k)}</b>`,
      code(k),
      d.lv,
      span(d),
      pos(MD.dungeons[k].entry),
      join(bosses(k).map(foe)),
    ]),
  );
const bosses = k => Object.keys(DATA.BOSSES).filter(b => DATA.BOSSES[b].dungeon === k);
/** 迷宮 k のページ。戦いの波は、戦いの部屋の順に2つずつ使う(systems/dungeon.js の wave) */
function inside(k) {
  const D = DG[k],
    d = DUNGEONS[k];
  return h`${facts([
    ['鍵', code(k)],
    ['推奨Lv', d.lv],
    ['敵のLv', span(d)],
    ['入口', pos(MD.dungeons[k].entry)],
    ['ボス', join(bosses(k).map(foe))],
    ['星灯', LIGHTS[k] && light(k)],
  ])}${plan(k)}${part(
    2,
    '部屋',
    table(
      ['番号', '部屋', '中心', '広さ', '出る敵（1人のとき）'],
      D.R.map((r, i) => {
        const f = D.fights.indexOf(i) * 2;
        return [
          i,
          h`${roomName(r)}${r.puzzle && h` ${code(r.puzzle)}`}${k === 'castle' && r.rest && '（灯の泉もある）'}`,
          pos({ x: r.x, y: r.y0 + 1, z: r.z }),
          r.shape === 'cyl' ? `半径${r.r}` : `${r.x1 - r.x0}×${r.z1 - r.z0}`,
          r.kind === 'fight' && br([0, 1].map(w => h`${w + 1}波 ${waveText(D.info.waves[f + w])}`)),
        ];
      }),
    ),
  )}`;
}

// ---- 宝箱 ----
const area = c => {
  const k = Object.keys(DUNGEONS).find(d => c.id.startsWith(d + '_d'));
  return k ? dungeon(k) : region(c.area);
};
/** list が真なら、ほかの所からリンクされる一覧 */
const chestTable = (l, list) =>
  table(
    ['鍵', '場所', '座標', '中身の段階', '何個分か', '決まって入っている装飾品'],
    l.map(c =>
      row(
        list && `chest-${c.id}`,
        code(c.id),
        list && area(c),
        pos(c),
        c.tier,
        c.n ?? 1,
        CHEST_FIXED[c.id] && acc(CHEST_FIXED[c.id]),
      ),
    ),
  );
const loot = () =>
  table(
    ['段階', 'お金', '素材', '野外の宝箱の道具', '迷宮の宝箱の道具', '入っている所'],
    CHEST_LOOT.map((l, i) => [
      i,
      `${l.gold.map(num).join('〜')}G`,
      join(l.mats.map(x => mat(...x))),
      ...[l.items, l.deep].map(
        t => t && join(t.map(([k, n, rate = 1]) => h`${item(k, n)}${rate < 1 ? `（${rate * 100}%）` : ''}`)),
      ),
      join(
        uniq(
          MD.chests.filter(c => c.tier === i),
          c => String(area(c)),
        ).map(area),
      ),
    ]),
  );
/** key が同じ物は、はじめの1つだけにする */
const uniq = (l, key) => l.filter((x, i) => l.findIndex(y => key(y) === key(x)) === i);
const stars = () =>
  table(
    ['番号', '場所', '鍵', '地方', '座標', '見える時', 'ルナの手がかり'],
    MD.stars.map((s, i) => {
      const { id, name, hint, sub } = STARS[i];
      return row(
        `star-${i + 1}`,
        i + 1,
        h`<b>${name}</b>`,
        code(id),
        region(regionAt(s).id),
        pos(s),
        sub ? h`${quest(sub)}を終えたあと` : 'はじめから',
        say(hint),
      );
    }),
  );

export default {
  世界の地図: world,
  地方: regions,
  星門: warps,
  迷宮の一覧: levels,
  ...Object.fromEntries(
    Object.keys(DUNGEONS).flatMap(k => [
      [`迷宮 ${k}`, () => inside(k)],
      [`迷宮の宝箱 ${k}`, () => chestTable(MD.chests.filter(c => c.id.startsWith(k + '_d')))],
    ]),
  ),
  宝箱: () => chestTable(MD.chests, true),
  宝箱の中身: loot,
  星のかけら: stars,
};

// 仕様書の地図と間取り。座標のデータ(mapdata.json)から、印を置く。どれも上が北
import fs from 'fs';
import path from 'path';
import { ROOT } from '../lib/files.mjs';
import { MAPS } from '../../generator/layout.mjs';
import { DATA, MD } from './game.mjs';
import { h, pic } from './html.mjs';
import { name } from './text.mjs';
const { LIFE, NPCS, REGIONS, DUNGEONS, STARS } = DATA;
const n1 = v => +v.toFixed(1);

/** 地図の絵。遊び方ガイドと同じ物を使う */
export const mapStyle = () =>
  Object.keys(MAPS)
    .map(k => {
      const { w, h } = MAPS[k],
        f = path.join(ROOT, 'generator/data', { world: 'map.webp', town: 'town.webp' }[k]);
      return `.map-${k}{aspect-ratio:${w}/${h};background-image:url(data:image/webp;base64,${fs.readFileSync(f).toString('base64')})}`;
    })
    .join('\n');
const inside = (B, p) => p.x > B.x0 && p.x < B.x0 + B.w && p.z > B.z0 && p.z < B.z0 + B.h;
/** 重なる印を、中心の間が gap マスになるまで押しのける */
function spread(l, gap) {
  const p = l.map(o => ({ ...o }));
  for (let t = 0; t < 60; t++)
    for (let i = 1; i < p.length; i++)
      for (let j = 0; j < i; j++) {
        let dx = p[i].x - p[j].x,
          dz = p[i].z - p[j].z,
          d = Math.hypot(dx, dz);
        if (d >= gap) continue;
        // ぴったり同じ所なら、横にならべる
        if (d < 0.01) [dx, dz, d] = [1, 0, 1];
        const k = d === 1 && dx === 1 ? gap / 2 : (gap - d) / d / 2;
        p[i].x += dx * k;
        p[i].z += dz * k;
        p[j].x -= dx * k;
        p[j].z -= dz * k;
      }
  return p;
}
/** 地図 k の上の印。to を付けると、押すとそこへ飛ぶ */
const pin = (k, p, cls, title, body, to) => {
  const B = MAPS[k],
    at = `left:${n1(((p.x - B.x0) / B.w) * 100)}%;top:${n1(((p.z - B.z0) / B.h) * 100)}%`;
  return h`<a class="pin ${cls}" style="${at}" title="${title}"${to && h` href="#${to}"`}>${body}</a>\n`;
};

/** 街の人の持ち場 */
export const town = () => {
  const l = Object.keys(LIFE)
    .map(k => ({ k, ...MD.spots[LIFE[k].post] }))
    .filter(p => inside(MAPS.town, p));
  return h`<figure><div class="map map-town">\n${spread(l, 5.4).map(p =>
    pin('town', p, 'who', `${name(p.k)}（${p.place}）`, pic(`f-${p.k}`), `npc-${p.k}`),
  )}</div><figcaption>街の人の持ち場です。顔を押すと、その人のページを開きます。重なる印は、少しずらしてあります。</figcaption></figure>\n`;
};
const ORDER = Object.keys(DUNGEONS);
/** 世界の全体。星のかけらと宝箱は、消しておける */
export const world = () => {
  const marks = (cls, l) => l.map(p => pin('world', p, cls, p.t, p.b, p.to)),
    folk = Object.keys(LIFE).filter(k => !inside(MAPS.town, MD.spots[LIFE[k].post]));
  return h`<figure class="layers">
<label><input type="checkbox" id="on-star" checked>星のかけら</label>
<label><input type="checkbox" id="on-chest" checked>野外の宝箱</label>
<label><input type="checkbox" id="on-folk" checked>街の外の人</label>
<div class="map map-world">
${marks(
  'area',
  REGIONS.filter(r => r.id !== 'sea').map(r => ({ ...AREA[r.id], b: r.name, to: `region-${r.id}` })),
)}${marks(
    'chest',
    MD.chests.filter(c => /_f\d/.test(c.id)).map(c => ({ ...c, t: `宝箱 ${c.id}`, to: `chest-${c.id}` })),
  )}${marks(
    'star',
    MD.stars.map((s, i) => ({ ...s, t: `星のかけら ${i + 1} ${STARS[i].name}`, b: i + 1, to: `star-${i + 1}` })),
  )}${marks(
    'folk',
    folk.map(k => ({
      ...MD.spots[LIFE[k].post],
      t: `${name(k)}（${NPCS[k].title}）`,
      b: pic(`f-${k}`),
      to: `npc-${k}`,
    })),
  )}${marks(
    'warp',
    Object.entries(MD.warps).map(([k, w]) => ({ ...(w.crystal ?? w), t: `星門 ${w.name}`, to: `warp-${k}` })),
  )}${marks(
    'gate',
    ORDER.map((k, i) => ({ ...MD.dungeons[k].entry, t: `${DUNGEONS[k].name}の入口`, b: i + 1, to: `dungeon-${k}` })),
  )}</div>
<figcaption>${ORDER.map((k, i) => h`<b class="key gate">${i + 1}</b>${DUNGEONS[k].name}　`)}<b class="key warp"></b>星門　<b class="key star">1</b>星のかけら　<b class="key chest"></b>野外の宝箱。印を押すと、くわしい所を開きます。</figcaption></figure>\n`;
};
/** 地方の名前を書く所 */
const AREA = {
  plains: { x: 102, z: -18 },
  forest: { x: -150, z: -196 },
  desert: { x: -176, z: 60 },
  snow: { x: 128, z: -196 },
  volcano: { x: 158, z: 206 },
  castle: { x: 0, z: -262 },
  town: { x: 0, z: -30 },
};

/** 1日の動き。days は、区切りごとの [居場所の名前, …] の並び。番号は、表の番号と同じ */
export function route(days) {
  const B = MAPS.town,
    dots = spread(
      days
        .flatMap((l, ph) => l.flatMap((at, i) => [...new Set(at)].map(id => ({ ...MD.spots[id], ph, n: i + 1 }))))
        .filter(p => inside(B, p)),
      5.6,
    );
  if (!dots.length) return '';
  return h`<figure class="route"><div class="map map-town"><svg viewBox="${B.x0} ${B.z0} ${B.w} ${B.h}" aria-hidden="true">
${dots.map(p => h`<g class="ph${p.ph}"><circle cx="${n1(p.x)}" cy="${n1(p.z)}" r="2.7"/><text x="${n1(p.x)}" y="${n1(p.z)}">${p.n}</text></g>\n`)}</svg></div></figure>\n`;
}

const ROOM = {
  fight: '戦い',
  puzzle: '仕掛け',
  rest: '灯の泉',
  crystal: '闇の結晶',
  miniboss: 'ゼフィル',
  boss: 'ボス',
};
export const roomName = r => ROOM[r.kind];
/** 迷宮 k の間取り。通路の形はデータにないので、進む順だけを線でつなぐ */
export function plan(k) {
  const { rooms, entry } = MD.dungeons[k],
    box = r => (r.shape === 'cyl' ? [r.x - r.r, r.z - r.r, r.x + r.r, r.z + r.r] : [r.x0, r.z0, r.x1, r.z1]),
    all = [...rooms.map(box), [entry.x, entry.z, entry.x, entry.z]],
    [x0, z0] = [0, 1].map(i => Math.min(...all.map(b => b[i])) - 9),
    [x1, z1] = [2, 3].map(i => Math.max(...all.map(b => b[i])) + 9),
    // 城は、大広間から3つに分かれる
    ways = k === 'castle' ? ['e01', '12', '13', '14'] : ['e01234'],
    at = c => (c === 'e' ? entry : rooms[c]),
    order = [...rooms].sort((a, b) => a.y0 - b.y0);
  /** 部屋の名前を書く高さ。まん中が、上の階の部屋や印に隠れるときは、上へずらす */
  const label = r => {
    const p = r.rest ?? r.crystal;
    if (p && Math.hypot(p.x - r.x, p.z - r.z) < 6) return p.z - 5;
    const over = order.slice(order.indexOf(r) + 1).some(q => {
      const [a, b, c, d] = box(q);
      return r.x > a && r.x < c && r.z > b && r.z < d;
    });
    return over ? box(r)[1] + 5 : r.z;
  };
  const lines = ways.map(w => {
      const d = [...w].map(c => `${n1(at(c).x)} ${n1(at(c).z)}`).join('L');
      return h`<path class="way" d="M${d}"/>\n`;
    }),
    floors = order.map(r => {
      const [a, b, c, d] = box(r);
      return r.shape === 'cyl'
        ? h`<circle class="room ${r.kind}" cx="${r.x}" cy="${r.z}" r="${r.r}"/>\n`
        : h`<rect class="room ${r.kind}" x="${a}" y="${b}" width="${c - a}" height="${d - b}"/>\n`;
    }),
    marks = [
      ...rooms.flatMap(r => [
        ['spring', r.rest, '灯の泉'],
        ['crystal', r.crystal, '闇の結晶'],
      ]),
      ...MD.chests.filter(c => c.id.startsWith(k + '_d')).map(c => ['box', c, `宝箱 ${c.id}`]),
    ]
      .filter(([, p]) => p)
      .map(
        ([cls, p, t]) =>
          h`<path class="${cls}" d="M${n1(p.x)} ${n1(p.z)}m0-2l2 2-2 2-2-2z"><title>${t}</title></path>\n`,
      ),
    text = (p, z, t, cls) => h`<text${cls && h` class="${cls}"`} x="${n1(p.x)}" y="${n1(z)}">${t}</text>\n`,
    names = rooms.map((r, i) => text(r, label(r), `${i} ${ROOM[r.kind]}`));
  return h`<figure class="plan"><svg viewBox="${n1(x0)} ${n1(z0)} ${n1(x1 - x0)} ${n1(z1 - z0)}" role="img" aria-label="${DUNGEONS[k].name}の間取り">
${lines}${floors}${marks}<circle class="door" cx="${n1(entry.x)}" cy="${n1(entry.z)}" r="2"/>
${text(entry, entry.z + (entry.z < rooms[0].z ? -5 : 5), '入口', 'in')}${names}</svg>
<figcaption>数字は部屋の番号、点線は進む順です（通路の形ではありません）。<b class="key box"></b>宝箱　<b class="key spring"></b>灯の泉${k === 'castle' && h`　<b class="key crystal"></b>闇の結晶`}</figcaption></figure>\n`;
}

// 予兆の点検: node tools/check/tells.mjs  (npm run check の中でも動く)
//   ボスと敵の技を代用品の世界で動かし、当たる所が、予兆の光で覆われているかを見る
//   予兆は、円を並べて描いている(core/combat.js の telegraph)。並べ方があらいと、光っていないのに当たる所ができる
//   いっしょに、技が個体の性質に入れる値が、決めてある範囲に収まるかも見る。外れると、本体では例外になり、技が途中で止まる
import path from 'path';
import { BOSS, DATA, LENT, arena, live, perform, reseed, special } from '../docs/game.mjs';
import { ROOT, readJson, walk } from '../lib/files.mjs';
const { inside, FATAL } = await import('../../src/scripts/core/combat.js'),
  { inRoom } = await import('../../src/scripts/systems/place.js'),
  { EAST, across } = await import('../../src/scripts/bosses/common.js'),
  { rotY } = await import('../../src/scripts/core/util.js');
/** 光から、これより離れた所で当たってはいけない(マス)。円と円の間の、小さな切れこみは見のがす */
const FAR = 1.5,
  /** 当たればかならず倒れる大技は、もっときびしく見る。光の外へ出た人が、倒れてはいけない */
  STRICT = 0.5,
  STEP = 0.5,
  worst = new Map(),
  bad = [];
let n = 0;
const dir = path.join(ROOT, 'build/BP/entities'),
  PROPS = Object.fromEntries(
    walk(dir)
      .map(f => readJson(path.join(dir, f))['minecraft:entity'].description)
      .map(d => [d.identifier, d.properties ?? {}]),
  );
live.prop = (id, key, v) => {
  const p = PROPS[id]?.[key];
  if (!p) throw new Error(`${id} に、性質 ${key} がない`);
  if (p.type === 'int' && !(Number.isInteger(v) && v >= p.range[0] && v <= p.range[1]))
    throw new Error(`${id} の ${key} に、${v} は入らない(${p.range.join('〜')})`);
};
/** 記録の中の範囲攻撃について、いちばん近い光から遠い所をさがす。room は、人が立てる範囲 */
function look(who, log, room) {
  log.forEach((s, i) => {
    if (!['circle', 'ring', 'line', 'cone'].includes(s.k)) return;
    n++;
    const lit = [],
      r = (s.r1 ?? s.r ?? s.len) + 1;
    for (let j = i + 1; log[j]?.k === 'tele'; j++) lit.push(log[j]);
    let far = 0;
    for (let x = -r; x <= r; x += STEP)
      for (let z = -r; z <= r; z += STEP) {
        const p = { x: s.l.x + x, y: s.l.y, z: s.l.z + z };
        if (!inside(s, p) || !room(p)) continue;
        far = Math.max(far, Math.min(...lit.map(c => Math.hypot(c.l.x - p.x, c.l.z - p.z) - c.r)));
      }
    const most = s.mult === FATAL ? STRICT : FAR;
    if (far > most) worst.set(who, [Math.max(far, worst.get(who)?.[0] ?? 0), most]);
  });
}
/** 技の間も続く攻撃を、10回くり出す手順 */
const once = always =>
  function* (B) {
    for (let i = 0; i < 10; i++) {
      always.run(B);
      yield 20;
    }
  };
for (const type in BOSS) {
  reseed();
  const A = arena(type),
    { moves, phases } = BOSS[type],
    R = A.D.R[A.i],
    room = p => inRoom(R, { ...p, y: R.y0 + 1 }, -STEP),
    { always } = BOSS[type],
    all = [
      ...Object.entries(moves),
      ...phases.map((p, i) => [`${i + 1}つめの変わり目`, p]),
      ...(always ? [['続く攻撃', { run: once(always) }]] : []),
    ];
  // 壁ぎわの人をねらった線が、壁をかすめるだけの、短い線にならないか
  const edge = { x: A.B.A.x + A.B.A.r + 1, y: A.B.y, z: A.B.A.z },
    least = Math.min(...Array.from({ length: 36 }, (_, i) => across(A.B, edge, rotY(EAST, i * 10)).len));
  if (least < 10) bad.push(`${DATA.BOSSES[type].name}の舞台: 壁ぎわを通る線の長さが${least.toFixed(1)}マスしかない`);
  for (const [id, m] of all)
    for (let phase = 0; phase <= phases.length; phase++)
      for (const d of [4, 11]) {
        const before = moves[m.needs?.[2] ?? m.many?.[1]]?.run;
        look(`${DATA.BOSSES[type].name}の ${id}`, perform(A, m.run, phase, d, { before, hit: true }).log, room);
      }
}
for (const type in DATA.ENEMIES)
  if (DATA.ENEMIES[type].special) look(`${DATA.ENEMIES[type].name}の技`, special(type, 4), () => true);
// ボスが手下に持たせる技。相手までの間で、出し方が変わる
for (const [id, [type]] of Object.entries(LENT))
  for (const d of [3, 9]) look(`${DATA.ENEMIES[type].name}の ${id}`, special(type, d, id), () => true);
for (const [who, [far, most]] of worst)
  bad.push(`${who}: 光から${far.toFixed(1)}マス離れた所でも当たる(${most}マスまで)`);
if (n < 1000) bad.push(`範囲攻撃を${n}個しか見ていない(tools/check/tells.mjs の見方を直す)`);
console.log(bad.join('\n') || `範囲攻撃${n}個は、どれも、当たる所が光っています`);
process.exitCode = bad.length ? 1 : 0;

// 予兆の点検: node tools/check/tells.mjs  (npm run check の中でも動く)
//   ボスと敵の技を代用品の世界で動かし、当たる所が、予兆の光で覆われているかを見る
//   予兆は、円を並べて描いている(core/combat.js の telegraph)。並べ方があらいと、光っていないのに当たる所ができる
import { BOSS, DATA, arena, perform, reseed, special } from '../docs/game.mjs';
const { inside } = await import('../../src/scripts/core/combat.js'),
  { inRoom } = await import('../../src/scripts/systems/place.js');
/** 光から、これより離れた所で当たってはいけない(マス)。円と円の間の、小さな切れこみは見のがす */
const FAR = 1.5,
  STEP = 0.5,
  worst = new Map();
let n = 0;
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
    if (far > FAR) worst.set(who, Math.max(far, worst.get(who) ?? 0));
  });
}
for (const type in BOSS) {
  reseed();
  const A = arena(type),
    { moves, phases } = BOSS[type],
    R = A.D.R[A.i],
    room = p => inRoom(R, { ...p, y: R.y0 + 1 }, -STEP),
    all = [...Object.entries(moves), ...phases.map((p, i) => [`${i + 1}つめの変わり目`, p])];
  for (const [id, m] of all)
    for (let phase = 0; phase <= phases.length; phase++)
      for (const d of [4, 11]) look(`${DATA.BOSSES[type].name}の ${id}`, perform(A, m.run, phase, d).log, room);
}
for (const type in DATA.ENEMIES)
  if (DATA.ENEMIES[type].special) look(`${DATA.ENEMIES[type].name}の技`, special(type, 4), () => true);
const bad = [...worst].map(([who, far]) => `${who}: 光から${far.toFixed(1)}マス離れた所でも当たる(${FAR}マスまで)`);
if (n < 1000) bad.push(`範囲攻撃を${n}個しか見ていない(tools/check/tells.mjs の見方を直す)`);
console.log(bad.join('\n') || `範囲攻撃${n}個は、どれも、当たる所が光っています`);
process.exitCode = bad.length ? 1 : 0;

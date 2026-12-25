// 住人の形を、姿勢・しぐさ・持ち物つきで組み立てる。絵にするのは models.mjs の drawModels
import { NPCS, M as PEOPLE } from '../../generator/art/people.mjs';
import { HANDS } from '../../generator/art/hands.mjs';
import { Model } from '../../generator/art/model.mjs';
import { ACT, BEAT, SNAP, HOLD, HOLDS, POSE } from '../../src/scripts/data/life.js';
import { NPCS as DATA } from '../../src/scripts/data/npcs.js';
import { poseOf } from './pose.mjs';

/** 座る人の下に置く、いすの代わりの箱 */
const seat = new Model('seat', {}).bone('seat', [0, 0, 0]).box([-8, 0, -10], [16, 8, 16], 'bark', '#8a6a44').build();
const look = id => DATA[id]?.v ?? NPCS.indexOf(id);
/** 住人 id が、しぐさを始めて t 秒たったときの形。居場所(mapdata.json の spots)を、そのまま渡せる */
export function person(id, { pose = 0, act = '', hold = '' } = {}, t = 2.2) {
  const v = look(id),
    { bones, size } = poseOf({ v, pose, act: ACT[act], hold: HOLD[hold], every: BEAT[act] ?? (SNAP[act] && 50) }, t),
    root = (bones.root ??= { rotation: [0, 0, 0], position: [0, 0, 0], scale: [1, 1, 1] });
  // 大きさは、足もとを中心にかかる
  root.scale = root.scale.map(k => k * size);
  root.position = root.position.map(k => k * size);
  return {
    layers: [
      PEOPLE['npc_' + NPCS[v]],
      ...(hold ? [HANDS[HOLDS.indexOf(hold) - 1]] : []),
      ...(pose === POSE.sit ? [seat] : []),
    ],
    pose: bones,
    box:
      pose === POSE.sleep
        ? [
            [-16, 0, -20],
            [16, 24, 18],
          ]
        : [
            [-14, -1, -14],
            [14, 39, 14],
          ],
  };
}
/** 住人 id の頭だけ。小さくしても、だれか分かる。頭のない精霊は、全身のまま */
export function face(id) {
  const m = PEOPLE['npc_' + NPCS[look(id)]],
    top = m.bones.find(b => /^(\w+_)?head$/.test(b.name))?.name;
  if (!top) return m;
  // 帽子やひげは、頭の子としてつながっている
  const on = new Set([top]);
  for (const b of m.bones) if (on.has(b.parent)) on.add(b.name);
  return { ...m, bones: m.bones.filter(b => on.has(b.name)).map(b => (b.name === top ? { ...b, parent: null } : b)) };
}

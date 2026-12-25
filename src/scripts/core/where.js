// 住人がいまどこにいるか。住人を動かす systems/life.js が書き、目的地の矢印・手帳・試験が読む
import MD from '../data/mapdata.js';
import { POSE } from '../data/life.js';
/** id → { loc, spot(着いている居場所の名前), to(向かっている居場所), pose, act, phase } */
export const residents = new Map();
export const whereIs = id => residents.get(id)?.loc ?? MD.npcs[id];
/** 眠っているか */
export const asleep = id => {
  const n = residents.get(id);
  return !!n && !n.path && n.pose === POSE.sleep;
};

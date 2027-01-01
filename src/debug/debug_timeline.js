// 時刻は記録側のティックで扱う。コマの間隔を決め打ちせず、見直し時にも同じ位置を引けるようにする。
const RAD = Math.PI / 180;
/** 本人の目と、ボスの目の高さ */
export const EYE = 1.56,
  HEAD = 2.2;
/** 1コマでこれより遠くへ動いたら、ワープとみて、間をつながない(マス) */
export const WARP = 12;
export function openRecord(record) {
  const { frames, events } = record.read();
  let props = [];
  const appeared = new Map();
  for (const a of frames) {
    // [時刻,本人,ボス,HP千分率,敵HP千分率,MP,薬,敵の種類,姿勢,段階,取り巻き,仕掛け,弾,灯籠]
    if (a[11]) {
      props = a[11];
      for (const item of props) if (!appeared.has(item[0])) appeared.set(item[0], a[0]);
    } else a[11] = props;
  }
  return { frames, events, appeared, ...sights(frames) };
}
const gone = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) > WARP;
/** 向き a から b まで、近いほうへ回る角度(-180〜180) */
const turned = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;
/**
 * コマごとの向き [左右, 上下, 組] の左右を、360度の境目で飛ばない、続いた角度に直す。
 *   自動プレイの人は、よけるときに、0.1秒ごとにばらばらの向きを向く。近いほうへ順に回すと、1周してしまうことがある。
 *   前後1秒ほどに向いている向きの平均を軸にして、その左右180度以内に置く
 */
function unwind(list) {
  const way = list.map(() => ({ x: 0, z: 0 }));
  // 前からと後ろから、ゆっくり追いかける平均を足し合わせる
  for (const back of [false, true]) {
    let x = 0,
      z = 0;
    for (let n = 0; n < list.length; n++) {
      const i = back ? list.length - 1 - n : n,
        yaw = list[i][0] * RAD;
      way[i].x += x += (Math.cos(yaw) - x) * 0.1;
      way[i].z += z += (Math.sin(yaw) - z) * 0.1;
    }
  }
  let axis = list[0]?.[0];
  return list.map(([yaw, pitch, part], i) => {
    axis += turned(axis, Math.atan2(way[i].z, way[i].x) / RAD);
    return [axis + turned(axis, yaw), pitch, part];
  });
}
/** 本人の向き(hero)と、ボスの目から本人への向き(boss)。ボスがワープした前と後は、別の組にして、混ぜない */
function sights(frames) {
  let part = 0;
  return {
    hero: unwind(frames.map(a => [a[1][3], a[1][4] ?? 0, 0])),
    boss: unwind(
      frames.map((a, i) => {
        const [x, y, z] = [0, 1, 2].map(k => a[1][k] - a[2][k]);
        if (i && gone(frames[i - 1][2], a[2])) part++;
        return [Math.atan2(-x, z) / RAD, Math.atan2(HEAD - EYE - y, Math.hypot(x, z)) / RAD, part];
      }),
    ),
  };
}
/**
 * 時刻 t の向き [左右, 上下]。who は 'hero' か 'boss'。前後 span ティックのコマを、近いほど重く数えて平らにする。
 *   自動プレイの人は、一瞬で向きを変える。そのまま見せると、人もカメラも飛んで見える。
 *   先のコマも分かっているので、ならしても遅れない。時刻だけで決まるので、巻き戻しや一時停止でも同じ向きになる
 */
export function facing(s, who, t, span) {
  const { frames } = s,
    list = s[who],
    part = list[Math.max(0, after(frames, t) - 1)][2];
  let sum = 0,
    yaw = 0,
    pitch = 0;
  for (let i = after(frames, t - span); i < frames.length && frames[i][0] < t + span; i++) {
    if (list[i][2] !== part) continue;
    const k = span - Math.abs(frames[i][0] - t);
    sum += k;
    yaw += list[i][0] * k;
    pitch += list[i][1] * k;
  }
  return [yaw / sum, pitch / sum];
}

/** t 以下の最後の行の、1つ先 */
export function after(rows, t) {
  let lo = 0,
    hi = rows.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (rows[m][0] <= t) lo = m + 1;
    else hi = m;
  }
  return lo;
}
export function blend(a, b, r) {
  if (!b || !r || gone(a, b)) return a;
  const mix = k => a[k] + (b[k] - a[k]) * r;
  return [mix(0), mix(1), mix(2), a[3] + turned(a[3], b[3]) * r, mix(4)];
}
export function sample(frames, t) {
  const i = Math.max(0, after(frames, t) - 1);
  const a = frames[i],
    b = frames[i + 1];
  if (!b || t <= a[0] || b[0] - a[0] > 6) return a;
  const r = (t - a[0]) / (b[0] - a[0]);
  const row = a.slice();
  row[1] = blend(a[1], b[1], r);
  if (a[7] === b[7]) row[2] = blend(a[2], b[2], r);
  row[10] = a[10].map(q => {
    const next = b[10].find(n => n[0] === q[0] && n[1] === q[1]);
    return next ? [q[0], q[1], ...blend(q.slice(2), next.slice(2), r), q[7]] : q;
  });
  return row;
}
export function duration(e) {
  if (['zone', 'dots', 'side', 'effect', 'alarm'].includes(e[1])) return e[2];
  if (e[1] === 'shock') return e[3] / e[4];
  if (e[1] === 'sweep') return e[2].warn + e[2].life;
  return 0;
}
export function clock(t) {
  return Math.floor(t / 1200) + ':' + String(Math.floor(t / 20) % 60).padStart(2, '0');
}

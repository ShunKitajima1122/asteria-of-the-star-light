// 時刻は記録側のティックで扱う。コマの間隔を決め打ちせず、見直し時にも同じ位置を引けるようにする。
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
  return { frames, events, appeared };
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
  if (!b || !r || Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) > 12) return a;
  const mix = k => a[k] + (b[k] - a[k]) * r;
  return [mix(0), mix(1), mix(2), a[3] + (((b[3] - a[3] + 540) % 360) - 180) * r, mix(4)];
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

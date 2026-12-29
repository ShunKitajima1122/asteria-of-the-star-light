// 空の時刻と、日の高さ。世界の検査(audit.mjs)と、空の点検(tools/check/sky.mjs)が使う
/** 日の円の、半分の大きさ(度) */
export const DISC = 4.3;
/** 真上から測った、日の傾き(ラジアン) */
export const angle = t => {
  const f = (((t / 24000 - 0.25) % 1) + 1) % 1;
  return (f + (0.5 - Math.cos(Math.PI * f) / 2 - f) / 3) * 2 * Math.PI;
};
/** 地平線から測った、日の高さ(度)。日は、いつも真東から昇る */
export const sunAt = t => (Math.asin(Math.cos(angle(t))) * 180) / Math.PI;

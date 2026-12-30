// 夜が明けるまでの、空の明るさ。npm run check から使う
//   日の高さと朝焼けの濃さを、空の時刻からゲームと同じ形の式で計算して、調べる
import { TIMES, NIGHT, SUNRISE, LIGHT_IDS } from '../../src/scripts/data/world.js';

const DISC = 4.3, // 日の円の、半分の大きさ(度)
  HILL = 9, // 見晴らしのよい丘から、地平線の下に見える深さ(度)。これより深い所は、高い山の上からしか見えない
  TOWER = 22; // 城のいちばん高い所から見える深さ(度)
const angle = t => {
  const f = (((t / 24000 - 0.25) % 1) + 1) % 1;
  return (f + (0.5 - Math.cos(Math.PI * f) / 2 - f) / 3) * 2 * Math.PI;
};
/** 地平線から測った、日の高さ(度) */
export const sunAt = t => (Math.asin(Math.cos(angle(t))) * 180) / Math.PI;
/** 地平線の朝焼け・夕焼けの濃さ(0〜1)。日が地平線の近くにあるほど濃い */
export const glowAt = t => {
  const c = Math.cos(angle(t));
  return Math.abs(c) > 0.4 ? 0 : (1 - (1 - Math.sin((c / 0.8 + 0.5) * Math.PI)) * 0.99) ** 2;
};
/** 日の円の、いちばん上のふちの深さ(度)。地平線より下なら正の数 */
const under = t => -sunAt(t) - DISC;

export function checkSky() {
  const bad = [],
    name = i => (i ? `星灯が${i}つ戻ったとき` : 'はじまり');
  if (TIMES.length !== LIGHT_IDS.length + 1) bad.push(`空の時刻が${TIMES.length}個ある(星灯の数より1つ多くする)`);
  if (TIMES[0] !== 18000 || glowAt(TIMES[0]) !== 0) bad.push('星灯が戻る前は、地平線に光のない真夜中にする');
  TIMES.forEach((t, i) => {
    if (i && t <= TIMES[i - 1]) bad.push(`${name(i)}に、夜が明けるほうへ進んでいない`);
    if (under(t) < HILL)
      bad.push(
        `${name(i)}(時刻${t})に、日が見える所がある: ふちの深さ ${under(t).toFixed(1)}度(${HILL}度より深くする)`,
      );
    if (!i) return;
    const up = glowAt(t) - glowAt(TIMES[i - 1]);
    if (up < 0.02 || up > 0.08)
      bad.push(`${name(i)}(時刻${t})の明るくなり方が、わずかではない: ${up.toFixed(3)}(0.02〜0.08にする)`);
  });
  if (under(NIGHT) < TOWER)
    bad.push(`城の空(時刻${NIGHT})に、日が見える所がある: ふちの深さ ${under(NIGHT).toFixed(1)}度`);
  if (glowAt(SUNRISE) <= glowAt(TIMES.at(-1))) bad.push('結末の空が、そこまでの空より暗い所から始まる');
  return bad;
}

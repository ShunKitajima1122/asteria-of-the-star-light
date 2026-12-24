// 画面に出す文字: 中央の見出しと、画面下の短い知らせ
import { P } from './store.js';
import { now, report } from './util.js';
const blank = t => !t?.replace(/§./g, '').trim();
/** 中央の見出し。ゲームは見出しと字幕の後ろに、文が空でも黒い板を敷く。板だけが残らないように、必ず両方に文を入れる */
export const banner = (p, title, sub, stay = 40, fin = 6, fout = 12) => {
  if (blank(title) || blank(sub)) return report(new Error(`見出しか字幕が空: ${title} / ${sub}`), 'banner');
  p.onScreenDisplay.setTitle(title, { subtitle: sub, fadeInDuration: fin, stayDuration: stay, fadeOutDuration: fout });
};
/** 画面下の短い知らせ。HPなどの表示の上に、数秒だけ出す */
export const pop2 = (p, t) => {
  const r = P(p);
  (r.pops ??= []).push({ t, end: now() + 70 });
  if (r.pops.length > 3) r.pops.shift();
};
/** 必ず伝えたい知らせ。HPなどの表示を切っている人には、その文だけを出す */
export const note = (p, t) => (P(p).d.opt.hud ? pop2(p, t) : p.onScreenDisplay.setActionBar(t));

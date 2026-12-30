// 画面に出す文字: チャットと、中央の見出しと、画面下の短い知らせ。どれも、文の中の {星灯} をフリガナにする(core/ruby.js)
import { P } from './store.js';
import { now, report, safe } from './util.js';
import { percent, ruby } from './ruby.js';
const blank = t => !t?.replace(/§./g, '').trim();
/** チャットに出す */
export const tell = (p, t) => p.sendMessage(percent(ruby(t)));
/** 画面下に出す */
export const footer = (p, t) => p.onScreenDisplay.setActionBar(ruby(t, true));
/** 中央の見出し。ゲームは見出しと字幕の後ろに、文が空でも黒い板を敷く。板だけが残らないように、必ず両方に文を入れる */
export const banner = (p, title, sub, stay = 40, fin = 6, fout = 12) => {
  if (blank(title) || blank(sub)) return report(new Error(`見出しか字幕が空: ${title} / ${sub}`), 'banner');
  p.onScreenDisplay.setTitle(ruby(title, true), {
    subtitle: ruby(sub, true),
    fadeInDuration: fin,
    stayDuration: stay,
    fadeOutDuration: fout,
  });
};
/** 字幕のない、中央の見出し。字幕を渡さなければ、字幕の板は出ない。ただし、前の字幕が残っていると、いっしょに出る。
 *  前の見出しが消えきってから呼ぶ */
export const solo = (p, title, stay = 40, fin = 6, fout = 12) => {
  safe(() => p.runCommand('title @s reset'), 'solo'); // 字幕を空に戻す
  p.onScreenDisplay.setTitle(ruby(title, true), { fadeInDuration: fin, stayDuration: stay, fadeOutDuration: fout });
};
const read = x => x.t.includes('{');
/** 画面下の短い知らせ。HPなどの表示の上に、数秒だけ出す。読みの行もふくめて3行まで。それより多いと、下のハートに重なる */
export const pop2 = (p, t) => {
  const r = P(p),
    l = (r.pops = (r.pops ?? []).filter(x => x.end > now()));
  l.push({ t, end: now() + 70 });
  while (l.length + l.filter(read).length > 3) {
    // 古い順に消す。読みは1度しか出ないので、読みのある知らせは後まで残す
    const i = l.findIndex(x => !read(x));
    l.splice(i < 0 ? 0 : i, 1);
  }
};
/** 必ず伝えたい知らせ。HPなどの表示を切っている人には、その文だけを出す */
export const note = (p, t) => (P(p).d.opt.hud ? pop2 : footer)(p, t);

// アイコン・文字に混ぜる印・粒子・自作ブロックの絵を、1枚に並べる
import { Canvas } from '../../generator/art/canvas.mjs';
import { BLOCKS, GLYPH, ICONS, PART, glyphSheet } from '../../generator/art/icons.mjs';
export function drawIcons() {
  const zoom = 4,
    cell = 16 * zoom + 6,
    cols = 18,
    ids = Object.keys(ICONS),
    marks = Object.entries(GLYPH).filter(([, c]) => c >= '\ue000' && c <= '\uf8ff'),
    parts = Object.values(PART),
    blocks = Object.values(BLOCKS),
    rows = n => Math.ceil(n / cols),
    sheet = new Canvas(cols * cell, (rows(ids.length) + rows(marks.length) + rows(blocks.length)) * cell + 90);
  sheet.rect(0, 0, sheet.w, sheet.h, '#8b8b8b');
  let y = 0;
  const line = (list, back) => {
    sheet.rect(0, y, sheet.w, rows(list.length) * cell, back);
    list.forEach((c, i) => sheet.blit(c.scale(zoom), (i % cols) * cell + 3, y + Math.floor(i / cols) * cell + 3));
    y += rows(list.length) * cell;
  };
  line(
    ids.map(k => ICONS[k]),
    '#8b8b8b',
  );
  // 画面の文字に混ぜる印は、大きな1枚の絵(256×256)の中にある
  line(
    marks.map(([, ch]) => {
      const n = ch.codePointAt(0) & 255,
        c = new Canvas(16);
      for (let b = 0; b < 16; b++)
        for (let a = 0; a < 16; a++) {
          const p = glyphSheet.get((n & 15) * 16 + a, (n >> 4) * 16 + b);
          if (p[3]) c.set(a, b, p);
        }
      return c;
    }),
    '#303040',
  );
  line(blocks, '#64788c');
  // 粒子は白い絵で、ゲームの中で色が付く
  sheet.rect(0, y, sheet.w, sheet.h - y, '#203050');
  let x = 4;
  for (const p of parts) {
    for (let b = 0; b < p.h; b++)
      for (let a = 0; a < p.w; a++) {
        const v = p.get(a, b)[3] / 255;
        if (v) sheet.set(x + a, y + 6 + b, [32 + 223 * v, 48 + 207 * v, 80 + 175 * v, 255]);
      }
    x += p.w + 4;
  }
  return sheet;
}

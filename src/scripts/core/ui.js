// 画面(フォーム)の共通部品
import { system } from '@minecraft/server';
import { ActionFormData, ModalFormData } from '@minecraft/server-ui';
import { P } from './store.js';
import { report } from './util.js';
import { percent, plain, ruby, wrap } from './ruby.js';
export const auto = { fn: null, log: [] };
const T = 'textures/aster/items/';
/** ボタンの字は2行まで。色は付けない(ruby.js の tinted)。1行のボタンにだけ、フリガナを付ける */
const label = t => (t.includes('\n') ? plain(t) : ruby(t, true));
/** 本文。ゲームに渡すときにだけ、長い行を分ける */
const text = t => percent(ruby(wrap(t)));
async function show(p, form, spec) {
  if (auto.fn) {
    await system.waitTicks(1);
    auto.log.push(spec.title);
    return auto.fn(p, spec) ?? { canceled: true };
  }
  for (let i = 0; i < 40; i++) {
    if (!p.isValid) return { canceled: true, gone: true };
    let a;
    try {
      a = await form.show(p);
    } catch {
      return { canceled: true, gone: true };
    }
    if (a.canceled && a.cancelationReason === 'UserBusy') {
      await system.waitTicks(4);
      continue;
    }
    return a;
  }
  return { canceled: true };
}
/** 1人に1つだけ画面を開く。開いている間の二重起動を防ぐ */
export async function session(p, f) {
  const r = P(p);
  if (r.ui || r.ko || r.scene) return false;
  r.ui = true;
  try {
    await f();
  } catch (e) {
    report(e, 'ui');
  } finally {
    r.ui = false;
  }
  return true;
}
/** ボタンの一覧。b = {t:文字, i:画像, f:押したとき}。とじると null */
export async function menu(p, title, body, buttons) {
  const b = buttons.filter(Boolean),
    s = { kind: 'menu', title: plain(title), body: ruby(body ?? ''), buttons: b.map(x => label(x.t)) },
    f = new ActionFormData().title(percent(s.title)).body(text(body ?? ''));
  b.forEach((x, i) => (x.i ? f.button(percent(s.buttons[i]), T + x.i) : f.button(percent(s.buttons[i]))));
  const a = await show(p, f, s);
  if (a.canceled) return null;
  const x = b[a.selection];
  if (!x) return null;
  if (x.f) {
    const v = await x.f();
    return v === undefined ? true : v;
  }
  return x.v ?? true;
}
/** 何度も開き直すメニュー。make() が {title, body, buttons} を返す。押した処理が 'end' を返すかとじると終わる */
export async function loop(p, make) {
  while (p.isValid) {
    const m = make();
    if (!m) return;
    const v = await menu(p, m.title, m.body, m.buttons);
    if (v === null || v === 'end') return;
  }
}
export async function pages(p, name, list, end = 'とじる') {
  for (let i = 0; i < list.length; i++) {
    const s = { kind: 'page', title: plain(name), body: ruby(list[i]), buttons: ['next'] };
    const a = await show(
      p,
      new ActionFormData()
        .title(percent(s.title))
        .body(`\n${text(list[i])}\n\n`)
        .button(percent(i < list.length - 1 ? 'つぎへ ＞' : end)),
      s,
    );
    if (a.gone) return false;
    if (a.canceled) break;
  }
  return true;
}
export const confirm = (p, title, body, yes = 'はい', no = 'やめる') =>
  menu(p, title, body, [
    { t: yes, v: true },
    { t: no, v: 'no' },
  ]).then(v => v === true);
export async function modal(p, title, fields, submit = '決定') {
  const f = new ModalFormData().title(percent(title));
  for (const x of fields) {
    const t = percent(x.t);
    if (x.k === 'toggle') f.toggle(t, { defaultValue: !!x.v });
    else if (x.k === 'slider') f.slider(t, x.min, x.max, { valueStep: x.step ?? 1, defaultValue: x.v ?? x.min });
    else if (x.k === 'text') f.textField(t, '', { defaultValue: String(x.v ?? '') });
    else f.dropdown(t, x.list.map(percent), { defaultValueIndex: x.v ?? 0 });
  }
  f.submitButton(percent(submit));
  const a = await show(p, f, { kind: 'modal', title, fields });
  return a.canceled ? null : a.formValues;
}

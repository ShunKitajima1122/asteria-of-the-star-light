// 言葉の読みの点検: node tools/check/yomi.mjs  (npm run check の中でも動く)
//   1. 読みの表(src/scripts/data/yomi.js)と、文の中の印 {星灯} が合っているか。フリガナが、漢字の真上に来るか
//   2. はじめて目に入る文に、読みがあるか。本編を順にたどり、本編で読みを示すより先に聞ける話と、看板も見る
//   3. 名前に、手に入れるまで読みが付き、そのあとは消えるか。手帳・店・知らせ・名札を、代用品の世界で動かして見る
import fs from 'fs';
import path from 'path';
import { WORDS, marked } from '../../generator/yomi.mjs';
import { ROOT, walk } from '../lib/files.mjs';
import { DATA, DG, MD, captions, heard, player, regionAt, stats } from '../docs/game.mjs';
const { YOMI, named, STEP, MAIN, SUBS, NPCS, LIFE, CHATS, RETURNS, STAR_REWARDS } = DATA,
  { CLASSES, SKILLS, ITEMS, MATS, TIERS, ENEMIES, BOSSES, LIGHTS, DUNGEONS, REGIONS, CHEST_LOOT } = DATA,
  load = f => import(`../../src/scripts/${f}.js`),
  { LINE, plain, reach, ruby } = await load('core/ruby'),
  bad = [];

/** 文 t の中の、読みの要る言葉。shown は、読みの印で囲んであるか */
const find = t =>
  [...t.matchAll(new RegExp(WORDS, 'g'))].map(({ 0: w, index }) => ({
    w,
    shown: t[index - 1] === '{' && t[index + w.length] === '}',
  }));
/** 文 t の中の、読みのない言葉。前に読みのあった言葉は、ふくめない */
const bare = t => {
  const had = new Set();
  return find(t).flatMap(({ w, shown }) => (had.has(w) ? [] : (had.add(w), shown ? [] : [w])));
};

// ---- 1. 読みの表と、印 ----
const under = (dir, ok) =>
    walk(path.join(ROOT, dir))
      .filter(f => ok.test(f))
      .map(f => `${dir}/${f}`),
  read = f => fs.readFileSync(path.join(ROOT, f), 'utf8'),
  scripts = under('src/scripts', /\.js$/).filter(f => !/\/(yomi|ruby)\.js$/.test(f)),
  makers = under('generator', /^\w+\.mjs$/).filter(f => !f.endsWith('/yomi.mjs')),
  pages = under('tools/docs', /\.md$/);
for (const [w, y] of Object.entries(YOMI))
  if (y.split(' ').length !== [...w].length || !y.split(' ').every((k, i) => /^[ぁ-んー]+$/.test(k) || k === w[i]))
    bad.push(`読みの表の「${w}: ${y}」が、1字ずつに区切られていない`);
{
  const used = new Set(find(scripts.map(read).join('\n')).map(o => o.w));
  for (const w in YOMI) if (!used.has(w)) bad.push(`読みの表の「${w}」が、どこにも出てこない`);
}
// かっこ書きの読みは、使わない
for (const f of [
  ...[...scripts, ...makers, ...pages],
  ...under('tools/docs', /\.mjs$/),
  ...under('tools/release', /\.txt$/),
  ...under('docs', /\.md$/),
  ...['README.md', 'AGENTS.md', 'CONTRIBUTING.md', 'CHANGELOG.md'],
])
  for (const [t] of read(f).matchAll(new RegExp(`(${WORDS})[(（][ぁ-んー]+[)）]`, 'g')))
    bad.push(`${f}: 「${t}」のように、かっこで読みを書かない({ } で囲むと、フリガナになる)`);
for (const f of [...scripts, ...makers, ...pages])
  for (const [t, w] of read(f).matchAll(/(?<![$`]|\{)\{([ぁ-んァ-ヶー々一-鿿]+)\}/g))
    if (!YOMI[w]) bad.push(`${f}: 印 ${t} の言葉が、読みの表にない`);
// ここまでにまちがいがあると、この先は文をフリガナにできずに止まるので、先に知らせる
if (bad.length) {
  console.log(bad.join('\n'));
  process.exit(1);
}
/** 左にそろう文 t で、印より前に行が折れて、読みと漢字が離れる所 */
const late = (at, t) => {
  for (const l of t.split('\n'))
    if (reach(l) > LINE)
      bad.push(`${at}: 印が行の${LINE}字より後ろにあって、読みと漢字が離れる(前に「、」か改行を入れる): ${plain(l)}`);
};
// 手で書いた文は、画面に出る形にして、もとに戻るかを見る
for (const f of scripts)
  for (const [, t] of read(f).matchAll(/'((?:[^'\\\n]|\\.)*\{[^\x00-\x7f]+\}(?:[^'\\\n]|\\.)*)'/g)) {
    const s = t.replaceAll('\\n', '\n');
    late(f, marked(ruby(s)));
    if (marked(ruby(s, true)) !== s) bad.push(`${f}: フリガナが、漢字の上に来ない: ${s}`);
  }

// ---- 2. はじめて目に入る文 ----
/** 言葉 → 本編で読みを示す段階 */
const told = {};
/** 本編の文を順に見て、はじめての言葉に読みがなければ知らせる */
function follow(step, at, l, seen) {
  for (const { w, shown } of l.filter(Boolean).flatMap(find)) {
    if (w in seen) continue;
    seen[w] = step;
    if (!shown) bad.push(`${at}: はじめて出る「${w}」に、読みがない`);
  }
}
// 始まりの場面は飛ばせるので、そこで示した読みは、本編でもう1度示す
follow(
  0,
  '始まりの字幕',
  captions()['はじまり'].flatMap(o => [o.t, o.sub]),
  {},
);
MAIN.forEach((m, i) => follow(i, `本編「${m.title}」`, [m.title, m.goal, ...(m.pages ?? []), m.after], told));
told.星門 = 0; // 始まりの祠の、星門の名札(systems/entities.js)

/** 条件 c が成り立つのは、早くて本編のどの段階か。職業を選ぶまでは、だれも話さない */
const since = c =>
  typeof c === 'number'
    ? c
    : c?.startsWith('gift_')
      ? SUBS[c.slice(5)].need
      : ({ zephyr: STEP.NOX, dawn: STEP.DAWN, sword: STEP.DAWN, pm: STEP.DAWN }[c] ??
        (/^(forest|desert|snow|volcano|lamp\d|back_\w+)$/.test(c) ? STEP.LIGHTS : 1));
/** 表 v の中の文 [早くて出る段階, 文]。[条件, 文] の形は、条件の段階から出る */
function* texts(v, step = 1) {
  if (typeof v === 'string') yield /** @type {[number, string]} */ ([step, v]);
  else if (Array.isArray(v) && v.length === 2 && (typeof v[0] !== 'object' ? !/[^!\w]/.test(v[0]) : v[0] === null))
    yield* texts(v[1], Math.max(step, since(v[0])));
  else if (v && typeof v === 'object') for (const x of Object.values(v)) yield* texts(x, step);
}
/** 看板の文。世界のどこにでも、はじめから立っている */
const signs = makers.flatMap(f =>
  [...read(f).matchAll(/\.(?:s|wallS)ign\([^'\n]+'[nsew]', '((?:[^'\\]|\\.)*)'/g)].map(m => m[1].replaceAll('\\n', '')),
);
if (signs.length < 40) bad.push(`看板の文を${signs.length}枚しか読み取れない(tools/check/yomi.mjs の signs を直す)`);
const { HELP, openMenu } = await load('systems/menu');
for (const [at, v, step] of /** @type {[string, any, number?][]} */ ([
  // 肩書きと覚え書きは、読みを添えた一覧(手帳の「街の人」)から開く
  ...Object.values(NPCS).map(({ title, memo, ...n }) => [`${n.name}の話`, n]),
  ...Object.values(SUBS).map(s => [`頼みごと「${s.name}」`, { ...s, reward: null }, s.need]),
  ...[...CHATS, ...RETURNS].map(c => ['立ち話', [c.on ?? null, c.t]]),
  ...STAR_REWARDS.map(s => [`星のかけら${s.n}個のお礼`, s.text]),
  ['遊び方', HELP],
  ...[CLASSES, SKILLS, ITEMS].map(o => ['説明', Object.values(o).map(x => [x.desc, x.how ?? ''])]),
  ['看板', signs],
]))
  for (const [from, t] of texts(v, step))
    for (const w of bare(t))
      if (from <= (told[w] ?? Infinity))
        bad.push(`${at}: 本編より先に目に入る「${w}」に、読みがない: ${t.replaceAll('\n', ' ').slice(0, 40)}`);

// ---- 3. 名前に添える読み ----
const { errors } = await load('core/util'),
  { P, fresh } = await load('core/store'),
  { auto } = await load('core/ui'),
  { residents } = await load('core/where'),
  { MENUS } = await load('systems/shop'),
  { placeLamp, tickDungeon } = await load('systems/dungeon'),
  { tickPlayer } = await load('systems/player'),
  { entOf, undefine } = await load('systems/entities'),
  { spawnFoe, removeFoe, slain, tickTags } = await load('core/combat'),
  { hudText } = await load('core/hud'),
  kinds = Object.keys(CLASSES),
  /** named が読みを添える言葉 */
  listed = Object.keys(YOMI).filter(w => named(w) !== w),
  /** 文 t に出ている、listed の読み */
  spelt = t => listed.filter(w => t.includes(`{${w}}`));
/** 記録を d にして始める */
const begin = d => (P(player).d = { ...fresh(), cls: kinds[0], ...structuredClone(d) });
/** 画面 open を開き、ボタンを2つ先まで、あらゆる順に押す。目に入る文を、1つの順ごとにつなげて返す。どの順も、記録 d から始める */
async function tour(open, d) {
  const out = [],
    todo = [[]];
  for (const press of todo) {
    const seen = [];
    let i = 0;
    begin(d);
    auto.fn = (_, s) => {
      // 画面の題と、2行あるボタンには、フリガナを出せない(core/ui.js)
      const [title, body, ...buttons] = [s.title, s.body ?? '', ...(s.buttons ?? [])].map(marked);
      late(`画面「${title}」`, body);
      seen.push(body, ...buttons.filter(b => !b.includes('\n')));
      if (s.kind === 'page') return { selection: 0 };
      if (i < press.length) return { selection: press[i++] };
      if (i++ === press.length && i < 3) todo.push(...(s.buttons ?? []).map((_, b) => [...press, b]));
      return { canceled: true };
    };
    await open(player);
    out.push(seen.join('\n'));
  }
  return out;
}
const OPEN = { 手帳: openMenu, ...Object.fromEntries(Object.values(MENUS).map(m => [m.t, m.f])) },
  every = (o, v = 1) => Object.fromEntries(Object.keys(o).map(k => [k, v]));
for (const id in LIFE) residents.set(id, { to: Object.keys(MD.spots)[0], act: 0, pose: 0 });
/** 受けている討伐依頼。名前に読みの付く敵を、すべて受けたことにする */
const hunts = Object.keys(ENEMIES)
  .filter(k => named(ENEMIES[k].name).includes('{'))
  .map(k => ({ k, n: 5, c: 0 }));
for (const [at, open] of Object.entries(OPEN)) {
  // 装備のほかに何も手に入れていない人と、敵を倒しただけの人には、まだ聞いていない言葉のすべてに、読みが付く
  for (let m = 1; m < MAIN.length; m++)
    for (const foes of [{}, ENEMIES]) {
      const T = (m % 5) + 1,
        own = TIERS[T].a + Object.values(foes).map(e => e.name);
      const d = { main: m, cls: kinds[m % 3], lv: m * 4, wT: T, aT: T, book: every(foes) };
      // ギルドでは、窓口で受けるところから見る
      for (const t of await tour(open, at === '手帳' ? { ...d, hunts } : d))
        for (const w of bare(t))
          if (!(told[w] < m) && !own.includes(w)) bad.push(`${at}: 「${w}」に、読みがない(本編の段階${m})`);
    }
  // すべてを手に入れた人には、もう出ない
  const whole = { mats: every(MATS), book: every({ ...ENEMIES, ...BOSSES }), clear: every(DG), sk: every(SKILLS, 2) };
  for (const main of [STEP.LIGHTS, MAIN.length - 1])
    for (const cls of kinds)
      for (const t of await tour(open, { main, cls, lv: 50, wT: 6, aT: 6, ...whole }))
        for (const w of spelt(t)) bad.push(`${at}: 手に入れたあとも、「${w}」に読みが出る`);
}
/** 1度めの文 a には読みがあり、2度めの文 b にはない */
const once = (at, name, a, b) => {
  const l = listed.filter(w => name.includes(w));
  if (l.length && spelt(a).join() !== l.join()) bad.push(`${at}: 「${name}」に、読みがない: ${a}`);
  if (spelt(b).length) bad.push(`${at}: 2度めの「${name}」にも、読みが出る: ${b}`);
};
/** f の間に出た知らせ */
const chat = f => {
  const l = heard(f);
  for (const t of l) late('知らせ', t);
  return l.join('');
};
begin({});
for (const [k, m] of Object.entries(MATS)) {
  const get = () => chat(() => stats.reward(player, { mats: [[k, 1]] }, '宝箱'));
  once('もらった物の知らせ', m.name, get(), get());
}
for (const { gold, items, deep, mats } of CHEST_LOOT) {
  begin({});
  chat(() => stats.reward(player, { gold: gold[1] * 9, items: deep ?? items, mats }, '迷宮の宝箱'));
}
for (const [k, s] of Object.entries(SKILLS)) {
  begin({ cls: s.cls, lv: s.lv - 1 });
  if (s.lv > 1)
    once(
      'スキルを覚えた知らせ',
      s.name,
      chat(() => stats.gainExp(player, 1e6)),
      '',
    );
  // 転職した人は、この知らせを見ない。手帳の説明で、読みを見る
  const l = spelt(named(s.name)),
    seen = l.length && (await tour(openMenu, { main: STEP.LIGHTS, cls: s.cls, lv: 50 })).join();
  for (const w of l) if (!seen.includes(`{${w}}`)) bad.push(`手帳のスキルの説明: 「${s.name}」に、読みがない`);
}
Math.random = () => 0; // 倒した敵が、かならず素材を落とすようにする
for (const [k, e] of Object.entries(ENEMIES)) {
  begin({});
  const f = spawnFoe(k, player.location),
    tag = () => (tickTags(), marked(f.e.nameTag)),
    loot = () => (slain(f, player.location), P(player).pops.at(-1).t),
    a = tag(),
    got = loot();
  once('敵の名札', e.name, a, tag());
  for (const m in e.drops ?? {}) once('敵が落とした物の知らせ', MATS[m].name, got, loot());
  // 続けて倒しても、読みは消えない。HUDは、読みの行もふくめて5行まで(それより多いと、下のハートに重なる)
  begin({});
  P(player).pops = [];
  for (let i = 0; i < 4; i++) slain(f, player.location);
  const h = hudText(player),
    n = ruby(h, true).split('\n').length;
  if (n > 5) bad.push(`${e.name}を続けて倒すと、HUDが${n}行になる`);
  if (spelt(h).join() !== spelt(got).join()) bad.push(`${e.name}を続けて倒すと、落とした物の読みが消える`);
  removeFoe(f);
}
/** 本編の段階 main の人が、よそから場所 l に入ったときの見出し */
const enter = (main, l, tick) => {
  begin({ main });
  Object.assign(P(player), { dg: null, dgSeen: null, region: '' });
  player.location = l;
  return heard(tick).join('');
};
/** 名前 name の場所 l に入ったときの見出し。どの言葉も、本編で聞く段階までは読みがあり、そのあとはない */
const arrive = (at, name, l, tick) => {
  for (let m = 1; m < MAIN.length; m++) {
    const t = enter(m, l, tick),
      l2 = listed.filter(w => name.includes(w) && !(told[w] < m));
    if (!t.includes(name.slice(-2))) bad.push(`${at}の見出しを読み取れない: ${name}: ${t}`);
    if (spelt(t).join() !== l2.join()) bad.push(`${at}の見出し「${t}」の読みが、合わない(本編の段階${m})`);
  }
};
for (const r of REGIONS) {
  const l = [...Object.values(MD.warps), MD.cape, ...Object.values(DG).map(D => D.m.entry)].find(
    l => regionAt(l) === r,
  );
  if (l) arrive('地方', r.name, l, () => tickPlayer(player));
}
for (const [k, D] of Object.entries(DG)) {
  const { x, y0, z } = D.R[0];
  arrive('迷宮', DUNGEONS[k].name, { x, y: y0 + 1, z }, tickDungeon);
  if (!LIGHTS[k]) continue;
  const tag = again => (placeLamp(D, player.location, again), marked(entOf('lamp_' + k).nameTag));
  once('星灯の名札', LIGHTS[k].name, tag(false), tag(true));
  undefine('lamp_' + k);
}
for (const e of errors) bad.push('画面を開く途中のエラー: ' + e);

console.log([...new Set(bad)].join('\n') || '読みの食いちがいはありません');
process.exitCode = bad.length ? 1 : 0;

// 敵とボスの表。範囲・予兆・威力は、技を実際に動かした記録(game.mjs)から作る
import { DATA, BOSS, SPECIAL, SHOT, REACH, LENT, arena, perform, player, special, foe } from './game.mjs';
import * as NOTE from './notes.mjs';
import { code, facts, h, join, link as goto, part, pic, row, table } from './html.mjs';
import { dungeon, fix, foe as link, light, mat, num, pct, region } from './text.mjs';
import { bossLines } from './lines.mjs';
const { ENEMIES, BOSSES, SPAWNS, LIGHTS, DUNGEONS, base } = DATA,
  { FATAL } = await import('../../src/scripts/core/combat.js');
/** 絵つきの名前 */
const tag = k => h`${pic(`e-${k}`)}<b>${ENEMIES[k].name}</b>`;

// ---- 攻撃の記録を、文にする ----
/** 同じ攻撃とみなすときに見る項目 */
const KEYS = {
    circle: ['r', 'lava'],
    ring: ['r0', 'r1', 'lava'],
    line: ['w', 'speed'],
    cone: ['r', 'ang'],
    shock: [],
    sweep: ['arms'],
    shot: ['speed', 'homing'],
    hit: [],
    summon: ['id'],
  },
  // 人数などから計算した長さには、端数がある。走る線の速さは、距離で変わるので、走るかどうかだけを見る
  round = (x, v) => (x === 'speed' && v ? 1 : typeof v === 'number' ? fix(v, 1) : v),
  kind = o => (o.band ? ['band', o.band, o.mult] : [o.k, ...KEYS[o.k].map(x => round(x, o[x])), o.mult]).join(),
  key = o => [kind(o), o.delay].join();
/** 1回の記録を、同じ攻撃ごとに数える */
function tally(log) {
  const m = new Map(),
    // 予兆や弾が当たった分は、もう数えてある
    known = new Set(log.filter(o => o.k !== 'hit').map(o => o.mult));
  for (const o of log) {
    // 走る線(bosses/common.js の track)は、短い線に分けて出している。1本として数える
    if (!KEYS[o.k] || (o.k === 'hit' && known.has(o.mult)) || o.part) continue;
    const g = m.get(key(o)) ?? { ...o, n: 0, long: [Infinity, 0] },
      len = o.whole ?? o.len ?? o.max;
    g.n++;
    g.long = [Math.min(g.long[0], len), Math.max(g.long[1], len)];
    m.set(key(o), g);
  }
  return m;
}
const range = ([a, b], f = 0) => (fix(a, f) === fix(b, f) ? `${fix(a, f)}` : `${fix(a, f)}〜${fix(b, f)}`),
  span = l => [Math.min(...l), Math.max(...l)];
/** 段階ごとの回数。同じなら1つ、違えば → でつなぐ。出ない段階がある物は「段階2から」「段階2まで」 */
function times(by, unit) {
  const t = by.map(l => range(span(l))),
    from = t.findIndex(x => x !== '0'),
    to = t.findLastIndex(x => x !== '0') + 1,
    rest = t.slice(from, to),
    same = rest.every(x => x === rest[0]);
  return [
    from > 0 && `段階${from + 1}から`,
    to < t.length && `段階${to}まで`,
    same ? rest[0] !== '1' && `${rest[0]}${unit}` : `${rest.join('→')}${unit}`,
  ].filter(Boolean);
}
function shape(g, who) {
  if (g.band) return `輪が並ぶ 1つの幅${g.band}マス`;
  if (g.k === 'circle') return `円 半径${g.r}`;
  if (g.k === 'ring') return `輪 ${g.r0}〜${g.r1}マス`;
  if (g.k === 'line') return `${g.speed ? '走る線' : '線'} 長さ${range(g.long)}・左右${fix(g.w, 1)}`;
  if (g.side) return '舞台の片側';
  if (g.k === 'cone') return `扇 ${g.ang}度・半径${g.r}`;
  if (g.k === 'shock') return `衝撃波 ${range(g.long)}マスまで`;
  if (g.k === 'sweep') return `回る光 ${g.arms}本・${fix(g.life, 1)}秒・1秒に${fix(g.turn)}度`;
  if (g.k === 'shot') return `${g.homing ? '追う弾' : '弾'} 速さ${g.speed}`;
  if (g.k === 'summon') return h`${link(g.id)}を呼ぶ`;
  if (!NOTE.TOUCH[who]) throw new Error(`tools/docs/notes.mjs の TOUCH に、${who} の当たり方の説明がありません`);
  return NOTE.TOUCH[who];
}
/** 段階ごとの記録の並び(1段階につき何回分か)から、攻撃の一覧を作る */
function attacks(phases, who, count = true) {
  const all = new Map(),
    sums = phases.map(l => l.map(m => [...tally(m).values()])),
    waits = g =>
      sums.map(l => [
        ...new Set(
          l
            .flat()
            .filter(x => kind(x) === kind(g))
            .map(x => x.delay),
        ),
      ]),
    // 手前から順に当たるなど、予兆の長さがいくつもある物は、1つにまとめて「予兆22〜34」と書く
    // ノクスの予兆は、相手のいる所で決まる(bosses/common.js の just)ので、2つでもまとめる
    many = g => waits(g).some(d => d.length > (who.startsWith('boss_nox') ? 1 : 2)),
    // 段階ごとに予兆だけが変わる物は、1つにまとめて「予兆25→24」と書く
    id = g => (many(g) || waits(g).every(d => d.length < 2) ? kind(g) : key(g));
  for (const m of sums.flat())
    for (const g of m) {
      const k = id(g),
        a = all.get(k);
      if (!a) all.set(k, { ...g, long: [...g.long] });
      else {
        a.t = Math.min(a.t, g.t);
        a.long = [Math.min(a.long[0], g.long[0]), Math.max(a.long[1], g.long[1])];
      }
    }
  return [...all]
    .sort(([, a], [, b]) => a.t - b.t)
    .map(([k, g]) => {
      const n =
          count && g.k !== 'hit'
            ? times(
                sums.map(l => l.map(m => m.filter(x => id(x) === k).reduce((n, x) => n + x.n, 0))),
                UNIT[g.k] ?? '回',
              )
            : [],
        wait = k === key(g) ? [g.delay] : [...new Set(waits(g).flat())],
        text = [
          shape(g, who),
          g.delay > 0 && `予兆${many(g) ? range(span(wait)) : wait.join('→')}`,
          g.mult === FATAL ? 'かならず倒れる' : g.mult ? `×${g.mult}` : g.k !== 'summon' && 'ダメージなし',
          g.lava && 'あとが溶岩になる',
        ];
      return h`<span class="atk ${g.k}">${join([...text, ...n], '・')}</span>`;
    });
}
const UNIT = { shot: '発', line: '本', summon: '体' };

// ---- ふつうの敵 ----
/** 同じレベルの1人が倒したときの報酬 { exp, gold } */
function prize(k) {
  const f = foe(k),
    b = base(f.lv),
    e = f.def;
  return {
    exp: Math.max(1, Math.round(b.exp * (e.prop ? 0 : 0.6 + 0.4 * e.hp))),
    gold: Math.round(b.gold * (e.gold ?? 1)),
  };
}
const foes = () =>
  table(
    ['敵', '鍵', 'Lv', '体力', '攻撃', '守り', '経験値', 'お金', '速さ', '幅×高さ', '吹き飛びにくさ'],
    Object.entries(ENEMIES).map(([k, e]) => {
      const f = foe(k),
        p = prize(k);
      return row(
        `foe-${k}`,
        tag(k),
        code(k),
        e.lv,
        num(f.maxHp),
        fix(f.atk, 1),
        fix(f.df, 1),
        p.exp,
        p.gold,
        e.sp || '動かない',
        e.box.join('×'),
        e.kb ? pct(e.kb) : '',
      );
    }),
    'foes',
  );
/** 敵 k が出る所。フィールドと、迷宮の戦い */
const where = k => [
  ...Object.entries(SPAWNS)
    .filter(([r, l]) => r !== 'plains_s' && l.some(([t]) => t === k))
    .map(([r]) => region(r)),
  ...Object.keys(DUNGEONS)
    .filter(d => DUNGEONS[d].waves.flat().some(([t]) => t === k))
    .map(dungeon),
];
const ways = () =>
  table(
    ['敵', '攻め方', '落とす素材（1体あたり）', '出る所'],
    Object.entries(ENEMIES).map(([k, e]) => [
      tag(k),
      e.prop
        ? '攻撃しない'
        : join([
            !e.rng && '近づいてなぐる' + (e.poison ? '（35%で毒）' : ''),
            e.rng && h`弾「${goto(`shot-${e.rng}`, NOTE.SHOTS[e.rng][0])}」`,
            e.special && h`技「${goto(`special-${e.special}`, NOTE.SPECIALS[e.special][0])}」`,
          ]),
      join(Object.entries(e.drops).map(([m, r]) => h`${mat(m)} ${pct(r)}`)),
      where(k).length ? join(where(k)) : '城の水晶の間',
    ]),
    'foes',
  );
const users = f =>
  join(
    Object.keys(ENEMIES)
      .filter(k => f(ENEMIES[k]))
      .map(link),
  );
const specials = () =>
  table(
    ['技', '鍵', '使う敵', '間合い', '次までの間', '攻撃', '説明'],
    Object.entries(SPECIAL).map(([k, s]) => {
      const n = NOTE.SPECIALS[k],
        lent = LENT[k],
        who = lent?.[0] ?? Object.keys(ENEMIES).find(e => ENEMIES[e].special === k);
      if (!n) throw new Error(`tools/docs/notes.mjs の SPECIALS に、敵の技 ${k} の説明がありません`);
      if (!who) throw new Error(`tools/docs/game.mjs の LENT に、技 ${k} を使う手下がありません`);
      return row(
        `special-${k}`,
        h`<b>${n[0]}</b>`,
        code(k),
        lent ? h`${link(lent[1])}が呼んだ${link(who)}` : users(e => e.special === k),
        `${s.range.join('〜')}マス`,
        s.cd.join('〜'),
        // 相手に当たる距離で動かす。突進は体がふれる近さ、ほかは範囲の中。手下に持たせる技は、離れた相手への分も見る
        attacks([(lent ? [2.5, 8] : [k === 'lunge' ? 1.2 : 2.5]).map(d => special(who, d, k))], k, !lent),
        n[1],
      );
    }),
  );
const shots = () =>
  h`<p>${REACH}マス以内の、間にさえぎる物がない相手をねらって撃ちます。</p>\n${table(
    ['弾', '鍵', '撃つ敵', '速さ', '威力', '次までの間', '当たったとき'],
    Object.entries(SHOT).map(([k, s]) => {
      const n = NOTE.SHOTS[k];
      if (!n) throw new Error(`tools/docs/notes.mjs の SHOTS に、弾 ${k} の説明がありません`);
      return row(
        `shot-${k}`,
        h`<b>${n[0]}</b>`,
        code(k),
        users(e => e.rng === k),
        s.speed,
        `×${s.mult}`,
        s.cd.join('〜'),
        [n[1], s.homing && 'ゆるく追いかける'].filter(Boolean).join('、') || '（ダメージだけ）',
      );
    }),
  )}`;
const spawns = () =>
  table(
    ['地方', '出る敵と割合'],
    Object.entries(SPAWNS).map(([r, l]) => {
      const sum = l.reduce((t, [, w]) => t + w, 0);
      return [
        r === 'plains_s' ? h`${region('plains')}の南（zが120より大きい所）` : region(r),
        join(l.map(([k, w]) => h`${link(k)} ${pct(w / sum)}`)),
      ];
    }),
  );
const levels = () =>
  table(
    ['Lv', '体力', '攻撃', '守り', '経験値', 'お金'],
    [1, 5, 10, 15, 20, 25, 30, 35, 40].map(l => {
      const b = base(l);
      return [l, num(Math.round(b.hp)), fix(b.atk, 1), fix(b.def, 1), Math.round(b.exp), Math.round(b.gold)];
    }),
  );
const bosses = () =>
  table(
    ['ボス', '鍵', 'Lv', '体力', '攻撃', '守り', '段階', '場所'],
    Object.entries(BOSSES).map(([k, b]) => {
      const f = foe(k);
      return [
        h`${pic(k.replace('boss_', 'b-'))}<b>${link(k)}</b>`,
        code(k),
        b.lv,
        num(f.maxHp),
        fix(f.atk, 1),
        fix(f.df, 1),
        BOSS[k].phases.length + 1,
        dungeon(b.dungeon),
      ];
    }),
    'foes',
  );

// ---- ボス ----
/** 舞台に出ている物と、手下の数の条件を、文にする */
const some = (k, n) => `${NOTE.THINGS[k][0]}が${n}${NOTE.THINGS[k][1]}`,
  stock = ({ needs, fill, many, few, cool, late }) => [
    needs && `${some(...needs)}以上`,
    fill && `${some(...fill)}になるまで`,
    many && `手下が${many[0]}体以上`,
    few != null && `手下が${few}体以下`,
    cool && `前に使ってから${fix(cool / 20)}秒あと`,
    late && `戦いが始まってから${fix(late / 20)}秒あと`,
  ];
/** 使うときの条件を、距離と段階を変えて確かめて、文にする */
function when(m, n) {
  const one = phase => {
      const ok = Array.from({ length: 81 }, (_, i) => !!m.when(i / 2, { phase })),
        a = ok.indexOf(true),
        b = ok.lastIndexOf(true);
      if (a < 0) return null;
      if (!a && b === 80) return 'いつでも';
      return !a ? `${(b + 1) / 2}マスより近い` : `${(a - 1) / 2}マスより遠い`;
    },
    l = Array.from({ length: n }, (_, i) => one(i)),
    from = l.findIndex(x => x !== l[0]);
  if (from < 0) return l[0];
  const rest = l[from] === 'いつでも' ? '' : l[from];
  return l[0] === null
    ? `段階${from + 1}から${rest && '、' + rest}`
    : `${l[0]}（段階${from + 1}からは${rest || 'いつでも'}）`;
}
/** 相手までの距離を変えて、同じ技を何度か動かす。でたらめに選ぶ所があるため */
const DIST = [3, 6, 9, 12],
  TRIES = 3;
const repeat = f => DIST.flatMap(d => Array.from({ length: TRIES }, (_, i) => f(d, i)));
function boss(type) {
  const b = BOSSES[type],
    K = BOSS[type],
    N = NOTE.BOSSES[type],
    f = foe(type),
    A = arena(type),
    stages = K.phases.length + 1,
    at = [1, ...K.phases.map(p => p.at), 0];
  if (N?.phases.length !== K.phases.length)
    throw new Error(`tools/docs/notes.mjs の BOSSES.${type}.phases の数が、段階の変わり目の数と合いません`);
  // 技の間も、決まった間隔で出す物。技と同じ表にのせる。間隔が0の段階では、使わない
  const moves = { ...K.moves };
  for (const [k, o] of Object.entries({ chase: K.chase, always: K.always }))
    if (o)
      moves[k] = {
        w:
          [...new Set(Array.from({ length: stages }, (_, phase) => o.every({ phase })))].filter(Boolean).join('→') +
          'ごと',
        when: (d, B) => o.every(B) > 0 && (o.when?.(d) ?? true),
        *run(B) {
          o.run(B, player);
        },
      };
  const rows = Object.entries(moves).map(([k, m]) => {
    const n = N.moves[k];
    if (!n) throw new Error(`tools/docs/notes.mjs の BOSSES.${type}.moves に、技 ${k} の説明がありません`);
    const by = Array.from({ length: stages }, (_, p) =>
        m.when(0, { phase: p }) || m.when(20, { phase: p })
          ? repeat((d, i) =>
              perform(A, m.run, p, d, {
                before: moves[m.needs?.[2] ?? m.many?.[1]]?.run,
                hit: i > 1 && !K.chase,
              }),
            )
          : [],
      ),
      on = by.filter(l => l.length),
      len = on.map(l => range(span(l.map(r => r.len))));
    return [
      h`<b>${n[0]}</b> ${code(k)}`,
      m.w,
      use(m, stages),
      attacks(
        on.map(l => l.map(r => r.log)),
        type,
      ),
      len.every(x => x === len[0]) ? len[0] : len.join('→'),
      n[1],
    ];
  });
  for (const k in N.moves)
    if (!moves[k]) throw new Error(`tools/docs/notes.mjs の BOSSES.${type}.moves.${k} は、もうない技です`);
  const lamp = Object.keys(LIGHTS).find(l => LIGHTS[l].boss === type);
  return h`${facts([
    ['鍵', code(type)],
    ['場所', dungeon(b.dungeon)],
    ['Lv', b.lv],
    ['体力', num(f.maxHp)],
    ['攻撃', fix(f.atk, 1)],
    ['守り', fix(f.df, 1)],
    ['経験値', b.exp ? num(b.exp) : 'なし'],
    ['お金', b.gold ? num(b.gold) : 'なし'],
    ['速さ', b.sp || '動かない'],
    ['幅×高さ', b.box.join('×')],
    ['舞台', `半径${fix(A.B.A.r, 1)}マス`],
    ['守っている物', lamp && light(lamp)],
  ])}${part(
    2,
    '段階',
    table(
      ['段階', '残りの体力', '技のあとの間', '変わり目にすること', '変わり目の攻撃'],
      Array.from({ length: stages }, (_, i) => [
        i + 1,
        `${pct(at[i])}〜${pct(at[i + 1])}`,
        K.gap[Math.min(i, K.gap.length - 1)],
        i ? N.phases[i - 1] : '（はじまり）',
        i > 0 && attacks([repeat(d => perform(A, K.phases[i - 1].run, i, d).log)], type, !N.loop),
      ]),
    ),
  )}${part(2, '技', table(['技', '選ばれやすさ', '使うとき', '攻撃', '技の長さ', '説明'], rows))}${part(2, '台詞', bossLines(type))}`;
}

export default {
  敵の基準の値: levels,
  敵の能力: foes,
  敵の攻め方と素材: ways,
  敵の技: specials,
  敵の弾: shots,
  湧く敵の割合: spawns,
  ボスの一覧: bosses,
  ...Object.fromEntries(Object.keys(BOSSES).map(k => [`ボス ${k}`, () => boss(k)])),
};
/** 「使うとき」の列 */
const use = (m, stages) => {
  const w = when(m, stages),
    l = stock(m).filter(Boolean);
  return (l.length && w === 'いつでも' ? l : [w, ...l]).join('、');
};

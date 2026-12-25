// 敵とボスの表。範囲・予兆・威力は、技を実際に動かした記録(game.mjs)から作る
import { DATA, BOSS, SPECIAL, SHOT, REACH, arena, perform, special, foe } from './game.mjs';
import * as NOTE from './notes.mjs';
import { code, fix, num, pct, table } from './text.mjs';
const { ENEMIES, BOSSES, SPAWNS, REGIONS, DUNGEONS, MATS, base } = DATA;
const tag = k => `${(ENEMIES[k] ?? BOSSES[k]).name} ${code(k)}`,
  region = k => REGIONS.find(r => r.id === k).name;

// ---- 攻撃の記録を、文にする ----
/** 同じ攻撃とみなすときに見る項目 */
const KEYS = {
    circle: ['r'],
    ring: ['r0', 'r1'],
    line: ['w'],
    cone: ['r', 'ang'],
    shock: ['max'],
    shot: ['speed', 'homing'],
    hit: [],
    summon: ['id'],
  },
  key = o => [o.k, ...KEYS[o.k].map(x => o[x]), o.delay, o.mult].join();
/** 1回の記録を、同じ攻撃ごとに数える */
function tally(log) {
  const m = new Map(),
    // 予兆や弾が当たった分は、もう数えてある
    known = new Set(log.filter(o => o.k !== 'hit').map(o => o.mult));
  for (const o of log) {
    if (!KEYS[o.k] || (o.k === 'hit' && known.has(o.mult))) continue;
    const g = m.get(key(o)) ?? { ...o, n: 0, long: [Infinity, 0] };
    g.n++;
    g.long = [Math.min(g.long[0], o.len), Math.max(g.long[1], o.len)];
    m.set(key(o), g);
  }
  return m;
}
const range = ([a, b], f = 0) => (fix(a, f) === fix(b, f) ? `${fix(a, f)}` : `${fix(a, f)}〜${fix(b, f)}`),
  span = l => [Math.min(...l), Math.max(...l)];
/** 段階ごとの回数。同じなら1つ、違えば → でつなぐ。はじめの段階で出ない物は「段階2から」 */
function times(by, unit) {
  const t = by.map(l => range(span(l))),
    from = t.findIndex(x => x !== '0'),
    rest = t.slice(from),
    same = rest.every(x => x === rest[0]);
  return [
    from > 0 && `段階${from + 1}から`,
    same ? rest[0] !== '1' && `${rest[0]}${unit}` : `${rest.join('→')}${unit}`,
  ].filter(Boolean);
}
function shape(g, who) {
  if (g.k === 'circle') return `円 半径${g.r}`;
  if (g.k === 'ring') return `輪 ${g.r0}〜${g.r1}マス`;
  if (g.k === 'line') return `線 長さ${range(g.long)}・左右${g.w}`;
  if (g.k === 'cone') return `扇 ${g.ang}度・半径${g.r}`;
  if (g.k === 'shock') return `衝撃波 ${g.max}マスまで`;
  if (g.k === 'shot') return `${g.homing ? '追う弾' : '弾'} 速さ${g.speed}`;
  if (g.k === 'summon') return `${ENEMIES[g.id].name}を呼ぶ`;
  if (!NOTE.TOUCH[who]) throw new Error(`tools/docs/notes.mjs の TOUCH に、${who} の当たり方の説明がありません`);
  return NOTE.TOUCH[who];
}
/** 段階ごとの記録の並び(1段階につき何回分か)から、攻撃の一覧を作る */
function attacks(phases, who, count = true) {
  const all = new Map(),
    sums = phases.map(l => l.map(tally));
  for (const m of sums.flat())
    for (const [k, g] of m) {
      const a = all.get(k);
      if (!a) all.set(k, { ...g, long: [...g.long] });
      else {
        a.t = Math.min(a.t, g.t);
        a.long = [Math.min(a.long[0], g.long[0]), Math.max(a.long[1], g.long[1])];
      }
    }
  return [...all]
    .sort(([, a], [, b]) => a.t - b.t)
    .map(([k, g]) =>
      [
        shape(g, who),
        g.delay && `予兆${g.delay}`,
        g.mult ? `×${g.mult}` : g.k !== 'summon' && 'ダメージなし',
        ...(count && g.k !== 'hit'
          ? times(
              sums.map(l => l.map(m => m.get(k)?.n ?? 0)),
              g.k === 'shot' ? '発' : g.k === 'line' ? '本' : g.k === 'summon' ? '体' : '回',
            )
          : []),
      ]
        .filter(Boolean)
        .join('・'),
    );
}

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
    ['敵', 'Lv', '体力', '攻撃', '守り', '経験値', 'お金', '速さ', '幅×高さ', '吹き飛びにくさ'],
    Object.entries(ENEMIES).map(([k, e]) => {
      const f = foe(k),
        p = prize(k);
      return [
        tag(k),
        e.lv,
        num(f.maxHp),
        fix(f.atk, 1),
        fix(f.df, 1),
        p.exp,
        p.gold,
        e.sp || '動かない',
        e.box.join('×'),
        e.kb ? pct(e.kb) : '',
      ];
    }),
  );
/** 敵 k が出る所。フィールドと、迷宮の戦い */
const where = k => [
  ...Object.entries(SPAWNS)
    .filter(([r, l]) => r !== 'plains_s' && l.some(([t]) => t === k))
    .map(([r]) => region(r)),
  ...Object.values(DUNGEONS)
    .filter(d => d.waves.flat().some(([t]) => t === k))
    .map(d => d.name),
];
const ways = () =>
  table(
    ['敵', '攻め方', '落とす素材（1体あたり）', '出る所'],
    Object.entries(ENEMIES).map(([k, e]) => [
      tag(k),
      e.prop
        ? '攻撃しない'
        : [
            !e.rng && '近づいてなぐる' + (e.poison ? '（35%で毒）' : ''),
            e.rng && `弾「${NOTE.SHOTS[e.rng][0]}」`,
            e.special && `技「${NOTE.SPECIALS[e.special][0]}」`,
          ]
            .filter(Boolean)
            .join('、'),
      Object.entries(e.drops)
        .map(([m, r]) => `${MATS[m].name} ${pct(r)}`)
        .join('、'),
      [...new Set(where(k))].join('、') || '城の結晶の間',
    ]),
  );
const users = f =>
  Object.values(ENEMIES)
    .filter(f)
    .map(e => e.name)
    .join('、');
const specials = () =>
  table(
    ['技', '使う敵', '間合い', '次までの間', '攻撃', '説明'],
    Object.entries(SPECIAL).map(([k, s]) => {
      const n = NOTE.SPECIALS[k],
        who = Object.keys(ENEMIES).find(e => ENEMIES[e].special === k);
      if (!n) throw new Error(`tools/docs/notes.mjs の SPECIALS に、敵の技 ${k} の説明がありません`);
      // 相手に当たる距離で動かす。突進は体がふれる近さ、ほかは範囲の中
      return [
        `${n[0]} ${code(k)}`,
        users(e => e.special === k),
        `${s.range.join('〜')}マス`,
        s.cd.join('〜'),
        attacks([[special(who, k === 'lunge' ? 1.2 : 2.5)]], k).join('<br>'),
        n[1],
      ];
    }),
  );
const shots = () =>
  `${REACH}マス以内の、間にさえぎる物がない相手をねらって撃ちます。\n\n` +
  table(
    ['弾', '撃つ敵', '速さ', '威力', '次までの間', '当たったとき'],
    Object.entries(SHOT).map(([k, s]) => {
      const n = NOTE.SHOTS[k];
      if (!n) throw new Error(`tools/docs/notes.mjs の SHOTS に、弾 ${k} の説明がありません`);
      return [
        `${n[0]} ${code(k)}`,
        users(e => e.rng === k),
        s.speed,
        `×${s.mult}`,
        s.cd.join('〜'),
        [n[1], s.homing && 'ゆるく追いかける'].filter(Boolean).join('、') || '（ダメージだけ）',
      ];
    }),
  );
const spawns = () =>
  table(
    ['地方', '出る敵と割合'],
    Object.entries(SPAWNS).map(([r, l]) => {
      const sum = l.reduce((t, [, w]) => t + w, 0);
      return [
        r === 'plains_s' ? `${region('plains')}の南（zが120より大きい所）` : region(r),
        l.map(([k, w]) => `${ENEMIES[k].name} ${pct(w / sum)}`).join('、'),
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

// ---- ボス ----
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
const repeat = f => DIST.flatMap(d => Array.from({ length: TRIES }, () => f(d)));
export function bossBlock(type) {
  const b = BOSSES[type],
    K = BOSS[type],
    N = NOTE.BOSSES[type],
    f = foe(type),
    A = arena(type),
    stages = K.phases.length + 1,
    at = [1, ...K.phases.map(p => p.at), 0];
  if (N?.phases.length !== K.phases.length)
    throw new Error(`tools/docs/notes.mjs の BOSSES.${type}.phases の数が、段階の変わり目の数と合いません`);
  const rows = Object.entries(K.moves).map(([k, m]) => {
    const n = N.moves[k];
    if (!n) throw new Error(`tools/docs/notes.mjs の BOSSES.${type}.moves に、技 ${k} の説明がありません`);
    const by = Array.from({ length: stages }, (_, p) =>
        m.when(0, { phase: p }) || m.when(20, { phase: p }) ? repeat(d => perform(A, m.run, p, d)) : [],
      ),
      on = by.filter(l => l.length),
      len = on.map(l => range(span(l.map(r => r.len))));
    return [
      `${n[0]} ${code(k)}`,
      m.w,
      when(m, stages),
      attacks(
        on.map(l => l.map(r => r.log)),
        type,
      ).join('<br>'),
      len.every(x => x === len[0]) ? len[0] : len.join('→'),
      n[1],
    ];
  });
  for (const k in N.moves)
    if (!K.moves[k]) throw new Error(`tools/docs/notes.mjs の BOSSES.${type}.moves.${k} は、もうない技です`);
  return [
    table(
      ['Lv', '体力', '攻撃', '守り', '経験値', 'お金', '速さ', '幅×高さ', '舞台'],
      [
        [
          b.lv,
          num(f.maxHp),
          fix(f.atk, 1),
          fix(f.df, 1),
          b.exp ? num(b.exp) : '−',
          b.gold ? num(b.gold) : '−',
          b.sp || '動かない',
          b.box.join('×'),
          `半径${fix(A.B.A.r, 1)}マス`,
        ],
      ],
    ),
    table(
      ['段階', '残りの体力', '技のあとの間', '変わり目にすること', '変わり目の攻撃'],
      Array.from({ length: stages }, (_, i) => [
        i + 1,
        `${pct(at[i])}〜${pct(at[i + 1])}`,
        K.gap[Math.min(i, K.gap.length - 1)],
        i ? N.phases[i - 1] : '（はじまり）',
        i ? attacks([repeat(d => perform(A, K.phases[i - 1].run, i, d).log)], type, !N.loop).join('<br>') : '',
      ]),
    ),
    table(['技', '選ばれやすさ', '使うとき', '攻撃', '技の長さ', '説明'], rows),
  ].join('\n\n');
}

export default {
  敵の基準の値: levels,
  敵の能力: foes,
  敵の攻め方と素材: ways,
  敵の技: specials,
  敵の弾: shots,
  湧く敵の割合: spawns,
  ...Object.fromEntries(Object.keys(BOSSES).map(k => [`ボス ${k}`, () => bossBlock(k)])),
};

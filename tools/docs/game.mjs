// 仕様書の表のために、ゲームのスクリプトを読み込み、代用品の世界で動かして記録する
//   ボスの技の範囲や威力、場面の字幕は、コードの中の手順として書いてある。手で写すと食いちがうので、動かして確かめる
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { ROOT } from '../lib/files.mjs';
import { any, own, stubGame } from '../lib/stub.mjs';
import { marked } from '../../generator/yomi.mjs';

// ---- 代用品の世界。時計は run で進める ----
let tick = 0,
  seq = 0,
  time = 0,
  /** 起きたことの送り先 */
  seen = _ => {};
const jobs = new Map(),
  at = (f, n, every) => {
    jobs.set(++seq, { f, at: tick + Math.max(1, n ?? 1), every });
    return seq;
  };
const system = {
  get currentTick() {
    return tick;
  },
  run: f => at(f, 1),
  runTimeout: (f, n) => at(f, n),
  runInterval: (f, n) => at(f, n, Math.max(1, n ?? 1)),
  waitTicks: async () => {},
  clearRun: id => jobs.delete(id),
  afterEvents: any(),
  beforeEvents: any(),
};
/** 動かしながら見るための口。点検が使う(tools/check) */
export const live = {
  /** @type {null | ((tick: number) => void)} 1ティックごとに呼ぶ。遊んでいる人を動かすのに使う */
  step: null,
  /** @type {null | ((id: string, key: string, value: any) => void)} 個体の性質を変えるたびに呼ぶ */
  prop: null,
};
/** 位置と体力だけを持つ体 */
function body(typeId, l, more) {
  const hp = {
      currentValue: 1000,
      effectiveMax: 1000,
      setCurrentValue(v) {
        this.currentValue = v;
      },
    },
    e = any({
      id: typeId + ++seq,
      typeId,
      isValid: true,
      location: { ...l },
      getComponent: n => (n === 'minecraft:health' ? hp : any()),
      getEffect: () => undefined,
      teleport: q => (e.location = { x: q.x, y: q.y, z: q.z }),
      remove: () => (e.isValid = false),
      setProperty: (k, v) => live.prop?.(typeId, k, v),
      ...more,
    });
  return e;
}
/** 遊んでいる人。職業を選んだあとの、1人だけ */
export const player = body(
  'minecraft:player',
  { x: 0, y: 0, z: 0 },
  {
    getDynamicProperty: () => JSON.stringify({ cls: 'sword', lv: 30 }),
    getHeadLocation: () => ({ ...player.location, y: player.location.y + 1.6 }),
    // フリガナの行は、印 {星灯} に戻して記録する。チャットの「%」は、重ねて渡してある(core/ruby.js の percent)
    sendMessage: t => seen({ k: 'say', t: marked(t.replaceAll('%%', '%')) }),
    onScreenDisplay: any({
      setTitle: (t, o) =>
        seen({
          k: 'title',
          t: marked(t),
          sub: marked(o.subtitle ?? ''),
          from: tick,
          to: tick + o.fadeInDuration + o.stayDuration + o.fadeOutDuration,
        }),
    }),
  },
);
const dimension = any({
  id: 'minecraft:overworld',
  isChunkLoaded: () => false,
  getBlock: () => undefined,
  getBlockFromRay: () => undefined,
  getEntities: () => [],
  spawnEntity: (id, l) => {
    // 技で舞台に出てくる物は、見た目だけなので数えない
    if (id !== 'aster:scenery') seen({ k: 'summon', id: id.replace('aster:', '') });
    return body(id, l);
  },
});
Object.assign(own, {
  system,
  world: any({
    gameRules: {},
    getDimension: () => dimension,
    getAllPlayers: () => [player],
    getDynamicProperty: () => undefined,
    getTimeOfDay: () => time,
    setTimeOfDay: t => (time = t),
  }),
});

// 同じ表がいつでもできるように、乱数の並びを決めておく
let seed = 1;
Math.random = () => {
  seed = (seed * 48271) % 2147483647;
  return (seed - 1) / 2147483646;
};
/** 乱数の並びを、はじめに戻す。表を1つ作るたびに呼び、ほかの表が増えても、結果が変わらないようにする */
export const reseed = (n = 1) => (seed = n);

// ---- スクリプト ----
const map = path.join(ROOT, 'build/mapdata.json');
if (!fs.existsSync(map)) throw new Error('build/mapdata.json がありません。先に npm run build を動かしてください');
/** 座標 */
export const MD = JSON.parse(fs.readFileSync(map, 'utf8'));
/** 文に混ぜるアイコンの代わりに出す字。仕様書には出さない */
export const icons = { w: '' };
Object.assign(own, { mapdata: MD, glyph: new Proxy({}, { get: () => icons.w }) });
stubGame({
  '../data/mapdata.js': 'mapdata',
  '../data/glyph.js': 'glyph',
  './data/mapdata.js': 'mapdata', // src/debug から
});
const load = f => import(pathToFileURL(path.join(ROOT, 'src/scripts', f)).href);
/** データの表。src/scripts/data の全部 */
export const DATA = Object.assign(
  {},
  ...(await Promise.all(
    ['classes', 'items', 'enemies', 'world', 'quests', 'stars', 'npcs', 'life', 'chats', 'yomi'].map(f =>
      load(`data/${f}.js`),
    ),
  )),
);
const { errors, muted } = await load('core/util.js'),
  { P, WD } = await load('core/store.js'),
  combat = await load('core/combat.js'),
  { fx } = await load('core/fx.js'),
  story = await load('systems/story.js'),
  { startBoss } = await load('bosses/index.js'),
  { edge, settle } = await load('bosses/common.js');
export const { DG } = await load('systems/dungeon.js'),
  { BOSS } = await load('bosses/moves.js'),
  { SPECIAL, SHOT, REACH } = await load('systems/ai.js'),
  { regionAt } = await load('systems/spawner.js'),
  stats = await load('core/stats.js');

/** n ティック進める。until が真を返したら、そこで止まる */
export function run(n, until = () => false) {
  for (; n > 0 && !until(); n--) {
    tick++;
    live.step?.(tick);
    for (const [id, j] of [...jobs]) {
      if (j.at > tick || !jobs.has(id)) continue;
      if (j.every) j.at = tick + j.every;
      else jobs.delete(id);
      j.f();
    }
    combat.tickShots();
  }
  // 代用品で足りない所があると、途中で止まった技の、足りない表ができてしまう
  const bad = [...errors, ...muted.keys()];
  if (bad.length) throw new Error(`代用品の世界で動かせない(tools/docs/game.mjs): ${bad[0]}`);
}
/** 起きたことを、f の間だけ、l に集める */
export function watch(f, l = []) {
  const t0 = tick,
    put = o => l.push({ t: tick - t0, ...o });
  seen = put;
  Object.assign(combat.probe, {
    hazard: (s, delay, mult) => put({ ...s, delay, mult }),
    shock: (_, max, speed, mult) => put({ k: 'shock', max, speed, mult }),
    sweep: ({ n, turn, warn, life }, mult) =>
      put({ k: 'sweep', arms: n, turn: Math.abs(turn) * 20, life: life / 20, delay: warn, mult }),
    shot: o => o.src && put({ k: 'shot', speed: o.speed, homing: !!o.homing, mult: o.mult ?? 1 }),
    hurt: (p, d, k, mult) => put({ k: 'hit', mult }),
  });
  // 予兆の円。範囲攻撃の記録の、すぐあとに並ぶ
  const tele = fx.tele;
  fx.tele = (l, r) => put({ k: 'tele', l, r });
  try {
    f();
  } finally {
    fx.tele = tele;
    seen = _ => {};
    for (const k in combat.probe) combat.probe[k] = null;
  }
  return l;
}
/** f の間に、遊んでいる人の画面に出た文。チャットと、中央の見出し */
export const heard = f => watch(f).flatMap(o => (o.k === 'say' ? [o.t] : o.k === 'title' ? [o.t, o.sub] : []));
/** 遊んでいる人を、場所 l へ置き直す。迷宮の中なら dg にその名前 */
function place(l, dg = null) {
  player.location = { x: l.x, y: l.y, z: l.z };
  Object.assign(P(player), { dg, ko: false, scene: false, invul: 0, mercy: 0, arena: null });
}
const clean = () => {
  for (const f of [...combat.foes.values()]) combat.removeFoe(f);
  combat.clearShots();
  jobs.clear();
};
/** 敵を1体出したときの能力 { lv, maxHp, atk, df } */
export function foe(type, o = {}) {
  const f = combat.spawnFoe(type, { x: 0, y: 0, z: 0 }, o);
  combat.removeFoe(f);
  return f;
}
/** ボスが、手下に持たせる技(bosses/common.js の minion): 技 → [手下, 呼ぶボス] */
export const LENT = { squad: ['black_knight', 'boss_zephyr'] };
/** 敵 type の技を、相手が d マス先に立ったまま受けたときの記録。as は、持たせる技 */
export function special(type, d, as = DATA.ENEMIES[type].special) {
  clean();
  place({ x: d, y: 0, z: 0 });
  const f = combat.spawnFoe(type, { x: 0, y: 0, z: 0 });
  return watch(() => {
    SPECIAL[as].run(f, player);
    run(160);
  });
}

// ---- ボス ----
/** ボスの舞台を開き、台詞が終わって動き出すところまで進める */
export function arena(type) {
  clean();
  const k = DATA.BOSSES[type].dungeon,
    D = DG[k],
    i = D.R.findIndex(r => r.kind === (type === 'boss_zephyr' ? 'miniboss' : 'boss')),
    c = D.R[i].boss;
  place({ x: c.x + 6, y: c.y, z: c.z }, k);
  const B = startBoss(type, D, i, [player]);
  run(400, () => !B.scene);
  B.busy = B.solo = true; // 技は、こちらで選んで動かす。solo を偽にすると、技の間も続く攻撃が始まる
  return { B, c, k, D, i };
}
/**
 * 舞台 A で、手順 f(段階の番号は phase)を、相手が d マス先に立ったまま受けたときの記録と、手順の長さ
 *   before … 先に動かしておく手順(記録しない)  hit … 受けの構えを、斬ってしまったとき  book … 記録の書き先
 */
export function perform(A, f, phase, d, { before = null, hit = false, book = [] } = {}) {
  const { B, c, k } = A;
  for (const x of [...combat.foes.values()]) if (x !== B.f) combat.removeFoe(x);
  combat.clearShots();
  for (const s of B.props) s.remove();
  B.props.clear();
  settle(B);
  Object.assign(B, { phase, home: null, rim: B.K.rims ? phase : 0, brim: [], falls: [] });
  B.lampsOn();
  B.f.e.teleport(c);
  // ふちが溶岩に変わっている段階では、足場の中から始める
  place({ x: c.x + (B.rim ? Math.min(d, edge(B) - 1.5) : d), y: c.y, z: c.z }, k);
  /** 手順を終わりまで動かして、長さを返す */
  const play = f => {
    let len = null;
    const t0 = tick,
      g = f(B),
      step = () => {
        const r = g.next();
        if (r.done) len = tick - t0;
        else at(step, Math.max(1, Math.round(r.value ?? 1)));
      };
    step();
    run(1400, () => {
      if (hit) B.f.onHit?.(player);
      return len !== null;
    });
    settle(B);
    return len;
  };
  if (before) {
    play(before);
    run(40);
  }
  let len = null;
  const log = watch(() => {
    len = play(f);
    // 遅れて当たる物(衝撃波・燃える床など)が、終わるまで
    run(130);
  }, book);
  return { log, len };
}

// ---- 台詞と字幕 ----
/** ボスが話すこと [場面, 文]。段階の変わり目と、倒したあと */
export function speeches(type) {
  const A = arena(type),
    said = l => l.flatMap(o => (o.k === 'say' && /^§5.+?§f「([^]*)」$/.exec(o.t)?.[1]) || []),
    out = BOSS[type].phases.flatMap((p, i) =>
      said(perform(A, p.run, i + 1, 6).log).map((t, j) => [j ? '' : `段階${i + 2}になるとき`, t]),
    );
  // ノクスを倒したあとは、真体が現れるか、結末の場面になる
  if (type.startsWith('boss_nox')) return out;
  A.B.stop();
  const down = watch(() => {
    story.onBossDown(A.D, A.i, A.B.f, A.c, [player]);
    run(200);
  });
  return [...out, ...said(down).map((t, j) => [j ? '' : '倒したあと', t])];
}
/** 物語の場面の字幕 { 場面: [{ t: 大きい文字, sub: 小さい文字, from: 出る時, to: 消えきる時 }, …] } */
export function captions() {
  // 結末まで進むので、世界と遊んでいる人の記録を、あとで元に戻す
  const kept = [WD(), P(player).d].map(o => [o, JSON.stringify(o)]),
    shown = (l, f) => {
      clean();
      place(l);
      return watch(() => {
        f();
        run(900);
      }).filter(o => o.k === 'title');
    },
    out = {
      はじまり: shown(MD.start, () => story.intro(player)),
      星灯に触れたとき: shown(MD.start, () => story.lampTouched(DG.forest, player, MD.start)),
      光の橋: shown(MD.cape, () => story.bridgeScene(player)),
      結末: shown(MD.cape, () => story.ending([player])),
    };
  clean();
  for (const [o, was] of kept) {
    for (const k in o) delete o[k];
    Object.assign(o, JSON.parse(was));
  }
  return out;
}

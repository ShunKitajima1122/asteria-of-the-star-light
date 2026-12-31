// ボス共通: 技の部品
import {
  players,
  now,
  rnd,
  irnd,
  pick,
  hd,
  d3,
  dirTo,
  rotY,
  add,
  up,
  safe,
  later,
  script,
  clamp,
  unit,
  yawOf,
  dim,
} from '../core/util.js';
import { banner, tell } from '../core/screen.js';
import {
  hazard,
  probe,
  shock,
  shoot,
  sweep,
  alive,
  foeR,
  spawnFoe,
  removeFoe,
  foes,
  inside,
  hurtPlayer,
} from '../core/combat.js';
import { P } from '../core/store.js';
import { fx, snd, VOICE } from '../core/fx.js';
import { raise } from '../core/scenery.js';
import { LAVA } from '../data/scenery.js';
import { within } from '../systems/place.js';
import { shake } from '../systems/skills.js';
export const EAST = { x: 1, y: 0, z: 0 };
/**
 * 人の動き。よけられるかの点検(tools/check/dodge.mjs)と、自動プレイの人も、これを使う
 *   RUN・WALK … 走る速さと歩く速さ(1ティックに進むマス。本体で測った値)
 *   SEE … 予兆に気づいて動きだすまで(ティック)  START … 止まっている人が走りだすときの、いきおいがつくまでの遅れ(ティック)
 *   LAND … 攻撃に当たって弾かれてから、足をついて、また走れるようになるまで(ティック)
 */
export const RUN = 0.28,
  WALK = 0.216,
  SEE = 8,
  START = 1.2,
  LAND = 10;
export const loc = B => B.f.e.location;
export const anim = (B, a) =>
  safe(() => {
    B.f.e.playAnimation('animation.aster.' + a, { blendOutTime: 0.2 });
    probe.motion?.(a);
  });
/** 動きが始まってから、振りおろす・突き出すなどの瞬間までの長さ(ティック)。generator/art/anims.mjs に合わせる */
const PEAK = { slam: 22, swing: 15, thrust: 17, lunge: 12, breath: 18 };
/** 動きの、振りおろす瞬間などが t ティック後に来るように始める。予兆の長さと同じ数を渡す */
export const act = (B, a, t) => {
  const w = t - PEAK[a];
  if (w > 0) later(w, () => alive(B.f) && anim(B, a));
  else anim(B, a);
};
export const hold = B => safe(() => B.f.e.triggerEvent('aster:hold'));
export const go = B =>
  safe(() => {
    if (alive(B.f)) B.f.e.triggerEvent('aster:go');
  });
export const pose = (B, n) => safe(() => B.f.e.setProperty('aster:pose', n));
export const voice = (B, v = 1, k = 1) => {
  const s = VOICE[B.f.def.snd];
  snd(s[0], loc(B), v, s[2] * k);
};
export const inA = B =>
  players().filter(p => P(p).dg === B.D.k && !P(p).ko && P(p).d.cls && within(B.D.k, B.i, p.location, 2.5));
export const fl = (B, l) => ({ x: l.x, y: B.y, z: l.z });
export function tgt(B, far) {
  const l = inA(B);
  if (!l.length) return null;
  const o = loc(B);
  l.sort((a, b) => hd(a.location, o) - hd(b.location, o));
  return far ? l[l.length - 1] : Math.random() < 0.72 ? l[0] : pick(l);
}
export const face = (B, l) =>
  safe(() => {
    const o = loc(B),
      d = dirTo(o, l);
    B.f.e.setRotation({ x: 0, y: yawOf(d) });
  });
/** 足場の広さ(まん中から)。炎竜の舞台では、ふちが溶岩に変わって狭くなる(lava.js) */
export const edge = B => (B.rim ? LAVA[B.rim > 1 ? 'rim2' : 'rim'][0] : B.A.r);
export const spot = (B, r = edge(B) - 2.5, min = 0) => {
  const a = rnd(6.283),
    q = Math.sqrt(rnd((min / r) ** 2, 1)) * r;
  return { x: B.A.x + Math.cos(a) * q, y: B.y, z: B.A.z + Math.sin(a) * q };
};
/**
 * 落ちてくる物の、落ちる所。半径 r の円が、まだ落ちていない物(B.falls)と離れるように選ぶ。空いた所がなければ、null
 *   囲むように落ちてきて、逃げ道がなくならないようにするため。落とすことにしたら、falling で控えておく
 *   B.apart の間は、ほかの技をよけている人のじゃまをしないように、人からも離す
 */
export function gapFor(B, r) {
  B.falls = B.falls.filter(o => o.t > now());
  for (let i = 0; i < 12; i++) {
    const q = spot(B);
    if (B.falls.every(o => hd(o.l, q) > o.r + r + 1.2) && (!B.apart || inA(B).every(p => hd(p.location, q) > r + 4)))
      return q;
  }
  return null;
}
export const falling = (B, l, r, t) => B.falls.push({ l, r, t: now() + t });
/** 人 p が、いまの動きのまま n ティック進んだときの場所。まっすぐ走り続けるだけでは、よけられないようにするために使う */
export function ahead(B, p, n) {
  // いちばん古い控えは、およそ4ティック前の場所(bosses/index.js)。飛んだときは、動いていないとみる
  const l = fl(B, p.location),
    w = B.trail.get(p.id)?.[0] ?? l,
    d = hd(w, l);
  return d < 0.2 || d > 3 ? l : clampA(B, add(l, dirTo(w, l), Math.min(d / 4, RUN * 1.2) * n), 0.6);
}
/**
 * 範囲 shapes の予兆の長さ。中にいる人が、見てすぐに走りだせば外へ出られて、歩いたり、迷ったりすると間に合わない長さにする
 *   気づくまでは、いまの動きのまま進むとみる  more … 走って出るまでの長さに足す、余り(ティック)  least … いちばん短い長さ
 *   drag … 引き寄せられながら走るときの、速さの割合(PULLED)
 *   出口までが3マスより近いと、走っても歩いても、ほとんど変わらない。範囲は、出口まで4マスほど走る広さにする
 *   足もとの口(nox.js の bite)が閉じる時に、その中を走っている道は、出口に数えない
 */
export function just(B, shapes, more = 4, least = 22, drag = 1) {
  const all = [shapes].flat(),
    out = q => !all.some(s => inside(s, q)),
    // ふちをかすめる道も、選ばない
    bites = mouths(B).map(s => ({ ...s, r: s.r + 0.5 })),
    run = RUN * drag,
    bitten = (q, d, r) => bites.some(s => inside(s, add(q, d, clamp((s.t - now() - SEE - START) * run, 0, r)))),
    // 閉じたのを見てから走りだすので、少し遅れる
    last = 3 + Math.max(0, ...bites.map(s => s.t - now() - SEE));
  let far = 0;
  for (const p of inA(B))
    for (const q of [fl(B, p.location), ahead(B, p, SEE)]) {
      if (out(q)) continue;
      // 舞台の広さの外、壁の手前にも立てる。そこからは、いまより外へ出ない道を見る。出口がないとみると、予兆が3倍ほど長くなってしまう
      const rim = Math.max(B.A.r - 0.4, hd(q, B.A) + 0.1);
      // 一度に大勢の分を調べるので、0.6マスおきにさがしてから、細かく寄せる
      let near = 16;
      for (let a = 0; a < 360; a += 20) {
        const d = rotY(EAST, a);
        for (let r = 0.6; r - 0.6 < near; r += 0.6) {
          const e = add(q, d, r);
          if (hd(e, B.A) > rim) break;
          if (!out(e)) continue;
          for (let s = 0.3; s > 0.05; s /= 2) if (out(add(q, d, r - s))) r -= s;
          // どの道も口にかかるなら、口が閉じるのを待ってから走る
          near = Math.min(near, bitten(q, d, r) ? r + last * run : r);
          break;
        }
      }
      far = Math.max(far, near);
    }
  // 余りが長いと、歩いても間に合うので、その手前で止める
  return Math.max(least, SEE + Math.floor(Math.min(far / run + START + more, far / (WALK * drag))));
}
/** まだ閉じていない、足もとの口 */
export const mouths = B => (B.bites = B.bites.filter(s => s.t > now()));
export const clampA = (B, l, m = 2) => {
  const d = hd(l, B.A),
    r = edge(B) - m;
  return d <= r ? l : { x: B.A.x + ((l.x - B.A.x) / d) * r, y: l.y, z: B.A.z + ((l.z - B.A.z) / d) * r };
};
/** 場所 l から d の向きへ、ボスの間の端までの長さ */
export const reach = (B, l, d) => {
  if (B.R.shape !== 'cyl')
    return Math.min(
      ...['x', 'z'].map(k => (Math.abs(d[k]) < 1e-6 ? Infinity : (B.R[k + (d[k] > 0 ? 1 : 0)] - l[k]) / d[k] + 1)),
    );
  const x = l.x - B.A.x,
    z = l.z - B.A.z,
    q = x * d.x + z * d.z;
  return Math.sqrt(Math.max(0, q * q - x * x - z * z + (B.A.r + 1) ** 2)) - q;
};
/** 場所 l を通る、向き d の線が、舞台を横切る所 { o: 始まり, len: 長さ } */
export function across(B, l, d) {
  // 壁ぎわの人をねらうと、丸い壁をかすめるだけの線になるので、少し内がわを通す
  const c = B.R.shape === 'cyl' ? clampA(B, l, 1) : l,
    a = reach(B, c, { x: -d.x, y: 0, z: -d.z }) - 1.5;
  return { o: add(fl(B, c), d, -a), len: a + reach(B, c, d) - 1.5 };
}
/** 舞台に物を出す(core/scenery.js の raise)。戦いが終わると、まとめて片付く */
export function prop(B, kind, l, o) {
  for (const s of B.props) if (s.over) B.props.delete(s);
  const s = raise(kind, fl(B, l), o);
  B.props.add(s);
  return s;
}
/** いま舞台に立っている、種類 kind の物 */
export const props = (B, kind) => [...B.props].filter(s => s.kind === kind && !s.over);
/** 円の攻撃。o.tag は、範囲といっしょに記録する物。仕様書の表(tools/docs)と、よけられるかの点検が読む */
export const circle = (B, l, r, t, m, o = {}) =>
  hazard(B.f, { k: 'circle', l: fl(B, l), r, ...o.tag }, t, m, {
    kb: 0.8,
    ...o,
    then: s => {
      fx.wave(s.l, r + 0.8, o.fx ?? o.color ?? 'red', 0.4);
      if (o.boom !== 0) {
        fx.burst(o.dust ?? 'smoke', up(s.l, 0.4), o.fx ?? 'gray', 8, r * 0.4);
        if (o.vol !== 0) snd(o.snd ?? 'random.explode', s.l, o.vol ?? 0.6, o.pitch2 ?? 1);
      }
      o.then?.(s);
    },
  });
export const line = (B, l, d, len, w, t, m, o = {}) =>
  hazard(B.f, { k: 'line', l: fl(B, l), d, len, w, ...o.tag }, t, m, {
    kb: 0.8,
    ...o,
    then: s => {
      for (let q = 1; q < len; q += 1.6)
        fx.burst(o.dust ?? 'burst', up(add(s.l, d, q), 0.7), o.fx ?? o.color ?? 'red', 4, w * 0.5);
      if (o.vol !== 0) snd(o.snd ?? 'item.trident.riptide_1', s.l, o.vol ?? 0.8, o.pitch2 ?? 0.8);
      o.then?.(s);
    },
  });
/** 手前から順に当たっていく線。走る物に合わせる。speed は1ティックに進むマス */
export function track(B, o, d, whole, w, t, speed, m, opt = {}) {
  const n = Math.max(1, Math.round(whole / 4)),
    len = whole / n;
  for (let i = 0; i < n; i++)
    line(B, add(o, d, i * len), d, len, w, t + (i * len) / speed, m, {
      ...opt,
      vol: i % 3 ? 0 : (opt.vol ?? 0.5),
      // 仕様書の表では、ひと続きの線として見せる
      tag: { whole, speed, part: i },
    });
}
/** 扇の攻撃。o.at で、かなめの場所をボスから離せる。o.blow は、斬撃の代わりに、扇の中へ散らす粒 */
export const cone = (B, d, r, ang, t, m, o = {}) =>
  hazard(B.f, { k: 'cone', l: fl(B, o.at ?? loc(B)), d, r, ang }, t, m, {
    kb: 1,
    ...o,
    then: s => {
      for (let q = 1.5; q < r; q += o.blow ? 3 : 1.7)
        for (const a of [-0.33, 0, 0.33]) {
          const l = up(add(s.l, rotY(d, a * ang), q), 1);
          if (o.blow) fx.burst(o.blow, l, o.fx ?? 'red', 5, 0.5 + q * 0.09);
          else fx.slash(l, o.fx ?? 'red', 1.2);
        }
      if (o.vol !== 0) snd(o.snd ?? 'item.trident.throw', s.l, o.vol ?? 1, o.pitch2 ?? 0.6);
      o.then?.(s);
    },
  });
export const ring = (B, l, r0, r1, t, m, o = {}) =>
  hazard(B.f, { k: 'ring', l: fl(B, l), r0, r1, ...o.tag }, t, m, {
    kb: 0.6,
    area: q => within(B.D.k, B.i, q, (r1 - r0) / 2),
    ...o,
    then: s => {
      fx.wave(s.l, r1, o.fx ?? 'red', 0.5);
      if (o.vol !== 0) snd(o.snd ?? 'random.explode', s.l, o.vol ?? 0.8, o.pitch2 ?? 0.8);
      o.then?.(s);
    },
  });
export const wave = (B, l, max, m, o = {}) => shock(B.f, fl(B, l), max, o.sp ?? 0.5, m, o);
/** 回る光の筋 */
export const beams = (B, n, turn, warn, life, m, o = {}) => {
  const l = fl(B, loc(B));
  sweep(B.f, l, { n, len: 26, w: 0.5, a0: rnd(360 / n), turn, warn, life }, m, {
    area: q => within(B.D.k, B.i, q, 0.5),
    reach: d => Math.min(26, reach(B, l, d)),
    ...o,
  });
};
/** 弾 */
export const muzzle = B => up(loc(B), B.f.def.box[1] * 0.62);
export function fire(B, d, o = {}) {
  shoot({
    src: B.f,
    pos: o.pos ?? muzzle(B),
    dir: unit(d),
    speed: 0.55,
    life: 46,
    r: 0.35,
    size: 0.35,
    mult: 0.85,
    color: 'red',
    ...o,
  });
}
export function fan(B, t, n, spread, o = {}) {
  const p = o.pos ?? muzzle(B),
    q = up(t.location, 1),
    v = { x: q.x - p.x, y: q.y - p.y, z: q.z - p.z },
    h = Math.hypot(v.x, v.z) || 1;
  for (let i = 0; i < n; i++) {
    const r = rotY({ x: v.x / h, z: v.z / h }, n === 1 ? 0 : (i / (n - 1) - 0.5) * spread);
    fire(B, { x: r.x, y: v.y / h, z: r.z }, o);
  }
}
export function burst(B, n, a0, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * 6.283;
    fire(B, { x: Math.cos(a), y: 0, z: Math.sin(a) }, { ghost: true, ...o, pos: { ...loc(B), y: B.y + 1 } });
  }
}
/** 場所 o から d の向きへ、壁の m マス手前までに進める長さ。いちばん長くて len。h は、しらべる高さ */
const free = (o, d, len, m, h = 1) => {
  const r = dim().getBlockFromRay(up(o, h), d, {
    maxDistance: len + 1.5,
    includePassableBlocks: false,
    includeLiquidBlocks: false,
  });
  return r ? clamp(Math.hypot(r.block.x + 0.5 - o.x, r.block.z + 0.5 - o.z) - m, 0, len) : len;
};
/** 壁の手前まで滑るように移動する */
export function* slide(B, d, len, ticks, each) {
  const o = { ...loc(B) },
    e = clampA(B, add(o, d, free(o, d, len, 2)), 1.6);
  for (let i = 1; i <= ticks; i++) {
    const k = i / ticks,
      l = { x: o.x + (e.x - o.x) * k, y: B.y, z: o.z + (e.z - o.z) * k };
    if (!alive(B.f)) return;
    B.f.e.teleport(l, { rotation: { x: 0, y: yawOf(d) } });
    each?.(l, i);
    yield 1;
  }
}
/** 技の間だけの決まりを、すべて元に戻す。技が途中で止まっても、動かないまま、攻撃の当たらないままにはしない */
export function settle(B) {
  B.quiet = B.apart = B.air = B.f.invul = false;
  for (const f of [B.f, ...crowd(B)]) f.away = false;
  B.tipT = null;
  B.f.mod = 1;
  pose(B, 0);
}
/** 弧を描いて跳び、n ティックで場所 l に降りる。h は、いちばん高い所 */
export function* leap(B, l, n, h = 4) {
  const o = { ...loc(B) },
    e = clampA(B, fl(B, l), 2.5),
    rotation = { x: 0, y: yawOf(dirTo(o, e)) };
  B.air = true;
  for (let i = 1; i <= n; i++) {
    const k = i / n;
    B.f.e.teleport({ x: o.x + (e.x - o.x) * k, y: B.y + 4 * h * k * (1 - k), z: o.z + (e.z - o.z) * k }, { rotation });
    yield 1;
  }
  B.air = false;
}
/** 姿を消す(on)・現す。消えている間は、攻撃が当たらず、なぐりもしない */
export function vanish(B, on) {
  B.f.invul = B.f.away = on;
  pose(B, on ? 4 : 0);
}
/** 引き寄せ(k が0.35のとき)に逆らって走ると、進む速さは、ふだんのこの割合になる。5ティックごとに、いきおいが半分になり、押された分ももどるため */
export const PULLED = 0.66;
/**
 * 場所 l から r マスまでの人を、n ティックの間、引き寄せる。k がマイナスなら押しのける。
 * 0.35なら、立っている人は10ティックで0.6マス流される。逆らって走れば、逃げきれる(tools/check/dodge.mjs が調べる)
 */
export function pull(B, l, r, n, k = 0.35) {
  script(
    (function* () {
      for (let t = 0; t < n; t += 5) {
        for (const p of inA(B)) {
          const q = hd(p.location, l),
            v = dirTo(p.location, l);
          if (q < r && q > 0.7) safe(() => p.applyKnockback({ x: v.x * k, z: v.z * k }, 0));
        }
        yield 5;
      }
    })(),
    () => alive(B.f),
  );
}
/** 消えて、場所 l に現れる。h は、床からの高さ */
export function blink(B, l, c = 'purple', h = 0) {
  const o = loc(B);
  fx.burst('gather', up(o, 1.4), c, 16, 1);
  fx.burst('smoke', up(o, 1), 'gray', 10, 0.8);
  const q = clampA(B, fl(B, l), 2);
  B.f.e.teleport(up(q, h));
  fx.burst('burst', up(q, h + 1.4), c, 18, 0.8);
  snd('mob.endermen.portal', q, 0.8, 0.8);
}
/** 人のいる場所 l を走りぬける、でたらめな向き。壁ぎわでは、壁にそって走る線から逃げられなくなるので、壁へ向かうか、離れる向きにする */
export const through = (B, l) =>
  hd(l, B.A) < B.A.r * 0.55 ? rotY(EAST, rnd(360)) : rotY(dirTo(B.A, l), rnd(-50, 50) + (rnd() < 0.5 ? 180 : 0));
/** 場所 c を、半径 r で囲む n か所。a は、はじめの向き */
export const around = (B, c, r, n, a = rnd(360)) =>
  Array.from({ length: n }, (_, i) => add(fl(B, c), rotY(EAST, a + (i * 360) / n), r));
/** 場所 l が、壁・柱・段にかかるときは、舞台のまん中のほうへ寄せる */
export function clearOf(B, l) {
  const c = fl(B, B.A),
    q = fl(B, clampA(B, l, 2.5)),
    n = hd(q, c);
  if (n < 1) return q;
  const d = dirTo(c, q);
  let len = free(c, d, n, 1.4, 0.6);
  for (const s of B.props) if (s.solid && hd(s.l, add(c, d, len)) < 1.8) len = Math.max(0, len - 2.4);
  return add(c, d, len);
}
/** いま出ている手下 */
export const crowd = B => [...foes.values()].filter(f => f.room === B.D.k && f.ri === B.i && !f.boss && alive(f));
/** 手下を n 体までふやすとき、あと何体か。仲間が1人ふえるごとに、2体ずつ多くする */
export const lack = (B, n) => Math.max(0, Math.min(14, n + 2 * (B.f.n - 1)) - crowd(B).length);
/**
 * 手下を、場所 l に1体出す。d を向いて、床から起き上がる(rise が偽なら、その場に現れる)
 *   大勢を出すので、1〜2発で倒れる体力 hp にして、囲まれる前に切りひらけるようにする
 *   wait … 起き上がってから、動きだすまで  special … ふだんの代わりに持たせる技(systems/ai.js の SPECIAL)
 *   お金と素材は出さない。何度も呼ばせれば、いくらでも稼げてしまうため
 */
export function minion(B, type, l, { d, hp, rise = true, wait = 18, special = null }) {
  const f = spawnFoe(type, fl(B, l), {
      room: B.D.k,
      lv: B.f.lv - 2,
      hpMul: hp,
      expMul: 0.1,
      loot: 0,
      yaw: yawOf(d),
      quiet: true,
    }),
    at = (n, g) => later(n, () => alive(f) && g(f.e));
  f.ri = B.i;
  f.special = special;
  if (!rise) return f;
  // 現れた瞬間には、動きを始められないので、はじめは姿を消しておく
  f.e.setProperty('aster:pose', 4);
  at(2, e => {
    e.setProperty('aster:pose', 0);
    e.triggerEvent('aster:hold');
    e.playAnimation('animation.aster.surface', { blendOutTime: 0.2 });
  });
  at(wait, e => e.triggerEvent('aster:go'));
  return f;
}
export function summon(B, type, n, o = {}) {
  const have = crowd(B).length;
  for (let k = have; k < Math.min(o.max ?? 4, have + n); k++) {
    const l = pick(B.R.spots);
    fx.burst('gather', up(l, 0.8), 'purple', 14, 1);
    later(12, () => {
      if (!alive(B.f)) return;
      const f = spawnFoe(type, l, { room: B.D.k, lv: B.f.lv - 2, hpMul: o.hp ?? 0.7, expMul: 0.4 });
      f.ri = B.i;
    });
  }
}
/** 大技のあとの攻めどき。ひざをつき、受けるダメージがふえる */
export function* tired(B, n, mod = 1.3) {
  hold(B);
  pose(B, 2);
  B.f.mod = mod;
  B.tipT = '今だ! 一気に攻めこめ!';
  yield n;
  B.tipT = null;
  B.f.mod = 1;
  pose(B, 0);
}
/** 大技の前の、大きな知らせ。t は中央の見出し、sub はその下の文 */
export const alarm = (B, t, sub) => {
  probe.alarm?.(t, sub);
  for (const p of inA(B)) banner(p, `§6${t}`, `§e${sub}`, 46, 3, 8);
};
export const say = (B, t) => {
  for (const p of inA(B)) tell(p, `§5${B.f.def.name.replace('・真体', '')}§f「${t}」`);
};
export const clampV = (B, l) => clampA(B, fl(B, l), 3);
/** 燃える床 */
export function pool(B, l, r, life = 90) {
  const g = fl(B, l);
  fx.pool(g, r, 'orange', life / 20);
  script(
    (function* () {
      for (let t = 0; t < life; t += 10) {
        yield 10;
        for (const p of inA(B))
          if (inside({ k: 'circle', l: g, r, h: 1.6 }, p.location)) hurtPlayer(p, B.f, 0.32, { floor: true });
        if (t % 20 === 0) fx.burst('flames', up(g, 0.2), 'orange', 5, r * 0.6);
      }
    })(),
    () => alive(B.f),
  );
}
export {
  shake,
  fx,
  snd,
  hazard,
  shock,
  shoot,
  alive,
  foeR,
  later,
  script,
  rnd,
  irnd,
  pick,
  hd,
  d3,
  dirTo,
  rotY,
  add,
  up,
  safe,
  now,
  players,
  P,
  inside,
  hurtPlayer,
  removeFoe,
  clamp,
};

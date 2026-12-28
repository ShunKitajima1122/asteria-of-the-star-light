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
import { hazard, shock, shoot, sweep, alive, foeR, spawnFoe, foes, inside, hurtPlayer } from '../core/combat.js';
import { P } from '../core/store.js';
import { fx, snd, VOICE } from '../core/fx.js';
import { raise } from '../core/scenery.js';
import { within } from '../systems/place.js';
import { shake } from '../systems/skills.js';
export const EAST = { x: 1, y: 0, z: 0 };
export const loc = B => B.f.e.location;
export const anim = (B, a) => safe(() => B.f.e.playAnimation('animation.aster.' + a, { blendOutTime: 0.2 }));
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
export const spot = (B, r = B.A.r - 2.5, min = 0) => {
  const a = rnd(6.283),
    q = Math.sqrt(rnd((min / r) ** 2, 1)) * r;
  return { x: B.A.x + Math.cos(a) * q, y: B.y, z: B.A.z + Math.sin(a) * q };
};
export const clampA = (B, l, m = 2) => {
  const d = hd(l, B.A),
    r = B.A.r - m;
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
/** 円の攻撃 */
export const circle = (B, l, r, t, m, o = {}) =>
  hazard(B.f, { k: 'circle', l: fl(B, l), r }, t, m, {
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
  hazard(B.f, { k: 'line', l: fl(B, l), d, len, w, ...o.run }, t, m, {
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
      run: { whole, speed, part: i },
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
  hazard(B.f, { k: 'ring', l: fl(B, l), r0, r1 }, t, m, {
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
/** 壁の手前まで滑るように移動する */
export function* slide(B, d, len, ticks, each) {
  const o = { ...loc(B) };
  let L = len;
  const h = dim().getBlockFromRay(up(o, 1), d, {
    maxDistance: len + 1.5,
    includePassableBlocks: false,
    includeLiquidBlocks: false,
  });
  if (h) L = Math.max(0, Math.min(L, Math.hypot(h.block.x + 0.5 - o.x, h.block.z + 0.5 - o.z) - 2));
  const e = clampA(B, add(o, d, L), 1.6);
  for (let i = 1; i <= ticks; i++) {
    const k = i / ticks,
      l = { x: o.x + (e.x - o.x) * k, y: B.y, z: o.z + (e.z - o.z) * k };
    if (!alive(B.f)) return;
    B.f.e.teleport(l, { rotation: { x: 0, y: yawOf(d) } });
    each?.(l, i);
    yield 1;
  }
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
export function summon(B, type, n, o = {}) {
  const have = [...foes.values()].filter(f => f.room === B.D.k && f.ri === B.i && !f.boss && alive(f)).length;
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
  clamp,
};

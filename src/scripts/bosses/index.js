// ボス戦の始まりから終わりまで
import { system } from '@minecraft/server';
import { BOSSES, base } from '../data/enemies.js';
import { spawnFoe, removeFoe, slain, foes, clearShots, alive, foeR } from '../core/combat.js';
import { P } from '../core/store.js';
import { players, now, safe, script, wpick, hd, up, rnd, later, dirTo, yawOf } from '../core/util.js';
import { banner, note, tell } from '../core/screen.js';
import { fx, snd, VOICE } from '../core/fx.js';
import { setLit } from '../systems/entities.js';
import { BOSS } from './moves.js';
import { hold, go, pose, anim, inA, tgt, shake, voice, loc, props, crowd, settle } from './common.js';
import { scorch } from './lava.js';
/**
 * 技 k が、いま使えるか
 *   needs [物, 数, 出す技] … 舞台の物が、この数以上   fill [物, 数] … この数より少ない
 *   many [数, 出す技] … 手下が、この数以上   few … この数以下
 *   cool … 前に使ってからの間(ティック)   late … 戦いが始まってから、使いはじめるまでの間(ティック)
 */
const ready = (B, k, { needs, fill, many, few, cool, late }) =>
  (!needs || props(B, needs[0]).length >= needs[1]) &&
  (!fill || props(B, fill[0]).length < fill[1]) &&
  (!many || crowd(B).length >= many[0]) &&
  (few == null || crowd(B).length <= few) &&
  (!cool || now() >= (B.used.get(k) ?? -cool) + cool) &&
  (!late || now() >= B.began + late);
/** 追憶の戦いのボスのレベル。top は、挑む人の中でいちばん高いレベル。40から先は、人の半分の速さで上がる。
 *  薬で戻る量は決まっているので、人と同じ速さで強くすると、レベルを上げるほど不利になる */
const recalled = top => Math.min(top + 2, Math.floor(22 + top / 2));
/** 追憶の戦いの、レベル l のボスの体力。42から先は、挑む人の攻撃の伸びに合わせて、ゆるやかに増やす(戦いの長さが変わらないように) */
const stout = l => base(Math.min(l, 42)).hp * (1 + 0.03 * Math.max(0, l - 42));
export function startBoss(type, D, i, ps, opt = {}) {
  const R = D.R[i],
    def = BOSSES[type],
    K = BOSS[type],
    top = Math.max(1, ...ps.map(p => P(p).d.lv)),
    lv = opt.rematch ? Math.max(def.lv, recalled(top)) : def.lv,
    mul = lv > def.lv ? (stout(lv) / base(def.lv).hp) * 1.3 : 1;
  const c = type === 'boss_nox2' ? { x: R.x, y: R.boss.y, z: R.z } : R.boss;
  const f = spawnFoe(type, c, {
    room: D.k,
    lv,
    party: Math.max(1, ps.length),
    hpMul: mul,
    yaw: ps[0] ? yawOf(dirTo(c, ps[0].location)) : 0,
    expMul: opt.rematch ? (0.5 * base(Math.max(def.lv, top + 2)).exp) / base(def.lv).exp : 1,
  });
  f.ri = i;
  f.e.nameTag = `§c${def.name} §7Lv${lv}`;
  const B = {
    f,
    D,
    R,
    i,
    type,
    K,
    opt,
    y: c.y,
    A: { x: R.x, z: R.z, y: c.y, r: R.shape === 'cyl' ? R.r : Math.min(R.x1 - R.x0, R.z1 - R.z0) / 2 },
    phase: 0,
    busy: false,
    quiet: false, // 技の間も続く攻撃を、止めておく
    apart: false, // 落ちてくる物を、人から離れた所にだけ落とす(common.js の gapFor)
    solo: false, // 同じ。道具(tools/docs/game.mjs)が、技を1つずつ調べるときに使う
    scene: true,
    last: null,
    lamps: [1, 1, 1, 1],
    began: 0, // 動きはじめた時刻
    used: new Map(), // 技を使った時刻
    props: new Set(), // 技で舞台に出した物(common.js の prop)
    rim: 0, // ふちが溶岩に変わった段数と、その見た目(lava.js)
    brim: [],
    falls: [], // 落ちてくる途中の物(common.js の gapFor)
    bites: [], // 足もとに開いた口(nox.js の bite)
    trail: new Map(), // 人ごとの、少し前からの足どり(common.js の ahead)
    track: type === 'boss_nox2' ? 'final' : 'boss',
  };
  B.lampsOff = () => {
    B.lamps = [0, 0, 0, 0];
    R.lamps?.forEach((l, j) => {
      setLit('dl_' + j, 0);
      fx.burst('smoke', up(l, 1.4), 'gray', 10, 0.3);
      snd('random.fizz', l, 0.7, 0.8);
    });
  };
  B.lampsOn = () => {
    B.lamps = [1, 1, 1, 1];
    R.lamps?.forEach((_, j) => setLit('dl_' + j, 1));
  };
  B.lamp = (j, p) => {
    if (B.lamps[j]) return;
    B.lamps[j] = 1;
    setLit('dl_' + j, 1);
    const l = R.lamps[j];
    fx.beam(l, 'gold', 5, 1, 1);
    fx.burst('rise', up(l, 1), 'gold', 16, 0.6);
    snd('beacon.activate', l, 1, 1.4);
    for (const q of inA(B)) note(q, `§6灯籠 ${B.lamps.filter(v => v).length} / 4`);
  };
  B.tip = () => B.tipT ?? (B.lamps.some(v => !v) ? '四つの灯籠すべてに火をともせ!' : K.tip);
  f.invul = true;
  hold(B);
  const run = (g, gap) => {
    B.busy = true;
    script(
      (function* () {
        try {
          yield* g;
        } finally {
          B.busy = false;
          settle(B);
          f.next = now() + gap;
        }
      })(),
      () => alive(f),
      'boss ' + type,
    );
  };
  script(
    (function* () {
      yield 4;
      anim(B, 'roar');
      voice(B, 1, 0.9);
      shake(c, 0.4, 1);
      for (const p of ps) banner(p, `§c${def.name}`, `§7― ${def.title} ―`, 44);
      fx.wave(c, 8, 'purple', 0.8);
      for (const t of K.intro) {
        for (const p of inA(B)) tell(p, `§5${def.name.replace('・真体', '')}§f「${t}」`);
        yield opt.rematch ? 6 : 34;
      }
      f.invul = false;
      B.scene = false;
      B.began = now();
      if (!K.still) go(B);
      f.next = now() + 24;
    })(),
    () => alive(f),
    'intro',
  );
  const far = new Map(); // 離れた所から攻撃してきた人と、その時刻
  if (K.chase) f.onHit = p => K.chase.when(hd(p.location, f.e.location)) && far.set(p.id, now());
  // 攻撃を当てたときと、相手が薬を使ったときにすること(systems/player.js の consume)
  if (K.fed) f.onHurt = (p, k) => alive(f) && !B.scene && K.fed(B, p, k);
  if (K.sip) B.sip = p => alive(f) && !f.invul && !B.quiet && !B.scene && K.sip(B, p);
  const id = system.runInterval(
    () =>
      safe(() => {
        if (!alive(f)) return;
        f.last = f.e.location;
        const l = f.last;
        const home = B.home ?? c; // 歩かないボスの、いまの居場所
        if (!B.air && (hd(l, B.A) > B.A.r + 1.5 || l.y < B.y - 3 || l.y > B.y + 5 || (K.still && hd(l, home) > 0.6)))
          f.e.teleport(home);
        if (B.scene) return;
        for (const p of inA(B)) B.trail.set(p.id, [...(B.trail.get(p.id) ?? []), { ...p.location }].slice(-3));
        scorch(B);
        // 立てた柱に引っかかって動けなくならないよう、歩いてぶつかったら、砕いて進む
        if (!B.busy) for (const s of B.props) if (s.solid && hd(l, s.l) < f.def.box[0] / 2 + 1) s.shatter();
        // 離れた所から攻撃してきた人には、技の間も撃ち返す
        if (K.chase && !B.quiet && !f.invul && now() >= (B.chaseAt ?? 0)) {
          const q = inA(B).filter(p => now() - far.get(p.id) < 60);
          if (q.length) B.chaseAt = now() + K.chase.every(B);
          for (const p of q) K.chase.run(B, p);
        }
        // 技の間も、休みなく続く攻撃
        if (K.always && !B.quiet && !B.solo && now() >= (B.alwaysAt ?? 0)) {
          const n = K.always.every(B);
          B.alwaysAt = now() + (n || 10);
          if (n) K.always.run(B);
        }
        if (B.busy) return;
        if (B.phase < K.phases.length && foeR(f) <= K.phases[B.phase].at) {
          const p = K.phases[B.phase++];
          run(p.run(B), 20);
          return;
        }
        if (now() < f.next) return;
        const t = tgt(B);
        if (!t) {
          f.next = now() + 10;
          return;
        }
        const d = hd(t.location, l);
        const o = Object.entries(B.K.moves)
          .filter(([k, m]) => k !== B.last && m.when(d, B) && ready(B, k, m))
          .map(([k, m]) => [k, m.w]);
        if (!o.length) {
          f.next = now() + 10;
          return;
        }
        const k = wpick(o);
        B.last = k;
        B.used.set(k, now());
        run(B.K.moves[k].run(B), K.gap[Math.min(B.phase, K.gap.length - 1)]);
      }, 'bossloop'),
    2,
  );
  B.stop = () => {
    system.clearRun(id);
    clearShots();
    for (const s of B.props) s.remove();
    if (foes.has(f.id)) removeFoe(f);
  };
  f.onZero = () => {
    system.clearRun(id);
    B.scene = true;
    clearShots();
    for (const s of B.props) s.drop();
    for (const x of [...foes.values()]) if (x.room === D.k && x.ri === i && x !== f) removeFoe(x);
    hold(B);
    pose(B, 2);
    const l = { ...f.e.location };
    for (const p of inA(B)) P(p).invul = now() + 200;
    script(
      (function* () {
        voice(B, 1, 0.7);
        shake(l, 0.5, 1.4);
        for (let k = 0; k < 14; k++) {
          fx.burst(
            'sparks',
            { x: l.x + rnd(-1.6, 1.6), y: l.y + rnd(0.4, f.def.box[1]), z: l.z + rnd(-1.6, 1.6) },
            k % 2 ? 'gold' : 'purple',
            10,
            0.5,
          );
          if (k % 3 === 0) snd('random.explode', l, 0.5, 1 + k * 0.05);
          yield 4;
        }
        if (type === 'boss_nox') {
          fx.wave(l, 16, 'purple', 1.2);
          fx.beam(l, 'purple', 16, 3, 1.6);
          snd('mob.wither.spawn', l, 0.8, 0.8);
          removeFoe(f);
          yield 30;
          const q = inA(B);
          D.boss = startBoss('boss_nox2', D, i, q.length ? q : ps, opt);
          return;
        }
        fx.wave(l, 14, 'gold', 1);
        fx.beam(l, 'gold', 12, 2, 1.6);
        snd('random.totem', l, 0.8, 0.9);
        f.dead = true;
        slain(f, l);
        foes.delete(f.id);
        if (f.e.isValid) f.e.remove();
        D.boss = null;
        opt.down?.(f, { x: B.A.x, y: B.y, z: B.A.z }, B);
      })(),
      () => true,
      'bossdown',
    );
  };
  return B;
}

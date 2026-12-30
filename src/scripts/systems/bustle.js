// 街のにぎわい: 時の知らせ、仕事の音、街灯の点け消し、楽士の歌、鶏、店の呼び鈴、約束の剣
import MD from '../data/mapdata.js';
import { NPCS } from '../data/npcs.js';
import { PHASES, POSE, BEAT, SNAP, TEND, FLAME } from '../data/life.js';
import { SONG, STUCK } from '../data/chats.js';
import { P, WD } from '../core/store.js';
import { players, d3, hd, now, later, rnd, irnd, yawOf, clamp, loaded, up } from '../core/util.js';
import { pop2 } from '../core/screen.js';
import { residents } from '../core/where.js';
import { fx, snd } from '../core/fx.js';
import { pages, session } from '../core/ui.js';
import { define, undefine, has, entOf, DV } from './entities.js';
import { evtPhase, shutAll, KEEP } from './life.js';
import { ring } from './dialogue.js';
import { say } from './chatter.js';
import { happened, flame, flames } from './town.js';

// ---- 時の知らせ ----
/** 拍子木の打ち方。区切りごとの [間(ティック)…] */
const CLAPS = [[0, 9], [0], [0, 9, 18], [0, 24]],
  CLAP_TEXT = ['カン、カン……', 'カン……', 'カン、カン、カン……', 'カン……カン……'];
const inTown = p => hd(p.location, MD.townCenter) < 62 && p.location.y > 60;
/** 画面の側に、一振りの始まりを知らせる。音は、これが届く次のティックより後に鳴らす */
const signal = n => {
  n.beat = n.beat ? 0 : 1;
  entOf(n.sid)?.setProperty('aster:beat', n.beat);
};
/** 住人が、着いた所でそのしぐさをしているなら、その人を返す */
const doing = (id, act) => {
  const n = residents.get(id);
  return n?.act === act && !n.path && !n.stay ? n : null;
};
/** 拍子木を1回打つ。テオが話しこんでいるときも、はじめの知らせだけは鳴らす */
function clap(first) {
  const n = doing('teo', 'clap');
  if (n) signal(n);
  if (n || first) later(1 + SNAP.clap, () => snd('note.hat', up(MD.spots.plaza_call, 1), 3, 0.75));
}
evtPhase.push(ph => {
  shutAll();
  const ps = players().filter(p => P(p).d.cls && !P(p).scene && inTown(p)),
    // 夜が明けたあとの朝は、拍子木の代わりに、ヨハンが鐘を鳴らす
    bell = ph === 0 && WD().dawn;
  if (!ps.length) return;
  if (!bell) for (let k = 0; k < 3; k++) for (const t of CLAPS[ph]) later(6 + k * 50 + t, () => clap(!k));
  // 鐘の知らせは、はじめの音が空から降ってくるときに出す
  later(bell ? BEAT.ring + FALL : 1, () => {
    const t = !bell ? CLAP_TEXT[ph] + '  ' : doing('oldman', 'ring') ? 'ゴーン……  ' : '';
    for (const p of ps) if (p.isValid) pop2(p, `§7${t}§e${PHASES[ph].name}`);
  });
});

// ---- 仕事の音 ----
/** しぐさ → [間(ティック), 音, 大きさ, 高さ, 粒, 粒の色] */
const SOUNDS = {
  hammer: [BEAT.hammer, 'random.anvil_use', 0.22, 1.35, 'sparks', 'gold'],
  sweep: [BEAT.sweep, 'brush.generic', 0.35, 0.9],
  read: [190, 'item.book.page_turn', 0.5, 1],
  write: [90, 'block.cartography_table.use', 0.12, 1.6],
  stir: [44, 'bubble.pop', 0.35, 0.8, 'smoke', 'white'],
  knead: [30, 'dig.cloth', 0.22, 0.8],
  eat: [110, 'random.eat', 0.14, 1],
  drink: [170, 'random.drink', 0.16, 1],
  ring: [BEAT.ring, 'block.bell.hit', 1.8, 0.72],
  polish: [29, 'use.cloth', 0.18, 1.5],
  hoe: [BEAT.hoe, 'dig.gravel', 0.3, 0.8],
  pick: [70, 'block.sweet_berry_bush.pick', 0.3, 1.1],
  pour: [60, 'bucket.empty_water', 0.16, 1.4],
  reach: [36, 'use.cloth', 0.2, 1.2],
  wash: [27, 'random.swim', 0.16, 1.4],
  hang: [54, 'step.cloth', 0.35, 0.9],
  mend: [60, 'leashknot.place', 0.12, 1.5],
  draw: [48, 'brush.generic', 0.16, 1.5],
  spar: [BEAT.spar, 'use.wood', 0.35, 0.8],
  play: [90, 'use.wood', 0.14, 1.4],
  aim: [69, 'random.bow', 0.25, 1.1],
  poke: [40, 'fire.fire', 0.5, 1, 'sparks', 'orange'],
  carry: [140, 'block.barrel.open', 0.12, 1],
  work: [60, 'use.wood', 0.14, 1.2],
  grind: [64, 'block.grindstone.use', 0.18, 1.1, 'sparks', 'white'],
  board: [150, 'use.wood', 0.25, 1.7],
  sow: [30, 'step.grass', 0.3, 1.2],
  fish: [260, 'random.splash', 0.12, 1.2],
  warm: [90, 'fire.fire', 0.3, 0.9],
  chop: [BEAT.chop, 'dig.wood', 0.5, 0.9],
};
const HEAR = 16, // 音が聞こえる距離
  LEAD = 26, // 動きの拍をそろえ始める距離。音が聞こえるころには、もうそろっている
  TOWN = 80, // 鐘の音が届く距離
  PEAL = 8, // 朝の鐘のうち、街じゅうに届く始めの数
  FALL = 12; // 綱を引いてから、鐘楼の上で鐘が鳴るまで
function works(T) {
  for (const n of residents.values()) {
    const s = SOUNDS[n.act],
      bell = n.act === 'ring';
    if (!s || n.far > (bell ? TOWN : LEAD) || n.path || n.stay || n.up || n.pose === POSE.sleep) continue;
    if (n.chat > T && !KEEP.has(n.act)) continue;
    const [gap, id, vol, pitch, dust, color] = s;
    if (n.hand !== n.act || T - n.busy > 4) {
      // 手を動かし始めた人は、まず振り上げる
      if (BEAT[n.act]) signal(n);
      n.noise = T + Math.round(gap * (BEAT[n.act] ? 1 : rnd(0.2, 0.8)));
      n.hand = n.act;
      n.rung = 0;
    }
    n.busy = T;
    if (T < n.noise) continue;
    // 同じ仕事の人どうしの音が、そろわないようにする
    n.noise = T + Math.round(gap * (gap > 60 ? rnd(0.7, 1.4) : 1));
    signal(n);
    if (bell) {
      // 朝が来るまで、鐘は鳴らさない。鳴り始めと、そのあとのときどきは、街じゅうに届く
      const wide = n.rung < PEAL || n.rung % 12 < 3;
      n.rung++;
      if (WD().dawn) later(1 + FALL, () => snd(id, MD.bell, wide ? 6 : vol, pitch));
      continue;
    }
    if (n.far > HEAR) continue;
    later(1 + (SNAP[n.act] ?? 0), () => snd(id, up(n.loc, 1), vol, pitch * rnd(0.96, 1.04)));
    if (dust) {
      const a = (n.yaw * Math.PI) / 180;
      fx.burst(
        dust,
        { x: n.loc.x - Math.sin(a) * 0.9, y: n.loc.y + 1.1, z: n.loc.z + Math.cos(a) * 0.9 },
        color,
        3,
        0.15,
      );
    }
  }
}

// ---- 街灯 ----
/** 夜が明けたあと、テオが手をのばした街灯の火は、朝なら消え、午後なら灯る。遠くで回っている間も、火の様子は変わっていく */
function lamps() {
  const n = doing('teo', 'reach');
  if (!n || !WD().dawn || n.left > TEND * 20 - FLAME) return;
  const lit = happened('pm');
  if (!flame(n.spot, lit) || n.far > 48) return;
  snd(lit ? 'fire.ignite' : 'extinguish.candle', up(n.loc, 3), 0.6, lit ? 1.3 : 0.9);
  for (const l of flames(n.spot))
    fx.burst(lit ? 'sparks' : 'smoke', { x: l.x + 0.5, y: l.y + 0.4, z: l.z + 0.5 }, lit ? 'orange' : 'white', 3, 0.12);
}

// ---- 楽士リュカの歌 ----
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** [高さ, 拍] の並び。音の素材は F#3 を高さ1とする */
const TUNE = SONG.map(([text, notes]) => ({
  text,
  notes: notes.split(' ').map(x => {
    const [, k, s, o, b] = /^([A-G])(#?)(\d)(?::([\d.]+))?$/.exec(x);
    return [2 ** ((12 * (+o + 1) + SEMI[k] + (s ? 1 : 0) - 54) / 12), +(b ?? 1)];
  }),
}));
const TEMPO = 12; // 1拍のティック
/** いま弾いている所 { v:節, i:音, at:次の音の時刻, quiet:次に弾き始める時刻 } */
const lute = { v: -1, i: 0, at: 0, quiet: 0 };
/** いま歌える節の数 */
export const verses = () => (WD().dawn ? SONG.length : 1 + Object.keys(WD().lights).length);
function sing(T) {
  const n = residents.get('luca');
  if (!n || n.far > 26 || n.path || n.stay || n.act !== 'strum' || n.chat > T) {
    lute.v = -1;
    return;
  }
  if (lute.v < 0) {
    if (T < lute.quiet) return;
    Object.assign(lute, { v: 0, i: 0, at: T });
  }
  if (T < lute.at) return;
  const V = TUNE[lute.v],
    // 食堂では、食べている人に合わせて、歌わずに速く弾く
    inn = n.spot?.startsWith('inn'),
    full = lute.v >= verses();
  if (full || !V) {
    // 最後の節まで歌えるようになったら、もうこまらない
    const lost = STUCK[verses() - 1];
    if (lost && !inn) say('luca', lost, 60);
    lute.v = -1;
    lute.quiet = T + irnd(220, 420);
    return;
  }
  if (!lute.i && !inn) say('luca', V.text, 8 * TEMPO - 4);
  const [pitch, beats] = V.notes[lute.i],
    low = lute.i % 4 === 0;
  signal(n);
  later(1 + SNAP.strum, () => {
    snd('note.guitar', up(n.loc, 1), 0.7, pitch);
    // 拍の頭には、低い音をそえる
    if (low) snd('note.guitar', up(n.loc, 1), 0.35, pitch / 2);
  });
  lute.at = T + Math.round(beats * (inn ? 7 : TEMPO));
  if (++lute.i >= V.notes.length) {
    lute.i = 0;
    lute.v++;
  }
}

// ---- 鶏 ----
const hens = MD.hens.slice(0, 3).map((l, i) => ({
  sid: 'hen_' + i,
  loc: { x: l.x, y: l.y, z: l.z },
  to: l,
  yaw: 0,
  wait: 20 + i * 30,
}));
function peck(T) {
  for (const h of hens) {
    const e = entOf(h.sid);
    if (!e || !players().some(p => d3(p.location, h.loc) < 24)) continue;
    if (h.wait > 0) {
      if (--h.wait === 0) h.to = MD.hens[irnd(0, MD.hens.length - 1)];
      else if (h.wait % 40 === 0 && Math.random() < 0.25) snd('mob.chicken.say', h.loc, 0.25, rnd(0.9, 1.15));
      continue;
    }
    const q = { x: h.to.x - h.loc.x, z: h.to.z - h.loc.z },
      d = Math.hypot(q.x, q.z);
    if (d < 0.08) {
      h.wait = irnd(50, 170);
      e.clearVelocity();
      e.setProperty('aster:pose', POSE.stand);
      continue;
    }
    const k = Math.min(1, 0.05 / d);
    h.loc.x += q.x * k;
    h.loc.z += q.z * k;
    const c = e.location,
      far = { x: h.loc.x - c.x, y: h.loc.y - c.y, z: h.loc.z - c.z },
      turn = ((((yawOf(q) - h.yaw) % 360) + 540) % 360) - 180;
    h.yaw += clamp(turn, -24, 24);
    if (Math.hypot(far.x, far.y, far.z) > 1) e.teleport(h.loc, { rotation: { x: 0, y: h.yaw } });
    else {
      e.clearVelocity();
      e.applyImpulse(far);
      e.setRotation({ x: 0, y: h.yaw });
    }
    if (T % 20 === 0) e.setProperty('aster:pose', POSE.walk);
  }
}

// ---- トモリ。近くの人のほうを向く ----
function tomori() {
  const e = entOf('n_tomori');
  if (!e) return;
  const p = players()
    .map(q => /** @type {[any, number]} */ ([q, d3(q.location, e.location)]))
    .sort((a, b) => a[1] - b[1])[0];
  if (!p || p[1] > 14 || p[1] < 0.4) return;
  const y = e.getRotation().y,
    q = p[0].location,
    turn = ((((yawOf({ x: q.x - e.location.x, z: q.z - e.location.z }) - y) % 360) + 540) % 360) - 180;
  if (Math.abs(turn) > 4) e.setRotation({ x: 0, y: y + clamp(turn, -30, 30) });
}

// ---- 置く物 ----
/** ゼフィルの剣は、長老がその言葉を受けとったあとに現れる */
function keepSword() {
  const on = happened('sword');
  if (on === has('sword')) return;
  if (!on) return undefine('sword');
  define({
    sid: 'sword',
    type: 'device',
    v: DV.sword,
    loc: MD.sword,
    yaw: MD.sword.yaw,
    use: p =>
      session(p, () =>
        pages(p, 'ゼフィルの剣', [
          '朝日の当たる所に、古い剣が眠っている。\n根もとには、だれかが花を供えていた。',
          '長い年月を経て、刃はところどころ欠けている。\n柄には、今もはっきりと文字が残っている。',
          '§e「星灯よ、永遠なれ」§r',
        ]),
      ),
  });
}
export function initBustle() {
  for (const [id, l] of Object.entries(MD.bells))
    define({
      sid: 'b_' + id,
      type: 'device',
      v: DV.bell,
      loc: l,
      yaw: l.yaw,
      use: p => ring(p, id, l),
    });
  for (const h of hens)
    define({
      sid: h.sid,
      type: 'npc',
      v: NPCS.hen.v,
      loc: h.loc,
      name: '',
      live: true,
      use: () => snd('mob.chicken.say', h.loc, 0.5, rnd(1, 1.3)),
    });
}
export function tickBustle() {
  const T = now();
  sing(T);
  peck(T);
  if (T % 5 === 0) tomori();
  if (T % 2 === 0) works(T);
  if (T % 2 === 0) lamps();
  if (T % 40 === 0) keepSword();
}

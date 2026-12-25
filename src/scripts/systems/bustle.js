// 街のにぎわい: 時の知らせ、仕事の音、楽士の歌、鶏、店の呼び鈴、約束の剣
import MD from '../data/mapdata.js';
import { NPCS } from '../data/npcs.js';
import { PHASES, POSE } from '../data/life.js';
import { SONG, STUCK } from '../data/chats.js';
import { P, WD } from '../core/store.js';
import { players, d3, hd, now, later, rnd, irnd, yawOf, clamp, loaded, up } from '../core/util.js';
import { pop2 } from '../core/screen.js';
import { residents } from '../core/where.js';
import { fx, snd } from '../core/fx.js';
import { pages, session } from '../core/ui.js';
import { define, undefine, has, entOf, DV } from './entities.js';
import { evtPhase, shutAll } from './life.js';
import { ring } from './dialogue.js';
import { say } from './chatter.js';
import { happened } from './town.js';

// ---- 時の知らせ ----
/** 拍子木の打ち方。区切りごとの [間(ティック)…] */
const CLAPS = [[0, 9], [0], [0, 9, 18], [0, 24]],
  CLAP_TEXT = ['カン、カン……', 'カン……', 'カン、カン、カン……', 'カン……カン……'];
const inTown = p => hd(p.location, MD.townCenter) < 62 && p.location.y > 60;
evtPhase.push(ph => {
  shutAll();
  const ps = players().filter(p => P(p).d.cls && !P(p).scene && inTown(p)),
    // 夜が明けたあとの朝は、拍子木より先に鐘が鳴る
    bell = ph === 0 && WD().dawn;
  if (!ps.length) return;
  if (bell) for (let k = 0; k < 4; k++) later(20 + k * 46, () => snd('block.bell.hit', MD.bell, 6, 0.72));
  else for (const t of CLAPS[ph]) later(4 + t, () => snd('note.hat', up(MD.spots.plaza_call, 1), 3, 0.75));
  for (const p of ps) pop2(p, `§7${bell ? 'ゴーン……' : CLAP_TEXT[ph]}  §e${PHASES[ph].name}`);
});

// ---- 仕事の音 ----
/** しぐさ → [間(ティック), 音, 大きさ, 高さ, 粒, 粒の色]。人が16マス以内にいるときだけ鳴らす */
const SOUNDS = {
  hammer: [22, 'random.anvil_use', 0.22, 1.35, 'sparks', 'gold'],
  sweep: [28, 'brush.generic', 0.35, 0.9],
  read: [190, 'item.book.page_turn', 0.5, 1],
  write: [90, 'block.cartography_table.use', 0.12, 1.6],
  stir: [44, 'bubble.pop', 0.35, 0.8, 'smoke', 'white'],
  knead: [30, 'dig.cloth', 0.22, 0.8],
  eat: [170, 'random.eat', 0.14, 1],
  drink: [230, 'random.drink', 0.16, 1],
  ring: [42, 'block.bell.hit', 4, 0.72],
  polish: [29, 'use.cloth', 0.18, 1.5],
  hoe: [34, 'dig.gravel', 0.3, 0.8],
  pick: [70, 'block.sweet_berry_bush.pick', 0.3, 1.1],
  pour: [60, 'bucket.empty_water', 0.16, 1.4],
  reach: [36, 'use.cloth', 0.2, 1.2],
  wash: [27, 'random.swim', 0.16, 1.4],
  hang: [54, 'step.cloth', 0.35, 0.9],
  mend: [60, 'leashknot.place', 0.12, 1.5],
  draw: [48, 'brush.generic', 0.16, 1.5],
  spar: [28, 'use.wood', 0.35, 0.8],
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
  chop: [44, 'dig.wood', 0.5, 0.9],
};
function works(T, ps) {
  for (const n of residents.values()) {
    if (n.far > 16 || n.path || n.stay || n.up || n.pose === POSE.sleep) continue;
    const s = SOUNDS[n.act];
    if (!s || T < (n.noise ?? 0) || n.chat > T) continue;
    const [gap, id, vol, pitch, dust, color] = s;
    // 同じ仕事の人どうしの音が、そろわないようにする
    n.noise = T + Math.round(gap * (gap > 60 ? rnd(0.7, 1.4) : 1));
    if (n.act === 'ring' && !WD().dawn) continue; // 朝が来るまで、鐘は鳴らさない
    if (ps.length) snd(id, up(n.loc, 1), vol, pitch * rnd(0.96, 1.04));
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
const BEAT = 12;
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
  if (!lute.i && !inn) say('luca', V.text, 8 * BEAT - 4);
  const [pitch, beats] = V.notes[lute.i];
  snd('note.guitar', up(n.loc, 1), 0.7, pitch);
  // 拍の頭には、低い音をそえる
  if (lute.i % 4 === 0) snd('note.guitar', up(n.loc, 1), 0.35, pitch / 2);
  lute.at = T + Math.round(beats * (inn ? 7 : BEAT));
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
          '柄に、小さな文字が刻んである。\n§e「灯は、ふたりで守るもの」§r',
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
  if (T % 2 === 0) works(T, players());
  if (T % 40 === 0) keepSword();
}

// 住人の姿勢としぐさ
//   角度の向き: x のマイナスで腕が前へ上がる。y のプラスで、その人の右を向く。z のプラスで、右腕が外へ開く(本体の弓やおじぎの動きと同じ)
//   姿勢(aster:pose)としぐさ(aster:act)は、0〜1の重みをかけて足し合わせる。切りかわるときは、重みがなめらかに変わる(SETUP)
import { NPCS, ROBED, SIZE } from './people.mjs';
import { HANDS, LONG } from './hands.mjs';
import { ACT, HOLD, POSE, BOTH, BEAT, SNAP } from '../../src/scripts/data/life.js';

const N = s => `q.property('aster:${s}')`,
  any = (s, l) => (l.length ? l.map(i => `${N(s)} == ${i}`).join(' || ') : '0'),
  who = l => l.map(n => NPCS.indexOf(n)),
  /** 人ごとの値を選ぶ式 */
  pick = (table, other) =>
    Object.entries(table).reduceRight(
      (rest, [n, v]) => `${N('v')} == ${NPCS.indexOf(n)} ? ${v} : (${rest})`,
      String(other),
    );
export const SCALE = pick(SIZE, 1);
/** はじめに1度だけ */
export const INIT = ['v.p = 0;', 'v.q = 0;', 'v.a = 0;', 'v.w = 0;', 'v.look = 0;', 'v.u = 0;', 'v.n = 0;'];
/**
 * 毎回の下ごしらえ。
 *   v.t 時刻(となりの人と動きがそろわないようにずらす)  v.k 背の高さ  v.r すその長い服か  v.g 歩く足の速さ
 *   v.p いま見せている姿勢  v.q その重み  v.a いま見せているしぐさ  v.w その重み  v.look 顔の向き
 *   v.u 一振りが始まってからの時間  v.n 何度めの一振りか(0と1の入れかわり)
 *   v.b 両手で物を持っているか  v.l 長い物を持っているか  v.h くわを持っているか
 */
export const SETUP = [
  'v.s = math.min(q.delta_time, 0.1);',
  `v.t = q.life_time + ${N('v')} * 1.7;`,
  `v.u = v.n == ${N('beat')} ? v.u + v.s : 0;`,
  `v.n = ${N('beat')};`,
  `v.k = ${SCALE};`,
  `v.r = ${any('v', ROBED)};`,
  `v.g = ${pick({ elder: 330, oldman: 330, kid: 640, mei: 560 }, 450)};`,
  `v.b = ${any(
    'hold',
    BOTH.map(k => HOLD[k]),
  )};`,
  `v.l = ${any(
    'hold',
    LONG.map(k => HOLD[k]),
  )};`,
  `v.h = ${N('hold')} == ${HOLD.hoe};`,
  `v.q = v.p == ${N('pose')} ? math.min(1, v.q + v.s * 5) : math.max(0, v.q - v.s * 6);`,
  `v.p = v.q <= 0 ? ${N('pose')} : v.p;`,
  `v.w = v.a == ${N('act')} ? math.min(1, v.w + v.s * 4) : math.max(0, v.w - v.s * 5);`,
  `v.a = v.w <= 0 ? ${N('act')} : v.a;`,
  `v.look = v.look + (${N('look')} * 18 - v.look) * math.min(1, v.s * 7);`,
];

const A = {},
  PLAY = [];
/** 動きを1つ作る。when はその動きの重みの式 */
const make = (id, when, bones) => {
  A['animation.aster.' + id] = {
    loop: true,
    bones: Object.fromEntries(Object.entries(bones).map(([b, v]) => [b, Array.isArray(v) ? { rotation: v } : v])),
  };
  PLAY.push(when ? { [id]: when } : id);
};
const S = (a, b, sp, ph = 0) => `${a} + math.sin(v.t * ${sp}${ph ? ` + ${ph}` : ''}) * ${b}`,
  /** ふだんは0で、sp の速さでくり返し、少しの間だけ1になる。k が大きいほど長い */
  now = (sp, k) => `math.clamp(math.sin(v.t * ${sp}) * 4 - ${4 - k * 4}, 0, 1)`,
  beat = sp => `math.abs(math.sin(v.t * ${sp}))`;
// 音の出るしぐさ。一振りの始まりは、サーバーが aster:beat で知らせる。
// 画面の側の時計は人によってちがうので、v.t で動かすと、振り上げたときに音が鳴ってしまう
// ・休みなくくり返すしぐさ(BEAT): 始まりの瞬間に音が鳴る。遠くて知らせが来ない間も、飛ばずに続く式にする
const half = k => `v.u * ${+(3600 / BEAT[k]).toFixed(3)}`,
  /** 振り上げた高さ。音の鳴るときに0、その間に1 */
  lift = k => `math.abs(math.sin(${half(k)}))`,
  /** 音の鳴るたびに、左右が入れかわる */
  turn = '(v.n * 2 - 1)',
  /** ・ときどきするしぐさ(SNAP): 始まってから音の鳴るときまでに1になり、stay 秒とどまって、back 秒でもとへ戻る */
  once = (k, stay, back) => {
    const t = SNAP[k] / 20,
      n = x => +x.toFixed(3);
    return `(math.clamp(v.u * ${n(1 / t)}, 0, 1) - math.clamp((v.u - ${n(t + stay)}) * ${n(1 / back)}, 0, 1))`;
  };
const pose = (id, bones, more = '') => make('p_' + id, `v.p == ${POSE[id]}${more} ? v.q : 0`, bones),
  act = (id, bones) => {
    if (!ACT[id]) throw new Error('しぐさの表にない ' + id);
    make('a_' + id, `v.a == ${ACT[id]} ? v.w : 0`, bones);
  };

// ---- いつも ----
make('regard', 'v.p != 3', { head: [0, 'v.look', 0] });
make('blink', '', {
  lids: { scale: [1, `v.p == 3 || math.mod(v.t, 4.3) < 0.14 || math.mod(v.t, 11.7) < 0.12 ? 1 : 0`, 1] },
});
make('breathe', '', {
  body: {
    scale: ['1 + math.sin(v.t * 90) * 0.004', '1 + math.sin(v.t * 90) * 0.008', '1 + math.sin(v.t * 90) * 0.012'],
  },
  arm_r: [S(0, 1.6, 70), 0, S(2, 1.2, 60)],
  arm_l: [S(0, -1.6, 70), 0, S(-2, -1.2, 60)],
});
// トモリの羽
make('flutter', '', { wing_r: [0, S(0, 24, 900), 0], wing_l: [0, S(0, -24, 900), 0] });
// ---- 姿勢 ----
const step = 'math.sin(v.t * v.g)';
pose('walk', {
  root: { position: [0, `-1.3 * math.abs(${step})`, 0] },
  body: [2, `${step} * 4`, `${step} * 1.2`],
  head: [0, `${step} * -4`, 0],
  leg_r: [`${step} * 30`, 0, 0],
  leg_l: [`${step} * -30`, 0, 0],
  skirt: [`${step} * 5`, 0, 0],
  foot_r: [`${step} * 13`, 0, 0],
  foot_l: [`${step} * -13`, 0, 0],
  arm_r: [`${step} * -26 * (1 - v.b) * (1 - v.l * 0.8)`, 0, 1],
  arm_l: [`${step} * 26 * (1 - v.b)`, 0, -1],
});
pose('sit', {
  root: { position: [0, '8 / v.k - 10 + v.r * 0.6', 0] },
  leg_r: [-84, 7, 0],
  leg_l: [-84, -7, 0],
  skirt: [-82, 0, 0],
});
// 仰向け。頭は、体の向きと反対の側になる
pose('sleep', {
  root: { rotation: [-90, 0, 0], position: [0, '9 / v.k + 2', '16 / v.k - 32'] },
  body: { scale: [1, 1, '1 + math.sin(v.t * 60) * 0.05'] },
  head: [6, 'math.sin(v.t * 4) * 14', 0],
  hat: { scale: [0, 0, 0] },
  // すその長い服が、毛布から出ないようにする
  skirt: { scale: [0.8, 0.9, 0.5] },
});
pose('kneel', {
  root: { position: [0, 'v.r ? -6 : -9', 0] },
  body: [10, 0, 0],
  leg_r: [82, 0, 0],
  leg_l: [82, 0, 0],
  // かごを地面に置き、持ち手に手をかける
  arm_r: ['v.l ? -40 : 0', 0, 0],
  grip: { rotation: ['v.l ? 20 : 0', 0, 0], position: [0, 'v.l ? (v.r ? 4 : 7) : 0', 0] },
});
pose('climb', {
  body: [6, 0, 0],
  head: [-24, 0, 0],
  arm_r: [S(-142, 24, 300), 0, 0],
  arm_l: [S(-142, -24, 300), 0, 0],
  leg_r: [S(-34, -26, 300), 0, 0],
  leg_l: [S(-34, 26, 300), 0, 0],
});
/** 座っていて何もしていない間は、手をひざに置く */
make('lap', `v.p == ${POSE.sit} ? v.q * (v.a == 0 ? v.w : 1 - v.w) * (1 - v.b) : 0`, {
  arm_r: [-30, -6, 0],
  arm_l: [-30, 6, 0],
});
/** 両手で持つ物は、体の前でかかえる */
make('bring', `v.b ? (v.a == 0 || v.a == ${ACT.carry} ? v.w : 1 - v.w) : 0`, {
  arm_r: [-54, -4, 0],
  arm_l: [-54, 4, 0],
});
/** 耕していないくわは、立てて持つ */
make('shoulder', `v.h ? (v.a == ${ACT.hoe} ? 1 - v.w : 1) : 0`, { grip: [172, 0, -12], arm_r: [-16, 0, 6] });

// ---- しぐさ ----
act('hammer', {
  arm_r: [`-52 - 92 * ${lift('hammer')}`, -6, 0],
  arm_l: [-46, 18, 0],
  body: [`12 - 8 * ${lift('hammer')}`, 0, 0],
  head: [`14 - 6 * ${lift('hammer')}`, 0, 0],
});
// ほうきは、音の鳴るときに端で折り返す
const swish = `${turn} * math.cos(${half('sweep')})`;
act('sweep', {
  arm_r: [-62, `-24 + ${swish} * 16`, 0],
  arm_l: [-44, `20 + ${swish} * 16`, 0],
  tool: [-6, `${swish} * 24`, `-16 + ${swish} * 8`],
  body: [8, `${swish} * 10`, 0],
  head: [16, 0, 0],
});
act('read', { arm_r: [-56, -12, 0], arm_l: [-56, 12, 0], body: [4, 0, 0], head: [24, S(0, 7, 24), 0] });
act('write', {
  arm_r: [S(-50, 2, 520), S(-16, 7, 95), 0],
  arm_l: [-44, 24, 0],
  body: [8, 0, 0],
  head: [`26 - 30 * ${now(41, 0.5)}`, 0, 0],
  grip: [`-14 * ${now(41, 0.5)}`, 0, 0],
});
act('stir', {
  arm_r: ['-60 + math.cos(v.t * 210) * 7', S(-12, 12, 210), 0],
  arm_l: [-20, 10, -4],
  body: [8, 0, 0],
  head: [22, 0, 0],
});
act('knead', {
  arm_r: [S(-50, 10, 240), -12, 0],
  arm_l: [S(-50, 10, 240, 60), 12, 0],
  body: [S(14, 5, 240, 200), 0, 0],
  head: [16, 0, 0],
});
const bite = once('eat', 0.7, 0.4);
act('eat', {
  arm_r: [`-40 - 54 * ${bite}`, `-8 - 20 * ${bite}`, 0],
  arm_l: [-42, 16, 0],
  head: [`16 - 8 * ${bite}`, 0, 0],
  body: [4, 0, 0],
});
const sip = once('drink', 1.2, 0.6);
act('drink', {
  arm_r: [`-38 - 62 * ${sip}`, `-6 - 22 * ${sip}`, 0],
  grip: [`38 + 24 * ${sip}`, 0, 0],
  arm_l: [-32, 14, 0],
  head: [`4 - 12 * ${sip}`, S(0, 6, 17), 0],
});
act('talk', {
  arm_r: [`-24 + math.sin(v.t * 150) * 12 - 18 * ${now(47, 0.8)}`, S(-8, 10, 110), 6],
  arm_l: [`-14 + math.sin(v.t * 130 + 80) * 9 - 16 * ${now(33, 0.7)}`, S(8, 8, 90, 40), -5],
  head: [S(2, 5, 170), S(0, 5, 60), S(0, 4, 90)],
  body: [S(1, 2, 85), 0, 0],
});
act('think', {
  arm_r: [-100, -42, 0],
  arm_l: [-56, 46, 0],
  head: [S(10, 3, 34), S(-6, 6, 21), 6],
});
act('gaze', { arm_r: [14, 0, 2], arm_l: [14, 0, -2], head: [S(-24, 4, 20), S(0, 12, 14), 0], body: [-3, 0, 0] });
// 左手をかざす。右手には、やりや双眼鏡を持てる
act('peer', { arm_l: [-134, 32, 0], head: [-4, S(0, 20, 23), 0], body: [2, S(0, 10, 23), 0] });
act('pray', { arm_r: [-66, -30, 0], arm_l: [-66, 30, 0], head: [26, 0, 0], body: [S(8, 2, 30), 0, 0] });
act('guard', { arm_r: [-16, 0, 9], grip: [16, 0, -9], arm_l: [4, 0, -3], head: [0, S(0, 9, 19), 0] });
const knock = once('clap', 0.05, 0.2);
act('clap', {
  arm_r: [-66, `2 - 34 * ${knock}`, 0],
  arm_l: [-66, `-2 + 34 * ${knock}`, 0],
  head: [-6, 0, 0],
});
// 綱を引ききったときが1
const pull = `math.cos(${half('ring')} * 2)`;
act('ring', {
  arm_r: [`-128 + ${pull} * 34`, -12, 0],
  arm_l: [`-120 + ${pull} * 34`, 12, 0],
  body: [`6 - ${pull} * 8`, 0, 0],
  head: [`-14 - ${pull} * 8`, 0, 0],
});
act('polish', {
  arm_r: [S(-104, 10, 250), '-14 + math.cos(v.t * 250) * 16', 0],
  arm_l: [-54, 10, 0],
  head: [-8, S(0, 4, 250), 0],
});
act('hoe', {
  arm_r: [`-46 - 88 * ${lift('hoe')}`, -14, 0],
  arm_l: [`-54 - 80 * ${lift('hoe')}`, 18, 0],
  body: [`24 - 22 * ${lift('hoe')}`, 0, 0],
  head: [`12 - 6 * ${lift('hoe')}`, 0, 0],
});
act('pick', {
  arm_r: [-22, 0, 4],
  grip: [22, 0, 0],
  arm_l: [S(-62, 16, 85), 10, 0],
  body: [S(24, 5, 85, 180), 0, 0],
  head: [14, 0, 0],
});
act('pour', {
  arm_r: [-58, -8, 0],
  grip: [S(84, 6, 60), 0, 0],
  arm_l: [-16, 8, 0],
  body: [6, 0, 0],
  head: [20, 0, 0],
});
act('reach', {
  arm_r: [S(-160, 6, 130), -4, 0],
  grip: [S(172, 12, 130), 0, 0],
  arm_l: [8, 0, -4],
  body: [-4, 0, 0],
  head: [-26, 0, 0],
});
act('wash', {
  arm_r: [S(-46, 14, 260), -10, 0],
  arm_l: [S(-46, -14, 260), 10, 0],
  body: [S(24, 3, 260), 0, 0],
  head: [8, 0, 0],
});
act('hang', {
  arm_r: [S(-150, 7, 110), -4, 0],
  grip: [150, 0, 0],
  arm_l: [S(-146, 7, 110, 90), 6, 0],
  head: [-18, 0, 0],
});
act('mend', {
  arm_r: ['-60 + math.cos(v.t * 120) * 9', S(-28, 12, 120), 0],
  arm_l: [-56, 26, 0],
  body: [6, 0, 0],
  head: [24, 0, 0],
});
act('draw', {
  arm_r: [S(-80, 12, 75), S(-10, 16, 130), 0],
  arm_l: [-24, 8, 0],
  head: [`8 - 10 * ${now(31, 0.8)}`, `18 * ${now(31, 0.8)}`, 0],
});
act('play', {
  root: { position: [0, `v.p == 2 ? 0 : 2.6 * ${beat(260)}`, 0] },
  arm_r: [S(-84, 44, 240), S(-6, 26, 170), 0],
  arm_l: [S(-22, -26, 240), 0, -14],
  body: [2, 'v.p == 2 ? 0 : math.sin(v.t * 170) * 12', 0],
  leg_r: ['v.p == 2 ? 0 : math.sin(v.t * 260) * 14', 0, 0],
  leg_l: ['v.p == 2 ? 0 : math.sin(v.t * 260) * -14', 0, 0],
});
const swerve = `${turn} * math.sin(${half('spar')})`;
act('spar', {
  arm_r: [`-52 - 90 * ${lift('spar')}`, `-10 + ${swerve} * 34`, 0],
  arm_l: [-42, 30, 0],
  body: [`12 - 10 * ${lift('spar')}`, `${swerve} * 14`, 0],
  leg_r: [16, 0, 0],
  leg_l: [-18, 0, 0],
  root: { position: [0, -0.6, `1.2 * ${lift('spar')}`] },
});
// ゆっくり引きしぼり、少しねらって、放つ
const drawn = `(math.clamp(v.u * 1.2, 0, 1) - math.clamp((v.u - ${SNAP.aim / 20}) * 12, 0, 1))`;
act('aim', {
  arm_l: [-90, -6, 0],
  arm_r: [-88, `-30 + 22 * ${drawn}`, 0],
  head: [0, 6, 0],
});
// 弦をはじくたびに、手が上と下へ入れかわる。音のない間は、手も止まっている
const pluck = `${turn} * (math.clamp(v.u * ${20 / SNAP.strum}, 0, 1) * 2 - 1)`;
act('strum', {
  arm_r: [`-44 + ${pluck} * 9`, `-22 + ${pluck} * 3`, 0],
  arm_l: [-62, S(-20, 5, 60), 0],
  body: [2, 0, S(0, 2.4, 100)],
  head: [S(4, 4, 200), 12, S(-4, 4, 100)],
});
act('fish', {
  arm_r: [`-22 + math.sin(v.t * 36) * 3 - 14 * ${now(13, 0.25)}`, 0, 0],
  arm_l: [-34, 26, 0],
  line: [26, 0, 0],
  body: [4, 0, 0],
  head: [12, 0, 0],
});
act('poke', { arm_r: [S(-58, 7, 95), -6, 0], arm_l: [-20, 6, 0], body: [14, 0, 0], head: [10, 0, 0] });
act('carry', { head: [S(4, 3, 50), 0, 0] });
act('grind', {
  arm_r: [S(-56, 3, 460), -18, 0],
  arm_l: [S(-54, 3, 460), 24, 0],
  grip: [46, 0, 0],
  body: [S(12, 1, 460), 0, 0],
  head: [18, 0, 0],
});
const place = once('board', 0.4, 0.5);
act('board', {
  arm_r: [`-34 - 26 * ${place}`, `-8 - 8 * ${place}`, 0],
  arm_l: [-84, 42, 0],
  body: [10, 0, 0],
  head: [S(14, 3, 25), S(2, 5, 18), -6],
});
// やりなどを持っている間は、右手はそのままにして、左手だけをのばす
act('stretch', {
  arm_r: ['v.l ? -16 : -96 - 76 * math.sin(v.t * 55)', 0, 'v.l ? 9 : 12'],
  grip: ['v.l ? 16 : 0', 0, 'v.l ? -9 : 0'],
  arm_l: ['-96 - 76 * math.sin(v.t * 55)', 0, -12],
  body: ['-4 - 7 * math.sin(v.t * 55)', 0, S(0, 5, 27)],
  head: ['-6 - 9 * math.sin(v.t * 55)', 0, 0],
});
act('work', {
  arm_r: [S(-52, 9, 150), -10, 0],
  arm_l: [S(-52, 9, 150, 120), 10, 0],
  body: [8, 0, 0],
  head: [20, 0, 0],
});
act('sow', {
  arm_r: [S(-52, 12, 120, 90), S(4, 34, 120), 0],
  head: [14, S(0, 8, 120), 0],
  body: [6, S(0, 6, 120), 0],
});
act('warm', { arm_r: [S(-62, 3, 45), -6, 0], arm_l: [S(-62, 3, 45, 40), 6, 0], body: [10, 0, 0], head: [10, 0, 0] });
// 割れた薪をながめてから、ゆっくり振りかぶり、少しためて、一息に落とす。刃は、目の前の1マスの高さの台で止まる
const cycle = BEAT.chop / 20,
  raise = `math.clamp(math.mod(v.u, ${cycle}) * 1.1 - 0.65, 0, 1) - math.clamp(math.mod(v.u, ${cycle}) * 9 - ${+(cycle * 9 - 1).toFixed(3)}, 0, 1)`;
act('chop', {
  arm_r: [`-98 - 60 * (${raise})`, -16, 0],
  arm_l: [`-100 - 58 * (${raise})`, 20, 0],
  body: [`18 - 24 * (${raise})`, 0, 0],
  head: [`14 - 8 * (${raise})`, 0, 0],
});
act('pet', { arm_r: [S(-46, 9, 70), 14, 0], arm_l: [-28, 6, 0], head: [16, 14, 0], body: [4, 4, 0] });

// ---- 猫と鶏 ----
const cat = `${N('v')} == ${who(['cat'])[0]}`,
  hen = `${N('v')} == ${who(['hen'])[0]}`;
make('cat', cat, {
  cat_head: [0, 'v.look', 0],
  cat_tail: [S(-34, 5, 60), S(0, 14, 80), 0],
  cat_tail2: [S(-20, 6, 60, 40), S(0, 18, 80, -50), 0],
  cat_lids: { scale: [1, 'v.p == 3 || math.mod(v.t, 5.1) < 0.2 ? 1 : 0', 1] },
});
make('cat_walk', `${cat} && v.p == 1 ? v.q : 0`, {
  cat_leg0: ['math.sin(v.t * 620) * 30', 0, 0],
  cat_leg1: ['math.sin(v.t * 620) * -30', 0, 0],
  cat_leg2: ['math.sin(v.t * 620) * -30', 0, 0],
  cat_leg3: ['math.sin(v.t * 620) * 30', 0, 0],
  cat_body: { position: [0, `0.4 * ${beat(620)}`, 0] },
});
// おすわり: 腰を落として、前足で体を支える
make('cat_sit', `${cat} && v.p == 2 ? v.q : 0`, {
  cat_body: { rotation: [-38, 0, 0], position: [0, -3.4, 0] },
  cat_head: [38, 0, 0],
  cat_tail: [70, 24, 0],
  cat_leg0: { position: [0, 0, 1.6] },
  cat_leg1: { position: [0, 0, 1.6] },
  cat_leg2: { rotation: [-70, 0, 0], position: [0, -3.4, 0.4] },
  cat_leg3: { rotation: [-70, 0, 0], position: [0, -3.4, 0.4] },
});
// 丸くなって眠る
make('cat_sleep', `${cat} && v.p == 3 ? v.q : 0`, {
  cat_body: { position: [0, -3.8, 0], scale: ['1 + math.sin(v.t * 70) * 0.03', '1 + math.sin(v.t * 70) * 0.04', 1] },
  cat_head: { rotation: [14, 52, 0], position: [0, -1.6, 2] },
  cat_tail: [34, 78, 0],
  cat_tail2: [20, 70, 0],
  cat_leg0: { rotation: [-80, 0, 0], position: [0, -4, 0] },
  cat_leg1: { rotation: [-80, 0, 0], position: [0, -4, 0] },
  cat_leg2: { rotation: [80, 0, 0], position: [0, -4, 0] },
  cat_leg3: { rotation: [80, 0, 0], position: [0, -4, 0] },
});
make('hen', hen, {
  hen_head: [`v.p == 1 ? 0 : 74 * ${now(31, 1.1)} + math.sin(v.t * 500) * 6 * ${now(31, 1.1)}`, S(0, 16, 47), 0],
  hen_body: [`v.p == 1 ? 0 : 20 * ${now(31, 1.1)}`, 0, 0],
  hen_wing_r: [0, 0, `6 + 10 * ${now(19, 0.3)}`],
  hen_wing_l: [0, 0, `-6 - 10 * ${now(19, 0.3)}`],
});
make('hen_walk', `${hen} && v.p == 1 ? v.q : 0`, {
  hen_leg_r: ['math.sin(v.t * 760) * 34', 0, 0],
  hen_leg_l: ['math.sin(v.t * 760) * -34', 0, 0],
  hen_head: { position: [0, 0, 'math.sin(v.t * 760) * -0.8'] },
});

export const GESTURES = { format_version: '1.8.0', animations: A };
/** 住人の見た目の定義に入れる、動かす順の一覧 */
export const ANIMATE = PLAY;
export { HANDS };

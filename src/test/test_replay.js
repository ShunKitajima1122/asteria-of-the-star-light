// 試験用の記録だけをサーバーログへ送る。ワールドの保存データは使わない。
import { add, now, hd } from './core/util.js';
import { alive, foes, foeR, probe, flying } from './core/combat.js';
import { P } from './core/store.js';
import { hpR, S } from './core/stats.js';
import { ears, fx } from './core/fx.js';

const round = n => Math.round(n * 100) / 100;
const pos = l => [round(l.x), round(l.y), round(l.z)];
function actor(e) {
  const r = e.getRotation();
  return [...pos(e.location), Math.round(r.y), Math.round(r.x)];
}
let write;
export function action(...a) {
  write?.(...a);
}

export function recordBattle(p, k, room, mode, center, log) {
  const d = P(p).d,
    start = now(),
    previous = ears.on;
  const ids = new Map();
  function id(e) {
    if (!ids.has(e.id)) ids.set(e.id, ids.size);
    return ids.get(e.id);
  }
  const emit = args => {
    const text = JSON.stringify(args);
    // 火口で足場が増えたときも、サーバーの1行の上限にかからないようにする。
    for (let i = 0; i < text.length; i += 900)
      log(i + 900 < text.length ? 'REPLAY+' : 'REPLAY', text.slice(i, i + 900));
  };
  // 夜の牙や回転する光は判定の形と別に床を光らせる。実際に描いた円を同じ色・時刻ごとにまとめる。
  const { tele, rune, pool, wave, beam, fall } = fx;
  let dots;
  function flush() {
    if (dots) emit(dots);
    dots = undefined;
  }
  write = (...args) => {
    flush();
    emit([now() - start, ...args]);
  };
  write('start', {
    marks: true,
    k,
    room,
    mode,
    cls: d.cls,
    level: d.lv,
    gear: [d.wT, d.wP, d.aT, d.aP],
    maxMp: S(p).maxMp,
  });
  fx.tele = (l, r, ticks, c = 'red') => {
    tele(l, r, ticks, c);
    const t = now() - start;
    if (!dots || dots[0] !== t || dots[2] !== ticks || dots[3] !== c) {
      flush();
      dots = [t, 'dots', ticks, c, []];
    }
    dots[4].push([...pos(l), round(r)]);
  };
  for (const kind of ['rune', 'pool', 'wave', 'beam', 'fall']) {
    const draw = fx[kind];
    fx[kind] = (l, ...a) => {
      draw(l, ...a);
      if (hd(l, center) > 45 || Math.abs(l.y - center.y) > 12) return;
      const column = kind === 'beam' || kind === 'fall';
      const life = column ? (a[3] ?? 0.8) : (a[2] ?? (kind === 'rune' ? 1 : 0.5));
      write(
        'effect',
        Math.round(life * 20),
        kind,
        pos(l),
        ...(column ? [a[0], a[1] ?? 6, a[2] ?? 0.8] : [a[1] ?? 'white', a[0]]),
      );
    };
  }
  probe.alarm = (title, sub) => write('alarm', 57, title, sub);
  ears.on = (sound, l, v) => {
    previous?.(sound, l, v);
    if (l && hd(l, center) < 45 && v > 0) write('sound', sound, pos(l), round(v));
  };
  probe.motion = name => write('motion', name);
  return {
    sample(b) {
      if (!b || !p.isValid) return;
      const f = b.f,
        live = alive(f);
      const mobs = [];
      for (const q of foes.values()) {
        if (q !== f && alive(q) && hd(q.e.location, center) < 36)
          mobs.push([id(q.e), q.type, ...actor(q.e), q.e.getProperty('aster:pose') ?? 0]);
      }
      const props = [];
      for (const s of b.props ?? []) {
        const e = s.e;
        if (!s.over && e?.isValid)
          props.push([
            id(e),
            e.getProperty('aster:v'),
            ...pos(s.l),
            Math.round(s.yaw),
            e.getProperty('aster:len'),
            e.getProperty('aster:size'),
            e.getProperty('aster:wait'),
          ]);
      }
      const shots = flying()
        .filter(s => hd(s.pos, center) < 36)
        .slice(0, 80)
        .map(s => [...pos(s.pos), s.color, ...pos(add({ x: 0, y: 0, z: 0 }, s.dir, s.speed)), s.size, s.ghost ? 1 : 0]);
      write(
        'frame',
        actor(p),
        live ? actor(f.e) : [...pos(f.last ?? center), 0, 0],
        Math.round(hpR(p) * 1000),
        Math.round(foeR(f) * 1000),
        Math.round(d.mp),
        P(p).B?.pot ?? 0,
        b.type,
        live ? f.e.getProperty('aster:pose') : 0,
        b.phase,
        mobs,
        props,
        shots,
        b.lamps ?? [],
      );
    },
    close(won) {
      write('end', won);
      Object.assign(fx, { tele, rune, pool, wave, beam, fall });
      probe.alarm = null;
      write = undefined;
      ears.on = previous;
      probe.motion = null;
    },
  };
}

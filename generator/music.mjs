// BGMの作曲と合成(すべてオリジナル): npm run music → assets/music/*.ogg
// 楽器はその場で計算して鳴らす。録音素材・既存曲は使っていない。変換にffmpegが必要
// 1曲だけ書き出して聴くときは npm run music -- town のように名前を付ける。最後に、名前なしで全曲を書き出しておく
import fs from 'fs';
import path from 'path';
import { createHash } from 'crypto';
import { spawnSync } from 'child_process';
import { Worker, isMainThread, workerData, parentPort } from 'worker_threads';
import { fileURLToPath } from 'url';
const SR = 44100,
  TAU = Math.PI * 2,
  NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pc = s => (NOTE[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0) + 12) % 12;
const midi = s => {
  const m = /^([A-G][#b]?)(\d)$/.exec(s);
  if (!m) throw new Error('音名: ' + s);
  return 12 * (+m[2] + 1) + NOTE[m[1][0]] + (m[1][1] === '#' ? 1 : m[1][1] === 'b' ? -1 : 0);
};
const hz = m => 440 * 2 ** ((m - 69) / 12);
let rs = 1;
const rnd = () => {
  rs = (rs * 1664525 + 1013904223) >>> 0;
  return rs / 4294967296;
};
const nz = () => rnd() * 2 - 1;

// ---------------- 楽器(モノラルの波形を返す) ----------------
const buf = s => new Float32Array(Math.max(1, Math.ceil(s * SR)));
const env = (t, d, a, r) => (t < a ? t / a : t < d ? 1 : Math.max(0, 1 - (t - d) / r));
class LP {
  constructor() {
    this.a = 0;
    this.b = 0;
  }
  run(x, fc) {
    const k = 1 - Math.exp((-TAU * Math.min(fc, 16000)) / SR);
    this.a += k * (x - this.a);
    this.b += k * (this.a - this.b);
    return this.b;
  }
}
class BP {
  constructor(f, q) {
    const w = (TAU * f) / SR,
      al = Math.sin(w) / (2 * q),
      a0 = 1 + al;
    this.b0 = al / a0;
    this.a1 = (-2 * Math.cos(w)) / a0;
    this.a2 = (1 - al) / a0;
    this.x1 = this.x2 = this.y1 = this.y2 = 0;
  }
  run(x) {
    const y = this.b0 * (x - this.x2) - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}
const saw = () => {
  let p = rnd();
  return dt => {
    p += dt;
    if (p >= 1) p -= 1;
    let v = 2 * p - 1;
    if (p < dt) {
      const t = p / dt;
      v -= t + t - t * t - 1;
    } else if (p > 1 - dt) {
      const t = (p - 1) / dt;
      v -= t * t + t + t + 1;
    }
    return v;
  };
};
const I = {
  /** 弦をはじく音 */
  pluck(f, d, { bright = 0.5, t60 = 2.6, ring = 1.4 } = {}) {
    const o = buf(d + ring),
      P = SR / f - 0.5,
      L = Math.floor(P),
      fr = P - L,
      C = (1 - fr) / (1 + fr),
      r = new Float32Array(L),
      g = 10 ** (-3 / (f * t60 * Math.min(1.5, 330 / f + 0.35)));
    let lp = 0;
    for (let i = 0; i < L; i++) {
      lp += (nz() - lp) * (0.15 + bright * 0.8);
      r[i] = lp;
    }
    const pk = Math.floor(L * 0.18);
    const e = r.slice();
    for (let i = 0; i < L; i++) r[i] = e[i] - 0.75 * e[(i + L - pk) % L];
    let i = 0,
      x1 = 0,
      y1 = 0,
      z = 0;
    const S = 0.5 + (1 - bright) * 0.2;
    for (let n = 0; n < o.length; n++) {
      const x = r[i];
      const v = ((1 - S) * x + S * z) * g;
      z = x;
      const y = C * v + x1 - C * y1;
      x1 = v;
      y1 = y;
      r[i] = y;
      i = (i + 1) % L;
      const t = n / SR;
      o[n] = x * (t > d + ring * 0.3 ? Math.max(0, 1 - (t - d - ring * 0.3) / (ring * 0.7)) : 1) * 1.5;
    }
    return o;
  },
  flute(f, d, { vib = 0.0045 } = {}) {
    const o = buf(d + 0.16),
      b = new BP(Math.min(9000, f * 2.4), 1.2);
    let p = rnd();
    for (let n = 0; n < o.length; n++) {
      const t = n / SR,
        e = env(t, d, 0.055, 0.15),
        v = 1 + vib * Math.sin(TAU * 5.1 * t) * Math.min(1, Math.max(0, (t - 0.18) * 3)) - 0.012 * Math.exp(-t * 40);
      p += (f * v) / SR;
      const a = TAU * p;
      o[n] =
        e *
        (Math.sin(a) +
          0.34 * Math.sin(2 * a) * e +
          0.13 * Math.sin(3 * a) * e +
          0.04 * Math.sin(4 * a) +
          b.run(nz()) * (0.22 + 0.5 * Math.exp(-t * 22))) *
        0.62;
    }
    return o;
  },
  strings(f, d, { a = 0.16, r = 0.34, cut = 2100, n: N = 4 } = {}) {
    const o = buf(d + r),
      s = Array.from({ length: N }, (_, i) => ({
        s: saw(),
        k: 2 ** (((i - (N - 1) / 2) * 5.5) / 1200),
        v: 4.6 + rnd() * 1.2,
        ph: rnd() * 6,
      })),
      l = new LP();
    for (let n = 0; n < o.length; n++) {
      const t = n / SR;
      let x = 0;
      for (const q of s) x += q.s((f * q.k * (1 + 0.0022 * Math.sin(TAU * q.v * t + q.ph))) / SR);
      o[n] = l.run(x / N, cut * (0.55 + 0.45 * env(t, d, a * 1.5, r)) + f * 0.6) * env(t, d, a, r) * 1.15;
    }
    return o;
  },
  stac(f, d, { cut = 2600 } = {}) {
    const o = buf(Math.min(d, 0.22) + 0.12),
      s = [saw(), saw(), saw()],
      l = new LP();
    for (let n = 0; n < o.length; n++) {
      const t = n / SR;
      l.run((s[0]((f * 1.003) / SR) + s[1]((f * 0.997) / SR) + s[2](f / SR)) / 3, cut * (0.35 + Math.exp(-t * 14)) + f);
      o[n] = l.b * env(t, Math.min(d, 0.2), 0.008, 0.12) * Math.exp(-t * 6) * 1.5;
    }
    return o;
  },
  brass(f, d, { cut = 2400, a = 0.05 } = {}) {
    const o = buf(d + 0.18),
      s = [saw(), saw(), saw()],
      l = new LP();
    for (let n = 0; n < o.length; n++) {
      const t = n / SR,
        e = env(t, d, a, 0.16),
        v = 1 + 0.003 * Math.sin(TAU * 5 * t) * Math.min(1, Math.max(0, t - 0.3) * 2) - 0.02 * Math.exp(-t * 34);
      const x = (s[0]((f * v * 1.0025) / SR) + s[1]((f * v * 0.9975) / SR) + s[2]((f * v) / SR)) / 3;
      o[n] = l.run(x, 260 + cut * e * e * (0.72 + 0.28 * Math.exp(-t * 5)) + f * 0.5) * e * 1.25;
    }
    return o;
  },
  choir(f, d, { a = 0.28, r = 0.5 } = {}) {
    const o = buf(d + r),
      s = [0, 1, 2, 3].map(i => ({ s: saw(), k: 2 ** (((i - 1.5) * 8) / 1200), v: 4.4 + rnd() * 1.4, ph: rnd() * 6 })),
      F = [
        [620, 6, 1],
        [1040, 8, 0.6],
        [2500, 9, 0.22],
        [3300, 9, 0.1],
      ].map(([q, w, g]) => [new BP(q, w), g]);
    for (let n = 0; n < o.length; n++) {
      const t = n / SR;
      let x = 0;
      for (const q of s) x += q.s((f * q.k * (1 + 0.005 * Math.sin(TAU * q.v * t + q.ph))) / SR);
      let y = 0;
      for (const [b, g] of F) y += b.run(x) * g;
      o[n] = (y * 1.5 + x * 0.02) * env(t, d, a, r) * 0.8;
    }
    return o;
  },
  bell(f, d, { ratio = 3.5, ix = 2.2, t60 = 2.8 } = {}) {
    const o = buf(Math.min(4, t60));
    for (let n = 0; n < o.length; n++) {
      const t = n / SR,
        e = Math.exp((-6.9 * t) / t60) * Math.min(1, t * 700);
      o[n] =
        e *
        (Math.sin(TAU * f * t + ix * Math.exp(-t * 5) * Math.sin(TAU * f * ratio * t)) +
          0.3 * Math.sin(TAU * f * 2.001 * t) * Math.exp(-t * 3)) *
        0.6 *
        Math.min(1, (o.length - n) / 2000);
    }
    return o;
  },
  box(f, d) {
    return I.bell(f, d, { ratio: 4, ix: 1.1, t60: 1.7 });
  },
  piano(f, d) {
    const o = buf(d + 0.5),
      B = 0.00035,
      N = Math.min(12, Math.floor(9000 / f));
    const T = 5.5 * Math.min(1.4, (220 / f) ** 0.55);
    const h = [];
    for (let k = 1; k <= N; k++)
      h.push([
        k * Math.sqrt(1 + B * k * k),
        (1 / k ** 1.25) * (k % 7 === 0 ? 0.3 : 1),
        6.9 / (T / (1 + 0.32 * (k - 1))),
      ]);
    for (let n = 0; n < o.length; n++) {
      const t = n / SR;
      let x = 0;
      for (const [q, g, dc] of h) x += g * Math.sin(TAU * f * q * t) * Math.exp(-dc * t);
      o[n] =
        (x + nz() * 0.12 * Math.exp(-t * 160)) *
        Math.min(1, t * 500) *
        (t > d ? Math.max(0, 1 - (t - d) / 0.5) : 1) *
        0.55;
    }
    return o;
  },
  bass(f, d) {
    const o = buf(d + 0.08);
    for (let n = 0; n < o.length; n++) {
      const t = n / SR,
        a = TAU * f * t;
      o[n] =
        Math.tanh(
          (Math.sin(a) + 0.42 * Math.sin(2 * a) * Math.exp(-t * 3) + 0.2 * Math.sin(3 * a) * Math.exp(-t * 6)) * 1.2,
        ) *
        env(t, d, 0.008, 0.08) *
        (0.55 + 0.45 * Math.exp(-t * 3)) *
        0.8;
    }
    return o;
  },
  organ(f, d, { a = 0.03 } = {}) {
    const o = buf(d + 0.12),
      H = [
        [0.5, 0.35],
        [1, 1],
        [2, 0.55],
        [3, 0.3],
        [4, 0.32],
        [6, 0.1],
        [8, 0.12],
      ];
    for (let n = 0; n < o.length; n++) {
      const t = n / SR;
      let x = 0;
      for (const [k, g] of H) x += g * Math.sin(TAU * f * k * t * (1 + 0.0006 * Math.sin(TAU * 5.7 * t)));
      o[n] = x * env(t, d, a, 0.12) * 0.34;
    }
    return o;
  },
  drone(f, d) {
    const o = buf(d + 1.5),
      s = [saw(), saw()],
      l = new LP();
    for (let n = 0; n < o.length; n++) {
      const t = n / SR;
      o[n] =
        (l.run((s[0]((f * 1.002) / SR) + s[1]((f * 0.998) / SR)) / 2, 180 + 90 * Math.sin(TAU * 0.11 * t)) * 1.6 +
          0.5 * Math.sin(TAU * f * t)) *
        env(t, d, 1.4, 1.5) *
        0.8;
    }
    return o;
  },
  timp(f, d) {
    const o = buf(1.6);
    for (let n = 0; n < o.length; n++) {
      const t = n / SR;
      o[n] =
        (Math.sin(TAU * f * t) +
          0.5 * Math.sin(TAU * f * 1.504 * t) * Math.exp(-t * 3) +
          0.3 * Math.sin(TAU * f * 1.99 * t) * Math.exp(-t * 5) +
          nz() * 0.35 * Math.exp(-t * 60)) *
        Math.exp(-t * 3) *
        Math.min(1, (o.length - n) / 3000) *
        0.9;
    }
    return o;
  },
};
const D = {
  O() {
    const o = buf(0.7);
    let p = 0,
      l = 0;
    for (let n = 0; n < o.length; n++) {
      const t = n / SR;
      p += (62 * (1 + 1.3 * Math.exp(-t * 34))) / SR;
      l += (nz() - l) * 0.12;
      o[n] =
        (Math.sin(TAU * p) * Math.exp(-t * 6.5) + l * 1.3 * Math.exp(-t * 34)) * Math.min(1, (o.length - n) / 2000);
    }
    return o;
  },
  o() {
    const o = buf(0.4);
    let p = 0,
      l = 0;
    for (let n = 0; n < o.length; n++) {
      const t = n / SR;
      p += (108 * (1 + 0.7 * Math.exp(-t * 40))) / SR;
      l += (nz() - l) * 0.2;
      o[n] =
        (Math.sin(TAU * p) * Math.exp(-t * 12) + l * Math.exp(-t * 50)) * 0.62 * Math.min(1, (o.length - n) / 1500);
    }
    return o;
  },
  s() {
    const o = buf(0.25),
      b = new BP(1900, 0.8);
    for (let n = 0; n < o.length; n++) {
      const t = n / SR;
      o[n] = b.run(nz()) * 1.3 * Math.exp(-t * 20) + Math.sin(TAU * 185 * t) * 0.4 * Math.exp(-t * 30);
    }
    return o;
  },
  h() {
    const o = buf(0.09);
    let q = 0;
    for (let n = 0; n < o.length; n++) {
      const t = n / SR,
        x = nz();
      o[n] = (x - q) * 0.36 * Math.exp(-t * 55) * Math.min(1, t * 400);
      q = x;
    }
    return o;
  },
  t() {
    const o = buf(0.3),
      b = new BP(6800, 3),
      c = new BP(9200, 4);
    for (let n = 0; n < o.length; n++) {
      const t = n / SR,
        x = nz();
      o[n] = (b.run(x) + c.run(x)) * 1.1 * Math.exp(-t * 17);
    }
    return o;
  },
  C() {
    const o = buf(2.4);
    let q = 0;
    const b = new BP(5200, 0.6);
    for (let n = 0; n < o.length; n++) {
      const t = n / SR;
      o[n] = b.run(nz()) * 0.9 * Math.exp(-t * 2.1) * Math.min(1, t * 300) * Math.min(1, (o.length - n) / 4000);
    }
    return o;
  },
  w() {
    const o = buf(2.2),
      b = new BP(4200, 0.5);
    for (let n = 0; n < o.length; n++) {
      const t = n / SR;
      o[n] = b.run(nz()) * 0.7 * (t / 2) ** 2.4 * (t > 2 ? Math.max(0, 1 - (t - 2) / 0.2) : 1);
    }
    return o;
  },
};

// ---------------- 響き・まとめ ----------------
function reverb(sL, sR, room, damp) {
  const n = sL.length,
    out = [new Float32Array(n), new Float32Array(n)];
  [sL, sR].forEach((s, ch) => {
    const sp = ch * 23,
      cb = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map(l => ({ b: new Float32Array(l + sp), i: 0, f: 0 })),
      ap = [556, 441, 341, 225].map(l => ({ b: new Float32Array(l + sp), i: 0 }));
    const o = out[ch];
    for (let pass = 0; pass < 2; pass++)
      for (let k = pass ? 0 : Math.max(0, n - SR * 5); k < n; k++) {
        const x = s[k] * 0.03;
        let y = 0;
        for (const c of cb) {
          const v = c.b[c.i];
          c.f = v * (1 - damp) + c.f * damp;
          c.b[c.i] = x + c.f * room;
          if (++c.i === c.b.length) c.i = 0;
          y += v;
        }
        for (const a of ap) {
          const v = a.b[a.i];
          a.b[a.i] = y + v * 0.5;
          y = v - y;
          if (++a.i === a.b.length) a.i = 0;
        }
        if (pass) o[k] = y;
      }
  });
  return out;
}
class Song {
  constructor({ bpm, bpb = 4, chords, room = 0.84, damp = 0.32, wet = 1 }) {
    this.bpm = bpm;
    this.bpb = bpb;
    this.ch = chords
      .trim()
      .split(/[\s|]+/)
      .map(parse);
    this.bars = this.ch.length;
    this.sp = 60 / bpm;
    this.n = Math.round(this.bars * bpb * this.sp * SR);
    this.d = [new Float32Array(this.n), new Float32Array(this.n)];
    this.s = [new Float32Array(this.n), new Float32Array(this.n)];
    this.room = room;
    this.damp = damp;
    this.wet = wet;
    this.warn = [];
  }
  /** 曲の終わりをこえた余韻は頭へ回し、つなぎ目なく繰り返せるようにする */
  add(w, beat, { v = 0.5, pan = 0, send = 0.3, wide = 0 } = {}) {
    let i0 = Math.round((beat * this.sp + (rnd() - 0.5) * 0.006) * SR);
    i0 = ((i0 % this.n) + this.n) % this.n;
    const a = ((pan + 1) * Math.PI) / 4,
      l = Math.cos(a) * v * 1.2,
      r = Math.sin(a) * v * 1.2,
      dl = Math.round(wide * SR);
    const [L, R] = this.d,
      [SL, SR2] = this.s;
    for (let k = 0; k < w.length; k++) {
      let i = i0 + k;
      while (i >= this.n) i -= this.n;
      const x = w[k],
        y = dl ? (k >= dl ? w[k - dl] : 0) : x;
      L[i] += x * l;
      R[i] += y * r;
      SL[i] += x * l * send;
      SR2[i] += y * r * send;
    }
  }
  /** "音名:拍 ..." の旋律。| ごとに1小節の長さを検査する */
  mel(inst, bar, txt, o = {}) {
    let b = bar * this.bpb;
    txt
      .trim()
      .replace(/\|$/, '')
      .split('|')
      .forEach((m, k) => {
        let sum = 0;
        for (const q of m.trim().split(/\s+/).filter(Boolean)) {
          const [n, d0] = q.split(':'),
            d = +(d0 ?? 1);
          if (n !== '-') {
            const M = midi(n) + 12 * (o.oct ?? 0);
            if (d >= 1 && !o.free) this.check(M, b, n);
            this.add(I[inst](hz(M), d * this.sp * (o.leg ?? 0.94), o.p), b, {
              ...o,
              v: (o.v ?? 0.5) * (1 + (b % this.bpb === 0 ? 0.08 : 0) + (rnd() - 0.5) * 0.1),
            });
          }
          b += d;
          sum += d;
        }
        if (Math.abs(sum - this.bpb) > 1e-6) throw new Error(`小節${bar + k + 1}の拍数が${sum}: ${m}`);
      });
    return this;
  }
  check(M, b, n) {
    const c = this.ch[Math.floor(b / this.bpb) % this.bars],
      p = M % 12;
    if (c.t.includes(p)) return;
    if (c.t.some(t => (p - t + 12) % 12 === 1)) this.warn.push(`小節${Math.floor(b / this.bpb) + 1} ${c.n} に ${n}`);
  }
  /** 和音のk番目の音(低い順にオクターブをこえて数える) */
  tone(c, k, low) {
    const t = c.t.map(p => low + ((p - (low % 12) + 12) % 12)).sort((x, y) => x - y),
      n = t.length;
    return t[((k % n) + n) % n] + 12 * Math.floor(k / n);
  }
  arp(inst, from, to, pat, { low = 55, step = 0.5, acc = [1], len, ...o } = {}) {
    for (let b = from; b < to; b++) {
      const c = this.ch[b];
      for (let i = 0; i < this.bpb / step; i++) {
        const k = pat[i % pat.length];
        if (k === null) continue;
        for (const q of Array.isArray(k) ? k : [k])
          this.add(I[inst](hz(this.tone(c, q, low)), (len ?? step) * this.sp, o.p), b * this.bpb + i * step, {
            ...o,
            v: (o.v ?? 0.3) * acc[i % acc.length] * (0.92 + rnd() * 0.16),
          });
      }
    }
    return this;
  }
  pad(inst, from, to, { low = 52, n = 3, every = 1, ...o } = {}) {
    for (let b = from; b < to; b++)
      for (let e = 0; e < every; e++) {
        const c = this.ch[b];
        for (let k = 0; k < n; k++)
          this.add(I[inst](hz(this.tone(c, k, low)), (this.bpb * this.sp) / every, o.p), (b + e / every) * this.bpb, {
            wide: 0.011,
            ...o,
            pan: (o.pan ?? 0) + (k - (n - 1) / 2) * 0.3,
            v: o.v ?? 0.16,
          });
      }
    return this;
  }
  bas(inst, from, to, pat, { low = 33, ...o } = {}) {
    for (let b = from; b < to; b++) {
      const c = this.ch[b];
      for (const [bt, k, d] of pat) {
        const r = low + ((c.b - (low % 12) + 12) % 12);
        const m = k === 'r' ? r : k === 'o' ? r + 12 : r + (c.t.includes((c.b + 7) % 12) ? 7 : 12);
        this.add(I[inst](hz(m), d * this.sp, o.p), b * this.bpb + bt, { send: 0.08, ...o, v: o.v ?? 0.4 });
      }
    }
    return this;
  }
  /** 打楽器。1文字=16分音符、. は休み */
  drum(from, to, pat, { v = 0.4, ...o } = {}) {
    const P = pat.replace(/[\s|]/g, ''),
      per = this.bpb * 4;
    for (let i = 0; i < (to - from) * per; i++) {
      const c = P[i % P.length];
      if (c === '.') continue;
      this.add(D[c](), from * this.bpb + i / 4, { send: 0.2, ...o, v: v * (0.88 + rnd() * 0.24) });
    }
    return this;
  }
  hit(c, beat, v = 0.4, o = {}) {
    this.add(D[c](), beat, { send: 0.4, ...o, v });
    return this;
  }
  finish() {
    const [wl, wr] = reverb(this.s[0], this.s[1], this.room, this.damp),
      [L, R] = this.d;
    let e = 0,
      q = 0,
      ql = 0,
      qr = 0;
    for (let i = 0; i < this.n; i++) {
      L[i] += wl[i] * this.wet;
      R[i] += wr[i] * this.wet;
    }
    let xl = 0,
      xr = 0;
    for (let pass = 0; pass < 2; pass++)
      for (let i = pass ? 0 : this.n - 4000; i < this.n; i++) {
        const a = L[i],
          b = R[i];
        ql = 0.9975 * (ql + a - xl);
        xl = a;
        qr = 0.9975 * (qr + b - xr);
        xr = b;
        if (pass) {
          L[i] = ql;
          R[i] = qr;
        }
      }
    for (let i = 0; i < this.n; i++) e += L[i] * L[i] + R[i] * R[i];
    const g = 0.125 / Math.sqrt(e / this.n / 2);
    let clip = 0;
    for (const X of [L, R])
      for (let i = 0; i < this.n; i++) {
        let v = X[i] * g;
        const a = Math.abs(v);
        if (a > 0.6) {
          clip++;
          v = Math.sign(v) * (0.6 + 0.32 * Math.tanh((a - 0.6) / 0.32));
        }
        X[i] = v;
        q = Math.max(q, Math.abs(v));
      }
    return { L, R, peak: q, lim: clip / this.n / 2 };
  }
}
function parse(s) {
  const m = /^([A-G][#b]?)(m7b5|maj7|dim|sus4|sus2|m7|m|7|5)?(?:\/([A-G][#b]?))?$/.exec(s);
  if (!m) throw new Error('和音: ' + s);
  const r = pc(m[1]),
    iv = {
      undefined: [0, 4, 7],
      m: [0, 3, 7],
      7: [0, 4, 7, 10],
      m7: [0, 3, 7, 10],
      maj7: [0, 4, 7, 11],
      dim: [0, 3, 6],
      m7b5: [0, 3, 6, 10],
      sus4: [0, 5, 7],
      sus2: [0, 2, 7],
      5: [0, 7],
    }[m[2]];
  return { n: s, t: iv.map(i => (r + i) % 12), b: m[3] ? pc(m[3]) : r };
}

// ---------------- 曲 ----------------
const TOWN_A =
  'D5 G5 A5 B5 | A5:1.5 G5:.5 F#5 D5 | E5 G5 F#5 G5 | E5:3 -:1 | D5 G5 A5 B5 | D6:1.5 C6:.5 B5 A5 | G5 E5 G5 A5 | F#5:3 -:1 |';
const TOWN_A2 =
  'D5 G5 A5 B5 | A5:1.5 G5:.5 F#5 D5 | E5 G5 B5 A5 | G5:2 E5:2 | C5 E5 A5 G5 | F#5:1.5 G5:.5 A5 F#5 | G5:3 D5:1 | G5:2 -:2';
const SONGS = {
  town() {
    const s = new Song({
      bpm: 104,
      chords: 'G D/F# Em C G D C D  G D/F# Em C Am D G G  C D Bm Em C D G G/B  C D Bm Em Am D G G',
      wet: 0.9,
    });
    s.arp('pluck', 0, 32, [0, 2, 3, 2, 4, 2, 3, 2], {
      low: 55,
      v: 0.27,
      pan: -0.3,
      acc: [1.15, 0.8, 0.95, 0.8, 1, 0.8, 0.9, 0.75],
      len: 0.9,
      p: { bright: 0.42 },
    }).bas(
      'pluck',
      0,
      32,
      [
        [0, 'r', 1.6],
        [2, '5', 1.4],
      ],
      { low: 40, v: 0.42, p: { bright: 0.25, t60: 3 } },
    );
    s.mel('flute', 0, TOWN_A + TOWN_A2, { v: 0.34, pan: 0.16, send: 0.42 }).mel('box', 8, TOWN_A2, {
      v: 0.13,
      pan: 0.5,
      oct: 1,
      send: 0.5,
    });
    s.mel(
      'flute',
      16,
      'E5 G5 C6:2 | B5:.5 A5:.5 F#5 A5:2 | D6 B5 F#5 B5 | B5:1.5 A5:.5 G5:2 | E5 G5 C6 D6 | C6 B5 A5 F#5 | G5:.5 A5:.5 B5:3 | B5:2 D5:2',
      { v: 0.33, pan: 0.16, send: 0.42 },
    );
    s.mel(
      'strings',
      24,
      'E5 G5 C6:2 | D6:.5 C6:.5 A5 F#5:2 | B5 D6 B5 F#5 | G5:3 E5:1 | A5 C6 B5 A5 | F#5 A5 G5 F#5 | G5:3 -:1 | -:4',
      { v: 0.2, pan: 0.1, wide: 0.012, send: 0.4 },
    ).mel(
      'flute',
      24,
      'E5 G5 C6:2 | D6:.5 C6:.5 A5 F#5:2 | B5 D6 B5 F#5 | G5:3 E5:1 | A5 C6 B5 A5 | F#5 A5 G5 F#5 | G5:3 -:1 | -:4',
      { v: 0.2, pan: 0.2, oct: 0, send: 0.4 },
    );
    s.mel('box', 30, 'G5:.5 B5:.5 D6:.5 G6:.5 D6:.5 B5:.5 G5 | D6:.5 B5:.5 G5:.5 D5:.5 G5:2', {
      v: 0.16,
      pan: -0.4,
      send: 0.5,
    })
      .pad('strings', 8, 32, { low: 55, v: 0.055, send: 0.4 })
      .drum(0, 32, 't.......t...h...', { v: 0.1, pan: 0.35 })
      .drum(16, 32, 'o.......o.....o.', { v: 0.13 });
    return s;
  },
  field() {
    const s = new Song({
      bpm: 116,
      chords: 'D A/C# Bm G D A G A  D A/C# Bm G D A G A  Bm F#m G D Em Bm G A  G A F#m Bm Em A D D',
      wet: 0.8,
    });
    s.arp('pluck', 0, 32, [0, 3, 2, 3, 1, 3, 2, 4], {
      low: 50,
      v: 0.24,
      pan: -0.35,
      acc: [1.2, 0.7, 0.9, 0.7, 1.05, 0.7, 0.95, 0.8],
      len: 0.7,
      p: { bright: 0.62 },
    }).arp('pluck', 8, 32, [null, [2, 3], null, [2, 3], null, [2, 3], [3, 4], [2, 3]], {
      low: 57,
      v: 0.12,
      pan: 0.4,
      len: 0.4,
      p: { bright: 0.7, ring: 0.5 },
    });
    s.bas(
      'bass',
      0,
      32,
      [
        [0, 'r', 0.9],
        [1.5, 'r', 0.45],
        [2, '5', 0.9],
        [3.5, 'o', 0.4],
      ],
      { low: 38, v: 0.3 },
    );
    const A =
        'D5:1.5 A4:.5 D5 E5 | E5:1.5 F#5:.5 E5 C#5 | D5 F#5 B5:1.5 A5:.5 | A5:.5 G5:3.5 | F#5:1.5 E5:.5 D5 F#5 | E5:1.5 C#5:.5 A4 E5 | D5:.5 E5:.5 D5 B4 D5 | E5:3 -:1 |',
      A2 =
        'D5:1.5 A4:.5 D5 E5 | E5:1.5 F#5:.5 E5 C#5 | D5 F#5 B5:1.5 A5:.5 | A5:.5 G5:3.5 | F#5:1.5 G5:.5 A5 D6 | C#6:1.5 B5:.5 A5 E5 | G5 B5 A5 G5 | A5:3 -:1';
    s.mel('brass', 0, A, { v: 0.19, pan: -0.08, oct: -1, send: 0.4, p: { cut: 1500, a: 0.07 } })
      .mel('flute', 0, A, { v: 0.2, pan: 0.2, send: 0.4 })
      .mel('flute', 8, A2, { v: 0.27, pan: 0.2, send: 0.42 })
      .mel('strings', 8, A2, { v: 0.13, pan: 0, wide: 0.012, send: 0.4 });
    s.mel(
      'brass',
      16,
      'D6:2 C#6 B5 | C#6:1.5 A5:.5 F#5:2 | B5:2 A5 G5 | A5:1.5 F#5:.5 D5:2 | E5 G5 B5 A5 | F#5:3 D5:1 | G5 A5 B5 D6 | C#6:3 A5:1',
      { v: 0.24, oct: -1, send: 0.42, p: { cut: 1900, a: 0.06 } },
    ).mel(
      'strings',
      16,
      'D6:2 C#6 B5 | C#6:1.5 A5:.5 F#5:2 | B5:2 A5 G5 | A5:1.5 F#5:.5 D5:2 | E5 G5 B5 A5 | F#5:3 D5:1 | G5 A5 B5 D6 | C#6:3 A5:1',
      { v: 0.15, wide: 0.012, send: 0.4 },
    );
    s.mel(
      'flute',
      24,
      'B5:1.5 C#6:.5 D6 B5 | A5:1.5 B5:.5 C#6 A5 | A5 F#5 C#5 F#5 | D5 F#5 B5:2 | G5 B5 A5 G5 | E5 A5 G5 E5 | F#5 D5:3 | -:4',
      { v: 0.28, pan: 0.2, send: 0.42 },
    ).mel('strings', 24, 'G4:4 | A4:4 | A4:4 | B4:4 | G4:4 | E4:4 | F#4:4 | D4:4', { v: 0.12, wide: 0.012, send: 0.4 });
    s.mel('pluck', 30, '-:1 A4:.5 D5:.5 F#5:.5 A5:.5 D6 | F#5:.5 A5:.5 D5:.5 F#5:.5 A4:2', { v: 0.24, pan: -0.2 })
      .pad('strings', 0, 32, { low: 54, v: 0.05, send: 0.35 })
      .drum(0, 32, 'O.....o.O...o.o.', { v: 0.2 })
      .drum(4, 32, 'h.h.t.h.h.h.t.hh', { v: 0.13, pan: 0.35 })
      .hit('C', 32, 0.12)
      .hit('C', 64, 0.16)
      .hit('w', 60, 0.12)
      .hit('w', 28, 0.1);
    return s;
  },
  dungeon() {
    const s = new Song({
      bpm: 66,
      chords: 'Em Em F Em Am Em F B5  Em C Am Em F Em B5 Em',
      room: 0.9,
      damp: 0.2,
      wet: 1.5,
    });
    for (let b = 0; b < 16; b += 4) {
      s.mel('drone', b, 'E2:4 | E2:4 | F2:4 | E2:4'.replace('F2', b === 4 || b === 12 ? 'B1' : 'F2'), {
        v: 0.24,
        send: 0.3,
        leg: 1.05,
        free: 1,
      });
    }
    s.pad('choir', 0, 16, { low: 52, v: 0.05, send: 0.7, p: { a: 1.2, r: 1.4 } }).pad('strings', 4, 16, {
      low: 59,
      v: 0.035,
      send: 0.6,
      p: { a: 1.4, r: 1.2, cut: 1300 },
    });
    s.mel(
      'bell',
      0,
      '-:1 B5:3 | -:2 G5:2 | -:1.5 C6:.5 A5:2 | -:2 E5:2 | -:1 E6:1 C6:2 | -:2.5 B5:1.5 | -:1 A5 F5:2 | -:2 F#5:2',
      { v: 0.13, pan: 0.4, send: 0.9, p: { ix: 1.3, t60: 3.6 } },
    );
    s.mel('strings', 4, 'E4:2 C5:2 | B4:3 G4:1 | A4:2 F4 A4 | F#4:4', {
      v: 0.15,
      pan: -0.2,
      send: 0.5,
      wide: 0.012,
      p: { a: 0.5, r: 0.8, cut: 1300 },
    }).mel(
      'flute',
      8,
      'B4:3 E5:1 | G5:2 E5:2 | C5:1.5 D5:.5 E5:2 | B4:4 | C5:2 A4:2 | G4:1.5 A4:.5 B4:2 | F#4:3 D#5:1 | E5:4',
      { v: 0.17, pan: 0.15, send: 0.8, p: { vib: 0.007 } },
    );
    for (const [b, n] of [
      [2.5, 'E6'],
      [7.25, 'B6'],
      [13.5, 'A6'],
      [19.75, 'C7'],
      [26.5, 'F6'],
      [34.25, 'G6'],
      [41, 'E6'],
      [47.5, 'B6'],
      [53.25, 'C7'],
      [59.5, 'E7'],
    ])
      for (let k = 0; k < 3; k++)
        s.add(I.box(hz(midi(n)), 1), b + k * 0.75, { v: 0.07 / (k * 1.4 + 1), pan: k & 1 ? 0.7 : -0.7, send: 0.9 });
    s.drum(0, 16, 'O...............|................', { v: 0.16, send: 0.7 });
    return s;
  },
  castle() {
    const s = new Song({
      bpm: 88,
      chords: 'Cm Ab Fm G Cm Eb Ab G  Fm Cm Db Ab Fm G Cm G  Cm Ab Fm G Cm Eb Ab G  Fm Cm Db Ab Fm G Cm G',
      room: 0.88,
      wet: 1.15,
    });
    s.arp('pluck', 0, 32, [0, 2, 3, 4, 5, 4, 3, 2], {
      low: 48,
      v: 0.2,
      pan: 0.32,
      len: 0.4,
      acc: [1.2, 0.8, 0.9, 0.8, 1.1, 0.8, 0.9, 0.8],
      p: { bright: 0.92, ring: 0.7, t60: 1.6 },
    })
      .pad('organ', 0, 32, { low: 48, v: 0.075, send: 0.5 })
      .bas('organ', 0, 32, [[0, 'r', 3.9]], { low: 31, v: 0.2, send: 0.3 });
    const A =
      'G4:2 C5 D5 | Eb5:3 D5:.5 C5:.5 | Ab4:2 C5 F5 | D5:3 B4:1 | G4:2 C5 Eb5 | G5:3 F5:.5 Eb5:.5 | Eb5:2 C5 Ab4 | B4:4 | C5 F5 Ab5:2 | G5:3 Eb5:1 | F5:2 Ab5 F5 | Eb5:3 C5:1 | Ab4 C5 F5 Ab5 | G5:2 F5 D5 | Eb5:1.5 D5:.5 C5:2 | B4:2 D5:2';
    s.mel('strings', 0, A, { v: 0.2, pan: -0.15, wide: 0.013, send: 0.45 })
      .mel('choir', 16, A, { v: 0.24, send: 0.6, wide: 0.013 })
      .mel('strings', 16, A, { v: 0.13, oct: 1, pan: 0.1, wide: 0.013, send: 0.5 });
    s.arp('stac', 8, 32, [0, null, 0, 1, 0, null, 2, 1], { low: 43, v: 0.16, pan: -0.35, acc: [1.2, 1, 0.8, 0.8] });
    for (let b = 0; b < 32; b += 4)
      s.add(I.bell(hz(48 + (b % 8 ? 7 : 0)), 3, { ratio: 2.76, ix: 2.6, t60: 4 }), b * 4, {
        v: 0.17,
        pan: -0.1,
        send: 0.8,
      });
    s.drum(4, 32, 'O.......o.....o.|O.......o...o.o.', { v: 0.2, send: 0.5 })
      .drum(16, 32, '....s.......s...', { v: 0.09, send: 0.5 })
      .hit('w', 60, 0.16)
      .hit('C', 64, 0.15);
    return s;
  },
  boss() {
    const s = new Song({
      bpm: 150,
      chords: 'Em Em C D Em Em C B  Am Em C G Am Em C B  Em Em C D Em Em C B  Am Em C G Am Em C B',
      wet: 0.7,
    });
    s.arp('stac', 0, 32, [0, 0, 3, 0, 2, 0, 3, 1], {
      low: 52,
      v: 0.26,
      pan: -0.25,
      acc: [1.3, 0.8, 1, 0.8, 1.15, 0.8, 1, 0.85],
    })
      .arp('stac', 16, 32, [3, 5, 4, 5, 3, 5, 4, 6, 3, 5, 4, 5, 3, 5, 6, 4], { low: 52, step: 0.25, v: 0.11, pan: 0.4 })
      .bas(
        'bass',
        0,
        32,
        [
          [0, 'r', 0.45],
          [0.5, 'r', 0.4],
          [1, 'o', 0.4],
          [1.5, 'r', 0.4],
          [2, 'r', 0.45],
          [2.5, 'r', 0.4],
          [3, '5', 0.4],
          [3.5, 'o', 0.4],
        ],
        { low: 28, v: 0.3 },
      );
    const A =
      'E4:3 G4:1 | B4:2 A4 G4 | C5:3 B4:.5 A4:.5 | A4:2 F#4:2 | E4:3 G4:1 | B4:2 E5 D5 | C5:2 E5:2 | D#5:4 | E5:1.5 C5:.5 A4:2 | G4:1.5 B4:.5 E5:2 | G5:2 E5 C5 | D5:3 B4:1 | C5 E5 A5 G5 | G5:1.5 F#5:.5 E5:2 | E5:2 G5:2 | F#5:2 D#5:2';
    s.mel('brass', 0, A, { v: 0.3, send: 0.32, p: { cut: 2600 } })
      .mel('brass', 16, A, { v: 0.27, send: 0.32, p: { cut: 3000 } })
      .mel('strings', 16, A, { v: 0.18, oct: 1, wide: 0.012, send: 0.4, p: { a: 0.07, cut: 3200 } })
      .mel('choir', 24, 'A4:4 | G4:4 | G4:4 | G4:4 | A4:4 | B4:4 | C5:4 | B4:4', { v: 0.24, wide: 0.013, send: 0.6 })
      .pad('strings', 0, 32, { low: 52, v: 0.05, send: 0.35 });
    s.drum(0, 32, 'O..o..O.O..oo.o.|O..o..O.O.o.oooo', { v: 0.36, send: 0.25 })
      .drum(0, 32, '....s.......s...|....s.......s.ss', { v: 0.24 })
      .drum(8, 32, 'h.hhh.hhh.hhh.hh', { v: 0.1, pan: 0.3 });
    for (const b of [0, 32, 64, 96]) s.hit('C', b, 0.26);
    s.hit('w', 60, 0.2).hit('w', 124, 0.2);
    return s;
  },
  final() {
    const s = new Song({
      bpm: 158,
      chords:
        'Dm Dm Bb C Dm Dm Gm A  Dm Bb C Dm Gm Bb A A  Bb C Am Dm Gm C F A  Bb C Am Dm Gm Em7b5 A A  F C Dm Bb F C Gm A  F C Dm Bb Gm C Dm A',
      room: 0.86,
      wet: 0.85,
    });
    s.arp('stac', 0, 48, [0, 3, 2, 3, 1, 3, 2, 4], {
      low: 50,
      v: 0.24,
      pan: -0.28,
      acc: [1.3, 0.8, 1, 0.8, 1.15, 0.8, 1, 0.85],
    })
      .arp('stac', 8, 48, [3, 4, 5, 4, 6, 4, 5, 4], { low: 50, step: 0.25, v: 0.1, pan: 0.42 })
      .bas(
        'bass',
        0,
        48,
        [
          [0, 'r', 0.7],
          [0.75, 'r', 0.5],
          [1.5, 'r', 0.4],
          [2, 'o', 0.7],
          [2.75, 'r', 0.5],
          [3.5, '5', 0.4],
        ],
        { low: 26, v: 0.3 },
      );
    // 街の主題を短調に変えて使い、後半で長調にもどす
    s.mel(
      'brass',
      0,
      'A4 D5 E5 F5 | E5:1.5 D5:.5 C5 A4 | Bb4 D5 F5 D5 | C5:3 -:1 | A4 D5 E5 F5 | A5:1.5 G5:.5 F5 E5 | D5 Bb4 D5 G5 | E5:2 C#5:2 | D5:1.5 E5:.5 F5 A5 | Bb5:2 F5 D5 | E5:1.5 F5:.5 G5 E5 | F5:3 D5:1 | G5 Bb5 A5 G5 | F5:1.5 G5:.5 F5 D5 | E5:4 | A4:2 C#5:2',
      { v: 0.28, send: 0.34, p: { cut: 2700 } },
    );
    const B =
      'D5 F5 Bb5:2 | C6:.5 Bb5:.5 G5 E5:2 | A5 C6 A5 E5 | F5:3 D5:1 | G5 Bb5 A5 G5 | E5 G5 C6 Bb5 | A5:3 F5:1 | E5:2 C#5:2 | D5 F5 Bb5:2 | C6 E6 D6 C6 | A5 C6 E6 C6 | D6:3 A5:1 | Bb5 D6 C6 Bb5 | G5 Bb5 D6 Bb5 | C#6:4 | A5:2 E5:2';
    s.mel('strings', 16, B, { v: 0.2, wide: 0.012, send: 0.4, p: { a: 0.07, cut: 3300 } }).mel('choir', 16, B, {
      v: 0.25,
      oct: -1,
      wide: 0.013,
      send: 0.55,
    });
    const Cc =
      'C5 F5 G5 A5 | G5:1.5 F5:.5 E5 C5 | D5 F5 E5 F5 | D5:3 -:1 | C5 F5 G5 A5 | C6:1.5 Bb5:.5 A5 G5 | Bb5 G5 D5 G5 | E5:2 A5:2 | C5 F5 G5 A5 | C6:1.5 D6:.5 C6 G5 | A5 D6 C6 A5 | Bb5:3 F5:1 | G5 Bb5 D6 Bb5 | C6:1.5 Bb5:.5 G5 E5 | F5:2 D5 F5 | E5:2 C#5:2';
    s.mel('brass', 32, Cc, { v: 0.27, send: 0.36, p: { cut: 3000 } })
      .mel('strings', 32, Cc, { v: 0.18, oct: 1, wide: 0.012, send: 0.42, p: { a: 0.07, cut: 3400 } })
      .mel('box', 32, Cc, { v: 0.07, oct: 1, pan: 0.4, send: 0.5 })
      .pad('choir', 0, 48, { low: 50, v: 0.06, send: 0.5 });
    s.drum(0, 48, 'O..o..O...O.o.o.|O..o..O...O.oooo', { v: 0.36, send: 0.25 })
      .drum(0, 48, '....s.......s...|....s.....s.s.ss', { v: 0.24 })
      .drum(16, 48, 'h.hhh.hhh.hhh.hh', { v: 0.1, pan: 0.3 });
    for (const b of [0, 32, 64, 96, 128, 160]) s.hit('C', b, 0.26);
    for (const b of [60, 124, 188]) s.hit('w', b, 0.2);
    return s;
  },
  ending() {
    const s = new Song({
      bpm: 76,
      chords: 'G D/F# Em C G D C D  G D/F# Em C Am D G G  C D Bm Em C D G G/B  C D Bm Em Am D G G',
      room: 0.88,
      wet: 1.1,
    });
    s.arp('piano', 0, 32, [0, 2, 3, 4, 5, 4, 3, 2], {
      low: 43,
      v: 0.17,
      pan: -0.15,
      len: 1.1,
      acc: [1.2, 0.8, 0.9, 0.85, 1.05, 0.8, 0.85, 0.75],
      send: 0.4,
    }).mel('piano', 0, TOWN_A, { v: 0.34, pan: 0.05, send: 0.45, leg: 1.2 });
    s.mel('flute', 8, TOWN_A2, { v: 0.27, pan: 0.2, send: 0.5 }).mel(
      'piano',
      8,
      'B4:4 | A4:4 | G4:4 | G4:4 | A4:4 | F#4:4 | B4:4 | B4:4',
      { v: 0.2, send: 0.45, leg: 1.1 },
    );
    const B =
      'E5 G5 C6:2 | B5:.5 A5:.5 F#5 A5:2 | D6 B5 F#5 B5 | B5:1.5 A5:.5 G5:2 | E5 G5 C6 D6 | C6 B5 A5 F#5 | G5:.5 A5:.5 B5:3 | B5:2 D5:2 | E5 G5 C6:2 | D6:.5 C6:.5 A5 F#5:2 | B5 D6 B5 F#5 | G5:3 E5:1 | A5 C6 B5 A5 | F#5 A5 G5 F#5 | G5:3 -:1 | -:4';
    s.mel('strings', 16, B, { v: 0.23, wide: 0.012, send: 0.45 })
      .mel(
        'box',
        24,
        'E5 G5 C6:2 | D6:.5 C6:.5 A5 F#5:2 | B5 D6 B5 F#5 | G5:3 E5:1 | A5 C6 B5 A5 | F#5 A5 G5 F#5 | G5:.5 B5:.5 D6:.5 G6:.5 D6 B5 | G5:4',
        { v: 0.13, oct: 1, pan: 0.4, send: 0.6 },
      )
      .mel('choir', 24, 'G4:4 | F#4:4 | F#4:4 | G4:4 | A4:4 | A4:4 | B4:4 | G4:4', { v: 0.17, wide: 0.013, send: 0.6 });
    s.pad('strings', 8, 32, { low: 50, v: 0.07, send: 0.45, p: { a: 0.5, r: 0.7 } })
      .bas('bass', 8, 32, [[0, 'r', 3.6]], { low: 31, v: 0.22 })
      .hit('w', 60, 0.13)
      .hit('C', 64, 0.1)
      .drum(16, 30, 'O...............', { v: 0.12, send: 0.5 });
    for (const b of [64, 96, 120]) s.add(I.timp(hz(b === 96 ? 48 : 43), 1), b, { v: 0.2, send: 0.5 });
    return s;
  },
};
// ---------------- 書き出し ----------------
const SELF = fileURLToPath(import.meta.url);
/** 譜面の中身(注釈と空白を除く)の印。書き出した曲と合っているかを、npm run check が確かめる */
export const scoreHash = () =>
  createHash('sha256')
    .update(
      fs
        .readFileSync(SELF, 'utf8')
        .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
        .replace(/\s+/g, ''),
    )
    .digest('hex')
    .slice(0, 16);
function wav({ L, R }) {
  const n = L.length,
    b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * 4, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(2, 22);
  b.writeUInt32LE(SR, 24);
  b.writeUInt32LE(SR * 4, 28);
  b.writeUInt16LE(4, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    b.writeInt16LE(Math.round(L[i] * 32000), 44 + i * 4);
    b.writeInt16LE(Math.round(R[i] * 32000), 46 + i * 4);
  }
  return b;
}
if (isMainThread && path.resolve(process.argv[1] ?? '') === SELF) {
  const want = process.argv.slice(2).filter(a => !a.startsWith('--')),
    dir = path.join(path.dirname(SELF), '../assets/music');
  fs.mkdirSync(dir, { recursive: true });
  await Promise.all(
    (want.length ? want : Object.keys(SONGS)).map(
      n =>
        new Promise((ok, ng) => {
          const w = new Worker(SELF, { workerData: { n, dir } });
          w.on('message', m => console.log(m));
          w.on('error', ng);
          w.on('exit', ok);
        }),
    ),
  );
  if (!want.length) fs.writeFileSync(path.join(dir, 'score.txt'), scoreHash() + '\n');
} else if (!isMainThread) {
  const { n, dir } = workerData;
  rs = [...n].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const t0 = Date.now(),
    s = SONGS[n](),
    o = s.finish(),
    f = path.join(dir, n + '.wav'),
    g = path.join(dir, n + '.ogg');
  fs.writeFileSync(f, wav(o));
  const r = spawnSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-i',
    f,
    '-map_metadata',
    '-1',
    '-c:a',
    'libvorbis',
    '-q:a',
    '2.5',
    g,
  ]);
  fs.unlinkSync(f);
  if (r.error) throw new Error('ffmpeg を動かせません。入れてから、もう一度実行してください');
  if (r.status) throw new Error(String(r.stderr));
  parentPort.postMessage(
    `${n}: ${(s.n / SR).toFixed(1)}秒 ${(fs.statSync(g).size / 1024).toFixed(0)}KB 最大${o.peak.toFixed(2)} 圧縮${(o.lim * 100).toFixed(2)}% (${((Date.now() - t0) / 1000).toFixed(1)}s)${s.warn.length ? '\n   にごり候補: ' + [...new Set(s.warn)].join(' / ') : ''}`,
  );
}

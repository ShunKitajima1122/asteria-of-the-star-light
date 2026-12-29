// 各ボスの技。w=選ばれやすさ when=距離などの条件 run=手順(yieldしたtickだけ待つ)
//   needs=[舞台に要る物の種類, 数, それを出す技]  fill=[物の種類, 数]。この数がそろうまでだけ使う
//   many=[手下の数, 手下を出す技]。この数以上のときだけ使う  few=手下がこの数以下のときだけ使う  cool=前に使ってから、また使えるまでの間
//   late=戦いが始まってから、使いはじめるまでの間
import { granbel } from './granbel.js';
import { anubir } from './anubir.js';
import { fenris } from './fenris.js';
import { volga } from './volga.js';
import { zephyr } from './zephyr.js';
import { nox, nox2 } from './nox.js';
export const BOSS = {
  boss_granbel: granbel,
  boss_anubir: anubir,
  boss_fenris: fenris,
  boss_volga: volga,
  boss_zephyr: zephyr,
  boss_nox: nox,
  boss_nox2: nox2,
};

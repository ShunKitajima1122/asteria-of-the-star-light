import { STEP } from '../steps.js';

export const quest = {
  npc: 'smith',
  name: '名匠のこだわり',
  need: STEP.FOREST,
  type: 'mat',
  mat: 'wood',
  n: 5,
  ask: '手にしっくりくる柄を作るなら、精霊樹の枝に限る。\n5本、見つくろってきちゃくれねえか? 礼は俺の腕で返すぜ。',
  wait: 'エルダの森の樹人が、精霊樹の枝を落とす。\nでかい腕を振り上げたら、すぐ離れな。',
  done: 'ほう、まっすぐでいい枝だ。……よし、こいつは礼だ。\n「力の腕輪」だよ。はめたら、ぐっと拳を握ってみな。',
  reward: { gold: 150, exp: 300, acc: 'a_power' },
};

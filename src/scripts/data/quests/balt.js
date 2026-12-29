import { STEP } from '../steps.js';

export const quest = {
  npc: 'guard_s',
  name: '街道の用心棒',
  need: STEP.FOREST,
  type: 'elite',
  n: 3,
  ask: '街道で、腕の立つ魔物に出くわす者が増えた。\n名の頭に金色の星がついた魔物を、3体倒してくれないか。',
  wait: 'どの地方にも、まれに現れる。目印は名前の前の金色の星だ。\nほかの魔物より手ごわいぞ。油断するな。',
  done: 'これで、安心して旅人を送り出せる。\n初代隊長の「守りの指輪」だ。今度はこれが、あんたを守る番だ。',
  reward: { gold: 300, exp: 260, acc: 'a_guard' },
};

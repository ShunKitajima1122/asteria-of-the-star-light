import { STEP } from '../steps.js';

export const quest = {
  npc: 'fisher',
  name: '消えた釣果',
  need: STEP.FOREST,
  type: 'kill',
  kinds: ['goblin', 'goblin_archer'],
  n: 8,
  ask: '……釣るそばから、魚を盗まれる。\nゴブリンを8匹、倒してくれ。……礼はする。',
  wait: '……草原のゴブリン。森の弓ゴブリン。\n……合わせて8匹だ。',
  done: [
    '……久しぶりだ。浮きだけ見てられるのは。\n湖の主にもらった「疾風の羽飾り」だ。……やる。',
    '……さっき、桟橋の沖の小島に、星のかけらが落ちた。\n……俺の席だ。……お前さんなら、座ってもいい。',
  ],
  reward: { gold: 260, exp: 260, acc: 'a_wind' },
};

import { STEP } from '../steps.js';

export const quest = {
  npc: 'salim',
  name: '隊商の護り',
  need: STEP.FOREST,
  type: 'kill',
  kinds: ['mummy', 'sand_golem'],
  n: 8,
  ask: '荷は積んだ。あとは出発ってところで、道をふさがれちまった。\nミイラ兵とサンドゴーレム、合わせて8体だ。頼めるかい?',
  wait: 'どっちもピラミッドのまわりをうろついてる。\n数さえ足りりゃ、片方だけでもかまわねえ。',
  done: 'よし、みんな出るぞ! ……おっと、あんたに礼がまだだった。\n金ははずんである。薬も持っていきな!',
  reward: {
    gold: 1200,
    exp: 800,
    items: [
      ['potion_m', 2],
      ['ether_s', 1],
    ],
  },
};

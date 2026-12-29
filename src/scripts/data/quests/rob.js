import { STEP } from '../steps.js';

export const quest = {
  npc: 'farmer',
  name: '畑を荒らす者',
  need: STEP.CLASS,
  type: 'kill',
  kinds: ['rabbit'],
  n: 6,
  ask: 'やっと出た芽を、あの角ウサギが片っ端からかじっちまう。\nホーンラビットを6匹、倒してくれねえか?',
  wait: '街のまわりの草原だ。角をこっちに向けたら、横へよけな。\nあいつら、まっすぐ突っこんでくるぞ。',
  done: 'おい、見ろよ。今度の芽は、一本もかじられてねえ!\nほれ、うちの野菜で作った弁当だ。道中で食ってくれ。',
  reward: { gold: 90, exp: 80, items: [['bento', 3]] },
};

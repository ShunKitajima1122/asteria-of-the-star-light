import { STEP } from '../steps.js';

export const quest = {
  npc: 'inn',
  name: '光るシチュー',
  need: STEP.FOREST,
  type: 'mat',
  mat: 'spore',
  n: 5,
  ask: '灯火亭のシチューはね、ふたを開けるとぱっと光るんだよ。\n肝心の「光る胞子」を切らしちまってね。5つ、頼めるかい?',
  wait: 'エルダの森の歩きキノコが、光る胞子を落とすよ。\n煙が出たら、吸いこむ前に離れるんだよ。',
  done: 'ほら、ふたを開けてごらん。……ふふ、いい顔するねえ!\nこれから、あんたの宿代はずっとタダだよ。',
  reward: { exp: 200, items: [['bento', 5]], flag: 'freeInn' },
};

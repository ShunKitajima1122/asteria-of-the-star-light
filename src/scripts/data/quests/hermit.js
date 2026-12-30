import { STEP } from '../steps.js';

export const quest = {
  npc: 'hermit',
  name: '森の声',
  need: STEP.FOREST,
  type: 'kill',
  kinds: ['treant'],
  n: 4,
  ask: '聞こえるかの。樹人たちが、今も苦しんでおる。\nせめて4体、眠らせてやってはくれんか。',
  wait: '樹人たちは、大樹のまわりをさまよっておる。\n根もとを探してみるとよい。',
  done: '……聞こえるのは、葉のこすれる音ばかりじゃ。\n森からそなたへ、「命の首飾り」を。どうか、息災でな。',
  reward: { gold: 200, exp: 320, acc: 'a_life' },
};

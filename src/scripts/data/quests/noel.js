import { STEP } from '../steps.js';

export const quest = {
  npc: 'library',
  name: '魔物図鑑',
  need: STEP.FOREST,
  type: 'book',
  n: 10,
  ask: 'あ、あのっ。魔物図鑑の空白を、少しでも埋めたいんです。\n魔物を10種類倒したら、見たことを聞かせてもらえませんか?',
  wait: '手帳の「魔物図鑑」に、倒した魔物が載りますよ。\n今回はボスを除いて10種類、お願いします。',
  done: 'あっ、ここ! 本で読んだのと違う……! もっと聞かせてください。\nお礼に、図書館に伝わる「魔力の耳飾り」をどうぞ。',
  reward: { gold: 600, exp: 900, acc: 'a_mind' },
};

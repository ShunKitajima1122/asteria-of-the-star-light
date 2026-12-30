import { STEP } from '../steps.js';

export const quest = {
  npc: 'item',
  name: '砂に消えた荷物',
  need: STEP.FOREST,
  light: 1,
  type: 'kill',
  kinds: ['scorpion'],
  n: 8,
  ask: '仕入れの荷物が、ひとつ、ふたつ……砂の中に消えたんですぅ!\n荷物をさらった砂サソリ、8匹倒してもらえませんかぁ?',
  wait: '砂サソリがいるのは、街の南西のサフラ砂漠ですぅ。\nしっぽの毒には、くれぐれもお気をつけて!',
  done: [
    'ちゃんとあります、ひとつ、ふたつ……ぜんぶ!\nお礼に「幸運のコイン」をどうぞぉ。次はあなたにいいことが!',
    '荷車は、宿営地の手前で、砂に埋もれたままなんですぅ。\n荷運びの人が、そこで光る物を見たそうですよぉ。',
  ],
  reward: { gold: 500, exp: 600, acc: 'a_luck' },
};

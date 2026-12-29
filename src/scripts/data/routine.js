// ---- 街灯 ----
// 夜が明けるまでは、毎日1本ずつ手入れをする
export const LAMPS = ['lamp_00', 'lamp_04', 'lamp_01', 'lamp_05', 'lamp_02', 'lamp_06', 'lamp_03', 'lamp_07'],
  FAR = ['lamp_10', 'lamp_20', 'lamp_30', 'lamp_40', 'lamp_11', 'lamp_21', 'lamp_31', 'lamp_41'],
  EDGE = ['lamp_12', 'lamp_22', 'lamp_32', 'lamp_42', 'lamp_13', 'lamp_33', 'lamp_43'];
// 明けたあとは、朝に全部を消し、夕方に全部を灯す。広場の8本と大通りの15本を、歩く道のりがいちばん短い順に回る
export const tour = s => s.split(' ').map(n => 'lamp_' + n),
  PLAZA = tour('01 00 06 07 02 03 05 04'),
  AVENUE = tour('10 40 41 11 21 31 33 22 12 43 42 13 32 30 20');
/** 街灯1本にかける秒数と、手をのばしてから火が変わるまでのティック */
export const TEND = 3,
  FLAME = 26;
/** 街灯を回る。もう済んでいる街灯は、その場で飛ばす(tended) */
export const tend = l => l.map(k => [k, TEND]);
/** 門に立ったまま、パンをかじる */
export const BREAD = { act: 'eat', hold: 'bread' };

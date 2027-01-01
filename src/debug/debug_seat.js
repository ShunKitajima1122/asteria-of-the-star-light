// 観戦する人の席。ゲームは、スペクテイターの右クリックを知らせてこない。
// 見えない席に座り、見えない物を持ってもらえば、ほかの遊び方でも宙に浮いたまま、画面に写らず、右クリックも受け取れる。
import {
  ButtonState,
  EquipmentSlot,
  GameMode,
  InputButton,
  InputPermissionCategory,
  ItemLockMode,
  ItemStack,
} from '@minecraft/server';
import { add, dim, hd, rotY, up } from './core/util.js';
import { inv } from './core/stats.js';
import { gearSync } from './systems/gear.js';
import { hudSet } from './systems/story.js';

const REMOTE = 'aster:replay_remote',
  SEAT = 'aster:replay_seat';
/** 手帳の枠。席を立つと、gearSync が手帳を置き直す */
const SLOT = 8;
const WORN = [EquipmentSlot.Head, EquipmentSlot.Chest, EquipmentSlot.Legs, EquipmentSlot.Feet];
/** 1ティックに飛ぶ長さ。本体のスペクテイターに合わせる */
const SPEED = 0.54,
  LIFT = 0.37;
/** 席から、座った人の目までの高さ。人の位置は席より遅れて届くので、目の位置は席から求める */
const EYE = 1.12;

/** 姿を消し、右クリックを受け取る物を持たせる。本体の「透明」では、よろいと持ち物が残る */
export function hide(p) {
  p.addEffect('invisibility', 20000000, { showParticles: false });
  const worn = p.getComponent('minecraft:equippable');
  for (const k of WORN) worn.setEquipment(k);
  const s = new ItemStack(REMOTE);
  s.lockMode = ItemLockMode.slot;
  inv(p).setItem(SLOT, s);
  p.inputPermissions.setPermissionCategory(InputPermissionCategory.Dismount, false);
  hudSet(p, true);
}
/** もとの姿と持ち物に戻す。観戦の途中でワールドを閉じた人は、持たせた物が別の枠へ移っている */
export function show(p) {
  p.removeEffect('invisibility');
  // 自由に飛んで溶岩に入ると、火がついたまま戻ってしまう
  p.extinguishFire(false);
  const c = inv(p);
  for (let i = 0; i < c.size; i++) if (c.getItem(i)?.typeId === REMOTE) c.setItem(i);
  gearSync(p, true);
  p.inputPermissions.setPermissionCategory(InputPermissionCategory.Dismount, true);
  hudSet(p, false);
}
/** 席を片づける。座らせたまま消すと、消えたあとも座った扱いが残る */
export function leave() {
  for (const e of dim().getEntities({ type: SEAT })) {
    e.getComponent('minecraft:rideable').ejectRiders();
    e.remove();
  }
}
/** 舞台の中央の上に座らせる。facing があれば、いったん席を立たせ、そちらへ向けてから座らせる */
export function sit(s, facing) {
  const at = up(s.room.boss, 5);
  s.spot = at;
  s.push = { x: 0, y: 0, z: 0 };
  if (s.seat?.isValid && !facing) return void s.seat.teleport(at);
  leave();
  s.p.teleport(at, facing && { facingLocation: facing });
  s.seat = dim().spawnEntity(SEAT, at);
  hold(s);
}
/** 席と持ち物から離れていたら、戻す。枠を替えると手に持った物が写り、空の枠では右クリックが届かない */
export function hold(s) {
  const { p } = s;
  if (p.getGameMode() !== GameMode.Adventure) p.setGameMode(GameMode.Adventure);
  if (p.selectedSlotIndex !== SLOT) p.selectedSlotIndex = SLOT;
  if (!s.seat?.isValid) return sit(s);
  const seat = s.seat.getComponent('minecraft:rideable');
  if (!seat.getRiders().some(e => e.id === p.id)) seat.addRider(p);
}
/** 目から k の向きへ d だけ進むと、壁や床まで0.4マスを切るか。
 *  maxDistance は距離でなく、またぐブロックの数。1なら、隣のブロックまで調べる */
const blocked = (at, k, d) => {
  const eye = up(at, EYE),
    way = Math.sign(d),
    hit = dim().getBlockFromRay(
      eye,
      { x: 0, y: 0, z: 0, [k]: way },
      { maxDistance: 1, includeLiquidBlocks: false, includePassableBlocks: false },
    );
  return hit && (hit.block[k] + (way < 0 ? 1 : 0) - eye[k]) * way < Math.abs(d) + 0.4;
};
/** 前へ進むと見ている向きへ、ジャンプで上へ、席ごと飛ばす。壁や床は通り抜けない。
 *  座っている人のしゃがむ操作は、ゲームが知らせてこないので、下へは、下を見て進んでもらう */
export function fly(s) {
  const { p, room: r } = s,
    v = p.inputInfo.getMovementVector(),
    rise = p.inputInfo.getButtonState(InputButton.Jump) === ButtonState.Pressed ? LIFT : 0,
    side = rotY({ x: 1, y: 0, z: 0 }, p.getRotation().y),
    want = add(add({ x: 0, y: rise, z: 0 }, p.getViewDirection(), v.y * SPEED), side, v.x * SPEED),
    to = { ...s.spot };
  for (const k of ['x', 'y', 'z']) {
    const d = s.push[k] + (want[k] - s.push[k]) * 0.4;
    s.push[k] = Math.abs(d) < 0.01 || blocked(to, k, d) ? 0 : d;
    to[k] += s.push[k];
  }
  // 別の部屋に迷い込むと、舞台の読み込みが外れる
  if (hd(to, r.boss) > 33 || to.y < r.y0 - 2 || to.y > r.y1 + 1) s.push = { x: 0, y: 0, z: 0 };
  else if (s.push.x || s.push.y || s.push.z) s.seat.teleport((s.spot = to));
}

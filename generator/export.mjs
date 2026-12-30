// ワールドフォルダ(level.dat / db)とスクリプト用の座標データを書き出す
import fs from 'fs';
import path from 'path';
import { B, I, L, F, Str, C, List, T } from './lib/nbt.mjs';
import { levelDat } from './lib/world.mjs';
import { BOUNDS, TOWN, SEA, FLOOR, REGION, CASTLE } from './layout.mjs';
import { TIMES } from '../src/scripts/data/world.js';
export const GAME_VERSION = [1, 26, 71];
const V = a => List(T.Int, a.map(I));
export function exportWorld(w, dir, { name, spawn, time = TIMES[0], experiments = {}, cheats = false } = {}) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(path.join(dir, 'db'), { recursive: true });
  const layers = [
    ['bedrock', 1],
    ['stone', FLOOR + 64 - 3],
    ['sand', 3],
    ['water', SEA - FLOOR],
  ]; // y=-64から。海底の上面がFLOOR、水面がSEA
  const exp = Object.keys(experiments).length > 0;
  const root = C({
    StorageVersion: I(10),
    WorldVersion: I(1),
    LevelName: Str(name),
    BiomeOverride: Str(''),
    CenterMapsToOrigin: B(0),
    ConfirmedPlatformLockedContent: B(0),
    Difficulty: I(2),
    ForceGameType: B(1),
    GameType: I(2),
    Generator: I(2),
    RandomSeed: L(1),
    SpawnX: I(Math.floor(spawn.x)),
    SpawnY: I(spawn.y),
    SpawnZ: I(Math.floor(spawn.z)),
    Time: L(time),
    currentTick: L(0),
    LastPlayed: L(0),
    IsHardcore: B(0),
    LANBroadcast: B(1),
    LANBroadcastIntent: B(1),
    MultiplayerGame: B(1),
    MultiplayerGameIntent: B(1),
    XBLBroadcastIntent: I(3),
    PlatformBroadcastIntent: I(3),
    NetherScale: I(8),
    Platform: I(2),
    LimitedWorldOriginX: I(0),
    LimitedWorldOriginY: I(32767),
    LimitedWorldOriginZ: I(0),
    limitedWorldDepth: I(16),
    limitedWorldWidth: I(16),
    InventoryVersion: Str(GAME_VERSION.join('.')),
    NetworkVersion: I(944),
    MinimumCompatibleClientVersion: V([1, 26, 70, 0, 0]),
    lastOpenedWithVersion: V([...GAME_VERSION, 1, 0]),
    FlatWorldLayers: Str(
      JSON.stringify({
        biome_id: 0,
        block_layers: layers.map(([n, c]) => ({ block_name: 'minecraft:' + n, count: c })),
        encoding_version: 6,
        preset_id: 'ClassicFlat',
        world_version: 'version.post_1_18',
      }),
    ),
    abilities: C({
      attackmobs: B(1),
      attackplayers: B(1),
      build: B(1),
      doorsandswitches: B(1),
      flySpeed: F(0.05),
      flying: B(0),
      instabuild: B(0),
      invulnerable: B(0),
      lightning: B(0),
      mayfly: B(0),
      mine: B(1),
      op: B(0),
      opencontainers: B(1),
      teleport: B(0),
      verticalFlySpeed: F(1),
      walkSpeed: F(0.1),
    }),
    permissionsLevel: I(0),
    playerPermissionsLevel: I(1),
    cheatsEnabled: B(cheats ? 1 : 0),
    commandsEnabled: B(cheats ? 1 : 0),
    commandblocksenabled: B(0),
    commandblockoutput: B(0),
    sendcommandfeedback: B(0),
    experiments: C({
      ...Object.fromEntries(Object.entries(experiments).map(([k, v]) => [k, B(v)])),
      experiments_ever_used: B(exp ? 1 : 0),
      saved_with_toggled_experiments: B(exp ? 1 : 0),
    }),
    dodaylightcycle: B(0),
    doweathercycle: B(0),
    domobspawning: B(0),
    domobloot: B(0),
    doentitydrops: B(0),
    dotiledrops: B(0),
    dofiretick: B(0),
    doimmediaterespawn: B(1),
    doinsomnia: B(0),
    dolimitedcrafting: B(0),
    drowningdamage: B(1),
    falldamage: B(1),
    firedamage: B(1),
    freezedamage: B(0),
    keepinventory: B(1),
    mobgriefing: B(0),
    naturalregeneration: B(0),
    projectilescanbreakblocks: B(0),
    pvp: B(0),
    randomtickspeed: I(0),
    recipesunlock: B(0),
    respawnblocksexplode: B(0),
    showbordereffect: B(0),
    showcoordinates: B(0),
    showdaysplayed: B(0),
    showdeathmessages: B(0),
    showrecipemessages: B(0),
    showtags: B(0),
    tntexplodes: B(0),
    tntexplosiondropdecay: B(0),
    playerssleepingpercentage: I(101),
    playerwaypoints: I(0),
    spawnradius: I(0),
    functioncommandlimit: I(10000),
    maxcommandchainlength: I(65535),
    serverChunkTickRange: I(4),
    rainLevel: F(0),
    lightningLevel: F(0),
    rainTime: I(1000000),
    lightningTime: I(1000000),
    spawnMobs: B(1),
    bonusChestEnabled: B(0),
    bonusChestSpawned: B(0),
    startWithMapEnabled: B(0),
    texturePacksRequired: B(1),
    hasLockedBehaviorPack: B(0),
    hasLockedResourcePack: B(0),
    isFromLockedTemplate: B(0),
    isFromWorldTemplate: B(0),
    isSingleUseWorld: B(0),
    isWorldTemplateOptionLocked: B(0),
    educationFeaturesEnabled: B(0),
    eduOffer: I(0),
    immutableWorld: B(0),
    useMsaGamertagsOnly: B(0),
    hasBeenLoadedInCreative: B(0),
  });
  fs.writeFileSync(path.join(dir, 'level.dat'), levelDat(root));
  fs.writeFileSync(path.join(dir, 'level.dat_old'), levelDat(root));
  fs.writeFileSync(path.join(dir, 'levelname.txt'), name);
  return w.save(path.join(dir, 'db'));
}
/** スクリプトから参照する座標データ */
export function mapData(w, T, MD) {
  const S = 8,
    cols = Math.ceil((BOUNDS.x1 - BOUNDS.x0 + 1) / S),
    rows = Math.ceil((BOUNDS.z1 - BOUNDS.z0 + 1) / S);
  const grid = [];
  for (let j = 0; j < rows; j++) {
    let l = '';
    for (let i = 0; i < cols; i++) {
      const x = BOUNDS.x0 + i * S + 4,
        z = BOUNDS.z0 + j * S + 4;
      let g;
      if (Math.hypot(x - TOWN.x, z - TOWN.z) < TOWN.r + 2) g = REGION.TOWN;
      else if (z < -262) g = Math.hypot(x - CASTLE.x, z - CASTLE.z) < 74 ? REGION.CASTLE : REGION.SEA;
      else {
        const c = new Array(8).fill(0);
        for (let a = -3; a <= 3; a += 3)
          for (let b = -3; b <= 3; b += 3) c[T.RG[T.at(Math.min(BOUNDS.x1, x + a), Math.min(BOUNDS.z1, z + b))]]++;
        g = c.indexOf(Math.max(...c));
      }
      l += g;
    }
    grid.push(l);
  }
  const rd = o => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)));
  for (const id in MD.npcs) {
    const n = MD.npcs[id];
    if (n.ground) {
      n.y = w.top(Math.floor(n.x), Math.floor(n.z)) + 1;
      delete n.ground;
    }
  }
  return rd({ bounds: BOUNDS, grid: { x0: BOUNDS.x0, z0: BOUNDS.z0, size: S, rows: grid }, ...MD });
}

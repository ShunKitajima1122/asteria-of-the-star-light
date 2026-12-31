// 『星灯のアステリア』 スクリプト入口
import { world, system } from '@minecraft/server';
import { every, players, safe, now, later } from './core/util.js';
import { P, saveAll } from './core/store.js';
import { initCombat, tickShots, tickTags, on } from './core/combat.js';
import { tickText } from './core/fx.js';
import { hud } from './core/hud.js';
import { initEntities, syncEntities, cleanup, starFall } from './systems/entities.js';
import { initDungeons, tickDungeon, tickTraps } from './systems/dungeon.js';
import { tickSpawner } from './systems/spawner.js';
import { tickAI } from './systems/ai.js';
import { onKill, evt } from './systems/quest.js';
import { STEP } from './data/quests.js';
import { initPlayers, tickPlayer, knockout, join } from './systems/player.js';
import { syncWorld, syncSky } from './systems/story.js';
import { gather, tickLife, tickNear, tickResidents } from './systems/life.js';
import { mark, syncTown } from './systems/town.js';
import { uphold } from './systems/travelers.js';
import { tickChatter } from './systems/chatter.js';
import { initBustle, tickBustle } from './systems/bustle.js';
initCombat();
initEntities();
initDungeons();
initPlayers();
initBustle();
on.kill.push(onKill);
on.knockout = knockout;
on.uphold = uphold;
// 頼みごとを終えると、街のどこかが変わる。ゆかりの場所に、星のかけらが落ちてくる物もある
evt.gift.push((p, k) => mark('gift_' + k), starFall);
// 長老と話し終えると、街はふだんの暮らしに戻り、星台のふちに剣が眠る
evt.step.push((p, at) => {
  if (at !== STEP.FREE) return;
  gather(false);
  mark('sword');
});
world.afterEvents.worldLoad.subscribe(() => {
  safe(() => {
    const g = world.gameRules;
    g.naturalRegeneration = false;
    g.doMobSpawning = false;
    g.keepInventory = true;
    g.mobGriefing = false;
    g.pvp = false;
    g.showCoordinates = false;
    g.doWeatherCycle = false;
    g.doImmediateRespawn = true;
    g.sendCommandFeedback = false;
    g.showDeathMessages = false;
    g.doFireTick = false;
    g.doTileDrops = false;
    g.doEntityDrops = false;
    g.randomTickSpeed = 0;
  }, 'rules');
  safe(() => {
    for (const e of world.getDimension('overworld').getEntities()) if (e.typeId !== 'minecraft:player') cleanup(e);
  }, 'clean');
  syncWorld(true);
  every(
    1,
    () => {
      tickShots();
      tickText();
    },
    'shots',
  );
  tickResidents();
  every(1, () => tickLife(), 'life');
  every(2, () => syncSky(), 'sky');
  every(5, () => tickNear(), 'near');
  every(20, () => tickResidents(), 'residents');
  every(5, () => tickChatter(), 'chatter');
  every(1, () => tickBustle(), 'bustle');
  every(4, () => tickAI(), 'ai');
  every(
    5,
    () => {
      for (const p of players()) safe(() => hud(p), 'hud');
      tickTraps();
    },
    'hud',
  );
  every(10, () => tickDungeon(), 'dungeon');
  every(10, () => tickTags(), 'tags');
  every(
    20,
    () => {
      for (const p of players()) safe(() => tickPlayer(p), 'player');
    },
    'player',
  );
  every(20, () => syncEntities(now() % 200 < 20), 'entities');
  every(
    40,
    () => {
      tickSpawner();
      syncWorld();
      syncTown();
    },
    'spawner',
  );
  every(200, () => saveAll(), 'save');
});

// 確認用のワールドの入口。配布用の入口(main.js)に、デバッグの画面を足す
import './main.js';
import { world } from '@minecraft/server';
import { start } from './debug.js';
world.afterEvents.worldLoad.subscribe(start);

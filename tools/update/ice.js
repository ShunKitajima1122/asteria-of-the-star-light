// 通常版と同じ識別番号のパックを二通り作らないため、照明の差分だけを独立して適用する。
import { system, world } from '@minecraft/server';
import chunks from './chunks.js';

world.afterEvents.worldLoad.subscribe(() => {
  const dim = world.getDimension('overworld');
  const waiting = chunks.filter(c => !world.getDynamicProperty(c.id));
  if (!waiting.length) return;
  const timer = system.runInterval(() => {
    // 読み込みの済んだチャンクだけを扱う。途中で離れたら次に近づいたときに続きを行う。
    const i = waiting.findIndex(c => dim.isChunkLoaded(c.at));
    if (i < 0) return;
    const { id, changes } = waiting[i];
    try {
      for (const [x, y, z, before, after] of changes) {
        const b = dim.getBlock({ x, y, z });
        if (!b) return;
        if (b.typeId === before) b.setType(after);
      }
      world.setDynamicProperty(id, true);
      waiting.splice(i, 1);
      if (!waiting.length) system.clearRun(timer);
    } catch (error) {
      if (dim.isChunkLoaded(waiting[i].at)) throw error;
    }
  }, 20);
});

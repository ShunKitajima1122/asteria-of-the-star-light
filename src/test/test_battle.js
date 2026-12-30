// 自動プレイ専用。報酬で全回復したり、撃破演出の途中で薬を使ったりする前に記録を残す。
export function battleMeter(mode, first, sample) {
  const from = mode === 'nox2' ? 'boss_nox2' : first,
    to = mode === 'nox' ? 'boss_nox2' : from;
  let start, target, end;
  function observe(boss) {
    if (!boss) return;
    if (!start && boss.type === from && !boss.scene && !boss.f.dead) start = sample();
    if (!start || boss.type !== to) return;
    // 倒されて再挑戦したとき、前の個体が消えた時点の値は使わない。
    if (target !== boss) {
      target = boss;
      end = undefined;
    }
    if (boss.f.dead && !end) end = sample();
  }
  function result(won) {
    if (!start || (won && !end)) return null;
    const last = won ? end : sample();
    return {
      timing: 'before-reward',
      boss: from,
      mode,
      cls: start.cls,
      level: start.level,
      won: !!won,
      ticks: last.tick - start.tick,
      deaths: last.deaths - start.deaths,
      potions: last.potions - start.potions,
      hits: last.hits - start.hits,
      hpPercent: last.hpPercent,
    };
  }
  return { observe, result };
}

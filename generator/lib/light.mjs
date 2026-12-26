// 明かりの強さと広がり。世界の検査(audit.mjs)と、絵を描く道具(tools/preview)が使う
/** 光るブロックの強さ */
const LIGHT = {
  sea_lantern: 15,
  glowstone: 15,
  lantern: 15,
  torch: 14,
  campfire: 15,
  shroomlight: 15,
  lava: 15,
  flowing_lava: 15,
  end_rod: 14,
  soul_lantern: 10,
  soul_torch: 10,
  soul_campfire: 10,
  lit_pumpkin: 15,
  crying_obsidian: 10,
  magma: 3,
  glow_lichen: 7,
  ochre_froglight: 15,
  verdant_froglight: 15,
  pearlescent_froglight: 15,
  beacon: 15,
  fire: 15,
  soul_fire: 10,
  copper_lantern: 15,
  copper_torch: 14,
  amethyst_cluster: 5,
  firefly_bush: 2,
  redstone_torch: 7,
  enchanting_table: 7,
  conduit: 15,
  lit_furnace: 13,
  lit_blast_furnace: 13,
  lit_smoker: 13,
};
/** ブロック { name, states } の光る強さ(0〜15) */
export const glow = ({ name, states }) =>
  name === 'candle' && states.lit
    ? 3 * (states.candles + 1)
    : +(/^light_block_(\d+)$/.exec(name)?.[1] ?? LIGHT[name] ?? 0);
/** 明かりを、1マスごとに1ずつ弱めながら広げる。lamp[ブロックの番号] = 光る強さ、clear[ブロックの番号] = 光が通るか */
export function spreadLight(cells, lamp, clear, { sy, sz }, L = new Uint8Array(cells.length)) {
  let q = [];
  for (let i = 0; i < cells.length; i++)
    if (lamp[cells[i]]) {
      L[i] = lamp[cells[i]];
      q.push(i);
    }
  const steps = [1, -1, sy, -sy, sy * sz, -sy * sz];
  while (q.length) {
    const next = [];
    for (const i of q)
      for (const d of steps) {
        const j = i + d,
          l = L[i] - 1;
        if (l <= 0 || j < 0 || j >= cells.length || L[j] >= l || !clear[cells[j]]) continue;
        L[j] = l;
        next.push(j);
      }
    q = next;
  }
  return L;
}

import { hexesWithin, hexDistance, type TerrainId } from './world';
import { terrainOfHex } from './territory';
import { mapDims } from './gameSetup';
import improvementsJson from '../../data/improvements.json';
import type { OverworldState } from './state';

const HUMAN_FACTIONS = ['tagalog', 'pintado', 'moro', 'cordillera'];
/** Resource deposits (BV-86): map hexes that hold a resource a deposit improvement can extract. Only Iron exists. Config: improvements.json `ironDeposits` (placeholders). */
const CFG = (improvementsJson as unknown as { ironDeposits: { naturalTerrains: TerrainId[]; chance: number; guaranteeRadius: number; guaranteeTerrain: TerrainId[] } }).ironDeposits;
const hash = (seed: number, hex: number): number => { let h = (Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(hex + 1, 0x85ebca6b)) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0; h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0; return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
export const depositAt = (state: OverworldState, hex: number): string | undefined => state.deposits?.[hex];
export const depositHexes = (state: OverworldState, kind = 'iron'): number[] => Object.entries(state.deposits ?? {}).filter(([, k]) => k === kind).map(([h]) => Number(h)).sort((a, b) => a - b);

/**
 * Generate the deposits (idempotent: existing ones are kept, so a save never changes). Natural deposits are seeded per hex; then every human settlement is
 * guaranteed an Iron deposit within the guarantee radius (placed on the preferred terrain, nearest first) if none is there.
 */
export function ensureDeposits(state: OverworldState): void {
  const { cols, rows } = mapDims(state.setup.mapSize), at = (h: number) => ({ col: h % cols, row: Math.floor(h / cols) });
  if (!state.deposits) { state.deposits = {}; for (let h = 0; h < cols * rows; h++) if (CFG.naturalTerrains.includes(terrainOfHex(state, h)) && hash(state.seed, h) < CFG.chance) state.deposits[h] = 'iron'; }
  const settleHexes = new Set(Object.values(state.settlements).map((s) => s.row * cols + s.col));
  for (const s of Object.values(state.settlements).filter((x) => HUMAN_FACTIONS.includes(x.faction)).sort((a, b) => a.id.localeCompare(b.id))) {
    const near = hexesWithin({ cols, rows }, s, CFG.guaranteeRadius).map((n) => n.row * cols + n.col).filter((h) => !settleHexes.has(h));
    if (near.some((h) => state.deposits![h] === 'iron')) continue;
    for (const terrain of CFG.guaranteeTerrain) {
      const pick = near.filter((h) => terrainOfHex(state, h) === terrain && !state.improvements?.[h]).sort((a, b) => hexDistance(s, at(a)) - hexDistance(s, at(b)) || a - b)[0];
      if (pick !== undefined) { state.deposits[pick] = 'iron'; break; }
    }
  }
}

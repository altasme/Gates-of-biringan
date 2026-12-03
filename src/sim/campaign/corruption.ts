import corruptionJson from '../../data/corruption.json';
import { ASWANG, mapDims } from './gameSetup';
import { neighboursOf, generateWorld, terrainAt } from './world';
import type { OverworldState } from './state';

/**
 * World corruption: a persistent per-hex state (Pure, Corrupted, Blighted) that spreads on Aswang turns. It is a SEPARATE layer from ownership,
 * settlements and faction elimination: spreading never changes an owner, destroys a settlement or eliminates anyone, and complete corruption
 * never decides a victory. The numbers (how many neighbours per source, which terrains resist, when Corrupted becomes Blighted) are PENDING design
 * decisions held as configurable placeholders in src/data/corruption.json; nothing here invents a rate, probability, cleansing, immunity or effect.
 */
export type CorruptionState = 'pure' | 'corrupted' | 'blighted';
export const CORRUPTION = corruptionJson as unknown as { placeholder: boolean; neighborsPerSource: number; sources: ('aswangSettlements' | 'corruptedHexes')[]; ineligibleTerrains: string[]; blightAfterRounds: number | null };

const hexCount = (state: OverworldState): number => { const d = mapDims(state.setup.mapSize); return d.cols * d.rows; };
export const corruptionAt = (state: OverworldState, hexIndex: number): CorruptionState => state.corruption?.[hexIndex] ?? 'pure';
/** Hexes that are not Pure. */
export const corruptedCount = (state: OverworldState): number => Object.keys(state.corruption ?? {}).length;
export const isCorrupted = (state: OverworldState, hexIndex: number): boolean => corruptionAt(state, hexIndex) !== 'pure';

/** Set one hex's state (Pure removes it). Refused outside the map. */
export function setCorruption(state: OverworldState, hexIndex: number, level: CorruptionState): boolean {
  if (!Number.isInteger(hexIndex) || hexIndex < 0 || hexIndex >= hexCount(state)) return false;
  const map = (state.corruption ??= {});
  if (level === 'pure') delete map[hexIndex]; else map[hexIndex] = level;
  return true;
}
/** Mark several hexes (Corrupted unless a level is given). Nothing is changed if any index is off the map. */
export function markCorrupted(state: OverworldState, hexIndices: number[], level: Exclude<CorruptionState, 'pure'> = 'corrupted'): boolean {
  if (hexIndices.some((i) => !Number.isInteger(i) || i < 0 || i >= hexCount(state))) return false;
  for (const i of hexIndices) setCorruption(state, i, level); return true;
}

/** The hexes that spread corruption this Aswang turn: Aswang-owned settlements and/or already corrupted hexes, as configured, in ascending order. */
export function corruptionSources(state: OverworldState): number[] {
  const d = mapDims(state.setup.mapSize), out = new Set<number>();
  if (CORRUPTION.sources.includes('aswangSettlements')) for (const s of Object.values(state.settlements)) if (s.faction === ASWANG) out.add(s.row * d.cols + s.col);
  if (CORRUPTION.sources.includes('corruptedHexes')) for (const k of Object.keys(state.corruption ?? {})) out.add(Number(k));
  return [...out].sort((a, b) => a - b);
}

/**
 * One Aswang turn of spreading: every source (ascending) corrupts its first `neighborsPerSource` eligible neighbours (Pure, inside the map, not an
 * ineligible terrain), lowest index first, so the result is deterministic. Hexes corrupted this turn do not spread until the next. Returns the hexes changed.
 * Called once per Aswang turn by the economy step of the turn engine, and only in modes that enable corruption.
 */
export function spreadCorruption(state: OverworldState): number[] {
  const d = mapDims(state.setup.mapSize), grid = { cols: d.cols, rows: d.rows }, world = CORRUPTION.ineligibleTerrains.length ? generateWorld(state.seed, d.cols, d.rows) : undefined;
  const next = new Set<number>();
  for (const src of corruptionSources(state)) {
    const hex = { col: src % d.cols, row: Math.floor(src / d.cols) };
    const eligible = neighboursOf(grid, hex).map((n) => n.row * d.cols + n.col).filter((i) => corruptionAt(state, i) === 'pure' && !next.has(i) && !(world && CORRUPTION.ineligibleTerrains.includes(terrainAt(world, { col: i % d.cols, row: Math.floor(i / d.cols) })))).sort((a, b) => a - b);
    for (const i of eligible.slice(0, CORRUPTION.neighborsPerSource)) next.add(i);
  }
  const changed = [...next].sort((a, b) => a - b); for (const i of changed) setCorruption(state, i, 'corrupted'); return changed;
}

/** Validation of the saved corruption map (empty = valid). */
export function validateCorruption(state: OverworldState): string[] {
  const out: string[] = [], n = hexCount(state);
  for (const [k, v] of Object.entries(state.corruption ?? {})) { const i = Number(k); if (!Number.isInteger(i) || i < 0 || i >= n) out.push(`corruption: hex ${k} is off the map`); if (v !== 'corrupted' && v !== 'blighted') out.push(`corruption: hex ${k} has state ${String(v)}`); }
  return out;
}

import { FACTIONS } from '../battle/defs';
import { ASWANG, mapDims } from './gameSetup';
import type { OverworldState } from './state';

/**
 * Conquer Mode victory evaluation, with corruption and elimination as SEPARATE persistent states (neither is derived from the other or from
 * settlement ownership). Approved rules: the Aswang win only when EVERY participating human faction has been eliminated (full map corruption
 * alone never decides anything, and humans excluded from the game do not count); humans win by eliminating the Aswang threat.
 * Deliberately NOT designed here (no invented mechanics): how corruption spreads or what it does, what makes a faction eliminated (only an
 * explicit mark is read), and what makes the Aswang eliminated at campaign level (a single unit or one Portal does not). Battle-level
 * victory conditions are untouched. Campaign Mode objectives are separate: this evaluator does not apply to it.
 */
export type VictoryStatus = 'ongoing' | 'aswangVictory' | 'humanVictory';
export interface VictoryReport { applies: boolean; status: VictoryStatus; aliveHumans: string[]; eliminatedHumans: string[]; aswangEliminated: boolean; corruptedHexes: number }

export const isEliminated = (state: OverworldState, faction: string): boolean => (state.eliminated ?? []).includes(faction);
/** Explicitly mark a faction eliminated (for the future elimination system and tests). Only a registered faction; idempotent. */
export function markEliminated(state: OverworldState, faction: string): boolean {
  if (!(faction in FACTIONS)) return false;
  const list = (state.eliminated ??= []); if (!list.includes(faction)) list.push(faction); return true;
}

export const corruptedCount = (state: OverworldState): number => state.corruption?.length ?? 0;
export const isCorrupted = (state: OverworldState, hexIndex: number): boolean => (state.corruption ?? []).includes(hexIndex);
/** Mark hexes corrupted (a persistent map state; no spreading rule exists yet). Only hexes inside the map; idempotent; kept sorted. */
export function markCorrupted(state: OverworldState, hexIndices: number[]): boolean {
  const d = mapDims(state.setup.mapSize), n = d.cols * d.rows; if (hexIndices.some((i) => !Number.isInteger(i) || i < 0 || i >= n)) return false;
  state.corruption = [...new Set([...(state.corruption ?? []), ...hexIndices])].sort((a, b) => a - b); return true;
}

export function evaluateConquerVictory(state: OverworldState): VictoryReport {
  const humans = state.setup.humanFactions, eliminatedHumans = humans.filter((f) => isEliminated(state, f)), aliveHumans = humans.filter((f) => !isEliminated(state, f));
  const aswangEliminated = isEliminated(state, ASWANG), base = { aliveHumans, eliminatedHumans, aswangEliminated, corruptedHexes: corruptedCount(state) };
  if (state.setup.mode !== 'conquer') return { applies: false, status: 'ongoing', ...base };
  if (aliveHumans.length === 0) return { applies: true, status: 'aswangVictory', ...base }; // every participating human faction is gone
  return { applies: true, status: aswangEliminated ? 'humanVictory' : 'ongoing', ...base };
}

/** Validation of the persisted victory-related fields (empty = valid). */
export function validateVictoryFields(state: OverworldState): string[] {
  const out: string[] = [], d = mapDims(state.setup.mapSize), n = d.cols * d.rows;
  for (const f of state.eliminated ?? []) if (!(f in FACTIONS)) out.push(`eliminated: unknown faction ${f}`);
  if (new Set(state.eliminated ?? []).size !== (state.eliminated ?? []).length) out.push('eliminated: duplicate');
  for (const i of state.corruption ?? []) if (!Number.isInteger(i) || i < 0 || i >= n) out.push(`corruption: hex ${i} is off the map`);
  return out;
}

import { FACTIONS } from '../battle/defs';
import { ASWANG } from './gameSetup';
import { corruptedCount, validateCorruption } from './corruption';
import type { OverworldState } from './state';

/**
 * Conquest Mode victory evaluation, with corruption and elimination as SEPARATE persistent states (neither is derived from the other or from
 * settlement ownership). Approved rules: the Aswang win only when EVERY participating human faction has been eliminated (full map corruption
 * alone never decides anything, and humans excluded from the game do not count); humans win by eliminating the Aswang threat.
 * Elimination itself is decided by elimination.ts (a separate evaluator) and corruption by corruption.ts; this file only reads their results. The
 * Aswang being eliminated at campaign level is not modelled yet (a single unit or one Portal does not do it), so only an explicit mark counts. Battle-level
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

export { corruptedCount, isCorrupted, markCorrupted } from './corruption';

export function evaluateConquerVictory(state: OverworldState): VictoryReport {
  const humans = state.setup.humanFactions, eliminatedHumans = humans.filter((f) => isEliminated(state, f)), aliveHumans = humans.filter((f) => !isEliminated(state, f));
  const aswangEliminated = isEliminated(state, ASWANG), base = { aliveHumans, eliminatedHumans, aswangEliminated, corruptedHexes: corruptedCount(state) };
  if (state.setup.mode !== 'conquer') return { applies: false, status: 'ongoing', ...base };
  if (aliveHumans.length === 0) return { applies: true, status: 'aswangVictory', ...base }; // every participating human faction is gone
  return { applies: true, status: aswangEliminated ? 'humanVictory' : 'ongoing', ...base };
}

/** Validation of the persisted victory-related fields (empty = valid). */
export function validateVictoryFields(state: OverworldState): string[] {
  const out: string[] = [];
  for (const f of state.eliminated ?? []) if (!(f in FACTIONS)) out.push(`eliminated: unknown faction ${f}`);
  if (new Set(state.eliminated ?? []).size !== (state.eliminated ?? []).length) out.push('eliminated: duplicate');
  if (state.outcome && !['aswangVictory', 'humanVictory'].includes(state.outcome.status)) out.push('outcome: unknown status');
  if (state.finalResult && !['victory', 'defeat'].includes(state.finalResult.kind)) out.push('finalResult: unknown kind');
  return [...out, ...validateCorruption(state)];
}

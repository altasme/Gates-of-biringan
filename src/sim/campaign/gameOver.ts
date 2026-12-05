import { ASWANG } from './gameSetup';
import { isEliminated } from './victory';
import type { OverworldState } from './state';

/**
 * The end of a Conquest Mode game, from the player's side. Uses only the existing approved rules (faction elimination and Conquest victory); it adds
 * no condition of its own. The player is DEFEATED if their faction is eliminated or the Aswang have won by eliminating every participating human
 * faction; the player has WON when the humans have won by eliminating the Aswang threat and the player's faction still stands. The result is recorded
 * once on the state, is saved with it, and nothing can be played afterwards.
 */
export interface FinalResult { kind: 'victory' | 'defeat'; reason: 'aswangEliminated' | 'playerEliminated' | 'aswangVictory'; round: number; /** The game-over screen has been shown once. */ shown?: boolean }

export function playerResult(state: OverworldState): Omit<FinalResult, 'shown'> | undefined {
  if (state.setup.mode !== 'conquer') return undefined;
  if (state.outcome?.status === 'aswangVictory') return { kind: 'defeat', reason: 'aswangVictory', round: state.outcome.round };
  if (isEliminated(state, state.setup.playerFaction)) return { kind: 'defeat', reason: 'playerEliminated', round: state.turn };
  if (state.outcome?.status === 'humanVictory' || isEliminated(state, ASWANG)) return { kind: 'victory', reason: 'aswangEliminated', round: state.outcome?.round ?? state.turn };
  return undefined;
}

export const isGameOver = (state: OverworldState): boolean => !!state.finalResult;

/** Record the final result the first time it exists. Returns true only for that first time (so the game ends once). */
export function concludeGame(state: OverworldState): boolean {
  if (state.finalResult) return false;
  const r = playerResult(state); if (!r) return false;
  state.finalResult = { ...r }; return true;
}

/** Mark the game-over screen as shown (once per completed game). Returns true if it was not shown before. */
export function markGameOverShown(state: OverworldState): boolean { if (!state.finalResult || state.finalResult.shown) return false; state.finalResult.shown = true; return true; }

export const GAME_OVER_TEXT: Record<FinalResult['reason'], { title: string; message: string }> = {
  aswangEliminated: { title: 'VICTORY', message: 'The Aswang threat has been eliminated. The land is safe.' },
  playerEliminated: { title: 'DEFEAT', message: 'Your faction has been eliminated: no settlements, no armies and no forces left.' },
  aswangVictory: { title: 'DEFEAT', message: 'Every human faction has fallen. The Aswang rule the land.' },
};

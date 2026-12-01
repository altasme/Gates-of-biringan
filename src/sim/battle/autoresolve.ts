import { playerAI } from './BattleAI';
import { createBattle, resultOf, step } from './BattleSim';
import type { BattleResult, BattleState, Scenario } from './types';

/** Autoresolve = the same simulation, headless, with the battle AI driving the player (SPEC §4.4). */
export function autoresolve(scenario: Scenario | string, seed: number): { result: BattleResult; state: BattleState } {
  const state = createBattle(scenario, seed, false);
  while (!state.outcome) {
    playerAI(state);
    step(state);
  }
  return { result: resultOf(state), state };
}

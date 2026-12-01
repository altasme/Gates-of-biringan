import { balance } from '../../data/types';
import { applyFieldCommand, canDeploy, createField, deployRegiment, FIELD_STEP, isOver, resultOf, stepField, type FieldResult } from './FieldSim';
import { FIELD_TEST } from './defs';
import type { FieldSetup, FieldState } from './types';

/** Front-line first: cheap melee regiments, then the heavy, support and archers. */
const PRIORITY = ['batukan', 'tigbangkaw', 'tamingan', 'tigpana', 'babaylan'];

/** Battle AI for the player side: deploys whatever it can and advances. Used for autoresolve and balance runs; the human uses the same commands. */
export function playerAI(s: FieldState): void {
  if (isOver(s)) return;
  for (const id of PRIORITY) if (canDeploy(s, id) === 'ok') { deployRegiment(s, id); break; }
  if (s.deployCount > 0 && s.order === 'hold') applyFieldCommand(s, { type: 'order', order: 'advance' });
}

/** Autoresolve = the same simulation, headless, with the battle AI driving the player, capped at 10 simulated minutes (SPEC §4.4). */
export function autoresolveField(setup: FieldSetup = FIELD_TEST, seed = 1): { result: FieldResult; state: FieldState } {
  const s = createField(setup, seed, false);
  const cap = balance.battle.autoresolveCapMinutes * 60;
  while (!isOver(s) && s.time < cap) { playerAI(s); stepField(s, FIELD_STEP); }
  return { result: resultOf(s), state: s };
}

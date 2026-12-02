import { balance } from '../../data/types';
import { applyFieldCommand, canDeploy, createField, deployRegiment, FIELD_STEP, isOver, rally, resultOf, stepField, type FieldResult } from './FieldSim';
import { FIELD_TEST } from './defs';
import type { FieldSetup, FieldState } from './types';

/** Battle AI for the player side: deploys the unit type it has most of left (affordable first), rallies a wavering army and advances. Used for autoresolve and balance runs; the human uses the same commands. */
export function playerAI(s: FieldState, initial: Record<string, number>): void {
  if (isOver(s)) return;
  if (s.morale < 45 && s.rallyCooldown <= 0) rally(s);
  let best: { id: string; ratio: number } | undefined;
  for (const id of Object.keys(initial)) {
    if (canDeploy(s, id) !== 'ok') continue;
    const ratio = s.reserve.filter((r) => r.defId === id).length / (initial[id] as number);
    if (!best || ratio > best.ratio + 1e-9) best = { id, ratio };
  }
  if (best) deployRegiment(s, best.id);
  if (s.deployCount > 0 && s.order === 'hold') applyFieldCommand(s, { type: 'order', order: 'advance' });
}

/** The starting quantities of each unit type, for the AI's proportions. */
export const initialQuantities = (s: FieldState): Record<string, number> =>
  s.reserve.reduce<Record<string, number>>((m, r) => ({ ...m, [r.defId]: (m[r.defId] ?? 0) + 1 }), {});

/** Autoresolve = the same simulation, headless, with the battle AI driving the player, capped at 10 simulated minutes (SPEC §4.4). */
export function autoresolveField(setup: FieldSetup = FIELD_TEST, seed = 1): { result: FieldResult; state: FieldState } {
  const s = createField(setup, seed, false);
  const initial = initialQuantities(s);
  const cap = balance.battle.autoresolveCapMinutes * 60;
  while (!isOver(s) && s.time < cap) { playerAI(s, initial); stepField(s, FIELD_STEP); }
  return { result: resultOf(s), state: s };
}

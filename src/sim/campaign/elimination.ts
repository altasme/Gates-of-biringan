import { ASWANG } from './gameSetup';
import { garrisonOf, jobsOf, recruitableClasses } from './recruitment';
import { evaluateConquerVictory, isEliminated, markEliminated } from './victory';
import type { OverworldState } from './state';

/**
 * Faction elimination: its OWN evaluator, separate from battle victory and from Conquer Mode victory (victory.ts reads what this records).
 * A human faction is eliminated only when ALL of these hold: it owns no settlement, it has no surviving army, and it cannot deploy or generate
 * more forces. Losing the capital, all settlements while an army lives, all armies while a settlement stands, or having a settlement corrupted
 * does not eliminate anyone; a settlement that changed owner no longer counts for its old owner.
 */
export const ownedSettlements = (state: OverworldState, faction: string) => Object.values(state.settlements).filter((s) => s.faction === faction);
export const survivingArmies = (state: OverworldState, faction: string) => Object.values(state.armies).filter((a) => a.faction === faction);

/**
 * Ways a faction can still bring forces: an operational settlement that can recruit, squads in training, and recruited squads waiting to be assigned
 * (all three live in settlements, so a faction with no settlement has none). Future sources (reserves, reinforcements) are registered here and keep a
 * faction alive automatically.
 */
export const FORCE_SOURCES: ((state: OverworldState, faction: string) => boolean)[] = [
  (state, faction) => ownedSettlements(state, faction).some((s) => recruitableClasses(s).length > 0), // an operational settlement that can recruit (every human settlement can raise Infantry)
  (state, faction) => ownedSettlements(state, faction).some((s) => jobsOf(s).length > 0), // squads still in training
  (state, faction) => ownedSettlements(state, faction).some((s) => garrisonOf(s).length > 0), // recruited squads not yet given to an army
];
export const canGenerateForces = (state: OverworldState, faction: string): boolean => FORCE_SOURCES.some((source) => source(state, faction));

export const humanEliminatedByRule = (state: OverworldState, faction: string): boolean =>
  ownedSettlements(state, faction).length === 0 && survivingArmies(state, faction).length === 0 && !canGenerateForces(state, faction);

/**
 * The Aswang as a whole cannot be judged yet: their campaign presence (Portals, Lord, territory, ability to summon) is not modelled on the map, and
 * killing one unit, defeating one army or destroying one Portal is not elimination. So this never reports them eliminated by itself; only an explicit
 * mark (`markEliminated`) does, until that dependency exists.
 */
export const aswangEliminationStatus = (state: OverworldState): { eliminated: boolean; blockedBy?: string } =>
  isEliminated(state, ASWANG) ? { eliminated: true } : { eliminated: false, blockedBy: 'the Aswang campaign presence (Portals, Lord, territory, summoning) is not modelled' };

/**
 * Re-evaluate every participating human faction and record new eliminations (permanent: nothing can bring a faction back). Then Conquer victory is
 * evaluated from the result, and the first decisive outcome is recorded on the state. Call after ownership, settlement or army changes. Returns the
 * factions newly eliminated.
 */
export function updateEliminations(state: OverworldState): string[] {
  const fresh = state.setup.humanFactions.filter((f) => !isEliminated(state, f) && humanEliminatedByRule(state, f));
  for (const f of fresh) markEliminated(state, f);
  const r = evaluateConquerVictory(state);
  if (r.applies && r.status !== 'ongoing' && !state.outcome) state.outcome = { status: r.status, round: state.turn };
  return fresh;
}

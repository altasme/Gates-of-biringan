import { RESOURCES, type Resource } from './catalog';
import { productionOf, progressConstruction, managed } from './buildings';
import { credit } from './inventory';
import { endPlayerTurn, type TurnEvent } from './turnManager';
import { settlementsOf, type OverworldState } from './state';

/**
 * Settlement production and construction for ONE faction, at the start of that faction's turn, in ascending settlement id. Only that faction's
 * settlements are processed and a faction is processed once per round (guarded by `economyRound`, which is saved), so a reload or a repeated
 * call never doubles production or construction. A building finished this turn starts producing next turn.
 */
export function processFactionEconomy(state: OverworldState, faction: string): void {
  if (state.turnState.economyRound[faction] === state.turn) return;
  for (const s of settlementsOf(state, faction)) {
    if (!managed(s)) continue;
    const prod = productionOf(s);
    for (const r of RESOURCES) credit(state, s, r as Resource, prod[r] ?? 0);
    progressConstruction(state, s);
  }
  state.turnState.economyRound[faction] = state.turn;
}

/** The player ends their turn: the faction queue runs (AI factions and the Aswang act or no-op) until the player's next turn. Returns the events for the interface to play. */
export const advanceTurn = (state: OverworldState): TurnEvent[] => endPlayerTurn(state);

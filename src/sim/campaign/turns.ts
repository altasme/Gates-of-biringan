import { RESOURCES, type Resource } from './catalog';
import { productionOf, progressConstruction, managed } from './buildings';
import { refreshMovement } from './armies';
import { credit } from './inventory';
import { settlementsOf, type OverworldState } from './state';

/**
 * The single campaign-turn function (the turn manager step extends this one: faction order, the Aswang last, day and night). For now one
 * turn means: every managed settlement, in ascending id, produces from its ACTIVE buildings, then its construction advances. A building
 * finished this turn starts producing next turn.
 */
export function advanceTurn(state: OverworldState): void {
  for (const s of settlementsOf(state)) {
    if (!managed(s)) continue;
    const prod = productionOf(s);
    for (const r of RESOURCES) credit(state, s, r as Resource, prod[r] ?? 0);
    progressConstruction(state, s);
  }
  state.turn += 1;
  refreshMovement(state, state.faction); // only the player faction's armies, at the start of its next turn; the future turn manager calls this per faction
}

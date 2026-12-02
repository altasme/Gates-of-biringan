import { RESOURCES, type Resource } from './catalog';
import { productionOf, progressConstruction, managed } from './buildings';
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
}

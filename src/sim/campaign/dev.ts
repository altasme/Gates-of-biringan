import type { OverworldState } from './state';

/**
 * DEVELOPMENT / TESTING ONLY. This is NOT a gameplay mechanic and is not reachable by players: population growth is a pending, unapproved
 * system, so the tier-upgrade population requirements (25, 50, 100, 200) cannot be met from the starting 20. This sets a settlement's
 * population directly so every tier transition can be tested. The panel shows its button only when the page URL has `?dev=1`.
 * UNRESOLVED (see docs/DECISIONS.md BV-51): the real progression needs an approved population system or revised requirement values.
 */
export function devSetPopulation(state: OverworldState, settlementId: string, population: number): boolean {
  const s = state.settlements[settlementId]; if (!s || !Number.isFinite(population) || population < 0) return false;
  s.population = Math.floor(population); return true;
}

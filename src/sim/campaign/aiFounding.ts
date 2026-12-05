import { armiesList, moveArmy } from './armies';
import { foundingConfigured, foundingCost, foundSettlement, siteProblems } from './founding';
import { shortOf } from './inventory';
import { mapDims } from './gameSetup';
import type { Knowledge } from './fog';
import type { Offset } from './hex';
import type { Army, OverworldState } from './state';
import { hexDistance, hexesWithin } from './world';

/** How far from its own settlements an AI faction looks for a site. A planning radius, not a rule. */
export const FOUNDING_SEARCH_RADIUS = 6;
/** An AI heuristic, not a rule: it founds only while it has at least this many squads per settlement it already holds (the starting army's size), so expansion keeps pace with the military. */
export const SQUADS_PER_SETTLEMENT = 3;

/** The best legal site for a faction: explored, every approved site rule met, the nearest to its own settlements first (compact growth), then by row and column. */
export function bestSite(state: OverworldState, faction: string): Offset | undefined {
  const d = mapDims(state.setup.mapSize), own = Object.values(state.settlements).filter((s) => s.faction === faction); if (!own.length) return undefined;
  const seen = new Set<number>(), cands: { h: Offset; near: number }[] = [];
  for (const s of own) for (const h of hexesWithin(d, s, FOUNDING_SEARCH_RADIUS)) { const k = h.row * d.cols + h.col; if (seen.has(k)) continue; seen.add(k); if (siteProblems(state, faction, h).length === 0) cands.push({ h, near: Math.min(...own.map((o) => hexDistance(o, h))) }); }
  cands.sort((a, b) => a.near - b.near || a.h.row - b.h.row || a.h.col - b.h.col); return cands[0]?.h;
}

/**
 * A deliberate AI decision, never automatic: a human AI faction looks to found a settlement only when founding is approved and configured, it can pay the
 * cost, its military keeps pace (at least SQUADS_PER_SETTLEMENT squads per settlement it holds), no enemy army is near any of its settlements, and a legal explored site exists.
 * It then sends its nearest army there (the same legal movement as everyone) and founds on arrival; costs, spacing, territory and population are enforced by `foundSettlement`.
 * Returns the army that is busy founding (so the caller does not also give it a military order) and whether a settlement was founded this turn.
 */
export function aiFound(state: OverworldState, faction: string, know: Knowledge, threatRadius: number, stepToward: (state: OverworldState, army: Army, target: Offset) => Offset | undefined): { busy?: string; founded: boolean } {
  if (!foundingConfigured()) return { founded: false };
  const mine = armiesList(state).filter((a) => a.faction === faction), homes = Object.values(state.settlements).filter((x) => x.faction === faction);
  if (!mine.length || mine.reduce((n, a) => n + a.squads.length, 0) < SQUADS_PER_SETTLEMENT * homes.length) return { founded: false }; // expansion keeps pace with the military: the starting garrison size for every settlement it holds
  if (shortOf(state, faction, foundingCost()).length) return { founded: false };
  if (armiesList(state).some((e) => e.faction !== faction && know.sees(e) && homes.some((h) => hexDistance(e, h) <= threatRadius))) return { founded: false };
  const site = bestSite(state, faction); if (!site) return { founded: false };
  const army: Army = [...mine].sort((a, b) => hexDistance(a, site) - hexDistance(b, site) || (a.id < b.id ? -1 : 1))[0]!;
  if (army.col === site.col && army.row === site.row) return { busy: army.id, founded: foundSettlement(state, faction, site).ok };
  if (army.remainingMovement < 1) return { busy: army.id, founded: false };
  const step = stepToward(state, army, site); if (step && moveArmy(state, army.id, step).ok) { const here = state.armies[army.id]!; if (here.col === site.col && here.row === site.row) return { busy: army.id, founded: foundSettlement(state, faction, site).ok }; }
  return { busy: army.id, founded: false };
}

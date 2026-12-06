import { atWar } from './diplomacy';
import { armiesList, moveArmy } from './armies';
import { foundingConfigured, foundingCost, foundSettlement, siteProblems } from './founding';
import { shortOf } from './inventory';
import { mapDims } from './gameSetup';
import type { Knowledge } from './fog';
import { lastKnownEnemies } from './intel';
import type { Offset } from './hex';
import type { Army, OverworldState } from './state';
import { hexDistance, hexesWithin } from './world';

/** How far from its own settlements an AI faction looks for a site. A planning radius, not a rule. */
export const FOUNDING_SEARCH_RADIUS = 6;
/** Basic defensive reserve (director decision register): one squad per settlement the faction already holds. Threats raise the requirement (see `reserveRequired`). */
export const RESERVE_SQUADS_PER_SETTLEMENT = 1;

/** The best legal site for a faction: explored, every approved site rule met, the nearest to its own settlements first (compact growth), then by row and column. */
export function bestSite(state: OverworldState, faction: string): Offset | undefined {
  const d = mapDims(state.setup.mapSize), own = Object.values(state.settlements).filter((s) => s.faction === faction); if (!own.length) return undefined;
  const seen = new Set<number>(), cands: { h: Offset; near: number }[] = [];
  for (const s of own) for (const h of hexesWithin(d, s, FOUNDING_SEARCH_RADIUS)) { const k = h.row * d.cols + h.col; if (seen.has(k)) continue; seen.add(k); if (siteProblems(state, faction, h).length === 0) cands.push({ h, near: Math.min(...own.map((o) => hexDistance(o, h))) }); }
  cands.sort((a, b) => a.near - b.near || a.h.row - b.h.row || a.h.col - b.h.col); return cands[0]?.h;
}

/** Squads the faction keeps in reserve: the squads waiting in its settlements plus every army's squads, not counting the army sent to found (`except`). */
export function reserveSquads(state: OverworldState, faction: string, except?: string): number {
  return armiesList(state).filter((a) => a.faction === faction && a.id !== except).reduce((n, a) => n + a.squads.length, 0) + Object.values(state.settlements).filter((x) => x.faction === faction).reduce((n, x) => n + (x.garrison?.length ?? 0), 0);
}
/**
 * Squads the faction should keep at home before it expands: the basic reserve (one per settlement) plus, for each settlement, the squads of the strongest
 * enemy army it sees or remembers within `threatRadius` of it (Aswang and human alike): an AI heuristic that matches the nearest known threat squad for squad,
 * not a rule. Enemy forces it cannot see and does not remember do not count (no peeking).
 */
export function reserveRequired(state: OverworldState, faction: string, know: Knowledge, threatRadius: number): number {
  const homes = Object.values(state.settlements).filter((x) => x.faction === faction), seen = armiesList(state).filter((e) => atWar(state, faction, e.faction) && know.sees(e)), remembered = lastKnownEnemies(state, faction, homes[0] ?? { col: 0, row: 0 });
  let need = 0;
  for (const h of homes) {
    const near = [...seen.filter((e) => hexDistance(e, h) <= threatRadius).map((e) => e.squads.length), ...remembered.filter((m) => !state.armies[m.armyId] ? false : hexDistance(m, h) <= threatRadius && !seen.some((e) => e.id === m.armyId)).map((m) => m.squads)];
    need += RESERVE_SQUADS_PER_SETTLEMENT + (near.length ? Math.max(...near) : 0);
  }
  return need;
}

/**
 * A deliberate AI decision, never automatic: a human AI faction looks to found a settlement only when founding is approved and configured, it can pay the
 * cost, a legal explored site exists, and its defence stays sound WITHOUT the army that goes to found: at least one squad per settlement it holds plus the
 * squads that the enemies it sees or remembers near its settlements call for (`reserveRequired`); no founding at all while an enemy is within the threat radius
 * of any of its settlements. It sends the best-placed army that can be spared (the same legal movement as everyone) and founds on arrival; costs, spacing,
 * territory and population are enforced by `foundSettlement`. Returns the army that is busy founding (so the caller does not also give it a military order)
 * and whether a settlement was founded this turn.
 */
export function aiFound(state: OverworldState, faction: string, know: Knowledge, threatRadius: number, stepToward: (state: OverworldState, army: Army, target: Offset) => Offset | undefined): { busy?: string; founded: boolean } {
  if (!foundingConfigured()) return { founded: false };
  const mine = armiesList(state).filter((a) => a.faction === faction), homes = Object.values(state.settlements).filter((x) => x.faction === faction);
  if (!mine.length) return { founded: false };
  if (shortOf(state, faction, foundingCost()).length) return { founded: false };
  if (armiesList(state).some((e) => atWar(state, faction, e.faction) && know.sees(e) && homes.some((h) => hexDistance(e, h) <= threatRadius))) return { founded: false };
  const site = bestSite(state, faction); if (!site) return { founded: false };
  const need = reserveRequired(state, faction, know, threatRadius);
  const army: Army | undefined = [...mine].sort((a, b) => hexDistance(a, site) - hexDistance(b, site) || (a.id < b.id ? -1 : 1)).find((a) => reserveSquads(state, faction, a.id) >= need); // an army whose absence leaves the reserve intact
  if (!army) return { founded: false };
  if (army.col === site.col && army.row === site.row) return { busy: army.id, founded: foundSettlement(state, faction, site).ok };
  if (army.remainingMovement < 1) return { busy: army.id, founded: false };
  const step = stepToward(state, army, site); if (step && moveArmy(state, army.id, step).ok) { const here = state.armies[army.id]!; if (here.col === site.col && here.row === site.row) return { busy: army.id, founded: foundSettlement(state, faction, site).ok }; }
  return { busy: army.id, founded: false };
}

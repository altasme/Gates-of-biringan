import { armiesList } from './armies';
import { mapDims } from './gameSetup';
import type { Offset } from './hex';
import type { OverworldState } from './state';

/**
 * Per-faction intelligence (director's Aswang/human AI brief): what a faction last SAW of its enemies, kept apart for every faction and never shared.
 *  - `intel[observer][armyId]`: the hex where the observer last saw that enemy army, and when. It changes only while the observer can see that hex or
 *    the army; while the enemy is hidden it is NOT updated and the enemy's real movements are not revealed. When the observer sees the remembered hex
 *    and the army is not there, the sighting is dropped (the hunters have to look elsewhere).
 *  - `portalsKnown[observer][portalId]`: the status of each Portal the observer has discovered, as last seen (only a visible Portal updates it).
 * Both are saved with the game (optional fields). With fog of war off everything is visible, so nothing is recorded and nothing is needed.
 */
export interface Sighting { armyId: string; faction: string; col: number; row: number; round: number; squads: number }
export type PortalStatus = 'active' | 'destroyed';

/** Fold what `observer` sees right now (the hex indices `vis`) into its intelligence. Called by `updateExploration` (fog on only), once per observer. */
export function updateIntelFor(state: OverworldState, observer: string, vis: Set<number>): void {
  const d = mapDims(state.setup.mapSize), at = (h: Offset): number => h.row * d.cols + h.col;
  const mine = ((state.intel ??= {})[observer] ??= {}), kp = ((state.portalsKnown ??= {})[observer] ??= {}), seenNow = new Set<string>();
  for (const a of armiesList(state)) if (a.faction !== observer && vis.has(at(a))) { seenNow.add(a.id); mine[a.id] = { armyId: a.id, faction: a.faction, col: a.col, row: a.row, round: state.turn, squads: a.squads.length }; }
  for (const [id, s] of Object.entries(mine)) if (!seenNow.has(id) && (!state.armies[id] || vis.has(at(s)))) delete mine[id]; // the army is gone, or its remembered hex is in view and it is not there
  for (const p of state.portals ?? []) if (vis.has(at(p))) kp[p.id] = p.active ? 'active' : 'destroyed';
}

/** What this faction last saw of enemy armies, nearest to `from` first (ties by army id). */
export function lastKnownEnemies(state: OverworldState, faction: string, from: Offset, factions?: (f: string) => boolean): Sighting[] {
  const dist = (s: Sighting): number => { const dc = s.col - from.col, dr = s.row - from.row; return dc * dc + dr * dr; };
  return Object.values(state.intel?.[faction] ?? {}).filter((s) => !factions || factions(s.faction)).sort((a, b) => dist(a) - dist(b) || (a.armyId < b.armyId ? -1 : 1));
}
/** Portals this faction has discovered and last saw (or still believes to be) active. */
export const knownActivePortals = (state: OverworldState, faction: string) => (state.portals ?? []).filter((p) => state.portalsKnown?.[faction]?.[p.id] === 'active').sort((a, b) => (a.id < b.id ? -1 : 1));
/** The status of a Portal as the faction last saw it, or undefined when it has not discovered it. */
export const portalStatusFor = (state: OverworldState, faction: string, portalId: string): PortalStatus | undefined => state.portalsKnown?.[faction]?.[portalId];

import { fogAt, fogActive } from '../fog';
import { mapDims } from '../gameSetup';
import { factionStockAll } from '../inventory';
import { Object_values } from './util';
import type { Resource } from '../catalog';
import type { Offset } from '../hex';
import type { OverworldState } from '../state';
import { buildReport } from './aggregator';
import type { ReportEvent, TurnReportState } from './types';

/**
 * The campaign event recorder. A CYCLE runs from the player's turn (once its start-of-turn processing is done) to the player's next turn (after that turn's
 * processing): the player's own actions, every other faction's turn, then the income and completed work of the new turn. It is opened and closed ONLY by the
 * turn manager at those points, each guarded by the cycle id, so a reload or a repeated call never opens, closes or reports a cycle twice. Everything here
 * is a no-op when no cycle is open (headless tools and tests that never reach a player turn pay nothing).
 */
export const MAX_EVENTS = 4000;
const playerOf = (s: OverworldState): string => s.setup.playerFaction;
export const reportState = (s: OverworldState): TurnReportState => (s.turnReport ??= { nextCycleId: 1, shown: [] });

/** Soldiers standing in the player's armies and garrisons (military personnel in the field; not a second count of population). */
export function soldiersOf(state: OverworldState, faction: string): number {
  let n = 0;
  for (const a of Object_values(state.armies)) if (a.faction === faction) for (const q of a.squads) n += q.soldiers;
  for (const s of Object_values(state.settlements)) if (s.faction === faction) for (const q of s.garrison ?? []) n += q.soldiers;
  return n;
}
export const populationOf = (state: OverworldState, faction: string): number => Object_values(state.settlements).filter((s) => s.faction === faction).reduce((n, s) => n + s.population, 0);

/** Did the report's player see this hex at this moment? Always true for the player's own faction; with fog off everything is visible. */
export function seenByPlayer(state: OverworldState, hex: Offset, faction?: string): boolean {
  if (faction !== undefined && faction === playerOf(state)) return true;
  if (!fogActive(state)) return true;
  return fogAt(state, playerOf(state), hex) === 'visible';
}

/** Has the player explored (or does it see) this hex index? Used so world events (Blight) never reveal unexplored ground. */
export function knownByPlayer(state: OverworldState, index: number): boolean {
  if (!fogActive(state)) return true; const cols = (state.setup.mapSize ? mapDims(state.setup.mapSize).cols : 0);
  return fogAt(state, playerOf(state), { col: index % cols, row: Math.floor(index / cols) }) !== 'unexplored';
}
export const cycleOpen = (state: OverworldState): boolean => !!state.turnReport?.cycle;
/** Record one event in the open cycle (nothing if none is open). */
export function rec(state: OverworldState, e: ReportEvent): void {
  const c = state.turnReport?.cycle; if (!c || c.events.length >= MAX_EVENTS) return;
  c.events.push(e);
}
/** Record resource movement for the player only (the report shows the player's own books). */
export function recResource(state: OverworldState, faction: string, resource: Resource, amount: number, kind: 'income' | 'spend', tag: string): void {
  if (!state.turnReport?.cycle || amount === 0 || faction !== playerOf(state)) return;
  rec(state, { t: 'resource', faction, resource, amount, kind, tag });
}

/** Open a new cycle with the starting balances. Does nothing if one is already open (so it can never be opened twice). */
export function openCycle(state: OverworldState): void {
  const r = reportState(state); if (r.cycle) return;
  const f = playerOf(state);
  r.cycle = { id: r.nextCycleId++, start: { round: state.turn, stock: factionStockAll(state, f), population: populationOf(state, f), soldiers: soldiersOf(state, f) }, events: [], spotted: [] };
}
/**
 * Close the open cycle into a finished report awaiting the player. Exactly once per cycle (the cycle is removed as it closes). A report that was never
 * dismissed is replaced only by the next one (never stacked), and a cycle id already shown is never shown again.
 */
export function closeCycle(state: OverworldState): void {
  const r = state.turnReport; const c = r?.cycle; if (!r || !c) return;
  delete r.cycle;
  if (r.shown.includes(c.id)) return;
  r.pending = buildReport(state, c);
}
/** The player has read the pending report: it is marked shown and cleared. */
export function acknowledgeReport(state: OverworldState): void {
  const r = state.turnReport; if (!r?.pending) return;
  if (!r.shown.includes(r.pending.cycleId)) r.shown.push(r.pending.cycleId); if (r.shown.length > 50) r.shown.splice(0, r.shown.length - 50);
  delete r.pending;
}
/** The report to show now, or undefined: only on the player's own turn, never while a battle is waiting to be fought. */
export function reportToShow(state: OverworldState, playerTurn: boolean): ReturnType<typeof buildReport> | undefined {
  const p = state.turnReport?.pending; if (!p || !playerTurn || state.pendingBattle || state.turnReport?.shown.includes(p.cycleId)) return undefined;
  return p;
}

/** Hostile armies the player can see now that it had not yet been told about this cycle become 'spotted' events (a real visibility change). */
export function noteSightings(state: OverworldState): void {
  const c = state.turnReport?.cycle; if (!c) return; const me = playerOf(state);
  for (const a of Object_values(state.armies)) {
    if (a.faction === me || c.spotted.includes(a.id)) continue;
    if (seenByPlayer(state, a)) { c.spotted.push(a.id); rec(state, { t: 'spotted', faction: a.faction, armyId: a.id, hex: { col: a.col, row: a.row } }); }
  }
}

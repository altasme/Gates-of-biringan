import hordeJson from '../../data/horde.json';
import { getDef, rosterOf } from '../battle/defs';
import { createArmy, MAX_SQUADS, armiesAt, armiesList, movementAllowanceFor } from './armies';
import { activePortals, type Portal } from './corruption';
import { ASWANG } from './gameSetup';
import type { OverworldState } from './state';

/**
 * The Aswang horde (approved hybrid model): ACTIVE Portals generate forces over time and the rate escalates with campaign progress. Generated forces
 * become real Aswang campaign armies on the Portal's hex (the same army system as everyone else: at most 10 squads each, so a big horde is several
 * armies, every squad with a unique stable id). A destroyed Portal contributes nothing; Corrupted hexes generate nothing; no other source exists.
 * APPROVED defaults (src/data/horde.json, all configurable): interval 3 Aswang turns, 1 Corrupted Soul squad per Portal, the interval drops by 1 every
 * 5 campaign rounds down to a minimum of 1 (rounds 1-5 every 3, 6-10 every 2, 11+ every turn). The last generation round is saved in the state
 * (`hordeLastRound`), so a reload never double-generates; a generation is due when `round - hordeLastRound >= intervalFor(round)` (interpretation: the first is on the 3rd Aswang turn).
 */
export interface HordeConfig { generationIntervalTurns: number | null; squadsPerPortal: number | null; escalation: { everyRounds: number | null; intervalReduction: number | null; minimumInterval: number | null }; maxSoldiers: number | null; composition: string[] | null; portalsRebuildable: boolean | null }
const DEFAULT = hordeJson as unknown as HordeConfig & { status: string };
export let HORDE: HordeConfig = structuredClone(DEFAULT);
/** For tests and for tuning: replace some parameters, or restore the data file's values. */
export const setHordeConfig = (patch: Partial<HordeConfig>): void => { HORDE = { ...HORDE, ...patch, escalation: { ...HORDE.escalation, ...(patch.escalation ?? {}) } }; };
export const resetHordeConfig = (): void => { HORDE = structuredClone(DEFAULT); };

/** Approved extra force-generation sources, registered here (none are approved yet). A source says how many extra squads it makes this round at which hex. */
export const HORDE_SOURCES: ((state: OverworldState) => { col: number; row: number; squads: number }[])[] = [];

/** Is the horde configured enough to generate? (interval and squads per Portal are needed.) */
export const hordeConfigured = (): boolean => HORDE.generationIntervalTurns !== null && HORDE.generationIntervalTurns >= 1 && HORDE.squadsPerPortal !== null && HORDE.squadsPerPortal >= 0;

/** Squads one Portal makes at a generation (the approved escalation reduces the INTERVAL, not the squad count). */
export const squadsPerGeneration = (): number => HORDE.squadsPerPortal ?? 0;
/** Aswang turns between generations in this round: the base interval, reduced by `intervalReduction` every `everyRounds` rounds, never below the minimum. */
export function intervalFor(round: number): number {
  const base = HORDE.generationIntervalTurns ?? 1, e = HORDE.escalation, steps = e.everyRounds ? Math.floor(Math.max(0, round - 1) / e.everyRounds) : 0;
  return Math.max(e.minimumInterval ?? 1, base - steps * (e.intervalReduction ?? 0));
}
/** The Aswang's line-up of units: the configured composition, or the roster in order (the Lord is not a troop). */
export const hordeUnits = (): string[] => HORDE.composition ?? rosterOf(ASWANG).filter((u) => u.classId !== null && !u.tags.includes('aswang_lord')).map((u) => u.id);
export const aswangSoldiers = (state: OverworldState): number => armiesList(state).filter((a) => a.faction === ASWANG).reduce((n, a) => n + a.squads.reduce((m, q) => m + q.soldiers, 0), 0);

/** Anything that can still make Aswang forces: an active Portal or a registered extra source. */
export const generationSources = (state: OverworldState): number => activePortals(state).length + HORDE_SOURCES.reduce((n, f) => n + f(state).length, 0);

/** Put `count` fresh full-size squads on a hex as Aswang armies: fill an Aswang army already there first, then new armies, never above 10 squads. Returns the squads made. */
function deploy(state: OverworldState, hex: { col: number; row: number }, count: number, cursor: { i: number }): number {
  const units = hordeUnits(); if (!units.length || count <= 0) return 0; let made = 0;
  while (count > 0) {
    if (HORDE.maxSoldiers !== null && aswangSoldiers(state) >= HORDE.maxSoldiers) break; // the capacity cap
    const unitId = units[cursor.i++ % units.length]!; if (getDef(unitId).faction !== ASWANG) break;
    let army = armiesAt(state, hex).find((a) => a.faction === ASWANG && a.squads.length < MAX_SQUADS);
    if (!army) army = createArmy(state, ASWANG, hex, []);
    army.squads.push({ id: `squad-${state.nextSquadId++}`, unitId, soldiers: getDef(unitId).troops }); made++; count--;
    army.movementAllowance = movementAllowanceFor(army.squads.length); army.remainingMovement = Math.min(army.remainingMovement, army.movementAllowance);
  }
  return made;
}

/**
 * One Aswang turn of generation (called once per round from the guarded economy step): every active Portal in ascending id, then the extra sources,
 * make their squads when the (escalating) interval is due. Does nothing until the parameters are configured. Records that the Aswang have had a presence.
 */
export function generateHorde(state: OverworldState): number {
  if (activePortals(state).length || armiesList(state).some((a) => a.faction === ASWANG)) state.aswangEverPresent = true;
  if (!hordeConfigured() || state.turn - (state.hordeLastRound ?? 0) < intervalFor(state.turn)) return 0;
  state.hordeLastRound = state.turn;
  const cursor = { i: Math.max(0, (state.nextSquadId - 1)) }; let made = 0;
  for (const p of activePortals(state)) made += deploy(state, p as Portal, squadsPerGeneration(), cursor);
  for (const src of HORDE_SOURCES) for (const s of src(state)) made += deploy(state, s, s.squads, cursor);
  if (made) state.aswangEverPresent = true; return made;
}

/**
 * Whether the Aswang are eliminated as a whole: they have had a presence, no active Portal or other source can still make forces, and no Aswang army
 * survives. Until they have ever had a presence (their starting Portals and army are undecided) they cannot be eliminated. One destroyed Portal, or
 * one defeated army, does not eliminate them.
 */
export function aswangEliminated(state: OverworldState): { eliminated: boolean; blockedBy?: string } {
  if (!state.aswangEverPresent) return { eliminated: false, blockedBy: 'the Aswang have had no presence on the map yet (their starting Portals and army are undecided)' };
  if (generationSources(state) > 0) return { eliminated: false, blockedBy: 'an active Portal or other force-generation source remains' };
  if (armiesList(state).some((a) => a.faction === ASWANG)) return { eliminated: false, blockedBy: 'an Aswang army survives' };
  return { eliminated: true };
}

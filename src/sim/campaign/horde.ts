import hordeJson from '../../data/horde.json';
import { getDef, rosterOf } from '../battle/defs';
import { createRng } from '../core/rng';
import { createArmy, MAX_SQUADS, armiesAt, armiesList, movementAllowanceFor } from './armies';
import { activePortals, type Portal } from './corruption';
import { ASWANG } from './gameSetup';
import type { OverworldState } from './state';

/**
 * The Aswang horde (director addendum, approved): every ACTIVE Portal spawns exactly one horde per Aswang turn. A horde is a random number of squads
 * (inclusive range from `sizeByRound`, escalating with the campaign round: size only, never frequency) of randomly chosen Aswang roster units, placed as
 * ONE Aswang army on the Portal's hex and tagged `originPortal`. Each Portal has its own spawn state (`lastSpawnRound`, `hordes`); a destroyed Portal
 * never spawns again. No human recruitment queue or resource is used. Draws use a seeded generator keyed on (game seed, round, Portal), so a reload can
 * neither repeat a spawn (the round is recorded per Portal) nor change what a spawn would have been. Config: src/data/horde.json.
 */
export interface HordeBand { fromRound: number; min: number; max: number }
export interface HordeConfig { generationIntervalTurns: number | null; /** First campaign round in which Portals spawn (6); nothing spawns before it. */ firstSpawnRound: number; sizeByRound: HordeBand[]; composition: string[] | null; portalsRebuildable?: boolean; additionalSources?: unknown }
const DEFAULT = hordeJson as unknown as HordeConfig & { status: string };
export let HORDE: HordeConfig = structuredClone(DEFAULT);
/** For tests and for tuning: replace some parameters, or restore the data file's values. */
export const setHordeConfig = (patch: Partial<HordeConfig>): void => { HORDE = { ...HORDE, ...patch }; };
export const resetHordeConfig = (): void => { HORDE = structuredClone(DEFAULT); };

/** Approved extra force-generation sources, registered here (none are approved yet). A source says how many extra squads it makes this round at which hex. */
export const HORDE_SOURCES: ((state: OverworldState) => { col: number; row: number; squads: number }[])[] = [];

/** Is spawning switched on? (a null interval switches it off.) */
export const hordeConfigured = (): boolean => HORDE.generationIntervalTurns !== null && HORDE.generationIntervalTurns >= 1 && HORDE.sizeByRound.length > 0;

/** The inclusive squad-count range of a horde spawned in this campaign round: the last band that has started. */
export function sizeRangeFor(round: number): { min: number; max: number } {
  const bands = [...HORDE.sizeByRound].sort((a, b) => a.fromRound - b.fromRound); let pick = bands[0]!;
  for (const b of bands) if (b.fromRound <= round) pick = b;
  return { min: pick.min, max: pick.max };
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
    const unitId = units[cursor.i++ % units.length]!; if (getDef(unitId).faction !== ASWANG) break;
    let army = armiesAt(state, hex).find((a) => a.faction === ASWANG && a.squads.length < MAX_SQUADS);
    if (!army) army = createArmy(state, ASWANG, hex, []);
    army.squads.push({ id: `squad-${state.nextSquadId++}`, unitId, soldiers: getDef(unitId).troops }); made++; count--;
    army.movementAllowance = movementAllowanceFor(army.squads.length); army.remainingMovement = Math.min(army.remainingMovement, army.movementAllowance);
  }
  return made;
}

/** Stable small integer from a Portal id ("portal-3" gives 3) for the seeded draw. */
const portalNumber = (id: string): number => Number(id.replace(/\D/g, '')) || 0;
/** Mix the game seed, the round and the Portal into one generator seed (deterministic, independent per Portal and round). */
const spawnSeed = (seed: number, round: number, portal: number): number => (Math.imul(seed | 0, 73856093) ^ Math.imul(round, 19349663) ^ Math.imul(portal + 1, 83492791)) >>> 0;

/** Spawn one horde at a Portal now (no schedule check): a random number of random roster squads as one army tagged with the Portal. Returns the squads made. */
export function spawnHorde(state: OverworldState, portal: Portal): number {
  const units = hordeUnits(); if (!units.length) return 0;
  const rng = createRng(spawnSeed(state.seed, state.turn, portalNumber(portal.id))), { min, max } = sizeRangeFor(state.turn), count = rng.int(min, max);
  const picks = Array.from({ length: count }, () => rng.pick(units)).filter((u) => getDef(u).faction === ASWANG);
  const army = createArmy(state, ASWANG, portal, picks.map((unitId) => ({ unitId, soldiers: getDef(unitId).troops }))); army.originPortal = portal.id;
  portal.lastSpawnRound = state.turn; portal.hordes = (portal.hordes ?? 0) + 1; return picks.length;
}

/**
 * One Aswang turn of generation (called once per round from the guarded economy step): every active Portal (ascending id) that is due spawns one horde,
 * then the registered extra sources. A Portal is due when `round - lastSpawnRound >= generationIntervalTurns` (1: every Aswang turn), so a repeated call
 * in the same round does nothing. Does nothing while switched off. Records that the Aswang have had a presence.
 */
export function generateHorde(state: OverworldState): number {
  if (activePortals(state).length || armiesList(state).some((a) => a.faction === ASWANG)) state.aswangEverPresent = true;
  if (!hordeConfigured()) return 0;
  const interval = HORDE.generationIntervalTurns ?? 1; let made = 0;
  if (state.turn < HORDE.firstSpawnRound) return 0; // rounds 1 to 5: no horde spawns
  for (const p of activePortals(state)) if (state.turn - (p.lastSpawnRound ?? 0) >= interval) made += spawnHorde(state, p);
  const cursor = { i: Math.max(0, state.nextSquadId - 1) };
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

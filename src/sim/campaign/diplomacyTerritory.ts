import { DIPLO, changeRelation, declareWar, discoveredBy, endTreaty, entryAllowed, isHuman, logEvent, meet, treatiesBetween } from './diplomacy';
import { territoryOwner } from './territory';
import { mapDims } from './gameSetup';
import { hexKey } from './hex';
import type { Army, OverworldState } from './state';

/** The human faction whose territory a hex lies in (undefined: unclaimed). */
export function territoryFactionAt(state: OverworldState, h: { col: number; row: number }): string | undefined {
  const cols = mapDims(state.setup.mapSize).cols; return territoryOwner(state, h.row * cols + h.col)?.faction;
}
/** May this faction's army stand here without violating anyone? (True for its own land, unclaimed land, land of a faction it is at war with, or by Military Access / Alliance.) */
export const mayEnter = (state: OverworldState, faction: string, h: { col: number; row: number }): boolean => entryAllowed(state, faction, territoryFactionAt(state, h));

/**
 * An army has just stood on a hex (called by moveArmy after every move). Entering another human faction's territory without permission is an automatic
 * unjust declaration of war: identify the owner, declare war, mark it unjust, lower the invader's relationship with the owner and with every other
 * faction it has met, and record the events. Treaties the entry breaks (Non-Aggression Pact, Truce) are ended with a breach penalty first.
 * Returns the owner when a violation happened. Never fires for the Aswang, for own or unclaimed land, or when permission exists.
 */
export function onArmyEntered(state: OverworldState, army: Army, at: { col: number; row: number } = army): string | undefined {
  const d = state.diplomacy; if (!d || !isHuman(state, army.faction)) return undefined;
  const owner = territoryFactionAt(state, at); if (!owner || !isHuman(state, owner) || entryAllowed(state, army.faction, owner)) return undefined;
  meet(state, owner, army.faction); // the territory's owner sees the intruder
  for (const t of treatiesBetween(state, army.faction, owner)) if (t.kind === 'nap' || t.kind === 'truce') endTreaty(state, t.id, 'treatyBreach', `${army.faction} entered ${owner} territory under a ${t.kind === 'nap' ? 'Non-Aggression Pact' : 'truce'}.`, DIPLO.proposed.treatyBreach);
  d.incidents = d.incidents.filter((i) => i.armyId !== army.id); // the border incident has become a violation
  logEvent(state, { from: army.faction, to: owner, type: 'territoryViolation', delta: 0, reason: `An army of ${army.faction} entered ${owner} territory without permission.`, source: 'territory entry' });
  declareWar(state, army.faction, owner, `Unauthorised entry into ${owner} territory: an unjust declaration of war.`, true, 'territory entry');
  for (const other of discoveredBy(state, army.faction)) if (other !== owner) changeRelation(state, army.faction, other, DIPLO.proposed.unjustWarOthers, 'unjustWar', `${army.faction} committed unjust aggression against ${owner}.`, 'territory entry');
  return owner;
}

/**
 * The hexes an army of this faction may not step on: territory of another human faction it has no permission for and is not at war with.
 * Used by the pathfinder of AI factions, so they can never start a war by accident (a deliberate invasion declares war first, which lifts the ban).
 */
export function forbiddenHexes(state: OverworldState, faction: string): Set<string> {
  const out = new Set<string>(), d = state.diplomacy; if (!d || !isHuman(state, faction)) return out;
  const cols = mapDims(state.setup.mapSize).cols, owners = new Map<string, boolean>();
  for (const [k, sid] of Object.entries(state.territory ?? {})) {
    const owner = state.settlements[sid]?.faction; if (!owner) continue;
    let allowed = owners.get(owner); if (allowed === undefined) { allowed = entryAllowed(state, faction, owner); owners.set(owner, allowed); }
    if (!allowed) { const i = Number(k); out.add(hexKey({ col: i % cols, row: Math.floor(i / cols) })); }
  }
  return out;
}

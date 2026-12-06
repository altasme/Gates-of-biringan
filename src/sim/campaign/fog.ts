import { alliesOf, meetAll, meetFromSight } from './diplomacy';
import { updateIntelFor } from './intel';
import { mapDims, rulesFor } from './gameSetup';
import armiesJson from '../../data/armies.json';
import { hexesWithin } from './world';
import { terrainGrid } from './terrainCache';
import type { Offset } from './hex';
import type { OverworldState } from './state';

/**
 * Fog of war (approved brief). Three states per hex and per faction: VISIBLE (currently seen), EXPLORED (seen before, not now) and UNEXPLORED (never seen).
 * Vision is recomputed from the CURRENT game: every hex of the faction's settlement territory (permanent, from the owned rings) and each of its armies' own
 * hex plus the ring of 1 around it. The Aswang see through their armies (and each Portal's own hex). Ownership and visibility are separate: owning a
 * settlement gives its territory vision, losing it removes that vision, and exploration is never taken back. Only EXPLORED is saved (`state.explored`,
 * hex indices per faction); visible is derived. The only sharing is the Alliance (diplomacy.ts): while an alliance is active a faction's CURRENT vision also includes what each ally currently sees (derived every time, never saved, never added to explored history, gone the moment the alliance ends).
 * `state.fogMemory` keeps what the PLAYER last saw of other factions' settlements (so a hex they have seen does not forget it, and does not update unseen).
 */
export type FogState = 'unexplored' | 'explored' | 'visible';
let fogOn = true;
/** Tests switch fog off globally (older rule tests assume a fully known map); the fog tests switch it on. */
export const setFogEnabled = (on: boolean): void => { fogOn = on; };
export const fogActive = (state: OverworldState): boolean => fogOn && rulesFor(state.setup).fog;

const dims = (state: OverworldState) => mapDims(state.setup.mapSize);
const indexOf = (state: OverworldState, h: Offset): number => h.row * dims(state).cols + h.col;

/** The hexes a faction currently sees (hex indices). */
/** What this faction sees through its own settlements, armies and Portals, with no sharing. */
export function ownVisibleSet(state: OverworldState, faction: string): Set<number> {
  const out = new Set<number>(), d = dims(state);
  for (const s of Object.values(state.settlements)) if (s.faction === faction) { out.add(indexOf(state, s)); for (const n of hexesWithin(d, s, armiesJson.vision.settlementRings)) out.add(indexOf(state, n)); } // at least 2 rings around every settlement
  for (const [k, sid] of Object.entries(state.territory ?? {})) if (state.settlements[sid]?.faction === faction) out.add(Number(k));
  const ter = terrainGrid(state);
  const v = armiesJson.vision;
  for (const a of Object.values(state.armies)) if (a.faction === faction) { // own hex plus the army's rings; high ground (Mountains) adds more while it stands there
    const rings = v.armyRings + (ter[indexOf(state, a)] === v.highGroundTerrain ? v.highGroundBonusRings : 0);
    for (const n of hexesWithin(d, a, rings)) out.add(indexOf(state, n));
    out.add(indexOf(state, a)); // hexesWithin leaves out the centre: an army always sees the hex it stands on (without this an AI faction's nearest 'unexplored' hex was its own, and it never moved)
  }
  for (const p of state.portals ?? []) if (p.active && faction === state.setup.aswang) out.add(indexOf(state, p));
  return out;
}
/** Current vision: its own, plus the current vision of every active ally (Alliance). Recomputed on each call, so ending an alliance stops the sharing at once and a reload needs nothing saved. */
export function visibleSet(state: OverworldState, faction: string): Set<number> {
  const out = ownVisibleSet(state, faction); if (!state.diplomacy?.treaties.length) return out;
  for (const ally of alliesOf(state, faction)) for (const i of ownVisibleSet(state, ally)) out.add(i);
  return out;
}
export const exploredSet = (state: OverworldState, faction: string): Set<number> => new Set([...(state.explored?.[faction] ?? []), ...visibleSet(state, faction)]);

const exploredCache = new WeakMap<number[], Set<number>>();
/** Has the faction explored this hex (saved exploration only)? Always true with fog off. Movement uses it so unexplored terrain never changes a move's cost. */
export function isExplored(state: OverworldState, faction: string, h: Offset): boolean {
  if (!fogActive(state)) return true; const list = state.explored?.[faction]; if (!list) return false;
  let set = exploredCache.get(list); if (!set || set.size !== list.length) { set = new Set(list); exploredCache.set(list, set); }
  return set.has(indexOf(state, h));
}
/** What a faction knows about a hex. With fog off everything is visible. */
export function fogAt(state: OverworldState, faction: string, h: Offset, vis = visibleSet(state, faction)): FogState {
  if (!fogActive(state)) return 'visible'; const i = indexOf(state, h);
  return vis.has(i) ? 'visible' : state.explored?.[faction]?.includes(i) ? 'explored' : 'unexplored';
}

/** Fold what each (or the given) faction currently sees into its explored set, and remember the player's sightings of other factions' settlements. Exploration only ever grows. */
export function updateExploration(state: OverworldState, factions?: string[]): void {
  if (!fogActive(state)) { meetAll(state); return; } // no fog: the whole map is known, so every human faction has met every other
  const list = factions ?? [...state.setup.humanFactions, state.setup.aswang];
  state.explored ??= {};
  for (const f of list) {
    const vis = visibleSet(state, f), own = ownVisibleSet(state, f), have = new Set(state.explored[f] ?? []); let grew = false;
    for (const i of own) if (!have.has(i)) { have.add(i); grew = true; } // history: only what this faction saw itself, never what an ally showed it
    if (grew || !state.explored[f]) state.explored[f] = [...have].sort((a, b) => a - b);
    meetFromSight(state, f, own, (s) => indexOf(state, s));
    updateIntelFor(state, f, vis); // last-known enemy positions and discovered Portals, per faction
    if (f === state.faction) {
      const mem = (state.fogMemory ??= {});
      for (const s of Object.values(state.settlements)) { const i = indexOf(state, s); if (vis.has(i) && s.faction !== f) mem[i] = { id: s.id, faction: s.faction, tier: s.tier, name: s.name }; else if (vis.has(i)) delete mem[i]; }
      for (const [k, m] of Object.entries(mem)) if (vis.has(Number(k)) && !state.settlements[m.id]) delete mem[Number(k)]; // seen empty now
    }
  }
}

/** What a faction's AI may use: it sees enemy ARMIES only on visible hexes and knows enemy SETTLEMENTS only on explored hexes. Fog off: everything. */
export interface Knowledge { sees: (h: Offset) => boolean; knows: (h: Offset) => boolean; unknownHexes: () => Offset[] }
export function knowledgeFor(state: OverworldState, faction: string): Knowledge {
  if (!fogActive(state)) return { sees: () => true, knows: () => true, unknownHexes: () => [] };
  const vis = visibleSet(state, faction), known = exploredSet(state, faction), d = dims(state);
  return { sees: (h) => vis.has(indexOf(state, h)), knows: (h) => known.has(indexOf(state, h)), unknownHexes: () => { const out: Offset[] = []; for (let i = 0; i < d.cols * d.rows; i++) if (!known.has(i)) out.push({ col: i % d.cols, row: Math.floor(i / d.cols) }); return out; } };
}

/** Drop invalid exploration data from a loaded save (never reveals anything). */
export function sanitizeFog(state: OverworldState): void {
  const d = dims(state), n = d.cols * d.rows;
  if (state.intel) for (const f of Object.keys(state.intel)) { const m = state.intel[f]; if (!m || typeof m !== 'object') { delete state.intel[f]; continue; } for (const [id, x] of Object.entries(m)) if (!x || !Number.isInteger(x.col) || !Number.isInteger(x.row) || x.col < 0 || x.row < 0 || x.col >= d.cols || x.row >= d.rows) delete m[id]; }
  if (state.portalsKnown) for (const f of Object.keys(state.portalsKnown)) if (!state.portalsKnown[f] || typeof state.portalsKnown[f] !== 'object') delete state.portalsKnown[f];
  if (state.explored) for (const f of Object.keys(state.explored)) { const list = state.explored[f]; state.explored[f] = Array.isArray(list) ? [...new Set(list.filter((i) => Number.isInteger(i) && i >= 0 && i < n))].sort((a, b) => a - b) : []; }
}

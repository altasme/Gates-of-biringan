import corruptionJson from '../../data/corruption.json';
import { mapDims } from './gameSetup';
import { neighboursOf, generateWorld, terrainAt } from './world';
import type { OverworldState } from './state';

/**
 * World corruption: a persistent per-hex state (Pure, Corrupted, Blighted) that spreads on Aswang turns from the Aswang's active Portals. It is a
 * SEPARATE layer from ownership, settlements and faction elimination: spreading never changes an owner, destroys a settlement or eliminates anyone,
 * and complete corruption never decides a victory. APPROVED (BV-63): each active Portal corrupts ONE adjacent eligible hex per Aswang turn, and a
 * Corrupted hex becomes Blighted after three Aswang turns, tracked per hex. Still undesigned and so not built: other effects, cleansing, resistance,
 * settlement destruction. Interpretation to confirm: "adjacent" is adjacent to the Portal's own hex or to the corrupted hexes connected to it, so a
 * Portal keeps growing its region by one hex per turn.
 */
export type CorruptionState = 'pure' | 'corrupted' | 'blighted';
export interface CorruptionCell { level: 'corrupted' | 'blighted'; /** Aswang turns since it became Corrupted. */ age: number }
export const CORRUPTION = corruptionJson as unknown as { neighborsPerPortal: number; blightAfterAswangTurns: number; ineligibleTerrains: string[] };

/** An Aswang Portal on the map (the force generator and corruption source). How many exist at the start is an undecided design value, so none are created by default. */
export interface Portal { id: string; col: number; row: number; active: boolean; /** The campaign round of this Portal's last horde (its own spawn state; absent = never). */ /** Remaining health after earlier assaults (absent = full health, `siegeTest.json` portalHp). Persists between assaults; 0 when destroyed. */ hp?: number; lastSpawnRound?: number; /** How many hordes this Portal has spawned. */ hordes?: number }
export const activePortals = (state: OverworldState): Portal[] => (state.portals ?? []).filter((p) => p.active).sort((a, b) => (a.id < b.id ? -1 : 1));
export function addPortal(state: OverworldState, col: number, row: number): Portal {
  const list = (state.portals ??= []), p: Portal = { id: `portal-${list.length + 1}`, col, row, active: true }; list.push(p); return p;
}

const dims = (state: OverworldState) => mapDims(state.setup.mapSize);
const hexCount = (state: OverworldState): number => { const d = dims(state); return d.cols * d.rows; };
export const corruptionAt = (state: OverworldState, hexIndex: number): CorruptionState => state.corruption?.[hexIndex]?.level ?? 'pure';
/** Hexes that are not Pure. */
export const corruptedCount = (state: OverworldState): number => Object.keys(state.corruption ?? {}).length;
export const isCorrupted = (state: OverworldState, hexIndex: number): boolean => corruptionAt(state, hexIndex) !== 'pure';

/** Set one hex's state (Pure removes it; a newly set Corrupted hex starts at age 0). Refused outside the map. */
export function setCorruption(state: OverworldState, hexIndex: number, level: CorruptionState): boolean {
  if (!Number.isInteger(hexIndex) || hexIndex < 0 || hexIndex >= hexCount(state)) return false;
  const map = (state.corruption ??= {});
  if (level === 'pure') delete map[hexIndex]; else map[hexIndex] = { level, age: 0 };
  return true;
}
export function markCorrupted(state: OverworldState, hexIndices: number[], level: Exclude<CorruptionState, 'pure'> = 'corrupted'): boolean {
  if (hexIndices.some((i) => !Number.isInteger(i) || i < 0 || i >= hexCount(state))) return false;
  for (const i of hexIndices) setCorruption(state, i, level); return true;
}

/** The Portal's corrupted region: its own hex plus the non-Pure hexes connected to it, as hex indices. */
function region(state: OverworldState, portal: Portal): number[] {
  const d = dims(state), grid = { cols: d.cols, rows: d.rows }, start = portal.row * d.cols + portal.col, seen = new Set<number>([start]), queue = [start];
  while (queue.length) { const i = queue.shift()!; for (const n of neighboursOf(grid, { col: i % d.cols, row: Math.floor(i / d.cols) })) { const k = n.row * d.cols + n.col; if (!seen.has(k) && corruptionAt(state, k) !== 'pure') { seen.add(k); queue.push(k); } } }
  return [...seen].sort((a, b) => a - b);
}

/**
 * One Aswang turn: (1) hexes that were already Corrupted age by one and become Blighted at the configured age; (2) every active Portal (ascending id)
 * corrupts `neighborsPerPortal` eligible hexes (Pure, inside the map, an allowed terrain) next to its region, the lowest index first, never a hex another
 * Portal already took this turn (so no hex is processed twice). Hexes corrupted this turn do not age until the next. Deterministic. Returns the hexes newly corrupted.
 */
export function spreadCorruption(state: OverworldState): number[] {
  const d = dims(state), grid = { cols: d.cols, rows: d.rows }, world = CORRUPTION.ineligibleTerrains.length ? generateWorld(state.seed, d.cols, d.rows) : undefined;
  for (const cell of Object.values(state.corruption ?? {})) if (cell.level === 'corrupted' && ++cell.age >= CORRUPTION.blightAfterAswangTurns) cell.level = 'blighted';
  const taken = new Set<number>();
  for (const portal of activePortals(state)) {
    const near = new Set<number>();
    for (const i of region(state, portal)) for (const n of neighboursOf(grid, { col: i % d.cols, row: Math.floor(i / d.cols) })) near.add(n.row * d.cols + n.col);
    const eligible = [...near].filter((i) => corruptionAt(state, i) === 'pure' && !taken.has(i) && i !== portal.row * d.cols + portal.col && !(world && CORRUPTION.ineligibleTerrains.includes(terrainAt(world, { col: i % d.cols, row: Math.floor(i / d.cols) })))).sort((a, b) => a - b);
    for (const i of eligible.slice(0, CORRUPTION.neighborsPerPortal)) taken.add(i);
  }
  const fresh = [...taken].sort((a, b) => a - b); for (const i of fresh) setCorruption(state, i, 'corrupted'); return fresh;
}

/** Validation of the saved corruption map and Portals (empty = valid). */
export function validateCorruption(state: OverworldState): string[] {
  const out: string[] = [], n = hexCount(state), d = dims(state);
  for (const [k, v] of Object.entries(state.corruption ?? {})) { const i = Number(k); if (!Number.isInteger(i) || i < 0 || i >= n) out.push(`corruption: hex ${k} is off the map`); if (!v || (v.level !== 'corrupted' && v.level !== 'blighted') || !Number.isInteger(v.age) || v.age < 0) out.push(`corruption: hex ${k} is malformed`); }
  const ids = new Set<string>(); for (const p of state.portals ?? []) { if (ids.has(p.id)) out.push(`duplicate portal ${p.id}`); ids.add(p.id); if (!Number.isInteger(p.col) || !Number.isInteger(p.row) || p.col < 0 || p.row < 0 || p.col >= d.cols || p.row >= d.rows) out.push(`portal ${p.id} is off the map`); }
  return out;
}

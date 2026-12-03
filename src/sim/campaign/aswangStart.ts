import startJson from '../../data/aswangStart.json';
import { getDef } from '../battle/defs';
import { MAX_SQUADS, createArmy } from './armies';
import { addPortal, setCorruption } from './corruption';
import { ASWANG, mapDims } from './gameSetup';
import { startPositions } from './startPositions';
import type { Offset } from './hex';
import type { OverworldState } from './state';
import { generateWorld, index, inBounds } from './world';

/**
 * The Aswang's configurable starting setup. NOTHING IS APPROVED, so the data file is `status: 'undecided'` with every field null and nothing is created
 * (no Portal, army, corruption or Lord). When the director fills it in and sets `status: 'configured'`, this module validates it against the generated map and
 * the human starting positions and applies it once at game creation: Portals (explicit locations, or a count placed deterministically at least `minDistance` from
 * every human start), starting armies (at a Portal or a hex), starting corrupted hexes, and the recorded Lord location. Invalid configurations are reported, never silently fixed.
 */
export interface AswangStartConfig {
  status: string;
  portals: { count?: number; locations?: Offset[]; minDistance?: number } | null;
  army: { at: 'portal' | Offset; squads: { unit: string; soldiers: number }[] }[] | null;
  corruptionSources: { hexes: Offset[] } | null;
  lordLocation: Offset | null;
  territory: unknown; unitQuantities: unknown; resources: unknown;
}
const DEFAULT = startJson as unknown as AswangStartConfig;
export let ASWANG_START: AswangStartConfig = structuredClone(DEFAULT);
/** For tests and tuning: replace the configuration, or restore the data file's. */
export const setAswangStart = (c: Partial<AswangStartConfig>): void => { ASWANG_START = { ...ASWANG_START, ...c }; };
export const resetAswangStart = (): void => { ASWANG_START = structuredClone(DEFAULT); };
export const aswangStartConfigured = (): boolean => ASWANG_START.status === 'configured';

/** Why a configuration cannot be applied to this game (empty = fine): positions on the map and away from the humans, valid units, army sizes, unsupported fields. */
export function validateAswangStart(state: OverworldState, cfg: AswangStartConfig = ASWANG_START): string[] {
  const out: string[] = [], d = mapDims(state.setup.mapSize), humanHexes = [...Object.values(state.settlements), ...Object.values(state.armies)].filter((x) => 'faction' in x && (x as { faction: string }).faction !== ASWANG);
  const check = (h: Offset, what: string): void => {
    if (!h || !Number.isInteger(h.col) || !Number.isInteger(h.row) || !inBounds(d, h)) { out.push(`${what}: not on the map`); return; }
    if (humanHexes.some((x) => (x as unknown as Offset).col === h.col && (x as unknown as Offset).row === h.row)) out.push(`${what}: on a human settlement or army`);
  };
  if (cfg.territory !== null && cfg.territory !== undefined) out.push('territory: not supported (no approved Aswang territory rule)');
  const p = cfg.portals; if (p) { (p.locations ?? []).forEach((h, i) => check(h, `portal ${i + 1}`)); if (p.count === undefined && !p.locations) out.push('portals: give a count or locations'); if (p.count !== undefined && (!Number.isInteger(p.count) || p.count < 0)) out.push('portals: invalid count'); }
  (cfg.army ?? []).forEach((a, i) => {
    if (a.at !== 'portal') check(a.at, `army ${i + 1}`); else if (!p) out.push(`army ${i + 1}: placed at a portal but no portals are configured`);
    if (!a.squads.length || a.squads.length > MAX_SQUADS) out.push(`army ${i + 1}: needs 1 to ${MAX_SQUADS} squads`);
    for (const q of a.squads) { let def; try { def = getDef(q.unit); } catch { out.push(`army ${i + 1}: unknown unit ${q.unit}`); continue; } if (def.faction !== ASWANG) out.push(`army ${i + 1}: ${q.unit} is not an Aswang unit`); else if (!Number.isInteger(q.soldiers) || q.soldiers < 1 || q.soldiers > def.troops) out.push(`army ${i + 1}: ${q.unit} has 1 to ${def.troops} soldiers`); }
  });
  (cfg.corruptionSources?.hexes ?? []).forEach((h, i) => { if (!h || !inBounds(d, h)) out.push(`corruption hex ${i + 1}: not on the map`); });
  if (cfg.lordLocation) check(cfg.lordLocation, 'Aswang Lord');
  return out;
}

/** Apply a configured start to a new game, once. Throws with every issue when the configuration is invalid for this map. Does nothing while undecided. */
export function applyAswangStart(state: OverworldState): { portals: number; armies: number; corrupted: number } {
  const none = { portals: 0, armies: 0, corrupted: 0 }; if (!aswangStartConfigured()) return none;
  const issues = validateAswangStart(state); if (issues.length) throw new Error(`invalid Aswang start: ${issues.join('; ')}`);
  const cfg = ASWANG_START, d = mapDims(state.setup.mapSize), world = generateWorld(state.seed, d.cols, d.rows), humans = [...Object.values(state.settlements)].map((s) => ({ col: s.col, row: s.row }));
  const spots: Offset[] = [...(cfg.portals?.locations ?? [])];
  if (cfg.portals?.count !== undefined && spots.length < cfg.portals.count) spots.push(...startPositions(world, [...humans, ...spots], cfg.portals.count - spots.length, cfg.portals.minDistance));
  for (const h of spots) addPortal(state, h.col, h.row);
  let armies = 0;
  for (const a of cfg.army ?? []) { const at = a.at === 'portal' ? spots[armies % Math.max(1, spots.length)]! : a.at; createArmy(state, ASWANG, at, a.squads.map((q) => ({ unitId: q.unit, soldiers: q.soldiers }))); armies++; }
  let corrupted = 0; for (const h of cfg.corruptionSources?.hexes ?? []) if (setCorruption(state, index(world, h), 'corrupted')) corrupted++;
  if (spots.length || armies) state.aswangEverPresent = true;
  return { portals: spots.length, armies, corrupted };
}

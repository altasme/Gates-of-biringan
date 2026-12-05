import foundingJson from '../../data/founding.json';
import { armiesAt, isWater } from './armies';
import { ASWANG, mapDims } from './gameSetup';
import { isCorrupted, activePortals } from './corruption';
import { isExplored } from './fog';
import { hexDistance, inBounds } from './world';
import { shortOf, spend } from './inventory';
import { rec, seenByPlayer } from './turnReport/recorder';
import { addSettlement, type OverworldState, type Settlement } from './state';
import type { Offset } from './hex';
import { territoryOwner } from './territory';
import { ensureDeposits } from './deposits';

/**
 * Founding a new settlement (director addendum). Only human factions (the player and the AI) can found; the Aswang never. The rules that are approved are
 * enforced exactly; the Gold/Lumber/Food cost and the population taken are NOT approved yet, so while they are unset (`status: 'unconfigured'`) every
 * founding is refused with that reason: nothing is invented. A new settlement is a Small Village on the normal progression. It claims its territory through
 * the existing `expandTerritory` (only unclaimed hexes), uses `spend` for resources and never touches Available Recruits or Military Personnel.
 */
export interface FoundingConfig { status: string; minSpacing: number; cost: { gold: number | null; lumber: number | null; food: number | null }; populationCost: number | null; founderArmyRequired: boolean }
const DEFAULT = foundingJson as unknown as FoundingConfig;
export let FOUNDING: FoundingConfig = structuredClone(DEFAULT);
export const setFoundingConfig = (patch: Partial<FoundingConfig>): void => { FOUNDING = { ...FOUNDING, ...patch, cost: { ...FOUNDING.cost, ...(patch.cost ?? {}) } }; };
export const resetFoundingConfig = (): void => { FOUNDING = structuredClone(DEFAULT); };
export const foundingConfigured = (): boolean => FOUNDING.status === 'configured' && Object.values(FOUNDING.cost).every((v) => v !== null && v >= 0) && FOUNDING.populationCost !== null && FOUNDING.populationCost >= 0;
export const foundingCost = (): { gold: number; lumber: number; food: number } => ({ gold: FOUNDING.cost.gold ?? 0, lumber: FOUNDING.cost.lumber ?? 0, food: FOUNDING.cost.food ?? 0 });

export interface FoundResult { ok: boolean; reasons: string[]; settlement?: Settlement }
const nearestOwn = (state: OverworldState, faction: string, hex: Offset): Settlement | undefined => Object.values(state.settlements).filter((s) => s.faction === faction).sort((a, b) => hexDistance(a, hex) - hexDistance(b, hex) || (a.id < b.id ? -1 : 1))[0];

/** The approved site rules for this faction and hex (empty = a legal site), whatever the army, cost and population. */
export function siteProblems(state: OverworldState, faction: string, hex: Offset): string[] {
  const out: string[] = [], d = mapDims(state.setup.mapSize);
  if (faction === ASWANG || !state.setup.humanFactions.includes(faction)) return ['Only human factions can found settlements.'];
  if (!inBounds(d, hex)) return ['That hex is not on the map.'];
  const i = hex.row * d.cols + hex.col;
  if (isWater(state, hex)) out.push('Settlements cannot be founded on water.');
  if (!isExplored(state, faction, hex)) out.push('That hex has not been explored.');
  if (Object.values(state.settlements).some((s) => s.col === hex.col && s.row === hex.row)) out.push('There is already a settlement on that hex.');
  if (activePortals(state).some((p) => p.col === hex.col && p.row === hex.row)) out.push('An Aswang Portal is on that hex.');
  if (isCorrupted(state, i)) out.push('The hex is Corrupted or Blighted.');
  if (armiesAt(state, hex).some((a) => a.faction !== faction)) out.push('An enemy army occupies that hex.');
  if (territoryOwner(state, i)) out.push('That hex is already claimed territory.');
  const close = Object.values(state.settlements).filter((s) => hexDistance(s, hex) < FOUNDING.minSpacing);
  if (close.length) out.push(`A new settlement must be at least ${FOUNDING.minSpacing} hexes from every settlement (${close[0]!.name} is ${hexDistance(close[0]!, hex)} away).`);
  return out;
}
/** The site rules plus the founder army, the approved-values check, the cost and the population. */
export function foundingProblems(state: OverworldState, faction: string, hex: Offset): string[] {
  const out = siteProblems(state, faction, hex);
  if (out.length === 1 && out[0] === 'Only human factions can found settlements.') return out;
  if (FOUNDING.founderArmyRequired && !armiesAt(state, hex).some((a) => a.faction === faction)) out.push('One of your armies must be standing on the hex.');
  if (!foundingConfigured()) { out.push('The founding cost and population have not been approved yet.'); return out; }
  const short = shortOf(state, faction, foundingCost()); if (short.length) out.push(`Not enough ${short.join(', ')}.`);
  const src = nearestOwn(state, faction, hex); if (!src) out.push('The faction has no settlement to found from.'); else if (src.population < (FOUNDING.populationCost ?? 0) + 1) out.push(`${src.name} needs more than ${FOUNDING.populationCost} population to found a settlement.`);
  return out;
}
export const canFound = (state: OverworldState, faction: string, hex: Offset): FoundResult => { const reasons = foundingProblems(state, faction, hex); return { ok: reasons.length === 0, reasons }; };

/** The next free `village-N` id. */
const nextId = (state: OverworldState): string => { let n = Object.keys(state.settlements).length + 1; while (state.settlements[`village-${n}`]) n++; return `village-${n}`; };

/** Found a Small Village for `faction` on `hex`: pays the cost, takes the population from the nearest own settlement, claims territory. Nothing changes when refused. */
export function foundSettlement(state: OverworldState, faction: string, hex: Offset): FoundResult {
  const r = canFound(state, faction, hex); if (!r.ok) return r;
  const src = nearestOwn(state, faction, hex)!, paid = spend(state, src.id, foundingCost(), 'founding'); if (!paid.ok) return { ok: false, reasons: [`Not enough ${paid.short.join(', ')}.`] };
  src.population -= FOUNDING.populationCost ?? 0; if (FOUNDING.populationCost) rec(state, { t: 'population', faction, settlement: src.id, delta: -FOUNDING.populationCost, cause: 'founding' });
  const s = addSettlement(state, nextId(state), faction, hex.col, hex.row); ensureDeposits(state); // the new territory's resource deposits, as at a game's start
  rec(state, { t: 'founded', faction, settlement: s.id, name: s.name, hex: { col: hex.col, row: hex.row }, seen: seenByPlayer(state, hex, faction) });
  return { ok: true, reasons: [], settlement: s };
}

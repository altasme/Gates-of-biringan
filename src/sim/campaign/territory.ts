import territoryJson from '../../data/territory.json';
import improvementsJson from '../../data/improvements.json';
import { hexesWithin, hexDistance, generateWorld, type TerrainId } from './world';
import { mapDims } from './gameSetup';
import { tierRank, tierDef, type Cost, type Resource, type TierId } from './catalog';
import { shortOf, spend } from './inventory';
import { HUMAN_FACTIONS, type OverworldState, type Settlement } from './state';

/**
 * Settlement territory and overworld tile improvements (BV-69). Three separate things:
 *  1. settlement buildings (buildings.ts: slots + construction capacity),
 *  2. territory: hex ownership stored explicitly in `state.territory` (hex index -> owning settlement id), claimed first-come and never overwritten,
 *  3. tile improvements (Farm / Lumber Yard / Gold Mine) built on a controlled hex of matching terrain: they use NO building slot and NO construction capacity.
 * The faction of a hex is always its settlement's faction, so an ownership change of a settlement moves its territory and improvements with it.
 * All numbers (rings per tier, costs, turns, yields) come from territory.json / improvements.json; none live here.
 */
export const RINGS_BY_TIER = (territoryJson as unknown as { ringsByTier: Record<TierId, number> }).ringsByTier;
export const ringsFor = (tier: TierId): number => RINGS_BY_TIER[tier];

export interface ImprovementLevel { cost: Cost; turns: number; produce: number; placeholder?: boolean; approved?: string }
export interface ImprovementDef { id: string; name: string; terrain: TerrainId; resource: Resource; minTier: TierId; description: string; levels: ImprovementLevel[] }
export const IMPROVEMENTS = improvementsJson.improvements as unknown as ImprovementDef[];
export const improvementDef = (id: string): ImprovementDef => { const d = IMPROVEMENTS.find((i) => i.id === id); if (!d) throw new Error(`unknown improvement ${id}`); return d; };

/** A tile improvement on a hex. `level` 0 = under first construction; `build` = construction (new or upgrade) in progress. */
export interface Improvement { id: string; level: number; build?: { toLevel: number; turnsLeft: number; paid: Cost } }

export interface Result { ok: boolean; reasons: string[] }
const fail = (...reasons: string[]): Result => ({ ok: false, reasons });
const OK: Result = { ok: true, reasons: [] };

const grid = (state: OverworldState) => mapDims(state.setup.mapSize);
const sorted = (state: OverworldState): Settlement[] => {
  const order = state.setup.turnOrder; // deterministic: the existing turn order first, then the settlement id
  const rank = (f: string): number => { const i = order.indexOf(f); return i < 0 ? order.length : i; };
  return Object.values(state.settlements).sort((a, b) => rank(a.faction) - rank(b.faction) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
};

/** Claim every still-unowned hex within the settlement's rings (centred on its founding hex). Existing claims are never touched. Returns the newly claimed hex indices. */
export function expandTerritory(state: OverworldState, s: Settlement): number[] {
  const g = grid(state), t = (state.territory ??= {}), got: number[] = [];
  const center = s.row * g.cols + s.col;
  const reserved = new Set(Object.values(state.settlements).filter((o) => o.id !== s.id).map((o) => o.row * g.cols + o.col)); // another settlement's own hex is its own
  const claim = (i: number): void => { if (t[i] === undefined && !reserved.has(i)) { t[i] = s.id; got.push(i); } };
  claim(center);
  for (const h of hexesWithin(g, s, ringsFor(s.tier))) claim(h.row * g.cols + h.col);
  return got;
}

/** Make the territory consistent with the settlements: every settlement claims up to its tier's rings, in turn order then id, so simultaneous overlaps are resolved deterministically. Idempotent. */
export function ensureTerritory(state: OverworldState): void {
  state.territory ??= {};
  for (const s of sorted(state)) expandTerritory(state, s);
}

export const territoryOwner = (state: OverworldState, hex: number): Settlement | undefined => { const id = state.territory?.[hex]; return id ? state.settlements[id] : undefined; };
/** The hexes a settlement controls, ascending. */
export function territoryOf(state: OverworldState, settlementId: string): number[] {
  return Object.entries(state.territory ?? {}).filter(([, id]) => id === settlementId).map(([k]) => Number(k)).sort((a, b) => a - b);
}
/** The ring number of a hex around its owner's founding hex (0 = the settlement itself). */
export function ringOf(state: OverworldState, hex: number): number | undefined {
  const o = territoryOwner(state, hex); if (!o) return undefined; const g = grid(state); return hexDistance(o, { col: hex % g.cols, row: Math.floor(hex / g.cols) });
}
const terrainCache = new Map<string, TerrainId[]>();
function terrains(state: OverworldState): TerrainId[] {
  const key = `${state.seed}:${state.setup.mapSize}`; let t = terrainCache.get(key);
  if (!t) { const g = grid(state); t = generateWorld(state.seed, g.cols, g.rows).terrain; terrainCache.set(key, t); }
  return t;
}
export const terrainOfHex = (state: OverworldState, hex: number): TerrainId => terrains(state)[hex]!;

const managedFaction = (f: string): boolean => HUMAN_FACTIONS.includes(f);

/** Can this improvement be built on this hex now? Every reason it cannot is listed. */
export function canBuildImprovement(state: OverworldState, hex: number, id: string, byFaction?: string): Result {
  ensureTerritory(state);
  const owner = territoryOwner(state, hex), def = IMPROVEMENTS.find((d) => d.id === id);
  if (!def) return fail('Unknown improvement.');
  if (!owner) return fail('That hex is not controlled by any settlement.');
  if (!managedFaction(owner.faction)) return fail('Only human settlements develop territory.');
  if (byFaction && owner.faction !== byFaction) return fail('That hex belongs to another faction.');
  const reasons: string[] = [], t = terrains(state)[hex]!;
  if (state.improvements?.[hex]) reasons.push('That hex already has an improvement.');
  if (Object.values(state.settlements).some((s) => s.row * grid(state).cols + s.col === hex)) reasons.push('A settlement stands on that hex.');
  if (t !== def.terrain) reasons.push(`${def.name} needs ${def.terrain} (this is ${t}).`);
  if (tierRank(owner.tier) < tierRank(def.minTier)) reasons.push(`Needs a ${tierDef(def.minTier).name}.`);
  const cost = def.levels[0]!.cost, short = shortOf(state, owner.faction, cost); if (short.length) reasons.push(`Not enough ${short.join(', ')}.`);
  return reasons.length ? { ok: false, reasons } : OK;
}
export function buildImprovement(state: OverworldState, hex: number, id: string, byFaction?: string): Result {
  const r = canBuildImprovement(state, hex, id, byFaction); if (!r.ok) return r;
  const owner = territoryOwner(state, hex)!, lv = improvementDef(id).levels[0]!, paid = spend(state, owner.id, lv.cost);
  if (!paid.ok) return fail(`Not enough ${paid.short.join(', ')}.`);
  (state.improvements ??= {})[hex] = { id, level: 0, build: { toLevel: 1, turnsLeft: lv.turns, paid: { ...lv.cost } } }; return OK;
}
export function canUpgradeImprovement(state: OverworldState, hex: number, byFaction?: string): Result {
  const im = state.improvements?.[hex], owner = territoryOwner(state, hex);
  if (!im || !owner) return fail('There is no improvement on that hex.');
  if (byFaction && owner.faction !== byFaction) return fail('That hex belongs to another faction.');
  const def = improvementDef(im.id);
  if (im.build) return fail('That improvement is still being constructed.');
  if (im.level >= def.levels.length) return fail('Already at the maximum level.');
  const short = shortOf(state, owner.faction, def.levels[im.level]!.cost); return short.length ? fail(`Not enough ${short.join(', ')}.`) : OK;
}
export function upgradeImprovement(state: OverworldState, hex: number, byFaction?: string): Result {
  const r = canUpgradeImprovement(state, hex, byFaction); if (!r.ok) return r;
  const im = state.improvements![hex]!, owner = territoryOwner(state, hex)!, lv = improvementDef(im.id).levels[im.level]!, paid = spend(state, owner.id, lv.cost);
  if (!paid.ok) return fail(`Not enough ${paid.short.join(', ')}.`);
  im.build = { toLevel: im.level + 1, turnsLeft: lv.turns, paid: { ...lv.cost } }; return OK;
}

/** Improvements of the current owner's faction advance one turn (construction uses no settlement building slot or capacity). Finished work starts producing next turn. */
export function progressImprovements(state: OverworldState, faction: string): void {
  for (const k of Object.keys(state.improvements ?? {}).map(Number).sort((a, b) => a - b)) {
    const im = state.improvements![k]!; if (!im.build || territoryOwner(state, k)?.faction !== faction) continue;
    im.build.turnsLeft -= 1; if (im.build.turnsLeft <= 0) { im.level = im.build.toLevel; delete im.build; }
  }
}
/** What a settlement's improvements produce this turn: only built levels, only on hexes it currently controls. */
export function improvementProduction(state: OverworldState, settlementId: string): Partial<Record<Resource, number>> {
  const out: Partial<Record<Resource, number>> = {};
  for (const [k, im] of Object.entries(state.improvements ?? {})) {
    if (state.territory?.[Number(k)] !== settlementId || im.level < 1) continue;
    const def = improvementDef(im.id); out[def.resource] = (out[def.resource] ?? 0) + def.levels[im.level - 1]!.produce;
  }
  return out;
}
export const improvementsOf = (state: OverworldState, settlementId: string): { hex: number; improvement: Improvement }[] =>
  Object.entries(state.improvements ?? {}).filter(([k]) => state.territory?.[Number(k)] === settlementId).map(([k, improvement]) => ({ hex: Number(k), improvement })).sort((a, b) => a.hex - b.hex);
/** Highest built level of an improvement kind on this settlement's territory (0 = none). */
export const improvementLevel = (state: OverworldState, settlementId: string, id: string): number => Math.max(0, ...improvementsOf(state, settlementId).filter((x) => x.improvement.id === id).map((x) => x.improvement.level));

/** Legacy settlement buildings that are now improvements. Saves made before BV-69 may contain them. */
const FORMER: Record<string, string> = { farm: 'farm', lumber_mill: 'lumber_yard', gold_mine: 'gold_mine' };
/** Put a built improvement on the nearest free controlled hex of the right terrain (ties by hex index); returns the hex, or undefined when none is eligible. Used by the save migration and by tests/dev tools. */
export function placeImprovementNear(state: OverworldState, s: Settlement, id: string, level: number): number | undefined {
  const g = grid(state), def = improvementDef(id), ter = terrains(state); ensureTerritory(state);
  const cand = territoryOf(state, s.id).filter((h) => ter[h] === def.terrain && !state.improvements?.[h] && !Object.values(state.settlements).some((o) => o.row * g.cols + o.col === h))
    .sort((a, b) => hexDistance(s, { col: a % g.cols, row: Math.floor(a / g.cols) }) - hexDistance(s, { col: b % g.cols, row: Math.floor(b / g.cols) }) || a - b);
  const h = cand[0]; if (h === undefined) return undefined;
  (state.improvements ??= {})[h] = { id, level: Math.min(level, def.levels.length) }; return h;
}
/**
 * One-time save migration (runs only when a save has no territory yet). Territory is claimed, then each Farm / Lumber Mill / Gold Mine building keeps its
 * level as an improvement on the nearest free, controlled hex of the right terrain; construction in progress is refunded (what was paid goes back to the
 * settlement); a building with no eligible hex is removed and reported in `migrationNotes`. Nothing else in the save is changed.
 */
export function migrateToTerritory(state: OverworldState): void {
  if (state.territory) return;
  ensureTerritory(state);
  const notes: string[] = [];
  const place = (s: Settlement, formerId: string, level: number): boolean => placeImprovementNear(state, s, FORMER[formerId]!, level) !== undefined;
  for (const s of sorted(state)) {
    const keep: (typeof s.buildings[number])[] = [];
    s.buildings.forEach((b) => {
      if (b && FORMER[b.id]) { if (!place(s, b.id, b.level)) notes.push(`${s.id}: ${b.id} level ${b.level} removed (no free controlled ${improvementDef(FORMER[b.id]!).terrain} hex)`); if (!b.carried) keep.push(null); return; }
      keep.push(b);
    });
    s.buildings = keep;
    for (const p of [...s.projects]) if (FORMER[p.building]) { // refund what was paid; the project is gone
      for (const r of Object.keys(p.paid) as Resource[]) s.inventory[r] += p.paid[r as 'gold'] ?? 0;
      s.projects = s.projects.filter((x) => x.id !== p.id); notes.push(`${s.id}: ${p.building} project refunded`);
    }
  }
  state.improvements ??= {}; if (notes.length) state.migrationNotes = notes;
}

/** Structural validity of territory and improvements (empty = valid): known settlements, in-bounds hexes, improvements on owned hexes of the right terrain with consistent construction state. */
export function validateTerritory(state: OverworldState): string[] {
  const out: string[] = [], g = grid(state), n = g.cols * g.rows;
  if (state.territory) for (const [k, id] of Object.entries(state.territory)) { const i = Number(k); if (!Number.isInteger(i) || i < 0 || i >= n) out.push(`territory hex ${k} is off the map`); else if (!state.settlements[id]) out.push(`territory hex ${k} belongs to unknown settlement ${id}`); }
  if (state.improvements) {
    const ter = terrains(state);
    for (const [k, im] of Object.entries(state.improvements)) {
      const i = Number(k), def = IMPROVEMENTS.find((d) => d.id === im.id);
      if (!def) { out.push(`improvement on hex ${k}: unknown kind ${im.id}`); continue; }
      if (!Number.isInteger(i) || i < 0 || i >= n) { out.push(`improvement hex ${k} is off the map`); continue; }
      if (!state.territory?.[i]) out.push(`improvement on hex ${k} is on unowned territory`);
      if (ter[i] !== def.terrain) out.push(`improvement ${im.id} on hex ${k} does not match its terrain`);
      if (!Number.isInteger(im.level) || im.level < 0 || im.level > def.levels.length || (im.level === 0 && !im.build)) out.push(`improvement on hex ${k} has an invalid level`);
      if (im.build && (!Number.isInteger(im.build.turnsLeft) || im.build.turnsLeft < 1 || im.build.toLevel !== im.level + 1 || im.build.toLevel > def.levels.length)) out.push(`improvement on hex ${k} has an invalid construction state`);
    }
  }
  return out;
}

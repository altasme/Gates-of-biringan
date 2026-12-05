import { rec, seenByPlayer } from './turnReport/recorder';
import territoryJson from '../../data/territory.json';
import improvementsJson from '../../data/improvements.json';
import { hexesWithin, hexDistance, generateWorld, type TerrainId } from './world';
import { mapDims } from './gameSetup';
import { tierRank, tierDef, type Cost, type Resource, type TierId } from './catalog';
import { shortOf, spend } from './inventory';
import { isCorrupted, corruptionAt } from './corruption';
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
export interface ImprovementDef {
  id: string; name: string; /** Faction id, or '*' for every human faction. */ faction: string; /** Eligible terrain. */ terrains: TerrainId[]; /** `adjacentRiver`: non-river land next to a river is also eligible. */ extraEligible?: 'adjacentRiver';
  resource: Resource; minTier: TierId; description: string; /** Map art reference. */ asset: string; /** BV-86: extracts a map deposit; buildable only on a hex that holds one. */ deposit?: string; /** The faction's human agriculture (replaces the generic Farm). */ agricultural?: boolean; /** May satisfy the tier agricultural prerequisite. */ prerequisiteEligible?: boolean; levels: ImprovementLevel[];
}
export const IMPROVEMENTS = improvementsJson.improvements as unknown as ImprovementDef[];
/** The agricultural improvement of a faction (undefined for the Aswang, who have no human agriculture). */
export const agriculturalFor = (faction: string): ImprovementDef | undefined => IMPROVEMENTS.find((d) => d.agricultural && d.prerequisiteEligible && d.faction === faction);
/** Every prerequisite-eligible agricultural improvement of a faction (the Highland Clans have two: Rice Terraces and Root Gardens, BV-85). The first is the primary one (legacy Farm migration). */
export const agriculturalOptions = (faction: string): ImprovementDef[] => IMPROVEMENTS.filter((d) => d.agricultural && d.prerequisiteEligible && d.faction === faction);
/** Is this improvement available to the faction at all? */
export const availableTo = (def: ImprovementDef, faction: string): boolean => (def.faction === '*' ? HUMAN_FACTIONS.includes(faction) : def.faction === faction);
export const improvementDef = (id: string): ImprovementDef => { const d = IMPROVEMENTS.find((i) => i.id === id); if (!d) throw new Error(`unknown improvement ${id}`); return d; };

/** A tile improvement on a hex. `level` 0 = under first construction; `build` = construction (new or upgrade) in progress. */
export interface Improvement { id: string; level: number; build?: { toLevel: number; turnsLeft: number; paid: Cost } }
/**
 * A legacy Farm / Lumber Mill / Gold Mine that a save migration could not place on a hex (Doc A: never delete). It occupies no hex, produces nothing, keeps its
 * original settlement, kind, level and any construction/upgrade progress, and waits to be placed by the player on an eligible hex of that settlement's territory.
 */
export interface UnplacedImprovement { id: string; settlementId: string; kind: string; level: number; build?: { toLevel: number; turnsLeft: number; paid: Cost }; legacy: { building: string; level: number; reason: string } }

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
/** Terrain eligibility: a river hex is never buildable; otherwise the listed terrain, or (Irrigated Fields) land next to a river. */
export function eligibleTerrain(state: OverworldState, def: ImprovementDef, hex: number): boolean {
  const t = terrains(state)[hex]; if (t === undefined || t === 'river') return false;
  if (def.deposit) return state.deposits?.[hex] === def.deposit; // a deposit improvement needs its deposit, whatever the terrain
  if (def.terrains.includes(t)) return true;
  if (def.extraEligible !== 'adjacentRiver') return false;
  const g = grid(state); return hexesWithin(g, { col: hex % g.cols, row: Math.floor(hex / g.cols) }, 1).some((n) => terrains(state)[n.row * g.cols + n.col] === 'river');
}
const needsText = (def: ImprovementDef): string => def.deposit ? `${def.name} needs an ${def.deposit} deposit` : `${def.name} needs ${def.terrains.join(' or ')}${def.extraEligible === 'adjacentRiver' ? ' or land next to a river' : ''}`;

const managedFaction = (f: string): boolean => HUMAN_FACTIONS.includes(f);

/** Can this improvement be built on this hex now? Every reason it cannot is listed. */
export function canBuildImprovement(state: OverworldState, hex: number, id: string, byFaction?: string): Result {
  ensureTerritory(state);
  const owner = territoryOwner(state, hex), def = IMPROVEMENTS.find((d) => d.id === id);
  if (!def) return fail('Unknown improvement.');
  if (!owner) return fail('That hex is not controlled by any settlement.');
  if (!managedFaction(owner.faction)) return fail('Only human settlements develop territory.');
  if (byFaction && owner.faction !== byFaction) return fail('That hex belongs to another faction.');
  if (!availableTo(def, owner.faction)) return fail(`${def.name} is not available to this faction.`);
  const reasons: string[] = [], t = terrains(state)[hex]!;
  if (isCorrupted(state, hex)) reasons.push(`Nothing can be built on a ${corruptionAt(state, hex)} hex.`);
  if (state.improvements?.[hex]) reasons.push('That hex already has an improvement.');
  if (Object.values(state.settlements).some((s) => s.row * grid(state).cols + s.col === hex)) reasons.push('A settlement stands on that hex.');
  if (t === 'river') reasons.push('Nothing can be built on a river hex.');
  else if (!eligibleTerrain(state, def, hex)) reasons.push(`${needsText(def)} (this is ${t}).`);
  if (tierRank(owner.tier) < tierRank(def.minTier)) reasons.push(`Needs a ${tierDef(def.minTier).name}.`);
  const cost = def.levels[0]!.cost, short = shortOf(state, owner.faction, cost); if (short.length) reasons.push(`Not enough ${short.join(', ')}.`);
  return reasons.length ? { ok: false, reasons } : OK;
}
export function buildImprovement(state: OverworldState, hex: number, id: string, byFaction?: string): Result {
  const r = canBuildImprovement(state, hex, id, byFaction); if (!r.ok) return r;
  const owner = territoryOwner(state, hex)!, lv = improvementDef(id).levels[0]!, paid = spend(state, owner.id, lv.cost, 'resource improvements');
  if (!paid.ok) return fail(`Not enough ${paid.short.join(', ')}.`);
  (state.improvements ??= {})[hex] = { id, level: 0, build: { toLevel: 1, turnsLeft: lv.turns, paid: { ...lv.cost } } }; return OK;
}
export function canUpgradeImprovement(state: OverworldState, hex: number, byFaction?: string): Result {
  const im = state.improvements?.[hex], owner = territoryOwner(state, hex);
  if (!im || !owner) return fail('There is no improvement on that hex.');
  if (!managedFaction(owner.faction)) return fail('Only human settlements develop territory.');
  if (byFaction && owner.faction !== byFaction) return fail('That hex belongs to another faction.');
  const def = improvementDef(im.id);
  if (isCorrupted(state, hex)) return fail(`That improvement is inactive: its hex is ${corruptionAt(state, hex)}.`);
  if (im.build) return fail('That improvement is still being constructed.');
  if (im.level >= def.levels.length) return fail('Already at the maximum level.');
  const short = shortOf(state, owner.faction, def.levels[im.level]!.cost); return short.length ? fail(`Not enough ${short.join(', ')}.`) : OK;
}
export function upgradeImprovement(state: OverworldState, hex: number, byFaction?: string): Result {
  const r = canUpgradeImprovement(state, hex, byFaction); if (!r.ok) return r;
  const im = state.improvements![hex]!, owner = territoryOwner(state, hex)!, lv = improvementDef(im.id).levels[im.level]!, paid = spend(state, owner.id, lv.cost, 'resource improvements');
  if (!paid.ok) return fail(`Not enough ${paid.short.join(', ')}.`);
  im.build = { toLevel: im.level + 1, turnsLeft: lv.turns, paid: { ...lv.cost } }; return OK;
}

/** Improvements of the current owner's faction advance one turn (construction uses no settlement building slot or capacity). Finished work starts producing next turn. */
export function progressImprovements(state: OverworldState, faction: string): void {
  for (const k of Object.keys(state.improvements ?? {}).map(Number).sort((a, b) => a - b)) {
    const im = state.improvements![k]!; const owner = territoryOwner(state, k); if (!im.build || owner?.faction !== faction || !managedFaction(faction)) continue; // the Aswang never construct (an improvement left under a captured hex stays frozen)
    im.build.turnsLeft -= 1; if (im.build.turnsLeft <= 0) { im.level = im.build.toLevel; delete im.build; const h = { col: k % grid(state).cols, row: Math.floor(k / grid(state).cols) }; rec(state, { t: 'improvement', faction, hex: h, improvement: im.id, level: im.level, seen: seenByPlayer(state, h, faction) }); }
  }
}
/** Is this improvement working? It is inactive on a Corrupted or Blighted hex (the record, type and level are kept; it just produces nothing). */
export const improvementActive = (state: OverworldState, hex: number): boolean => !!state.improvements?.[hex] && !isCorrupted(state, hex);
/** What a settlement's improvements produce this turn: only built levels, only on hexes it currently controls, never on a Corrupted or Blighted hex (the ONLY improvement production path). */
export function improvementProduction(state: OverworldState, settlementId: string): Partial<Record<Resource, number>> {
  const out: Partial<Record<Resource, number>> = {};
  for (const [k, im] of Object.entries(state.improvements ?? {})) {
    if (state.territory?.[Number(k)] !== settlementId || im.level < 1 || isCorrupted(state, Number(k))) continue;
    const def = improvementDef(im.id); out[def.resource] = (out[def.resource] ?? 0) + def.levels[im.level - 1]!.produce;
  }
  return out;
}
export const improvementsOf = (state: OverworldState, settlementId: string): { hex: number; improvement: Improvement }[] =>
  Object.entries(state.improvements ?? {}).filter(([k]) => state.territory?.[Number(k)] === settlementId).map(([k, improvement]) => ({ hex: Number(k), improvement })).sort((a, b) => a.hex - b.hex);
/**
 * Highest COMPLETED, ACTIVE level of an improvement kind on this settlement's territory (0 = none). An improvement on a Corrupted or Blighted hex is inactive and never counts
 * (Doc 4: it keeps its record but satisfies nothing); one on terrain it is no longer eligible for does not count either.
 */
export const improvementLevel = (state: OverworldState, settlementId: string, id: string): number => {
  const def = IMPROVEMENTS.find((d) => d.id === id);
  return Math.max(0, ...improvementsOf(state, settlementId).filter((x) => x.improvement.id === id && !isCorrupted(state, x.hex) && (!def || eligibleTerrain(state, def, x.hex))).map((x) => x.improvement.level));
};
/** One tier improvement requirement for a settlement. `agricultural` means that settlement faction's own agricultural improvement (Rice Paddies, Island Gardens, Irrigated Fields or Rice Terraces). */
export function improvementRequirement(state: OverworldState, s: Settlement, req: { improvement: string; level: number }): { id?: string; name: string; have: number; met: boolean } {
  if (req.improvement === 'agricultural') {
    const opts = agriculturalOptions(s.faction).filter((d) => availableTo(d, s.faction));
    if (!opts.length) return { name: 'Agricultural improvement (none for this faction)', have: 0, met: false };
    const lv = opts.map((d) => ({ d, have: improvementLevel(state, s.id, d.id) })); const best = lv.reduce((a, b) => (b.have > a.have ? b : a));
    // nothing built yet: point at the first option that actually has a buildable hex in the territory (so a Hills-less Highland start uses Root Gardens)
    const pick = best.have > 0 ? best : lv.find((x) => territoryOf(state, s.id).some((h) => canBuildImprovement(state, h, x.d.id, s.faction).ok)) ?? best;
    const name = opts.length > 1 ? opts.map((d) => d.name).join(' or ') : pick.d.name;
    return { id: pick.d.id, name, have: best.have, met: best.have >= req.level };
  }
  const def = IMPROVEMENTS.find((d) => d.id === req.improvement);
  if (!def || !availableTo(def, s.faction)) return { name: req.improvement, have: 0, met: false };
  const have = improvementLevel(state, s.id, def.id); return { id: def.id, name: def.name, have, met: have >= req.level };
}

/** Legacy settlement buildings that are now improvements. Saves made before BV-69 may contain them. */
const FORMER: Record<string, string> = { farm: 'farm', lumber_mill: 'lumber_yard', gold_mine: 'gold_mine' };
/** The improvement a legacy building/record of this kind becomes for a faction: the generic Farm becomes the faction's agricultural improvement. */
const legacyKind = (kind: string, faction: string): string | undefined => (kind === 'farm' ? agriculturalFor(faction)?.id : kind);
/** Put a built improvement on the nearest free controlled hex of the right terrain (ties by hex index); returns the hex, or undefined when none is eligible. Used by the save migration and by tests/dev tools. */
export function placeImprovementNear(state: OverworldState, s: Settlement, id: string, level: number): number | undefined {
  const g = grid(state), def = improvementDef(id); ensureTerritory(state);
  const cand = territoryOf(state, s.id).filter((h) => eligibleTerrain(state, def, h) && !state.improvements?.[h] && !isCorrupted(state, h) && !Object.values(state.settlements).some((o) => o.row * g.cols + o.col === h))
    .sort((a, b) => hexDistance(s, { col: a % g.cols, row: Math.floor(a / g.cols) }) - hexDistance(s, { col: b % g.cols, row: Math.floor(b / g.cols) }) || a - b);
  const h = cand[0]; if (h === undefined) return undefined;
  (state.improvements ??= {})[h] = { id, level: Math.min(level, def.levels.length) }; return h;
}
/**
 * One-time save migration (runs only when a save has no territory yet). Territory is claimed, then each Farm / Lumber Mill / Gold Mine building keeps its
 * level as an improvement on the nearest free, controlled hex of the right terrain. Nothing is deleted or refunded (Doc A): a building with no eligible hex
 * becomes an UNPLACED legacy record, and a legacy construction/upgrade project keeps its progress (turns left and what was paid) on the improvement or
 * record. Records get deterministic ids; the migration runs once (territory present afterwards). Every outcome is reported in `migrationNotes`.
 */
export function migrateToTerritory(state: OverworldState): void {
  if (state.territory) return;
  ensureTerritory(state);
  const notes: string[] = [], unplaced = (state.unplacedImprovements ??= []);
  const recordId = (sid: string, kind: string): string => { let n = 1; while (unplaced.some((u) => u.id === `legacy-${sid}-${kind}-${n}`)) n++; return `legacy-${sid}-${kind}-${n}`; };
  const progress = (s: Settlement, kind: string, building: string, level: number): Improvement['build'] | undefined => {
    const p = s.projects.find((x) => x.building === building && (x.kind === 'upgrade' ? x.toLevel === level + 1 : level === 0)); if (!p) return undefined;
    return { toLevel: Math.min(p.toLevel, improvementDef(kind).levels.length), turnsLeft: Math.max(1, p.turnsLeft), paid: { ...p.paid } };
  };
  const move = (s: Settlement, building: string, level: number): void => {
    const kind = legacyKind(FORMER[building]!, s.faction); if (!kind) { notes.push(`${s.id}: ${building} level ${level} dropped (this faction has no such improvement)`); return; }
    const def = improvementDef(kind), build = progress(s, kind, building, level), lv = Math.min(level, def.levels.length);
    const hex = placeImprovementNear(state, s, kind, lv);
    if (hex !== undefined) { if (build) state.improvements![hex]!.build = build; return; }
    unplaced.push({ id: recordId(s.id, kind), settlementId: s.id, kind, level: lv, ...(build ? { build } : {}), legacy: { building, level, reason: `no free controlled ${def.terrains.join('/')} hex` } });
    notes.push(`${s.id}: ${building} level ${level} kept as an unplaced ${def.name} (no free controlled ${def.terrains.join('/')} hex); place it on an eligible hex`);
  };
  for (const s of sorted(state)) {
    const keep: (typeof s.buildings[number])[] = [], seen = new Set<string>();
    s.buildings.forEach((b) => {
      if (b && FORMER[b.id]) { move(s, b.id, b.level); seen.add(b.id); if (!b.carried) keep.push(null); return; }
      keep.push(b);
    });
    s.buildings = keep;
    for (const p of [...s.projects]) if (FORMER[p.building]) { // a new-build project has no building yet: it becomes an improvement under construction
      if (p.kind !== 'upgrade' && !seen.has(p.building)) { seen.add(p.building); move(s, p.building, 0); }
      s.projects = s.projects.filter((x) => x.id !== p.id);
    }
  }
  state.improvements ??= {};
  if (!unplaced.length) delete state.unplacedImprovements;
  if (notes.length) state.migrationNotes = notes;
}

export const unplacedOf = (state: OverworldState, settlementId?: string): UnplacedImprovement[] => (state.unplacedImprovements ?? []).filter((u) => !settlementId || u.settlementId === settlementId);
/** Can this unplaced record go on this hex? Normal terrain, ownership, free-hex and corruption validation; no cost (there is no compensation or refund either). */
export function canPlaceUnplaced(state: OverworldState, recordId: string, hex: number, byFaction?: string): Result {
  ensureTerritory(state);
  const rec = state.unplacedImprovements?.find((u) => u.id === recordId), g = grid(state), n = g.cols * g.rows;
  if (!rec) return fail('There is no such unplaced improvement.');
  const home = state.settlements[rec.settlementId]; if (!home) return fail('Its settlement no longer exists.');
  if (byFaction && home.faction !== byFaction) return fail('That settlement belongs to another faction.');
  if (!Number.isInteger(hex) || hex < 0 || hex >= n) return fail('That hex is off the map.');
  const reasons: string[] = [], def = improvementDef(rec.kind);
  if (state.territory?.[hex] !== home.id) reasons.push(`That hex is not in ${home.name}'s territory.`);
  if (isCorrupted(state, hex)) reasons.push(`Nothing can be placed on a ${corruptionAt(state, hex)} hex.`);
  if (state.improvements?.[hex]) reasons.push('That hex already has an improvement.');
  if (Object.values(state.settlements).some((s) => s.row * g.cols + s.col === hex)) reasons.push('A settlement stands on that hex.');
  const t = terrains(state)[hex]!; if (!availableTo(def, home.faction)) reasons.push(`${def.name} is not available to this faction.`); if (!eligibleTerrain(state, def, hex)) reasons.push(`${needsText(def)} (this is ${t}).`);
  return reasons.length ? { ok: false, reasons } : OK;
}
export function placeUnplaced(state: OverworldState, recordId: string, hex: number, byFaction?: string): Result {
  const r = canPlaceUnplaced(state, recordId, hex, byFaction); if (!r.ok) return r;
  const rec = state.unplacedImprovements!.find((u) => u.id === recordId)!;
  (state.improvements ??= {})[hex] = { id: rec.kind, level: rec.level, ...(rec.build ? { build: { ...rec.build, paid: { ...rec.build.paid } } } : {}) };
  state.unplacedImprovements = state.unplacedImprovements!.filter((u) => u.id !== recordId);
  if (!state.unplacedImprovements.length) delete state.unplacedImprovements;
  return OK;
}
/** Eligible hexes for a record, ascending (for the UI). */
export const placementHexes = (state: OverworldState, recordId: string): number[] => {
  const rec = state.unplacedImprovements?.find((u) => u.id === recordId); if (!rec) return [];
  return territoryOf(state, rec.settlementId).filter((h) => canPlaceUnplaced(state, recordId, h).ok);
};

/**
 * Generic Farm records (saves from before faction-specific agriculture) become the settlement faction's agricultural improvement, keeping level and construction progress.
 * One whose hex is not eligible for the new improvement (e.g. a Plains Farm of the Highland Clans) is taken off the hex into an UNPLACED record, never deleted; the player places
 * it on an eligible hex. Idempotent: nothing happens once no `farm` remains.
 */
export function migrateGenericFarms(state: OverworldState): void {
  const notes: string[] = [];
  for (const k of Object.keys(state.improvements ?? {}).map(Number).sort((a, b) => a - b)) {
    const im = state.improvements![k]!; if (im.id !== 'farm') continue;
    const owner = territoryOwner(state, k), def = owner && agriculturalFor(owner.faction);
    if (!owner || !def) { delete state.improvements![k]; notes.push(`hex ${k}: a Farm with no human owner was removed`); continue; }
    if (eligibleTerrain(state, def, k)) { im.id = def.id; continue; }
    delete state.improvements![k]; const list = (state.unplacedImprovements ??= []); let n = 1; while (list.some((u) => u.id === `legacy-${owner.id}-${def.id}-${n}`)) n++;
    list.push({ id: `legacy-${owner.id}-${def.id}-${n}`, settlementId: owner.id, kind: def.id, level: im.level, ...(im.build ? { build: im.build } : {}), legacy: { building: 'farm', level: im.level, reason: `hex terrain not eligible for ${def.name}` } });
    notes.push(`${owner.id}: a Farm became an unplaced ${def.name} (its hex is not eligible); place it on an eligible hex`);
  }
  for (const u of [...(state.unplacedImprovements ?? [])]) if (u.kind === 'farm') {
    const faction = state.settlements[u.settlementId]?.faction, def = faction ? agriculturalFor(faction) : undefined;
    if (def) u.kind = def.id; else { state.unplacedImprovements = state.unplacedImprovements!.filter((x) => x !== u); notes.push(`${u.id}: removed (no agricultural improvement for this faction)`); }
  }
  if (state.unplacedImprovements && !state.unplacedImprovements.length) delete state.unplacedImprovements;
  if (notes.length) state.migrationNotes = [...(state.migrationNotes ?? []), ...notes];
}

/** Structural validity of territory and improvements (empty = valid): known settlements, in-bounds hexes, improvements on owned hexes of the right terrain with consistent construction state. */
export function validateTerritory(state: OverworldState): string[] {
  const out: string[] = [], g = grid(state), n = g.cols * g.rows;
  if (state.territory) for (const [k, id] of Object.entries(state.territory)) { const i = Number(k); if (!Number.isInteger(i) || i < 0 || i >= n) out.push(`territory hex ${k} is off the map`); else if (!state.settlements[id]) out.push(`territory hex ${k} belongs to unknown settlement ${id}`); }
  if (state.improvements) {
    for (const [k, im] of Object.entries(state.improvements)) {
      const i = Number(k), def = IMPROVEMENTS.find((d) => d.id === im.id);
      if (!def) { out.push(`improvement on hex ${k}: unknown kind ${im.id}`); continue; }
      if (!Number.isInteger(i) || i < 0 || i >= n) { out.push(`improvement hex ${k} is off the map`); continue; }
      if (!state.territory?.[i]) out.push(`improvement on hex ${k} is on unowned territory`);
      if (!eligibleTerrain(state, def, i)) out.push(`improvement ${im.id} on hex ${k} does not match its terrain`);
      if (!Number.isInteger(im.level) || im.level < 0 || im.level > def.levels.length || (im.level === 0 && !im.build)) out.push(`improvement on hex ${k} has an invalid level`);
      if (im.build && (!Number.isInteger(im.build.turnsLeft) || im.build.turnsLeft < 1 || im.build.toLevel !== im.level + 1 || im.build.toLevel > def.levels.length)) out.push(`improvement on hex ${k} has an invalid construction state`);
    }
  }
  const seenIds = new Set<string>();
  for (const u of state.unplacedImprovements ?? []) {
    const def = IMPROVEMENTS.find((d) => d.id === u.kind);
    if (seenIds.has(u.id)) out.push(`unplaced improvement ${u.id} is duplicated`);
    seenIds.add(u.id);
    if (!def) { out.push(`unplaced improvement ${u.id}: unknown kind ${u.kind}`); continue; }
    if (!state.settlements[u.settlementId]) out.push(`unplaced improvement ${u.id} belongs to unknown settlement ${u.settlementId}`);
    if (!Number.isInteger(u.level) || u.level < 0 || u.level > def.levels.length || (u.level === 0 && !u.build)) out.push(`unplaced improvement ${u.id} has an invalid level`);
    if (u.build && (!Number.isInteger(u.build.turnsLeft) || u.build.turnsLeft < 1 || u.build.toLevel !== u.level + 1 || u.build.toLevel > def.levels.length)) out.push(`unplaced improvement ${u.id} has an invalid construction state`);
  }
  return out;
}

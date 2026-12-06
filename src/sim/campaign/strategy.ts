import { atWar } from './diplomacy';
import { armiesAt, armiesList } from './armies';
import { getDef } from '../battle/defs';
import { hexKey, type Offset } from './hex';
import { hexDistance } from './world';
import { branchesFor, buildingDef, nextTier, tierUpgradeFor, type Cost, type Resource, type TierId } from './catalog';
import settlementsJson from '../../data/settlements.json';
import behaviourJson from '../../data/aiBehaviour.json';
import { factionStock } from './inventory';
import { aiMayInvest } from './effects';
import { mapDims } from './gameSetup';
import { productionOf, branchNeed, canBuild, canUpgrade, constructionCapacity, freeSlots, managed, levelOf, queueBuild, queueUpgrade, tierRequirements, upgradeTier } from './buildings';
import { IMPROVEMENTS, availableTo, improvementDef, improvementRequirement, buildImprovement, canBuildImprovement, canUpgradeImprovement, improvementsOf, territoryOf, upgradeImprovement } from './territory';
import type { Knowledge } from './fog';
import type { Army, OverworldState, Settlement } from './state';

/**
 * The human campaign AI's strategy layer (Doc A). It only DECIDES: every action goes through the existing rules (recruitment, Siege Attack, occupation, tier
 * requirements, improvements). Roles are AI decision labels, not player mechanics:
 *  - attack: go for an enemy target (settlement, else army), only when the force assigned to it is judged adequate;
 *  - defend: hold or go to a threatened own settlement until the threat is covered;
 *  - reinforce: join a friendly army that has room (Hard only);
 *  - reserve: weakened armies and armies with nothing worthwhile to do fall back to the nearest own settlement instead of duplicating effort.
 * Objectives are saved in `state.objectives` (one per army) and revised every AI turn; an unchanged objective keeps its `since` round.
 * All thresholds live in aiBehaviour.json as unapproved placeholders. Difficulty only switches decision quality (planning, reinforcing, development,
 * target choice); there are no bonuses. The Aswang never use this layer.
 */
export type Role = 'attack' | 'defend' | 'reinforce' | 'reserve';
export interface ObjectiveTarget { kind: 'settlement' | 'army' | 'hex'; id: string; col: number; row: number }
export interface Objective { role: Role; target?: ObjectiveTarget; since: number }
export interface PlanSettings { threatRadius: number; weakArmyFraction: number; attackMargin: number; reinforceAllies: boolean; retreatWeak: boolean; /** What the faction may know under fog of war (default: everything). */ know?: Knowledge; /** Discovered, still-active Aswang Portals (the faction's own intelligence). */ portals?: { id: string; col: number; row: number }[]; targetSelection: 'nearest' | 'weakest' }

export const strengthOf = (a: Army): number => a.squads.reduce((n, q) => n + q.soldiers, 0);
const fullStrength = (a: Army): number => a.squads.reduce((n, q) => n + getDef(q.unitId).troops, 0);
const byId = <T extends { id: string }>(a: T, b: T): number => (a.id < b.id ? -1 : 1);
const near = (state: OverworldState, faction: string, h: Offset, radius: number, sees: (h: Offset) => boolean): Army[] => armiesList(state).filter((e) => atWar(state, faction, e.faction) && hexDistance(e, h) <= radius && sees(e));
const hex = (o: Offset): Offset => ({ col: o.col, row: o.row });

/** Plan every army of one human faction: returns (and saves) one objective per army. Deterministic: ties break by id. */
export function planObjectives(state: OverworldState, faction: string, cfg: PlanSettings): Record<string, Objective> {
  const sees = cfg.know?.sees ?? ((): boolean => true), knows = cfg.know?.knows ?? ((): boolean => true);
  const mine = armiesList(state).filter((a) => a.faction === faction).sort(byId), homes = Object.values(state.settlements).filter((s) => s.faction === faction).sort(byId);
  const plan: Record<string, Objective> = {}, free = new Set(mine.map((a) => a.id)), take = (a: Army, role: Role, target?: ObjectiveTarget): void => { plan[a.id] = { role, ...(target ? { target } : {}), since: state.turn }; free.delete(a.id); };
  const nearest = <T extends Offset & { id: string }>(from: Offset, list: T[]): T | undefined => [...list].sort((x, y) => hexDistance(from, x) - hexDistance(from, y) || byId(x, y))[0];
  const freeArmies = (): Army[] => mine.filter((a) => free.has(a.id));
  // 1. (difficulty: retreat) weakened armies fall back to the nearest own settlement and wait there
  for (const a of mine) if (cfg.retreatWeak && homes.length && strengthOf(a) < fullStrength(a) * cfg.weakArmyFraction) { const h = nearest(a, homes)!; take(a, 'reserve', { kind: 'settlement', id: h.id, ...hex(h) }); }
  // 2. defend threatened settlements, most exposed first; armies already there hold; add the nearest free army only while the threat is not covered
  const exposure = (s: Settlement): { threat: number; cover: number } => ({ threat: near(state, faction, s, cfg.threatRadius, sees).reduce((n, e) => n + strengthOf(e), 0), cover: armiesAt(state, hex(s)).filter((a) => a.faction === faction).reduce((n, a) => n + strengthOf(a), 0) });
  const threatened = homes.map((s) => ({ s, ...exposure(s) })).filter((x) => x.threat > 0).sort((x, y) => (y.threat - y.cover) - (x.threat - x.cover) || byId(x.s, y.s));
  for (const t of threatened) {
    let cover = t.cover; const target: ObjectiveTarget = { kind: 'settlement', id: t.s.id, ...hex(t.s) };
    for (const a of freeArmies().filter((x) => x.col === t.s.col && x.row === t.s.row)) { take(a, 'defend', target); }
    while (cover < t.threat) { const a = nearest(t.s, freeArmies()); if (!a) break; take(a, 'defend', target); cover += strengthOf(a); }
  }
  // 3. attack: enemy settlements (else enemy armies) ordered by the difficulty's target selection; send the nearest free armies until the force is adequate; skip targets the free forces cannot take
  const foeStrength = (h: Offset): number => armiesAt(state, h).filter((a) => atWar(state, faction, a.faction) && sees(h)).reduce((n, a) => n + strengthOf(a), 0); // an army on an unseen hex is unknown to this faction
  const fromSettlements = Object.values(state.settlements).filter((s) => atWar(state, faction, s.faction) && knows(s)).map((s) => ({ id: s.id, kind: 'settlement' as const, ...hex(s) }));
  const targets = fromSettlements.length ? fromSettlements : armiesList(state).filter((a) => atWar(state, faction, a.faction) && sees(a)).map((a) => ({ id: a.id, kind: 'army' as const, ...hex(a) }));
  const dist = (t: Offset): number => Math.min(...mine.map((a) => hexDistance(a, t)), Infinity);
  const need = (t: Offset & { kind: string }): number => Math.max(1, Math.ceil(foeStrength(t) * cfg.attackMargin));
  // Aswang Portals the faction has discovered come first (survival and the Aswang threat outrank rivalry): they are attacked like any siege target
  const portalTargets = (cfg.portals ?? []).map((p) => ({ id: `portal:${p.id}`, kind: 'hex' as const, ...hex(p) }));
  const rank = (t: { id: string }): number => (t.id.startsWith('portal:') ? 0 : 1);
  const ordered = [...portalTargets, ...targets].map((t) => ({ t, need: need(t), d: dist(t) })).sort((x, y) => rank(x.t) - rank(y.t) || (cfg.targetSelection === 'weakest' ? x.need - y.need : 0) || x.d - y.d || byId(x.t, y.t));
  for (const { t, need: required } of ordered) {
    const avail = freeArmies().reduce((n, a) => n + strengthOf(a), 0); if (avail < required) continue; // not worth it yet (and no piecemeal duplicate effort)
    let assigned = 0; const target: ObjectiveTarget = { kind: t.kind, id: t.id, col: t.col, row: t.row };
    while (assigned < required) { const a = nearest(t, freeArmies()); if (!a) break; take(a, 'attack', target); assigned += strengthOf(a); }
    if (!free.size) break;
  }
  // 3b. nothing known to attack: the nearest free army scouts toward the nearest unexplored hex (so the faction finds targets without seeing hidden information)
  if (!targets.length && cfg.know) { const scout = freeArmies()[0], unknown = scout ? cfg.know.unknownHexes().sort((x, y) => hexDistance(scout, x) - hexDistance(scout, y) || x.row - y.row || x.col - y.col)[0] : undefined; if (scout && unknown) take(scout, 'attack', { kind: 'hex', id: `${unknown.col},${unknown.row}`, col: unknown.col, row: unknown.row }); }
  // 4. what is left: join a friendly army with room (Hard), otherwise wait in reserve at the nearest own settlement
  for (const a of freeArmies()) {
    const lead = cfg.reinforceAllies ? nearest(a, mine.filter((x) => x.id !== a.id && !free.has(x.id) && plan[x.id]!.role !== 'reserve' && x.squads.length + a.squads.length <= 10)) : undefined;
    if (lead) { take(a, 'reinforce', { kind: 'army', id: lead.id, ...hex(lead) }); continue; }
    const h = homes.length ? nearest(a, homes) : undefined; take(a, 'reserve', h ? { kind: 'settlement', id: h.id, ...hex(h) } : undefined);
  }
  // keep `since` for objectives that did not change; forget armies that are gone
  const prev = state.objectives ?? {}, next: Record<string, Objective> = {};
  for (const [id, o] of Object.entries(plan)) { const p = prev[id]; next[id] = p && p.role === o.role && p.target?.id === o.target?.id && p.target?.kind === o.target?.kind ? { ...o, since: p.since } : o; }
  state.objectives = next; return next;
}

/** The hex an army should hold or move to under its objective (reinforce follows the lead army's current position). */
export function objectiveHex(state: OverworldState, o: Objective): Offset | undefined {
  if (!o.target) return undefined;
  if (o.target.kind === 'hex') return { col: o.target.col, row: o.target.row };
  if (o.target.kind === 'army') { const a = state.armies[o.target.id]; return a ? hex(a) : undefined; }
  const s = state.settlements[o.target.id]; return s ? hex(s) : undefined;
}
export const sameHex = (a: Offset, b: Offset): boolean => hexKey(a) === hexKey(b);

/** What development may spend: `reserve` is held back for recruitment (Doc 4), per resource. Defaults to nothing held back. */
/** `progressionGold` (BV-88): Gold held toward the next settlement tier; optional spending (production improvements, faction buildings) may not take stock below it. */
export interface DevelopOptions { stage?: 'all' | 'essential' | 'lower'; reserve?: Cost; progressionGold?: number }
/** Can the faction pay `cost` and still keep `reserve`? (Per resource: stock - cost >= reserve.) */
export function affordable(state: OverworldState, faction: string, cost: Cost, reserve: Cost = {}): boolean {
  for (const r of ['gold', 'lumber', 'iron', 'food'] as const) { if ((cost[r] ?? 0) > 0 && factionStock(state, faction, r) - (cost[r] ?? 0) < (reserve[r] ?? 0)) return false; }
  return true;
}
/**
 * Settlement development through the existing rules only: upgrade the tier when every requirement is met; else work on the first unmet requirement
 * that can be acted on (a tier-prerequisite improvement or building); else build or upgrade a production improvement. At most ONE action per settlement per turn.
 * `stage` splits it for the spending priorities: 'essential' = tier upgrade and tier prerequisites, 'lower' = production improvements. Anything that would eat into
 * `reserve` (the recruitment reserve) waits. Returns how many actions were taken. Settlements under occupation do nothing.
 */
export function aiDevelop(state: OverworldState, faction: string, opts: DevelopOptions = {}): number {
  const stage = opts.stage ?? 'all', reserve = opts.reserve ?? {}; let actions = 0;
  const ok = (cost: Cost): boolean => affordable(state, faction, cost, { ...reserve, gold: (reserve.gold ?? 0) + (opts.progressionGold ?? 0) }); // optional spending: leaves the recruitment reserve AND the tier reserve
  const okNeeded = (cost: Cost): boolean => affordable(state, faction, cost, reserve); // production of a resource the next tier lacks is progression, not optional
  for (const s of Object.values(state.settlements).filter((x) => x.faction === faction && managed(x)).sort(byId)) {
    if (state.occupations?.[s.id]) continue;
    const t = tierRequirements(state, s); if (!t.next) continue;
    const up = tierUpgradeFor(s.tier);
    if (stage !== 'lower') {
      if (t.ok && up && okNeeded(up.resources) && upgradeTier(state, s.id).ok) { actions++; continue; }
      if (up && !t.ok) {
        if (tryImprovementRequirement(state, s, up.improvements ?? [], okNeeded)) { actions++; continue; }
        if (tryBuildingRequirement(state, s, up.buildings, okNeeded)) { actions++; continue; }
      }
    }
    if (stage !== 'essential' && (tryProductionImprovement(state, s, ok, okNeeded, turnsToGold(state, faction, opts.progressionGold ?? 0)) || tryFactionBuilding(state, s, ok))) actions++;
  }
  return actions;
}
export function eligibleHexes(state: OverworldState, s: Settlement, kind: string): number[] {
  const cols = hexColsOf(state), pos = (h: number): Offset => ({ col: h % cols, row: Math.floor(h / cols) });
  const all = territoryOf(state, s.id).filter((h) => canBuildImprovement(state, h, kind, s.faction).ok), isDeposit = !!improvementDef(kind).deposit;
  // AI choice (not a rule): leave deposit hexes for deposit improvements unless nothing else is eligible, so a farm never covers the Iron deposit (BV-86)
  const free = isDeposit ? all : all.filter((h) => !state.deposits?.[h]);
  return (free.length ? free : all).sort((a, b) => hexDistance(s, pos(a)) - hexDistance(s, pos(b)) || a - b);
}
const hexColsOf = (state: OverworldState): number => mapDims(state.setup.mapSize).cols;
function tryImprovementRequirement(state: OverworldState, s: Settlement, reqs: { improvement: string; level: number }[], ok: (c: Cost) => boolean): boolean {
  for (const r of reqs) {
    const need = improvementRequirement(state, s, r); if (need.met || !need.id) continue;
    const have = improvementsOf(state, s.id).filter((x) => x.improvement.id === need.id);
    const growing = have.find((x) => x.improvement.build); if (growing) return false; // already on its way: wait
    const up = have.find((x) => canUpgradeImprovement(state, x.hex, s.faction).ok); if (up) return ok(improvementDef(need.id).levels[up.improvement.level]!.cost) && upgradeImprovement(state, up.hex, s.faction).ok;
    const h = eligibleHexes(state, s, need.id)[0]; if (h !== undefined) return ok(improvementDef(need.id).levels[0]!.cost) && buildImprovement(state, h, need.id, s.faction).ok;
  }
  return false;
}
function tryBuildingRequirement(state: OverworldState, s: Settlement, reqs: { building: string; level: number }[], ok: (c: Cost) => boolean): boolean {
  for (const r of reqs) {
    if (levelOf(s, r.building) >= r.level || s.projects.some((p) => p.building === r.building)) continue;
    const slot = s.buildings.findIndex((b) => b && b.id === r.building && b.level < r.level);
    const lvl = levelOf(s, r.building), pendingOk = (GOLD_RESERVE_CFG.exemptTierPrerequisites || aiMayInvest({ building: r.building, toLevel: lvl + 1, faction: s.faction, fromLevel: lvl || undefined })); // BV-88 flag: tier prerequisites exempt from the pending-effect rule
    if (!pendingOk) continue;
    if (slot >= 0) { { const br = aiBranch(s, slot); if (canUpgrade(s, slot, undefined, br).ok) return ok(buildingDef(r.building).levels[s.buildings[slot]!.level]!.cost) && queueUpgrade(state, s.id, slot, undefined, br).ok; } continue; }
    for (let i = 0; i < s.buildings.length; i++) if (s.buildings[i] === null && canBuild(state, s, r.building, i).ok) return ok(buildingDef(r.building).levels[0]!.cost) && queueBuild(state, s.id, r.building, i).ok;
  }
  return false;
}
const GOLD_RESERVE_CFG = (behaviourJson as unknown as { goldReserve: { exemptTierPrerequisites: boolean } }).goldReserve;
const PREFS = (behaviourJson as unknown as { buildingPreferences: { buildings: Record<string, string[]>; branches: Record<string, string[]> } }).buildingPreferences;
/** The AI's branch choice for the next upgrade of a slot (undefined when none is needed): the first option whose category the faction prefers (BV-85). */
export function aiBranch(s: Settlement, slot: number): string | undefined {
  const need = branchNeed(s, slot); if (!need.required) return undefined;
  const b = s.buildings[slot]!, prefs = PREFS.branches[s.faction] ?? [], opts = branchesFor(b.id, s.faction).filter((x) => need.options.includes(x.id));
  const rank = (cat: string): number => { const i = prefs.indexOf(cat); return i < 0 ? prefs.length : i; };
  return [...opts].sort((x, y) => rank(x.category) - rank(y.category))[0]?.id;
}
/** Slots the tier path still needs: for every remaining tier upgrade, the distinct prerequisite buildings not yet built (they are carried after each upgrade, so the worst single upgrade counts). Faction development must leave this many slots free. */
function slotsNeededForTier(state: OverworldState, s: Settlement): number {
  let need = 0, tier: TierId | undefined = s.tier;
  while (tier) { const up = tierUpgradeFor(tier); if (!up) break; need = Math.max(need, up.buildings.filter((r) => !s.buildings.some((b) => b && b.id === r.building)).length); tier = nextTier(tier); }
  void state; return need;
}
/** Faction development: after the tier path is covered and a slot and construction capacity are spare, upgrade or build the faction's preferred buildings, through the same rules as the player. */
function tryFactionBuilding(state: OverworldState, s: Settlement, ok: (c: Cost) => boolean): boolean {
  if (s.projects.length >= constructionCapacity(s)) return false;
  const order = PREFS.buildings[s.faction] ?? [];
  for (const id of order) {
    const slot = s.buildings.findIndex((b) => b && b.id === id);
    if (slot >= 0) { const b = s.buildings[slot]!, br = aiBranch(s, slot); if (aiMayInvest({ building: id, toLevel: b.level + 1, faction: s.faction, branch: br ?? b.branch, fromLevel: b.level, fromBranch: b.branch }) && canUpgrade(s, slot, undefined, br).ok && ok(buildingDef(id).levels[b.level]!.cost) && queueUpgrade(state, s.id, slot, undefined, br).ok) return true; continue; }
  }
  if (freeSlots(s) <= slotsNeededForTier(state, s)) return false;
  for (const id of order) {
    if (s.buildings.some((b) => b && b.id === id) || s.projects.some((p) => p.building === id)) continue;
    if (!aiMayInvest({ building: id, toLevel: 1, faction: s.faction })) continue; // BV-88: nothing whose effects are all pending / inactive for the owner
    const i = s.buildings.findIndex((b, n) => b === null && !s.projects.some((p) => p.slot === n));
    if (i >= 0 && canBuild(state, s, id, i).ok && ok(buildingDef(id).levels[0]!.cost) && queueBuild(state, s.id, id, i).ok) return true;
  }
  return false;
}
const PASSIVE = (settlementsJson as unknown as { passiveIncome: { gold: Record<string, number>; lumber: number } }).passiveIncome;
/** Income per turn of `r` of the whole faction as things stand, counting improvements that are being built or upgraded as already finished (so one shortfall is never answered twice). */
export function incomeProjection(state: OverworldState, faction: string, r: Resource): number {
  let n = 0;
  for (const s of Object.values(state.settlements).filter((x) => x.faction === faction && managed(x) && !state.occupations?.[x.id])) {
    n += (r === 'gold' ? PASSIVE.gold[s.tier] ?? 0 : r === 'lumber' ? PASSIVE.lumber : 0) + (productionOf(s)[r] ?? 0);
    for (const [k, im] of Object.entries(state.improvements ?? {})) {
      if (state.territory?.[Number(k)] !== s.id) continue; const def = improvementDef(im.id); if (def.resource !== r) continue;
      const lv = Math.max(im.level, im.build?.toLevel ?? 0); if (lv >= 1) n += def.levels[lv - 1]!.produce;
    }
  }
  return n;
}
/** BV-89: how much of `r` the settlement's NEXT tier upgrade will still lack once the Gold for it is ready: need - stock - projected income over the turns the other requirements (Gold) still take. 0 = no investment needed. `horizon` is those turns. */
export function resourceShortfall(state: OverworldState, s: Settlement, r: string | undefined, horizon: number): number {
  const up = tierUpgradeFor(s.tier); if (!up || (r !== 'lumber' && r !== 'iron')) return 0;
  return Math.max(0, (up.resources[r] ?? 0) - factionStock(state, s.faction, r) - incomeProjection(state, s.faction, r) * horizon);
}
/** Turns until the faction holds `gold` at its projected Gold income (0 when already there or no target given). */
export function turnsToGold(state: OverworldState, faction: string, gold: number): number { const inc = incomeProjection(state, faction, 'gold'); return gold <= factionStock(state, faction, 'gold') ? 0 : inc <= 0 ? Infinity : Math.ceil((gold - factionStock(state, faction, 'gold')) / inc); }
/**
 * BV-89: Lumber Yard and Iron Diggings are PROGRESSION-ENABLING only while the next tier would still lack the resource after existing stock, existing production and works under
 * construction have run for `horizon` turns (the time the tier's Gold still takes); only then do they use the reserve-exempt payment, and a level is added only while a shortfall
 * remains, so production never overshoots the projected need. Everything else (including the same improvements when no shortfall is projected) is optional spending under the reserve.
 */
function tryProductionImprovement(state: OverworldState, s: Settlement, ok: (c: Cost) => boolean, okNeeded: (c: Cost) => boolean = ok, horizon = 0): boolean {
  const short = (r: string | undefined): boolean => resourceShortfall(state, s, r, horizon) > 0;
  const defs = IMPROVEMENTS.filter((x) => availableTo(x, s.faction) && (!x.deposit || short(x.resource)));
  const needed = (d: { resource?: string }): boolean => short(d.resource);
  for (const d of [...defs.filter(needed), ...defs.filter((x) => !needed(x))]) {
    const pay = needed(d) ? okNeeded : ok;
    const have = improvementsOf(state, s.id).filter((x) => x.improvement.id === d.id);
    const up = have.find((x) => canUpgradeImprovement(state, x.hex, s.faction).ok); if (up && pay(d.levels[up.improvement.level]!.cost) && upgradeImprovement(state, up.hex, s.faction).ok) return true;
    if (!have.length) { const h = eligibleHexes(state, s, d.id)[0]; if (h !== undefined && pay(d.levels[0]!.cost) && buildImprovement(state, h, d.id, s.faction).ok) return true; }
  }
  return false;
}

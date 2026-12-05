import { rec, seenByPlayer } from './turnReport/recorder';
import { builtInFor, displayName, branchesFor, branchLevelOf, buildingDef, supportsBuilding, LIMITS, CANCEL_REFUND, CAPTURE, DEMOLISH_REFUND, nextTier, tierDef, tierRank, tierUpgradeFor, type BuildingDef, type Cost, type Effect, type Requirement, type Resource, type TierId } from './catalog';
import { creditRefund, factionStock, spend, syncStorage } from './inventory';
import { updateExploration } from './fog';
import { expandTerritory, improvementRequirement } from './territory';
import { HUMAN_FACTIONS, type OverworldState, type Project, type Settlement } from './state';

/** Building rules: slots, prerequisites, construction and upgrade projects, queues, demolition, effects, tier progression. Pure; one implementation shared by every human faction. */
export interface Result { ok: boolean; reasons: string[] }
const fail = (...reasons: string[]): Result => ({ ok: false, reasons });
const OK: Result = { ok: true, reasons: [] };

export const managed = (s: Settlement): boolean => HUMAN_FACTIONS.includes(s.faction); // the Aswang do not use this system

/** A building is ACTIVE when every requirement of its current level is met by another active building (checked fresh, never stored). */
export function isActive(s: Settlement, slot: number, depth = 0): boolean {
  const b = s.buildings[slot]; if (!b || depth > 8) return false;
  if (!supportsBuilding(b.id, s.faction)) return false; // captured faction-exclusive building: kept and visible, its effects are off (BV-85)
  return buildingDef(b.id).levels[b.level - 1]!.requires.every((r) => meets(s, r, depth + 1));
}
function meets(s: Settlement, r: Requirement, depth: number): boolean {
  return s.buildings.some((b, i) => b !== null && b.id === r.building && b.level >= r.level && isActive(s, i, depth));
}
export const levelOf = (s: Settlement, id: string): number => Math.max(0, ...s.buildings.map((b) => (b && b.id === id ? b.level : 0)));
export const missing = (s: Settlement, requires: Requirement[]): Requirement[] => requires.filter((r) => !meets(s, r, 0));

/** The effects that currently do something: the current level of every ACTIVE building, effects whose status is 'active' only. */
export function activeEffects(s: Settlement): { building: string; level: number; effect: Effect }[] {
  const out: { building: string; level: number; effect: Effect }[] = [];
  s.buildings.forEach((b, i) => { if (b && isActive(s, i)) for (const e of buildingDef(b.id).levels[b.level - 1]!.effects) if (e.status === 'active') out.push({ building: b.id, level: b.level, effect: e }); });
  return out;
}
/** Pending effects of built buildings: shown honestly, never applied. */
export function pendingEffects(s: Settlement): { building: string; level: number; effect: Effect }[] {
  const out: { building: string; level: number; effect: Effect }[] = [];
  s.buildings.forEach((b, i) => { if (b) for (const e of buildingDef(b.id).levels[b.level - 1]!.effects) if (e.status === 'pending') out.push({ building: b.id, level: b.level, effect: e }); void i; });
  return out;
}

/** What a built slot is really doing, for the interface: operating or not, which effects apply now, which are pending, which prerequisites are missing. */
export interface BuildingReport { operational: boolean; inEffect: Effect[]; idle: Effect[]; pending: Effect[]; missing: Requirement[] }
export function describeBuilding(s: Settlement, slot: number): BuildingReport | undefined {
  const b = s.buildings[slot]; if (!b) return undefined;
  const lv = buildingDef(b.id).levels[b.level - 1]!, operational = isActive(s, slot);
  return { operational, inEffect: operational ? lv.effects.filter((e) => e.status === 'active') : [], idle: operational ? [] : lv.effects.filter((e) => e.status === 'active'), pending: [...lv.effects.filter((e) => e.status === 'pending'), ...((branchesFor(b.id, s.faction).find((x) => x.id === b.branch)?.effects ?? []).filter((e) => e.status === 'pending'))], missing: missing(s, lv.requires) };
}

export const populationCapacity = (s: Settlement): number => tierDef(s.tier).basePopulationCapacity + activeEffects(s).filter((x) => x.effect.type === 'populationCapacity').reduce((n, x) => n + (x.effect.amount ?? 0), 0);
/** Settlement defense for the siege battles to read: the summed rating and the base-HP bonus percentage of the active defense buildings. */
export function defenseOf(s: Settlement): { rating: number; baseHpBonusPct: number } {
  const d = activeEffects(s).filter((x) => x.effect.type === 'defense');
  return { rating: d.reduce((n, x) => n + (x.effect.value ?? 0), 0), baseHpBonusPct: d.reduce((n, x) => n + (x.effect.baseHpBonusPct ?? 0), 0) };
}
export const productionOf = (s: Settlement): Partial<Record<Resource, number>> => {
  const out: Partial<Record<Resource, number>> = {};
  for (const x of activeEffects(s)) if (x.effect.type === 'produce' && x.effect.resource) out[x.effect.resource] = (out[x.effect.resource] ?? 0) + (x.effect.amount ?? 0);
  return out;
};

/** Slots in use: built buildings that are not carried, plus new buildings under construction. Carried buildings do not count (BV-55). */
export const slotsUsed = (s: Settlement): number => s.buildings.filter((b) => b !== null && !b.carried && !b.builtIn).length + s.projects.filter((p) => p.kind === 'build').length;
export const freeSlots = (s: Settlement): number => Math.max(0, tierDef(s.tier).buildingSlots - slotsUsed(s));
export const carriedCount = (s: Settlement): number => s.buildings.filter((b) => b?.carried || b?.builtIn).length; // built-in structures (BV-86) hold an entry but no slot, like carried buildings

/** Every construction project of a settlement as display data: nothing is hidden because of the capacity (capacity only limits how many run at once). */
export interface ProjectRow { id: number; building: string; label: string; kind: Project['kind']; state: Project['state']; interrupted: boolean; done: number; total: number }
export function projectRows(s: Settlement): ProjectRow[] {
  return s.projects.map((p) => { const total = levelDef(buildingDef(p.building), p.toLevel).turns; return { id: p.id, building: p.building, label: `${buildingDef(p.building).name} ${p.kind === 'upgrade' ? `-> L${p.toLevel}` : 'new'}`, kind: p.kind, state: p.state, interrupted: !!p.interrupted, done: Math.max(0, total - p.turnsLeft), total }; });
}

export const constructionCapacity = (s: Settlement): number => tierDef(s.tier).constructionCapacity;
/** Projects that occupy a construction slot: active and paused (a paused project keeps its slot and its progress). */
export const runningProjects = (s: Settlement): Project[] => s.projects.filter((p) => p.state !== 'queued');
export const projectAt = (s: Settlement, slot: number): Project | undefined => s.projects.find((p) => p.slot === slot);
const levelDef = (b: BuildingDef, level: number) => b.levels[level - 1]!;
/** How many of a building the scope already has: built (carried or not) plus under construction. A carried building never escapes a limit. */
export const countBuilt = (state: OverworldState, faction: string, id: string, settlementId?: string): number =>
  Object.values(state.settlements).filter((s) => s.faction === faction && (!settlementId || s.id === settlementId)).reduce((n, s) => n + s.buildings.filter((b) => b?.id === id).length + s.projects.filter((p) => p.kind === 'build' && p.building === id).length, 0);
/** Why a building would break a limit (empty when it would not). Applies to every building with a configured limit, whatever its carry status. */
export function limitReasons(state: OverworldState, s: Settlement, id: string): string[] {
  const l = LIMITS[id], out: string[] = []; if (!l) return out;
  if (l.perFaction !== undefined && countBuilt(state, s.faction, id) >= l.perFaction) out.push(`A faction can have only ${l.perFaction === 1 ? 'one' : l.perFaction} ${buildingDef(id).name}${l.perFaction === 1 ? '' : 's'} (buildings carried from earlier tiers count).`);
  if (l.perSettlement !== undefined && countBuilt(state, s.faction, id, s.id) >= l.perSettlement) out.push(`A settlement can have only ${l.perSettlement} ${buildingDef(id).name} (carried buildings count).`);
  return out;
}
/** Consistency of the settlements' buildings: carried buildings may exceed the slot count, new ones may not; limits hold for ALL buildings. Empty = valid. */
export function validateSettlements(state: OverworldState): string[] {
  const out: string[] = [];
  for (const s of Object.values(state.settlements)) {
    const fresh = s.buildings.filter((b) => b !== null && !b.carried && !b.builtIn).length;
    if (fresh > tierDef(s.tier).buildingSlots) out.push(`${s.id}: ${fresh} non-carried buildings exceed ${tierDef(s.tier).buildingSlots} building slots`);
    for (const id of Object.keys(LIMITS)) { if (id.startsWith('_')) continue; const l = LIMITS[id]!; if (l.perSettlement !== undefined && countBuilt(state, s.faction, id, s.id) > l.perSettlement) out.push(`${s.id}: too many ${id}`); }
  }
  for (const faction of new Set(Object.values(state.settlements).map((s) => s.faction))) for (const id of Object.keys(LIMITS)) { if (id.startsWith('_')) continue; const l = LIMITS[id]!; if (l.perFaction !== undefined && countBuilt(state, faction, id) > l.perFaction) out.push(`${faction}: more than ${l.perFaction} ${id}`); }
  return out;
}

/** Start queued projects while construction capacity is free (automatic queue progression). Nothing starts while besieged or captured. */
export function startQueued(s: Settlement): void {
  if (s.status !== 'normal') return;
  for (const p of s.projects) if (p.state === 'queued' && runningProjects(s).length < constructionCapacity(s)) p.state = 'active';
}

/** Can this building be constructed in this slot? Every reason it cannot is listed. */
/** Player-issued actions pass the acting faction (`by`): a settlement can only be managed by its own faction. The AI passes its own faction. Omitted = an internal call (tests, tools). */
export const NOT_YOURS = 'This settlement belongs to another faction.';
/** Whether the PLAYER (state.faction) may open the management interface of a settlement (the UI asks this before opening it). */
export const playerMayManage = (state: OverworldState, settlementId: string): Result => { const s = state.settlements[settlementId]; return !s ? { ok: false, reasons: ['No such settlement.'] } : s.faction === state.faction ? { ok: true, reasons: [] } : { ok: false, reasons: [NOT_YOURS] }; };
export function canBuild(state: OverworldState, s: Settlement, buildingId: string, slot: number, by?: string): Result {
  if (by !== undefined && s.faction !== by) return fail(NOT_YOURS);
  if (!managed(s)) return fail('The Aswang do not use the settlement building system.');
  const def = buildingDef(buildingId), reasons: string[] = [];
  if (def.retired) reasons.push(`${def.name} is retired and can no longer be built (existing ones keep working).`);
  if (!supportsBuilding(buildingId, s.faction)) reasons.push(`${def.name} belongs to another faction.`);
  if (builtInFor(s.faction) === buildingId && (s.buildings.some((b) => b?.id === buildingId) || s.projects.some((p) => p.building === buildingId))) reasons.push(`${displayName(buildingId, s.faction)} is built into every ${s.faction === 'aswang' ? '' : 'settlement of this faction'} and cannot be built again.`);
  if (slot < 0 || slot >= s.buildings.length) return fail('That is not a building slot of this settlement.');
  if (s.buildings[slot]) reasons.push('That slot already holds a building.');
  if (projectAt(s, slot)) reasons.push('That slot already has a project.');
  if (freeSlots(s) <= 0) reasons.push(`No free building slot (${tierDef(s.tier).buildingSlots} for a ${tierDef(s.tier).name}).`);
  if (tierRank(s.tier) < tierRank(def.minTier)) reasons.push(`Needs a ${tierDef(def.minTier).name}.`);
  for (const r of missing(s, levelDef(def, 1).requires)) reasons.push(`Needs ${buildingDef(r.building).name} level ${r.level}.`);
  reasons.push(...limitReasons(state, s, buildingId));
  return reasons.length ? { ok: false, reasons } : OK;
}

/** The branch decision for the next upgrade of this slot: none needed, a choice is required (options), or already fixed. */
export function branchNeed(s: Settlement, slot: number): { required: boolean; options: string[]; chosen?: string } {
  const b = s.buildings[slot]; if (!b) return { required: false, options: [] };
  const opts = branchesFor(b.id, s.faction).map((x) => x.id); if (!opts.length) return { required: false, options: [] };
  if (b.branch) return { required: false, options: [], chosen: b.branch };
  return { required: b.level + 1 >= branchLevelOf(b.id), options: b.level + 1 >= branchLevelOf(b.id) ? opts : [] };
}
export function canUpgrade(s: Settlement, slot: number, by?: string, branch?: string): Result {
  if (by !== undefined && s.faction !== by) return fail(NOT_YOURS);
  if (!managed(s)) return fail('The Aswang do not use the settlement building system.');
  const b = s.buildings[slot];
  if (!b) return fail('There is no building in that slot.');
  const def = buildingDef(b.id);
  if (b.level >= def.levels.length) return fail('Already at the maximum level.');
  if (projectAt(s, slot)) return fail('That building already has a project.');
  if (!supportsBuilding(b.id, s.faction)) return fail(`${def.name} belongs to another faction and cannot be upgraded.`);
  const reasons = missing(s, levelDef(def, b.level + 1).requires).map((r) => `Needs ${buildingDef(r.building).name} level ${r.level}.`);
  const need = branchNeed(s, slot);
  if (need.required && (branch === undefined || !need.options.includes(branch))) reasons.push(`Choose one specialization: ${need.options.join(' or ')} (it cannot be changed later).`);
  if (!need.required && branch !== undefined) reasons.push(need.chosen ? `This building already has the ${need.chosen} specialization and branches cannot be switched.` : 'This upgrade has no specialization to choose.');
  return reasons.length ? { ok: false, reasons } : OK;
}

function startProject(state: OverworldState, s: Settlement, kind: Project['kind'], building: string, slot: number, toLevel: number, branch?: string): Result {
  const cost = levelDef(buildingDef(building), toLevel).cost;
  const paid = spend(state, s.id, cost, kind === 'upgrade' ? 'building upgrades' : 'construction');
  if (!paid.ok) return fail(`Not enough ${paid.short.join(', ')}.`);
  s.projects.push({ id: s.nextProjectId++, kind, building, slot, toLevel, turnsLeft: levelDef(buildingDef(building), toLevel).turns, paid: { ...cost }, state: 'queued', ...(branch ? { branch } : {}) });
  startQueued(s);
  return OK;
}

export function queueBuild(state: OverworldState, settlementId: string, buildingId: string, slot: number, by?: string): Result {
  const s = state.settlements[settlementId]; if (!s) return fail('No such settlement.');
  const can = canBuild(state, s, buildingId, slot, by); if (!can.ok) return can;
  return startProject(state, s, 'build', buildingId, slot, 1);
}

export function queueUpgrade(state: OverworldState, settlementId: string, slot: number, by?: string, branch?: string): Result {
  const s = state.settlements[settlementId]; if (!s) return fail('No such settlement.');
  const can = canUpgrade(s, slot, by, branch); if (!can.ok) return can;
  const b = s.buildings[slot]!; return startProject(state, s, 'upgrade', b.id, slot, b.level + 1, branch);
}

/** Demolition is always allowed, even when other buildings depend on this one: dependants stay and become inactive. */
export function demolish(state: OverworldState, settlementId: string, slot: number, by?: string): Result {
  const s = state.settlements[settlementId]; if (s && by !== undefined && s.faction !== by) return fail(NOT_YOURS);
  if (!s || !s.buildings[slot]) return fail('There is no building in that slot.');
  const p = projectAt(s, slot); if (p) cancelProject(state, settlementId, p.id);
  if (s.buildings[slot]!.builtIn && supportsBuilding(s.buildings[slot]!.id, s.faction)) return fail('The built-in structure of a settlement cannot be demolished.');
  const b = s.buildings[slot]!;
  refund(state, s, levelsPaid(b), DEMOLISH_REFUND);
  s.buildings[slot] = null; trimSlots(s); syncStorage(state);
  startQueued(s);
  return OK;
}
/** After a demolition, drop trailing empty entries that no slot or carried building needs (never an entry a project points at). */
function trimSlots(s: Settlement): void {
  while (s.buildings.length > tierDef(s.tier).buildingSlots + carriedCount(s) && s.buildings[s.buildings.length - 1] === null && !s.projects.some((p) => p.slot === s.buildings.length - 1)) s.buildings.pop();
}
const levelsPaid = (b: { id: string; level: number }): Cost => { const t: Record<string, number> = {}; for (let l = 1; l <= b.level; l++) for (const [k, v] of Object.entries(buildingDef(b.id).levels[l - 1]!.cost)) t[k] = (t[k] ?? 0) + (v ?? 0); return t; };
function refund(state: OverworldState, s: Settlement, cost: Cost, fraction: number): void { creditRefund(state, s, cost, fraction); }

export function cancelProject(state: OverworldState, settlementId: string, projectId: number, by?: string): Result {
  const s = state.settlements[settlementId]; const p = s?.projects.find((x) => x.id === projectId);
  if (s && by !== undefined && s.faction !== by) return fail(NOT_YOURS);
  if (!s || !p) return fail('No such project.');
  s.projects = s.projects.filter((x) => x.id !== projectId);
  refund(state, s, p.paid, CANCEL_REFUND);
  startQueued(s);
  return OK;
}
export function pauseProject(s: Settlement, projectId: number, by?: string): Result {
  if (by !== undefined && s.faction !== by) return fail(NOT_YOURS);
  const p = s.projects.find((x) => x.id === projectId);
  if (!p || p.state !== 'active') return fail('Only an active project can be paused.');
  p.state = 'paused'; return OK;
}
export function resumeProject(s: Settlement, projectId: number, by?: string): Result {
  if (by !== undefined && s.faction !== by) return fail(NOT_YOURS);
  const p = s.projects.find((x) => x.id === projectId);
  if (!p || p.state !== 'paused') return fail('That project is not paused.');
  if (s.status !== 'normal') return fail(s.status === 'besieged' ? 'The settlement is under siege.' : 'The settlement has been captured.');
  p.state = 'active'; delete p.interrupted; return OK;
}
/** Move a queued project up (-1) or down (+1) among the queued projects. */
export function moveProject(s: Settlement, projectId: number, delta: -1 | 1, by?: string): Result {
  if (by !== undefined && s.faction !== by) return fail(NOT_YOURS);
  const queued = s.projects.filter((p) => p.state === 'queued'); const i = queued.findIndex((p) => p.id === projectId);
  const j = i + delta; if (i < 0 || j < 0 || j >= queued.length) return fail('It cannot move that way.');
  const a = s.projects.indexOf(queued[i]!), b = s.projects.indexOf(queued[j]!);
  [s.projects[a], s.projects[b]] = [s.projects[b]!, s.projects[a]!]; return OK;
}

/** Siege or capture (never mere enemy proximity) interrupts construction: running projects pause, progress is kept, nothing restarts by itself. */
export function setStatus(s: Settlement, status: Settlement['status']): void {
  s.status = status;
  if (status !== 'normal') for (const p of s.projects) if (p.state === 'active') { p.state = 'paused'; p.interrupted = true; }
}
/** Capture: configured damage only (all zero until approved), construction interrupted, ownership changes. No occupation, resistance or loyalty system. */
export function captureSettlement(state: OverworldState, settlementId: string, newFaction: string, roll: () => number = () => 0.5): void {
  const s = state.settlements[settlementId]; if (!s) return;
  setStatus(s, 'captured'); s.faction = newFaction;
  s.buildings.forEach((b, i) => { if (b && roll() < CAPTURE.buildingDamageChance) s.buildings[i] = b.level - CAPTURE.levelLoss >= 1 ? { id: b.id, level: b.level - CAPTURE.levelLoss } : null; });
  for (const p of s.projects) p.turnsLeft = Math.min(buildingDef(p.building).levels[p.toLevel - 1]!.turns, Math.ceil(p.turnsLeft + buildingDef(p.building).levels[p.toLevel - 1]!.turns * CAPTURE.progressLossFraction));
  syncStorage(state);
}

/** One campaign turn of construction for one settlement: active projects advance, finished ones are built, queued ones start. */
export function progressConstruction(state: OverworldState, s: Settlement): void {
  if (s.status === 'normal') {
    for (const p of [...s.projects]) {
      if (p.state !== 'active') continue;
      p.turnsLeft -= 1;
      if (p.turnsLeft <= 0) {
        const prev = s.buildings[p.slot]; s.buildings[p.slot] = { id: p.building, level: p.toLevel, ...(p.branch ?? prev?.branch ? { branch: (p.branch ?? prev?.branch)! } : {}), ...(prev?.builtIn || (p.kind === 'build' && builtInFor(s.faction) === p.building) ? { builtIn: true } : {}) };
        s.projects = s.projects.filter((x) => x.id !== p.id);
        rec(state, { t: 'built', faction: s.faction, settlement: s.id, name: s.name, building: p.building, level: p.toLevel, upgrade: p.kind === 'upgrade', seen: seenByPlayer(state, s, s.faction) });
      }
    }
  }
  syncStorage(state); startQueued(s);
}

/** Tier progression: population, resources and exact buildings at exact levels, each with whether it is met. */
export interface TierRequirement { label: string; met: boolean; have: number; need: number }
export function tierRequirements(state: OverworldState, s: Settlement): { next?: TierId; items: TierRequirement[]; ok: boolean; placeholder: boolean } {
  const next = nextTier(s.tier), up = tierUpgradeFor(s.tier);
  if (!next || !up) return { items: [], ok: false, placeholder: false };
  const items: TierRequirement[] = [{ label: 'Population', met: s.population >= up.population, have: s.population, need: up.population }];
  for (const [r, n] of Object.entries(up.resources)) { const have = factionStock(state, s.faction, r as Resource); items.push({ label: `${r[0]!.toUpperCase()}${r.slice(1)} (faction stock)`, met: have >= (n ?? 0), have, need: n ?? 0 }); }
  for (const b of up.buildings) items.push({ label: `${buildingDef(b.building).name} level ${b.level}`, met: meets(s, b, 0), have: levelOf(s, b.building), need: b.level });
  for (const im of up.improvements ?? []) { const r = improvementRequirement(state, s, im); items.push({ label: `${r.name} improvement level ${im.level} (active, completed, anywhere in this settlement's territory)`, met: r.met, have: r.have, need: im.level }); }
  return { next, items, ok: items.every((i) => i.met), placeholder: !!up.placeholder };
}
/** Upgrade the settlement tier: the resource requirement is spent atomically (settlement stock first), the new slots appear empty. */
export function upgradeTier(state: OverworldState, settlementId: string, by?: string): Result {
  const s = state.settlements[settlementId]; if (!s) return fail('No such settlement.');
  if (by !== undefined && s.faction !== by) return fail(NOT_YOURS);
  if (!managed(s)) return fail('The Aswang do not use the settlement building system.');
  const t = tierRequirements(state, s); if (!t.next) return fail('Already at the highest tier.');
  const unmet = t.items.filter((i) => !i.met); if (unmet.length) return fail(...unmet.map((i) => `${i.label}: ${i.have} of ${i.need}.`));
  const up = tierUpgradeFor(s.tier)!;
  const cost: Cost = {}; for (const [r, n] of Object.entries(up.resources)) if (n && r !== 'food') cost[r as 'gold'] = n;
  const paid = spend(state, s.id, cost, 'settlement upgrade'); if (!paid.ok) return fail(`Not enough ${paid.short.join(', ')}.`);
  rec(state, { t: 'tier', faction: s.faction, settlement: s.id, name: s.name, from: s.tier, to: t.next, seen: seenByPlayer(state, s, s.faction) });
  // BV-55: the prerequisite buildings stay built and keep their effects but stop occupying slots; the new tier's slots are all free for new buildings.
  for (const r of up.buildings) { const i = s.buildings.findIndex((b, k) => b !== null && b.id === r.building && b.level >= r.level && isActive(s, k)); if (i >= 0) s.buildings[i] = { ...s.buildings[i]!, carried: true }; }
  s.tier = t.next; while (s.buildings.length < tierDef(s.tier).buildingSlots + carriedCount(s)) s.buildings.push(null);
  expandTerritory(state, s); // each tier upgrade unlocks its configured rings; earlier claims and improvements stay
  updateExploration(state, [s.faction]); // newly claimed territory becomes visible
  syncStorage(state); startQueued(s); return OK;
}

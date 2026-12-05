import { rec, seenByPlayer } from './turnReport/recorder';
import recruitmentJson from '../../data/recruitment.json';
import { getDef, rosterOf } from '../battle/defs';
import type { Cost, UnitClass } from './catalog';
import { activeEffects, managed } from './buildings';
import { createArmy, MAX_SQUADS, movementAllowanceFor, rebalanceMovement } from './armies';
import { spend } from './inventory';
import type { OverworldState, RecruitJob, Settlement, Squad } from './state';
import { populationCapacity } from './buildings';
import { armiesList } from './armies';

/**
 * Human recruitment, inside settlements. Every human settlement can recruit basic Melee (Infantry) with no building; the other classes need an ACTIVE
 * building (Archery Range: Ranged, Armory 1: Polearm, Armory 2: Tank, Warrior Academy: Magic; Barracks also gives Melee). Units are the
 * settlement faction's own roster; the Aswang do not use this (their force generation is separate). Every recruitment makes exactly ONE FULL squad (the unit's `troops` maximum, BV-109); the finished squad waits at the settlement (it is never lost or auto-assigned) until the player puts it into a friendly
 * army on the same hex or forms a new army from it; an army never exceeds 10 squads.
 * UNAPPROVED (placeholders in src/data/recruitment.json): costs, duration, queue limit and how many train at once. The Gold is the class's per-soldier Gold value once per squad; Food is per soldier x squad size. Recruiting costs POPULATION (BV-109, director's decision register): exactly 1 per soldier of the full squad (the unit's `troops`), taken from the settlement's Total Population at the same moment the Gold and Food are paid, and refused (nothing changes) when the settlement cannot afford it. A captured settlement's jobs and squads (of the old faction's units) stay inert.
 */
export const RECRUIT = recruitmentJson as unknown as { placeholder: boolean; turns: Record<UnitClass, number>; queueLimit: number; simultaneous: number; costFromRoster: ('gold' | 'food')[] };
export interface Result { ok: boolean; reasons: string[] }
const fail = (...reasons: string[]): Result => ({ ok: false, reasons });
const OK: Result = { ok: true, reasons: [] };

/** What unlocks each non-basic class (for explanations in the interface). */
export const UNLOCK_TEXT: Record<UnitClass, string> = { melee: 'no building needed', ranged: 'needs an Archery Range', polearm: 'needs an Armory level 1', tank: 'needs an Armory level 2', magic: 'needs a Warrior Academy' };

/** Classes unlocked by the settlement's ACTIVE buildings (a building that is damaged, destroyed or missing a prerequisite gives nothing). */
export function unlockedClasses(s: Settlement): UnitClass[] {
  const out = new Set<UnitClass>();
  for (const x of activeEffects(s)) if (x.effect.type === 'unlockRecruit' && x.effect.class) out.add(x.effect.class);
  return [...out].sort();
}
/** The classes this settlement can recruit now: basic Infantry always, plus the unlocks. Nothing for a settlement that is not a human one. */
export function recruitableClasses(s: Settlement): UnitClass[] { return managed(s) ? [...new Set<UnitClass>(['melee', ...unlockedClasses(s)])].sort() : []; }
/** The settlement faction's own unit of a class. */
export function unitFor(faction: string, cls: UnitClass): string | undefined { return rosterOf(faction).find((u) => u.classId === cls)?.id; }
/** The units this settlement can recruit now. */
export function recruitableUnits(s: Settlement): string[] { return recruitableClasses(s).map((c) => unitFor(s.faction, c)).filter((u): u is string => !!u); }

/**
 * Cost of recruiting ONE FULL SQUAD of a class (BV-109, approved): Gold is the class's existing per-soldier Gold reference value ONCE per squad (NOT
 * multiplied by the soldier count; Infantry = 40 Gold); Food keeps the existing calculation, the per-soldier Food value times the squad's soldiers
 * (Infantry, 8 soldiers = 2 x 8 = 16 Food). `squadSoldiers` is the unit's `troops` maximum.
 */
export function recruitCost(cls: UnitClass, squadSoldiers: number): Cost {
  const raw = (recruitmentClassValues as Record<string, { gold: number; food: number }>)[cls]; const out: Cost = {};
  for (const r of RECRUIT.costFromRoster) out[r] = r === 'gold' ? (raw?.gold ?? 0) : (raw?.[r] ?? 0) * squadSoldiers; return out;
}
import unitsJson from '../../data/units.json';
const recruitmentClassValues = unitsJson.classes as unknown as Record<string, { gold: number; food: number }>;

export interface RecruitOption { cls: UnitClass; unitId?: string; name: string; /** Soldiers in the one full squad a recruitment makes (the unit's `troops`). */ maxSoldiers: number; /** Per-soldier reference values from the roster class (kept for replenishment, not the squad price). */ costPerSoldier: Cost; /** What one full squad costs. */ squadCost: Cost; turns: number; available: boolean; requires: string; reason?: string }
/** Every class with whether it can be recruited here and why not. The interface lists only the available ones as recruitable. */
export function recruitOptions(s: Settlement): RecruitOption[] {
  const ok = new Set(recruitableClasses(s));
  return (['melee', 'ranged', 'polearm', 'tank', 'magic'] as UnitClass[]).map((cls) => {
    const unitId = unitFor(s.faction, cls), def = unitId ? getDef(unitId) : undefined, available = ok.has(cls) && !!unitId;
    return { cls, unitId, name: def?.name ?? cls, maxSoldiers: def?.troops ?? 0, costPerSoldier: (() => { const raw = (recruitmentClassValues as Record<string, { gold: number; food: number }>)[cls]; const o: Cost = {}; for (const r of RECRUIT.costFromRoster) o[r] = raw?.[r] ?? 0; return o; })(), squadCost: recruitCost(cls, def?.troops ?? 0), turns: RECRUIT.turns[cls], available, requires: UNLOCK_TEXT[cls], ...(available ? {} : { reason: managed(s) ? `Not available: ${UNLOCK_TEXT[cls]}.` : 'This settlement cannot recruit.' }) };
  });
}

export const garrisonOf = (s: Settlement): Squad[] => s.garrison ?? [];
export const jobsOf = (s: Settlement): RecruitJob[] => s.recruiting ?? [];

export function canRecruit(state: OverworldState, settlementId: string, cls: UnitClass, by?: string): Result {
  const s = state.settlements[settlementId]; if (!s) return fail('No such settlement.');
  if (by !== undefined && s.faction !== by) return fail('This settlement belongs to another faction.');
  if (!managed(s)) return fail('This settlement cannot recruit.');
  if (state.occupations?.[s.id]) return fail('This settlement is being occupied: recruitment is suspended.');
  const opt = recruitOptions(s).find((o) => o.cls === cls); if (!opt || !opt.available) return fail(opt?.reason ?? 'Unknown unit class.');
  if (jobsOf(s).length >= RECRUIT.queueLimit) return fail(`The recruitment queue is full (${RECRUIT.queueLimit}).`);
  const need = opt.maxSoldiers; if (availableRecruits(s) < need) return fail(`Not enough population: a squad of ${need} needs ${need} Available Recruits, ${s.name} has ${availableRecruits(s)}.`);
  return OK;
}

/** Start a recruitment: the cost is spent atomically from the faction's stock first (nothing is taken if it cannot be paid). */
export function queueRecruit(state: OverworldState, settlementId: string, cls: UnitClass, by?: string): Result {
  const can = canRecruit(state, settlementId, cls, by); if (!can.ok) return can;
  const s = state.settlements[settlementId]!, unitId = unitFor(s.faction, cls)!, soldiers = getDef(unitId).troops, cost = recruitCost(cls, soldiers), paid = spend(state, s.id, cost, 'recruitment');
  if (!paid.ok) return fail(`Not enough ${paid.short.join(', ')}.`);
  s.population -= soldiers; rec(state, { t: 'population', faction: s.faction, settlement: s.id, delta: -soldiers, cause: 'recruitment' }); // 1 Population per soldier: the Available Recruits become Military Personnel, once (see availableRecruits)
  const list = (s.recruiting ??= []), id = (s.nextRecruitId ??= 1); s.nextRecruitId = id + 1;
  list.push({ id, cls, unitId, soldiers, turnsLeft: RECRUIT.turns[cls], paid: cost, state: 'queued' }); startJobs(s);
  rec(state, { t: 'recruitStarted', faction: s.faction, settlement: s.id, unitId, soldiers, seen: seenByPlayer(state, s, s.faction) }); return OK;
}
function startJobs(s: Settlement): void { for (const j of jobsOf(s)) if (j.state === 'queued' && jobsOf(s).filter((x) => x.state === 'active').length < RECRUIT.simultaneous) j.state = 'active'; }

/** One turn of recruitment for a settlement (called once per owner turn): training squads advance, finished ones join the garrison as new squads with stable ids, the queue moves on. Jobs of units that are not this owner's faction (a captured settlement) do nothing. */
export function processRecruitment(state: OverworldState, s: Settlement): void {
  if (!s.recruiting?.length) return;
  for (const j of [...s.recruiting]) {
    if (j.state !== 'active' || getDef(j.unitId).faction !== s.faction) continue;
    if (--j.turnsLeft <= 0) { (s.garrison ??= []).push({ id: `squad-${state.nextSquadId++}`, unitId: j.unitId, soldiers: j.soldiers }); s.recruiting = s.recruiting.filter((x) => x.id !== j.id); rec(state, { t: 'recruited', faction: s.faction, settlement: s.id, name: s.name, unitId: j.unitId, soldiers: j.soldiers, seen: seenByPlayer(state, s, s.faction) }); }
  }
  startJobs(s);
}

const settlementHex = (s: Settlement) => ({ col: s.col, row: s.row });
/** Put a waiting squad into a friendly army standing on the settlement's hex. Refused (the squad stays) if the army is full, elsewhere, or of another faction. */
export function assignSquad(state: OverworldState, settlementId: string, squadId: string, armyId: string, by?: string): Result {
  const s = state.settlements[settlementId], a = state.armies[armyId]; if (!s || !a) return fail('No such settlement or army.');
  if (by !== undefined && (s.faction !== by || a.faction !== by)) return fail('This settlement belongs to another faction.');
  const i = garrisonOf(s).findIndex((q) => q.id === squadId); if (i < 0) return fail('That squad is not waiting here.');
  const sq = s.garrison![i]!, r: string[] = [];
  if (a.faction !== s.faction || getDef(sq.unitId).faction !== a.faction) r.push('The army and the squad must belong to the same faction as the settlement.');
  if (a.col !== s.col || a.row !== s.row) r.push('The army must be on the settlement\'s hex.');
  if (a.squads.length >= MAX_SQUADS) r.push(`That army is full (${MAX_SQUADS} squads).`);
  if (r.length) return fail(...r);
  s.garrison!.splice(i, 1); a.squads.push(sq); rebalanceMovement(a); return OK;
}
/** Form a new army from waiting squads (1 to 10); never more than 10, and the squads must be this settlement's own. */
export function formArmy(state: OverworldState, settlementId: string, squadIds: string[], by?: string): Result & { armyId?: string } {
  const s = state.settlements[settlementId]; if (!s) return fail('No such settlement.');
  if (by !== undefined && s.faction !== by) return fail('This settlement belongs to another faction.');
  if (squadIds.length < 1) return fail('Choose at least one squad.'); if (squadIds.length > MAX_SQUADS) return fail(`An army has at most ${MAX_SQUADS} squads.`);
  if (new Set(squadIds).size !== squadIds.length) return fail('A squad was listed twice.');
  const chosen = squadIds.map((id) => garrisonOf(s).find((q) => q.id === id)); if (chosen.some((q) => !q)) return fail('A chosen squad is not waiting here.');
  if (chosen.some((q) => getDef(q!.unitId).faction !== s.faction)) return fail('The squads must belong to the settlement\'s faction.');
  const a = createArmy(state, s.faction, settlementHex(s), []); a.squads = chosen as Squad[]; rebalanceMovementFresh(a);
  s.garrison = garrisonOf(s).filter((q) => !squadIds.includes(q.id)); return { ok: true, reasons: [], armyId: a.id };
}
/** A new army starts with the full movement of its size, like any army that is created. */
function rebalanceMovementFresh(a: { squads: unknown[]; movementAllowance: number; remainingMovement: number }): void { a.movementAllowance = movementAllowanceFor(a.squads.length); a.remainingMovement = a.movementAllowance; }


/**
 * RECRUIT POOLS (BV-109, director's decision register; HUMAN factions only, never the Aswang). Three numbers, never double-counted:
 *  - Total Population = `settlement.population` (the one stored number).
 *  - Available Recruits = the part of the Total Population that can still be recruited. The pool's capacity and natural replenishment rate are NOT approved, so
 *    there is no separate stored pool yet: Available Recruits is DERIVED as the whole Total Population (this one function is the single place to change when a
 *    pool model is approved). Hence "consume 1 Available Recruit and cost 1 Population" is ONE deduction of 1, never two.
 *  - Military Personnel = soldiers in squads (armies, waiting squads and squads in training), derived by `militaryPersonnel`, never stored, so it cannot drift.
 * Recruiting a squad moves its full soldier count from Available Recruits (and the Total Population) to Military Personnel. A damaged squad keeps its surviving
 * soldiers and nothing refills it by itself. Optional, explicit actions at a friendly settlement: `replenishSquad` and `returnToRecruits`.
 */
export const availableRecruits = (s: Settlement): number => managed(s) ? Math.max(0, s.population) : 0;
/** Soldiers the faction holds in squads: its armies, the squads waiting in its settlements, and the squads in training. */
export function militaryPersonnel(state: OverworldState, faction: string): number {
  const army = armiesList(state).filter((a) => a.faction === faction).reduce((n, a) => n + a.squads.reduce((m, q) => m + q.soldiers, 0), 0);
  const home = Object.values(state.settlements).filter((x) => x.faction === faction).reduce((n, x) => n + garrisonOf(x).reduce((m, q) => m + q.soldiers, 0) + jobsOf(x).reduce((m, j) => m + j.soldiers, 0), 0);
  return army + home;
}
/** Per-soldier Gold and Food reference values of a unit's class (units.json), the configured replenishment price. */
export function perSoldierCost(unitId: string): Cost {
  const cls = getDef(unitId).classId as UnitClass | null, raw = cls ? (recruitmentClassValues as Record<string, { gold: number; food: number }>)[cls] : undefined; const o: Cost = {};
  for (const r of RECRUIT.costFromRoster) o[r] = raw?.[r] ?? 0; return o;
}
/** Where a squad stands: waiting in a settlement's garrison, or inside an army on the settlement's hex. */
function findSquad(state: OverworldState, s: Settlement, squadId: string): { squad: Squad; army?: string } | undefined {
  const g = garrisonOf(s).find((q) => q.id === squadId); if (g) return { squad: g };
  for (const a of armiesList(state)) if (a.faction === s.faction && a.col === s.col && a.row === s.row) { const q = a.squads.find((x) => x.id === squadId); if (q) return { squad: q, army: a.id }; }
  return undefined;
}
const friendly = (state: OverworldState, settlementId: string, by?: string): { s?: Settlement; fail?: Result } => {
  const s = state.settlements[settlementId]; if (!s) return { fail: fail('No such settlement.') };
  if (by !== undefined && s.faction !== by) return { fail: fail('This settlement belongs to another faction.') };
  if (!managed(s)) return { fail: fail('This settlement has no recruit pool.') };
  if (state.occupations?.[s.id]) return { fail: fail('This settlement is being occupied.') };
  return { s };
};
/** What topping a squad up by `count` soldiers would cost: per soldier 1 Available Recruit (= 1 Population) plus the class's per-soldier Gold and Food. */
export function replenishCost(unitId: string, count: number): Cost { const c = perSoldierCost(unitId), o: Cost = {}; for (const [r, n] of Object.entries(c)) o[r as 'gold'] = (n ?? 0) * count; return o; }

/** Can `count` soldiers be added to this squad here? Squad ID and original maximum size are kept; it never exceeds that maximum. */
export function canReplenish(state: OverworldState, settlementId: string, squadId: string, count: number, by?: string): Result {
  const f = friendly(state, settlementId, by); if (f.fail) return f.fail; const s = f.s!;
  if (!Number.isInteger(count) || count < 1) return fail('Choose at least one replacement soldier.');
  const found = findSquad(state, s, squadId); if (!found) return fail('That squad is not at this settlement.');
  const max = getDef(found.squad.unitId).troops, room = max - found.squad.soldiers; if (room <= 0) return fail('That squad is already at its full size.');
  if (count > room) return fail(`That squad can take at most ${room} more soldiers (maximum ${max}).`);
  if (availableRecruits(s) < count) return fail(`Not enough Available Recruits: ${count} needed, ${s.name} has ${availableRecruits(s)}.`);
  return OK;
}
/** Optional replenishment, atomic: Gold and Food first (nothing is taken when short), then 1 Population per soldier moves Available Recruits into Military Personnel. */
export function replenishSquad(state: OverworldState, settlementId: string, squadId: string, count: number, by?: string): Result {
  const can = canReplenish(state, settlementId, squadId, count, by); if (!can.ok) return can;
  const s = state.settlements[settlementId]!, found = findSquad(state, s, squadId)!, paid = spend(state, s.id, replenishCost(found.squad.unitId, count), 'replenishment');
  if (!paid.ok) return fail(`Not enough ${paid.short.join(', ')}.`);
  s.population -= count; found.squad.soldiers += count; rec(state, { t: 'population', faction: s.faction, settlement: s.id, delta: -count, cause: 'replenishment' }); return OK;
}
/** Can `count` soldiers of this squad go back to Available Recruits here? (never above the settlement's population capacity; a squad that empties is disbanded). */
export function canReturnToRecruits(state: OverworldState, settlementId: string, squadId: string, count: number, by?: string): Result {
  const f = friendly(state, settlementId, by); if (f.fail) return f.fail; const s = f.s!;
  if (!Number.isInteger(count) || count < 1) return fail('Choose at least one soldier.');
  const found = findSquad(state, s, squadId); if (!found) return fail('That squad is not at this settlement.');
  if (count > found.squad.soldiers) return fail(`That squad has only ${found.squad.soldiers} soldiers.`);
  if (s.population + count > populationCapacity(s)) return fail(`${s.name} cannot hold more than ${populationCapacity(s)} population.`);
  return OK;
}
/** Explicit only (never automatic): Military Personnel go back into Available Recruits and the Total Population. No resources are refunded. */
export function returnToRecruits(state: OverworldState, settlementId: string, squadId: string, count: number, by?: string): Result {
  const can = canReturnToRecruits(state, settlementId, squadId, count, by); if (!can.ok) return can;
  const s = state.settlements[settlementId]!, found = findSquad(state, s, squadId)!; found.squad.soldiers -= count; s.population += count;
  if (found.squad.soldiers <= 0) { if (found.army) { const a = state.armies[found.army]!; a.squads = a.squads.filter((q) => q.id !== squadId); if (a.squads.length === 0) delete state.armies[a.id]; else rebalanceMovement(a); } else s.garrison = garrisonOf(s).filter((q) => q.id !== squadId); }
  rec(state, { t: 'population', faction: s.faction, settlement: s.id, delta: count, cause: 'standdown' }); return OK;
}

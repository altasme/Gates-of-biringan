import { rec, seenByPlayer } from './turnReport/recorder';
import recruitmentJson from '../../data/recruitment.json';
import { getDef, rosterOf } from '../battle/defs';
import type { Cost, UnitClass } from './catalog';
import { activeEffects, managed } from './buildings';
import { createArmy, MAX_SQUADS, movementAllowanceFor, rebalanceMovement } from './armies';
import { spend } from './inventory';
import type { OverworldState, RecruitJob, Settlement, Squad } from './state';

/**
 * Human recruitment, inside settlements. Every human settlement can recruit basic Melee (Infantry) with no building; the other classes need an ACTIVE
 * building (Archery Range: Ranged, Armory 1: Polearm, Armory 2: Tank, Warrior Academy: Magic; Barracks also gives Melee). Units are the
 * settlement faction's own roster; the Aswang do not use this (their force generation is separate). Every recruitment makes exactly ONE FULL squad (the unit's `troops` maximum, BV-109); the finished squad waits at the settlement (it is never lost or auto-assigned) until the player puts it into a friendly
 * army on the same hex or forms a new army from it; an army never exceeds 10 squads.
 * UNAPPROVED (placeholders in src/data/recruitment.json): costs, duration, queue limit and how many train at once. The Gold is the class's per-soldier Gold value once per squad; Food is per soldier x squad size. Recruiting does not use Population, and a captured settlement's jobs and squads (of the old faction's units) stay inert.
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
  return OK;
}

/** Start a recruitment: the cost is spent atomically from the faction's stock first (nothing is taken if it cannot be paid). */
export function queueRecruit(state: OverworldState, settlementId: string, cls: UnitClass, by?: string): Result {
  const can = canRecruit(state, settlementId, cls, by); if (!can.ok) return can;
  const s = state.settlements[settlementId]!, unitId = unitFor(s.faction, cls)!, soldiers = getDef(unitId).troops, cost = recruitCost(cls, soldiers), paid = spend(state, s.id, cost, 'recruitment');
  if (!paid.ok) return fail(`Not enough ${paid.short.join(', ')}.`);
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

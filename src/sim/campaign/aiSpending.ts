import { atWar } from './diplomacy';
import behaviourJson from '../../data/aiBehaviour.json';
import { armiesList } from './armies';
import type { Cost, UnitClass } from './catalog';
import type { Knowledge } from './fog';
import { factionStock } from './inventory';
import { assignSquad, canRecruit, formArmy, garrisonOf, jobsOf, queueRecruit, recruitCost, recruitOptions, RECRUIT } from './recruitment';
import { aiDevelop, strengthOf } from './strategy';
import { goldReserve, RESERVE } from './reserve';
import { managed } from './buildings';
import type { OverworldState, Settlement } from './state';
import { hexDistance } from './world';

/**
 * AI spending priorities (Doc 4). The human campaign AI spends its resources in a configurable order, re-evaluated EVERY turn (nothing is carried over but the real
 * queues and projects, which are never cancelled or restarted):
 *   1. urgentDefence          immediate military threats: urgent defensive recruitment where an enemy army is close to a settlement that cannot hold it
 *   2. minimumRecruitment     the minimum strategic recruitment (a few squads per settlement)
 *   3. essentialDevelopment   tier upgrades and the prerequisites they need (agriculture, buildings)
 *   4. additionalRecruitment  further recruitment, up to a target force
 *   5. lowerDevelopment       production improvements
 * A RECRUITMENT RESERVE keeps development from spending what a higher-priority recruitment still needs. It is computed from the army strength each settlement
 * has, the enemy armies near it (threats and vulnerable settlements), the recruitment buildings (which classes can legally be trained), the recruitment queues
 * (a full queue or an occupied settlement cannot recruit), the available resources and the recruitment costs. A recruitment that cannot legally happen reserves nothing.
 * Difficulty changes only the quality of these decisions (see `profile`); there are no resource bonuses. All numbers are unapproved placeholders in aiBehaviour.json.
 */
export type Priority = 'urgentDefence' | 'minimumRecruitment' | 'essentialDevelopment' | 'additionalRecruitment' | 'lowerDevelopment';
export interface SpendingProfile {
  /** Enemy armies within this many hexes of a settlement count as a threat to it. */ urgentRadius: number;
  /** Look-ahead: armies within this many hexes make a settlement vulnerable for RESERVE purposes (not yet urgent). */ reserveRadius: number;
  /** Compare threat strength with the defence (else any army near an undefended settlement is a threat for one squad). */ assessStrength: boolean;
  /** Let a settlement that cannot recruit be covered by the nearest one that can. */ allocateAcrossSettlements: boolean;
  /** Hold back resources for higher-priority recruitment that is still wanted and legal. */ reserveForRecruitment: boolean;
}
export interface SpendingConfig { priorities: Priority[]; minimumSquadsPerSettlement: number; urgentMaxSquadsPerSettlement: number; additionalTargetSquadsPerSettlement: number }
export const SPENDING = behaviourJson.spending as unknown as SpendingConfig;
export const spendingProfileFor = (difficulty: string): SpendingProfile => (behaviourJson.difficulty as unknown as Record<string, { spending: SpendingProfile }>)[difficulty]?.spending ?? (behaviourJson.difficulty as unknown as Record<string, { spending: SpendingProfile }>).normal!.spending;

const CLASS_ORDER: UnitClass[] = ['tank', 'polearm', 'ranged', 'magic', 'melee'];
const byId = <T extends { id: string }>(a: T, b: T): number => (a.id < b.id ? -1 : 1);
const addCost = (a: Cost, b: Cost): Cost => { const o: Cost = { ...a }; for (const [r, n] of Object.entries(b)) o[r as 'gold'] = (o[r as 'gold'] ?? 0) + (n ?? 0); return o; };

/** The strongest class the settlement can legally queue right now (building unlocks, free queue, not occupied). Affordability is NOT part of legality. */
export function legalRecruit(state: OverworldState, s: Settlement, faction: string): { cls: UnitClass; soldiers: number; cost: Cost } | undefined {
  if (!managed(s) || s.faction !== faction) return undefined;
  const opt = recruitOptions(s).filter((o) => o.available).sort((a, c) => CLASS_ORDER.indexOf(a.cls) - CLASS_ORDER.indexOf(c.cls)).find((o) => canRecruit(state, s.id, o.cls, faction).ok);
  return opt ? { cls: opt.cls, soldiers: opt.maxSoldiers, cost: recruitCost(opt.cls, opt.maxSoldiers) } : undefined;
}
/** Soldiers of the faction's armies standing on the settlement, its waiting garrison and what is in training: the force that holds it. */
export const defenceOf = (state: OverworldState, s: Settlement): number =>
  armiesList(state).filter((a) => a.faction === s.faction && a.col === s.col && a.row === s.row).reduce((n, a) => n + strengthOf(a), 0) + garrisonOf(s).reduce((n, q) => n + q.soldiers, 0) + jobsOf(s).reduce((n, j) => n + j.soldiers, 0);
/** Squads the faction has: in armies, waiting in garrisons and in training. */
export const squadCount = (state: OverworldState, faction: string): number =>
  armiesList(state).filter((a) => a.faction === faction).reduce((n, a) => n + a.squads.length, 0) + Object.values(state.settlements).filter((s) => s.faction === faction).reduce((n, s) => n + garrisonOf(s).length + jobsOf(s).length, 0);
const threatAt = (state: OverworldState, s: Settlement, radius: number, know: Knowledge): number => armiesList(state).filter((e) => atWar(state, s.faction, e.faction) && hexDistance(e, s) <= radius && know.sees(e)).reduce((n, e) => n + strengthOf(e), 0);

/** A recruitment the AI wants and could legally do: where it would be trained, and what it costs. */
export interface RecruitNeed { settlementId: string; recruiterId: string; kind: 'urgent' | 'minimum' | 'additional'; cls: UnitClass; soldiers: number; cost: Cost }
export interface SpendInput { faction: string; know: Knowledge; profile: SpendingProfile; attackMargin: number; recruitPerSettlementPerTurn: number; develop: boolean }
export interface SpendReport { urgent: number; minimum: number; essential: number; additional: number; lower: number; assigned: number; formed: number; reserve: Cost; order: Priority[];
  /** BV-88: the tier Gold reserve in force when the turn began, and how many times urgent defence spent below its floor (genuine emergencies, logged in `state.aiEmergencies`). */ tierReserve: number; emergencies: number }

const own = (state: OverworldState, faction: string): Settlement[] => Object.values(state.settlements).filter((x) => x.faction === faction && managed(x) && !state.occupations?.[x.id]).sort(byId);

/** Waiting squads join an army standing on their hex (room permitting), else form a new army. Bookkeeping, not spending: always done first. */
export function assignWaiting(state: OverworldState, faction: string): { assigned: number; formed: number } {
  const out = { assigned: 0, formed: 0 };
  for (const s of Object.values(state.settlements).filter((x) => x.faction === faction).sort(byId)) for (const q of [...garrisonOf(s)]) {
    const army = armiesList(state).find((a) => a.faction === faction && a.col === s.col && a.row === s.row && a.squads.length < 10);
    if (army && assignSquad(state, s.id, q.id, army.id).ok) out.assigned++; else if (formArmy(state, s.id, [q.id]).ok) out.formed++;
  }
  return out;
}

/** Recruitment wanted because an enemy army is near a settlement that cannot hold against it (urgent), or looming (reserve only, when `lookahead`). */
function threatNeeds(state: OverworldState, input: SpendInput, lookahead: boolean): RecruitNeed[] {
  const { faction, know, profile } = input, out: RecruitNeed[] = [], settlements = own(state, faction), radius = lookahead ? profile.reserveRadius : profile.urgentRadius;
  const used = new Map<string, number>(); // recruiter -> squads already planned (queue room)
  for (const s of settlements) {
    const threat = threatAt(state, s, radius, know); if (threat <= 0) continue;
    const defence = defenceOf(state, s), mine = legalRecruit(state, s, faction);
    const squad = (mine ?? legalRecruit(state, settlements.find((x) => legalRecruit(state, x, faction)) ?? s, faction))?.soldiers ?? 1;
    const missing = profile.assessStrength ? Math.max(0, Math.ceil((threat * input.attackMargin - defence) / squad)) : defence === 0 ? 1 : 0;
    let n = Math.min(missing, SPENDING.urgentMaxSquadsPerSettlement);
    // the recruiter: the settlement itself; if it cannot recruit, the nearest one that can (only when allocation across settlements is part of the difficulty)
    const candidates = mine ? [s] : profile.allocateAcrossSettlements ? settlements.filter((x) => x.id !== s.id && legalRecruit(state, x, faction)).sort((a, b) => hexDistance(a, s) - hexDistance(b, s) || byId(a, b)) : [];
    const rec = candidates[0]; if (!rec) continue; const opt = legalRecruit(state, rec, faction)!;
    const room = RECRUIT.queueLimit - jobsOf(rec).length - (used.get(rec.id) ?? 0); n = Math.min(n, Math.max(0, room));
    for (let i = 0; i < n; i++) out.push({ settlementId: s.id, recruiterId: rec.id, kind: 'urgent', cls: opt.cls, soldiers: opt.soldiers, cost: opt.cost }); used.set(rec.id, (used.get(rec.id) ?? 0) + n);
  }
  return out;
}
/** Recruitment wanted so that each settlement has the minimum force: the settlements holding the least go first. */
function minimumNeeds(state: OverworldState, input: SpendInput): RecruitNeed[] {
  const settlements = own(state, input.faction), required = Math.ceil(SPENDING.minimumSquadsPerSettlement * settlements.length), missing = required - squadCount(state, input.faction), out: RecruitNeed[] = [];
  if (missing <= 0) return out;
  for (const s of [...settlements].sort((a, b) => defenceOf(state, a) - defenceOf(state, b) || byId(a, b))) {
    if (out.length >= missing) break; const opt = legalRecruit(state, s, input.faction); if (!opt) continue;
    out.push({ settlementId: s.id, recruiterId: s.id, kind: 'minimum', ...opt });
  }
  return out;
}
/** Further recruitment, only while the faction holds fewer squads than its target force. */
function additionalNeeds(state: OverworldState, input: SpendInput): RecruitNeed[] {
  const settlements = own(state, input.faction), target = Math.ceil(SPENDING.additionalTargetSquadsPerSettlement * settlements.length); let have = squadCount(state, input.faction); const out: RecruitNeed[] = [];
  for (const s of settlements) {
    const opt = legalRecruit(state, s, input.faction); if (!opt) continue; let room = RECRUIT.queueLimit - jobsOf(s).length;
    for (let i = 0; i < input.recruitPerSettlementPerTurn && room > 0 && have < target; i++, room--, have++) out.push({ settlementId: s.id, recruiterId: s.id, kind: 'additional', ...opt });
  }
  return out;
}
/**
 * BV-88: routine recruitment (minimum, additional) may not take Gold below the full tier reserve. Urgent defence may spend down to the reserve floor (50%); only a genuine emergency
 * (an enemy army within `emergencyRadius` that beats the defence the settlement has right now, so it would be lost) may spend below the floor, and each such spend is logged.
 */
function doNeeds(state: OverworldState, input: SpendInput, needs: RecruitNeed[], kind: 'urgent' | 'routine'): { done: number; emergencies: number } {
  const faction = input.faction, out = { done: 0, emergencies: 0 };
  for (const x of needs) {
    const r = input.develop ? goldReserve(state, faction) : { gold: 0, floor: 0 }, gold = factionStock(state, faction, 'gold'), cost = x.cost.gold ?? 0;
    let emergency = false;
    if (kind === 'routine' ? gold - cost < r.gold : gold - cost < r.floor) {
      const s = state.settlements[x.settlementId];
      if (kind === 'routine' || !s || threatAt(state, s, RESERVE.emergencyRadius, input.know) * input.attackMargin <= defenceOf(state, s)) continue;
      emergency = true;
      if (gold < cost) continue;
    }
    if (!queueRecruit(state, x.recruiterId, x.cls, faction).ok) continue;
    out.done++;
    if (emergency) {
      const s = state.settlements[x.settlementId]!; out.emergencies++;
      (state.aiEmergencies ??= []).push({ turn: state.turn, faction, settlement: s.id, threat: threatAt(state, s, RESERVE.emergencyRadius, input.know), defence: defenceOf(state, s), goldSpent: cost, reserve: r.gold, reserveLeft: factionStock(state, faction, 'gold') });
    }
  }
  return out;
}

/**
 * The recruitment reserve in force when development at `rank` in the priority list is about to spend: the cost of the still-unmet, legal recruitment of every
 * recruitment priority ranked above it (urgent and looming threats, minimum, additional). Empty when the difficulty does not reserve.
 */
export function recruitmentReserve(state: OverworldState, input: SpendInput, rank: number, order: Priority[] = SPENDING.priorities): Cost {
  if (!input.profile.reserveForRecruitment) return {};
  let reserve: Cost = {}; const add = (needs: RecruitNeed[]): void => { for (const x of needs) reserve = addCost(reserve, x.cost); };
  order.forEach((p, i) => {
    if (i >= rank) return;
    if (p === 'urgentDefence') add([...threatNeeds(state, input, false), ...(input.profile.reserveRadius > input.profile.urgentRadius ? threatNeeds(state, { ...input }, true).filter((x) => !threatNeeds(state, input, false).some((u) => u.settlementId === x.settlementId)) : [])]);
    else if (p === 'minimumRecruitment') add(minimumNeeds(state, input));
    else if (p === 'additionalRecruitment') add(additionalNeeds(state, input));
  });
  // only what is still short: stock that already covers a need is spent on that need next turn at the latest, and never blocks development that leaves it intact
  return reserve;
}

/** One turn of AI spending in priority order (see the module comment). Aswang never call this. */
export function aiSpend(state: OverworldState, input: SpendInput): SpendReport {
  const { faction } = input, order = SPENDING.priorities, rep: SpendReport = { urgent: 0, minimum: 0, essential: 0, additional: 0, lower: 0, assigned: 0, formed: 0, reserve: {}, order, tierReserve: 0, emergencies: 0 };
  if (input.develop) rep.tierReserve = goldReserve(state, faction).gold;
  const w = assignWaiting(state, faction); rep.assigned = w.assigned; rep.formed = w.formed;
  order.forEach((p, rank) => {
    if (p === 'urgentDefence') { const r = doNeeds(state, input, threatNeeds(state, input, false), 'urgent'); rep.urgent = r.done; rep.emergencies += r.emergencies; }
    else if (p === 'minimumRecruitment') rep.minimum = doNeeds(state, input, minimumNeeds(state, input), 'routine').done;
    else if (p === 'additionalRecruitment') rep.additional = doNeeds(state, input, additionalNeeds(state, input), 'routine').done;
    else if (input.develop) {
      const reserve = recruitmentReserve(state, input, rank, order); rep.reserve = reserve;
      const n = aiDevelop(state, faction, { stage: p === 'essentialDevelopment' ? 'essential' : 'lower', reserve, progressionGold: goldReserve(state, faction).gold });
      if (p === 'essentialDevelopment') rep.essential = n; else rep.lower = n;
    }
  });
  void factionStock; return rep;
}

/** One development-only AI turn (no recruitment, used by the 100-turn benchmarks and tools): essential development, then lower development under the tier Gold reserve (BV-88). Returns Gold spent per stage. */
export function aiDevelopTurn(state: OverworldState, faction: string): { essential: number; lower: number } {
  const g0 = factionStock(state, faction, 'gold'); aiDevelop(state, faction, { stage: 'essential' });
  const g1 = factionStock(state, faction, 'gold'); aiDevelop(state, faction, { stage: 'lower', progressionGold: goldReserve(state, faction).gold });
  return { essential: g0 - g1, lower: g1 - factionStock(state, faction, 'gold') };
}

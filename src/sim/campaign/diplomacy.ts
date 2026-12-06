import cfg from '../../data/diplomacy.json';
import { ASWANG } from './gameSetup';
import type { OverworldState } from './state';

/**
 * Human faction diplomacy (BV-121): the ONE source of truth for who is at war. Pure and deterministic, no randomness.
 * Aswang are never part of it: they are hostile to every human faction and never appear as a diplomatic option.
 * A state with no `diplomacy` record is a legacy campaign: every different pair is at war (the old behaviour, preserved on migration).
 */
export const DIPLO = cfg as unknown as {
  scoreMin: number; scoreMax: number; labels: { min: number; label: string }[];
  durations: { nap: number; access: number; truce: number }; tradeIncomeBonus: number;
  proposed: { migratedWarScore: number; borderWarning: number; borderLingerEvery: number; borderLingerPenalty: number; unjustWarOwner: number; unjustWarOthers: number; treatyBreach: number; warDeclaredOwner: number; minScore: Record<TreatyKind, number>; treatyStartBonus: Record<TreatyKind, number>; allianceBrokenPenalty: number; aiWarPolicy: { enabled: boolean }; offers: { allianceRejectStrengthRatio: number; truceAcceptStrengthRatio: number; aiProposals: { enabled: boolean } } };
};
/** Overridable for tests (durations and the trade bonus are approved; the rest are proposals). */
export const setDiplomacyConfig = (patch: Partial<Pick<typeof DIPLO, 'durations' | 'tradeIncomeBonus'>> & { proposed?: Partial<typeof DIPLO.proposed> }): void => { const { proposed, ...rest } = patch; Object.assign(DIPLO, rest); if (proposed) Object.assign(DIPLO.proposed, proposed); };

export type TreatyKind = 'nap' | 'access' | 'trade' | 'alliance' | 'truce';
export interface Treaty {
  id: string; kind: TreatyKind;
  /** The two signatories (sorted). For 'access' the grantee is the faction whose armies may enter, `granter` owns the land. */
  a: string; b: string; grantee?: string; start: number;
  /** The last round the treaty is in force (absent = no end: alliance and trade run until ended). */
  until?: number;
}
export type DiploEventType =
  | 'met' | 'borderWarning' | 'borderResolved' | 'territoryViolation' | 'warDeclared' | 'unjustWar' | 'treatyProposed' | 'treatyAccepted' | 'treatyRejected'
  | 'treatyEnded' | 'treatyExpired' | 'treatyBreach' | 'tradeEstablished' | 'allianceFormed' | 'allianceBroken' | 'truceAgreed' | 'truceExpired' | 'giftSent' | 'giftRejected' | 'relationChange' | 'graceStarted' | 'graceResolved' | 'graceExpired' | 'offerExpired' | 'offerInvalid';
export interface DiploEvent { id: string; turn: number; from: string; to: string; type: DiploEventType; delta: number; treaty?: string; /** The agreement kind involved, when there is one (optional: older saves lack it). */ kind?: TreatyKind; reason: string; source: string }
export interface WarRecord { since: number; unjust?: boolean; aggressor?: string }
export interface BorderIncident { armyId: string; owner: string; trespasser: string; since: number; warned: boolean; lastLingerPenalty: number }
/** Military Access withdrawal grace (spec 7.5): a visiting army whose access ended may leave within one faction turn, moving only toward the exit. It is withdrawal permission, never access. */
export interface Grace { id: string; armyId: string; grantee: string; granter: string; start: number; /** The last round the army may still be inside. */ until: number }
export interface Offer { id: string; kind: TreatyKind; from: string; to: string; turn: number; reason?: string }
export interface DiplomacyState {
  /** Bilateral score per faction pair (key 'a|b', sorted). */
  rel: Record<string, number>;
  /** Pairs at war (a pair not listed is at peace). */
  war: Record<string, WarRecord>;
  treaties: Treaty[]; nextTreaty: number;
  /** Pairs that have met (key to the turn and who discovered whom). Diplomacy is available only for a pair that has met. */
  met: Record<string, { turn: number; by: string }>;
  incidents: BorderIncident[];
  events: DiploEvent[]; nextEvent: number;
  offers: Offer[]; nextOffer: number;
  /** Active withdrawal graces (optional: absent means none). */
  graces?: Grace[]; nextGrace?: number;
  /** The highest event number the player has read (unread = a newer event). Presentation state only; the history itself is never removed. */
  readThrough?: number;
  /** Trade Pact fractional income carried between turns, per faction and resource, in basis points (hundredths of a percent of one unit; 0..9999). The ONE saved field of the carryover. */
  tradeRemainder?: Record<string, Record<string, number>>;
  /** The last round treaty expiry and incidents were processed (a turn is never processed twice, even after a reload). */
  processedRound?: number;
}

export const pairKey = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`);
export const isHuman = (state: OverworldState, f: string): boolean => state.setup.humanFactions.includes(f);
export const humanPairs = (state: OverworldState): [string, string][] => { const h = state.setup.humanFactions, out: [string, string][] = []; for (let i = 0; i < h.length; i++) for (let j = i + 1; j < h.length; j++) out.push([h[i]!, h[j]!]); return out; };

let defaultStance: 'peace' | 'war' = 'peace';
/** New campaigns start at peace; the test setup switches this to 'war' (the old assumption) and diplomacy tests restore it. */
export const setDiplomacyDefault = (s: 'peace' | 'war'): void => { defaultStance = s; };
export const resetDiplomacyDefault = (): void => { defaultStance = 'peace'; };

export function emptyDiplomacy(): DiplomacyState { return { rel: {}, war: {}, treaties: [], nextTreaty: 1, met: {}, incidents: [], events: [], nextEvent: 1, offers: [], nextOffer: 1 }; }
/** Records for a campaign. 'peace': every human pair Neutral (0), at peace. 'war': every pair at war with the migrated hostile score (legacy campaigns: war states preserved, never converted to peace). */
export function initDiplomacy(state: OverworldState, stance: 'peace' | 'war' = defaultStance): DiplomacyState {
  const d = emptyDiplomacy();
  for (const [a, b] of humanPairs(state)) { const k = pairKey(a, b); if (stance === 'war') { d.war[k] = { since: 0 }; d.rel[k] = DIPLO.proposed.migratedWarScore; } else d.rel[k] = 0; }
  state.diplomacy = d; return d;
}
export const diplomacyOf = (state: OverworldState): DiplomacyState | undefined => state.diplomacy;

/** The single war-state check used by combat, AI targeting and movement. Aswang are always at war with every human; the same faction never is. */
export function atWar(state: OverworldState, a: string, b: string): boolean {
  if (a === b) return false;
  if (a === state.setup.aswang || b === state.setup.aswang || a === ASWANG || b === ASWANG) return true;
  const d = state.diplomacy; if (!d || !isHuman(state, a) || !isHuman(state, b)) return true; // a faction outside this campaign's setup has no diplomacy record: hostile (as before)
  return !!d.war[pairKey(a, b)];
}

export const scoreOf = (state: OverworldState, a: string, b: string): number => state.diplomacy?.rel[pairKey(a, b)] ?? 0;
export function labelOf(score: number): string { let out = DIPLO.labels[0]!.label; for (const l of DIPLO.labels) if (score >= l.min) out = l.label; return out; }
const clamp = (n: number): number => Math.max(DIPLO.scoreMin, Math.min(DIPLO.scoreMax, Math.round(n)));

/** Add a history entry (stable sequential id: a saved state never repeats an id). */
export function logEvent(state: OverworldState, e: Omit<DiploEvent, 'id' | 'turn'>): DiploEvent | undefined {
  const d = state.diplomacy; if (!d) return undefined;
  const ev: DiploEvent = { id: `d-${d.nextEvent++}`, turn: state.turn, ...e }; d.events.push(ev); return ev;
}
/** Change a pair's score. Every change is recorded with a reason and an event source; a zero change records nothing. Returns the applied delta. */
export function changeRelation(state: OverworldState, a: string, b: string, delta: number, type: DiploEventType, reason: string, source: string, treaty?: string, kind?: TreatyKind): number {
  const d = state.diplomacy; if (!d || a === b || !isHuman(state, a) || !isHuman(state, b)) return 0;
  const k = pairKey(a, b), before = d.rel[k] ?? 0, after = clamp(before + delta), applied = after - before; d.rel[k] = after;
  if (applied !== 0 || type !== 'relationChange') logEvent(state, { from: a, to: b, type, delta: applied, reason, source, ...(treaty ? { treaty } : {}), ...(kind ? { kind } : {}) });
  return applied;
}

/** Discovery. Diplomacy is available for a pair only after one side has met the other. Without fog everyone is known. */
export function haveMet(state: OverworldState, a: string, b: string): boolean {
  if (!isHuman(state, a) || !isHuman(state, b) || a === b) return false;
  const d = state.diplomacy; if (!d) return false; return !!d.met[pairKey(a, b)];
}
export function meet(state: OverworldState, by: string, other: string): boolean {
  const d = state.diplomacy; if (!d || by === other || !isHuman(state, by) || !isHuman(state, other)) return false;
  const k = pairKey(by, other); if (d.met[k]) return false; d.met[k] = { turn: state.turn, by };
  logEvent(state, { from: by, to: other, type: 'met', delta: 0, reason: 'First contact.', source: 'discovery' }); return true;
}
/** Without fog every human faction has met every other (nothing is hidden). */
export function meetAll(state: OverworldState): void { for (const [a, b] of humanPairs(state)) meet(state, a, b); }
/** Fog: `observer` has met every human faction whose settlement or army stands on a hex it currently sees. Nothing else reveals a faction. */
export function meetFromSight(state: OverworldState, observer: string, vis: Set<number>, indexOfHex: (h: { col: number; row: number }) => number): void {
  if (!state.diplomacy || !isHuman(state, observer)) return;
  for (const s of Object.values(state.settlements)) if (s.faction !== observer && isHuman(state, s.faction) && vis.has(indexOfHex(s))) meet(state, observer, s.faction);
  for (const a of Object.values(state.armies)) if (a.faction !== observer && isHuman(state, a.faction) && vis.has(indexOfHex(a))) meet(state, observer, a.faction);
}
/** The factions a faction may deal with (those it has met), never the Aswang. */
export const discoveredBy = (state: OverworldState, f: string): string[] => state.setup.humanFactions.filter((o) => o !== f && haveMet(state, f, o));

/** Treaties. */
export const treatiesBetween = (state: OverworldState, a: string, b: string): Treaty[] => (state.diplomacy?.treaties ?? []).filter((t) => (t.a === a && t.b === b) || (t.a === b && t.b === a));
export const hasTreaty = (state: OverworldState, a: string, b: string, kind: TreatyKind): boolean => treatiesBetween(state, a, b).some((t) => t.kind === kind);
/** True when `grantee`'s armies may enter `granter`'s territory by treaty: a Military Access Pact granted to it, or an Alliance. */
export const hasAccess = (state: OverworldState, grantee: string, granter: string): boolean =>
  grantee === granter || treatiesBetween(state, grantee, granter).some((t) => t.kind === 'alliance' || (t.kind === 'access' && t.grantee === grantee));
export const alliesOf = (state: OverworldState, f: string): string[] => (state.diplomacy?.treaties ?? []).filter((t) => t.kind === 'alliance' && (t.a === f || t.b === f)).map((t) => (t.a === f ? t.b : t.a));

export function addTreaty(state: OverworldState, kind: TreatyKind, a: string, b: string, opts: { grantee?: string; reason?: string } = {}): Treaty | undefined {
  const d = state.diplomacy; if (!d || a === b || !isHuman(state, a) || !isHuman(state, b)) return undefined;
  if (kind !== 'access' && hasTreaty(state, a, b, kind)) return undefined; if (kind === 'access' && opts.grantee && treatiesBetween(state, a, b).some((t) => t.kind === 'access' && t.grantee === opts.grantee)) return undefined;
  const dur = kind === 'nap' ? DIPLO.durations.nap : kind === 'access' ? DIPLO.durations.access : kind === 'truce' ? DIPLO.durations.truce : undefined;
  const [x, y] = a < b ? [a, b] : [b, a];
  const t: Treaty = { id: `t-${d.nextTreaty++}`, kind, a: x, b: y, start: state.turn, ...(opts.grantee ? { grantee: opts.grantee } : {}), ...(dur ? { until: state.turn + dur } : {}) };
  d.treaties.push(t);
  const type: DiploEventType = kind === 'alliance' ? 'allianceFormed' : kind === 'trade' ? 'tradeEstablished' : kind === 'truce' ? 'truceAgreed' : 'treatyAccepted';
  changeRelation(state, a, b, DIPLO.proposed.treatyStartBonus[kind], type, opts.reason ?? `${kind} signed.`, 'treaty', t.id, kind);
  return t;
}
export function endTreaty(state: OverworldState, id: string, type: DiploEventType, reason: string, penalty = 0): Treaty | undefined {
  const d = state.diplomacy; if (!d) return undefined; const i = d.treaties.findIndex((t) => t.id === id); if (i < 0) return undefined;
  const t = d.treaties[i]!; d.treaties.splice(i, 1);
  if (penalty) changeRelation(state, t.a, t.b, penalty, type, reason, 'treaty', t.id, t.kind); else logEvent(state, { from: t.a, to: t.b, type, delta: 0, reason, source: 'treaty', treaty: t.id, kind: t.kind });
  return t;
}
/** Treaties end on the round after their last round: effects (access, trade, vision, truce) disappear immediately. Once per round, so a reload repeats nothing. */
export function processTreatyExpiry(state: OverworldState): void {
  const d = state.diplomacy; if (!d) return;
  for (const t of [...d.treaties]) if (t.until !== undefined && state.turn > t.until) endTreaty(state, t.id, t.kind === 'truce' ? 'truceExpired' : 'treatyExpired', `The ${t.kind === 'truce' ? 'truce' : t.kind === 'nap' ? 'Non-Aggression Pact' : 'Military Access Pact'} has expired.`);
}

/** War. A declaration records an event; it does not draw any other faction in. A treaty between the pair that forbids war is not overridden here (callers check `canDeclareWar`). */
export function canDeclareWar(state: OverworldState, a: string, b: string): { ok: boolean; reason?: string } {
  if (!isHuman(state, a) || !isHuman(state, b) || a === b) return { ok: false, reason: 'No diplomacy with that faction.' };
  if (!haveMet(state, a, b)) return { ok: false, reason: 'You have not met that faction.' };
  if (atWar(state, a, b)) return { ok: false, reason: 'Already at war.' };
  if (hasTreaty(state, a, b, 'alliance')) return { ok: false, reason: 'Allies cannot declare war on each other. End the alliance first.' };
  if (hasTreaty(state, a, b, 'truce')) return { ok: false, reason: 'A truce is in force.' };
  if (hasTreaty(state, a, b, 'nap')) return { ok: false, reason: 'A Non-Aggression Pact is in force.' };
  return { ok: true };
}
export function declareWar(state: OverworldState, aggressor: string, target: string, reason: string, unjust = false, source = 'declaration'): boolean {
  const d = state.diplomacy; if (!d || !isHuman(state, aggressor) || !isHuman(state, target) || aggressor === target) return false;
  const k = pairKey(aggressor, target); if (d.war[k]) return false;
  d.war[k] = { since: state.turn, aggressor, ...(unjust ? { unjust: true } : {}) };
  for (const t of treatiesBetween(state, aggressor, target)) if (t.kind !== 'truce') endTreaty(state, t.id, t.kind === 'alliance' ? 'allianceBroken' : 'treatyEnded', 'War was declared.');
  /* pending offers between the pair are NOT deleted here: invalidateOffers removes them and records each once */ if (d.graces) d.graces = d.graces.filter((g) => pairKey(g.grantee, g.granter) !== k); // at war, a withdrawal grace has no meaning
  changeRelation(state, aggressor, target, unjust ? DIPLO.proposed.unjustWarOwner : DIPLO.proposed.warDeclaredOwner, unjust ? 'unjustWar' : 'warDeclared', reason, source);
  return true;
}
/** A truce ends the war between the pair (nothing else: no access, vision or trade). */
export function makeTruce(state: OverworldState, a: string, b: string, reason = 'A truce was agreed.'): Treaty | undefined {
  const d = state.diplomacy; if (!d || !d.war[pairKey(a, b)]) return undefined;
  delete d.war[pairKey(a, b)]; return addTreaty(state, 'truce', a, b, { reason });
}

/** The Trade Pact income multiplier for a faction: 1 plus the configured bonus (the bonus applies once if ANY Trade Pact is active: stacking per partner would be a new, unapproved rule). */
export const tradeMultiplier = (state: OverworldState, f: string): number => ((state.diplomacy?.treaties ?? []).some((t) => t.kind === 'trade' && (t.a === f || t.b === f)) ? 1 + DIPLO.tradeIncomeBonus : 1);
/**
 * Trade Pact income with fractional carryover (approved): the whole units of bonus earned on `income` of one resource this turn. The 5% is exact over time because the
 * fraction is carried, in integer basis points (no floating-point drift), in the one saved field `tradeRemainder`. With no pact active nothing accrues and the leftover
 * fraction is dropped, so a finished pact leaves no bonus behind. The modifier is applied once per faction, however many partners it has.
 */
export function tradeBonusUnits(state: OverworldState, faction: string, resource: string, income: number): number {
  const d = state.diplomacy; if (!d) return 0;
  const bp = Math.round((tradeMultiplier(state, faction) - 1) * 10000);
  if (bp <= 0) { if (d.tradeRemainder?.[faction]) delete d.tradeRemainder[faction]; return 0; }
  const store = ((d.tradeRemainder ??= {})[faction] ??= {}), total = (store[resource] ?? 0) + Math.round(income) * bp, whole = Math.floor(total / 10000);
  store[resource] = total - whole * 10000; return whole;
}

/** Territory permission: may a faction's armies stand on this hex without violating anyone? Own land, unowned land, or a Military Access Pact or Alliance. A faction already at war with the owner may enter (it has declared war). */
export function entryAllowed(state: OverworldState, faction: string, owner: string | undefined): boolean {
  if (!owner || owner === faction) return true; if (!isHuman(state, faction) || !isHuman(state, owner)) return true; // Aswang: handled by their own war systems
  if (!state.diplomacy) return true; // legacy campaign: everyone is already at war
  return atWar(state, faction, owner) || hasAccess(state, faction, owner);
}

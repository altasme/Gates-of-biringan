import { DIPLO, addTreaty, atWar, discoveredBy, haveMet, hasTreaty, isHuman, logEvent, makeTruce, scoreOf, treatiesBetween, pairKey, type Offer, type TreatyKind } from './diplomacy';
import { hexDistance } from './world';
import type { Knowledge } from './fog';
import type { OverworldState } from './state';

/**
 * Treaty offers (spec 11.2 / 12): a faction proposes, the other answers. The player answers through `respondOffer`; an AI answers on its own turn through
 * `aiRespondToOffers`, by a deterministic evaluation of relationship, strength and shared enemies using only what it can legitimately see (no auto-accept).
 * 'access' means `from` REQUESTS access into `to`'s land (directional). Thresholds are unapproved placeholders (diplomacy.json proposed).
 */
const NAME: Record<TreatyKind, string> = { nap: 'a Non-Aggression Pact', access: 'Military Access', trade: 'a Trade Pact', alliance: 'an Alliance', truce: 'a truce' };

export function canPropose(state: OverworldState, from: string, to: string, kind: TreatyKind): { ok: boolean; reason?: string } {
  if (!state.diplomacy || !isHuman(state, from) || !isHuman(state, to) || from === to) return { ok: false, reason: 'No diplomacy with that faction.' };
  if (!haveMet(state, from, to)) return { ok: false, reason: 'You have not met that faction.' };
  const war = atWar(state, from, to);
  if (kind === 'truce') { if (!war) return { ok: false, reason: 'You are not at war.' }; }
  else if (war) return { ok: false, reason: 'You are at war. Agree a truce first.' };
  if (state.diplomacy.offers.some((o) => pairKey(o.from, o.to) === pairKey(from, to) && o.kind === kind)) return { ok: false, reason: 'An offer of that kind is already waiting.' };
  if (kind === 'access') { if (treatiesBetween(state, from, to).some((t) => t.kind === 'access' && t.grantee === from) || hasTreaty(state, from, to, 'alliance')) return { ok: false, reason: 'You already have access.' }; }
  else if (hasTreaty(state, from, to, kind)) return { ok: false, reason: 'That agreement is already in force.' };
  if (kind !== 'truce' && hasTreaty(state, from, to, 'truce') && kind === 'alliance') return { ok: false, reason: 'A truce is in force; wait for it to end.' };
  return { ok: true };
}
export function proposeOffer(state: OverworldState, from: string, to: string, kind: TreatyKind): Offer | undefined {
  const d = state.diplomacy; if (!d || !canPropose(state, from, to, kind).ok) return undefined;
  const o: Offer = { id: `o-${d.nextOffer++}`, kind, from, to, turn: state.turn }; d.offers.push(o);
  logEvent(state, { from, to, type: 'treatyProposed', delta: 0, reason: `${from} proposes ${NAME[kind]}.`, source: 'offer', treaty: o.id }); return o;
}
/** The receiver's answer. Acceptance signs the agreement (a truce ends the war); rejection records it. Returns false when the offer no longer exists or can no longer be signed. */
export function respondOffer(state: OverworldState, id: string, accept: boolean): boolean {
  const d = state.diplomacy; const i = d?.offers.findIndex((o) => o.id === id) ?? -1; if (!d || i < 0) return false;
  if (!offerStillValid(state, d.offers[i]!)) { invalidateOffers(state); return false; } // an invalid offer can never be signed
  const o = d.offers[i]!; d.offers.splice(i, 1);
  if (!accept) { logEvent(state, { from: o.to, to: o.from, type: 'treatyRejected', delta: 0, reason: `${o.to} declines ${NAME[o.kind]}.`, source: 'offer', treaty: o.id }); return true; }
  if (o.kind === 'truce') { if (!makeTruce(state, o.from, o.to, `${o.to} accepts a truce.`)) return false; }
  else { if (atWar(state, o.from, o.to) || !addTreaty(state, o.kind, o.from, o.to, { ...(o.kind === 'access' ? { grantee: o.from } : {}), reason: `${o.to} accepts ${NAME[o.kind]}.` })) return false; }
  return true; // signing records its own event (treatyAccepted, tradeEstablished, allianceFormed or truceAgreed)
}
/**
 * Can this pending offer still be signed? Offers have NO time limit (approved): they stay until answered, withdrawn or made impossible by a diplomatic change
 * (a war, a truce, or the same agreement already in force).
 */
export function offerStillValid(state: OverworldState, o: Offer): boolean {
  if (!state.diplomacy || !isHuman(state, o.from) || !isHuman(state, o.to)) return false;
  const war = atWar(state, o.from, o.to);
  if (o.kind === 'truce') return war;
  if (war) return false;
  if (o.kind === 'access') return !(treatiesBetween(state, o.from, o.to).some((t) => t.kind === 'access' && t.grantee === o.from) || hasTreaty(state, o.from, o.to, 'alliance'));
  if (hasTreaty(state, o.from, o.to, o.kind)) return false;
  return !(o.kind === 'alliance' && hasTreaty(state, o.from, o.to, 'truce'));
}
/** Removes offers a diplomatic change made impossible, each recorded once as an 'offerInvalid' letter (idempotent; runs each round and before any answer). Nothing is ever auto-accepted or auto-rejected. */
export function invalidateOffers(state: OverworldState): number {
  const d = state.diplomacy; if (!d?.offers.length) return 0; let n = 0;
  for (const o of [...d.offers]) if (!offerStillValid(state, o)) { d.offers = d.offers.filter((x) => x !== o); n++; logEvent(state, { from: o.from, to: o.to, type: 'offerInvalid', delta: 0, reason: `The offer of ${NAME[o.kind]} is no longer possible.`, source: 'offer', treaty: o.id }); }
  return n;
}

const soldiers = (state: OverworldState, f: string, sees: (h: { col: number; row: number }) => boolean, own: boolean): number =>
  Object.values(state.armies).filter((a) => a.faction === f && (own || sees(a))).reduce((n, a) => n + a.squads.reduce((m, q) => m + q.soldiers, 0), 0);

/** Would this AI faction accept? Relationship first (never accepts below the treaty's minimum), then the strategic test for that kind. Uses only what it can see of the proposer. */
export function aiWouldAccept(state: OverworldState, ai: string, o: Offer, know: Knowledge): { accept: boolean; reason: string } {
  const P = DIPLO.proposed, score = scoreOf(state, ai, o.from);
  if (o.kind !== 'truce' && score < P.minScore[o.kind]) return { accept: false, reason: `relationship ${score} is below ${P.minScore[o.kind]}` };
  const mine = soldiers(state, ai, know.sees, true), theirs = soldiers(state, o.from, know.sees, false) || mine; // an unseen proposer is assumed equal in strength
  if (o.kind === 'truce') return mine < theirs * P.offers.truceAcceptStrengthRatio ? { accept: true, reason: 'the war is not clearly in its favour' } : { accept: false, reason: 'it believes it is winning' };
  if (o.kind === 'alliance') {
    const common = state.setup.humanFactions.some((f) => f !== ai && f !== o.from && atWar(state, ai, f) && atWar(state, o.from, f));
    return mine > theirs * P.offers.allianceRejectStrengthRatio && !common ? { accept: false, reason: 'it does not need the partner' } : { accept: true, reason: common ? 'a common enemy' : 'the partnership improves its security' };
  }
  return { accept: true, reason: 'it suits its interests' };
}
/** An AI faction answers every offer addressed to it, once (an answered offer is gone, so a reload or a second call repeats nothing). */
export function aiRespondToOffers(state: OverworldState, ai: string, know: Knowledge): number {
  const d = state.diplomacy; if (!d) return 0; let n = 0;
  for (const o of d.offers.filter((x) => x.to === ai)) { respondOffer(state, o.id, aiWouldAccept(state, ai, o, know).accept); n++; }
  return n;
}
/** PLACEHOLDER policy (off until approved): an AI offers a Non-Aggression Pact to the nearest met faction it has no agreement, war or pending offer with. */
export function aiProposeOffers(state: OverworldState, ai: string, know: Knowledge): Offer | undefined {
  if (!DIPLO.proposed.offers.aiProposals.enabled || !state.diplomacy) return undefined;
  if (state.diplomacy.offers.some((o) => o.from === ai)) return undefined;
  const mine = Object.values(state.settlements).filter((s) => s.faction === ai); let best: { f: string; d: number } | undefined;
  for (const f of discoveredBy(state, ai)) for (const s of Object.values(state.settlements)) {
    if (s.faction !== f || !know.knows(s) || !canPropose(state, ai, f, 'nap').ok || scoreOf(state, ai, f) < DIPLO.proposed.minScore.nap) continue;
    const d = Math.min(...mine.map((m) => hexDistance(m, s))); if (!best || d < best.d || (d === best.d && f < best.f)) best = { f, d };
  }
  return best ? proposeOffer(state, ai, best.f, 'nap') : undefined;
}

import { FACTIONS } from '../battle/defs';
import { DIPLO, atWar, canDeclareWar, declareWar, discoveredBy, isHuman, labelOf, pairKey, scoreOf, treatiesBetween, type DiploEvent, type DiploEventType, type TreatyKind } from './diplomacy';
import { canPropose, invalidateOffers, offerStillValid, proposeOffer, respondOffer } from './diplomacyOffers';
import type { OverworldState } from './state';

/**
 * What the player's Diplomacy screen shows (Phase 3C). Pure presentation selectors over `state.diplomacy`: they read the simulation's events, offers and treaties and
 * decide nothing, and they never mention a faction the player has not met. The only things that change state are the player's own actions at the bottom
 * (propose, answer, declare war, mark read), which go through the same simulation functions the AI uses.
 */
export const nameOf = (f: string): string => FACTIONS[f]?.name ?? f;
export type CardPriority = 'critical' | 'important' | 'event' | 'info';
export const KIND_NAME: Record<TreatyKind, string> = { nap: 'Non-Aggression Pact', access: 'Military Access', trade: 'Trade Pact', alliance: 'Alliance', truce: 'Truce' };

/** What an agreement does and does not do (the approved rules), for offers and the treaty list. */
export const KIND_EFFECTS: Record<TreatyKind, { duration?: number; effects: string; limits: string }> = {
  nap: { duration: DIPLO.durations.nap, effects: 'Neither side may attack the other. Border warnings between you are suppressed.', limits: 'Grants no military access, shared vision or trade.' },
  access: { duration: DIPLO.durations.access, effects: 'The faction that is granted access may enter and travel through the other\'s territory.', limits: 'One way only. No alliance, shared vision or trade. When it ends, visiting armies get one turn to withdraw.' },
  trade: { effects: `Both sides earn ${Math.round(DIPLO.tradeIncomeBonus * 100)}% more resource income.`, limits: 'Grants no military access, shared vision or alliance. Lasts until it is ended.' },
  alliance: { effects: 'Neither side may declare war on the other. Each has military access to the other\'s land and sees what the other sees now.', limits: 'No free troops or resources. Does not draw either side into the other\'s other wars. Lasts until it is ended.' },
  truce: { duration: DIPLO.durations.truce, effects: 'Ends the war and forbids a new declaration between you while it lasts.', limits: 'Grants no access, shared vision or trade.' },
};

export interface TreatyLine { id: string; kind: TreatyKind; name: string; remaining?: number; note: string }
export interface FactionRow { faction: string; name: string; score: number; label: string; status: 'Peace' | 'War'; unjust: boolean; treaties: TreatyLine[]; unread: number; offers: number }

const involves = (e: DiploEvent, me: string): boolean => e.from === me || e.to === me;
const PUBLIC: DiploEventType[] = ['warDeclared', 'unjustWar', 'allianceFormed', 'allianceBroken'];
const num = (id: string): number => Number(id.slice(2)) || 0;
/** Events the player may see: those it is a party to, and the public ones (wars, alliances) between two factions it has met. Never anything about an unmet faction. */
export function visibleEvents(state: OverworldState, me: string): DiploEvent[] {
  const d = state.diplomacy; if (!d) return [];
  const met = new Set(discoveredBy(state, me));
  return d.events.filter((e) => (involves(e, me) && met.has(e.from === me ? e.to : e.from)) || (!involves(e, me) && PUBLIC.includes(e.type) && met.has(e.from) && met.has(e.to)));
}
const readThrough = (state: OverworldState): number => state.diplomacy?.readThrough ?? 0;

function treatyLines(state: OverworldState, me: string, other: string): TreatyLine[] {
  return treatiesBetween(state, me, other).map((t) => {
    const remaining = t.until === undefined ? undefined : Math.max(0, t.until - state.turn); // full turns left AFTER the signing round: a new 20-turn treaty shows 20 (the signing round is not counted)
    const note = t.kind === 'access' ? (t.grantee === me ? `${nameOf(me)} may enter ${nameOf(other)} land.` : `${nameOf(other)} may enter ${nameOf(me)} land.`) : KIND_EFFECTS[t.kind].effects;
    return { id: t.id, kind: t.kind, name: KIND_NAME[t.kind], ...(remaining !== undefined ? { remaining } : {}), note };
  });
}
/** The discovered human factions only, with their relationship, status, treaties and unread count. */
export function factionRows(state: OverworldState, me: string): FactionRow[] {
  const d = state.diplomacy; if (!d) return [];
  const events = visibleEvents(state, me), rt = readThrough(state);
  return discoveredBy(state, me).map((f) => ({
    faction: f, name: nameOf(f), score: scoreOf(state, me, f), label: labelOf(scoreOf(state, me, f)), status: atWar(state, me, f) ? 'War' as const : 'Peace' as const, unjust: !!d.war[pairKey(me, f)]?.unjust,
    treaties: treatyLines(state, me, f), unread: events.filter((e) => num(e.id) > rt && (e.from === f || e.to === f) && priorityOf(e) !== 'info').length, offers: d.offers.filter((o) => o.to === me && o.from === f).length,
  }));
}

export interface DiploAction { id: 'gift' | 'nap' | 'access' | 'trade' | 'alliance' | 'truce' | 'war'; label: string; enabled: boolean; reason?: string }
/** Every action with whether it can be taken now and, when not, why. Send Gift is always disabled (not yet available). */
export function actionsFor(state: OverworldState, me: string, other: string): DiploAction[] {
  const p = (kind: Exclude<DiploAction['id'], 'gift' | 'war'>, label: string): DiploAction => { const r = canPropose(state, me, other, kind); return { id: kind, label, enabled: r.ok, ...(r.reason ? { reason: r.reason } : {}) }; };
  const w = canDeclareWar(state, me, other);
  return [{ id: 'gift', label: 'Send Gift', enabled: false, reason: 'Not yet available.' }, p('nap', 'Propose Non-Aggression Pact'), p('access', 'Request Military Access'), p('trade', 'Propose Trade Pact'), p('alliance', 'Propose Alliance'), p('truce', 'Propose Truce'),
    { id: 'war', label: 'Declare War', enabled: w.ok, ...(w.reason ? { reason: w.reason } : {}) }];
}

export interface Card { id: string; eventId?: string; offerId?: string; round: number; priority: CardPriority; title: string; text: string; faction: string; delta?: number; unread: boolean; kind?: TreatyKind; actions?: ('accept' | 'reject')[]; /** Offers: what it does, and what it does not (with the duration), shown as separate lines. */ effects?: string; limits?: string }
const CRIT: DiploEventType[] = ['warDeclared', 'unjustWar', 'territoryViolation', 'graceExpired'];
const IMPORTANT: DiploEventType[] = ['borderWarning', 'graceStarted', 'treatyExpired', 'allianceBroken', 'treatyBreach', 'treatyProposed', 'truceExpired'];
const INFO: DiploEventType[] = ['relationChange', 'met', 'borderResolved', 'graceResolved', 'offerExpired', 'offerInvalid'];
export const priorityOf = (e: DiploEvent): CardPriority => CRIT.includes(e.type) ? 'critical' : IMPORTANT.includes(e.type) ? 'important' : INFO.includes(e.type) ? 'info' : 'event';

function cardFor(state: OverworldState, e: DiploEvent, me: string): Card {
  const other = e.from === me ? e.to : e.from, k = e.kind ? KIND_NAME[e.kind] : 'agreement', from = nameOf(e.from), to = nameOf(e.to);
  const base = { id: `ev:${e.id}`, eventId: e.id, round: e.turn, faction: other, unread: num(e.id) > readThrough(state), ...(e.delta ? { delta: e.delta } : {}), ...(e.kind ? { kind: e.kind } : {}) };
  const mk = (title: string, text: string): Card => ({ ...base, priority: priorityOf(e), title, text });
  switch (e.type) {
    case 'borderWarning': return mk('BORDER WARNING', e.reason);
    case 'warDeclared': return mk('WAR DECLARED', `${from} has declared war against ${to}.`);
    case 'unjustWar': return mk('UNJUST WAR DECLARED', `${from} has declared war against ${to} by entering their territory without permission.`);
    case 'territoryViolation': return mk('TERRITORIAL VIOLATION', e.reason);
    case 'treatyProposed': return mk('TREATY PROPOSAL', e.reason);
    case 'treatyAccepted': return mk(`${k.toUpperCase()} AGREED`, e.reason);
    case 'treatyRejected': return mk('PROPOSAL DECLINED', e.reason);
    case 'treatyExpired': return mk(`${k.toUpperCase()} EXPIRED`, `The ${k} between ${from} and ${to} has expired.`);
    case 'treatyEnded': return mk(`${k.toUpperCase()} ENDED`, e.reason);
    case 'treatyBreach': return mk('TREATY BREACHED', e.reason);
    case 'tradeEstablished': return mk('TRADE PACT ESTABLISHED', `${from} and ${to} now trade, and both earn more income.`);
    case 'allianceFormed': return mk('ALLIANCE ESTABLISHED', `${from} and ${to} are now allies.`);
    case 'allianceBroken': return mk('ALLIANCE ENDED', `The alliance between ${from} and ${to} has ended.`);
    case 'truceAgreed': return mk('TRUCE AGREED', `${from} and ${to} have agreed a truce. The war is over for now.`);
    case 'truceExpired': return mk('TRUCE EXPIRED', `The truce between ${from} and ${to} has ended.`);
    case 'graceStarted': return mk('WITHDRAWAL GRACE BEGINS', `${e.reason} The army may withdraw, but may not advance deeper or act against ${nameOf(e.from === me ? e.to : e.from)}.`);
    case 'graceExpired': return mk('WITHDRAWAL GRACE ENDED', `${e.reason} Its presence is now an unauthorised entry.`);
    case 'graceResolved': return mk('ARMY WITHDRAWN', e.reason);
    case 'borderResolved': return mk('BORDER CALM', e.reason);
    case 'met': return mk('FIRST CONTACT', `${nameOf(other)} has been met. Diplomacy is now open.`);
    case 'offerExpired': return mk('OFFER LAPSED', e.reason); // legacy letters from earlier saves
    case 'offerInvalid': return mk('OFFER NO LONGER POSSIBLE', e.reason);
    default: return e.source === 'border incident' ? mk('BORDER TENSION CONTINUES', e.reason) : mk('RELATIONSHIP CHANGED', e.reason);
  }
}
/** Pending offers addressed to the player, as cards with their effects and Accept / Reject. */
export function offerCards(state: OverworldState, me: string): Card[] {
  const met = new Set(discoveredBy(state, me));
  return (state.diplomacy?.offers ?? []).filter((o) => o.to === me && met.has(o.from) && offerStillValid(state, o)).map((o): Card => {
    const info = KIND_EFFECTS[o.kind], dur = info.duration ? ` Lasts ${info.duration} full turns after the round it is signed; the signing round is not counted.` : '';
    return { id: `offer:${o.id}`, offerId: o.id, round: o.turn, priority: 'important', title: `${KIND_NAME[o.kind].toUpperCase()} PROPOSED`, kind: o.kind, faction: o.from, unread: true, actions: ['accept', 'reject'], effects: info.effects, limits: `${info.limits}${dur}`,
      text: `${nameOf(o.from)} ${o.kind === 'access' ? 'asks to enter your territory' : `proposes ${o.kind === 'truce' ? 'a truce' : `a ${KIND_NAME[o.kind]}`}`}. ${info.effects} ${info.limits}${dur}` };
  });
}
/** The letters for the notification list: pending offers first, then events newest first. `with` limits it to one faction. */
export function cards(state: OverworldState, me: string, only?: string): Card[] {
  const offers = offerCards(state, me).filter((c) => !only || c.faction === only);
  const evs = visibleEvents(state, me).filter((e) => !only || e.from === only || e.to === only).sort((a, b) => num(b.id) - num(a.id)).map((e) => cardFor(state, e, me));
  return [...offers, ...evs];
}
/** The unread, non-routine cards (shown through the bell). */
export const unreadCards = (state: OverworldState, me: string): Card[] => cards(state, me).filter((c) => c.unread && c.priority !== 'info');
export const unreadCount = (state: OverworldState, me: string): number => unreadCards(state, me).length;

/* ---- the player's actions ---- */
export function playerPropose(state: OverworldState, me: string, other: string, kind: TreatyKind): { ok: boolean; reason?: string } {
  const r = canPropose(state, me, other, kind); if (!r.ok) return r; return proposeOffer(state, me, other, kind) ? { ok: true } : { ok: false, reason: 'The offer could not be made.' };
}
export function playerDeclareWar(state: OverworldState, me: string, other: string): { ok: boolean; reason?: string } {
  const r = canDeclareWar(state, me, other); if (!r.ok) return r;
  if (declareWar(state, me, other, `${nameOf(me)} declared war on ${nameOf(other)}.`)) { invalidateOffers(state); return { ok: true }; } return { ok: false, reason: 'War could not be declared.' };
}
/** The player answers an offer addressed to it (validated again: an offer that is gone or no longer signable changes nothing). */
export function playerRespond(state: OverworldState, me: string, offerId: string, accept: boolean): { ok: boolean; reason?: string } {
  const o = state.diplomacy?.offers.find((x) => x.id === offerId); if (!o || o.to !== me || !isHuman(state, o.from)) return { ok: false, reason: 'That offer is no longer open.' };
  return respondOffer(state, offerId, accept) ? { ok: true } : { ok: false, reason: 'That agreement can no longer be made.' };
}
/** Mark every letter read (presentation state only; nothing is deleted from the history). */
export function markDiplomacyRead(state: OverworldState): void { const d = state.diplomacy; if (d) d.readThrough = d.nextEvent - 1; }

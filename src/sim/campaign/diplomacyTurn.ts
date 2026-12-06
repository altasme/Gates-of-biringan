import { DIPLO, atWar, endTreaty, type Treaty, changeRelation, hasAccess, hasTreaty, isHuman, logEvent, meet, processTreatyExpiry } from './diplomacy';
import { invalidateOffers } from './diplomacyOffers';
import { onArmyEntered, territoryFactionAt } from './diplomacyTerritory';
import { fogActive, visibleSet } from './fog';
import { neighboursOf } from './world';
import { mapDims } from './gameSetup';
import type { OverworldState } from './state';

/**
 * Border incidents (spec 5.1): a human army that stands ONE hex outside another human faction's territory, with no applicable agreement
 * (Non-Aggression Pact, Military Access, Alliance) and no war, is a concern for that faction IF it can see the army (its own current vision, with fog).
 * The first round of an incident sends one warning letter and lowers the relationship; a lingering army costs a little more every few rounds without
 * another letter; withdrawing or a changed diplomatic situation resolves the incident. Numbers are unapproved placeholders (diplomacy.json).
 */
export function processBorderIncidents(state: OverworldState): void {
  const d = state.diplomacy; if (!d) return;
  const cols = mapDims(state.setup.mapSize).cols, rows = mapDims(state.setup.mapSize).rows, fog = fogActive(state), sight = new Map<string, Set<number>>();
  const detections = new Map<string, { armyId: string; owner: string; trespasser: string }>();
  for (const a of Object.values(state.armies).sort((x, y) => (x.id < y.id ? -1 : 1))) {
    if (!isHuman(state, a.faction) || territoryFactionAt(state, a)) continue; // inside territory is a violation (diplomacyTerritory.ts), not a border incident
    const owners = [...new Set(neighboursOf({ cols, rows }, a).map((n) => territoryFactionAt(state, n)).filter((o): o is string => !!o && o !== a.faction && isHuman(state, o)))].sort();
    for (const o of owners) {
      if (atWar(state, a.faction, o) || hasTreaty(state, a.faction, o, 'nap') || hasTreaty(state, a.faction, o, 'alliance') || hasAccess(state, a.faction, o)) continue;
      if (fog) { let v = sight.get(o); if (!v) { v = visibleSet(state, o); sight.set(o, v); } if (!v.has(a.row * cols + a.col)) continue; } // the territorial faction must legitimately see the army
      detections.set(`${a.id}|${o}`, { armyId: a.id, owner: o, trespasser: a.faction });
    }
  }
  for (const inc of [...d.incidents]) if (!detections.has(`${inc.armyId}|${inc.owner}`)) { // resolved: withdrew, was destroyed, or an agreement or war now covers it
    d.incidents = d.incidents.filter((x) => x !== inc);
    logEvent(state, { from: inc.owner, to: inc.trespasser, type: 'borderResolved', delta: 0, reason: 'The army has left the border, or the situation between the two factions has changed.', source: 'border incident' });
  }
  for (const [key, det] of detections) {
    const inc = d.incidents.find((x) => `${x.armyId}|${x.owner}` === key);
    if (!inc) { // a new incident: one warning letter, one relationship decrease
      d.incidents.push({ armyId: det.armyId, owner: det.owner, trespasser: det.trespasser, since: state.turn, warned: true, lastLingerPenalty: state.turn });
      meet(state, det.owner, det.trespasser);
      changeRelation(state, det.owner, det.trespasser, DIPLO.proposed.borderWarning, 'borderWarning', 'Your army has been spotted near our borders. We question your intentions. We advise you to keep your forces away from our lands.', 'border incident');
      continue;
    }
    if (state.turn - inc.lastLingerPenalty >= DIPLO.proposed.borderLingerEvery) { // still there: growing suspicion, no new letter
      inc.lastLingerPenalty = state.turn;
      changeRelation(state, det.owner, det.trespasser, DIPLO.proposed.borderLingerPenalty, 'relationChange', 'The army continues to linger at our border.', 'border incident');
    }
  }
}

/** The diplomacy part of a campaign round: treaty expiry, then border incidents. Runs once per round (`processedRound`), so a reload or an interrupted turn never repeats it. */
export function processDiplomacyRound(state: OverworldState): void {
  const d = state.diplomacy; if (!d || d.processedRound === state.turn) return;
  d.processedRound = state.turn;
  const access = d.treaties.filter((t) => t.kind === 'access'); processTreatyExpiry(state);
  for (const t of access) if (!d.treaties.some((x) => x.id === t.id)) openGraces(state, t); // Military Access that expired: visiting armies get the withdrawal grace
  invalidateOffers(state); processGraces(state); processBorderIncidents(state);
}

/** An access pact ended (expired or terminated): every army of the grantee inside the granter's land gets one full faction turn to withdraw (spec 7.5). Not renewed access. */
export function openGraces(state: OverworldState, t: Treaty): void {
  const d = state.diplomacy; if (!d || !t.grantee) return; const granter = t.a === t.grantee ? t.b : t.a;
  if (atWar(state, t.grantee, granter) || hasAccess(state, t.grantee, granter)) return; // war or another route to access: no grace needed
  for (const a of Object.values(state.armies).sort((x, y) => (x.id < y.id ? -1 : 1))) {
    if (a.faction !== t.grantee || territoryFactionAt(state, a) !== granter) continue;
    const g = { id: `g-${d.nextGrace ?? 1}`, armyId: a.id, grantee: t.grantee, granter, start: state.turn, until: state.turn }; d.nextGrace = (d.nextGrace ?? 1) + 1; (d.graces ??= []).push(g);
    logEvent(state, { from: granter, to: t.grantee, type: 'graceStarted', delta: 0, reason: `Our agreement has ended. Your army must leave our lands this turn.`, source: 'military access grace', treaty: t.id });
  }
}
/** Each round: a grace whose army has left is resolved quietly (no war); one still inside after its turn is an unauthorised presence (the usual unjust-war consequences). */
export function processGraces(state: OverworldState): void {
  const d = state.diplomacy; if (!d?.graces?.length) return;
  for (const g of [...d.graces]) {
    const a = state.armies[g.armyId];
    if (!a || territoryFactionAt(state, a) !== g.granter || atWar(state, g.grantee, g.granter)) { d.graces = d.graces.filter((x) => x !== g); if (a && !atWar(state, g.grantee, g.granter)) logEvent(state, { from: g.granter, to: g.grantee, type: 'graceResolved', delta: 0, reason: 'The army withdrew in time.', source: 'military access grace' }); else if (!a) logEvent(state, { from: g.granter, to: g.grantee, type: 'graceResolved', delta: 0, reason: 'The army is no longer in our lands.', source: 'military access grace' }); continue; }
    if (state.turn > g.until) { d.graces = d.graces.filter((x) => x !== g); logEvent(state, { from: g.granter, to: g.grantee, type: 'graceExpired', delta: 0, reason: 'The army did not leave in time.', source: 'military access grace' }); onArmyEntered(state, a); }
  }
}
/** The player (or AI) ends an access pact on purpose: same grace as an expiry. */
export function endAccessPact(state: OverworldState, id: string, reason: string): boolean {
  const d = state.diplomacy; const t = d?.treaties.find((x) => x.id === id && x.kind === 'access'); if (!t) return false;
  endTreaty(state, id, 'treatyEnded', reason); openGraces(state, t); return true;
}

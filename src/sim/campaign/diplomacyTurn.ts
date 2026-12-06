import { DIPLO, atWar, changeRelation, hasAccess, hasTreaty, isHuman, logEvent, meet, processTreatyExpiry } from './diplomacy';
import { territoryFactionAt } from './diplomacyTerritory';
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
  d.processedRound = state.turn; processTreatyExpiry(state); processBorderIncidents(state);
}

import { rec, recResource, seenByPlayer } from './turnReport/recorder';
import { RESOURCES } from './catalog';
import occupationJson from '../../data/occupation.json';
import { captureSettlement } from './buildings';
import { armiesAt } from './armies';
import { updateExploration } from './fog';
import type { Offset } from './hex';
import type { OverworldState } from './state';

/**
 * Settlement capture and occupation (roadmap milestone 5). A won Siege Attack against a settlement begins an occupation by the attacking faction; the
 * occupier must hold it for `turnsRequired` (3, approved) consecutive campaign turns, then ownership transfers exactly once. What interrupts an occupation
 * is APPROVED: it is cancelled (progress reset, owner keeps the settlement) when the occupier has no army on the hex at the start of its own turn. While occupied, production, new recruitment and recruitment progress are suspended (turns.ts, recruitment.ts).
 */
export const OCCUPATION = occupationJson as unknown as { turnsRequired: number; interruption: { approved: boolean; rule: string } };
export interface Occupation { faction: string; turns: number; since: number }

const hexOf = (s: { col: number; row: number }): Offset => ({ col: s.col, row: s.row });
const occupierPresent = (state: OverworldState, id: string): boolean => { const s = state.settlements[id], o = state.occupations?.[id]; return !!s && !!o && armiesAt(state, hexOf(s)).some((a) => a.faction === o.faction); };

/** A siege won against a settlement: begin (or hand over) the occupation. Idempotent for the same occupier (progress is never reset or duplicated). */
export function beginOccupation(state: OverworldState, settlementId: string, occupier: string): void {
  const s = state.settlements[settlementId]; if (!s || s.faction === occupier) return;
  const cur = state.occupations?.[settlementId]; if (cur?.faction === occupier) return;
  (state.occupations ??= {})[settlementId] = { faction: occupier, turns: 0, since: state.turn }; // a different occupier replaces the old one: its progress ends
  rec(state, { t: 'occupation', settlement: s.id, name: s.name, occupier, change: 'started', turns: 0, seen: seenByPlayer(state, s) });
}
export const occupationOf = (state: OverworldState, settlementId: string): Occupation | undefined => state.occupations?.[settlementId];
export const occupiedHexBy = (state: OverworldState, faction: string, hex: Offset): boolean =>
  Object.entries(state.occupations ?? {}).some(([id, o]) => o.faction === faction && state.settlements[id]?.col === hex.col && state.settlements[id]?.row === hex.row);

/** After a battle on a hex: an occupation whose occupier no longer has an army there ends at once (it was defeated or driven off). */
export function reviewOccupation(state: OverworldState, hex: Offset): void {
  for (const [id, o] of Object.entries(state.occupations ?? {})) { const s = state.settlements[id]; if (s && s.col === hex.col && s.row === hex.row && !occupierPresent(state, id)) { rec(state, { t: 'occupation', settlement: id, name: s.name, occupier: o.faction, change: 'interrupted', turns: o.turns, seen: seenByPlayer(state, s) }); delete state.occupations![id]; } }
}

/**
 * Ownership transfer, exactly once: the settlement, its territory and improvements, buildings and unlocks go to the new owner (the settlement id is the
 * link, so territory and improvements follow with no copy). The old owner's recruitment queue and waiting squads cannot continue for the new owner and
 * are removed (flagged). Production counts only from the new owner's next turn; nothing is awarded retroactively.
 */
export function transferSettlement(state: OverworldState, settlementId: string, newFaction: string): void {
  const s = state.settlements[settlementId]; if (!s || s.faction === newFaction) return;
  const from = s.faction, pop = s.population, stock = { ...s.inventory }, shown = seenByPlayer(state, s);
  captureSettlement(state, settlementId, newFaction); s.status = 'normal';
  rec(state, { t: 'captured', settlement: s.id, name: s.name, from, to: newFaction, seen: shown });
  rec(state, { t: 'population', faction: newFaction, settlement: s.id, delta: pop, cause: 'capture' }); rec(state, { t: 'population', faction: from, settlement: s.id, delta: -pop, cause: 'capture' });
  for (const r of RESOURCES) { recResource(state, newFaction, r, stock[r], 'income', 'settlements captured'); recResource(state, from, r, stock[r], 'spend', 'settlements lost'); } // construction stays paused (resumable by the new owner)
  delete s.recruiting; delete s.garrison; delete state.occupations?.[settlementId];
  updateExploration(state, [newFaction]); // the new owner sees its new territory from now on (the old owner just loses that vision; exploration is kept)
}

/** The occupier's turn start (once per faction per round, from the economy step): progress each of its occupations, cancel those it no longer holds, complete those that reached the required turns. */
export function processOccupations(state: OverworldState, faction: string): void {
  for (const id of Object.keys(state.occupations ?? {}).sort()) {
    const o = state.occupations![id]!; if (o.faction !== faction) continue;
    if (!state.settlements[id] || state.settlements[id]!.faction === faction) { delete state.occupations![id]; continue; }
    const st = state.settlements[id]!;
    if (!occupierPresent(state, id)) { rec(state, { t: 'occupation', settlement: id, name: st.name, occupier: faction, change: 'interrupted', turns: o.turns, seen: seenByPlayer(state, st) }); delete state.occupations![id]; continue; } // approved interruption rule
    o.turns += 1; rec(state, { t: 'occupation', settlement: id, name: st.name, occupier: faction, change: o.turns >= OCCUPATION.turnsRequired ? 'completed' : 'progress', turns: o.turns, seen: seenByPlayer(state, st) });
    if (o.turns >= OCCUPATION.turnsRequired) transferSettlement(state, id, faction);
  }
}

export function validateOccupations(state: OverworldState): string[] {
  const out: string[] = [];
  for (const [id, o] of Object.entries(state.occupations ?? {})) {
    if (!state.settlements[id]) out.push(`occupation of unknown settlement ${id}`); else if (!state.setup.turnOrder.includes(o.faction)) out.push(`occupation of ${id} by a faction not in the game`);
    if (!Number.isInteger(o.turns) || o.turns < 0 || o.turns >= OCCUPATION.turnsRequired) out.push(`occupation of ${id} has invalid progress`);
  }
  return out;
}

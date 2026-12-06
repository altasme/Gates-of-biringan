import { FACTIONS } from '../../sim/battle/defs';
import { activePortals } from '../../sim/campaign/corruption';
import type { Offset } from '../../sim/campaign/hex';
import type { OverworldState } from '../../sim/campaign/state';
import { hexDistance } from '../../sim/campaign/world';
import { unreadCards } from '../../sim/campaign/diplomacyView';

export type Priority = 'critical' | 'threat' | 'event' | 'info';
export const PRIORITY_ORDER: Priority[] = ['critical', 'threat', 'event', 'info'];
export interface Alert { id: string; priority: Priority; title: string; text: string; at?: Offset; /** Opens a screen instead of centring the map. */ open?: 'diplomacy' }

const name = (f: string): string => FACTIONS[f]?.name ?? f;
const armyLabel = (id: string): string => `Army ${id.replace('army-', '')}`;

/**
 * The notification center's alerts (BV-106), derived from the campaign state each time it changes. Presentation only: it reads the state and
 * decides nothing. Fog of war is respected: an alert about another faction exists only if `visible` says the player sees that hex now.
 */
export function deriveAlerts(state: OverworldState, visible: (h: Offset) => boolean): Alert[] {
  const me = state.faction, out: Alert[] = [];
  const mine = Object.values(state.settlements).filter((s) => s.faction === me), myArmies = Object.values(state.armies).filter((a) => a.faction === me);
  const enemies = Object.values(state.armies).filter((a) => a.faction !== me && visible(a));
  // Military threats: a seen enemy army next to one of your settlements or armies (critical), or within 3 hexes of a settlement (threat).
  for (const s of mine) {
    const near = enemies.map((e) => ({ e, d: hexDistance(e, s) })).filter((x) => x.d <= 3).sort((a, b) => a.d - b.d)[0];
    if (near) out.push({ id: `near:${s.id}`, priority: near.d <= 1 ? 'critical' : 'threat', title: near.d <= 1 ? `Enemy at the gates of ${s.name}` : `Enemy army near ${s.name}`, text: `${name(near.e.faction)} army, ${near.d} hex${near.d === 1 ? '' : 'es'} away.`, at: { col: near.e.col, row: near.e.row } });
  }
  for (const a of myArmies) {
    const e = enemies.find((x) => hexDistance(x, a) <= 1);
    if (e) out.push({ id: `contact:${a.id}`, priority: 'critical', title: `${armyLabel(a.id)} is in contact`, text: `${name(e.faction)} army beside it at (${e.col}, ${e.row}).`, at: { col: e.col, row: e.row } });
  }
  // Settlement threats: occupation and corruption in your territory.
  for (const s of mine) {
    const occ = state.occupations?.[s.id];
    if (occ && occ.faction !== me) out.push({ id: `occ:${s.id}`, priority: 'critical', title: `${s.name} is occupied`, text: `${name(occ.faction)} have held it for ${occ.turns} of 3 turns.`, at: { col: s.col, row: s.row } });
    const tainted = Object.entries(state.territory ?? {}).filter(([i, id]) => id === s.id && state.corruption?.[Number(i)]).map(([i]) => Number(i));
    if (tainted.length) out.push({ id: `cor:${s.id}`, priority: 'threat', title: `Corruption in ${s.name}'s land`, text: `${tainted.length} hex${tainted.length === 1 ? ' is' : 'es are'} corrupted; improvements there produce nothing.` });
  }
  for (const [id, occ] of Object.entries(state.occupations ?? {})) {
    const s = state.settlements[id]; if (s && occ.faction === me && s.faction !== me) out.push({ id: `hold:${id}`, priority: 'event', title: `You hold ${s.name}`, text: `Occupied for ${occ.turns} of 3 turns.`, at: { col: s.col, row: s.row } });
  }
  // Campaign events: the last battle you fought, Portals in sight, the end of the game.
  const b = state.lastBattle;
  if (b && (b.attackerFaction === me || b.defenderFaction === me)) {
    const won = (b.winner === 'attacker') === (b.attackerFaction === me);
    out.push({ id: `battle:${b.id}`, priority: 'event', title: won ? 'Battle won' : 'Battle lost', text: `Round ${b.round}: ${name(b.attackerFaction)} attacked ${name(b.defenderFaction)} at (${b.hex.col}, ${b.hex.row}).`, at: b.hex });
  }
  for (const p of activePortals(state)) if (visible(p)) out.push({ id: `portal:${p.id}`, priority: 'event', title: 'Aswang Portal in sight', text: `At (${p.col}, ${p.row}): it raises Aswang forces and spreads corruption.`, at: { col: p.col, row: p.row } });
  // Diplomacy: pending offers and unread, non-routine letters (the simulation's events; discovery already filters out unmet factions).
  for (const c of unreadCards(state, me).slice(0, 6)) out.push({ id: `dip:${c.id}`, priority: c.priority === 'critical' ? 'critical' : c.priority === 'important' ? 'threat' : 'event', title: c.title, text: c.text, open: 'diplomacy' });
  if (state.finalResult) out.push({ id: 'over', priority: 'event', title: state.finalResult.kind === 'victory' ? 'Victory' : 'Defeat', text: `The game ended in round ${state.finalResult.round}.` });
  return out.sort((a, b2) => PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b2.priority));
}

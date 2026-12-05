import { RESOURCES } from '../catalog';
import { factionStockAll } from '../inventory';
import { buildingDef } from '../catalog';
import type { OverworldState } from '../state';
import type { ReportCycle, ReportEvent, ResourceLine, TurnReport } from './types';

type Of<T extends ReportEvent['t']> = Extract<ReportEvent, { t: T }>;
const pick = <T extends ReportEvent['t']>(events: ReportEvent[], t: T): Of<T>[] => events.filter((e): e is Of<T> => e.t === t);

/**
 * Turns a closed cycle's recorded events plus the books at its start and end into the report. Only aggregation: every number comes from a recorded event
 * or from the real start and end state, and the resource lines reconcile by construction (start + gained - spent = end, checked by a test).
 * Fog of war: events about other factions are kept only when the player saw them (`seen`).
 */
export function buildReport(state: OverworldState, c: ReportCycle): TurnReport {
  const me = state.setup.playerFaction, ev = c.events, end = factionStockAll(state, me);
  const resources: ResourceLine[] = RESOURCES.map((r) => {
    const mine = pick(ev, 'resource').filter((e) => e.resource === r);
    const gained = mine.filter((e) => e.kind === 'income').reduce((n, e) => n + e.amount, 0), spentBy: Record<string, number> = {};
    for (const e of mine) if (e.kind === 'spend') spentBy[e.tag] = (spentBy[e.tag] ?? 0) + e.amount;
    const spent = Object.values(spentBy).reduce((n, x) => n + x, 0);
    return { resource: r, start: c.start.stock[r], gained, spent, net: gained - spent, end: end[r], spentBy };
  });
  const pop = pick(ev, 'population').filter((e) => e.faction === me);
  const own = (e: { faction: string }): boolean => e.faction === me, vis = (e: { faction: string; seen: boolean }): boolean => e.faction === me || e.seen;
  const built = pick(ev, 'built').filter((e) => own(e) && !e.upgrade), upgraded = pick(ev, 'built').filter((e) => own(e) && e.upgrade);
  const battles = pick(ev, 'battle').filter((b) => b.seen || b.attackerFaction === me || b.defenderFaction === me);
  const mineBattles = battles.filter((b) => b.attackerFaction === me || b.defenderFaction === me);
  const iWon = (b: Of<'battle'>): boolean => (b.winner === 'attacker') === (b.attackerFaction === me);
  const casualties = (b: Of<'battle'>): { friendly: number; enemy: number } => (b.attackerFaction === me ? { friendly: b.attackerLost, enemy: b.defenderLost } : { friendly: b.defenderLost, enemy: b.attackerLost });
  const inProgress: { label: string; turnsLeft: number }[] = [];
  for (const s of Object.values(state.settlements)) if (s.faction === me) for (const p of s.projects) inProgress.push({ label: `${s.name}: ${p.kind === 'upgrade' ? 'upgrade ' : ''}${buildingDef(p.building).name}${p.state === 'active' ? '' : ` (${p.state})`}`, turnsLeft: p.turnsLeft });
  for (const s of Object.values(state.settlements)) if (s.faction === me) for (const j of s.recruiting ?? []) inProgress.push({ label: `${s.name}: squad recruitment`, turnsLeft: j.turnsLeft });
  return {
    cycleId: c.id, fromRound: c.start.round, toRound: state.turn, faction: me, resources,
    population: {
      start: c.start.population, growth: pop.filter((e) => e.cause === 'growth').reduce((n, e) => n + e.delta, 0), capturedIn: pop.filter((e) => e.cause === 'capture' && e.delta > 0).reduce((n, e) => n + e.delta, 0),
      lostByCapture: pop.filter((e) => e.cause === 'capture' && e.delta < 0).reduce((n, e) => n - e.delta, 0), toMilitary: pop.filter((e) => e.cause === 'recruitment' || e.cause === 'replenishment' || e.cause === 'standdown').reduce((n, e) => n - e.delta, 0), foundingCost: pop.filter((e) => e.cause === 'founding').reduce((n, e) => n - e.delta, 0), end: Object.values(state.settlements).filter((s) => s.faction === me).reduce((n, s) => n + s.population, 0), soldiersStart: c.start.soldiers, soldiersEnd: Object.values(state.armies).filter((a) => a.faction === me).reduce((n, a) => n + a.squads.reduce((m, q) => m + q.soldiers, 0), 0) + Object.values(state.settlements).filter((s) => s.faction === me).reduce((n, s) => n + (s.garrison ?? []).reduce((m, q) => m + q.soldiers, 0), 0),
    },
    development: { built, upgraded, improvements: pick(ev, 'improvement').filter(own), tiers: pick(ev, 'tier').filter(own), recruited: pick(ev, 'recruited').filter(own), recruitStarted: pick(ev, 'recruitStarted').filter(own), inProgress },
    military: {
      battles: mineBattles, won: mineBattles.filter(iWon).length, lost: mineBattles.filter((b) => !iWon(b)).length,
      friendlyCasualties: mineBattles.reduce((n, b) => n + casualties(b).friendly, 0), enemyCasualties: mineBattles.reduce((n, b) => n + casualties(b).enemy, 0),
      destroyed: mineBattles.flatMap((b) => b.destroyed.map((d) => ({ ...d, own: d.faction === me }))), retreated: mineBattles.flatMap((b) => b.retreated.map((d) => ({ ...d, own: d.faction === me }))),
      preRetreats: pick(ev, 'preRetreat').filter(own), armiesCreated: pick(ev, 'armyCreated').filter(own),
    },
    territory: {
      founded: pick(ev, 'founded').filter((e) => e.faction === me || e.seen), captured: pick(ev, 'captured').filter((e) => e.to === me || e.from === me || e.seen), occupations: pick(ev, 'occupation').filter((e) => e.occupier === me || e.seen || state.settlements[e.settlement]?.faction === me),
      spotted: pick(ev, 'spotted'), blightHexes: pick(ev, 'blight').reduce((n, e) => n + e.hexes.length, 0), newlyCorrupted: pick(ev, 'blight').reduce((n, e) => n + e.corrupted, 0), newlyBlighted: pick(ev, 'blight').reduce((n, e) => n + e.blighted, 0),
      portalsDestroyed: pick(ev, 'portalDestroyed').filter((e) => e.by === me || e.seen),
    },
    enemy: {
      developments: [...pick(ev, 'built'), ...pick(ev, 'improvement'), ...pick(ev, 'tier')].filter((e) => !own(e) && vis(e)), recruitment: [...pick(ev, 'recruited'), ...pick(ev, 'recruitStarted')].filter((e) => !own(e) && vis(e)),
      movements: pick(ev, 'moved').filter((e) => e.faction !== me && (e.seenFrom || e.seenTo)), battles: battles.filter((b) => b.attackerFaction !== me && b.defenderFaction !== me), captures: pick(ev, 'captured').filter((e) => e.to !== me && e.from !== me && e.seen),
    },
    eventCount: ev.length,
  };
}

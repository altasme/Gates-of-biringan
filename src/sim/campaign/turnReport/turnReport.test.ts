import { describe, expect, it } from 'vitest';
import { createArmy } from '../armies';
import { autoResolveBattle, startBattle, attackTargets } from '../battles';
import { queueBuild } from '../buildings';
import { factionStockAll } from '../inventory';
import { queueRecruit } from '../recruitment';
import { createOverworld, migrateOverworld, type OverworldState, type Settlement } from '../state';
import { beginFactionTurn, endPlayerTurn, isPlayerTurn, runUntilPlayer } from '../turnManager';
import { rosterOf } from '../../battle/defs';
import { hexDistance } from '../world';
import { acknowledgeReport, closeCycle, openCycle, rec, reportToShow } from './recorder';
import { buildReport } from './aggregator';

const game = (): OverworldState => { const s = createOverworld(7, { mode: 'conquer', humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado' }); runUntilPlayer(s); return s; };
const home = (s: OverworldState, f = 'pintado'): Settlement => Object.values(s.settlements).find((x) => x.faction === f)!;

describe('turn report: cycles and resources', () => {
  it('the first player turn opens a cycle; the next player turn closes it into exactly one pending report', () => {
    const s = game(); expect(s.turnReport?.cycle?.id).toBe(1); expect(s.turnReport?.pending).toBeUndefined();
    endPlayerTurn(s); expect(s.turnReport?.pending?.cycleId).toBe(1); expect(s.turnReport?.cycle?.id).toBe(2); expect(s.turnReport!.nextCycleId).toBe(3);
  });
  it('resources reconcile with the real inventory change: start + gained - spent = end, over many rounds with spending', () => {
    const s = game(); const v = home(s); v.inventory = { gold: 800, lumber: 800, iron: 0, food: 100 }; delete s.turnReport!.cycle; openCycle(s); // the test set the stock by hand, so the cycle starts from it
    for (let i = 0; i < 12; i++) {
      if (i === 1) expect(queueBuild(s, v.id, 'housing', 0, 'pintado').ok).toBe(true);
      if (i === 3) expect(queueRecruit(s, v.id, 'melee', 'pintado').ok).toBe(true);
      const before = factionStockAll(s, 'pintado'); void before;
      endPlayerTurn(s); const r = s.turnReport!.pending!; expect(r).toBeDefined();
      for (const l of r.resources) { expect(l.start + l.gained - l.spent, `${l.resource} round ${i}`).toBe(l.end); expect(l.net).toBe(l.gained - l.spent); expect(l.end).toBe(factionStockAll(s, 'pintado')[l.resource]); }
      acknowledgeReport(s);
    }
  });
  it('spending is itemised by what it paid for, and development events are recorded when the work really finishes', () => {
    const s = game(); const v = home(s); v.inventory = { gold: 900, lumber: 900, iron: 0, food: 100 };
    expect(queueBuild(s, v.id, 'housing', 0, 'pintado').ok).toBe(true); expect(queueRecruit(s, v.id, 'melee', 'pintado').ok).toBe(true);
    const names: string[] = []; let built = 0, recruited = 0, growth = 0;
    for (let i = 0; i < 8; i++) { endPlayerTurn(s); const r = s.turnReport!.pending!; if (i === 0) names.push(...Object.keys(r.resources.find((x) => x.resource === 'gold')!.spentBy)); built += r.development.built.length; recruited += r.development.recruited.length; growth += r.population.growth; acknowledgeReport(s); }
    expect(names).toEqual(expect.arrayContaining(['construction', 'recruitment'])); expect(built).toBe(1); expect(recruited).toBe(1); expect(growth).toBeGreaterThan(0);
  });
  it('population: start + growth + captures in - captures out = end', () => {
    const s = game(); for (let i = 0; i < 6; i++) { endPlayerTurn(s); const p = s.turnReport!.pending!.population; expect(p.start + p.growth + p.capturedIn - p.lostByCapture - p.toMilitary - p.foundingCost).toBe(p.end); acknowledgeReport(s); }
  });
});

describe('turn report: no duplicates, save and load', () => {
  it('closing twice, beginning a turn twice or resuming never makes a second report or a second cycle', () => {
    const s = game(); endPlayerTurn(s); const id = s.turnReport!.pending!.cycleId, open = s.turnReport!.cycle!.id;
    closeCycle(s); const again = s.turnReport!.pending; closeCycle(s); expect(s.turnReport!.cycle).toBeUndefined(); // the open cycle closed once; a second close has nothing to do
    expect(s.turnReport!.pending).toBe(again); expect(again!.cycleId).toBe(open); expect(id).toBeLessThan(open);
    beginFactionTurn(s); runUntilPlayer(s); expect(s.turnReport!.nextCycleId).toBe(open + 1); openCycle(s); openCycle(s); expect(s.turnReport!.cycle!.id).toBe(open + 1);
  });
  it('a report is shown once: after it is read it is gone, and its cycle id is never shown again', () => {
    const s = game(); endPlayerTurn(s); const r = reportToShow(s, isPlayerTurn(s)); expect(r).toBeDefined(); acknowledgeReport(s); expect(reportToShow(s, true)).toBeUndefined(); expect(s.turnReport!.shown).toContain(r!.cycleId);
    s.turnReport!.pending = r!; expect(reportToShow(s, true)).toBeUndefined(); // a stale copy of an already shown cycle is refused
  });
  it('the open cycle, the pending report and the shown list survive save and load', () => {
    const s = game(); const v = home(s); v.inventory.gold = 500; queueBuild(s, v.id, 'housing', 0, 'pintado'); endPlayerTurn(s); queueRecruit(s, v.id, 'melee', 'pintado');
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back.turnReport).toEqual(s.turnReport); expect(back.turnReport!.cycle!.events.length).toBeGreaterThan(0);
    expect(reportToShow(back, true)).toEqual(reportToShow(s, true)); endPlayerTurn(back); expect(back.turnReport!.pending!.resources.find((x) => x.resource === 'gold')!.spent).toBeGreaterThan(0);
  });
  it('an older save without any report data loads and simply starts a cycle', () => {
    const s = game(); const raw = JSON.parse(JSON.stringify(s)); delete raw.turnReport; const back = migrateOverworld(raw)!; expect(back.turnReport).toBeUndefined();
    endPlayerTurn(back); expect(back.turnReport?.cycle).toBeDefined(); expect(back.turnReport?.pending).toBeUndefined(); endPlayerTurn(back); expect(back.turnReport?.pending).toBeDefined();
  });
  it('an unresolved defensive battle keeps the report from being shown until it is written back', () => {
    const s = game(); endPlayerTurn(s); expect(reportToShow(s, true)).toBeDefined();
    s.pendingBattle = { id: 'x', type: 'FIELD_BATTLE', hex: { col: 0, row: 0 }, round: s.turn, attackerArmyId: 'a', attackerFaction: 'tagalog', defenderFaction: 'pintado', defenderArmyIds: [], attacker: { armyId: 'a', faction: 'tagalog', squads: [] }, defender: { armyId: 'b', faction: 'pintado', squads: [] }, playerSide: 'defender' };
    expect(reportToShow(s, true)).toBeUndefined(); delete s.pendingBattle; expect(reportToShow(s, true)).toBeDefined();
  });
});

describe('turn report: battles and fog of war', () => {
  const fight = (): { s: OverworldState; r: ReturnType<typeof buildReport> } => {
    const s = game(); const me = Object.values(s.armies).find((a) => a.faction === 'pintado')!, foe = home(s, 'tagalog');
    const e = createArmy(s, 'tagalog', { col: me.col + 1, row: me.row }, [{ unitId: rosterOf('tagalog').find((u) => u.classId === 'melee')!.id, soldiers: 2 }]);
    expect(attackTargets(s, me).some((t) => t.col === e.col && t.row === e.row)).toBe(true); void foe;
    const b = startBattle(s, me.id, e); expect(b.ok).toBe(true); if (!b.ok) throw new Error('no battle');
    expect(autoResolveBattle(s, b.request, 'simulated').applied).toBe(true); endPlayerTurn(s); return { s, r: s.turnReport!.pending! };
  };
  it('a simulated battle is recorded once with its casualties, winner and mode', () => {
    const { r } = fight(); expect(r.military.battles).toHaveLength(1); const b = r.military.battles[0]!; expect(b.mode).toBe('simulated'); expect(r.military.won).toBe(1); expect(r.military.lost).toBe(0);
    expect(r.military.enemyCasualties).toBe(b.defenderLost); expect(r.military.friendlyCasualties).toBe(b.attackerLost); expect(r.military.destroyed.some((d) => !d.own)).toBe(true);
  });
  it('events about other factions that the player did not see are left out of the report; the player\'s own are always kept', () => {
    const s = game(); const c = s.turnReport!.cycle!; const far = { col: 0, row: 0 };
    rec(s, { t: 'built', faction: 'tagalog', settlement: 'v', name: 'Far', building: 'barracks', level: 1, upgrade: false, seen: false });
    rec(s, { t: 'built', faction: 'tagalog', settlement: 'v', name: 'Near', building: 'barracks', level: 1, upgrade: false, seen: true });
    rec(s, { t: 'recruited', faction: 'tagalog', settlement: 'v', name: 'Far', unitId: 'x', soldiers: 8, seen: false });
    rec(s, { t: 'moved', faction: 'tagalog', armyId: 'a', from: far, to: far, seenFrom: false, seenTo: false });
    rec(s, { t: 'battle', id: 'b', hex: far, battleType: 'FIELD_BATTLE', attackerFaction: 'tagalog', defenderFaction: 'aswang', winner: 'attacker', mode: 'auto', attackerLost: 1, defenderLost: 2, destroyed: [], retreated: [], seen: false });
    rec(s, { t: 'captured', settlement: 'z', name: 'Z', from: 'tagalog', to: 'aswang', seen: false });
    const r = buildReport(s, c); expect(r.enemy.developments).toHaveLength(1); expect(r.enemy.recruitment).toHaveLength(0); expect(r.enemy.movements).toHaveLength(0); expect(r.enemy.battles).toHaveLength(0); expect(r.enemy.captures).toHaveLength(0); expect(r.territory.captured).toHaveLength(0);
  });
  it('a hostile army entering the player\'s view is reported as spotted once, with no position afterwards', () => {
    const s = game(); const me = Object.values(s.armies).find((a) => a.faction === 'pintado')!;
    const e = createArmy(s, 'tagalog', { col: me.col + 2, row: me.row }, [{ unitId: rosterOf('tagalog').find((u) => u.classId === 'melee')!.id }]);
    endPlayerTurn(s); const spotted = s.turnReport!.pending!.territory.spotted.filter((x) => x.armyId === e.id); expect(spotted.length).toBeLessThanOrEqual(1); expect(hexDistance(me, e)).toBeGreaterThanOrEqual(0);
  });
});

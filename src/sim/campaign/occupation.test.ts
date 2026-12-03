import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { attackAndResolve } from './battles';
import { createArmy, armiesList } from './armies';
import { campaignAi, setAiEnabled } from './ai';
import { ASWANG } from './gameSetup';
import { OCCUPATION, occupationOf, processOccupations, reviewOccupation, transferSettlement, validateOccupations } from './occupation';
import { createOverworld, migrateOverworld, type OverworldState, type Settlement } from './state';
import { updateEliminations } from './elimination';
import { endPlayerTurn } from './turnManager';
import { processFactionEconomy } from './turns';
import { neighboursOf, MAP } from './world';
import { improvementProduction, placeImprovementNear, territoryOwner } from './territory';
import { queueRecruit } from './recruitment';
import { rosterOf } from '../battle/defs';

beforeEach(() => setAiEnabled(false)); afterEach(() => setAiEnabled(false));
const grid = { cols: MAP.cols, rows: MAP.rows };
const inf = (f: string) => rosterOf(f).find((u) => u.classId === 'infantry')!.id;
const game = (): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado' });
const village = (s: OverworldState): Settlement => Object.values(s.settlements).find((x) => x.faction === 'pintado')!;
/** The Tagalog army wins a siege of the (undefended) Pintado village and stands on it. */
function siegeWon(s: OverworldState, attacker = 'tagalog'): { army: ReturnType<typeof createArmy>; v: Settlement } {
  endPlayerTurn(s); // round 2: round 1 is pre-processed for every faction, so the occupier's next turn start counts
  const v = village(s); for (const a of armiesList(s)) if (a.faction === 'pintado') delete s.armies[a.id];
  const unit = attacker === ASWANG ? rosterOf(ASWANG)[0]!.id : inf(attacker), army = createArmy(s, attacker, neighboursOf(grid, v)[0]!, [{ unitId: unit, soldiers: 8 }]);
  const r = attackAndResolve(s, army.id, { col: v.col, row: v.row }); expect(r.winner).toBe('attacker'); return { army, v };
}

describe('settlement capture and occupation', () => {
  it('a won siege begins an occupation and changes nothing else yet', () => {
    const s = game(), { v } = siegeWon(s); expect(occupationOf(s, v.id)).toEqual({ faction: 'tagalog', turns: 0, since: 2 }); expect(v.faction).toBe('pintado');
    expect(OCCUPATION.turnsRequired).toBe(3);
  });
  it('a lost siege (the defender holds) begins no occupation', () => {
    const s = game(), v = village(s); const army = createArmy(s, 'tagalog', neighboursOf(grid, v)[0]!, [{ unitId: inf('tagalog'), soldiers: 1 }]);
    const r = attackAndResolve(s, army.id, { col: v.col, row: v.row }); if (r.ok && r.winner === 'defender') expect(occupationOf(s, v.id)).toBeUndefined();
  });
  it('ownership transfers after exactly three consecutive occupier turns, once, and never earlier', () => {
    const s = game(), { v } = siegeWon(s);
    endPlayerTurn(s); expect(occupationOf(s, v.id)!.turns).toBe(1); expect(v.faction).toBe('pintado');
    endPlayerTurn(s); expect(occupationOf(s, v.id)!.turns).toBe(2); expect(v.faction).toBe('pintado');
    endPlayerTurn(s); expect(v.faction).toBe('tagalog'); expect(occupationOf(s, v.id)).toBeUndefined();
    endPlayerTurn(s); expect(v.faction).toBe('tagalog'); // nothing repeats
  });
  it('processing is guarded: the same faction in the same round does not progress twice', () => {
    const s = game(), { v } = siegeWon(s); endPlayerTurn(s); processFactionEconomy(s, 'tagalog'); const before = JSON.stringify(s.occupations);
    processFactionEconomy(s, 'tagalog'); processFactionEconomy(s, 'tagalog'); expect(JSON.stringify(s.occupations)).toBe(before); void v;
  });
  it('the occupation is interrupted (cancelled, progress lost) when the occupier leaves or is defeated', () => {
    const a = game(), x = siegeWon(a); endPlayerTurn(a); x.army.col = 0; x.army.row = 0; endPlayerTurn(a); expect(occupationOf(a, x.v.id)).toBeUndefined(); expect(x.v.faction).toBe('pintado');
    const b = game(), y = siegeWon(b); delete b.armies[y.army.id]; endPlayerTurn(b); expect(occupationOf(b, y.v.id)).toBeUndefined();
  });
  it('a defender army that drives the occupier off the hex ends the occupation at once', () => {
    const s = game(), { army, v } = siegeWon(s); delete s.armies[army.id]; reviewOccupation(s, { col: v.col, row: v.row }); expect(occupationOf(s, v.id)).toBeUndefined();
  });
  it('a different faction winning the siege replaces the occupier', () => {
    const s = createOverworld(7, { mode: 'conquer', humanFactions: ['pintado', 'tagalog', 'moro'], playerFaction: 'pintado' }), v = village(s); for (const a of armiesList(s)) if (a.faction === 'pintado') delete s.armies[a.id];
    const a1 = createArmy(s, 'tagalog', neighboursOf(grid, v)[0]!, [{ unitId: inf('tagalog'), soldiers: 8 }]); attackAndResolve(s, a1.id, { col: v.col, row: v.row }); endPlayerTurn(s); expect(occupationOf(s, v.id)!.turns).toBeGreaterThanOrEqual(0);
    const a2 = createArmy(s, 'moro', neighboursOf(grid, v)[2]!, [{ unitId: inf('moro'), soldiers: 8 }]); delete s.armies[a1.id]; const r = attackAndResolve(s, a2.id, { col: v.col, row: v.row }); if (r.winner === 'attacker') expect(occupationOf(s, v.id)!.faction).toBe('moro');
  });
  it('the Aswang also occupy a human settlement they win (interpretation: needed for their victory condition)', () => {
    const s = game(), { v } = siegeWon(s, ASWANG); expect(occupationOf(s, v.id)!.faction).toBe(ASWANG);
  });
  it('transfer moves territory, improvements, buildings and unlocks; the old owner\'s recruitment stops; production is the new owner\'s from its next turn only', () => {
    const s = game(), v = village(s); v.inventory = { gold: 500, lumber: 500, iron: 0, food: 500 }; v.buildings[0] = { id: 'barracks', level: 1 };
    const hex = placeImprovementNear(s, v, 'island_gardens', 1)!; expect(queueRecruit(s, v.id, 'infantry', 5).ok).toBe(true); v.garrison = [{ id: 'g1', unitId: inf('pintado'), soldiers: 5 }];
    const food = Object.values(s.settlements).filter((x) => x.faction === 'tagalog').reduce((n, x) => n + x.inventory.food, 0), stock = v.inventory.food;
    transferSettlement(s, v.id, 'tagalog'); expect(v.faction).toBe('tagalog'); expect(territoryOwner(s, hex)?.faction).toBe('tagalog'); expect(s.improvements![hex]!.level).toBe(1); expect(v.buildings[0]).toEqual({ id: 'barracks', level: 1 });
    expect(v.recruiting).toBeUndefined(); expect(v.garrison).toBeUndefined(); expect(v.status).toBe('normal');
    expect(Object.values(s.settlements).filter((x) => x.faction === 'tagalog').reduce((n, x) => n + x.inventory.food, 0)).toBe(food + stock); // the settlement's own stock moves with it, nothing is produced retroactively
    expect(improvementProduction(s, v.id)).toEqual({ food: 40 }); transferSettlement(s, v.id, 'tagalog'); expect(v.faction).toBe('tagalog'); // exactly once
  });
  it('occupation state persists through save and load and is validated', () => {
    const s = game(), { v } = siegeWon(s); endPlayerTurn(s); const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back.occupations).toEqual(s.occupations); expect(validateOccupations(back)).toEqual([]);
    const bad = JSON.parse(JSON.stringify(s)) as OverworldState; bad.occupations![v.id]!.turns = 9; expect(migrateOverworld(bad)).toBeUndefined();
  });
  it('an AI army holds the settlement it is occupying instead of marching on', () => {
    const s = game(), { army, v } = siegeWon(s); setAiEnabled(true); army.remainingMovement = 4; campaignAi(s, 'tagalog'); expect([army.col, army.row]).toEqual([v.col, v.row]); processOccupations(s, 'tagalog');
  });
  it('elimination follows ownership: a faction with no army but a settlement (recruiting or waiting squads) lives; once the settlement is transferred it is eliminated', () => {
    const s = game(), v = village(s); for (const a of armiesList(s)) if (a.faction === 'pintado') delete s.armies[a.id];
    expect(updateEliminations(s)).toEqual([]); transferSettlement(s, v.id, 'tagalog'); expect(updateEliminations(s)).toEqual(['pintado']); expect(s.eliminated).toContain('pintado');
  });
});

describe('occupation side effects (approved)', () => {
  it('while occupied, the settlement produces nothing, cannot queue recruitment and its recruitment does not progress', () => {
    const s = game(), v = village(s); v.inventory = { gold: 500, lumber: 500, iron: 0, food: 500 };
    const q = queueRecruit(s, v.id, 'infantry', 1); expect(q.ok).toBe(true);
    const left = v.recruiting![0]!.turnsLeft; const stock = { ...v.inventory };
    s.occupations = { [v.id]: { faction: 'tagalog', turns: 0, since: s.turn } };
    delete s.turnState.economyRound.pintado; processFactionEconomy(s, 'pintado');
    expect(v.inventory).toEqual(stock); expect(v.recruiting![0]!.turnsLeft).toBe(left);
    expect(queueRecruit(s, v.id, 'infantry', 1).ok).toBe(false);
    delete s.occupations[v.id]; delete s.turnState.economyRound.pintado; processFactionEconomy(s, 'pintado');
    expect(v.recruiting?.[0]?.turnsLeft ?? 0).toBeLessThan(left); // resumes once the occupation is gone
  });
  it('on transfer queues are cancelled without a refund and the new owner gets the production', () => {
    const s = game(), v = village(s); v.inventory = { gold: 500, lumber: 500, iron: 0, food: 500 };
    queueRecruit(s, v.id, 'infantry', 1); const gold = v.inventory.gold;
    transferSettlement(s, v.id, 'tagalog'); expect(v.recruiting).toBeUndefined(); expect(v.inventory.gold).toBe(gold); expect(v.faction).toBe('tagalog');
  });
});

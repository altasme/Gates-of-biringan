import { readdirSync, readFileSync } from 'node:fs';
import { placeImprovementNear, terrainOfHex } from './territory';
import { hexDistance, hexesWithin } from './world';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildGameSetup, mapDims, validateGameSetup, type GameSetup } from './gameSetup';
import { AI_PHASES, activeFaction, beginFactionTurn, endFactionTurn, endPlayerTurn, isNight, isPlayerTurn, resumeTurns, runUntilPlayer, validateTurnState } from './turnManager';
import { processFactionEconomy, advanceTurn } from './turns';
import { createArmy, mergeArmies, moveArmy, reachable } from './armies';
import { addSettlement, createOverworld, migrateOverworld, type OverworldState } from './state';
import { queueBuild } from './buildings';
import { rosterOf } from '../battle/defs';

const game = (humans: string[], player = humans[0]!): OverworldState => createOverworld(1, { humanFactions: humans, playerFaction: player });
const units = (f: string, n = 1) => Array.from({ length: n }, () => ({ unitId: rosterOf(f)[0]!.id }));
const orderOf = (humans: string[], player?: string): string[] => { const r = buildGameSetup({ humanFactions: humans, playerFaction: player ?? humans[0]! }); if (!r.ok) throw new Error(r.issues.join()); return r.setup.turnOrder; };
const cycle = (s: OverworldState, ev = endPlayerTurn(s)): string[] => ev.filter((e) => e.type === 'turnStart').map((e) => e.faction);

describe('faction queue', () => {
  it('builds the order from the participating factions with the Aswang last', () => {
    expect(orderOf(['pintado'])).toEqual(['pintado', 'aswang']);
    expect(orderOf(['pintado', 'tagalog'])).toEqual(['pintado', 'tagalog', 'aswang']);
    expect(orderOf(['pintado', 'tagalog', 'moro'])).toEqual(['pintado', 'tagalog', 'moro', 'aswang']);
    expect(orderOf(['moro', 'cordillera', 'tagalog', 'pintado'], 'tagalog')).toEqual(['moro', 'cordillera', 'tagalog', 'pintado', 'aswang']); // the maximum, in the configured order
  });
  it('rejects bad setups: no player, Aswang as a human, duplicates, unknown, too many, none', () => {
    const bad = (o: Parameters<typeof buildGameSetup>[0]) => { const r = buildGameSetup(o); return r.ok ? [] : r.issues.join(); };
    expect(bad({ humanFactions: ['pintado', 'tagalog'], playerFaction: 'moro' })).toMatch(/player faction must participate/);
    expect(bad({ humanFactions: ['pintado', 'aswang'] })).toMatch(/not a human faction/);
    expect(bad({ humanFactions: ['pintado', 'pintado'] })).toMatch(/twice/);
    expect(bad({ humanFactions: ['pintado', 'nobody'] })).toMatch(/unknown faction/);
    expect(bad({ humanFactions: ['tagalog', 'pintado', 'moro', 'cordillera', 'tagalog'] })).not.toBe('');
    expect(bad({ humanFactions: [] })).not.toBe('');
  });
  it('campaign mode accepts a predefined order but the Aswang must be last and present once', () => {
    const ok = buildGameSetup({ mode: 'campaign', turnOrder: ['moro', 'pintado', 'aswang'], playerFaction: 'pintado' }); expect(ok.ok && ok.setup.turnOrder).toEqual(['moro', 'pintado', 'aswang']);
    expect(buildGameSetup({ mode: 'campaign', turnOrder: ['aswang', 'moro', 'pintado'], playerFaction: 'pintado' }).ok).toBe(false);
    expect(buildGameSetup({ mode: 'campaign', turnOrder: ['moro', 'pintado'], playerFaction: 'pintado' }).ok).toBe(false);
  });
  it('a hand-edited setup is validated (Aswang not last, duplicate queue entry)', () => {
    const s = (buildGameSetup({ humanFactions: ['pintado', 'tagalog'] }) as { setup: GameSetup }).setup;
    expect(validateGameSetup({ ...s, turnOrder: ['aswang', 'pintado', 'tagalog'] }).join()).toMatch(/Aswang last/);
    expect(validateGameSetup({ ...s, turnOrder: ['pintado', 'pintado', 'aswang'] }).length).toBeGreaterThan(0);
  });
});

describe('turn progression', () => {
  it('starts on the first human faction and rotates through every faction exactly once per round, the Aswang last, then round 2', () => {
    const s = game(['pintado', 'tagalog', 'moro']); expect(activeFaction(s)).toBe('pintado'); expect(s.turn).toBe(1); expect(isPlayerTurn(s)).toBe(true);
    const ev = endPlayerTurn(s);
    expect(ev.map((e) => `${e.type}:${e.faction}`)).toEqual(['turnEnd:pintado', 'turnStart:tagalog', 'aiAction:tagalog', 'turnEnd:tagalog', 'turnStart:moro', 'aiAction:moro', 'turnEnd:moro', 'turnStart:aswang', 'aiAction:aswang', 'turnEnd:aswang', 'roundEnd:aswang', 'roundStart:pintado', 'turnStart:pintado']);
    expect(s.turn).toBe(2); expect(activeFaction(s)).toBe('pintado'); expect(isNight(s)).toBe(false);
    for (let i = 0; i < 5; i++) { const starts = cycle(s); expect(starts).toEqual(['tagalog', 'moro', 'aswang', 'pintado']); }
    expect(s.turn).toBe(7);
  });
  it('when the player is not first, earlier AI factions take their turn before the first player turn', () => {
    const s = game(['tagalog', 'pintado'], 'pintado'); expect(activeFaction(s)).toBe('pintado'); expect(s.turnState.economyRound.tagalog).toBe(1); expect(s.turnState.economyRound.pintado).toBe(1); expect(s.turn).toBe(1);
    expect(cycle(s)).toEqual(['aswang', 'tagalog', 'pintado']);
  });
  it('a single human faction plus the Aswang still has a full queue', () => { const s = game(['pintado']); expect(cycle(s)).toEqual(['aswang', 'pintado']); });
  it('ending a turn when it is not the player\'s turn does nothing; a turn cannot end before it starts', () => {
    const s = game(['pintado', 'tagalog']); endFactionTurn(s); expect(activeFaction(s)).toBe('tagalog'); expect(s.turnState.phase).toBe('pending');
    const before = JSON.stringify(s); expect(endPlayerTurn(s)).toEqual([]); expect(endFactionTurn(s)).toEqual([]); expect(JSON.stringify(s)).toBe(before);
    runUntilPlayer(s); expect(activeFaction(s)).toBe('pintado');
  });
  afterEach(() => { delete AI_PHASES.tagalog; });
  it('an AI faction without behaviour no-ops, and a failing AI phase is recorded without blocking the queue', () => {
    const s = game(['pintado', 'tagalog']); expect(endPlayerTurn(s).find((e) => e.faction === 'tagalog' && e.type === 'aiAction')!.message).toMatch(/no AI/);
    AI_PHASES.tagalog = () => { throw new Error('boom'); };
    const ev = endPlayerTurn(s); expect(ev.find((e) => e.type === 'aiFailed')!.message).toBe('boom'); expect(activeFaction(s)).toBe('pintado'); expect(s.turn).toBe(3);
  });
  it('the lifecycle hooks fire in order', () => {
    const s = game(['pintado']), log: string[] = [];
    endPlayerTurn(s, { onFactionTurnEnd: (_s, f) => log.push(`end:${f}`), onRoundEnd: () => log.push('roundEnd'), onRoundStart: () => log.push('roundStart'), onFactionTurnStart: (_s, f) => log.push(`start:${f}`), onMovementRefresh: (_s, f) => log.push(`move:${f}`), onEconomyProcessing: (_s, f) => log.push(`econ:${f}`) });
    expect(log).toEqual(['end:pintado', 'start:aswang', 'move:aswang', 'econ:aswang', 'end:aswang', 'roundEnd', 'roundStart', 'start:pintado', 'move:pintado', 'econ:pintado']);
  });
});

describe('day and night', () => {
  it('human turns are day, the Aswang turn is night, and the next human turn is day again', () => {
    const s = game(['pintado', 'tagalog']), seen: [string, boolean][] = [];
    const hooks = { onFactionTurnStart: (st: OverworldState, f: string) => seen.push([f, isNight(st)]) }; endPlayerTurn(s, hooks);
    expect(seen).toEqual([['tagalog', false], ['aswang', true], ['pintado', false]]); expect(validateTurnState(s)).toEqual([]);
  });
  it('a save made on the Aswang turn restores night; one made on a human turn restores day', () => {
    const s = game(['pintado']); endFactionTurn(s); beginFactionTurn(s); expect(activeFaction(s)).toBe('aswang');
    const night = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(isNight(night)).toBe(true); expect(night.turnState.phase).toBe('action');
    resumeTurns(night); expect(activeFaction(night)).toBe('pintado'); expect(isNight(night)).toBe(false);
    const day = migrateOverworld(JSON.parse(JSON.stringify(night)))!; expect(isNight(day)).toBe(false);
  });
  it('a save made between two turns (pending) is completed once, without repeating any turn', () => {
    const s = game(['pintado', 'tagalog']); endFactionTurn(s); const saved = JSON.parse(JSON.stringify(s)); expect(saved.turnState.phase).toBe('pending');
    const loaded = migrateOverworld(saved)!; const starts = cycle(loaded, resumeTurns(loaded)); expect(starts).toEqual(['tagalog', 'aswang', 'pintado']); expect(loaded.turn).toBe(2);
  });
  it('night is state for the picture only: no gameplay module reads it', () => {
    const dir = __dirname; const offenders = readdirSync(dir).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && !['turnManager.ts', 'state.ts'].includes(f)).filter((f) => /isNight|\.night\b/.test(readFileSync(join(dir, f), 'utf8')));
    expect(offenders).toEqual([]);
  });
});

describe('army integration', () => {
  it('only the active faction\'s armies refresh, once per turn, never by merging or by day/night', () => {
    const s = game(['pintado', 'tagalog']); const mine = createArmy(s, 'pintado', { col: 5, row: 5 }, units('pintado', 3)), ally = createArmy(s, 'pintado', { col: 5, row: 5 }, units('pintado', 1)), tag = createArmy(s, 'tagalog', { col: 9, row: 9 }, units('tagalog', 2)), asw = createArmy(s, 'aswang', { col: 14, row: 14 }, units('aswang', 1));
    for (const a of [mine, ally, tag, asw]) { a.remainingMovement = 0; a.refreshedTurn = 0; } // spent, and not yet refreshed this round
    endFactionTurn(s); beginFactionTurn(s); // tagalog's turn starts
    expect(tag.remainingMovement).toBe(tag.movementAllowance); expect([mine.remainingMovement, asw.remainingMovement]).toEqual([0, 0]);
    beginFactionTurn(s); expect(tag.remainingMovement).toBe(3); tag.remainingMovement = 1; beginFactionTurn(s); expect(tag.remainingMovement).toBe(1); // no second refresh in the same turn
    runUntilPlayer(s); // aswang turn ran, new round, pintado refreshed
    expect(asw.remainingMovement).toBe(asw.movementAllowance); expect(mine.remainingMovement).toBe(mine.movementAllowance);
    moveArmy(s, mine.id, [...reachable(s, mine).values()][0]!.hex); const left = mine.remainingMovement; mergeArmies(s, mine.id, ally.id); expect(mine.remainingMovement).toBeLessThanOrEqual(left);
  });
  it('a faction refreshes at its own turn start of each round, not before', () => {
    const s = game(['pintado', 'tagalog']); const tag = createArmy(s, 'tagalog', { col: 9, row: 9 }, units('tagalog', 2)); tag.remainingMovement = 0; // created in round 1, so fresh for round 1
    endPlayerTurn(s); expect([tag.remainingMovement, tag.refreshedTurn]).toEqual([0, 1]); // its round-1 turn passed without a second refresh
    endPlayerTurn(s); expect([tag.remainingMovement, tag.refreshedTurn]).toEqual([3, 2]);
  });
});

/** A hex with Plains in its first ring (so a Farm can be built) that is not near the given settlements. */
function plainsSpot(s: OverworldState, avoid: { col: number; row: number }[] = []): { col: number; row: number } {
  const g = mapDims(s.setup.mapSize);
  for (let row = 3; row < g.rows - 3; row++) for (let col = 3; col < g.cols - 3; col++) {
    const here = { col, row }; if (terrainOfHex(s, row * g.cols + col) !== 'plains' || [...Object.values(s.settlements), ...avoid].some((o) => hexDistance(o, here) < 5)) continue;
    if (hexesWithin(g, here, 1).some((h) => terrainOfHex(s, h.row * g.cols + h.col) === 'plains')) return here;
  }
  throw new Error('no plains spot');
}
describe('settlement integration', () => {
  const twoSettlements = (): { s: OverworldState; mine: string; theirs: string } => {
    const s = game(['pintado', 'tagalog']), mine = 'village-1', other = addSettlement(s, 'village-2', 'tagalog', plainsSpot(s).col, plainsSpot(s).row);
    for (const v of [s.settlements[mine]!, other]) { v.inventory = { gold: 2000, lumber: 500, iron: 0, food: 0 }; expect(placeImprovementNear(s, v, 'island_gardens', 1)).toBeDefined(); }
    return { s, mine, theirs: other.id };
  };
  it('each faction\'s settlements are processed once per round, at their own turn', () => {
    const { s, mine, theirs } = twoSettlements(); const f = (id: string): number => s.settlements[id]!.inventory.food;
    endPlayerTurn(s); expect(f(mine)).toBe(40); expect(f(theirs)).toBe(0); // round 1 is pre-processed for everyone: the first production is each faction's round-2 turn
    endPlayerTurn(s); expect(f(mine)).toBe(80); expect(f(theirs)).toBe(40);
  });
  it('processing the same faction twice in a round changes nothing the second time, and never touches other factions', () => {
    const { s, mine, theirs } = twoSettlements(); processFactionEconomy(s, 'pintado'); const a = JSON.stringify(s); processFactionEconomy(s, 'pintado'); expect(JSON.stringify(s)).toBe(a);
    const before = s.settlements[theirs]!.inventory.food; processFactionEconomy(s, 'pintado'); expect(s.settlements[theirs]!.inventory.food).toBe(before); void mine;
  });
  it('construction progresses once per round and only on the owner\'s turn; settlements of factions outside the game are skipped', () => {
    const { s, mine } = twoSettlements(); const v = s.settlements[mine]!; expect(queueBuild(s, mine, 'housing', 0).ok).toBe(true); const left = v.projects[0]!.turnsLeft;
    endPlayerTurn(s); expect(v.projects[0]?.turnsLeft ?? 0).toBe(left - 1);
    const spot = plainsSpot(s), moro = addSettlement(s, 'village-3', 'moro', spot.col, spot.row); moro.inventory.gold = 500; expect(placeImprovementNear(s, moro, 'island_gardens', 1)).toBeDefined(); endPlayerTurn(s); expect(moro.inventory.food).toBe(50);
  });
  it('advanceTurn is the same as ending the player turn', () => { const a = game(['pintado', 'tagalog']), b = game(['pintado', 'tagalog']); advanceTurn(a); endPlayerTurn(b); expect(a).toEqual(b); });
});

describe('save and migration', () => {
  it('a mid-round save keeps the round, faction and queue, and never repeats economy', () => {
    const s = game(['pintado', 'tagalog', 'moro']); expect(placeImprovementNear(s, s.settlements['village-1']!, 'island_gardens', 1)).toBeDefined(); endFactionTurn(s); beginFactionTurn(s); // tagalog is up
    const loaded = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(loaded).toEqual(s); expect(activeFaction(loaded)).toBe('tagalog'); expect(loaded.turn).toBe(1);
    const food = loaded.settlements['village-1']!.inventory.food; resumeTurns(loaded); expect(loaded.settlements['village-1']!.inventory.food).toBe(food + 40); // pintado's round-2 start, once
  });
  it('v3 saves migrate to v4 with the default setup and without repeating the current turn', () => {
    const s = game(['pintado']); const v3 = JSON.parse(JSON.stringify(s)); delete v3.setup; delete v3.turnState; v3.v = 3; v3.turn = 5;
    const m = migrateOverworld(v3)!; expect(m.v).toBe(4); expect(m.setup.turnOrder).toEqual(['pintado', 'aswang']); expect(m.turnState).toEqual({ index: 0, phase: 'action', night: false, economyRound: { pintado: 5 } }); expect(m.turn).toBe(5);
    expect(migrateOverworld(JSON.parse(JSON.stringify(m)))).toEqual(m); expect(validateTurnState(m)).toEqual([]);
  });
  it('a corrupt turn state or setup is refused (and never crashes)', () => {
    const s = game(['pintado']); const bad = JSON.parse(JSON.stringify(s)); bad.turnState.index = 9; expect(migrateOverworld(bad)).toBeUndefined();
    const night = JSON.parse(JSON.stringify(s)); night.turnState.night = true; expect(migrateOverworld(night)).toBeUndefined();
    const order = JSON.parse(JSON.stringify(s)); order.setup.turnOrder = ['aswang', 'pintado']; expect(migrateOverworld(order)).toBeUndefined();
  });
});

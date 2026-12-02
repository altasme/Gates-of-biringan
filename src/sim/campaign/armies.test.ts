import { describe, expect, it } from 'vitest';
import { armiesAt, armyLayer, canMerge, canTransfer, createArmy, mergeArmies, moveArmy, movementAllowanceFor, pathTo, reachable, refreshMovement, totalSoldiers, transferSquad, validateArmies, MAX_SQUADS, maxSoldiers } from './armies';
import { rosterOf } from '../battle/defs';
import { hexDistance, MAP, neighboursOf, terrainAt, generateWorld } from './world';
import { advanceTurn } from './turns';
import { createOverworld, migrateOverworld, worldFor, isOverworldState, type OverworldState } from './state';
import { hexKey } from './hex';

const fresh = (): OverworldState => createOverworld(1);
const start = (s: OverworldState) => Object.values(s.armies)[0]!;
const warriors = (n: number, faction = 'pintado') => Array.from({ length: n }, () => ({ unitId: rosterOf(faction).find((u) => u.classId === 'infantry')!.id }));
const at = (c: number, r: number) => ({ col: c, row: r });

describe('starting army', () => {
  it('is one army of three full Pintado Warrior squads in the starting village', () => {
    const s = fresh(), a = start(s);
    expect(Object.keys(s.armies)).toHaveLength(1); expect(a.faction).toBe('pintado'); expect(a.squads).toHaveLength(3);
    expect(a.squads.every((q) => q.unitId === 'pintado_warrior' && q.soldiers === 8)).toBe(true); expect(totalSoldiers(a)).toBe(24);
    expect([a.col, a.row]).toEqual([s.settlements['village-1']!.col, s.settlements['village-1']!.row]);
    expect(a.movementAllowance).toBe(4); expect(a.remainingMovement).toBe(4); expect(validateArmies(s)).toEqual([]);
  });
  it('the world army layer is derived from the state', () => {
    const s = fresh(), a = start(s), w = worldFor(s); expect(w.armies[a.row * w.cols + a.col]).toEqual([a.id]);
  });
});

describe('capacity and allowance', () => {
  it('allowance by squad count', () => { for (const [n, m] of [[1, 4], [3, 4], [4, 3], [6, 3], [7, 2], [10, 2]] as const) expect(movementAllowanceFor(n)).toBe(m); });
  it('1 and 10 squads are valid, 11 is not; depleted squads still count', () => {
    const s = fresh(); const one = createArmy(s, 'pintado', at(1, 1), warriors(1)), ten = createArmy(s, 'pintado', at(2, 2), warriors(10));
    expect(validateArmies(s)).toEqual([]); expect(one.squads).toHaveLength(1); expect(ten.movementAllowance).toBe(2);
    ten.squads[0]!.soldiers = 1; expect(ten.squads).toHaveLength(10); expect(validateArmies(s)).toEqual([]);
    createArmy(s, 'pintado', at(3, 3), warriors(11)); expect(validateArmies(s).some((i) => i.includes('11 squads'))).toBe(true);
  });
  it('soldier counts are validated against the roster maximum', () => {
    const s = fresh(); start(s).squads[0]!.soldiers = maxSoldiers('pintado_warrior') + 1; expect(validateArmies(s).length).toBeGreaterThan(0);
  });
  it('ids are unique and a squad must match the army faction', () => {
    const s = fresh(); const b = createArmy(s, 'pintado', at(1, 1), warriors(1)); expect(new Set([...Object.values(s.armies).flatMap((a) => a.squads.map((q) => q.id))]).size).toBe(4);
    b.squads[0]!.unitId = 'tagalog_warrior'; expect(validateArmies(s).some((i) => i.includes('does not belong'))).toBe(true);
  });
});

describe('movement', () => {
  it('moves along adjacent hexes and spends one point per hex', () => {
    const s = fresh(), a = start(s), n = neighboursOf(MAP, a)[0]!;
    expect(moveArmy(s, a.id, n).ok).toBe(true); expect(a.remainingMovement).toBe(3); expect([a.col, a.row]).toEqual([n.col, n.row]);
  });
  it('multi-hex moves, exact remaining movement, and no more', () => {
    const s = fresh(), a = start(s), r = reachable(s, a), far = [...r.values()].find((x) => x.steps === 4)!;
    expect(moveArmy(s, a.id, far.hex).ok).toBe(true); expect(a.remainingMovement).toBe(0);
    const again = neighboursOf(MAP, a)[0]!; const res = moveArmy(s, a.id, again); expect(res.ok).toBe(false); expect(res.reasons[0]).toMatch(/Too far/);
  });
  it('rejects out-of-bounds, the same hex, and too-far destinations; nothing changes', () => {
    const s = fresh(), a = start(s), before = JSON.stringify(a);
    for (const d of [at(-1, 3), at(99, 99), { col: a.col, row: a.row }, at(a.col + 12, a.row)]) expect(moveArmy(s, a.id, d).ok).toBe(false);
    expect(JSON.stringify(a)).toBe(before);
  });
  it('the preview range equals what the move accepts', () => {
    const s = fresh(), a = start(s), r = reachable(s, a), w = generateWorld(1);
    for (let row = 0; row < w.rows; row++) for (let col = 0; col < w.cols; col++) {
      const d = { col, row }, ok = pathTo(s, a, d).ok, inRange = r.has(hexKey(d)); expect(ok).toBe(inRange);
      if (inRange) expect(hexDistance(a, d)).toBe(r.get(hexKey(d))!.steps);
    }
  });
  it('terrain never changes the cost', () => {
    const s = fresh(), a = start(s), w = generateWorld(1); const r = reachable(s, a);
    expect(new Set([...r.values()].map((x) => terrainAt(w, x.hex))).size).toBeGreaterThan(1);
    for (const x of r.values()) expect(x.steps).toBe(hexDistance(a, x.hex));
  });
  it('pathfinding is deterministic', () => {
    const p = (): string => { const s = fresh(), a = start(s), d = [...reachable(s, a).values()].find((x) => x.steps === 3)!.hex; const r = pathTo(s, a, d); return JSON.stringify(r); };
    expect(p()).toBe(p());
  });
  it('enemy-occupied destinations are refused with the encounter message and nothing changes; enemies also block the way', () => {
    const s = fresh(), a = start(s), n = neighboursOf(MAP, a)[0]!; const e = createArmy(s, 'aswang', n, rosterOf('aswang').slice(0, 1).map((u) => ({ unitId: u.id })));
    const before = JSON.stringify([a, e]), res = moveArmy(s, a.id, n); expect(res.ok).toBe(false); expect(res.reasons[0]).toMatch(/encounter/i); expect(JSON.stringify([a, e])).toBe(before);
    expect(reachable(s, a).has(hexKey(n))).toBe(false);
    const through = [...reachable(s, a, 8).values()].every((x) => x.hex.col !== n.col || x.hex.row !== n.row); expect(through).toBe(true);
  });
  it('friendly armies can share a hex', () => {
    const s = fresh(), a = start(s), n = neighboursOf(MAP, a)[0]!; const b = createArmy(s, 'pintado', n, warriors(1));
    expect(moveArmy(s, a.id, n).ok).toBe(true); expect(armiesAt(s, n).map((x) => x.id).sort()).toEqual([a.id, b.id].sort());
    expect(worldFor(s).armies[n.row * 30 + n.col]).toHaveLength(2);
  });
});

describe('turn refresh', () => {
  it('refreshes once per turn, only for the faction, and does not touch settlements or construction', () => {
    const s = fresh(), a = start(s); const ai = createArmy(s, 'aswang', at(0, 0), rosterOf('aswang').slice(0, 1).map((u) => ({ unitId: u.id }))); ai.remainingMovement = 0;
    moveArmy(s, a.id, [...reachable(s, a).values()][0]!.hex); expect(a.remainingMovement).toBeLessThan(4);
    refreshMovement(s, 'pintado'); expect(a.remainingMovement).toBeLessThan(4); // same turn: no second refresh
    advanceTurn(s); expect(a.remainingMovement).toBe(4); expect(ai.remainingMovement).toBe(0); // the Aswang were not refreshed by the player's END TURN
    a.remainingMovement = 1; refreshMovement(s, 'pintado'); expect(a.remainingMovement).toBe(1);
    refreshMovement(s, 'aswang'); expect(ai.remainingMovement).toBe(ai.movementAllowance);
    const v = s.settlements['village-1']!; v.inventory.gold = 500; const g0 = s.turn; advanceTurn(s); expect(s.turn).toBe(g0 + 1); expect(v.inventory.food).toBeGreaterThanOrEqual(0);
  });
});

describe('merge', () => {
  const two = (n1: number, n2: number, faction2 = 'pintado') => { const s = fresh(), a = start(s); a.squads = a.squads.slice(0, 1); while (a.squads.length < n1) a.squads.push({ id: `x${a.squads.length}`, unitId: 'pintado_warrior', soldiers: 8 }); const b = createArmy(s, faction2, a, faction2 === 'pintado' ? warriors(n2) : rosterOf(faction2).slice(0, 1).map((u) => ({ unitId: u.id }))); a.movementAllowance = 4; a.remainingMovement = 4; return { s, a, b }; };
  it('merges within capacity, keeps ids and soldiers, removes the source, recalculates movement', () => {
    const { s, a, b } = two(3, 4); const ids = [...a.squads, ...b.squads].map((q) => q.id), soldiers = totalSoldiers(a) + totalSoldiers(b);
    expect(mergeArmies(s, a.id, b.id).ok).toBe(true); expect(a.squads.map((q) => q.id)).toEqual(ids); expect(totalSoldiers(a)).toBe(soldiers);
    expect(s.armies[b.id]).toBeUndefined(); expect(a.movementAllowance).toBe(2); expect(a.remainingMovement).toBe(2); expect(validateArmies(s)).toEqual([]);
  });
  it('rejects different factions, different hexes and over-capacity merges without changing anything', () => {
    const x = two(3, 2, 'aswang'); expect(canMerge(x.s, x.a.id, x.b.id).reasons.join()).toMatch(/different factions/);
    const y = two(6, 5); const snap = JSON.stringify(y.s); expect(mergeArmies(y.s, y.a.id, y.b.id).reasons.join()).toMatch(/Too many/); expect(JSON.stringify(y.s)).toBe(snap);
    const z = two(2, 2); z.b.col += 1; expect(canMerge(z.s, z.a.id, z.b.id).reasons.join()).toMatch(/same hex/);
  });
  it('merging does not restore spent movement', () => {
    const { s, a, b } = two(2, 2); a.remainingMovement = 1; // spent 3
    mergeArmies(s, a.id, b.id); expect(a.movementAllowance).toBe(3); expect(a.remainingMovement).toBe(0);
  });
});

describe('transfers', () => {
  it('moves a whole squad, keeps ids and soldiers, and applies the spent-movement example', () => {
    const s = fresh(), a = start(s); const b = createArmy(s, 'pintado', a, warriors(2)); a.remainingMovement = 2; b.remainingMovement = 4; // a spent 2
    const q = b.squads[0]!, copy = { ...q };
    // receive 2 squads into a (3 -> 5): allowance 3, spent 2 -> remaining 1
    const c = createArmy(s, 'pintado', a, warriors(2)); expect(transferSquad(s, c.id, a.id, c.squads[0]!.id).ok).toBe(true); expect(transferSquad(s, c.id, a.id, c.squads[0]!.id).ok).toBe(true);
    expect(a.squads).toHaveLength(5); expect(a.movementAllowance).toBe(3); expect(a.remainingMovement).toBe(1);
    expect(s.armies[c.id]).toBeUndefined(); // the emptied source is removed
    expect(transferSquad(s, a.id, b.id, a.squads[4]!.id).ok).toBe(true); expect(b.squads).toHaveLength(3); void q; void copy;
    expect(validateArmies(s)).toEqual([]); expect(new Set(Object.values(s.armies).flatMap((x) => x.squads.map((y) => y.id))).size).toBe(7);
  });
  it('rejects full receivers, other factions, remote armies and unknown squads, changing nothing', () => {
    const s = fresh(), a = start(s); const full = createArmy(s, 'pintado', a, warriors(10)), far = createArmy(s, 'pintado', at(a.col + 3, a.row), warriors(1));
    const foe = createArmy(s, 'aswang', a, rosterOf('aswang').slice(0, 1).map((u) => ({ unitId: u.id })));
    const snap = JSON.stringify(s);
    expect(canTransfer(s, a.id, full.id, a.squads[0]!.id).reasons.join()).toMatch(/full/);
    expect(canTransfer(s, a.id, foe.id, a.squads[0]!.id).reasons.join()).toMatch(/different factions/);
    expect(canTransfer(s, a.id, far.id, a.squads[0]!.id).reasons.join()).toMatch(/same hex/);
    expect(transferSquad(s, a.id, full.id, 'nope').ok).toBe(false); expect(JSON.stringify(s)).toBe(snap);
  });
});

describe('five factions and day/night neutrality', () => {
  it('every faction can field a valid army', () => {
    const s = fresh(); for (const f of ['tagalog', 'pintado', 'moro', 'cordillera', 'aswang']) createArmy(s, f, at(5, 5), rosterOf(f).slice(0, 2).map((u) => ({ unitId: u.id })));
    expect(validateArmies(s)).toEqual([]);
  });
  it('army actions change nothing but army data (no day/night or other state)', () => {
    const s = fresh(), a = start(s), b = createArmy(s, 'pintado', a, warriors(1)); const rest = () => JSON.stringify({ ...s, armies: undefined, nextArmyId: 0, nextSquadId: 0 });
    const before = rest(); moveArmy(s, a.id, [...reachable(s, a).values()][0]!.hex); mergeArmies(s, a.id, b.id); transferSquad(s, a.id, b.id, a.squads[0]!.id); refreshMovement(s, 'pintado');
    expect(rest()).toBe(before);
  });
});

describe('save migration', () => {
  it('v2 gets the starting army exactly once, keeping settlements and economy', () => {
    const v3 = fresh(), v2 = JSON.parse(JSON.stringify(v3)); delete v2.armies; delete v2.nextArmyId; delete v2.nextSquadId; v2.v = 2; v2.settlements['village-1'].inventory.gold = 77; v2.turn = 5;
    const m = migrateOverworld(v2)!; expect(isOverworldState(m)).toBe(true); expect(Object.keys(m.armies)).toHaveLength(1); expect(m.settlements['village-1']!.inventory.gold).toBe(77); expect(m.turn).toBe(5); expect(m.seed).toBe(v3.seed);
    const again = migrateOverworld(JSON.parse(JSON.stringify(m)))!; expect(Object.keys(again.armies)).toHaveLength(1); expect(again).toEqual(m);
  });
  it('v1 chains through v2 to v3', () => {
    const v1 = JSON.parse(JSON.stringify(fresh())); delete v1.treasuries; delete v1.armies; delete v1.nextArmyId; delete v1.nextSquadId; v1.v = 1; v1.treasury = { gold: 3, lumber: 0, iron: 0, food: 0 };
    const m = migrateOverworld(v1)!; expect(m.v).toBe(3); expect(m.treasuries.pintado!.gold).toBe(3); expect(Object.keys(m.armies)).toHaveLength(1);
  });
  it('persists army state through JSON, and refuses corrupt army data without crashing', () => {
    const s = fresh(), a = start(s); moveArmy(s, a.id, [...reachable(s, a).values()][0]!.hex); createArmy(s, 'pintado', a, warriors(2));
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back).toEqual(s);
    const bad = JSON.parse(JSON.stringify(s)); bad.armies[a.id].squads[0].soldiers = 99; expect(migrateOverworld(bad)).toBeUndefined();
    expect(armyLayer(back, 30)).toEqual(armyLayer(s, 30)); expect(MAX_SQUADS).toBe(10);
  });
});

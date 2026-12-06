import { describe, expect, it } from 'vitest';
import { armiesAt, armyCardLines, moveCost, armyLayer, compositionOf, canMerge, canTransfer, createArmy, mergeArmies, moveArmy, movementAllowanceFor, pathTo, reachable, refreshMovement, totalSoldiers, transferSquad, validateArmies, MAX_SQUADS, maxSoldiers } from './armies';
import { rosterOf } from '../battle/defs';
import { hexDistance, MAP, neighboursOf, terrainAt, generateWorld } from './world';
import { advanceTurn } from './turns';
import { createOverworld, migrateOverworld, worldFor, isOverworldState, type OverworldState } from './state';
import { hexKey } from './hex';

const fresh = (): OverworldState => createOverworld(1);
const start = (s: OverworldState) => Object.values(s.armies)[0]!;
const warriors = (n: number, faction = 'pintado') => Array.from({ length: n }, () => ({ unitId: rosterOf(faction).find((u) => u.classId === 'melee')!.id }));
const at = (c: number, r: number) => ({ col: c, row: r });

describe('starting army', () => {
  it('is one army of three full Pintado Warrior squads in the starting village', () => {
    const s = fresh(), a = start(s);
    expect(Object.keys(s.armies)).toHaveLength(1); expect(a.faction).toBe('pintado'); expect(a.squads).toHaveLength(3);
    expect(a.squads.every((q) => q.unitId === 'pintado_warrior' && q.soldiers === 8)).toBe(true); expect(totalSoldiers(a)).toBe(24);
    expect([a.col, a.row]).toEqual([s.settlements['village-1']!.col, s.settlements['village-1']!.row]);
    expect(a.movementAllowance).toBe(3); expect(a.remainingMovement).toBe(3); expect(validateArmies(s)).toEqual([]);
  });
  it('the world army layer is derived from the state', () => {
    const s = fresh(), a = start(s), w = worldFor(s); expect(w.armies[a.row * w.cols + a.col]).toEqual([a.id]);
  });
});

describe('capacity and allowance', () => {
  it('allowance by squad count', () => { for (const [n, m] of [[1, 3], [3, 3], [5, 3], [6, 2], [8, 2], [9, 1], [10, 1]] as const) expect(movementAllowanceFor(n)).toBe(m); });
  it('1 and 10 squads are valid, 11 is not; depleted squads still count', () => {
    const s = fresh(); const one = createArmy(s, 'pintado', at(1, 1), warriors(1)), ten = createArmy(s, 'pintado', at(2, 2), warriors(10));
    expect(validateArmies(s)).toEqual([]); expect(one.squads).toHaveLength(1); expect(ten.movementAllowance).toBe(1);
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
  it('moves along adjacent hexes; the move is the army\'s one movement action (remaining movement is 0 afterwards)', () => {
    const s = fresh(), a = start(s), n = [...reachable(s, a).values()].find((x) => x.steps === 1)!.hex;
    expect(moveArmy(s, a.id, n).ok).toBe(true); expect(a.remainingMovement).toBe(0); expect([a.col, a.row]).toEqual([n.col, n.row]);
  });
  it('multi-hex moves, exact remaining movement, and no more', () => {
    const s = fresh(), a = start(s), r = reachable(s, a), far = [...r.values()].find((x) => x.steps === 3)!;
    expect(moveArmy(s, a.id, far.hex).ok).toBe(true); expect(a.remainingMovement).toBe(0);
    const again = neighboursOf(MAP, a).find((n) => reachable(s, { ...a, remainingMovement: 3 }, 3).has(hexKey(n)))!; const res = moveArmy(s, a.id, again); expect(res.ok).toBe(false); expect(res.reasons[0]).toMatch(/Too far/); // no second command adds distance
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
      if (inRange) expect(r.get(hexKey(d))!.steps).toBeGreaterThanOrEqual(hexDistance(a, d)); // terrain can only add cost
    }
  });
  it('water is never reachable and mountains cost one extra point (not for Aswang or Highland Clans)', () => {
    const s = fresh(), w = generateWorld(1), a = start(s); a.remainingMovement = 3; const r = reachable(s, a, 12);
    for (const x of r.values()) expect(terrainAt(w, x.hex)).not.toBe('river'); // no route through or into water
    expect([...r.values()].some((x) => terrainAt(w, x.hex) === 'mountains')).toBe(true);
    for (const x of r.values()) if (terrainAt(w, x.hex) === 'mountains') { expect(moveCost(s, 'pintado', x.hex)).toBe(2); expect(moveCost(s, 'cordillera', x.hex)).toBe(1); expect(moveCost(s, 'aswang', x.hex)).toBe(1); }
    const river = generateWorld(1).terrain.findIndex((t) => t === 'river'); expect(river).toBeGreaterThanOrEqual(0); expect(moveCost(s, 'pintado', { col: river % w.cols, row: Math.floor(river / w.cols) })).toBe(Infinity);
  });
  it('pathfinding is deterministic', () => {
    const p = (): string => { const s = fresh(), a = start(s), d = [...reachable(s, a).values()].find((x) => x.steps === 3)!.hex; const r = pathTo(s, a, d); return JSON.stringify(r); };
    expect(p()).toBe(p());
  });
  it('enemy-occupied destinations are refused with the encounter message and nothing changes; enemies also block the way', () => {
    const s = fresh(), a = start(s), n = neighboursOf(MAP, a)[0]!; const e = createArmy(s, 'aswang', n, rosterOf('aswang').slice(0, 1).map((u) => ({ unitId: u.id })));
    const before = JSON.stringify([a, e]), res = moveArmy(s, a.id, n); expect(res.ok).toBe(false); expect(res.reasons[0]).toMatch(/attack/i); expect(JSON.stringify([a, e])).toBe(before);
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
    moveArmy(s, a.id, [...reachable(s, a).values()][0]!.hex); expect(a.remainingMovement).toBeLessThan(3);
    refreshMovement(s, 'pintado'); expect(a.remainingMovement).toBeLessThan(3); // same turn: no second refresh
    advanceTurn(s); expect(a.remainingMovement).toBe(3); expect(ai.remainingMovement).toBe(0); // the Aswang were not refreshed by the player's END TURN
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
    const s = fresh(), a = start(s); const b = createArmy(s, 'pintado', a, warriors(2)); a.remainingMovement = 1; b.remainingMovement = 3; // a spent 2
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
    const m = migrateOverworld(v1)!; expect(m.v).toBe(4); expect(m.treasuries.pintado!.gold).toBe(3); expect(Object.keys(m.armies)).toHaveLength(1);
  });
  it('persists army state through JSON, and refuses corrupt army data without crashing', () => {
    const s = fresh(), a = start(s); moveArmy(s, a.id, [...reachable(s, a).values()][0]!.hex); createArmy(s, 'pintado', a, warriors(2));
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back).toEqual(s);
    const bad = JSON.parse(JSON.stringify(s)); bad.armies[a.id].squads[0].soldiers = 99; expect(migrateOverworld(bad)).toBeUndefined();
    expect(armyLayer(back, 30)).toEqual(armyLayer(s, 30)); expect(MAX_SQUADS).toBe(10);
  });
});

import { isEnemy } from './armies';
const FIVE = ['tagalog', 'pintado', 'moro', 'cordillera', 'aswang'];
const unitsOf = (f: string, n: number) => Array.from({ length: n }, () => ({ unitId: rosterOf(f)[0]!.id }));

describe('BV-52 (approved): enemy identification', () => {
  it('every faction other than the army\'s own is an enemy when diplomacy is the all-war legacy default (diplomacy.test.ts covers peace and treaties)', () => {
    const s = fresh(); const armies = FIVE.map((f, i) => createArmy(s, f, at(10 + i, 10), unitsOf(f, 1)));
    for (const a of armies) for (const b of armies) expect(isEnemy(s, a, b)).toBe(a.faction !== b.faction);
  });
  it('an army of any faction refuses to enter or cross any other faction\'s army, and may stack with its own', () => {
    for (const mover of FIVE) for (const foe of FIVE) {
      const s = fresh(), a = createArmy(s, mover, at(10, 10), unitsOf(mover, 1)), n = neighboursOf(MAP, a)[0]!; const b = createArmy(s, foe, n, unitsOf(foe, 1));
      const r = moveArmy(s, a.id, n); if (mover === foe) { expect(r.ok).toBe(true); expect(b.col).toBe(n.col); } else { expect(r.ok).toBe(false); expect(r.reasons[0]).toMatch(/attack/i); expect(a.col).toBe(10); }
    }
  });
});

describe('BV-52 (approved): merging', () => {
  const pair = (n1: number, spent1: number, n2: number, spent2: number, same = true) => {
    const s = fresh(), a = start(s); a.squads = warriors(n1).map((u, i) => ({ id: `a${i}`, unitId: u.unitId, soldiers: 8 })); a.movementAllowance = movementAllowanceFor(n1); a.remainingMovement = a.movementAllowance - spent1;
    const b = createArmy(s, 'pintado', same ? a : at(a.col + 2, a.row), warriors(n2)); b.movementAllowance = movementAllowanceFor(n2); b.remainingMovement = b.movementAllowance - spent2; return { s, a, b };
  };
  it('needs the same hex and the same faction', () => {
    const { s, a, b } = pair(2, 0, 2, 0); expect(canMerge(s, a.id, b.id).ok).toBe(true);
    const far = pair(2, 0, 2, 0, false); expect(canMerge(far.s, far.a.id, far.b.id).reasons.join()).toMatch(/same hex/); const snap = JSON.stringify(far.s); mergeArmies(far.s, far.a.id, far.b.id); expect(JSON.stringify(far.s)).toBe(snap);
    const foe = fresh(), x = start(foe), y = createArmy(foe, 'aswang', x, unitsOf('aswang', 1)); expect(canMerge(foe, x.id, y.id).reasons.join()).toMatch(/different factions/);
  });
  it('rejects more than 10 squads with an explanation', () => { const { s, a, b } = pair(6, 0, 5, 0); expect(canMerge(s, a.id, b.id).reasons.join()).toMatch(/Too many squads: 11 of 10/); });
  // merged spent = max(spent A, spent B); remaining = max(0, new allowance - merged spent)
  it.each([
    // [squads A, spent A, squads B, spent B, expected allowance, expected remaining]
    [3, 0, 2, 3, 3, 0], [3, 3, 2, 0, 3, 0], [2, 1, 2, 0, 3, 2], [2, 0, 2, 1, 3, 2], [1, 0, 1, 0, 3, 3], [5, 0, 4, 1, 1, 0], [6, 0, 3, 0, 1, 1], [3, 2, 4, 1, 2, 0], [4, 0, 3, 0, 2, 2], [2, 4, 2, 0, 3, 0], [1, 2, 1, 3, 3, 0],
  ])('merge A(%i squads, %i spent) + B(%i squads, %i spent) gives allowance %i and remaining %i', (n1, sp1, n2, sp2, allowance, remaining) => {
    const { s, a, b } = pair(n1, sp1, n2, sp2); expect(mergeArmies(s, a.id, b.id).ok).toBe(true);
    expect(a.movementAllowance).toBe(allowance); expect(a.remainingMovement).toBe(remaining); expect(remaining).toBe(Math.max(0, allowance - Math.max(sp1, sp2)));
  });
  it('never restores movement: the result is never more rested than the more tired army, and swapping survivor and source gives the same movement', () => {
    for (const [n1, sp1, n2, sp2] of [[2, 3, 2, 0], [3, 1, 1, 4], [1, 0, 3, 2]] as const) {
      const x = pair(n1, sp1, n2, sp2), y = pair(n2, sp2, n1, sp1); mergeArmies(x.s, x.a.id, x.b.id); mergeArmies(y.s, y.a.id, y.b.id);
      expect(x.a.remainingMovement).toBe(y.a.remainingMovement); expect(x.a.movementAllowance - x.a.remainingMovement).toBeGreaterThanOrEqual(Math.min(Math.max(sp1, sp2), x.a.movementAllowance));
    }
  });
  it('keeps one stable army id, every squad id and soldier count, and removes the source from the state and the world layer', () => {
    const { s, a, b } = pair(3, 0, 2, 1); a.squads[0]!.soldiers = 5; b.squads[1]!.soldiers = 2;
    const before = [...a.squads, ...b.squads].map((q) => ({ ...q })); expect(mergeArmies(s, a.id, b.id).ok).toBe(true);
    expect(a.squads.map((q) => ({ ...q }))).toEqual(before); expect(Object.keys(s.armies)).toEqual([a.id]); expect(worldFor(s).armies[a.row * 30 + a.col]).toEqual([a.id]);
  });
});

describe('BV-52 (approved): transferring the final squad', () => {
  it('moves the whole squad, removes the emptied source, keeps the receiver id and applies the spent-movement rule', () => {
    const s = fresh(), recv = start(s), src = createArmy(s, 'pintado', recv, warriors(1)); src.squads[0]!.soldiers = 3; const squad = { ...src.squads[0]! };
    recv.remainingMovement = 1; // spent 2 of 3; receiving one squad makes 4 squads: allowance 3, remaining 1
    const total = recv.squads.length + src.squads.length, ids = [...recv.squads, ...src.squads].map((q) => q.id), srcId = src.id, recvId = recv.id;
    expect(transferSquad(s, srcId, recvId, squad.id).ok).toBe(true);
    expect(s.armies[srcId]).toBeUndefined(); expect(s.armies[recvId]).toBe(recv); expect(recv.id).toBe(recvId);
    expect(recv.squads.find((q) => q.id === squad.id)).toEqual(squad); expect(recv.squads).toHaveLength(total); expect(recv.squads.map((q) => q.id).sort()).toEqual([...ids].sort());
    expect(recv.movementAllowance).toBe(3); expect(recv.remainingMovement).toBe(1); expect(validateArmies(s)).toEqual([]);
    expect(worldFor(s).armies[recv.row * 30 + recv.col]).toEqual([recvId]);
  });
  it('is refused, changing nothing, when the receiver is full, even for a last squad', () => {
    const s = fresh(), recv = createArmy(s, 'pintado', at(8, 8), warriors(10)), src = createArmy(s, 'pintado', at(8, 8), warriors(1)); const snap = JSON.stringify(s);
    expect(transferSquad(s, src.id, recv.id, src.squads[0]!.id).ok).toBe(false); expect(JSON.stringify(s)).toBe(snap);
  });
  it('never duplicates or loses a squad across a chain of transfers', () => {
    const s = fresh(), a = start(s), b = createArmy(s, 'pintado', a, warriors(2)), c = createArmy(s, 'pintado', a, warriors(1));
    const all = () => Object.values(s.armies).flatMap((x) => x.squads.map((q) => q.id)).sort(); const before = all();
    transferSquad(s, c.id, a.id, c.squads[0]!.id); transferSquad(s, b.id, a.id, b.squads[0]!.id); transferSquad(s, b.id, a.id, b.squads[0]!.id);
    expect(all()).toEqual(before); expect(Object.keys(s.armies)).toEqual([a.id]); expect(a.squads).toHaveLength(6);
  });
});

describe('BV-52 (approved): faction turns and day/night are future work; army actions touch only army data', () => {
  it('refreshing one faction never refreshes another, for every faction', () => {
    for (const f of FIVE) {
      const s = fresh(); const armies = FIVE.map((g, i) => { const a = createArmy(s, g, at(5 + i, 5), unitsOf(g, 1)); a.refreshedTurn = 0; a.remainingMovement = 0; return a; });
      refreshMovement(s, f); for (const a of armies) expect(a.remainingMovement).toBe(a.faction === f ? a.movementAllowance : 0);
    }
  });
  it('move, merge, transfer and refresh leave every non-army field of the campaign state exactly as it was', () => {
    const s = fresh(), a = start(s), b = createArmy(s, 'pintado', a, warriors(2)), c = createArmy(s, 'pintado', a, warriors(1));
    const rest = () => JSON.stringify({ ...s, armies: undefined, nextArmyId: 0, nextSquadId: 0 }), before = rest();
    transferSquad(s, c.id, b.id, c.squads[0]!.id); mergeArmies(s, a.id, b.id); moveArmy(s, a.id, [...reachable(s, a).values()][0]!.hex); refreshMovement(s, 'pintado'); refreshMovement(s, 'aswang');
    expect(rest()).toBe(before);
  });
});

describe('Army Panel composition grouping', () => {
  const mk = (sq: [string, number][]) => { const s = createOverworld(1); const a = createArmy(s, 'pintado', { col: 5, row: 5 }, sq.map(([unitId, soldiers]) => ({ unitId, soldiers }))); return { s, a }; };
  const inf = () => rosterOf('pintado').find((u) => u.classId === 'melee')!, arch = () => rosterOf('pintado').find((u) => u.classId === 'ranged')!;
  it('one squad of one unit type: one entry, no squad ids', () => {
    const { a } = mk([[inf().id, 8]]); const g = compositionOf(a); expect(g).toHaveLength(1); expect(g[0]).toMatchObject({ squads: 1, soldiers: 8, maxSoldiers: inf().troops });
    const text = armyCardLines(a).join('\n'); expect(text).toContain('1 squad,'); expect(text).not.toContain(a.squads[0]!.id);
  });
  it('several squads of one type are grouped into one entry with summed soldiers', () => {
    const { a } = mk([[inf().id, 8], [inf().id, 8], [inf().id, 8]]); expect(compositionOf(a)).toHaveLength(1); expect(compositionOf(a)[0]).toMatchObject({ squads: 3, soldiers: 24, maxSoldiers: 3 * inf().troops });
    expect(armyCardLines(a).filter((l) => l.includes(inf().name))).toHaveLength(1); expect(armyCardLines(a).join('\n')).toContain('Army summary: 3 / 10 squads    24 soldiers');
  });
  it('mixed unit types give one entry each; identities stay separate in the army', () => {
    const { a } = mk([[inf().id, 8], [arch().id, 4], [inf().id, 6]]); const g = compositionOf(a); expect(g.map((x) => [x.unitId, x.squads, x.soldiers])).toEqual([[inf().id, 2, 14], [arch().id, 1, 4]]);
    expect(a.squads).toHaveLength(3); expect(new Set(a.squads.map((q) => q.id)).size).toBe(3); // squads are not merged
  });
  it('a full 10-squad army shows 10 / 10 and keeps every squad id', () => {
    const { a } = mk(Array.from({ length: 10 }, () => [inf().id, 8] as [string, number])); expect(compositionOf(a)[0]).toMatchObject({ squads: 10, soldiers: 80 }); expect(armyCardLines(a).join('\n')).toContain('10 / 10 squads'); expect(new Set(a.squads.map((q) => q.id)).size).toBe(10);
  });
  it('Transfer still moves the chosen individual squad', () => {
    const s = createOverworld(1), a = createArmy(s, 'pintado', { col: 5, row: 5 }, [{ unitId: inf().id, soldiers: 8 }, { unitId: inf().id, soldiers: 5 }]), b = createArmy(s, 'pintado', { col: 5, row: 5 }, [{ unitId: inf().id, soldiers: 2 }]);
    const pick = a.squads[1]!; expect(transferSquad(s, a.id, b.id, pick.id).ok).toBe(true); expect(b.squads.map((q) => q.id)).toContain(pick.id); expect(b.squads.find((q) => q.id === pick.id)!.soldiers).toBe(5); expect(a.squads).toHaveLength(1);
  });
});

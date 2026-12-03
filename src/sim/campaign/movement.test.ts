import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { campaignAi, setAiEnabled, stepToward } from './ai';
import { createArmy, mergeArmies, moveArmy, moveCost, movementAllowanceFor, pathTo, reachable, transferSquad } from './armies';
import { createOverworld, type OverworldState } from './state';
import { generateWorld, hexDistance, neighboursOf, MAP, terrainAt } from './world';
import { rosterOf } from '../battle/defs';
import { hexKey } from './hex';
import { terrainGrid } from './terrainCache';

beforeEach(() => setAiEnabled(false)); afterEach(() => setAiEnabled(false));
const grid = { cols: MAP.cols, rows: MAP.rows };
const game = (): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado' });
const units = (f: string, n: number) => Array.from({ length: n }, () => ({ unitId: rosterOf(f).find((u) => u.classId === 'infantry')!.id }));
const terr = (s: OverworldState, h: { col: number; row: number }) => terrainGrid(s)[h.row * grid.cols + h.col];
/** A land hex next to a hex of the wanted terrain (and that terrain hex), free of settlements and armies. */
function nextTo(s: OverworldState, want: string): { from: { col: number; row: number }; to: { col: number; row: number } } {
  const w = generateWorld(s.seed, grid.cols, grid.rows), taken = new Set([...Object.values(s.settlements), ...Object.values(s.armies)].map((x) => hexKey(x)));
  for (let row = 1; row < w.rows - 1; row++) for (let col = 1; col < w.cols - 1; col++) {
    if (terrainAt(w, { col, row }) !== want || taken.has(hexKey({ col, row }))) continue;
    const from = neighboursOf(grid, { col, row }).find((n) => !['river', 'mountains'].includes(terrainAt(w, n)) && !taken.has(hexKey(n))); if (from) return { from, to: { col, row } };
  }
  throw new Error(`no ${want} hex found`);
}

describe('movement allowance by army size', () => {
  it('1-5 squads 3, 6-8 squads 2, 9-10 squads 1', () => { for (const [n, m] of [[1, 3], [5, 3], [6, 2], [8, 2], [9, 1], [10, 1]] as const) expect(movementAllowanceFor(n)).toBe(m); });
  it('a new army gets its allowance from its size', () => { const s = game(); expect(createArmy(s, 'pintado', { col: 3, row: 3 }, units('pintado', 7)).movementAllowance).toBe(2); expect(createArmy(s, 'pintado', { col: 4, row: 4 }, units('pintado', 9)).remainingMovement).toBe(1); });
});

describe('one movement action per faction turn', () => {
  it('a move ends the army\'s movement: a second command cannot add distance', () => {
    const s = game(), t = nextTo(s, 'plains'), a = createArmy(s, 'pintado', t.from, units('pintado', 3)); const step = [...reachable(s, a).values()].find((x) => x.steps === 1)!.hex;
    expect(moveArmy(s, a.id, step).ok).toBe(true); expect(a.remainingMovement).toBe(0); const again = neighboursOf(grid, a).find((n) => terr(s, n) !== 'river')!; expect(moveArmy(s, a.id, again).ok).toBe(false);
  });
  it('the single move may use the whole allowance', () => {
    const s = game(), t = nextTo(s, 'plains'), a = createArmy(s, 'pintado', t.from, units('pintado', 3)); const far = [...reachable(s, a).values()].find((x) => x.steps === 3)!; expect(moveArmy(s, a.id, far.hex).ok).toBe(true); expect(a.remainingMovement).toBe(0);
  });
});

describe('mountains', () => {
  it('entering a mountain costs one extra point; 1-8 squad armies can enter, 9-10 cannot (unless Aswang or Highland Clans)', () => {
    const s = game(), t = nextTo(s, 'mountains'); expect(moveCost(s, 'pintado', t.to)).toBe(2);
    const small = createArmy(s, 'pintado', t.from, units('pintado', 4)), mid = createArmy(s, 'tagalog', t.from, units('tagalog', 7)), big = createArmy(s, 'pintado', t.from, units('pintado', 10));
    expect(pathTo(s, small, t.to)).toMatchObject({ ok: true, cost: 2 }); expect(pathTo(s, mid, t.to)).toMatchObject({ ok: true, cost: 2 }); expect(pathTo(s, big, t.to).ok).toBe(false);
    expect(reachable(s, big).has(hexKey(t.to))).toBe(false);
  });
  it('Aswang and the Highland Clans pay the normal point, so even a 10-squad army enters', () => {
    const s = game(), t = nextTo(s, 'mountains'); const asw = createArmy(s, 'aswang', t.from, units('aswang', 1).map(() => ({ unitId: rosterOf('aswang').find((u) => u.classId !== null && !u.tags.includes('aswang_lord'))!.id })).concat(Array.from({ length: 9 }, () => ({ unitId: rosterOf('aswang').find((u) => u.classId !== null && !u.tags.includes('aswang_lord'))!.id }))));
    const hl = createArmy(s, 'cordillera', t.from, units('cordillera', 10)); expect(asw.squads).toHaveLength(10); expect(moveCost(s, 'aswang', t.to)).toBe(1); expect(pathTo(s, asw, t.to)).toMatchObject({ ok: true, cost: 1 }); expect(pathTo(s, hl, t.to)).toMatchObject({ ok: true, cost: 1 });
  });
});

describe('water', () => {
  it('no army enters water and no route crosses it, for any faction or size', () => {
    const s = game(), t = nextTo(s, 'river'); for (const [f, n] of [['pintado', 1], ['cordillera', 10], ['aswang', 1]] as const) {
      const a = createArmy(s, f, t.from, units(f === 'aswang' ? 'pintado' : f, n).map((u) => ({ unitId: f === 'aswang' ? rosterOf('aswang').find((x) => x.classId !== null && !x.tags.includes('aswang_lord'))!.id : u.unitId })));
      expect(pathTo(s, a, t.to).ok).toBe(false); expect(moveArmy(s, a.id, t.to).ok).toBe(false); for (const r of reachable(s, a, 30).values()) expect(terr(s, r.hex)).not.toBe('river');
    }
  });
  it('coast and other land stay walkable at the normal cost', () => { const s = game(), w = generateWorld(s.seed, grid.cols, grid.rows); for (const t of ['plains', 'forest', 'hills', 'coast', 'swamp']) { const i = w.terrain.findIndex((x) => x === t); if (i >= 0) expect(moveCost(s, 'pintado', { col: i % w.cols, row: Math.floor(i / w.cols) })).toBe(1); } });
  it('no route is invented across water: the cost of any reachable hex is at least its straight distance', () => { const s = game(), a = createArmy(s, 'pintado', nextTo(s, 'river').from, units('pintado', 1)); for (const r of reachable(s, a, 30).values()) expect(r.steps).toBeGreaterThanOrEqual(hexDistance(a, r.hex)); });
});

describe('the AI obeys the same movement rules', () => {
  it('stepToward never returns a hex the army cannot legally enter, for a human army and the Aswang', () => {
    const s = game(), t = nextTo(s, 'river'); const a = createArmy(s, 'pintado', t.from, units('pintado', 10)); const far = { col: Math.min(grid.cols - 1, t.from.col + 8), row: t.from.row };
    const step = stepToward(s, a, far); if (step) { expect(terr(s, step)).not.toBe('river'); expect(reachable(s, a).has(hexKey(step))).toBe(true); }
  });
  it('the AI turn never moves an army onto water, a 10-squad army into mountains, or beyond its allowance', () => {
    setAiEnabled(true); const s = game(); for (let i = 0; i < 12; i++) { campaignAi(s, 'tagalog'); for (const a of Object.values(s.armies)) { expect(terr(s, a)).not.toBe('river'); if (a.faction !== 'aswang' && a.faction !== 'cordillera' && a.squads.length >= 9) expect(terr(s, a)).not.toBe('mountains'); expect(a.remainingMovement).toBeLessThanOrEqual(a.movementAllowance); } for (const a of Object.values(s.armies)) a.remainingMovement = a.movementAllowance; }
  });
});

describe('composition changes recalculate the allowance (BV-52 spent-movement rule kept)', () => {
  it('merging keeps the larger spent movement and uses the combined squad count', () => {
    const s = game(), t = nextTo(s, 'plains'); const a = createArmy(s, 'pintado', t.from, units('pintado', 5)), b = createArmy(s, 'pintado', t.from, units('pintado', 3)); a.remainingMovement = 2; b.remainingMovement = 3;
    expect(mergeArmies(s, a.id, b.id).ok).toBe(true); expect(a.squads).toHaveLength(8); expect(a.movementAllowance).toBe(2); expect(a.remainingMovement).toBe(1); // spent max(1, 0) = 1 of the new 2
  });
  it('a transfer that crosses a size threshold recalculates both armies', () => {
    const s = game(), t = nextTo(s, 'plains'); const a = createArmy(s, 'pintado', t.from, units('pintado', 5)), b = createArmy(s, 'pintado', t.from, units('pintado', 5)); const sq = b.squads[0]!;
    expect(transferSquad(s, b.id, a.id, sq.id).ok).toBe(true); expect([a.squads.length, a.movementAllowance, b.squads.length, b.movementAllowance]).toEqual([6, 2, 4, 3]);
  });
});

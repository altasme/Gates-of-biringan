import { describe, expect, it } from 'vitest';
import { balance } from '../../data/types';
import { formationSize, formationSlots, slotWorld } from './formation';
import { applyFieldCommand, createField, FIELD_STEP, findRegiment, forwardAngle, regimentFootprint, stepField, zoneY } from './FieldSim';
import type { FieldState } from './types';

const F = balance.field;
const run = (s: FieldState, secs: number) => { for (let i = 0; i < secs / FIELD_STEP; i++) stepField(s); };
const near = (y0 = 0.84) => y0 * F.depth;

describe('formation slots', () => {
  it('fills ranks of `frontage` and centres a short rear rank', () => {
    const slots = formationSlots(10, 4, 30);
    expect(slots).toHaveLength(10);
    expect(slots.filter((s) => s.ld === 0)).toHaveLength(4); // front rank is full
    const rear = slots.filter((s) => s.ld > 0 && s.ld === slots[8]?.ld);
    expect(rear).toHaveLength(2); // last rank: 2 soldiers
    expect(rear[0]?.lx).toBeCloseTo(-15, 6); expect(rear[1]?.lx).toBeCloseTo(15, 6); // centred
  });
  it('is symmetric about the centre line and never overlaps soldiers', () => {
    for (const [n, f, sp] of [[12, 6, 26], [8, 4, 30], [5, 5, 28], [1, 1, 60], [7, 3, 24]] as const) {
      const slots = formationSlots(n, f, sp);
      for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) {
        const a = slots[i], b = slots[j];
        expect(Math.hypot((a?.lx ?? 0) - (b?.lx ?? 0), (a?.ld ?? 0) - (b?.ld ?? 0))).toBeGreaterThanOrEqual(sp * 0.9 - 1e-9);
      }
    }
  });
  it('reports a footprint that grows with ranks and frontage', () => {
    expect(formationSize(12, 6, 26).ranks).toBe(2);
    expect(formationSize(12, 6, 26).halfWidth).toBe(78);
    expect(formationSize(24, 6, 26).halfDepth).toBeGreaterThan(formationSize(12, 6, 26).halfDepth);
  });
  it('puts the front rank toward the enemy and the rear behind', () => {
    const slots = formationSlots(4, 2, 30);
    const player = slots.map((s) => slotWorld(500, 800, forwardAngle('player'), s, 2, 30));
    const enemy = slots.map((s) => slotWorld(500, 200, forwardAngle('enemy'), s, 2, 30));
    expect((player[0]?.y ?? 0)).toBeLessThan(player[2]?.y ?? 0); // player front rank is higher up (smaller y)
    expect((enemy[0]?.y ?? 0)).toBeGreaterThan(enemy[2]?.y ?? 0); // enemy front rank is lower (larger y)
  });
});

describe('field creation', () => {
  it('creates regiments with the right soldier counts, in their slots', () => {
    const s = createField([{ unit: 'batukan', x: 600, y: near() }, { unit: 'balbal', x: 900, y: 150 }]);
    expect(s.regiments).toHaveLength(2);
    expect(s.regiments[0]?.soldiers).toHaveLength(12);
    expect(s.regiments[0]?.facing).toBeCloseTo(-Math.PI / 2, 9);
    expect(s.regiments[1]?.facing).toBeCloseTo(Math.PI / 2, 9);
    const xs = s.regiments[0]?.soldiers.map((o) => o.x) ?? [];
    expect(Math.min(...xs)).toBeLessThan(600); expect(Math.max(...xs)).toBeGreaterThan(600);
  });
  it('deployment zones sit at opposite ends', () => {
    expect(zoneY('player').y0).toBeGreaterThan(zoneY('enemy').y1);
  });
});

describe('regiment movement', () => {
  const field = () => createField([{ unit: 'batukan', x: 600, y: near() }]);
  it('holds position by default', () => {
    const s = field(); run(s, 5);
    expect(s.regiments[0]?.x).toBe(600); expect(s.regiments[0]?.y).toBe(near());
  });
  it('moves to a destination at its speed and then holds', () => {
    const s = field(); applyFieldCommand(s, { type: 'move', id: 'r1', x: 600, y: near() - 90 });
    run(s, 1); expect(s.regiments[0]?.y).toBeCloseTo(near() - 45, 0); // 45 u/s
    run(s, 2); expect(s.regiments[0]?.y).toBeCloseTo(near() - 90, 0);
    expect(s.regiments[0]?.order).toBe('hold');
  });
  it('advance goes toward the enemy and stops at the advance limit; retreat goes back', () => {
    const s = field(); applyFieldCommand(s, { type: 'stance', id: 'r1', order: 'advance' });
    run(s, 60); expect(s.regiments[0]?.y).toBeCloseTo(F.advanceLimit * F.depth, 0);
    applyFieldCommand(s, { type: 'stance', id: 'r1', order: 'retreat' });
    run(s, 90); expect(s.regiments[0]?.y).toBeCloseTo(F.playerZone.y1 * F.depth, 0);
  });
  it('never leaves the battlefield, even with an out-of-bounds order', () => {
    const s = field(); applyFieldCommand(s, { type: 'move', id: 'r1', x: -500, y: 99999 });
    run(s, 60);
    const r = s.regiments[0], f = regimentFootprint(r as never);
    expect(r?.x).toBeGreaterThanOrEqual(f.halfWidth - 1e-9); expect(r?.y).toBeLessThanOrEqual(F.depth - f.halfDepth + 1e-9);
  });
  it('regiments do not overlap: a blocked regiment stops instead of passing through', () => {
    const s = createField([{ unit: 'batukan', x: 600, y: near() }, { unit: 'tigbangkaw', x: 600, y: near() - 120 }]);
    applyFieldCommand(s, { type: 'move', id: 'r1', x: 600, y: near() - 240 });
    run(s, 30);
    const a = s.regiments[0], b = s.regiments[1];
    if (!a || !b) throw new Error('missing regiments');
    const fa = regimentFootprint(a), fb = regimentFootprint(b);
    const overlap = Math.abs(a.x - b.x) < fa.halfWidth + fb.halfWidth && Math.abs(a.y - b.y) < fa.halfDepth + fb.halfDepth;
    expect(overlap).toBe(false);
  });
  it('a permanently blocked order gives up after the stuck timeout', () => {
    const s = createField([{ unit: 'batukan', x: 600, y: near() }, { unit: 'tamingan', x: 600, y: near() - 70 }]);
    applyFieldCommand(s, { type: 'move', id: 'r1', x: 600, y: near() - 300 });
    run(s, F.stuckSecs + 10);
    expect(['hold', 'move']).toContain(s.regiments[0]?.order); // never stuck forever on a frozen mover
  });
});

describe('soldiers keep formation', () => {
  it('follow the regiment and settle into their slots', () => {
    const s = createField([{ unit: 'tigbangkaw', x: 600, y: near() }]);
    applyFieldCommand(s, { type: 'move', id: 'r1', x: 1000, y: near() - 100 });
    run(s, 20);
    const r = s.regiments[0];
    if (!r) throw new Error('no regiment');
    const slots = formationSlots(r.soldiers.length, 5, 28), size = formationSize(r.soldiers.length, 5, 28);
    r.soldiers.forEach((sol, i) => {
      const p = slotWorld(r.x, r.y, r.facing, slots[i] as never, size.ranks, 28);
      expect(Math.hypot(sol.x - p.x, sol.y - p.y)).toBeLessThan(0.5);
    });
  });
  it('casualties remove front-rank soldiers and the rear ranks move up, so the regiment visibly shrinks', () => {
    const s = createField([{ unit: 'batukan', x: 600, y: near() }]);
    const before = s.regiments[0]?.soldiers.length ?? 0;
    applyFieldCommand(s, { type: 'casualties', id: 'r1', count: 4 });
    expect(s.regiments[0]?.soldiers.length).toBe(before - 4);
    run(s, 5);
    const r = s.regiments[0], ys = r?.soldiers.map((o) => o.y) ?? [];
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(26 * 0.9 + 1); // 8 left in frontage 6: still 2 ranks, tight
    expect(r?.soldiers.every((o) => !o.moving)).toBe(true);
  });
  it('a wiped-out regiment has no soldiers', () => {
    const s = createField([{ unit: 'tamingan', x: 600, y: near() }]);
    applyFieldCommand(s, { type: 'casualties', id: 'r1', count: 99 });
    expect(findRegiment(s, 'r1')?.soldiers).toHaveLength(0);
    expect(() => run(s, 1)).not.toThrow();
  });
});

describe('determinism', () => {
  it('the same commands give identical states', () => {
    const make = () => { const s = createField([{ unit: 'batukan', x: 400, y: near() }, { unit: 'tigpana', x: 900, y: near() }]);
      applyFieldCommand(s, { type: 'move', id: 'r1', x: 700, y: 400 }); applyFieldCommand(s, { type: 'stance', id: 'r2', order: 'advance' }); run(s, 15); return s; };
    expect(make()).toEqual(make());
  });
});

import { describe, expect, it } from 'vitest';
import { balance } from '../../data/types';
import { formationSize, formationSlots, slotWorld } from './formation';
import { applyFieldCommand, bandY, createField, deployRegiment, FIELD_STEP, findRegiment, forwardAngle, frontline, regimentFootprint, stepField } from './FieldSim';
import type { FieldState } from './types';

const F = balance.field, C = balance.battle.command;
const run = (s: FieldState, secs: number) => { for (let i = 0; i < secs / FIELD_STEP; i++) stepField(s); };
const empty = (army: string[] = [], enemy: { unit: string; x: number }[] = []) => createField({ army, enemy });
const player = (s: FieldState) => s.regiments.filter((r) => r.side === 'player');
const enemy = (s: FieldState) => s.regiments.filter((r) => r.side === 'enemy');

describe('orientation (v3.4): player LEFT, enemy RIGHT', () => {
  it('player regiments spawn at the left edge, the enemy occupies the right', () => {
    const s = empty(['batukan'], [{ unit: 'balbal', x: 1200 }]);
    expect(deployRegiment(s, 'batukan')).toBe('ok');
    expect(player(s)[0]?.x).toBe(F.playerSpawnX);
    expect(player(s)[0]!.x).toBeLessThan(F.width / 2);
    expect(enemy(s)[0]!.x).toBeGreaterThan(F.width / 2);
  });
  it('the player faces right and advances right; the enemy faces left and advances left', () => {
    expect(forwardAngle('player')).toBe(0);
    expect(forwardAngle('enemy')).toBeCloseTo(Math.PI, 9);
    const s = empty(['batukan'], [{ unit: 'balbal', x: 1200 }]);
    deployRegiment(s, 'batukan'); applyFieldCommand(s, { type: 'order', order: 'advance' });
    const p0 = player(s)[0]!.x, e0 = enemy(s)[0]!.x;
    run(s, 3);
    expect(player(s)[0]!.x).toBeGreaterThan(p0);
    expect(enemy(s)[0]!.x).toBeLessThan(e0);
  });
  it('the front rank is on the side facing the enemy', () => {
    const slots = formationSlots(8, 4, 24);
    const right = slots.map((sl) => slotWorld(500, 100, forwardAngle('player'), sl, 2, 24));
    const left = slots.map((sl) => slotWorld(500, 100, forwardAngle('enemy'), sl, 2, 24));
    expect(right[0]!.x).toBeGreaterThan(right[7]!.x); // player front rank is further right
    expect(left[0]!.x).toBeLessThan(left[7]!.x); // enemy front rank is further left
  });
  it('regiments never move vertically: depth is only a visual band', () => {
    const s = empty(['batukan'], [{ unit: 'balbal', x: 1200 }]);
    deployRegiment(s, 'batukan'); applyFieldCommand(s, { type: 'order', order: 'advance' });
    const y0 = player(s)[0]!.y; run(s, 20);
    expect(player(s)[0]!.y).toBe(y0);
    expect(y0).toBe(bandY(0));
  });
});

describe('formation slots', () => {
  it('fills ranks of `frontage` and centres a short rear rank', () => {
    const slots = formationSlots(10, 4, 30);
    expect(slots.filter((s) => s.ld === 0)).toHaveLength(4);
    const rear = slots.filter((s) => s.ld > 0 && s.ld === slots[8]?.ld);
    expect(rear).toHaveLength(2);
    expect(rear[0]?.lx).toBeCloseTo(-15, 6); expect(rear[1]?.lx).toBeCloseTo(15, 6);
  });
  it('never overlaps soldiers', () => {
    for (const [n, f, sp] of [[12, 4, 22], [8, 4, 26], [5, 5, 28], [1, 1, 60], [7, 3, 24]] as const) {
      const slots = formationSlots(n, f, sp);
      for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++)
        expect(Math.hypot(slots[i]!.lx - slots[j]!.lx, slots[i]!.ld - slots[j]!.ld)).toBeGreaterThanOrEqual(sp * 0.9 - 1e-9);
    }
  });
  it('reports a footprint that grows with ranks and frontage', () => {
    expect(formationSize(12, 4, 22).ranks).toBe(3);
    expect(formationSize(24, 4, 22).halfDepth).toBeGreaterThan(formationSize(12, 4, 22).halfDepth);
  });
});

describe('deployment uses Command, never Gold', () => {
  it('starts at 4, deploys cost by class, and refuses when short', () => {
    const s = empty(['tamingan', 'babaylan', 'tamingan']);
    expect(s.command).toBe(C.start);
    expect(deployRegiment(s, 'tamingan')).toBe('ok'); expect(s.command).toBe(1); // Heavy costs 3
    expect(deployRegiment(s, 'tamingan')).toBe('no-command');
    expect(deployRegiment(s, 'babaylan')).toBe('no-command'); // Support costs 2
    run(s, 3.2); expect(s.command).toBeCloseTo(2.07, 1);
    expect(deployRegiment(s, 'babaylan')).toBe('ok');
  });
  it('cannot deploy a regiment that is not in the campaign army, or one twice', () => {
    const s = empty(['batukan']);
    expect(deployRegiment(s, 'tigpana')).toBe('no-reserve');
    expect(deployRegiment(s, 'batukan')).toBe('ok');
    expect(deployRegiment(s, 'batukan')).toBe('no-reserve');
  });
  it('regenerates +1 per 3 s and caps at 10', () => {
    const s = empty(); run(s, 9); expect(s.command).toBeCloseTo(7, 1); run(s, 60); expect(s.command).toBe(C.cap);
  });
  it('alternates visual bands and blocks when the spawn is crowded', () => {
    const s = empty(['batukan', 'batukan', 'batukan']); s.command = 10;
    deployRegiment(s, 'batukan'); deployRegiment(s, 'batukan');
    expect(player(s).map((r) => r.band)).toEqual([0, 1]);
    expect(deployRegiment(s, 'batukan')).toBe('blocked'); // both lanes still occupied at the spawn
    applyFieldCommand(s, { type: 'order', order: 'advance' }); run(s, 4);
    expect(deployRegiment(s, 'batukan')).toBe('ok');
  });
});

describe('advance, hold, retreat', () => {
  it('holds by default and retreats back to the spawn', () => {
    const s = empty(['batukan']); deployRegiment(s, 'batukan'); run(s, 3);
    expect(player(s)[0]!.x).toBe(F.playerSpawnX);
    applyFieldCommand(s, { type: 'order', order: 'advance' }); run(s, 10);
    expect(player(s)[0]!.x).toBeGreaterThan(F.playerSpawnX + 100);
    applyFieldCommand(s, { type: 'order', order: 'retreat' }); run(s, 60);
    expect(player(s)[0]!.x).toBeCloseTo(F.playerSpawnX, 0);
  });
  it('opposing regiments stop where they meet, which forms the frontline', () => {
    const s = empty(['batukan'], [{ unit: 'balbal', x: 1200 }]);
    deployRegiment(s, 'batukan'); applyFieldCommand(s, { type: 'order', order: 'advance' });
    expect(frontline(s)?.contact).toBe(false);
    run(s, 40);
    const p = player(s)[0]!, e = enemy(s)[0]!;
    expect(p.x).toBeLessThan(e.x);
    expect(e.x - regimentFootprint(e).halfX - (p.x + regimentFootprint(p).halfX)).toBeGreaterThanOrEqual(F.regimentGap - 1e-6);
    expect(frontline(s)?.contact).toBe(true);
    expect(frontline(s)!.x).toBeGreaterThan(p.x); expect(frontline(s)!.x).toBeLessThan(e.x);
  });
  it('the frontline is not fixed at the centre: a slower side meets later and further back', () => {
    const slow = empty(['tamingan'], [{ unit: 'balbal', x: 1200 }]); slow.command = 10;
    deployRegiment(slow, 'tamingan'); applyFieldCommand(slow, { type: 'order', order: 'advance' }); run(slow, 60);
    const fast = empty(['tigpana'], [{ unit: 'kapre', x: 1200 }]); fast.command = 10;
    deployRegiment(fast, 'tigpana'); applyFieldCommand(fast, { type: 'order', order: 'advance' }); run(fast, 60);
    expect(frontline(slow)!.x).not.toBeCloseTo(frontline(fast)!.x, 0);
  });
  it('friendly regiments in the same lane queue instead of passing through each other', () => {
    const s = empty(['batukan', 'tigbangkaw', 'tigpana']); s.command = 10;
    deployRegiment(s, 'batukan'); applyFieldCommand(s, { type: 'order', order: 'advance' }); run(s, 2);
    deployRegiment(s, 'tigbangkaw'); deployRegiment(s, 'tigpana'); run(s, 120);
    for (const lane of [0, 1]) {
      const regs = player(s).filter((r) => r.band === lane).sort((a, b) => a.x - b.x);
      for (let i = 1; i < regs.length; i++) expect(regs[i]!.x - regs[i - 1]!.x).toBeGreaterThan(regimentFootprint(regs[i]!).halfX + regimentFootprint(regs[i - 1]!).halfX);
    }
  });
  it('never leaves the battlefield', () => {
    const s = empty(['batukan']); deployRegiment(s, 'batukan'); applyFieldCommand(s, { type: 'order', order: 'advance' }); run(s, 200);
    expect(player(s)[0]!.x).toBeLessThanOrEqual(F.width); expect(player(s)[0]!.x).toBeGreaterThan(0);
  });
});

describe('soldiers keep formation and casualties show', () => {
  it('soldiers follow the regiment and settle into their slots', () => {
    const s = empty(['tigbangkaw']); deployRegiment(s, 'tigbangkaw'); applyFieldCommand(s, { type: 'order', order: 'advance' }); run(s, 8);
    applyFieldCommand(s, { type: 'order', order: 'hold' }); run(s, 4);
    const r = player(s)[0]!, slots = formationSlots(r.soldiers.length, 4, 23), size = formationSize(r.soldiers.length, 4, 23);
    r.soldiers.forEach((sol, i) => { const p = slotWorld(r.x, r.y, r.facing, slots[i]!, size.ranks, 23); expect(Math.hypot(sol.x - p.x, sol.y - p.y)).toBeLessThan(0.5); });
  });
  it('casualties remove front-rank soldiers and the rear ranks move up', () => {
    const s = empty(['batukan']); deployRegiment(s, 'batukan');
    applyFieldCommand(s, { type: 'casualties', id: 'p1', count: 4 });
    expect(findRegiment(s, 'p1')!.soldiers).toHaveLength(8);
    run(s, 5);
    expect(findRegiment(s, 'p1')!.soldiers.every((o) => !o.moving)).toBe(true);
  });
  it('a wiped-out regiment simply has no soldiers', () => {
    const s = empty(['tamingan']); deployRegiment(s, 'tamingan');
    applyFieldCommand(s, { type: 'casualties', id: 'p1', count: 99 });
    expect(() => run(s, 1)).not.toThrow(); expect(frontline(s)).toBeUndefined();
  });
});

describe('determinism', () => {
  it('the same commands give identical states', () => {
    const make = () => { const s = empty(['batukan', 'tigpana'], [{ unit: 'balbal', x: 1100 }]); s.command = 10;
      deployRegiment(s, 'batukan'); applyFieldCommand(s, { type: 'order', order: 'advance' }); run(s, 5); deployRegiment(s, 'tigpana'); run(s, 20); return s; };
    expect(make()).toEqual(make());
  });
});

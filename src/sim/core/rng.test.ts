import { describe, expect, it } from 'vitest';
import { createRng } from './rng';

describe('rng', () => {
  it('same seed gives the same sequence', () => {
    const a = createRng(48213), b = createRng(48213);
    expect(Array.from({ length: 50 }, () => a.next())).toEqual(Array.from({ length: 50 }, () => b.next()));
  });
  it('different seeds differ', () => {
    expect(createRng(1).next()).not.toBe(createRng(2).next());
  });
  it('next is in [0,1) and roughly uniform', () => {
    const r = createRng(7);
    let sum = 0;
    for (let i = 0; i < 10000; i++) { const v = r.next(); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); sum += v; }
    expect(sum / 10000).toBeGreaterThan(0.48);
    expect(sum / 10000).toBeLessThan(0.52);
  });
  it('int stays inclusive within bounds', () => {
    const r = createRng(3); const seen = new Set<number>();
    for (let i = 0; i < 500; i++) seen.add(r.int(2, 5));
    expect([...seen].sort()).toEqual([2, 3, 4, 5]);
  });
  it('state can be saved and resumed', () => {
    const a = createRng(99); a.next(); a.next();
    const b = createRng(99, a.getState());
    expect(b.next()).toBe(a.next());
  });
  it('pick throws on empty', () => { expect(() => createRng(1).pick([])).toThrow(); });
});

import { describe, expect, it } from 'vitest';
import { hash01 } from './hash';

describe('hash01', () => {
  it('is deterministic and inside [0, 1)', () => {
    expect(hash01('p1s3')).toBe(hash01('p1s3'));
    for (let i = 0; i < 500; i++) { const v = hash01(`e${i}s${i * 7}`); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
  });
  it('spreads nearby ids across the range', () => {
    const vs = Array.from({ length: 300 }, (_, i) => hash01(`r1s${i}`));
    expect(Math.min(...vs)).toBeLessThan(0.1); expect(Math.max(...vs)).toBeGreaterThan(0.9);
    expect(vs.reduce((a, b) => a + b, 0) / vs.length).toBeGreaterThan(0.4);
  });
});

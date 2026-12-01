import { describe, expect, it } from 'vitest';
import { makeProjection } from './projection';

const P = makeProjection({ worldWidth: 1800, worldDepth: 1000, screenWidth: 1280, top: 120, bottom: 640 });

describe('projection', () => {
  it('maps the near edge wider than the far edge, near lower on screen', () => {
    const farL = P.project(0, 0), farR = P.project(1800, 0), nearL = P.project(0, 1000), nearR = P.project(1800, 1000);
    expect(farR.sx - farL.sx).toBeLessThan(nearR.sx - nearL.sx);
    expect(nearL.sy).toBeGreaterThan(farL.sy);
    expect(farL.scale).toBeLessThan(nearL.scale);
    expect(nearL.scale).toBe(1);
  });
  it('centres the field on the screen', () => {
    expect(P.project(900, 500).sx).toBeCloseTo(640, 6);
  });
  it('unproject inverts project', () => {
    for (const [x, y] of [[0, 0], [900, 500], [1800, 1000], [321, 777], [1500, 120]] as const) {
      const p = P.project(x, y), q = P.unproject(p.sx, p.sy);
      expect(q.x).toBeCloseTo(x, 6); expect(q.y).toBeCloseTo(y, 6);
    }
  });
  it('is monotonic in depth, so depth sorting by screen y is correct', () => {
    let last = -Infinity;
    for (let y = 0; y <= 1000; y += 50) { const sy = P.project(900, y).sy; expect(sy).toBeGreaterThan(last); last = sy; }
  });
  it('quad returns four screen corners', () => {
    expect(P.quad(0, 0, 1800, 1000)).toHaveLength(8);
  });
});

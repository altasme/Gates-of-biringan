import { describe, expect, it } from 'vitest';
import { makeProjection } from './projection';

const P = makeProjection({ worldWidth: 1300, worldDepth: 220, screenWidth: 1280, groundTop: 300, groundBottom: 560 });

describe('side projection', () => {
  it('keeps the combat axis left to right: world x grows to the right', () => {
    expect(P.project(0, 100).sx).toBe(0);
    expect(P.project(650, 100).sx).toBeGreaterThan(P.project(70, 100).sx);
    expect(P.project(1300, 100).sx).toBeCloseTo(1280, 6);
  });
  it('fills the screen width at any screen size', () => {
    const wide = makeProjection({ worldWidth: 1300, worldDepth: 220, screenWidth: 1640, groundTop: 300, groundBottom: 560 });
    expect(wide.project(1300, 0).sx).toBeCloseTo(1640, 6);
  });
  it('puts nearer depth lower and slightly larger, so depth sorting by screen y is correct', () => {
    const far = P.project(500, 0), near = P.project(500, 220);
    expect(near.sy).toBeGreaterThan(far.sy);
    expect(near.scale).toBeGreaterThan(far.scale);
    let last = -Infinity;
    for (let y = 0; y <= 220; y += 20) { const sy = P.project(500, y).sy; expect(sy).toBeGreaterThan(last); last = sy; }
  });
});

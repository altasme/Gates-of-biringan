import { describe, expect, it } from 'vitest';
import { computeLogicalSize } from './screen';

describe('computeLogicalSize', () => {
  it.each([
    [1280, 720, 1280], [1920, 1080, 1280], [1640, 720, 1640], [2400, 1080, 1600], [3000, 720, 1640], [1024, 768, 1280],
  ])('%ix%i -> width %i, height 720', (w, h, expected) => {
    expect(computeLogicalSize(w, h)).toEqual({ width: expected, height: 720 });
  });
  it('survives a zero-size parent', () => { expect(computeLogicalSize(0, 0).width).toBe(1280); });
});

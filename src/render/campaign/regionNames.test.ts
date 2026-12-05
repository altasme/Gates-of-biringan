import { describe, expect, it } from 'vitest';
import { generateWorld, index } from '../../sim/campaign/world';
import { madeUpWord, regionsOf } from './regionNames';

describe('region names', () => {
  const world = generateWorld(3);
  const regions = regionsOf(world);
  it('names the natural regions, each name unique and repeatable from the seed', () => {
    expect(regions.length).toBeGreaterThan(5);
    expect(new Set(regions.map((r) => r.name)).size).toBe(regions.length);
    expect(regionsOf(generateWorld(3)).map((r) => r.name)).toEqual(regions.map((r) => r.name));
  });
  it('puts each label on a hex of its own region and terrain', () => {
    for (const r of regions) {
      expect(r.hexes.some((h) => h.col === r.at.col && h.row === r.at.row)).toBe(true);
      const t = world.terrain[index(world, r.at)];
      expect(r.kind === 'lake' || r.kind === 'river' ? t === 'river' : t === r.kind).toBe(true);
    }
  });
  it('makes up words, not empty or repeated letters', () => {
    const w = madeUpWord(1, 'x');
    expect(w).toMatch(/^[A-Z][a-z]{2,}$/);
  });
});

describe('region names never start with "The" (director)', () => {
  it('holds for many worlds', async () => {
    const { createOverworld, worldFor } = await import('../../sim/campaign/state');
    for (const seed of [1, 2, 3, 7, 42, 99, 1234]) for (const r of regionsOf(worldFor(createOverworld(seed)))) expect(r.name.startsWith('The ')).toBe(false);
  });
});

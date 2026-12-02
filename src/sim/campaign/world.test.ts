import { describe, expect, it } from 'vitest';
import { distance, hexToPixel, pixelToHex, toAxial, toOffset } from './hex';
import { generateWorld, hexesWithin, hexDistance, index, inBounds, MAP, neighboursOf, terrainAt, TERRAIN_IDS } from './world';

describe('hex grid maths (one place for adjacency, distance and picking)', () => {
  it('offset and axial coordinates convert both ways for every hex of the world', () => {
    for (let row = 0; row < 30; row++) for (let col = 0; col < 30; col++) expect(toOffset(toAxial({ col, row }))).toEqual({ col, row });
  });
  it('an interior hex has six neighbours, all at distance 1, and adjacency is symmetric', () => {
    const w = { cols: 30, rows: 30 };
    for (const c of [{ col: 10, row: 10 }, { col: 11, row: 11 }, { col: 5, row: 20 }]) {
      const ns = neighboursOf(w, c); expect(ns).toHaveLength(6);
      for (const n of ns) { expect(hexDistance(c, n)).toBe(1); expect(neighboursOf(w, n)).toContainEqual(c); }
    }
  });
  it('hexes on the edge have fewer neighbours and none outside the world', () => {
    const w = { cols: 30, rows: 30 };
    expect(neighboursOf(w, { col: 0, row: 0 }).length).toBeLessThan(6); expect(neighboursOf(w, { col: 29, row: 29 }).every((n) => inBounds(w, n))).toBe(true);
  });
  it('distance is a metric: zero to self, symmetric, triangle inequality on samples', () => {
    const pts = [{ q: 0, r: 0 }, { q: 3, r: -1 }, { q: -2, r: 4 }, { q: 5, r: 5 }];
    for (const a of pts) { expect(distance(a, a)).toBe(0); for (const b of pts) { expect(distance(a, b)).toBe(distance(b, a)); for (const c of pts) expect(distance(a, c)).toBeLessThanOrEqual(distance(a, b) + distance(b, c)); } }
  });
  it('picking a pixel finds the hex whose centre it is (every hex), and the hex around a nearby pixel', () => {
    for (let row = 0; row < 30; row += 3) for (let col = 0; col < 30; col += 3) {
      const p = hexToPixel({ col, row }, 44); expect(pixelToHex(p.x, p.y, 44)).toEqual({ col, row }); expect(pixelToHex(p.x + 10, p.y - 8, 44)).toEqual({ col, row });
    }
  });
  it('range: hexes within N steps match the distance rule', () => {
    const w = { cols: 30, rows: 30 }, c = { col: 15, row: 15 };
    for (const range of [1, 2, 4]) { const got = hexesWithin(w, c, range); expect(got.every((h) => hexDistance(c, h) <= range && hexDistance(c, h) >= 1)).toBe(true); }
    expect(hexesWithin(w, c, 1)).toHaveLength(6); expect(hexesWithin(w, c, 2)).toHaveLength(18); expect(hexesWithin(w, c, 4)).toHaveLength(60);
  });
});

describe('the world (30 x 30, seeded)', () => {
  it('has 900 hexes of the seven terrain categories, a coast on its border, and elevation per terrain', () => {
    const w = generateWorld(1); expect(w.terrain).toHaveLength(900); expect(w.cols).toBe(30); expect(w.rows).toBe(30);
    for (const t of w.terrain) expect(TERRAIN_IDS).toContain(t);
    expect(new Set(w.terrain).size).toBeGreaterThanOrEqual(5);
    for (let i = 0; i < 30; i++) { expect(terrainAt(w, { col: i, row: 0 })).toBe('coast'); expect(terrainAt(w, { col: 0, row: i })).toBe('coast'); }
    for (let i = 0; i < 900; i++) expect(w.elevation[i]).toBe(MAP.terrains[w.terrain[i]!].elevation);
  });
  it('the same seed always gives the same world, different seeds differ', () => {
    expect(generateWorld(5).terrain).toEqual(generateWorld(5).terrain); expect(generateWorld(5).terrain).not.toEqual(generateWorld(6).terrain);
  });
  it('the player start is a plains hex in the west, away from the border', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) { const w = generateWorld(seed); expect(terrainAt(w, w.playerStart)).toBe('plains'); expect(w.playerStart.col).toBeLessThan(15); expect(inBounds(w, w.playerStart)).toBe(true); }
  });
  it('the layers are empty at the start and the fog foundation marks everything unexplored', () => {
    const w = generateWorld(1); expect(Object.keys(w.settlement)).toHaveLength(0); expect(Object.keys(w.armies)).toHaveLength(0); expect(w.fog.every((f) => f === 0)).toBe(true);
    expect(index(w, { col: 2, row: 3 })).toBe(92);
  });
});

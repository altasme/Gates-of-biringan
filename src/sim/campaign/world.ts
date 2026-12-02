import mapJson from '../../data/map.json';
import { hash01 } from '../core/hash';
import { createRng } from '../core/rng';
import { DIRECTIONS, distance, toAxial, toOffset, type Offset } from './hex';

export type TerrainId = 'plains' | 'forest' | 'mountains' | 'hills' | 'river' | 'coast' | 'swamp';
export const TERRAIN_IDS = Object.keys(mapJson.terrains) as TerrainId[];
export const MAP = mapJson as unknown as { cols: number; rows: number; hexSize: number; chunk: number; zoom: { min: number; max: number }; fog: { enabled: boolean }; playerStart: Offset; terrains: Record<TerrainId, { name: string; color: string; elevation: number }> };

/** Fog of war states: the foundation only (vision ranges and information retention are not decided). */
export const FOG = { unexplored: 0, explored: 1, visible: 2 } as const;

/**
 * The overworld. Terrain and elevation are generated from the seed (so a save only needs the seed); everything that changes during play
 * (ownership, settlements, armies, resources, objectives, fog) is sparse and lives beside it. Settlement / Fort is a layer on top of terrain.
 */
export interface World {
  seed: number; cols: number; rows: number;
  terrain: TerrainId[]; elevation: number[];
  /** Layers on top of terrain, keyed by hex index (see `index`). */
  owner: Record<number, string>; settlement: Record<number, string>; armies: Record<number, string[]>; resource: Record<number, string>; objective: Record<number, string>;
  fog: number[];
  playerStart: Offset;
}

export const index = (w: { cols: number }, o: Offset): number => o.row * w.cols + o.col;
export const inBounds = (w: { cols: number; rows: number }, o: Offset): boolean => o.col >= 0 && o.row >= 0 && o.col < w.cols && o.row < w.rows;
export const offsetOf = (w: { cols: number }, i: number): Offset => ({ col: i % w.cols, row: Math.floor(i / w.cols) });

/** The up-to-six neighbouring hexes inside the world. */
export function neighboursOf(w: { cols: number; rows: number }, o: Offset): Offset[] {
  const a = toAxial(o);
  return DIRECTIONS.map((d) => toOffset({ q: a.q + d.q, r: a.r + d.r })).filter((n) => inBounds(w, n));
}
export const hexDistance = (a: Offset, b: Offset): number => distance(toAxial(a), toAxial(b));
/** Every hex within `range` steps of `from` (moves are between adjacent hexes; no terrain costs, none is decided), breadth first. */
export function hexesWithin(w: { cols: number; rows: number }, from: Offset, range: number): Offset[] {
  const seen = new Set<number>([from.row * w.cols + from.col]); const out: Offset[] = []; let frontier = [from];
  for (let step = 0; step < range; step++) {
    const next: Offset[] = [];
    for (const h of frontier) for (const n of neighboursOf(w, h)) { const i = n.row * w.cols + n.col; if (!seen.has(i)) { seen.add(i); out.push(n); next.push(n); } }
    frontier = next;
  }
  return out;
}

/** Smooth seeded value noise in [0, 1): bilinear blend of hashed lattice points. */
function noise(seed: number, x: number, y: number): number {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const v = (ix: number, iy: number): number => hash01(`${seed}:${ix},${iy}`);
  const s = (t: number): number => t * t * (3 - 2 * t);
  const a = v(x0, y0) + (v(x0 + 1, y0) - v(x0, y0)) * s(fx), b = v(x0, y0 + 1) + (v(x0 + 1, y0 + 1) - v(x0, y0 + 1)) * s(fx);
  return a + (b - a) * s(fy);
}
const fbm = (seed: number, x: number, y: number): number => (noise(seed, x, y) * 0.65 + noise(seed + 101, x * 2.1, y * 2.1) * 0.35);

/** A deterministic continent: the same seed always gives the same world. Placeholder generation: tuned for readable variety, not final geography. */
export function generateWorld(seed = 1, cols = MAP.cols, rows = MAP.rows): World {
  const n = cols * rows, w: World = { seed, cols, rows, terrain: new Array(n).fill('plains'), elevation: new Array(n).fill(1), owner: {}, settlement: {}, armies: {}, resource: {}, objective: {}, fog: new Array(n).fill(FOG.unexplored), playerStart: { ...MAP.playerStart } };
  const high = new Array<number>(n).fill(0);
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const i = row * cols + col, e = fbm(seed, col / 7, row / 7), m = fbm(seed + 7, col / 6, row / 6);
    high[i] = e;
    const edge = Math.min(col, row, cols - 1 - col, rows - 1 - row);
    let t: TerrainId;
    if (edge === 0) t = 'coast';
    else if (e > 0.7) t = 'mountains'; else if (e > 0.58) t = 'hills'; else if (e < 0.2) t = 'river';
    else if (m > 0.66 && e < 0.42) t = 'swamp'; else if (m > 0.52) t = 'forest'; else t = 'plains';
    w.terrain[i] = t;
  }
  // Rivers: from a few high points, walk downhill to water or the shore.
  const rng = createRng(seed + 31);
  const peaks = [...Array(n).keys()].filter((i) => w.terrain[i] === 'mountains');
  for (let k = 0; k < 3 && peaks.length; k++) {
    let cur = offsetOf(w, rng.pick(peaks)); const seen = new Set<number>();
    for (let step = 0; step < 60; step++) {
      const ci = index(w, cur); if (seen.has(ci)) break; seen.add(ci);
      if (w.terrain[ci] === 'coast' || w.terrain[ci] === 'river') break;
      if (step > 2) w.terrain[ci] = 'river';
      const next = neighboursOf(w, cur).sort((a, b) => (high[index(w, a)] as number) - (high[index(w, b)] as number) || index(w, a) - index(w, b))[0];
      if (!next || (high[index(w, next)] as number) > (high[ci] as number) + 0.02) break; cur = next;
    }
  }
  for (let i = 0; i < n; i++) w.elevation[i] = MAP.terrains[w.terrain[i] as TerrainId].elevation;
  // The player's start must be dry plains: move it to the nearest plains hex.
  const target = w.playerStart; let best = Infinity;
  for (let i = 0; i < n; i++) if (w.terrain[i] === 'plains') { const d = hexDistance(offsetOf(w, i), target); if (d < best) { best = d; w.playerStart = offsetOf(w, i); } }
  return w;
}

export const terrainAt = (w: World, o: Offset): TerrainId => w.terrain[index(w, o)] as TerrainId;

import { hexDistance, index, type World } from './world';
import type { Offset } from './hex';
import { SETUP_RULES } from './gameSetup';

/** Raised when the map cannot give every AI start the approved minimum distance: reported, never silently violated. */
export class StartPlacementError extends Error {}
export const aiStartMinDistance = (): number => (SETUP_RULES as unknown as { aiStart: { minDistance: number } }).aiStart.minDistance;

/** Terrain tried in order (deterministic fallback): plains with an edge margin first, then a smaller margin, then other dry land. The distance rule is never relaxed. */
const STEPS: { terrains: string[]; margin: number }[] = [{ terrains: ['plains'], margin: 3 }, { terrains: ['plains'], margin: 1 }, { terrains: ['plains', 'hills', 'forest'], margin: 1 }, { terrains: ['plains', 'hills', 'forest', 'mountains'], margin: 0 }];

/**
 * Where the extra human factions' starting settlements go (BV-63): at least `minDistance` hex steps from the player's start and from each other,
 * on valid terrain, deterministic for a seed (greedy farthest-point among the candidates that satisfy the distance, ties by lowest hex index).
 * Throws StartPlacementError if no fallback step can satisfy the distance.
 */
export function startPositions(world: World, taken: Offset[], count: number, minDistance = aiStartMinDistance()): Offset[] {
  for (const step of STEPS) {
    const candidates: Offset[] = [];
    for (let row = step.margin; row < world.rows - step.margin; row++) for (let col = step.margin; col < world.cols - step.margin; col++) if (step.terrains.includes(world.terrain[index(world, { col, row })] as string)) candidates.push({ col, row });
    const chosen = [...taken], out: Offset[] = []; let ok = true;
    for (let k = 0; k < count && ok; k++) {
      let best: Offset | undefined, bestD = -1;
      for (const c of candidates) { const d = chosen.length ? Math.min(...chosen.map((p) => hexDistance(p, c))) : Infinity; if (d >= minDistance && d > bestD) { bestD = d; best = c; } }
      if (!best) ok = false; else { chosen.push(best); out.push(best); }
    }
    if (ok) return out;
  }
  throw new StartPlacementError(`cannot place ${count} starting settlements at least ${minDistance} hexes apart on this map`);
}

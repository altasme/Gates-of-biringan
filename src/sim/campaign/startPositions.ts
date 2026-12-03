import { hexDistance, index, type World } from './world';
import type { Offset } from './hex';

/**
 * Where the extra human factions' starting settlements go: plains hexes spread as far from each other and from the player's start as possible
 * (greedy farthest-point, ties by lowest hex index), so a seed always gives the same map. PLACEHOLDER placement rule: the director has approved what
 * each faction starts with but not where it starts.
 */
export function startPositions(world: World, taken: Offset[], count: number, margin = 3): Offset[] {
  const chosen = [...taken], out: Offset[] = [];
  const candidates: Offset[] = [];
  for (let row = margin; row < world.rows - margin; row++) for (let col = margin; col < world.cols - margin; col++) if (world.terrain[index(world, { col, row })] === 'plains') candidates.push({ col, row });
  for (let k = 0; k < count; k++) {
    let best: Offset | undefined, bestD = -1;
    for (const c of candidates) { if (chosen.some((p) => p.col === c.col && p.row === c.row)) continue; const d = chosen.length ? Math.min(...chosen.map((p) => hexDistance(p, c))) : 0; if (d > bestD) { bestD = d; best = c; } }
    if (!best) throw new Error('not enough plains hexes for the starting settlements');
    chosen.push(best); out.push(best);
  }
  return out;
}

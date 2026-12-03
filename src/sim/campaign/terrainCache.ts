import { generateWorld, type TerrainId } from './world';
import { mapDims } from './gameSetup';
import type { OverworldState } from './state';

/** The generated terrain of a game's map by hex index (regenerated from the seed, cached per seed and map size). Shared by movement and fog of war. */
const cache = new Map<string, TerrainId[]>();
export function terrainGrid(state: Pick<OverworldState, 'seed' | 'setup'>): TerrainId[] {
  const key = `${state.seed}:${state.setup.mapSize}`; let t = cache.get(key);
  if (!t) { const d = mapDims(state.setup.mapSize); t = generateWorld(state.seed, d.cols, d.rows).terrain as TerrainId[]; cache.set(key, t); }
  return t;
}

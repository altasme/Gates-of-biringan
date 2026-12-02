import { generateWorld, index, type World } from './world';
import { emptyStock, START, tierDef, type Cost, type Stock, type TierId } from './catalog';

/**
 * The overworld campaign state: the ONE state object of the new campaign (the 12-hex prototype's state is obsolete). Terrain is regenerated
 * from the seed, so it holds only what changes during play. Settlements are the source of truth; the world's settlement and owner layers
 * are derived from them. Pure data, saved as JSON through SaveManager.
 */
export type ProjectKind = 'build' | 'upgrade';
export type ProjectState = 'active' | 'paused' | 'queued';
export interface Project {
  id: number; kind: ProjectKind; building: string; slot: number; toLevel: number; turnsLeft: number; paid: Cost; state: ProjectState;
  /** True when a siege or capture paused it; it never restarts by itself. */
  interrupted?: boolean;
}
export interface BuildingState { id: string; level: number }
export type SettlementStatus = 'normal' | 'besieged' | 'captured';

export interface Settlement {
  id: string; name: string; faction: string; col: number; row: number; tier: TierId;
  /** Population is tracked separately from the four stocked resources. */
  population: number;
  inventory: Stock;
  buildings: (BuildingState | null)[];
  /** Active, paused and queued projects, in queue order. */
  projects: Project[];
  nextProjectId: number;
  status: SettlementStatus;
}

export interface OverworldState {
  kind: 'overworld'; v: 1; seed: number; turn: number; faction: string;
  /** Treasury shared storage: real resources held faction-wide (never a copy of the local totals). */
  treasury: Stock;
  settlements: Record<string, Settlement>;
}

export const HUMAN_FACTIONS = ['tagalog', 'pintado', 'moro', 'cordillera'];

export function createSettlement(id: string, name: string, faction: string, col: number, row: number, tier: TierId = 'smallVillage'): Settlement {
  return { id, name, faction, col, row, tier, population: START.population, inventory: { ...START.inventory }, buildings: Array.from({ length: tierDef(tier).slots }, () => null), projects: [], nextProjectId: 1, status: 'normal' };
}

/** A new campaign: the player's Small Village at the start hex (the approved start). */
export function createOverworld(seed = 1): OverworldState {
  const w = generateWorld(seed);
  const village = createSettlement('village-1', START.name, 'pintado', w.playerStart.col, w.playerStart.row);
  return { kind: 'overworld', v: 1, seed, turn: 1, faction: 'pintado', treasury: emptyStock(), settlements: { [village.id]: village } };
}

export const isOverworldState = (s: unknown): s is OverworldState => typeof s === 'object' && s !== null && (s as { kind?: unknown }).kind === 'overworld' && (s as { v?: unknown }).v === 1;

/** The world with the settlement and owner layers filled in from the settlements. */
export function worldFor(state: OverworldState): World {
  const w = generateWorld(state.seed);
  for (const s of Object.values(state.settlements)) { const i = index(w, { col: s.col, row: s.row }); w.settlement[i] = s.id; w.owner[i] = s.faction; }
  return w;
}

export const settlementsOf = (state: OverworldState, faction?: string): Settlement[] =>
  Object.values(state.settlements).filter((s) => !faction || s.faction === faction).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

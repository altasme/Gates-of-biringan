import { generateWorld, index, type World } from './world';
import { generateSettlementName, cleanName } from './names';
import { addStartingArmy, armyLayer, validateArmies } from './armies';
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
/** `carried`: a tier-upgrade prerequisite that stays built and keeps its effects after the upgrade but no longer occupies one of the tier's building slots (BV-55). */
export interface BuildingState { id: string; level: number; carried?: boolean }
export type SettlementStatus = 'normal' | 'besieged' | 'captured';

export interface Settlement {
  id: string; name: string; /** 'generated' (placeholder random name), 'designed' (story data) or 'renamed' (player). Absent in older saves = keep the name as it is. */ nameSource?: 'generated' | 'designed' | 'renamed'; faction: string; col: number; row: number; tier: TierId;
  /** Population is tracked separately from the four stocked resources. */
  population: number;
  inventory: Stock;
  buildings: (BuildingState | null)[];
  /** Active, paused and queued projects, in queue order. */
  projects: Project[];
  nextProjectId: number;
  status: SettlementStatus;
}

/** One squad: soldiers of ONE unit type (a faction unit id from units.json); occupies one army slot however many soldiers it has. */
export interface Squad { id: string; unitId: string; soldiers: number }
/** A campaign army. `remainingMovement` never exceeds `movementAllowance`; `refreshedTurn` is the campaign turn on which movement was last refreshed (so a turn never refreshes twice). */
export interface Army { id: string; faction: string; col: number; row: number; squads: Squad[]; movementAllowance: number; remainingMovement: number; refreshedTurn: number }

export interface OverworldState {
  kind: 'overworld'; v: 3; seed: number; turn: number; faction: string;
  /** Treasury shared storage per faction: real resources held faction-wide (never a copy of the local totals). Every human faction has its own. */
  treasuries: Record<string, Stock>;
  settlements: Record<string, Settlement>;
  /** The authoritative armies (the world's army layer is derived from this). */
  armies: Record<string, Army>;
  nextArmyId: number; nextSquadId: number;
}

export const HUMAN_FACTIONS = ['tagalog', 'pintado', 'moro', 'cordillera'];

export function createSettlement(id: string, name: string, faction: string, col: number, row: number, tier: TierId = 'smallVillage'): Settlement {
  return { id, name, faction, col, row, tier, population: START.population, inventory: { ...START.inventory }, buildings: Array.from({ length: tierDef(tier).constructionSlots }, () => null), projects: [], nextProjectId: 1, status: 'normal' };
}

/** Add a settlement. With no name it gets a generated placeholder name (stored, unique); a given name is a designed one and is kept as is. */
export function addSettlement(state: OverworldState, id: string, faction: string, col: number, row: number, opts: { name?: string; tier?: TierId } = {}): Settlement {
  const taken = new Set(Object.values(state.settlements).map((s) => s.name));
  const s = createSettlement(id, opts.name ?? generateSettlementName(state.seed, id, faction, taken), faction, col, row, opts.tier);
  s.nameSource = opts.name ? 'designed' : 'generated'; state.settlements[id] = s; return s;
}

/** Player rename: the name stays with the settlement through ownership changes and saves, and is never regenerated. */
export function renameSettlement(state: OverworldState, id: string, name: string): boolean {
  const s = state.settlements[id], n = cleanName(name); if (!s || !n) return false;
  if (Object.values(state.settlements).some((o) => o.id !== id && o.name === n)) return false;
  s.name = n; s.nameSource = 'renamed'; return true;
}

/** A new campaign: the player's Small Village at the start hex (the approved start). */
export function createOverworld(seed = 1): OverworldState {
  const w = generateWorld(seed);
  const village = createSettlement('village-1', generateSettlementName(seed, 'village-1', 'pintado'), 'pintado', w.playerStart.col, w.playerStart.row); village.nameSource = 'generated';
  const st: OverworldState = { kind: 'overworld', v: 3, seed, turn: 1, faction: 'pintado', treasuries: { pintado: emptyStock() }, settlements: { [village.id]: village }, armies: {}, nextArmyId: 1, nextSquadId: 1 };
  addStartingArmy(st, village); return st;
}

export const isOverworldState = (s: unknown): s is OverworldState => typeof s === 'object' && s !== null && (s as { kind?: unknown }).kind === 'overworld' && (s as { v?: unknown }).v === 3 && typeof (s as { treasuries?: unknown }).treasuries === 'object' && typeof (s as { armies?: unknown }).armies === 'object';

/** The faction's Treasury shared storage (created empty on first use). */
export function treasuryOf(state: OverworldState, faction: string): Stock { return (state.treasuries[faction] ??= emptyStock()); }

/**
 * Save migration. v1 (first settlement build) kept one global `treasury` that belonged to the player faction; v2 keys Treasury storage by
 * faction. Returns undefined for anything that is not an overworld state (old 12-hex saves), which the caller ignores and never deletes.
 */
export function migrateOverworld(raw: unknown): OverworldState | undefined {
  if (typeof raw !== 'object' || raw === null || (raw as { kind?: unknown }).kind !== 'overworld') return undefined;
  let r = raw as Record<string, unknown> & { v?: unknown; faction?: string };
  if (r.v === 1 && r.treasury && typeof r.faction === 'string') { // v1 -> v2: one global treasury (the player faction's) becomes one per faction
    const { treasury, ...rest } = r; r = { ...rest, v: 2, treasuries: { [r.faction!]: { ...emptyStock(), ...(treasury as Stock) } } };
  }
  if (r.v === 2 && typeof r.treasuries === 'object') { // v2 -> v3: armies. The starting army is added ONCE, because a v2 save genuinely has no army data
    const st = { ...r, v: 3, armies: {}, nextArmyId: 1, nextSquadId: 1 } as unknown as OverworldState;
    const home = settlementsOf(st, st.faction)[0]; if (home) addStartingArmy(st, home);
    return validateArmies(st).length ? undefined : st;
  }
  if (r.v === 3 && isOverworldState(r)) return validateArmies(r).length ? undefined : r;
  return undefined;
}

/** The world with the settlement and owner layers filled in from the settlements. */
export function worldFor(state: OverworldState): World {
  const w = generateWorld(state.seed);
  for (const s of Object.values(state.settlements)) { const i = index(w, { col: s.col, row: s.row }); w.settlement[i] = s.id; w.owner[i] = s.faction; }
  w.armies = armyLayer(state, w.cols);
  return w;
}

export const settlementsOf = (state: OverworldState, faction?: string): Settlement[] =>
  Object.values(state.settlements).filter((s) => !faction || s.faction === faction).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

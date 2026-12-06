import { initDiplomacy } from './diplomacy';
import type { TurnReportState } from './turnReport/types';
import { generateWorld, index, type World } from './world';
import { generateSettlementName, cleanName, NAME_MAX } from './names';
import { buildGameSetup, defaultGameSetup, mapDims, rulesFor, validateGameSetup, type GameSetup, type SetupOptions } from './gameSetup';
import { validateVictoryFields } from './victory';
import type { CorruptionCell, Portal } from './corruption';
import type { FinalResult } from './gameOver';
import { validateBattles, type BattleLog, type BattleRequest } from './battles';
import { startPositions } from './startPositions';
import { runUntilPlayer, validateTurnState, type TurnState } from './turnManager';
import { addStartingArmy, armyLayer, validateArmies } from './armies';
import { applyAswangStart } from './aswangStart';
import { sanitizeFog, updateExploration } from './fog';
import { ensureDeposits } from './deposits';
import type { Objective } from './strategy';
import { validateOccupations, type Occupation } from './occupation';
import { ensureTerritory, expandTerritory, migrateGenericFarms, migrateToTerritory, validateTerritory, type Improvement, type UnplacedImprovement } from './territory';
import { builtInFor, emptyStock, START, tierDef, type Cost, type Stock, type TierId } from './catalog';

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
  /** Upgrade projects that reach the branch level carry the chosen branch; it is written to the building on completion. */
  branch?: string;
}
/** `carried`: a tier-upgrade prerequisite that stays built and keeps its effects after the upgrade but no longer occupies one of the tier's building slots (BV-55). */
/** A squad being trained at a settlement: the unit class, how many soldiers (1 up to the roster maximum), the turns left and what was paid. */
export interface RecruitJob { id: number; cls: string; unitId: string; soldiers: number; turnsLeft: number; paid: Cost; state: 'active' | 'queued' }
export interface BuildingState { id: string; level: number; carried?: boolean; /** BV-86: the faction's built-in Small Village structure: no slot, no construction capacity, no duplicate. */ builtIn?: boolean; /** Chosen upgrade branch (BV-85): set once, never switched. */ branch?: string }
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
  /** Recruitment (optional: older saves have none): squads in training, and recruited squads waiting here until they are given to an army. */
  recruiting?: RecruitJob[];
  garrison?: Squad[];
  nextRecruitId?: number;
}

/** One squad: soldiers of ONE unit type (a faction unit id from units.json); occupies one army slot however many soldiers it has. */
export interface Squad { id: string; unitId: string; soldiers: number }
/** A campaign army. `remainingMovement` never exceeds `movementAllowance`; `refreshedTurn` is the campaign turn on which movement was last refreshed (so a turn never refreshes twice). */
export interface Army { id: string; faction: string; col: number; row: number; squads: Squad[]; movementAllowance: number; remainingMovement: number; refreshedTurn: number; /** An Aswang army spawned by a Portal remembers which one (tracking and debugging; absent otherwise). */ originPortal?: string }

export interface OverworldState {
  kind: 'overworld'; v: 4; seed: number; turn: number; faction: string;
  /** Treasury shared storage per faction: real resources held faction-wide (never a copy of the local totals). Every human faction has its own. */
  treasuries: Record<string, Stock>;
  settlements: Record<string, Settlement>;
  /** The authoritative armies (the world's army layer is derived from this). */
  armies: Record<string, Army>;
  nextArmyId: number; nextSquadId: number;
  /** How this game is configured (mode, human factions, player, difficulty, map size, turn order). */
  setup: GameSetup;
  /** Persistent corruption per hex (sparse: a hex not listed is Pure): hex index to 'corrupted' or 'blighted'. Separate from ownership; absent means none anywhere. */
  corruption?: Record<number, CorruptionCell>;
  /** The Aswang's Portals (force generators and corruption sources). None exist at the start: their number and placement are undecided. */
  portals?: Portal[];
  /** Set once the Aswang have had any Portal or army on the map; only then can they be judged eliminated. */
  aswangEverPresent?: boolean;
  /** Factions marked eliminated by the elimination evaluator (or explicitly). Not derived from corruption or territory. */
  eliminated?: string[];
  /** The first decisive Conquest Mode result, when there is one (nothing ends the game on screen yet). */
  outcome?: { status: 'aswangVictory' | 'humanVictory'; round: number };
  /** A battle that has started and not yet been written back (saved, so a reload resumes it), the ids of battles already applied (so a result is never applied twice), and the last battle for display. */
  pendingBattle?: BattleRequest;
  /** The end-of-turn report: the open cycle's recorded events and the finished report waiting to be read (optional: older saves have none). */
  turnReport?: TurnReportState;
  resolvedBattles?: string[];
  lastBattle?: BattleLog;
  /** The player's final result, recorded once when the game ends (see gameOver.ts); after it nothing can be played. */
  finalResult?: FinalResult;
  /** Territory (BV-69): hex index to the id of the settlement that controls it (first claim wins, never overwritten). Absent in older saves: migrated once. */
  territory?: Record<number, string>;
  /** Tile improvements by hex index (Farm / Lumber Yard / Gold Mine): not settlement buildings, no slots or construction capacity. */
  improvements?: Record<number, Improvement>;
  /** BV-88: every time the AI spent Gold below its 50% reserve floor in a genuine defensive emergency (logged: threat, Gold spent, reserve left). Optional, absent means none. */
  aiEmergencies?: { turn: number; faction: string; settlement: string; threat: number; defence: number; goldSpent: number; reserve: number; reserveLeft: number }[];
  /** Resource deposits by hex (BV-86). Generated once from the seed and kept. */
  deposits?: Record<number, string>;
  /** Fog of war: hex indices each faction has explored (visible is derived each time, never saved). Optional: absent means nothing explored yet. */
  explored?: Record<string, number[]>;
  /** What the player last saw of other factions' settlements, by hex index (fog of war memory). */
  /** Per-faction intelligence (intel.ts): what each faction last saw of enemy armies and which Portals it has discovered. Optional: older saves have none. */
  intel?: Record<string, Record<string, import('./intel').Sighting>>;
  portalsKnown?: Record<string, Record<string, 'active' | 'destroyed'>>;
  fogMemory?: Record<number, { id: string; faction: string; tier: string; name: string }>;
  /** The human AI's current objective per army (strategy.ts), revised each AI turn. Optional: absent means none. */
  objectives?: Record<string, Objective>;
  /** Human faction diplomacy (diplomacy.ts): scores, wars, treaties, discovery, incidents, history. Absent in older saves: migrated once with every human pair at war (their state until now). */
  diplomacy?: import('./diplomacy').DiplomacyState;
  /** The campaign round of the last Aswang horde generation (0 = none yet); saved so a reload never double-generates. */
  hordeLastRound?: number;
  /** Legacy improvements a migration could not place on a hex (kept, producing nothing, until the player places them). Absent means none. */
  unplacedImprovements?: UnplacedImprovement[];
  /** Settlements being occupied after a won siege (settlement id to occupier and progress). Optional: absent means none. */
  occupations?: Record<string, Occupation>;
  /** Notes from the one-time migration of old Farm / Lumber Mill / Gold Mine buildings, kept so nothing is lost silently. */
  migrationNotes?: string[];
  /** The faction turn engine's state (`turn` above is the round number). */
  turnState: TurnState;
}

export const HUMAN_FACTIONS = ['tagalog', 'pintado', 'moro', 'cordillera'];

export function createSettlement(id: string, name: string, faction: string, col: number, row: number, tier: TierId = 'smallVillage'): Settlement {
  const buildings: (BuildingState | null)[] = Array.from({ length: tierDef(tier).buildingSlots }, () => null), bi = builtInFor(faction); if (bi) buildings.push({ id: bi, level: 1, builtIn: true }); // BV-86
  return { id, name, faction, col, row, tier, population: START.population, inventory: { ...START.inventory }, buildings, projects: [], nextProjectId: 1, status: 'normal' };
}
/**
 * BV-86 migration (idempotent): every human settlement has its faction's built-in structure exactly once. An existing building of that id (e.g. one the AI built)
 * becomes the built-in one, keeping its level and branch; a construction project for it is left to finish (it is flagged on completion); otherwise it is added at level 1.
 */
export function ensureBuiltInStructures(state: OverworldState): void {
  for (const s of Object.values(state.settlements)) {
    const id = builtInFor(s.faction); if (!id || s.buildings.some((b) => b?.builtIn && b.id === id) || s.projects.some((p) => p.kind === 'build' && p.building === id)) continue;
    const i = s.buildings.findIndex((b) => b !== null && b.id === id);
    if (i >= 0) { s.buildings[i] = { ...s.buildings[i]!, builtIn: true }; if (!s.buildings[i]!.carried) while (s.buildings.length < tierDef(s.tier).buildingSlots + s.buildings.filter((b) => b && (b.carried || b.builtIn)).length) s.buildings.push(null); }
    else s.buildings.push({ id, level: 1, builtIn: true });
  }
}

/** Add a settlement. With no name it gets a generated placeholder name (stored, unique); a given name is a designed one and is kept as is. */
export function addSettlement(state: OverworldState, id: string, faction: string, col: number, row: number, opts: { name?: string; tier?: TierId } = {}): Settlement {
  const taken = new Set(Object.values(state.settlements).map((s) => s.name));
  const s = createSettlement(id, opts.name ?? generateSettlementName(state.seed, id, faction, taken), faction, col, row, opts.tier);
  s.nameSource = opts.name ? 'designed' : 'generated'; state.settlements[id] = s; if (state.territory) expandTerritory(state, s); return s;
}

/** Why a name is not acceptable (undefined = fine): 1 to NAME_MAX characters of plain text, and not another settlement's name. */
export function renameProblem(state: OverworldState, id: string, name: string, by?: string): string | undefined {
  if (!state.settlements[id]) return 'No such settlement.';
  if (by !== undefined && state.settlements[id]!.faction !== by) return 'This settlement belongs to another faction.';
  const n = cleanName(name); if (!n) return `Enter a name of 1 to ${NAME_MAX} characters.`;
  if (Object.values(state.settlements).some((o) => o.id !== id && o.name === n)) return 'Another settlement already has that name.';
  return undefined;
}
/** Player rename: the name stays with the settlement (same id, same references) through ownership changes and saves, and is never regenerated. */
export function renameSettlement(state: OverworldState, id: string, name: string, by?: string): boolean {
  if (renameProblem(state, id, name, by)) return false;
  const s = state.settlements[id]!; s.name = cleanName(name)!; s.nameSource = 'renamed'; return true;
}

/**
 * A new campaign for any valid setup. The player's Small Village is at the start hex (the approved start) and starts with its army. The player's
 * first turn is already processed (no free production on turn 1); human factions that come before the player in the order take their turn first.
 */
export function createOverworld(seed = 1, setupOptions?: SetupOptions): OverworldState {
  const built = setupOptions ? buildGameSetup(setupOptions) : { ok: true as const, setup: defaultGameSetup() };
  if (!built.ok) throw new Error(`invalid game setup: ${built.issues.join('; ')}`);
  const setup = built.setup, player = setup.playerFaction, dims = mapDims(setup.mapSize), w = generateWorld(seed, dims.cols, dims.rows);
  const village = createSettlement('village-1', generateSettlementName(seed, 'village-1', player), player, w.playerStart.col, w.playerStart.row); village.nameSource = 'generated';
  const st: OverworldState = { kind: 'overworld', v: 4, seed, turn: 1, faction: player, treasuries: { [player]: emptyStock() }, settlements: { [village.id]: village }, armies: {}, nextArmyId: 1, nextSquadId: 1, setup, turnState: { index: 0, phase: 'pending', night: false, economyRound: Object.fromEntries(setup.humanFactions.map((f) => [f, 1])) } }; // round 1 is pre-processed for every human faction: nobody gets free production or growth before the first full round
  addStartingArmy(st, village);
  if (rulesFor(setup).aiStarts) { // every other participating human faction starts with the same foundation: one Small Village and one army of three Infantry squads
    const others = setup.humanFactions.filter((f) => f !== player), spots = startPositions(w, [w.playerStart], others.length);
    others.forEach((f, i) => { const home = addSettlement(st, `village-${i + 2}`, f, spots[i]!.col, spots[i]!.row); st.treasuries[f] = emptyStock(); addStartingArmy(st, home); });
  }
  ensureTerritory(st); st.improvements = {}; ensureDeposits(st);
  if (rulesFor(setup).aiStarts) applyAswangStart(st); // Conquest only; does nothing while the Aswang start is undecided
  initDiplomacy(st); // every human pair Neutral and at peace (the test setup switches the default to the old all-war assumption)
  updateExploration(st); // fog of war: what each faction sees at the start
  runUntilPlayer(st); return st;
}

export const isOverworldState = (s: unknown): s is OverworldState => { const o = s as Partial<OverworldState> | null; return typeof o === 'object' && o !== null && o.kind === 'overworld' && o.v === 4 && typeof o.treasuries === 'object' && typeof o.armies === 'object' && typeof o.setup === 'object' && typeof o.turnState === 'object'; };

/** The faction's Treasury shared storage (created empty on first use). */
export function treasuryOf(state: OverworldState, faction: string): Stock { return (state.treasuries[faction] ??= emptyStock()); }

/**
 * Save migration. v1 (first settlement build) kept one global `treasury` that belonged to the player faction; v2 keys Treasury storage by
 * faction. Returns undefined for anything that is not an overworld state (old 12-hex saves), which the caller ignores and never deletes.
 */
/** The old class ids and the classes that replaced them (Unit Class System v2.0). Display names of units are unchanged. */
export const LEGACY_CLASS: Record<string, string> = { infantry: 'melee', archer: 'ranged', spearman: 'polearm', heavy: 'tank', support: 'magic' };
/** Rewrites old class ids in saved recruitment jobs, in place and idempotently. Saved squads hold unit ids, so they need nothing. */
export function migrateLegacyClasses(raw: unknown): void {
  const settlements = (raw as { settlements?: Record<string, { recruiting?: { cls?: string }[] }> }).settlements; if (!settlements || typeof settlements !== 'object') return;
  for (const s of Object.values(settlements)) for (const j of s?.recruiting ?? []) if (j && typeof j.cls === 'string' && LEGACY_CLASS[j.cls]) j.cls = LEGACY_CLASS[j.cls]!;
}
export function migrateOverworld(raw: unknown): OverworldState | undefined {
  if (typeof raw !== 'object' || raw === null || (raw as { kind?: unknown }).kind !== 'overworld') return undefined;
  let r = raw as Record<string, unknown> & { v?: unknown; faction?: string };
  if (r.v === 1 && r.treasury && typeof r.faction === 'string') { // v1 -> v2: one global treasury (the player faction's) becomes one per faction
    const { treasury, ...rest } = r; r = { ...rest, v: 2, treasuries: { [r.faction!]: { ...emptyStock(), ...(treasury as Stock) } } };
  }
  if (r.v === 2 && typeof r.treasuries === 'object') { // v2 -> v3: armies. The starting army is added ONCE, because a v2 save genuinely has no army data
    const st = { ...r, v: 3, armies: {}, nextArmyId: 1, nextSquadId: 1 } as unknown as OverworldState & { v: number };
    const home = settlementsOf(st, st.faction)[0]; if (home) addStartingArmy(st, home);
    r = st as unknown as typeof r;
  }
  if (r.v === 3 && typeof r.armies === 'object') { // v3 -> v4: the turn engine. The default setup (the player faction plus the Aswang); the player's current turn counts as already processed, so nothing repeats
    const s3 = r as unknown as OverworldState & { v: number }, setup = buildGameSetup({ humanFactions: [s3.faction], playerFaction: s3.faction });
    if (!setup.ok) return undefined;
    r = { ...r, v: 4, setup: setup.setup, turnState: { index: 0, phase: 'action', night: false, economyRound: { [s3.faction]: s3.turn } } };
  }
  migrateLegacyClasses(r); // Unit Class System v2.0: saved recruitment jobs may hold the old class ids
  if (r.v === 4) { // older corruption forms: a list of hex indices, or a map of hex to level, become hex to { level, age }
    const c = (r as { corruption?: unknown }).corruption;
    if (Array.isArray(c)) r = { ...r, corruption: Object.fromEntries((c as number[]).map((i) => [i, { level: 'corrupted', age: 0 }])) };
    else if (c && typeof c === 'object') r = { ...r, corruption: Object.fromEntries(Object.entries(c as Record<string, unknown>).map(([k, v]) => [k, typeof v === 'string' ? { level: v, age: 0 } : v])) };
  }
  if (r.v === 4 && isOverworldState(r) && !r.territory && !validateArmies(r).length) migrateToTerritory(r); // BV-69: territory and improvements, once
  if (r.v === 4 && isOverworldState(r) && !r.diplomacy) initDiplomacy(r, 'war'); // an older campaign: every human pair keeps the war it has been in; never auto-converted to peace
  if (r.v === 4 && isOverworldState(r) && !validateArmies(r).length) { migrateGenericFarms(r); ensureBuiltInStructures(r); ensureDeposits(r); sanitizeFog(r); if (!r.explored) { ensureTerritory(r); updateExploration(r); } } // generic Farms become faction agriculture; older saves: only what is visible now is explored, never the whole map
  if (r.v === 4 && isOverworldState(r)) return validateArmies(r).length || validateTerritory(r).length || validateOccupations(r).length || validateTurnState(r).length || validateGameSetup(r.setup).length || validateVictoryFields(r).length || validateBattles(r).length ? undefined : r;
  return undefined;
}

/** The world with the settlement and owner layers filled in from the settlements. */
export function worldFor(state: OverworldState): World {
  const dims = mapDims(state.setup.mapSize), w = generateWorld(state.seed, dims.cols, dims.rows);
  for (const s of Object.values(state.settlements)) { const i = index(w, { col: s.col, row: s.row }); w.settlement[i] = s.id; w.owner[i] = s.faction; }
  for (const [k, im] of Object.entries(state.improvements ?? {})) w.resource[Number(k)] = im.id;
  w.armies = armyLayer(state, w.cols);
  return w;
}

export const settlementsOf = (state: OverworldState, faction?: string): Settlement[] =>
  Object.values(state.settlements).filter((s) => !faction || s.faction === faction).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

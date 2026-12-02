/** Campaign state (SPEC section 4, Phase 3): pure data, saved as JSON. No Phaser, no DOM. */
export type Owner = 'player' | 'aswang';
export type Terrain = 'plains' | 'forest' | 'mountain' | 'coast';

export interface HexDef { id: string; name: string; col: number; row: number; terrain: Terrain; owner: Owner | null; settlement?: string; garrison?: number; stronghold?: boolean }

/** One hex of the live map. `garrison` = regiments of EACH Aswang unit defending it (0 = none). */
export interface HexState { id: string; owner: Owner | null; garrison: number }

/** An army: soldiers per unit type (not groups), plus whether its commander lives. A battle brings them out in groups of the roster number. */
export interface Army { id: string; owner: Owner; hex: string; units: Record<string, number>; commander: boolean; cohesion: number; moved: boolean }

export type CampaignPhase = 'playing' | 'won' | 'lost';

export interface CampaignState {
  /** Version of this state's shape, inside the save envelope's own versioning. */
  v: 1;
  seed: number;
  turn: number;
  phase: CampaignPhase;
  hexes: Record<string, HexState>;
  armies: Army[];
  /** The last battle's outcome, shown on the map. */
  lastBattle?: { turn: number; hex: string; result: 'victory' | 'defeat'; lost: number; cohesionDelta: number };
}

/** A fight the player has started by moving into a defended hex; the campaign waits for its result. */
export interface BattleRequest { armyId: string; from: string; target: string }

export type MoveResult =
  | { kind: 'moved'; captured: boolean }
  | { kind: 'battle'; request: BattleRequest }
  | { kind: 'illegal'; reason: string };

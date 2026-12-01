/**
 * Classic Stick War-style battlefield (Battle System v4.0 plus the director's line-fight update). The combat axis is
 * horizontal: x runs from the player side (LEFT, x = 0) to the enemy side (RIGHT, x = width). Every soldier is its own
 * unit in one fighting line; `y` is only a visual depth offset and never affects movement or combat.
 */
export type FieldSide = 'player' | 'enemy';
export type BattleOrder = 'hold' | 'advance' | 'retreat';
/** Battle states (v4.0 §16). `retreating` is active while the army order is RETREAT. */
export type BattlePhase = 'ready' | 'active' | 'retreating' | 'victory' | 'defeat' | 'resetting';

/** A deployable group of soldiers (the campaign "regiment"): data-driven, deployed by one button. */
export interface RegimentDef {
  id: string; name: string; archetype: string; faction: string; side: FieldSide; classId: string | null;
  maxSoldiers: number; commandCost: number; color: number; weapon: string;
}

export interface Soldier {
  id: string;
  /** The deployed group this soldier came from (for casualty write-back to the campaign army). */
  group: string;
  /** Unit stat block (src/data/units.json) this soldier fights with. */
  defId: string;
  side: FieldSide;
  hp: number;
  maxHp: number;
  cooldown: number;
  x: number;
  /** Visual depth only. */
  y: number;
  /** Position at the start of the last step, for render interpolation. */
  px: number;
  moving: boolean;
}

export type FieldEvent =
  | { t: 'attack'; from: string; to: string; ranged: boolean }
  | { t: 'hit'; from: string; to: string; dmg: number }
  | { t: 'death'; id: string; side: FieldSide };

export interface ReserveEntry { id: string; defId: string }

/** Soldiers of a deployed group still walking out of the spawn, one at a time. */
export interface SpawnJob { group: string; defId: string; side: FieldSide; left: number; nextAt: number; index: number }

/** The Aswang's Brood: a budget spent in waves out of the right-hand base (SPEC §4.2, §5.5). The battlefield itself starts empty. */
export interface BroodConfig {
  /** Balbal soldiers the Aswang can send in total (1 point each). */
  brood: number;
  /** Kapre encounter units, each arriving after wave `kapreWave` (or when the Brood runs out). */
  kapre: number;
  kapreWave: number;
  night: boolean;
  waveInterval: number;
  firstWaveAt: number;
  baseWaveSize: number;
}

export interface BroodState {
  budget: number; kapreLeft: number; kapreWave: number; waveIndex: number;
  nextWaveAt: number; waveInterval: number; baseWaveSize: number;
}

export interface FieldState {
  time: number;
  tick: number;
  width: number;
  depth: number;
  phase: BattlePhase;
  /** The player's single active tactical order (v4.0 §11.4). */
  order: BattleOrder;
  /** Battle-only deployment resource (SPEC §4.2); Gold never appears here. */
  command: number;
  commandCap: number;
  /** Command per second; 0 = no regeneration (the prototype default, v4.0 §6.3). */
  commandRegen: number;
  /** Maximum living soldiers on the field, both sides (v4.0 §10). */
  fieldLimit: number;
  /** Campaign regiments not yet deployed, in roster order. */
  reserve: ReserveEntry[];
  /** Unit ids whose deployment is switched off. */
  disabled: string[];
  soldiers: Soldier[];
  spawning: SpawnJob[];
  deployCount: number;
  night: boolean;
  brood: BroodState;
  /** Seeded RNG state (damage variance), so a battle replays exactly from its seed and inputs. */
  seed: number;
  rngState: number;
  /** Aswang Frenzy 0-100 (SPEC §5.5). No UI: it only strengthens Frenzy-tagged enemy units. */
  frenzy: number;
  killed: { player: number; enemy: number };
  recordEvents: boolean;
  events: FieldEvent[];
}

export interface FieldSetup {
  fieldLimit: number;
  command: { start: number; cap: number; regenPerSecs: number };
  player: { unit: string; available: number; enabled?: boolean }[];
  /** The Aswang's Brood; their soldiers walk out of the right-hand base once the battle is Active. */
  enemy: BroodConfig;
  /** Test and debug only: enemy groups already standing on the field around x. The real battle starts empty. */
  placed?: { unit: string; x: number; soldiers?: number }[];
}

/**
 * Classic Stick War-style battlefield (Battle System v4.0 plus the director's updates). The combat axis is horizontal:
 * x runs from the player side (LEFT, x = 0) to the enemy side (RIGHT, x = width). Every soldier is its own unit in one
 * fighting line; `y` is only a visual depth offset and never affects movement or combat. The battlefield starts empty.
 */
export type FieldSide = 'player' | 'enemy';
export type BattleOrder = 'hold' | 'charge' | 'retreat';
/**
 * Battle states (v4.0 §16). `withdrawn` is only reached through the Withdraw rule (`withdraw`), which no order triggers any more: RETREAT is an ordinary order.
 */
export type BattlePhase = 'ready' | 'active' | 'victory' | 'defeat' | 'withdrawn' | 'resetting';
export type MoraleState = 'steady' | 'shaken' | 'broken';

export interface Soldier {
  id: string;
  /** The deployment that brought this soldier out (reserve id), for casualty write-back to the campaign army. */
  group: string;
  /** Unit definition (src/data/units.json) this soldier fights with. */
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
  | { t: 'death'; id: string; side: FieldSide }
  | { t: 'aoe'; x: number; radius: number }
  | { t: 'rally' };

/** One deployable group (a regiment): `troops` soldiers walk out when it is deployed. */
export interface ReserveEntry { id: string; defId: string; troops: number }

/** A deployed group still walking out of its base, one soldier at a time. */
export interface SpawnJob { group: string; defId: string; side: FieldSide; left: number; nextAt: number; index: number }

/**
 * The Aswang's army, sent out of their right-hand base as random swarms (SPEC §4.2, §5.5). The Aswang are not human: they have an
 * unfair advantage by design (director), expressed here as more regiments of each roster unit than the player can field.
 */
/** Battle types (BUILD SPECIFICATION: THREE BATTLE TYPES). Only FIELD_BATTLE is implemented; the siege types are validated and rejected until built. */
export type BattleType = 'FIELD_BATTLE' | 'SIEGE_ATTACK' | 'SIEGE_DEFENSE';
export type EnemyFactionType = 'ASWANG' | 'HUMAN';
export interface BattleConfig { type: BattleType; enemyFactionType: EnemyFactionType }

export interface BroodConfig {
  /** The enemy leader (the Aswang Lord, or a human Commander) who stays at the enemy base and fights when the player's units reach it. Without one, the old rule applies: no enemies on the field and none left to send. */
  leader?: { unit: string; x: number };
  /** UNRESOLVED (needs approval): when the enemy leader dies while troops are still undeployed, do they still deploy ('deploy', the default and the safest) or does deployment stop ('stop', and they no longer count)? */
  undeployedAfterLeaderDeath?: 'deploy' | 'stop';
  /** Regiments of each unit the Aswang can send; one regiment is the unit's roster number of troops (Corrupted Soul 10, Manananggal 3, ...). */
  pool: { unit: string; regiments: number }[];
  night: boolean;
  /** Seconds between swarms, plus or minus up to `waveIntervalJitter` (seeded). */
  waveInterval: number;
  waveIntervalJitter: number;
  firstWaveAt: number;
  /** A swarm has base + Frenzy/25 (+2 at night) + a random 0..waveJitter units, each drawn at random from what is left in the pool. */
  baseWaveSize: number;
  waveJitter: number;
}

export interface BroodState {
  /** Soldiers of each unit still to send. */
  pool: { unit: string; left: number }[];
  waveIndex: number;
  nextWaveAt: number;
  waveInterval: number;
  waveIntervalJitter: number;
  baseWaveSize: number;
  waveJitter: number;
}

export interface Withdrawal { escaped: number; lost: number }

export interface FieldState {
  time: number;
  tick: number;
  width: number;
  depth: number;
  phase: BattlePhase;
  /** The player's single active tactical order (v4.0 §11.4). HOLD stands, CHARGE attacks, RETREAT makes units disengage and run back to the base (it never ends the battle). */
  order: BattleOrder;
  /** Battle-only deployment resource (SPEC §4.2); Gold never appears here. */
  command: number;
  commandCap: number;
  /** Command per second; 0 = no regeneration (the prototype default). */
  commandRegen: number;
  /** Command per point of enemy deploy cost killed (see FieldSetup.command.killRewardFactor). */
  killReward: number;
  /** Player army morale 0-100 (SPEC §5.5); the Aswang use Frenzy instead. Starts at the army's campaign Cohesion. */
  morale: number;
  rallyCooldown: number;
  commanderDied: boolean;
  /** The army has a commander available (deployed free like any unit). */
  hasCommander: boolean;
  /** Campaign units not yet deployed, in roster order. */
  reserve: ReserveEntry[];
  /** Unit ids whose deployment is switched off. */
  disabled: string[];
  soldiers: Soldier[];
  spawning: SpawnJob[];
  deployCount: number;
  night: boolean;
  brood: BroodState;
  /** Which battle this is and what ends it (see `evaluate`). */
  battle: BattleConfig;
  /** The enemy leader's soldier id, when the setup has one, and whether he has been killed. */
  leaderId?: string;
  leaderDead: boolean;
  undeployedAfterLeaderDeath: 'deploy' | 'stop';
  withdrawal?: Withdrawal;
  /** Seeded RNG state (damage variance, wave jitter, withdrawal rolls), so a battle replays exactly from its seed and inputs. */
  seed: number;
  rngState: number;
  /** Aswang Frenzy 0-100 (SPEC §5.5). No UI: it only strengthens Frenzy-tagged enemy units. */
  frenzy: number;
  killed: { player: number; enemy: number };
  recordEvents: boolean;
  events: FieldEvent[];
}

export interface FieldSetup {
  /** Battle type and enemy faction type (default: a field battle against the Aswang). */
  battle?: BattleConfig;
  command: { start: number; cap: number; regenPerSecs: number; /** Command gained for each enemy soldier killed: this factor times the victim's deploy cost (stronger enemies give more). 0 or absent: none. */ killRewardFactor?: number };
  /** Starting morale: the army's campaign Cohesion (default 100). */
  cohesion?: number;
  /** The player's army: one entry per unit type; `available` groups (regiments) of that unit, each deploy bringing `troops` soldiers (default: the roster number). */
  player: { unit: string; available: number; enabled?: boolean; troops?: number }[];
  /** The Aswang's army, walking out of the right-hand base once the battle is Active. */
  enemy: BroodConfig;
  /** Test and debug only: enemy soldiers already standing on the field around x. The real battle starts empty. */
  placed?: { unit: string; x: number; count?: number }[];
}

export type Side = 'player' | 'enemy';
export type Order = 'hold' | 'advance' | 'retreat';
export type Outcome = 'victory' | 'defeat' | 'timeout';

/** Fully resolved unit stats: class defaults + unit overrides (SPEC §5.2). */
export interface UnitDef {
  id: string;
  name: string;
  side: Side;
  classId: string | null;
  hp: number;
  dmg: number;
  atkPerSec: number;
  move: number;
  range: number;
  armor: number;
  deployCost: number;
  cleave: number;
  knockback: number;
  healPerSec: number;
  healRadius: number;
  broodCost: number;
  tags: readonly string[];
  color: number;
  scale: number;
}

export interface Unit {
  id: string;
  defId: string;
  side: Side;
  x: number;
  /** Position at the start of the last step, for render interpolation. */
  prevX: number;
  hp: number;
  maxHp: number;
  cooldown: number;
}

export interface ScenarioArmyEntry { unit: string; count: number }
export interface EnemyScenario {
  brood: number; kapre: number; kapreWave: number; night: boolean;
  waveInterval: number; firstWaveAt: number; baseWaveSize: number;
}
export interface Scenario {
  name: string; player: ScenarioArmyEntry[]; enemy: EnemyScenario;
  /** Commander on the field from the start (default true). */
  commander?: boolean;
  /** Starting morale 0-100: the army's campaign Cohesion (default 100). */
  cohesion?: number;
}
export type MoraleState = 'steady' | 'shaken' | 'broken';

export type BattleEvent =
  | { t: 'deploy'; id: string }
  | { t: 'spawn'; id: string }
  | { t: 'attack'; from: string; to: string; ranged: boolean }
  | { t: 'hit'; from: string; to: string; dmg: number }
  | { t: 'rally' }
  | { t: 'death'; id: string; side: Side };

export interface BattleState {
  seed: number;
  rngState: number;
  time: number;
  tick: number;
  command: number;
  order: Order;
  frenzy: number;
  /** Player-side morale 0-100 (SPEC §5.5). The Aswang use Frenzy instead. */
  morale: number;
  rallyCooldown: number;
  commanderDied: boolean;
  night: boolean;
  /** Player soldiers not yet deployed, in deployment order. */
  reserve: { id: string; defId: string }[];
  units: Unit[];
  brood: {
    budget: number; kapreLeft: number; kapreWave: number; waveIndex: number;
    nextWaveAt: number; waveInterval: number; baseWaveSize: number;
    queue: string[]; nextSpawnAt: number;
  };
  nextId: number;
  killed: { player: string[]; enemy: number };
  outcome: Outcome | undefined;
  recordEvents: boolean;
  events: BattleEvent[];
}

export type BattleCommand =
  | { type: 'deploy'; unitId: string }
  | { type: 'deployAll' }
  | { type: 'order'; order: Order }
  | { type: 'rally' };

export interface BattleResult {
  outcome: Outcome;
  seed: number;
  durationSecs: number;
  /** Player soldier ids killed in this battle: removed from the campaign army (SPEC §4.3). */
  playerKilled: string[];
  /** Surviving player soldiers, including those never deployed. */
  survivors: { id: string; defId: string }[];
  enemyKilled: number;
  commander: 'alive' | 'dead' | 'none';
  finalMorale: number;
}

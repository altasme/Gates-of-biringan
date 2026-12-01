/**
 * Regiment battlefield (Battle System v3.4 / Build Spec v3.5). The combat axis is horizontal: x runs from the player
 * side (LEFT, x = 0) to the enemy side (RIGHT, x = width). `y` is only a visual band so several regiments can stand
 * side by side; it is not a second movement axis (free two-axis movement is not approved).
 */
export type FieldSide = 'player' | 'enemy';
export type BattleOrder = 'hold' | 'advance' | 'retreat';
/** Battle states (v3.5 §15). `retreating` is active while the army order is RETREAT. */
export type BattlePhase = 'ready' | 'active' | 'retreating' | 'victory' | 'defeat' | 'resetting';

export interface RegimentDef {
  id: string; name: string; archetype: string; faction: string; side: FieldSide; classId: string | null;
  maxSoldiers: number; frontage: number; spacing: number; commandCost: number; color: number; weapon: string;
}

export interface Soldier {
  id: string;
  /** Unit stat block (src/data/units.json) this soldier fights with. */
  defId: string;
  hp: number;
  maxHp: number;
  cooldown: number;
  x: number; y: number;
  /** Position at the start of the last step, for render interpolation. */
  px: number; py: number;
  moving: boolean;
}

export interface Regiment {
  id: string;
  defId: string;
  side: FieldSide;
  /** Centre of the formation along the combat axis. */
  x: number;
  px: number;
  /** Visual band index and its world y. Fixed for the regiment's life. */
  band: number;
  y: number;
  /** Player regiments face right (0), the enemy faces left (PI). */
  facing: number;
  /** Soldier i occupies formation slot i; losses are filled from the rear. */
  soldiers: Soldier[];
}

export type FieldEvent =
  | { t: 'attack'; from: string; to: string; ranged: boolean }
  | { t: 'hit'; from: string; to: string; dmg: number }
  | { t: 'death'; id: string; side: FieldSide };

export interface ReserveEntry { id: string; defId: string }

export interface FieldState {
  time: number;
  tick: number;
  width: number;
  depth: number;
  phase: BattlePhase;
  /** The player's single active tactical order (v3.5 §10.4). */
  order: BattleOrder;
  /** Battle-only deployment resource (SPEC §4.2); Gold never appears here. */
  command: number;
  commandCap: number;
  /** Command per second; 0 = no regeneration (the prototype default, v3.5 §4.3). */
  commandRegen: number;
  /** Maximum living soldiers on the field, both sides (v3.5 §9). */
  fieldLimit: number;
  /** Campaign regiments not yet deployed, in roster order. */
  reserve: ReserveEntry[];
  /** Unit ids whose deployment is switched off. */
  disabled: string[];
  regiments: Regiment[];
  deployCount: number;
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
  enemy: { unit: string; x: number; soldiers?: number }[];
}

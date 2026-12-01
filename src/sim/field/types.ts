/**
 * Regiment battlefield (Battle System v3.4). The combat axis is horizontal: x runs from the player side (LEFT, x = 0)
 * to the enemy side (RIGHT, x = width). `y` is only a visual band so several regiments can stand side by side; it
 * is not a second movement axis (v3.4 does not approve free two-axis movement).
 */
export type FieldSide = 'player' | 'enemy';
export type RegOrder = 'hold' | 'advance' | 'retreat';

export interface RegimentDef {
  id: string; name: string; side: FieldSide; classId: string | null;
  maxSoldiers: number; frontage: number; spacing: number; speed: number; color: number; weapon: string;
}

export interface Soldier {
  id: string;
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
  order: RegOrder;
  /** Soldier i occupies formation slot i; losses are filled from the rear. */
  soldiers: Soldier[];
}

export interface FieldState {
  time: number;
  tick: number;
  width: number;
  depth: number;
  /** Battle-only deployment resource (SPEC §4.2); Gold never appears here. */
  command: number;
  /** Campaign regiments not yet deployed, in roster order. */
  reserve: { id: string; defId: string }[];
  regiments: Regiment[];
  deployCount: number;
}

export interface FieldSetup {
  /** Regiment def ids of the campaign army available for deployment. */
  army: string[];
  /** Enemy regiments already on the battlefield (the right side). */
  enemy: { unit: string; x: number; soldiers?: number }[];
}

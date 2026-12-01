/** Regiment-level battlefield (Battle System v3.1). Coordinates: x across the width, y is depth: 0 = far (enemy) edge, `depth` = near (player) edge. */
export type FieldSide = 'player' | 'enemy';
export type RegOrder = 'hold' | 'advance' | 'retreat' | 'move';

export interface RegimentDef {
  id: string;
  name: string;
  side: FieldSide;
  classId: string | null;
  maxSoldiers: number;
  frontage: number;
  spacing: number;
  speed: number;
  color: number;
  weapon: string;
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
  x: number; y: number;
  px: number; py: number;
  /** Facing in radians. Player regiments face up the screen (-PI/2), the enemy faces down (+PI/2). */
  facing: number;
  order: RegOrder;
  dest?: { x: number; y: number };
  stuckSecs: number;
  /** Soldier i occupies formation slot i; losses are filled from the rear. */
  soldiers: Soldier[];
}

export interface FieldState {
  time: number;
  tick: number;
  width: number;
  depth: number;
  regiments: Regiment[];
}

export interface FieldSetupEntry { unit: string; side?: FieldSide; x: number; y: number; soldiers?: number }

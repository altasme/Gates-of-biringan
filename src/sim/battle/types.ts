export type Side = 'player' | 'enemy';

/** Fully resolved per-soldier stats: class defaults + unit overrides (SPEC §5.2). */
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

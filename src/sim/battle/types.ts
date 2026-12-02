export type Side = 'player' | 'enemy';
export type ClassId = 'infantry' | 'archer' | 'spearman' | 'heavy' | 'support';

/** Fully resolved per-soldier definition: class defaults + unit overrides (SPEC §5.2) + roster identity. */
export interface UnitDef {
  id: string;
  name: string;
  /** Roster faction id (units.json "factions"), e.g. 'pintado' or 'aswang'. */
  faction: string;
  factionName: string;
  /** One of the five standard classes; null only for the commander. */
  classId: ClassId | null;
  /** Class label for the UI ("Infantry"). */
  classLabel: string;
  hp: number;
  dmg: number;
  atkPerSec: number;
  move: number;
  range: number;
  armor: number;
  /** Command cost to deploy one soldier. */
  deployCost: number;
  cleave: number;
  healPerSec: number;
  healRadius: number;
  tags: readonly string[];
  color: number;
  weapon: string;
  scale: number;
  /** Aerial units hover this many pixels above the ground line (view only). */
  hover: number;
}

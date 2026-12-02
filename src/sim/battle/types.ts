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
  /** Troops that come out of the base in one deploy (the roster number: Warrior 8, Archer 5, Spearman 3, Heavy 1, Support 1). */
  troops: number;
  /** Command cost of one deploy (a whole group). */
  deployCost: number;
  cleave: number;
  /** Area-of-effect attack (the Kapre): everything of the opposing side within `radius` of the struck target also takes `splash` x the damage. */
  aoe: { radius: number; splash: number } | null;
  healPerSec: number;
  healRadius: number;
  tags: readonly string[];
  color: number;
  weapon: string;
  scale: number;
  /** Aerial units hover this many pixels above the ground line (view only). */
  hover: number;
}

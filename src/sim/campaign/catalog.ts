import buildingsJson from '../../data/buildings.json';
import settlementsJson from '../../data/settlements.json';

/** Typed access to the settlement data (src/data/buildings.json, settlements.json). No numbers live in code: every value comes from here. */
export const RESOURCES = ['gold', 'lumber', 'iron', 'food'] as const;
export type Resource = (typeof RESOURCES)[number];
export type Stock = Record<Resource, number>;
export type Cost = Partial<Record<'gold' | 'lumber' | 'iron' | 'food', number>>;
export const TIER_IDS = ['smallVillage', 'largeVillage', 'town', 'city', 'capitol'] as const;
export type TierId = (typeof TIER_IDS)[number];
export const CATEGORIES = ['military', 'training', 'economy', 'agriculture', 'infrastructure', 'defense'] as const;
export type Category = (typeof CATEGORIES)[number];
export type UnitClass = 'infantry' | 'archer' | 'spearman' | 'heavy' | 'support';

export type EffectStatus = 'active' | 'pending';
export interface Effect { type: string; status: EffectStatus; resource?: Resource; resources?: Resource[]; amount?: number; capacity?: number; capacities?: Partial<Record<Resource, number>>; value?: number; class?: UnitClass; tier?: string; baseHpBonusPct?: number; gold?: number; note?: string }
export interface Requirement { building: string; level: number }
export interface LevelDef { cost: Cost; turns: number; effects: Effect[]; requires: Requirement[]; placeholder?: boolean; approved?: string; mapping?: boolean; source?: string }
/** An upgrade branch (BV-85): chosen once per building instance, mutually exclusive with its siblings, every effect PENDING unless a mechanic exists. */
export interface BranchDef { id: string; name: string; category: string; factions: string[]; description: string; effects: Effect[] }
export interface BuildingDef {
  id: string; name: string; names: Record<string, string>; category: Category; minTier: TierId; description: string; levels: LevelDef[];
  /** Faction-exclusive building (absent = shared). A shared id may still carry faction `names`/`descriptions` (a faction replacement of the same function). */
  /** BV-87: no longer available for NEW construction; existing buildings keep working and may still be upgraded. */ retired?: boolean;
  faction?: string; descriptions?: Record<string, string>; levelNames?: string[]; asset?: string; aiPriority?: number;
  /** The level that is reached by choosing a branch (default 2), and the branches on offer (filtered by faction). */
  branchLevel?: number; branches?: BranchDef[];
}
export interface TierDef { id: TierId; name: string; /** Building slots: room for NEW (non-carried) buildings. Not a cap on total retained buildings. */ buildingSlots: number; /** Simultaneous construction projects. */ constructionCapacity: number; baseStorage: Stock; basePopulationCapacity: number; placeholder?: boolean; approvedSlots?: string }
export interface TierUpgrade { from: TierId; to: TierId; population: number; resources: Cost & Partial<Stock>; buildings: Requirement[]; /** Tile improvements this settlement's territory must hold (BV-69). */ improvements?: { improvement: string; level: number }[]; placeholder?: boolean }

export const BUILDINGS = buildingsJson.buildings as unknown as BuildingDef[];
/** Building limits (existing ones only): they count every building of the scope, carried or not, plus buildings under construction. */
export const LIMITS = (buildingsJson as unknown as { limits: Record<string, { perFaction?: number; perSettlement?: number }> }).limits;
export const TIERS = settlementsJson.tiers as unknown as TierDef[];
export const TIER_UPGRADES = settlementsJson.upgrades as unknown as TierUpgrade[];
export const START = settlementsJson.start as unknown as { placeholder: boolean; population: number; inventory: Stock; name: string };
export const CANCEL_REFUND = settlementsJson.cancelRefundFraction.value;
export const DEMOLISH_REFUND = settlementsJson.demolishRefundFraction.value;
export const CAPTURE = settlementsJson.capture as unknown as { placeholder: boolean; buildingDamageChance: number; levelLoss: number; progressLossFraction: number; repairCostFraction: number };

const BY_ID = new Map(BUILDINGS.map((b) => [b.id, b]));
export const buildingDef = (id: string): BuildingDef => { const b = BY_ID.get(id); if (!b) throw new Error(`unknown building ${id}`); return b; };
export const tierDef = (id: TierId): TierDef => { const t = TIERS.find((x) => x.id === id); if (!t) throw new Error(`unknown tier ${id}`); return t; };
export const tierRank = (id: TierId): number => TIER_IDS.indexOf(id);
export const nextTier = (id: TierId): TierId | undefined => TIER_IDS[tierRank(id) + 1];
export const tierUpgradeFor = (id: TierId): TierUpgrade | undefined => TIER_UPGRADES.find((u) => u.from === id);
/** The displayed name of a building for a faction (shared mechanics, faction-specific names). */
export const displayName = (id: string, faction: string): string => { const b = buildingDef(id); return b.names[faction] ?? b.name; };
/** The name of a building at a level (faction buildings may rename their levels, e.g. Barangay Hall -> Datu's Council). */
export const levelName = (id: string, level: number, faction: string): string => buildingDef(id).levelNames?.[level - 1] ?? displayName(id, faction);
/** The faction's built-in Small Village structure id (BV-86), if any. */
export const builtInFor = (faction: string): string | undefined => (settlementsJson as unknown as { builtInStructures: Record<string, string> }).builtInStructures[faction];
export const displayDescription = (id: string, faction: string): string => { const b = buildingDef(id); return b.descriptions?.[faction] ?? b.description; };
/** Whether a faction may own/build this building type (faction-exclusive buildings only for their faction). */
export const supportsBuilding = (id: string, faction: string): boolean => { const f = buildingDef(id).faction; return f === undefined || f === '*' || f === faction; };
/** The branches a faction may choose between for this building (empty when none). */
export const branchesFor = (id: string, faction: string): BranchDef[] => (buildingDef(id).branches ?? []).filter((b) => b.factions.length === 0 || b.factions.includes(faction));
export const branchLevelOf = (id: string): number => buildingDef(id).branchLevel ?? 2;
const ASSETS = (buildingsJson as unknown as { assets: { byCategory: Record<string, string>; overrides: Record<string, string> } }).assets;
/** Art reference for a building: per-building override, else its own `asset`, else the shared placeholder for its category. */
export const buildingAsset = (id: string): string => { const b = buildingDef(id); return ASSETS.overrides[id] ?? ASSETS.byCategory[b.asset ?? b.category] ?? ASSETS.byCategory[b.category]!; };
export const emptyStock = (): Stock => ({ gold: 0, lumber: 0, iron: 0, food: 0 });

import unitsJson from '../../data/units.json';
import type { ClassId, UnitDef } from './types';

interface RawClass { label: string; hp: number; dmg: number; atkPerSec: number; move: number; range: number; armor: number; deploy: number; cleave: number; tags: string[] }
interface RawUnit {
  name: string; faction: string; class: string | null; color: string; weapon: string; scale: number; troops: number;
  stats?: Partial<Omit<RawClass, 'tags' | 'deploy' | 'label'>>; aoe?: { radius: number; splash: number }; tags?: string[]; deploy?: number; hover?: number; heal?: { perSec: number; radius: number };
}

const classes = unitsJson.classes as unknown as Record<string, RawClass>;
const factions = unitsJson.factions as unknown as Record<string, { name: string; side: 'player' | 'enemy' }>;
const rawUnits = unitsJson.units as unknown as Record<string, RawUnit>;

function resolve(id: string, raw: RawUnit): UnitDef {
  const base = raw.class ? classes[raw.class] : undefined;
  if (raw.class && !base) throw new Error(`unit ${id}: unknown class ${raw.class}`);
  const s = { hp: 1, dmg: 1, atkPerSec: 1, move: 0, range: 24, armor: 0, cleave: 1, ...(base ?? {}), ...(raw.stats ?? {}) };
  const faction = factions[raw.faction];
  return {
    id, name: raw.name, faction: raw.faction, factionName: faction?.name ?? 'Any', classId: (raw.class as ClassId | null), classLabel: base?.label ?? 'Commander',
    hp: s.hp, dmg: s.dmg, atkPerSec: s.atkPerSec, move: s.move, range: s.range, armor: s.armor, cleave: s.cleave,
    troops: raw.troops, deployCost: raw.deploy ?? base?.deploy ?? 1, healPerSec: raw.heal?.perSec ?? 0, healRadius: raw.heal?.radius ?? 0,
    tags: [...new Set([...(base?.tags ?? []), ...(raw.tags ?? [])])],
    color: parseInt(raw.color.replace('#', ''), 16), weapon: raw.weapon, scale: raw.scale, hover: raw.hover ?? 0, aoe: raw.aoe ?? null,
  };
}

export const UNIT_DEFS: Readonly<Record<string, UnitDef>> = Object.fromEntries(
  Object.entries(rawUnits).map(([id, raw]) => [id, resolve(id, raw)]),
);

/** Every unit of a faction, in roster order (Infantry, Archer, Spearman, Heavy, Support). */
export const rosterOf = (faction: string): UnitDef[] => Object.values(UNIT_DEFS).filter((u) => u.faction === faction);
export const FACTIONS = factions;

export function getDef(id: string): UnitDef {
  const d = UNIT_DEFS[id];
  if (!d) throw new Error(`unknown unit def: ${id}`);
  return d;
}

export const hasTag = (def: UnitDef, tag: string): boolean => def.tags.includes(tag);

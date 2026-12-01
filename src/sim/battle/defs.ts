import unitsJson from '../../data/units.json';
import scenariosJson from '../../data/scenarios.json';
import type { Scenario, UnitDef } from './types';

interface RawClass { hp: number; dmg: number; atkPerSec: number; move: number; range: number; armor: number; deploy: number; cleave: number; knockback?: number; tags: string[] }
interface RawUnit {
  name: string; side: 'player' | 'enemy'; class: string | null; color: string; scale: number;
  stats?: Partial<Omit<RawClass, 'tags' | 'deploy'>>; tags?: string[]; broodCost?: number; deploy?: number; heal?: { perSec: number; radius: number };
}

const classes = unitsJson.classes as unknown as Record<string, RawClass>;
const rawUnits = unitsJson.units as unknown as Record<string, RawUnit>;

function resolve(id: string, raw: RawUnit): UnitDef {
  const base = raw.class ? classes[raw.class] : undefined;
  if (raw.class && !base) throw new Error(`unit ${id}: unknown class ${raw.class}`);
  const s = { hp: 1, dmg: 1, atkPerSec: 1, move: 0, range: 24, armor: 0, cleave: 1, knockback: 0, ...(base ?? {}), ...(raw.stats ?? {}) };
  return {
    id, name: raw.name, side: raw.side, classId: raw.class,
    hp: s.hp, dmg: s.dmg, atkPerSec: s.atkPerSec, move: s.move, range: s.range, armor: s.armor, cleave: s.cleave, knockback: s.knockback ?? 0,
    healPerSec: raw.heal?.perSec ?? 0, healRadius: raw.heal?.radius ?? 0,
    deployCost: raw.deploy ?? base?.deploy ?? 1, broodCost: raw.broodCost ?? 0,
    tags: [...new Set([...(base?.tags ?? []), ...(raw.tags ?? [])])],
    color: parseInt(raw.color.replace('#', ''), 16), scale: raw.scale,
  };
}

export const UNIT_DEFS: Readonly<Record<string, UnitDef>> = Object.fromEntries(
  Object.entries(rawUnits).map(([id, raw]) => [id, resolve(id, raw)]),
);

export const SCENARIOS = scenariosJson as unknown as Record<string, Scenario>;

export function getDef(id: string): UnitDef {
  const d = UNIT_DEFS[id];
  if (!d) throw new Error(`unknown unit def: ${id}`);
  return d;
}

export const hasTag = (def: UnitDef, tag: string): boolean => def.tags.includes(tag);

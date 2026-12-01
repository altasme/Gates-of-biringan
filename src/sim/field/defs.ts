import fieldTestJson from '../../data/fieldTest.json';
import regimentsJson from '../../data/regiments.json';
import type { FieldSetup, RegimentDef } from './types';

interface RawRegiment { name: string; archetype: string; faction: string; side: 'player' | 'enemy'; class: string | null; soldiers: number; frontage: number; spacing: number; commandCost: number; color: string; weapon: string }
const raw = regimentsJson.regiments as unknown as Record<string, RawRegiment>;

export const REGIMENT_DEFS: Readonly<Record<string, RegimentDef>> = Object.fromEntries(
  Object.entries(raw).map(([id, r]) => [id, {
    id, name: r.name, archetype: r.archetype, faction: r.faction, side: r.side, classId: r.class, maxSoldiers: r.soldiers, frontage: r.frontage,
    spacing: r.spacing, commandCost: r.commandCost, color: parseInt(r.color.replace('#', ''), 16), weapon: r.weapon,
  } satisfies RegimentDef]),
);

export function getRegimentDef(id: string): RegimentDef {
  const d = REGIMENT_DEFS[id];
  if (!d) throw new Error(`unknown regiment def: ${id}`);
  return d;
}

/** The prototype test configuration (data-driven: src/data/fieldTest.json). */
export const FIELD_TEST = fieldTestJson as unknown as FieldSetup;

import regimentsJson from '../../data/regiments.json';
import type { RegimentDef } from './types';

interface RawRegiment { name: string; side: 'player' | 'enemy'; class: string | null; soldiers: number; frontage: number; spacing: number; speed: number; color: string; weapon: string }
const raw = regimentsJson.regiments as unknown as Record<string, RawRegiment>;

export const REGIMENT_DEFS: Readonly<Record<string, RegimentDef>> = Object.fromEntries(
  Object.entries(raw).map(([id, r]) => [id, {
    id, name: r.name, side: r.side, classId: r.class, maxSoldiers: r.soldiers, frontage: r.frontage,
    spacing: r.spacing, speed: r.speed, color: parseInt(r.color.replace('#', ''), 16), weapon: r.weapon,
  } satisfies RegimentDef]),
);

export function getRegimentDef(id: string): RegimentDef {
  const d = REGIMENT_DEFS[id];
  if (!d) throw new Error(`unknown regiment def: ${id}`);
  return d;
}

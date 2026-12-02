import { rosterOf } from '../battle/defs';
import type { UnitClass } from './catalog';
import { activeEffects } from './buildings';
import type { Settlement } from './state';

/** Which unit classes this settlement may recruit: the unlocks of its ACTIVE buildings (Barracks 1 Infantry, Archery Range 1 Archer, Armory 1 Spearman, Armory 2 Heavy, Warrior Academy 1 Support). */
export function unlockedClasses(s: Settlement): UnitClass[] {
  const out = new Set<UnitClass>();
  for (const x of activeEffects(s)) if (x.effect.type === 'unlockRecruit' && x.effect.class) out.add(x.effect.class);
  return [...out].sort();
}
/** The settlement faction's own unit of a class (Barracks unlocks the Infantry unit of the settlement's faction). */
export function unitFor(faction: string, cls: UnitClass): string | undefined { return rosterOf(faction).find((u) => u.classId === cls)?.id; }
/** The units this settlement can recruit now. Recruiting itself (spending Population and Gold) is a later step. */
export function recruitableUnits(s: Settlement): string[] { return unlockedClasses(s).map((c) => unitFor(s.faction, c)).filter((u): u is string => !!u); }

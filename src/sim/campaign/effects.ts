import { branchesFor, buildingDef, supportsBuilding, type Effect } from './catalog';

/**
 * BV-88 pending-effect classification (AI spending only; the player's construction options are never filtered by this).
 * A construction/upgrade option is judged by the effects it ACTUALLY gives its current owner:
 *   active   every effect of the target level (and chosen branch) is active for the owner
 *   partial  some active, some pending
 *   pending  no active effect at all (everything is pending)
 *   inactive the owner's faction does not support the building (a captured faction-exclusive building)
 * For an UPGRADE only the effects the new level ADDS count (an effect the current level already gives is not a reason to pay for the upgrade).
 */
export type EffectClass = 'active' | 'partial' | 'pending' | 'inactive';
export interface OptionRef { building: string; toLevel: number; faction: string; branch?: string; fromLevel?: number; fromBranch?: string }

const key = (e: Effect): string => JSON.stringify({ ...e, status: undefined });
const effectsAt = (building: string, level: number, faction: string, branch?: string): Effect[] => {
  const def = buildingDef(building), lv = level >= 1 ? def.levels[level - 1]?.effects ?? [] : [];
  const br = branch ? branchesFor(building, faction).find((b) => b.id === branch)?.effects ?? [] : [];
  return [...lv, ...br];
};
export function classifyOption(o: OptionRef): EffectClass {
  if (!supportsBuilding(o.building, o.faction)) return 'inactive';
  const now = effectsAt(o.building, o.toLevel, o.faction, o.branch);
  const had = new Set((o.fromLevel ? effectsAt(o.building, o.fromLevel, o.faction, o.fromBranch) : []).filter((e) => e.status === 'active').map(key));
  const added = now.filter((e) => !had.has(key(e)) || e.status === 'pending');
  const act = added.filter((e) => e.status === 'active').length;
  if (!added.length || act === 0) return 'pending';
  return act === added.length ? 'active' : 'partial';
}
/** May the AI spend on this option? Only when at least one effect is active for the owner (active or partial). */
export const aiMayInvest = (o: OptionRef): boolean => { const c = classifyOption(o); return c === 'active' || c === 'partial'; };

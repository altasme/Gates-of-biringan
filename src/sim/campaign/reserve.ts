import behaviourJson from '../../data/aiBehaviour.json';
import { buildingDef, tierUpgradeFor, type Cost, type Resource } from './catalog';
import { factionCeiling, factionStock } from './inventory';
import { freeSlots, levelOf, managed, populationCapacity, tierRequirements } from './buildings';
import { IMPROVEMENTS, availableTo, canBuildImprovement, improvementDef, improvementRequirement, improvementsOf, territoryOf } from './territory';
import type { OverworldState, Settlement } from './state';

/**
 * BV-88 AI Gold reserve (approved). The AI keeps Gold toward the FULL cost of the next settlement tier: the tier's Gold plus the Gold of every unmet prerequisite
 * (building levels and improvement levels still to be paid for; work already paid for counts as done). Optional spending may not take stock below this reserve.
 * With several settlements the goal is the one that is cheapest to finish (the most achievable); it is recalculated every turn, so a change of requirements,
 * ownership or stock (an upgrade, a capture, spending, income) changes it immediately. The reserve is RELEASED (zero) while the upgrade is blocked or unreachable:
 *   - the faction's Gold ceiling cannot hold the tier's Gold, or the settlement's population capacity is below the required population;
 *   - an unmet prerequisite cannot be built at all (no free slot / no eligible hex), or the Lumber/Iron the tier needs cannot be produced (none held, no source possible).
 * No "turns to reach" horizon is applied (that would be an invented number); `releasedReason` says why a reserve was released.
 */
export const RESERVE = (behaviourJson as unknown as { goldReserve: { floorFraction: number; emergencyRadius: number; exemptTierPrerequisites: boolean } }).goldReserve;
export interface ReserveGoal { settlementId: string; gold: number; tierGold: number; prerequisiteGold: number; upgradeReady: boolean }
export interface ReserveReport { gold: number; goal?: ReserveGoal; releasedReason?: string; floor: number }

/** Is there a hex in the territory where this improvement could be built, ignoring what it costs? (Affordability is not a reason the upgrade is blocked.) */
const hasSite = (state: OverworldState, s: Settlement, id: string): boolean => territoryOf(state, s.id).some((h) => { const r = canBuildImprovement(state, h, id, s.faction); return r.ok || r.reasons.every((x) => /^Not enough/.test(x)); });
const goldOf = (c: Cost): number => c.gold ?? 0;
/** Gold still to pay for the unmet prerequisites of the tier upgrade (levels under construction are already paid). */
export function prerequisiteGold(state: OverworldState, s: Settlement): number {
  const up = tierUpgradeFor(s.tier); if (!up) return 0; let sum = 0;
  for (const r of up.buildings) {
    const def = buildingDef(r.building); const inProject = Math.max(0, ...s.projects.filter((p) => p.building === r.building).map((p) => p.toLevel));
    for (let l = Math.max(levelOf(s, r.building), inProject); l < r.level; l++) sum += goldOf(def.levels[l]!.cost);
  }
  for (const r of up.improvements ?? []) {
    const need = improvementRequirement(state, s, r); if (need.met || !need.id) continue; const def = improvementDef(need.id);
    const building = Math.max(0, ...improvementsOf(state, s.id).filter((x) => x.improvement.id === need.id).map((x) => x.improvement.build?.toLevel ?? 0));
    for (let l = Math.max(need.have, building); l < r.level; l++) sum += goldOf(def.levels[l]!.cost);
  }
  return sum;
}
/** The Gold ceiling once the tier's unmet prerequisite buildings are built (a Warehouse level adds its own storage, replacing the level below): a ceiling that a prerequisite raises is not a block. */
function projectedGoldCeiling(state: OverworldState, s: Settlement): number {
  let gain = 0; const up = tierUpgradeFor(s.tier); const cap = (id: string, level: number): number => (level < 1 ? 0 : buildingDef(id).levels[level - 1]!.effects.filter((e) => e.type === 'storage' && e.status === 'active' && e.resources?.includes('gold')).reduce((n, e) => n + (e.capacity ?? 0), 0));
  for (const r of up?.buildings ?? []) gain += Math.max(0, cap(r.building, r.level) - cap(r.building, levelOf(s, r.building)));
  return factionCeiling(state, s.faction, 'gold') + gain;
}
/** Why the next upgrade of this settlement is blocked or unreachable (undefined = reasonably achievable). */
export function blockedReason(state: OverworldState, s: Settlement): string | undefined {
  const up = tierUpgradeFor(s.tier); if (!up) return 'no next tier';
  if (projectedGoldCeiling(state, s) < goldOf(up.resources)) return 'Gold storage ceiling below the tier Gold';
  if (populationCapacity(s) < up.population) return 'population capacity below the required population';
  for (const r of up.buildings) {
    if (levelOf(s, r.building) >= r.level || s.projects.some((p) => p.building === r.building)) continue;
    if (!s.buildings.some((b) => b && b.id === r.building) && freeSlots(s) === 0 && !s.buildings.some((b, i) => b === null && !s.projects.some((p) => p.slot === i))) return `no slot for ${r.building}`;
  }
  for (const r of up.improvements ?? []) {
    const need = improvementRequirement(state, s, r); if (need.met || !need.id) continue;
    const have = improvementsOf(state, s.id).some((x) => x.improvement.id === need.id);
    if (!have && !hasSite(state, s, need.id)) return `no eligible hex for ${need.id}`;
  }
  for (const res of ['lumber', 'iron'] as Resource[]) {
    const need = up.resources[res] ?? 0; if (need <= factionStock(state, s.faction, res)) continue;
    const producers = IMPROVEMENTS.filter((d) => d.resource === res && availableTo(d, s.faction));
    const producing = improvementsOf(state, s.id).some((x) => improvementDef(x.improvement.id).resource === res), possible = producers.some((d) => hasSite(state, s, d.id));
    if (res === 'iron' && !producing && !possible) return 'no Iron source possible';
  }
  return undefined;
}
/** The Gold the faction reserves this turn (0 when released) and the floor urgent defence must respect (floorFraction of it). */
export function goldReserve(state: OverworldState, faction: string): ReserveReport {
  let goal: ReserveGoal | undefined, reason: string | undefined;
  for (const s of Object.values(state.settlements).filter((x) => x.faction === faction && managed(x) && !state.occupations?.[x.id])) {
    const up = tierUpgradeFor(s.tier); if (!up) continue;
    const why = blockedReason(state, s); if (why) { reason ??= why; continue; }
    const pre = prerequisiteGold(state, s), total = goldOf(up.resources) + pre;
    if (!goal || total < goal.gold) goal = { settlementId: s.id, gold: total, tierGold: goldOf(up.resources), prerequisiteGold: pre, upgradeReady: tierRequirements(state, s).ok };
  }
  const gold = goal?.gold ?? 0;
  return { gold, goal, releasedReason: goal ? undefined : reason, floor: Math.floor(gold * RESERVE.floorFraction) };
}

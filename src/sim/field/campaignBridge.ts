import { getDef } from '../battle/defs';
import type { Army } from '../campaign/state';
import type { BroodConfig, FieldSetup } from './types';

/**
 * The campaign army that fights a battle, captured as an immutable snapshot (spec 12). The campaign map is the source of truth: a Siege Defense
 * against a human faction uses the attacking army's real squads and soldier counts, never a generated army and never more than was committed.
 * This only builds the battle's input; writing survivors and losses back to the campaign army is NOT done here (undecided rule, see DECISIONS).
 */
export interface ArmySnapshot { readonly armyId: string; readonly faction: string; readonly squads: readonly { readonly squadId: string; readonly unitId: string; readonly soldiers: number }[] }

export function snapshotArmy(army: Army): ArmySnapshot {
  return Object.freeze({ armyId: army.id, faction: army.faction, squads: Object.freeze(army.squads.map((q) => Object.freeze({ squadId: q.id, unitId: q.unitId, soldiers: q.soldiers }))) });
}
export const committedTroops = (a: ArmySnapshot): number => a.squads.reduce((n, q) => n + q.soldiers, 0);

/** The attacking (or enemy) army as the battle's enemy pool: exact soldiers per unit type, in roster order, nothing added. */
export function snapshotToPool(a: ArmySnapshot): NonNullable<BroodConfig['pool']> {
  const byUnit = new Map<string, number>();
  for (const q of a.squads) byUnit.set(q.unitId, (byUnit.get(q.unitId) ?? 0) + q.soldiers);
  return [...byUnit.entries()].sort(([x], [y]) => (x < y ? -1 : 1)).map(([unit, soldiers]) => ({ unit, soldiers }));
}

/** The defending (or attacking) player's army as deployable groups: every squad is one deployment bringing exactly its soldiers. */
export function snapshotToPlayer(a: ArmySnapshot, withCommander = true): FieldSetup['player'] {
  const out: FieldSetup['player'] = withCommander ? [{ unit: 'commander', available: 1, enabled: true }] : [];
  for (const q of a.squads) { getDef(q.unitId); out.push({ unit: q.unitId, available: 1, troops: q.soldiers, enabled: true }); }
  return out;
}

/**
 * NOT IMPLEMENTED (BV-62 rule 4): writing a siege defense's survivors and losses back to the campaign army. Do not report it as done.
 * What exists: `ArmySnapshot` (immutable, keeps the army and squad ids), `Soldier.group` (each soldier knows the deployment that brought it out) and
 * `committedAccounting` (eliminated and surviving attackers). What is missing, in order: (1) a map from a battle deployment (reserve id) to its
 * campaign squad id, which `snapshotToPlayer` does not yet record; (2) per-squad casualty counts from the battle (today `resultOf` only totals them);
 * (3) an `applyBattleResult`-style function for the overworld state that edits the Army/Squad data of both sides, keeping army and squad ids; (4) the
 * unapproved rules it needs (is an emptied squad removed, what the attacker's survivors do, retreat, recovery): none may be invented.
 */
export const RECONCILIATION_IMPLEMENTED = false;

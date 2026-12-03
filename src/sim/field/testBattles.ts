import siegeJson from '../../data/siegeTest.json';
import { rosterOf } from '../battle/defs';
import { FIELD_TEST } from './defs';
import { snapshotToPool, type ArmySnapshot } from './campaignBridge';
import type { BattleType, EnemyFactionType, FieldSetup } from './types';

/**
 * The six playable test battles (3 battle types x Aswang or human enemy) for the browser and for tests. The player's army and the Aswang
 * pool are the existing field test; the human enemy is a Kingdom of Lusong army. Portal and Wall health and the defense timer are UNAPPROVED
 * placeholders (src/data/siegeTest.json). A real siege defense gets its attackers from the campaign army (see campaignBridge.ts).
 */
export const SIEGE_TEST = siegeJson as unknown as { portalHp: number; wallHp: number; defenseSecs: number };
export const TEST_ENEMY_FACTION = 'tagalog';

/** The spec's example attacking army: 20 Infantry, 10 Archers, 5 Spearmen, 2 Heavy, 1 Support = 38 troops, as campaign squads. */
export function sampleAttackingArmy(faction = TEST_ENEMY_FACTION): ArmySnapshot {
  const unit = (cls: string): string => rosterOf(faction).find((u) => u.classId === cls)!.id;
  const squads: { squadId: string; unitId: string; soldiers: number }[] = [];
  const add = (cls: string, sizes: number[]): void => { for (const n of sizes) squads.push({ squadId: `t-${squads.length + 1}`, unitId: unit(cls), soldiers: n }); };
  add('infantry', [8, 8, 4]); add('archer', [5, 5]); add('spearman', [3, 2]); add('heavy', [1, 1]); add('support', [1]);
  return { armyId: 'test-attackers', faction, squads };
}

export function testBattle(type: BattleType, enemy: EnemyFactionType): FieldSetup & { faction: string } {
  const s = structuredClone(FIELD_TEST); s.battle = { type, enemyFactionType: enemy };
  if (enemy === 'HUMAN') { s.enemy = { ...s.enemy, pool: snapshotToPool(sampleAttackingArmy()), leader: { unit: 'commander', x: s.enemy.leader?.x ?? 3540 } }; s.enemyFaction = TEST_ENEMY_FACTION; }
  if (type === 'SIEGE_ATTACK') s.baseObjective = enemy === 'ASWANG' ? { kind: 'portal', hp: SIEGE_TEST.portalHp } : { kind: 'wall', hp: SIEGE_TEST.wallHp };
  if (type === 'SIEGE_DEFENSE' && enemy === 'ASWANG') s.defense = { durationSecs: SIEGE_TEST.defenseSecs };
  if (type === 'SIEGE_DEFENSE' && enemy === 'HUMAN') s.campaignBattleId = 'test-siege-defense';
  return s;
}

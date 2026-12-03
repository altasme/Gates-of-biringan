import { enemyCommittedRemaining, enemyTroopsOnField, broodLeft, playerTroops } from './FieldSim';
import type { FieldState } from './types';

/**
 * Committed-army accounting for a battle (spec 5.2): total committed, deployed, undeployed, eliminated and surviving deployed troops, kept
 * separately. The enemy Commander is not a troop. `undeployed` is what is physically still to send; after the leader dies under the
 * unresolved 'stop' option those troops no longer count towards the objective (`remaining` shows what the objective counts).
 */
export interface Accounting { committed: number; deployed: number; undeployed: number; eliminated: number; survivingDeployed: number; remaining: number }
export function committedAccounting(s: FieldState): Accounting {
  const undeployed = broodLeft(s), survivingDeployed = enemyTroopsOnField(s), deployed = s.committed - undeployed;
  return { committed: s.committed, deployed, undeployed, eliminated: deployed - survivingDeployed, survivingDeployed, remaining: enemyCommittedRemaining(s) };
}

/** Seconds left of the siege-defense timer, rounded up for display (undefined when the battle has none). */
export const timeRemaining = (s: FieldState): number | undefined => (s.defenseTimer === undefined ? undefined : Math.ceil(s.defenseTimer));
const clock = (secs: number): string => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;

/**
 * The objective HUD text for the active battle (spec section 11), independent of Phaser so it is testable.
 * The wording follows the specification for each battle type.
 */
export function objectiveLines(s: FieldState): string[] {
  const aswang = s.battle.enemyFactionType === 'ASWANG', mine = `PLAYER TROOPS: ${playerTroops(s)}`;
  switch (s.battle.type) {
    case 'SIEGE_ATTACK': {
      const o = s.baseObjective, hp = o ? `${Math.ceil(o.hp)} / ${o.maxHp}` : '0 / 0';
      return aswang ? ['OBJECTIVE: DESTROY THE PORTAL', `PORTAL HEALTH: ${hp}`, mine] : ['OBJECTIVE: BREACH THE WALLS', `WALL HEALTH: ${hp}`, mine];
    }
    case 'SIEGE_DEFENSE': {
      const mineD = `DEFENDING TROOPS: ${playerTroops(s)}`;
      if (aswang) return ['OBJECTIVE: SURVIVE', `TIME REMAINING: ${clock(timeRemaining(s) ?? 0)}`, mineD];
      const a = committedAccounting(s);
      return ['OBJECTIVE: ELIMINATE THE ATTACKING ARMY', `COMMITTED: ${a.committed}  DEPLOYED: ${a.deployed}`, `UNDEPLOYED: ${a.undeployed}  REMAINING: ${a.remaining}`, mineD];
    }
    default:
      if (!s.leaderId) return [`Soldiers on field ${s.soldiers.length}`];
      return aswang ? ['OBJECTIVE: DEFEAT THE ASWANG LORD', mine] : ['OBJECTIVE: DEFEAT THE COMMANDER', `ENEMY TROOPS: ${enemyCommittedRemaining(s)}`, mine];
  }
}

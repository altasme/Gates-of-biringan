import { balance } from '../../data/types';
import { hasTag } from './defs';
import { matchupMultiplier, type MatchupData, MATCHUPS } from './matchups';
import type { UnitDef } from './types';

const B = balance.battle;

/**
 * Per-hit damage (SPEC §5.2): armor is a flat reduction with a minimum of 1; Spearmen double vs Large; Archers halve in melee;
 * and the class matchup multiplier (src/data/matchups.json, centralised) applies to the attack before armor.
 */
export function damageBetween(a: UnitDef, t: UnitDef, dist: number, mult = 1, matchups: MatchupData = MATCHUPS): number {
  let dmg = a.dmg * mult * matchupMultiplier(a, t, matchups);
  if (hasTag(a, 'antiLarge') && hasTag(t, 'large')) dmg *= 2;
  if (hasTag(a, 'ranged') && dist <= B.meleeThreshold) dmg *= 0.5;
  return Math.max(1, dmg - t.armor);
}

/** Aswang Frenzy (SPEC §5.5): every 25 points is +10% attack rate and move speed, for units tagged 'frenzy'. */
export function frenzyMultiplier(def: UnitDef, frenzy: number): number {
  return hasTag(def, 'frenzy') ? 1 + B.frenzy.bonusPerStep * Math.floor(frenzy / B.frenzy.stepSize) : 1;
}

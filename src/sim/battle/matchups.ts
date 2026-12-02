import matchupsJson from '../../data/matchups.json';
import type { ClassId, UnitDef } from './types';

export type Matchup = 'strong' | 'weak' | 'neutral';

interface MatchupData {
  classes: ClassId[];
  relations: Record<ClassId, { strong: ClassId[]; weak: ClassId[] }>;
  multipliers: { strong: number; weak: number };
  proposed: { strong: number; weak: number };
  targeting: { preferAdvantaged: boolean };
}

/**
 * The one place class matchups live (director addendum). Units never carry matchup logic: they only have a class, and every
 * faction's units, the Aswang included, inherit the relations below through it. Faction abilities may modify these later,
 * but must not silently replace them.
 */
export const MATCHUPS = matchupsJson as unknown as MatchupData;

/** How a class fares against another class. Same-class and unlisted pairs, and units without a class, are neutral. */
export function matchupBetween(attacker: ClassId | null, target: ClassId | null, data: MatchupData = MATCHUPS): Matchup {
  if (!attacker || !target) return 'neutral';
  const r = data.relations[attacker];
  if (r.strong.includes(target)) return 'strong';
  if (r.weak.includes(target)) return 'weak';
  return 'neutral';
}

/** Damage multiplier from the matchup, from the configured (active) values. */
export function matchupMultiplier(a: UnitDef, t: UnitDef, data: MatchupData = MATCHUPS): number {
  const m = matchupBetween(a.classId, t.classId, data);
  return m === 'strong' ? data.multipliers.strong : m === 'weak' ? data.multipliers.weak : 1;
}

/** Ordering key for target choice: advantaged targets first, then neutral, then disadvantaged. */
export function targetRank(a: UnitDef, t: UnitDef, data: MatchupData = MATCHUPS): number {
  if (!data.targeting.preferAdvantaged) return 0;
  const m = matchupBetween(a.classId, t.classId, data);
  return m === 'strong' ? 0 : m === 'neutral' ? 1 : 2;
}

export type { MatchupData };

import { describe, expect, it } from 'vitest';
import matchupsJson from '../../data/matchups.json';
import unitsJson from '../../data/units.json';
import { getDef, UNIT_DEFS } from './defs';
import { MATCHUPS, matchupBetween, matchupMultiplier, targetRank, type MatchupData } from './matchups';
import { damageBetween } from './rules';
import type { ClassId } from './types';

const CLASSES: ClassId[] = ['infantry', 'archer', 'spearman', 'heavy', 'support'];
/** The director's table (ADDENDUM: CLASS MATCHUP & COUNTER SYSTEM). */
const TABLE: Record<ClassId, { strong: ClassId[]; weak: ClassId[] }> = {
  infantry: { strong: ['support', 'spearman'], weak: ['archer', 'heavy'] },
  archer: { strong: ['infantry', 'support'], weak: ['spearman', 'heavy'] },
  spearman: { strong: ['archer', 'heavy'], weak: ['infantry', 'support'] },
  heavy: { strong: ['infantry', 'archer'], weak: ['spearman', 'support'] },
  support: { strong: ['heavy', 'spearman'], weak: ['infantry', 'archer'] },
};

describe('class matchups: centralised data', () => {
  it.each(CLASSES)('%s: every listed strong and weak relationship', (a) => {
    for (const t of TABLE[a].strong) expect(matchupBetween(a, t)).toBe('strong');
    for (const t of TABLE[a].weak) expect(matchupBetween(a, t)).toBe('weak');
  });
  it('every other pairing is neutral: same-class and anything not listed', () => {
    for (const a of CLASSES) for (const t of CLASSES) {
      const listed = TABLE[a].strong.includes(t) || TABLE[a].weak.includes(t);
      if (!listed) expect(matchupBetween(a, t)).toBe('neutral');
    }
    for (const a of CLASSES) expect(matchupBetween(a, a)).toBe('neutral');
    expect(matchupBetween(null, 'heavy')).toBe('neutral'); expect(matchupBetween('heavy', null)).toBe('neutral'); // the commander has no class
  });
  it('the table is consistent: A strong against B exactly when B is weak against A', () => {
    for (const a of CLASSES) { for (const t of MATCHUPS.relations[a].strong) expect(MATCHUPS.relations[t].weak).toContain(a); for (const t of MATCHUPS.relations[a].weak) expect(MATCHUPS.relations[t].strong).toContain(a); }
  });
  it('each class has exactly two strong and two weak matchups', () => {
    for (const a of CLASSES) { expect(MATCHUPS.relations[a].strong).toHaveLength(2); expect(MATCHUPS.relations[a].weak).toHaveLength(2); }
  });
  it('units carry no matchup logic: it lives only in matchups.json, and units only have a class', () => {
    expect(JSON.stringify(unitsJson)).not.toMatch(/strong|weak|counter|matchup/i);
    expect(Object.keys(matchupsJson)).toEqual(expect.arrayContaining(['relations', 'multipliers', 'proposed', 'targeting']));
  });
  it('every faction unit, the Aswang included, inherits its class matchups: same class, same result against any unit', () => {
    const units = Object.values(UNIT_DEFS).filter((u) => u.classId);
    for (const a of units) for (const t of units) {
      const ref = units.find((x) => x.classId === a.classId)!, reft = units.find((x) => x.classId === t.classId)!;
      expect(matchupBetween(a.classId, t.classId)).toBe(matchupBetween(ref.classId, reft.classId));
    }
    expect(matchupBetween(getDef('manananggal').classId, getDef('pintado_warrior').classId)).toBe('strong'); // Aswang Archer vs a Pintado Infantry
    expect(matchupBetween(getDef('corrupted_soul').classId, getDef('kapre').classId)).toBe('weak');
  });
});

describe('class matchups: effect on combat', () => {
  const warrior = getDef('tagalog_warrior'), bowman = getDef('tagalog_bowman'), spearman = getDef('tagalog_spearman'), champion = getDef('tagalog_champion');
  const withValues = (strong: number, weak: number): MatchupData => ({ ...(MATCHUPS as MatchupData), multipliers: { strong, weak } });
  it('the active multipliers are neutral until the director approves numbers (no silent balance change)', () => {
    expect(MATCHUPS.multipliers).toMatchObject({ strong: 1, weak: 1 });
    expect(matchupMultiplier(warrior, getDef('tagalog_conjurer'))).toBe(1);
    const before = damageBetween(warrior, getDef('tagalog_conjurer'), 24);
    expect(before).toBe(10); // Infantry 10 dmg, Support armor 0, unchanged
  });
  it('the multipliers are configurable data: strong attacks hit harder, weak attacks softer, neutral unchanged', () => {
    const d = withValues(1.25, 0.8);
    expect(damageBetween(warrior, getDef('tagalog_conjurer'), 24, 1, d)).toBeCloseTo(12.5, 6); // Infantry strong vs Support
    expect(damageBetween(warrior, bowman, 24, 1, d)).toBeCloseTo(8, 6); // Infantry weak vs Archer
    expect(damageBetween(warrior, warrior, 24, 1, d)).toBe(10); // same class: neutral
    expect(damageBetween(spearman, champion, 24, 1, d)).toBeCloseTo(9 * 1.25 - 4, 6); // Spearman strong vs Heavy, armor still flat after
  });
  it('a favourable matchup raises damage but keeps the minimum of 1 and flat armor', () => {
    expect(damageBetween(bowman, champion, 300, 1, withValues(1.25, 0.8))).toBeGreaterThanOrEqual(1);
    expect(damageBetween(warrior, champion, 24, 0.01, withValues(1.25, 0.8))).toBe(1);
  });
  it('target preference: advantaged classes first, then neutral, then disadvantaged', () => {
    expect(targetRank(bowman, warrior)).toBe(0); expect(targetRank(bowman, bowman)).toBe(1); expect(targetRank(bowman, spearman)).toBe(2);
    const off: MatchupData = { ...(MATCHUPS as MatchupData), targeting: { preferAdvantaged: false } };
    expect(targetRank(bowman, warrior, off)).toBe(0); expect(targetRank(bowman, spearman, off)).toBe(0);
  });
});

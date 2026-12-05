import { describe, expect, it } from 'vitest';
import matchupsJson from '../../data/matchups.json';
import unitsJson from '../../data/units.json';
import { getDef, UNIT_DEFS } from './defs';
import { MATCHUPS, matchupBetween, matchupMultiplier, targetRank, type MatchupData } from './matchups';
import { damageBetween } from './rules';
import type { ClassId } from './types';

const CLASSES: ClassId[] = ['melee', 'ranged', 'polearm', 'tank', 'magic'];
/** The director's matrix (Unit Class System v2.0): row = ATTACKING class, column = DEFENDING class; the same-class cells are neutral. */
const MATRIX: Record<ClassId, Record<ClassId, 'strong' | 'weak' | 'neutral'>> = {
  melee: { melee: 'neutral', ranged: 'strong', polearm: 'weak', tank: 'weak', magic: 'strong' },
  ranged: { melee: 'weak', ranged: 'neutral', polearm: 'strong', tank: 'weak', magic: 'strong' },
  polearm: { melee: 'strong', ranged: 'weak', polearm: 'neutral', tank: 'weak', magic: 'neutral' },
  tank: { melee: 'neutral', ranged: 'neutral', polearm: 'neutral', tank: 'neutral', magic: 'weak' },
  magic: { melee: 'neutral', ranged: 'weak', polearm: 'neutral', tank: 'strong', magic: 'neutral' },
};

describe('class matchups: the Unit Class System v2.0 matrix', () => {
  it.each(CLASSES)('%s attacking: every one of the five defending classes', (a) => {
    for (const t of CLASSES) expect(matchupBetween(a, t), `${a} vs ${t}`).toBe(MATRIX[a][t]);
  });
  it('all 25 pairings are covered, the commander (no class) is always neutral', () => {
    expect(CLASSES.length * CLASSES.length).toBe(25);
    for (const c of CLASSES) { expect(matchupBetween(null, c)).toBe('neutral'); expect(matchupBetween(c, null)).toBe('neutral'); }
    expect(matchupBetween(null, null)).toBe('neutral');
  });
  it('the class names in the data are exactly the five new ones and no old identifier is left', () => {
    expect(MATCHUPS.classes).toEqual(CLASSES); expect(Object.keys(MATCHUPS.relations)).toEqual(CLASSES);
    expect(JSON.stringify(matchupsJson)).not.toMatch(/infantry|archer|spearman|heavy|support/);
    expect(Object.keys(unitsJson.classes)).toEqual(expect.arrayContaining(CLASSES)); expect(Object.keys(unitsJson.classes)).toHaveLength(5);
  });
  it('the spec relationships by class: strengths, weaknesses and the specialist axis', () => {
    expect(MATCHUPS.relations.melee).toEqual({ strong: ['ranged', 'magic'], weak: ['polearm', 'tank'] });
    expect(MATCHUPS.relations.ranged).toEqual({ strong: ['polearm', 'magic'], weak: ['melee', 'tank'] });
    expect(MATCHUPS.relations.polearm).toEqual({ strong: ['melee'], weak: ['ranged', 'tank'] });
    expect(MATCHUPS.relations.tank).toEqual({ strong: [], weak: ['magic'] });
    expect(MATCHUPS.relations.magic).toEqual({ strong: ['tank'], weak: ['ranged'] });
    for (const a of ['melee', 'ranged', 'polearm'] as ClassId[]) expect(matchupBetween(a, 'tank')).toBe('weak'); // Tank resists every conventional physical class
    expect(matchupBetween('magic', 'tank')).toBe('strong'); expect(matchupBetween('tank', 'magic')).toBe('weak');
  });
  it('units carry no matchup logic: it lives only in matchups.json, and units only have a class', () => {
    expect(JSON.stringify(unitsJson)).not.toMatch(/strong|weak|counter|matchup/i);
    expect(Object.keys(matchupsJson)).toEqual(expect.arrayContaining(['relations', 'multipliers', 'targeting']));
  });
  it('every faction unit, the Aswang included, inherits its class matchups: same class, same result against any unit', () => {
    const units = Object.values(UNIT_DEFS).filter((u) => u.classId);
    for (const a of units) for (const t of units) {
      const ref = units.find((x) => x.classId === a.classId)!, reft = units.find((x) => x.classId === t.classId)!;
      expect(matchupBetween(a.classId, t.classId)).toBe(matchupBetween(ref.classId, reft.classId));
    }
    expect(matchupBetween(getDef('manananggal').classId, getDef('pintado_warrior').classId)).toBe('weak'); // Aswang Ranged vs a Pintado Melee
    expect(matchupBetween(getDef('corrupted_soul').classId, getDef('kapre').classId)).toBe('weak'); // Aswang Melee vs the Kapre (Tank)
  });
});

describe('class matchups: effect on combat', () => {
  const warrior = getDef('tagalog_warrior'), bowman = getDef('tagalog_bowman'), spearman = getDef('tagalog_spearman'), champion = getDef('tagalog_champion');
  const withValues = (strong: number, weak: number): MatchupData => ({ ...(MATCHUPS as MatchupData), multipliers: { strong, weak } });
  it('the director-approved multipliers are active: advantage 1.25, disadvantage 0.8, applied once in damageBetween', () => {
    expect(MATCHUPS.multipliers).toMatchObject({ strong: 1.25, weak: 0.8 });
    expect(matchupMultiplier(warrior, getDef('tagalog_conjurer'))).toBe(1.25); // Melee strong vs Magic (confirmed)
    expect(matchupMultiplier(warrior, spearman)).toBe(0.8);
    expect(matchupMultiplier(warrior, warrior)).toBe(1);
    expect(damageBetween(warrior, getDef('tagalog_conjurer'), 24)).toBeCloseTo(12.5, 6); // once, not squared: 10 x 1.25, Magic armor 0
  });
  it('the multipliers are configurable data: strong attacks hit harder, weak attacks softer, neutral unchanged', () => {
    const d = withValues(1.25, 0.8);
    expect(damageBetween(warrior, getDef('tagalog_conjurer'), 24, 1, d)).toBeCloseTo(12.5, 6); // Melee strong vs Magic
    expect(damageBetween(warrior, bowman, 24, 1, d)).toBeCloseTo(12.5, 6); // Melee strong vs Ranged
    expect(damageBetween(warrior, spearman, 24, 1, d)).toBeCloseTo(7, 6); // Melee weak vs Polearm (10 x 0.8 - armor 1)
    expect(damageBetween(warrior, warrior, 24, 1, d)).toBe(10); // same class: neutral
    expect(damageBetween(spearman, champion, 24, 1, d)).toBeCloseTo(Math.max(1, 9 * 0.8 - 4), 6); // Polearm weak vs Tank, armor still flat after
  });
  it('a favourable matchup raises damage but keeps the minimum of 1 and flat armor', () => {
    expect(damageBetween(bowman, champion, 300, 1, withValues(1.25, 0.8))).toBeGreaterThanOrEqual(1);
    expect(damageBetween(warrior, champion, 24, 0.01, withValues(1.25, 0.8))).toBe(1);
  });
  it('target preference: advantaged classes first, then neutral, then disadvantaged', () => {
    expect(targetRank(bowman, spearman)).toBe(0); expect(targetRank(bowman, bowman)).toBe(1); expect(targetRank(bowman, warrior)).toBe(2); // Ranged: strong vs Polearm, neutral vs Ranged, weak vs Melee
    const off: MatchupData = { ...(MATCHUPS as MatchupData), targeting: { preferAdvantaged: false } };
    expect(targetRank(bowman, warrior, off)).toBe(0); expect(targetRank(bowman, spearman, off)).toBe(0);
  });
});

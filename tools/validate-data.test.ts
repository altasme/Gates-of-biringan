import { describe, expect, it } from 'vitest';
import balance from '../src/data/balance.json';
import fieldTest from '../src/data/fieldTest.json';
import matchups from '../src/data/matchups.json';
import units from '../src/data/units.json';
import aiBehaviour from '../src/data/aiBehaviour.json';
import { validateAiBehaviour, validateAll, validateBalance, validateFieldTest, validateMatchups, validateStrings, validateUnits } from './validate-data';

describe('validate-data', () => {
  it('accepts the shipped data', () => { expect(validateAll()).toEqual([]); });
  it('catches a missing field', () => {
    const bad = structuredClone(balance) as Record<string, unknown>; delete bad.army;
    expect(validateBalance(bad).join()).toMatch(/army\.maxSoldiers/);
  });
  it('catches an out-of-range value and a typo-string', () => {
    const bad = structuredClone(balance); bad.army.maxSoldiers = 0; (bad.battle as Record<string, unknown>).stepHz = '20';
    expect(validateBalance(bad)).toHaveLength(2);
  });
  it('rejects empty strings', () => { expect(validateStrings({ a: '' })).toHaveLength(1); });
  it('catches unknown classes, factions and missing standard classes in the roster', () => {
    const bad = structuredClone(units) as unknown as { units: Record<string, { class: string | null; faction: string }> };
    bad.units.pintado_warrior!.class = 'infantri'; bad.units.moro_ranger!.faction = 'mooro'; (bad.units.moro_ranger as unknown as { troops: number }).troops = 0;
    const msgs = validateUnits(bad).join('|');
    expect(msgs).toMatch(/unknown class infantri/); expect(msgs).toMatch(/unknown faction mooro/); expect(msgs).toMatch(/troops must be an integer/); expect(msgs).toMatch(/faction pintado: needs exactly one melee/);
  });
  it('validates the battle test config: unknown units, wrong faction, bad numbers', () => {
    expect(validateFieldTest(fieldTest, units)).toEqual([]);
    const bad = structuredClone(fieldTest) as unknown as { player: { unit: string }[]; command: { start: number }; enemy: { pool: { unit: string; regiments: number }[]; baseWaveSize: number; waveInterval: number; waveIntervalJitter: number } };
    bad.player[1]!.unit = 'pintado_warrior_x'; bad.player[2]!.unit = 'corrupted_soul'; bad.command.start = 99; bad.enemy.pool[0]!.unit = 'pintado_warrior'; bad.enemy.pool[1]!.regiments = 0; bad.enemy.baseWaveSize = 0; bad.enemy.waveIntervalJitter = 99;
    const msgs = validateFieldTest(bad, units).join('|');
    expect(msgs).toMatch(/unknown unit pintado_warrior_x/); expect(msgs).toMatch(/belongs to the Aswang/); expect(msgs).toMatch(/exceeds/); expect(msgs).toMatch(/not an Aswang unit/); expect(msgs).toMatch(/regiments must be an integer/); expect(msgs).toMatch(/smaller than waveInterval/); expect(msgs).toMatch(/baseWaveSize/);
  });
  it('validates the class matchup table: complete, in range, never both strong and weak', () => {
    expect(validateMatchups(matchups)).toEqual([]);
    const bad = structuredClone(matchups) as unknown as { relations: Record<string, { strong: string[]; weak: string[] }>; multipliers: { strong: number } };
    bad.relations.melee!.strong.push('tank'); bad.relations.ranged!.weak = ['ranged']; bad.multipliers.strong = 9;
    const msgs = validateMatchups(bad).join('|');
    expect(msgs).toMatch(/tank is both strong and weak/); expect(msgs).toMatch(/invalid target ranged/); expect(msgs).toMatch(/multipliers.strong/);
  });
});

describe('validate-data: AI spending priorities', () => {
  const base = () => JSON.parse(JSON.stringify(aiBehaviour));
  it('accepts the shipped configuration', () => { expect(validateAiBehaviour(aiBehaviour)).toEqual([]); });
  it('rejects a priority list that drops or repeats a priority', () => { const d = base(); d.spending.priorities = ['urgentDefence', 'urgentDefence', 'essentialDevelopment', 'additionalRecruitment', 'lowerDevelopment']; expect(validateAiBehaviour(d).join()).toMatch(/exactly once/); });
  it('rejects a harder difficulty with lower spending quality', () => { const d = base(); d.difficulty.hard.spending.reserveForRecruitment = false; expect(validateAiBehaviour(d).join()).toMatch(/must not be below the easier difficulty/); });
});

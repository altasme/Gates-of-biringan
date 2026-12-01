import { describe, expect, it } from 'vitest';
import balance from '../src/data/balance.json';
import units from '../src/data/units.json';
import fieldTest from '../src/data/fieldTest.json';
import regiments from '../src/data/regiments.json';
import { validateFieldTest, validateRegiments, validateAll, validateBalance, validateStrings, validateUnits } from './validate-data';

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
  it('catches unknown classes in unit definitions', () => {
    const badUnits = structuredClone(units) as unknown as { units: Record<string, { class: string }> };
    (badUnits.units.batukan as { class: string }).class = 'infantri';
    expect(validateUnits(badUnits).join()).toMatch(/unknown class infantri/);
  });
  it('validates the field test config: unknown regiments, wrong side, bad numbers', () => {
    expect(validateFieldTest(fieldTest, regiments)).toEqual([]);
    const bad = structuredClone(fieldTest) as unknown as { fieldLimit: number; player: { unit: string }[]; command: { start: number } };
    bad.player[0]!.unit = 'batukann'; bad.player[1]!.unit = 'balbal'; bad.fieldLimit = 0; bad.command.start = 99; (bad as unknown as { enemy: { brood: number } }).enemy.brood = -5;
    const msgs = validateFieldTest(bad, regiments).join('|');
    expect(msgs).toMatch(/unknown regiment batukann/); expect(msgs).toMatch(/belongs to the enemy side/); expect(msgs).toMatch(/enemy.brood/); expect(msgs).toMatch(/fieldLimit/); expect(msgs).toMatch(/exceeds/);
  });
  it('validates regiment definitions', () => {
    expect(validateRegiments(regiments)).toEqual([]);
    const bad = structuredClone(regiments) as unknown as { regiments: Record<string, { soldiers: number; commandCost: number }> };
    bad.regiments.batukan!.soldiers = 0; bad.regiments.batukan!.commandCost = -1;
    expect(validateRegiments(bad)).toHaveLength(2);
  });
});

import { describe, expect, it } from 'vitest';
import balance from '../src/data/balance.json';
import scenarios from '../src/data/scenarios.json';
import units from '../src/data/units.json';
import { validateAll, validateBalance, validateScenarios, validateStrings, validateUnits } from './validate-data';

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
  it('catches unknown unit ids and classes', () => {
    const bad = structuredClone(scenarios) as Record<string, { player: { unit: string; count: number }[] }>;
    (bad['test-1']?.player[0] as { unit: string }).unit = 'batukann';
    expect(validateScenarios(bad, units).join()).toMatch(/unknown player unit batukann/);
    const badUnits = structuredClone(units) as unknown as { units: Record<string, { class: string }> };
    (badUnits.units.batukan as { class: string }).class = 'infantri';
    expect(validateUnits(badUnits).join()).toMatch(/unknown class infantri/);
  });
  it('rejects oversized armies', () => {
    const bad = structuredClone(scenarios) as Record<string, { player: { unit: string; count: number }[] }>;
    (bad['test-1']?.player[0] as { count: number }).count = 40;
    expect(validateScenarios(bad, units).join()).toMatch(/army size/);
  });
});

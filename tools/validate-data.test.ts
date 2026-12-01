import { describe, expect, it } from 'vitest';
import balance from '../src/data/balance.json';
import { validateAll, validateBalance, validateStrings } from './validate-data';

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
});

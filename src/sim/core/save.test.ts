import { describe, expect, it } from 'vitest';
import { createEnvelope, migrateEnvelope, SaveValidationError, type Migration } from './save';

describe('save envelope', () => {
  it('round-trips through JSON', () => {
    const env = createEnvelope(48213, { turn: 17 }, 1000);
    expect(migrateEnvelope(JSON.parse(JSON.stringify(env)))).toEqual(env);
  });
  it.each([null, 5, {}, { schemaVersion: 1, seed: 1, savedAt: 1 }, { schemaVersion: 0, seed: 1, savedAt: 1, state: {} }])('rejects invalid %j', (bad) => {
    expect(() => migrateEnvelope(bad)).toThrow(SaveValidationError);
  });
  it('rejects saves from a newer version', () => {
    expect(() => migrateEnvelope({ schemaVersion: 9, seed: 1, savedAt: 1, state: {} })).toThrow(/newer/);
  });
  it('runs migrations in order', () => {
    const table: Record<number, Migration> = {
      1: (e) => ({ ...e, schemaVersion: 2, state: { ...(e.state as object), a: 1 } }),
      2: (e) => ({ ...e, schemaVersion: 3, state: { ...(e.state as object), b: 2 } }),
    };
    const out = migrateEnvelope({ schemaVersion: 1, seed: 1, savedAt: 1, state: {} }, table, 3);
    expect(out.schemaVersion).toBe(3); expect(out.state).toEqual({ a: 1, b: 2 });
  });
  it('fails when a migration is missing', () => {
    expect(() => migrateEnvelope({ schemaVersion: 1, seed: 1, savedAt: 1, state: {} }, {}, 2)).toThrow(/no migration/);
  });
});

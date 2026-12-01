/** Versioned save envelope, migration and validation (SPEC §6.9). Pure: no storage, no DOM. */
export const CURRENT_SCHEMA_VERSION = 1;

export interface SaveEnvelope<S = unknown> {
  schemaVersion: number;
  seed: number;
  savedAt: number;
  state: S;
}

/** One migration per version bump: migrations[n] upgrades an envelope from version n to n + 1. */
export type Migration = (envelope: SaveEnvelope) => SaveEnvelope;
export const migrations: Record<number, Migration> = {};

export class SaveValidationError extends Error {}

export function createEnvelope<S>(seed: number, state: S, savedAt = Date.now()): SaveEnvelope<S> {
  return { schemaVersion: CURRENT_SCHEMA_VERSION, seed, savedAt, state };
}

/** Structural check only; does not migrate. Throws SaveValidationError. */
export function assertEnvelope(value: unknown): asserts value is SaveEnvelope {
  if (typeof value !== 'object' || value === null) throw new SaveValidationError('save is not an object');
  const v = value as Record<string, unknown>;
  if (!Number.isInteger(v.schemaVersion) || (v.schemaVersion as number) < 1)
    throw new SaveValidationError('schemaVersion must be a positive integer');
  if (!Number.isFinite(v.seed)) throw new SaveValidationError('seed must be a number');
  if (!Number.isFinite(v.savedAt)) throw new SaveValidationError('savedAt must be a number');
  if (typeof v.state !== 'object' || v.state === null) throw new SaveValidationError('state must be an object');
}

/** Validate then upgrade to the current schema. Throws SaveValidationError on bad or too-new saves. */
export function migrateEnvelope(
  value: unknown,
  table: Record<number, Migration> = migrations,
  target = CURRENT_SCHEMA_VERSION,
): SaveEnvelope {
  assertEnvelope(value);
  let env: SaveEnvelope = value;
  if (env.schemaVersion > target)
    throw new SaveValidationError(`save version ${env.schemaVersion} is newer than supported ${target}`);
  while (env.schemaVersion < target) {
    const step = table[env.schemaVersion];
    if (!step) throw new SaveValidationError(`no migration from version ${env.schemaVersion}`);
    env = step(env);
    assertEnvelope(env);
  }
  return env;
}

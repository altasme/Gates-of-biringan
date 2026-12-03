import { assertEnvelope, createEnvelope, migrateEnvelope, type SaveEnvelope } from '../sim/core/save';
import type { SaveStorage } from './SaveStorage';

export const AUTOSAVE_SLOTS = 3;
export const MANUAL_SLOTS = 3;
const TMP_KEY = 'tmp';

export type SlotKind = 'auto' | 'manual';
export const slotKey = (kind: SlotKind, index: number) => `${kind}-${index}`;

export interface LoadResult<S> {
  envelope: SaveEnvelope<S>;
  key: string;
  /** Keys of corrupt saves that were preserved as backups while loading. */
  quarantined: string[];
}

/**
 * Safe save logic (SPEC §6.9): write to a temp key, read it back and verify, only then swap it into the
 * target slot. A failed verification leaves every existing slot untouched. Corrupt saves are kept as
 * backups, never silently deleted.
 */
export class SaveManager {
  /** `namespace` keeps a game mode's slots apart from another's: '' is the original slot names (Campaign and every older save), 'conquer' has its own three autosaves and three manual slots. */
  constructor(private readonly storage: SaveStorage, private readonly namespace = '') {}
  private key(kind: SlotKind, index: number): string { return this.namespace ? `${this.namespace}-${slotKey(kind, index)}` : slotKey(kind, index); }
  private get tmpKey(): string { return this.namespace ? `${this.namespace}-${TMP_KEY}` : TMP_KEY; }

  /** Write `json` into `key` through the temp key. Throws (and changes nothing) if verification fails. */
  private async safeWrite(key: string, json: string): Promise<void> {
    await this.storage.set(this.tmpKey, json);
    const back = await this.storage.get(this.tmpKey);
    if (back !== json) throw new Error('save verification failed: read-back mismatch');
    assertEnvelope(JSON.parse(back));
    await this.storage.set(key, json);
    await this.storage.delete(this.tmpKey);
  }

  private async readEnvelope(key: string): Promise<SaveEnvelope | undefined> {
    const raw = await this.storage.get(key);
    if (raw === undefined) return undefined;
    return migrateEnvelope(JSON.parse(raw));
  }

  /** Autosave into the rolling slots: an empty slot first, otherwise the oldest (or corrupt) one. */
  async autosave<S>(seed: number, state: S, now = Date.now()): Promise<string> {
    let target = this.key('auto', 0);
    let oldest = Infinity;
    for (let i = 0; i < AUTOSAVE_SLOTS; i++) {
      const key = this.key('auto', i);
      let age: number;
      try {
        const env = await this.readEnvelope(key);
        age = env ? env.savedAt : -Infinity;
      } catch {
        age = -Infinity; // corrupt slot is replaced, but backed up first
        await this.backup(key);
      }
      if (age < oldest) { oldest = age; target = key; }
    }
    await this.safeWrite(target, JSON.stringify(createEnvelope(seed, state, now)));
    return target;
  }

  /** Manual save. Returns 'needs-confirm' if the slot is occupied and overwrite was not confirmed. */
  async manualSave<S>(index: number, seed: number, state: S, overwrite = false, now = Date.now()): Promise<'saved' | 'needs-confirm'> {
    const key = this.key('manual', index);
    if (!overwrite && (await this.storage.get(key)) !== undefined) return 'needs-confirm';
    await this.safeWrite(key, JSON.stringify(createEnvelope(seed, state, now)));
    return 'saved';
  }

  /** Copy a bad save aside so it can be recovered by hand. */
  private async backup(key: string): Promise<string> {
    const raw = await this.storage.get(key);
    const name = `backup-${key}-${Date.now()}`;
    if (raw !== undefined) await this.storage.set(name, raw);
    return name;
  }

  /** Newest valid save across all slots; invalid ones are backed up and reported, not dropped. */
  async loadNewest<S = unknown>(): Promise<LoadResult<S> | undefined> {
    const quarantined: string[] = [];
    let best: { envelope: SaveEnvelope; key: string } | undefined;
    const keys = [
      ...Array.from({ length: AUTOSAVE_SLOTS }, (_, i) => this.key('auto', i)),
      ...Array.from({ length: MANUAL_SLOTS }, (_, i) => this.key('manual', i)),
    ];
    for (const key of keys) {
      try {
        const env = await this.readEnvelope(key);
        if (env && (!best || env.savedAt > best.envelope.savedAt)) best = { envelope: env, key };
      } catch {
        quarantined.push(await this.backup(key));
      }
    }
    return best && { envelope: best.envelope as SaveEnvelope<S>, key: best.key, quarantined };
  }

  async load<S = unknown>(key: string): Promise<SaveEnvelope<S> | undefined> {
    return (await this.readEnvelope(key)) as SaveEnvelope<S> | undefined;
  }
}

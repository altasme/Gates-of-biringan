import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { IndexedDbSaveStorage } from './IndexedDbSaveStorage';
import { SaveManager } from './SaveManager';
import { MemorySaveStorage, type SaveStorage } from './SaveStorage';

describe('IndexedDbSaveStorage', () => {
  it('stores, reads, lists and deletes', async () => {
    const s = new IndexedDbSaveStorage('t1');
    await s.set('a', '1'); await s.set('b', '2');
    expect(await s.get('a')).toBe('1');
    expect((await s.keys()).sort()).toEqual(['a', 'b']);
    await s.delete('a');
    expect(await s.get('a')).toBeUndefined();
  });
});

describe('SaveManager (IndexedDB round trip)', () => {
  it('saves and loads the same state, seed and time', async () => {
    const m = new SaveManager(new IndexedDbSaveStorage('t2'));
    await m.autosave(48213, { turn: 17, gold: 120 }, 5000);
    const r = await m.loadNewest<{ turn: number; gold: number }>();
    expect(r?.envelope).toEqual({ schemaVersion: 1, seed: 48213, savedAt: 5000, state: { turn: 17, gold: 120 } });
  });
});

describe('SaveManager rules', () => {
  it('rotates three autosave slots, replacing the oldest', async () => {
    const st = new MemorySaveStorage(); const m = new SaveManager(st);
    for (let i = 1; i <= 4; i++) await m.autosave(1, { n: i }, i * 100);
    const turns = await Promise.all(['auto-0', 'auto-1', 'auto-2'].map(async (k) => ((await m.load<{ n: number }>(k))?.state.n)));
    expect(turns.sort()).toEqual([2, 3, 4]);
    expect(st.data.has('tmp')).toBe(false);
  });
  it('asks before overwriting an occupied manual slot', async () => {
    const m = new SaveManager(new MemorySaveStorage());
    expect(await m.manualSave(0, 1, { a: 1 })).toBe('saved');
    expect(await m.manualSave(0, 1, { a: 2 })).toBe('needs-confirm');
    expect((await m.load<{ a: number }>('manual-0'))?.state.a).toBe(1);
    expect(await m.manualSave(0, 1, { a: 3 }, true)).toBe('saved');
    expect((await m.load<{ a: number }>('manual-0'))?.state.a).toBe(3);
  });
  it('keeps existing saves when the write cannot be verified', async () => {
    const base = new MemorySaveStorage(); const m = new SaveManager(base);
    await m.autosave(1, { n: 1 }, 100);
    const flaky: SaveStorage = { get: (k) => base.get(k).then((v) => (k === 'tmp' && v ? v.slice(0, -3) : v)), set: (k, v) => base.set(k, v), delete: (k) => base.delete(k), keys: () => base.keys() };
    await expect(new SaveManager(flaky).autosave(1, { n: 2 }, 200)).rejects.toThrow(/verification/);
    expect((await m.load<{ n: number }>('auto-0'))?.state.n).toBe(1);
    expect(await m.load('auto-1')).toBeUndefined();
  });
  it('backs up a corrupt save and offers the newest valid one', async () => {
    const st = new MemorySaveStorage(); const m = new SaveManager(st);
    await m.autosave(1, { n: 1 }, 100);
    await st.set('auto-1', '{not json');
    await st.set('auto-2', JSON.stringify({ schemaVersion: 1, seed: 1, savedAt: 5 }));
    const r = await m.loadNewest<{ n: number }>();
    expect(r?.envelope.state.n).toBe(1);
    expect(r?.quarantined).toHaveLength(2);
    for (const q of r?.quarantined ?? []) expect(st.data.has(q)).toBe(true);
    expect(st.data.get('auto-1')).toBe('{not json'); // never silently lost
  });
  it('returns undefined when there are no saves', async () => {
    expect(await new SaveManager(new MemorySaveStorage()).loadNewest()).toBeUndefined();
  });
});

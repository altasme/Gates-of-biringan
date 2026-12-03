import { describe, expect, it } from 'vitest';
import { MemorySaveStorage } from './SaveStorage';
import { SaveManager } from './SaveManager';
import { createOverworld, type OverworldState } from '../sim/campaign/state';

const start = (humans: string[], player = humans[0]!): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: humans, playerFaction: player });

describe('Conquer Mode saves (separate slots from Campaign)', () => {
  it('Conquer and Campaign saves live in separate slots and cannot overwrite each other; old Campaign slots keep their names', async () => {
    const storage = new MemorySaveStorage(), camp = new SaveManager(storage), con = new SaveManager(storage, 'conquer');
    const c = createOverworld(1), q = start(['pintado', 'moro'], 'moro');
    await camp.autosave(1, c, 100); const campKeys = [...storage.data.keys()]; expect(campKeys).toEqual(['auto-0']);
    for (let i = 0; i < 5; i++) await con.autosave(7, q, 200 + i); // more than the three rolling slots
    expect(storage.data.get('auto-0')).toBe(JSON.stringify({ schemaVersion: 1, seed: 1, savedAt: 100, state: c })); // untouched
    expect([...storage.data.keys()].filter((k) => k.startsWith('conquer-')).sort()).toEqual(['conquer-auto-0', 'conquer-auto-1', 'conquer-auto-2']);
    const lc = await camp.loadNewest<OverworldState>(), lq = await con.loadNewest<OverworldState>(); expect(lc!.envelope.state.setup.mode).toBe('campaign'); expect(lq!.envelope.state.setup.mode).toBe('conquer');
    expect(lq!.envelope.state.setup.playerFaction).toBe('moro');
  });
  it('a Conquer game is not picked up by Campaign and the default new game is Campaign Mode', async () => {
    const storage = new MemorySaveStorage(); await new SaveManager(storage, 'conquer').autosave(7, start(['pintado']), 5);
    expect(await new SaveManager(storage).loadNewest()).toBeUndefined(); expect(createOverworld(3).setup.mode).toBe('campaign');
  });
});

describe('manual save', () => {
  it('writes the current state to the mode\'s manual slot without changing it, loads back identical, and overwrites without duplicating', async () => {
    const storage = new MemorySaveStorage(), m = new SaveManager(storage, 'conquer'), s = start(['pintado', 'moro'], 'moro'); const before = JSON.stringify(s);
    expect(await m.manualSave(0, s.seed, s, true, 10)).toBe('saved'); expect(JSON.stringify(s)).toBe(before); // saving changes nothing in the game and does not advance the turn
    expect([...storage.data.keys()].sort()).toEqual(['conquer-manual-0']); const env = await m.load<OverworldState>('conquer-manual-0'); expect(JSON.stringify(env!.state)).toBe(before);
    expect(await m.manualSave(0, s.seed, s, true, 20)).toBe('saved'); expect([...storage.data.keys()]).toEqual(['conquer-manual-0']); expect((await m.loadNewest<OverworldState>())!.envelope.savedAt).toBe(20);
    expect([...storage.data.keys()].some((k) => k.endsWith('tmp'))).toBe(false); // no temporary record left behind
  });
  it('a manual save is separate from Campaign saves and from the autosave slots', async () => {
    const storage = new MemorySaveStorage(), q = new SaveManager(storage, 'conquer'), c = new SaveManager(storage); await c.autosave(1, createOverworld(1), 5); await q.autosave(7, start(['pintado']), 6); await q.manualSave(0, 7, start(['pintado']), true, 7);
    expect([...storage.data.keys()].sort()).toEqual(['auto-0', 'conquer-auto-0', 'conquer-manual-0']);
  });
});

import { describe, expect, it } from 'vitest';
import { ASWANG, buildConquerSetup, humanFactionPool, mapDims, maxHumanFactions, SETUP_RULES, supportedMapSizes } from './gameSetup';
import { activeFaction, endPlayerTurn, isNight } from './turnManager';
import { createOverworld, migrateOverworld, worldFor, type OverworldState } from './state';
import { generateWorld, MAP } from './world';
import { FACTIONS } from '../battle/defs';
import { markCorrupted, markEliminated, evaluateConquerVictory, isCorrupted, corruptedCount, isEliminated, validateVictoryFields } from './victory';
import { validateGameSetupData } from '../../../tools/validate-data';
import setupJson from '../../data/gameSetup.json';

const conquer = (participants: string[], player: string | null = participants[0] ?? null, extra: { difficulty?: string; mapSize?: string } = {}) => buildConquerSetup({ participants, playerFaction: player ?? undefined, difficulty: extra.difficulty ?? 'normal', mapSize: extra.mapSize ?? 'standard' });
const issues = (r: ReturnType<typeof conquer>): string => (r.ok ? '' : r.issues.join(' | '));
const start = (humans: string[], player = humans[0]!): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: humans, playerFaction: player });

describe('conquer setup: configuration', () => {
  it('the human factions come from the registry, none omitted, the Aswang never among them', () => {
    const registry = Object.keys(FACTIONS).filter((f) => FACTIONS[f]!.side === 'player'); expect(humanFactionPool()).toEqual(registry);
    expect(humanFactionPool()).toEqual(['tagalog', 'pintado', 'moro', 'cordillera']); expect(humanFactionPool()).not.toContain(ASWANG); expect(maxHumanFactions()).toBe(4);
  });
  it('builds a valid setup: the player, the AI factions, the count, and the Aswang always last and uncounted', () => {
    const r = conquer(['moro', 'pintado', 'tagalog'], 'pintado'); expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.setup.mode).toBe('conquer'); expect(r.setup.playerFaction).toBe('pintado'); expect(r.setup.humanFactions).toEqual(['tagalog', 'pintado', 'moro']); // registry order, not tick order
    expect(r.setup.aiFactions).toEqual(['tagalog', 'moro']); expect(r.setup.humanFactions).toHaveLength(3); expect(r.setup.aswang).toBe(ASWANG);
    expect(r.setup.turnOrder).toEqual(['tagalog', 'pintado', 'moro', 'aswang']); expect(r.setup.humanFactions).not.toContain(ASWANG);
  });
  it('accepts one up to every registered human faction', () => { for (let n = 1; n <= maxHumanFactions(); n++) expect(conquer(humanFactionPool().slice(0, n)).ok).toBe(true); });
  it('rejects: no player, a player who is not participating, duplicates, unknown or Aswang factions, none, too many', () => {
    expect(issues(conquer(['pintado'], null))).toMatch(/No player faction/);
    expect(issues(conquer(['pintado', 'tagalog'], 'moro'))).toMatch(/player faction must participate/);
    expect(issues(conquer(['pintado', 'pintado']))).toMatch(/twice/);
    expect(issues(conquer(['pintado', 'nobody']))).toMatch(/unknown faction/);
    expect(issues(conquer(['pintado', 'aswang']))).toMatch(/not a human faction/);
    expect(issues(conquer([], 'pintado'))).not.toBe('');
    expect(issues(conquer([...humanFactionPool(), 'pintado']))).not.toBe('');
  });
  it('rejects an unsupported map size and an invalid difficulty, and never substitutes a default', () => {
    expect(issues(conquer(['pintado'], 'pintado', { mapSize: 'huge' }))).toMatch(/unsupported map size/); expect(issues(conquer(['pintado'], 'pintado', { difficulty: 'nightmare' }))).toMatch(/unknown difficulty/);
    for (const d of SETUP_RULES.difficulties) expect(conquer(['pintado'], 'pintado', { difficulty: d }).ok).toBe(true);
  });
  it('the difficulty is stored and passed on, but changes nothing in the game yet (its effect is pending AI behaviour)', () => {
    const s = createOverworld(1, { mode: 'conquer', humanFactions: ['pintado'], playerFaction: 'pintado', difficulty: 'hard' }); expect(s.setup.difficulty).toBe('hard');
    const a = createOverworld(1, { mode: 'conquer', humanFactions: ['pintado'], playerFaction: 'pintado', difficulty: 'easy' }); for (const g of [s, a]) { endPlayerTurn(g); g.setup.difficulty = 'normal'; } expect(s).toEqual(a);
  });
});

describe('conquer setup: the game it starts', () => {
  it('only participating factions take turns; the player is player-controlled and the others AI; the Aswang last; the next round starts with the first human', () => {
    const s = start(['tagalog', 'moro', 'cordillera'], 'moro'); // pintado is excluded
    const seen: string[] = []; const hooks = { onFactionTurnStart: (_s: OverworldState, f: string) => seen.push(f) };
    expect(s.setup.playerFaction).toBe('moro'); expect(s.setup.aiFactions).toEqual(['tagalog', 'cordillera']); expect(activeFaction(s)).toBe('moro');
    endPlayerTurn(s, hooks); expect(seen).toEqual(['cordillera', 'aswang', 'tagalog', 'moro']); expect(seen).not.toContain('pintado'); expect(new Set(seen).size).toBe(seen.length);
    expect(s.turn).toBe(2); expect(isNight(s)).toBe(false);
  });
  it('the day and night sequence is unchanged for a configured game', () => {
    const s = start(['tagalog', 'pintado'], 'pintado'), night: Record<string, boolean> = {}; endPlayerTurn(s, { onFactionTurnStart: (st, f) => { night[f] = isNight(st); } });
    expect(night).toEqual({ aswang: true, tagalog: false, pintado: false });
  });
  it('a new game gets the player\'s one village and one army, no duplicates, and no stale settings from another game', () => {
    const a = start(['tagalog', 'pintado'], 'tagalog'), b = start(['pintado']);
    expect(Object.keys(a.settlements)).toHaveLength(2); expect(Object.keys(a.armies)).toHaveLength(2); expect(Object.values(a.armies).map((x) => x.faction).sort()).toEqual(['pintado', 'tagalog']); expect(Object.values(a.settlements).map((x) => x.faction).sort()).toEqual(['pintado', 'tagalog']); // every participating human faction starts with one village and one army (BV-63)
    expect(b.setup.humanFactions).toEqual(['pintado']); expect(b.setup.playerFaction).toBe('pintado'); expect(Object.keys(b.armies)).toHaveLength(1);
  });
  it('every human faction can be the player and the game starts', () => { for (const f of humanFactionPool()) { const s = start(humanFactionPool(), f); expect(s.setup.playerFaction).toBe(f); expect(activeFaction(s)).toBe(f); } });
});

describe('conquer setup: map', () => {
  it('only the supported 30 x 30 map is offered, and the state and world match it', () => {
    expect(supportedMapSizes().map((m) => [m.id, m.cols, m.rows])).toEqual([['standard', 30, 30]]); expect(mapDims('standard')).toEqual({ cols: MAP.cols, rows: MAP.rows });
    const s = start(['pintado']), w = worldFor(s); expect([w.cols, w.rows, w.terrain.length]).toEqual([30, 30, 900]);
  });
  it('map generation stays deterministic and seeded, and the state map is exactly the generator\'s', () => {
    const s1 = start(['pintado', 'moro']), s2 = start(['pintado', 'moro']); const w1 = worldFor(s1), w2 = worldFor(s2), g = generateWorld(7);
    expect(w1.terrain).toEqual(w2.terrain); expect(w1.elevation).toEqual(g.elevation); expect(w1.terrain).toEqual(g.terrain); expect(generateWorld(8).terrain).not.toEqual(g.terrain);
  });
  it('the data check accepts the registered sizes and rejects one the generator cannot make', () => {
    expect(validateGameSetupData(setupJson, Object.keys(FACTIONS), MAP)).toEqual([]);
    const bad = JSON.parse(JSON.stringify(setupJson)); bad.mapSizes.large = { cols: 60, rows: 60, label: '60 x 60' }; expect(validateGameSetupData(bad, Object.keys(FACTIONS), MAP).join()).toMatch(/not supported/);
  });
});

describe('conquer setup: saves', () => {
  it('the configuration persists and a reload restores factions, round, position and map without regenerating', () => {
    const s = start(['tagalog', 'pintado', 'moro'], 'pintado', ); endPlayerTurn(s); const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!;
    expect(back).toEqual(s); expect(back.setup.mode).toBe('conquer'); expect(back.setup.turnOrder).toEqual(['tagalog', 'pintado', 'moro', 'aswang']); expect(back.turn).toBe(2); expect(activeFaction(back)).toBe('pintado'); expect(worldFor(back).terrain).toEqual(worldFor(s).terrain);
  });
});

describe('Aswang objective: corruption and victory are separate', () => {
  const game = (humans = ['tagalog', 'pintado', 'moro']) => start(humans, humans[0]!);
  it('complete map corruption does not give the Aswang victory while a human faction lives', () => {
    const s = game(); markCorrupted(s, Array.from({ length: 900 }, (_, i) => i)); expect(corruptedCount(s)).toBe(900);
    expect(evaluateConquerVictory(s)).toMatchObject({ applies: true, status: 'ongoing', corruptedHexes: 900 });
    markEliminated(s, 'tagalog'); markEliminated(s, 'pintado'); expect(evaluateConquerVictory(s).status).toBe('ongoing'); // one human (moro) remains
  });
  it('the Aswang win exactly when every participating human faction is eliminated', () => {
    const s = game(); markEliminated(s, 'tagalog'); markEliminated(s, 'pintado'); expect(evaluateConquerVictory(s).status).toBe('ongoing'); markEliminated(s, 'moro');
    expect(evaluateConquerVictory(s)).toMatchObject({ status: 'aswangVictory', aliveHumans: [], eliminatedHumans: ['tagalog', 'pintado', 'moro'] });
  });
  it('factions excluded from the game do not count, and eliminating them changes nothing', () => {
    const s = game(['pintado']); markEliminated(s, 'tagalog'); markEliminated(s, 'moro'); expect(evaluateConquerVictory(s).status).toBe('ongoing'); expect(evaluateConquerVictory(s).aliveHumans).toEqual(['pintado']);
    markEliminated(s, 'pintado'); expect(evaluateConquerVictory(s).status).toBe('aswangVictory');
  });
  it('corruption and elimination are independent states: neither implies the other', () => {
    const s = game(); markEliminated(s, 'moro'); expect(corruptedCount(s)).toBe(0); expect(isCorrupted(s, 5)).toBe(false);
    const t = game(); markCorrupted(t, [1, 2, 3]); expect(isEliminated(t, 'moro')).toBe(false); expect(t.eliminated).toBeUndefined();
    expect(markCorrupted(t, [999999])).toBe(false); expect(markCorrupted(t, [3, 2])).toBe(true); expect(Object.fromEntries(Object.entries(t.corruption!).map(([k, v]) => [k, v.level]))).toEqual({ 1: 'corrupted', 2: 'corrupted', 3: 'corrupted' });
  });
  it('a human victory needs the Aswang threat eliminated, never the corruption, a unit or a portal; Campaign Mode is not evaluated here', () => {
    const s = game(); markCorrupted(s, [1]); expect(evaluateConquerVictory(s).status).toBe('ongoing'); markEliminated(s, ASWANG); expect(evaluateConquerVictory(s).status).toBe('humanVictory');
    markEliminated(s, 'tagalog'); markEliminated(s, 'pintado'); markEliminated(s, 'moro'); expect(evaluateConquerVictory(s).status).toBe('aswangVictory'); // nobody left to win
    const c = createOverworld(1); markEliminated(c, 'pintado'); expect(evaluateConquerVictory(c)).toMatchObject({ applies: false, status: 'ongoing' });
  });
  it('corruption and eliminations are saved and validated; unknown factions and off-map hexes are refused', () => {
    const s = game(); markEliminated(s, 'moro'); markCorrupted(s, [4, 8]); const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back.eliminated).toEqual(['moro']); expect(back.corruption).toEqual({ 4: { level: 'corrupted', age: 0 }, 8: { level: 'corrupted', age: 0 } }); expect(validateVictoryFields(back)).toEqual([]);
    expect(markEliminated(s, 'nobody')).toBe(false); const bad = JSON.parse(JSON.stringify(s)); bad.corruption = { 900: { level: 'corrupted', age: 0 } }; expect(migrateOverworld(bad)).toBeUndefined(); const bad2 = JSON.parse(JSON.stringify(s)); bad2.eliminated = ['zzz']; expect(migrateOverworld(bad2)).toBeUndefined();
  });
});

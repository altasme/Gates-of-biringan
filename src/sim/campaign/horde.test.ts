import { afterEach, describe, expect, it } from 'vitest';
import { HORDE, HORDE_SOURCES, sizeRangeFor, aswangEliminated, generateHorde, generationSources, hordeConfigured, hordeUnits, resetHordeConfig, setHordeConfig } from './horde';
import { addPortal, spreadCorruption } from './corruption';
import { createOverworld, migrateOverworld, type OverworldState } from './state';
import { endPlayerTurn } from './turnManager';
import { processFactionEconomy } from './turns';
import { validateArmies, armiesList } from './armies';
import { aswangEliminationStatus, updateEliminations } from './elimination';
import { ASWANG } from './gameSetup';
import { evaluateConquerVictory, isEliminated } from './victory';
import { getDef } from '../battle/defs';
import { applyBattleResult, battleSetupFor, startBattle } from './battles';
import { createField } from '../field/FieldSim';
import { neighboursOf, MAP } from './world';

const game = (): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: ['pintado'], playerFaction: 'pintado' });
const aswangArmies = (s: OverworldState) => armiesList(s).filter((a) => a.faction === ASWANG);
const squadCount = (s: OverworldState) => aswangArmies(s).reduce((n, a) => n + a.squads.length, 0);
afterEach(() => { resetHordeConfig(); HORDE_SOURCES.length = 0; });

/** The data file's table with the first spawn moved to round 1, for the tests that exercise spawning rather than the start round. */
const early = (): void => { resetHordeConfig(); setHordeConfig({ firstSpawnRound: 1 }); };
const hordeOf = (s: OverworldState, portal: string) => aswangArmies(s).filter((a) => a.originPortal === portal).sort((x, y) => Number(x.id.slice(5)) - Number(y.id.slice(5))); // oldest first (ids sort as text otherwise)

describe('horde spawning (director addendum: one horde per active Portal per Aswang turn, size escalates, frequency never)', () => {
  it('the data file carries the approved table and one horde per turn', () => {
    resetHordeConfig(); expect(hordeConfigured()).toBe(true);
    expect(HORDE.generationIntervalTurns).toBe(1); expect(HORDE.firstSpawnRound).toBe(6); expect(HORDE.sizeByRound).toEqual([{ fromRound: 1, min: 2, max: 4 }, { fromRound: 11, min: 3, max: 5 }, { fromRound: 21, min: 4, max: 6 }, { fromRound: 31, min: 5, max: 7 }, { fromRound: 41, min: 6, max: 8 }]);
    expect([1, 10, 11, 20, 21, 30, 31, 40, 41, 99].map((r) => { const x = sizeRangeFor(r); return `${x.min}-${x.max}`; })).toEqual(['2-4', '2-4', '3-5', '3-5', '4-6', '4-6', '5-7', '5-7', '6-8', '6-8']);
  });
  it('decision register: no horde spawns in rounds 1 to 5; from round 6 every active Portal spawns one per Aswang turn; squads, tagged with the Portal', () => {
    resetHordeConfig(); const s = game(); const p = addPortal(s, 14, 14);
    for (let r = 1; r <= 5; r++) { endPlayerTurn(s); expect(aswangArmies(s).filter((a) => a.originPortal === p.id)).toHaveLength(0); expect(p.hordes ?? 0).toBe(0); }
    endPlayerTurn(s); expect(s.turn).toBe(7); const hs = hordeOf(s, p.id); expect(hs).toHaveLength(1); expect(p.lastSpawnRound).toBe(6);
    expect(hs[0]!.squads.length).toBeGreaterThanOrEqual(2); expect(hs[0]!.squads.length).toBeLessThanOrEqual(4); // squads, not soldiers (a squad holds 1 to 10 soldiers)
    endPlayerTurn(s); expect(hordeOf(s, p.id)).toHaveLength(2); // exactly one per turn afterwards
    expect(Object.keys(s.settlements).filter((id) => s.settlements[id]!.faction === ASWANG)).toEqual([]); // no Aswang settlements, founding or construction
  });
  it('every active Portal spawns exactly one horde on every Aswang turn, sized by the round, and each horde is tagged with its Portal', () => {
    early(); const s = game(); const a = addPortal(s, 14, 14), b = addPortal(s, 20, 20);
    for (let r = 1; r <= 12; r++) {
      endPlayerTurn(s); const { min, max } = sizeRangeFor(s.turn - 1); // the Aswang turn of the round that just ended
      for (const p of [a, b]) { const hs = hordeOf(s, p.id); expect(hs).toHaveLength(r); const newest = hs[hs.length - 1]!; expect(newest.squads.length).toBeGreaterThanOrEqual(min); expect(newest.squads.length).toBeLessThanOrEqual(max); expect([newest.col, newest.row]).toEqual([p.col, p.row]); expect(p.hordes).toBe(r); }
    }
    expect(validateArmies(s)).toEqual([]);
  });
  it('sizes follow the round bands over 45 rounds (every horde inside its band, and the whole band is used)', () => {
    early(); const s = game(); const p = addPortal(s, 14, 14); const seen: Record<string, Set<number>> = {}; let known = 0;
    for (let r = 1; r <= 45; r++) {
      endPlayerTurn(s); const hs = hordeOf(s, p.id), newest = hs[hs.length - 1]!; known = hs.length; const round = s.turn - 1, { min, max } = sizeRangeFor(round);
      expect(newest.squads.length).toBeGreaterThanOrEqual(min); expect(newest.squads.length).toBeLessThanOrEqual(max); (seen[`${min}-${max}`] ??= new Set()).add(newest.squads.length);
      for (const a of hs) for (const q of a.squads) expect(q.soldiers).toBe(getDef(q.unitId).troops);
      for (const a of aswangArmies(s)) { a.squads.splice(0, a.squads.length - 1); } // keep the map small; only the newest horde matters for the checks
    }
    expect(known).toBe(45); expect([...seen['2-4']!].sort()).toEqual([2, 3, 4]);
  });
  it('unit types come from the Aswang roster only and compositions are mixed', () => {
    early(); const s = game(); const p = addPortal(s, 14, 14); const roster = new Set(hordeUnits()); const types = new Set<string>(); let mixed = 0;
    for (let r = 1; r <= 20; r++) { endPlayerTurn(s); const h = hordeOf(s, p.id).at(-1)!; const kinds = new Set(h.squads.map((q) => q.unitId)); for (const k of kinds) { expect(roster.has(k)).toBe(true); expect(getDef(k).faction).toBe(ASWANG); types.add(k); } if (kinds.size > 1) mixed++; }
    expect(roster.has('aswang_lord')).toBe(false); expect(types.size).toBeGreaterThanOrEqual(4); expect(mixed).toBeGreaterThan(5);
  });
  it('spawn frequency never rises with progression: exactly one horde per Portal per round at round 1, 15, 30 and 45', () => {
    early(); const s = game(); const p = addPortal(s, 14, 14); 
    for (let r = 1; r <= 45; r++) { endPlayerTurn(s); const n = hordeOf(s, p.id).length; expect(n).toBe(1); for (const a of aswangArmies(s)) delete s.armies[a.id]; }
  });
  it('Portals are independent: a destroyed Portal stops for good while the others continue', () => {
    early(); const s = game(); const a = addPortal(s, 14, 14), b = addPortal(s, 20, 20); endPlayerTurn(s); expect([hordeOf(s, a.id).length, hordeOf(s, b.id).length]).toEqual([1, 1]);
    b.active = false; for (let i = 0; i < 4; i++) endPlayerTurn(s); expect(hordeOf(s, a.id).length).toBe(5); expect(hordeOf(s, b.id).length).toBe(1); expect(b.hordes).toBe(1);
  });
  it('the draws are deterministic per seed/round/Portal and differ between Portals and rounds', () => {
    early(); const run = (): string[] => { const s = game(); const a = addPortal(s, 14, 14); addPortal(s, 20, 20); const out: string[] = []; for (let r = 0; r < 6; r++) { endPlayerTurn(s); out.push(hordeOf(s, a.id).at(-1)!.squads.map((q) => q.unitId).join()); } return out; };
    expect(run()).toEqual(run()); expect(new Set(run()).size).toBeGreaterThan(2);
  });
  it('a Corrupted hex generates no army, and the horde makes nothing without a Portal', () => {
    early(); const s = game(); s.corruption = { 5: { level: 'corrupted', age: 0 } }; for (let i = 0; i < 6; i++) endPlayerTurn(s); expect(aswangArmies(s)).toHaveLength(0);
  });
  it('no duplicate generation: the same Aswang turn never runs twice, and a reload continues exactly where it left off', () => {
    setHordeConfig({ generationIntervalTurns: 1, firstSpawnRound: 1, sizeByRound: [{ fromRound: 1, min: 2, max: 2 }] }); const s = game(); addPortal(s, 14, 14); endPlayerTurn(s); processFactionEconomy(s, ASWANG); const n = squadCount(s); processFactionEconomy(s, ASWANG); expect(squadCount(s)).toBe(n); // round 2's Aswang turn once, never twice
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back).toEqual(s); for (let i = 0; i < 2; i++) { endPlayerTurn(back); endPlayerTurn(s); } expect(back).toEqual(s); expect(squadCount(back)).toBeGreaterThan(n); // the reloaded game generates exactly what the original does
  });
  it('save/load never duplicates a spawn and never revives a destroyed Portal', () => {
    early(); const s = game(); const a = addPortal(s, 14, 14), b = addPortal(s, 20, 20); endPlayerTurn(s); endPlayerTurn(s); b.active = false;
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back).toEqual(s);
    const bb = back.portals!.find((p) => p.id === b.id)!; expect([bb.active, bb.hordes, bb.lastSpawnRound]).toEqual([false, 2, 2]);
    processFactionEconomy(back, ASWANG); expect(hordeOf(back, a.id)).toHaveLength(3); processFactionEconomy(back, ASWANG); expect(hordeOf(back, a.id)).toHaveLength(3); // round 3's Aswang turn spawns once, never twice
    for (let i = 0; i < 3; i++) endPlayerTurn(back); expect(hordeOf(back, a.id)).toHaveLength(5); expect(hordeOf(back, b.id)).toHaveLength(2);
  });
  it('extra approved sources keep generating after every Portal is destroyed', () => {
    setHordeConfig({ generationIntervalTurns: 1, firstSpawnRound: 1, sizeByRound: [{ fromRound: 1, min: 1, max: 1 }] }); HORDE_SOURCES.push(() => [{ col: 10, row: 10, squads: 2 }]); const s = game(); const p = addPortal(s, 14, 14); p.active = false;
    expect(generationSources(s)).toBe(1); endPlayerTurn(s); expect(squadCount(s)).toBe(2); expect(aswangArmies(s)[0]).toMatchObject({ col: 10, row: 10 });
  });
});

describe('Aswang elimination follows the generation sources', () => {
  it('is not eliminated while an active Portal remains, even with no army; or before they ever appeared', () => {
    const s = game(); expect(aswangEliminated(s).eliminated).toBe(false); expect(aswangEliminationStatus(s).blockedBy).toMatch(/no presence/); updateEliminations(s); expect(isEliminated(s, ASWANG)).toBe(false);
    addPortal(s, 14, 14); generateHorde(s); expect(aswangEliminated(s)).toMatchObject({ eliminated: false }); expect(aswangEliminated(s).blockedBy).toMatch(/Portal/); updateEliminations(s); expect(isEliminated(s, ASWANG)).toBe(false);
  });
  it('destroying every Portal does not end them while another source or an army remains; with none left they are eliminated and the humans win', () => {
    setHordeConfig({ generationIntervalTurns: 1, firstSpawnRound: 1, sizeByRound: [{ fromRound: 1, min: 1, max: 1 }] }); const s = game(); const p = addPortal(s, 14, 14); endPlayerTurn(s); p.active = false;
    expect(aswangEliminated(s).blockedBy).toMatch(/army/); HORDE_SOURCES.push(() => [{ col: 1, row: 1, squads: 0 }]); for (const a of aswangArmies(s)) delete s.armies[a.id]; expect(aswangEliminated(s).blockedBy).toMatch(/source/);
    HORDE_SOURCES.length = 0; updateEliminations(s); expect(isEliminated(s, ASWANG)).toBe(true); expect(evaluateConquerVictory(s).status).toBe('humanVictory');
  });
  it('winning a Siege Attack on a Portal destroys it, so it stops generating and spreading', () => {
    setHordeConfig({ generationIntervalTurns: 1, firstSpawnRound: 1, sizeByRound: [{ fromRound: 1, min: 1, max: 1 }] }); const s = game(), a = armiesList(s).find((x) => x.faction === 'pintado')!, hex = neighboursOf({ cols: MAP.cols, rows: MAP.rows }, a)[0]!, p = addPortal(s, hex.col, hex.row);
    const r = startBattle(s, a.id, hex); if (!r.ok) throw new Error(r.reasons.join()); const f = createField(battleSetupFor(s, r.request), 1); f.phase = 'victory'; applyBattleResult(s, r.request, f);
    expect(p.active).toBe(false); const before = squadCount(s); endPlayerTurn(s); expect(squadCount(s)).toBe(before); expect(spreadCorruption(s)).toEqual([]);
  });
});

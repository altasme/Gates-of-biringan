import { afterEach, describe, expect, it } from 'vitest';
import { HORDE, HORDE_SOURCES, intervalFor, aswangEliminated, aswangSoldiers, generateHorde, generationSources, hordeConfigured, hordeUnits, resetHordeConfig, setHordeConfig } from './horde';
import { addPortal, spreadCorruption } from './corruption';
import { createOverworld, migrateOverworld, type OverworldState } from './state';
import { endPlayerTurn } from './turnManager';
import { processFactionEconomy } from './turns';
import { MAX_SQUADS, validateArmies, armiesList } from './armies';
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

describe('horde generation (approved defaults, all configurable)', () => {
  it('the data file carries the approved defaults and the schedule: rounds 1-5 every 3, 6-10 every 2, 11+ every turn', () => {
    resetHordeConfig(); expect(hordeConfigured()).toBe(true);
    expect(HORDE).toMatchObject({ generationIntervalTurns: 3, squadsPerPortal: 1, composition: ['corrupted_soul'], escalation: { everyRounds: 5, intervalReduction: 1, minimumInterval: 1 } });
    expect([1, 5, 6, 10, 11, 40].map(intervalFor)).toEqual([3, 3, 2, 2, 1, 1]);
  });
  it('with the defaults one Portal generates one Corrupted Soul squad on rounds 3, 6, 8, 10, 11, 12 (interval reduces with progress)', () => {
    resetHordeConfig(); const s = game(); addPortal(s, 14, 14); const gen: number[] = []; let last = 0;
    for (let r = 1; r <= 12; r++) { endPlayerTurn(s); const n = squadCount(s); if (n > last) gen.push(r); last = n; }
    expect(gen).toEqual([3, 6, 8, 10, 11, 12]); expect(aswangArmies(s).every((a) => a.squads.every((q) => q.unitId === 'corrupted_soul' && q.soldiers === 10))).toBe(true);
  });
  it('each active Portal generates independently and a destroyed one stops (defaults)', () => {
    resetHordeConfig(); const s = game(); addPortal(s, 14, 14); const b = addPortal(s, 20, 20); for (let i = 0; i < 3; i++) endPlayerTurn(s); expect(squadCount(s)).toBe(2);
    b.active = false; for (let i = 0; i < 3; i++) endPlayerTurn(s); expect(squadCount(s)).toBe(3);
  });
  it('a Corrupted hex generates no army, and the horde makes nothing without a Portal', () => {
    resetHordeConfig(); const s = game(); s.corruption = { 5: { level: 'corrupted', age: 0 } }; for (let i = 0; i < 6; i++) endPlayerTurn(s); expect(aswangArmies(s)).toHaveLength(0);
  });
  it('unconfigured (null interval) nothing is generated and nothing is invented', () => {
    expect(hordeConfigured()).toBe(false); const s = game(); addPortal(s, 14, 14); for (let i = 0; i < 4; i++) endPlayerTurn(s); expect(aswangArmies(s)).toHaveLength(0); expect(s.aswangEverPresent).toBe(true);
  });
  it('active Portals generate real Aswang armies on their hex, with the roster\'s own units at full size and unique ids', () => {
    setHordeConfig({ generationIntervalTurns: 1, squadsPerPortal: 2 }); const s = game(); const p = addPortal(s, 14, 14); endPlayerTurn(s);
    const here = aswangArmies(s); expect(here).toHaveLength(1); expect([here[0]!.col, here[0]!.row]).toEqual([p.col, p.row]); expect(here[0]!.squads).toHaveLength(2);
    for (const q of here[0]!.squads) { expect(getDef(q.unitId).faction).toBe(ASWANG); expect(q.soldiers).toBe(getDef(q.unitId).troops); } expect(validateArmies(s)).toEqual([]); expect(new Set(armiesList(s).flatMap((a) => a.squads.map((q) => q.id))).size).toBe(armiesList(s).reduce((n, a) => n + a.squads.length, 0));
  });
  it('every active Portal contributes and a destroyed Portal contributes nothing', () => {
    setHordeConfig({ generationIntervalTurns: 1, squadsPerPortal: 1 }); const s = game(); addPortal(s, 14, 14); const b = addPortal(s, 20, 20); endPlayerTurn(s); expect(squadCount(s)).toBe(2);
    b.active = false; endPlayerTurn(s); expect(squadCount(s)).toBe(3); expect(aswangArmies(s).some((a) => a.col === 20 && a.row === 20 && a.squads.length > 1)).toBe(false);
  });
  it('the interval is respected and escalation shortens it (configurable)', () => {
    setHordeConfig({ generationIntervalTurns: 2, squadsPerPortal: 1, escalation: { everyRounds: 2, intervalReduction: 1, minimumInterval: 1 } }); expect([1, 2, 3, 4].map(intervalFor)).toEqual([2, 2, 1, 1]);
    const s = game(); addPortal(s, 14, 14); endPlayerTurn(s); expect(squadCount(s)).toBe(0); /* round 1: not due */ endPlayerTurn(s); expect(squadCount(s)).toBe(1); /* round 2: due */ endPlayerTurn(s); expect(squadCount(s)).toBe(2); // round 3: interval is now 1
  });
  it('a large horde becomes several armies, none above 10 squads, and the capacity cap stops generation', () => {
    setHordeConfig({ generationIntervalTurns: 1, squadsPerPortal: 25 }); const s = game(); addPortal(s, 14, 14); endPlayerTurn(s); const arm = aswangArmies(s); expect(arm.length).toBe(3); for (const a of arm) expect(a.squads.length).toBeLessThanOrEqual(MAX_SQUADS); expect(squadCount(s)).toBe(25);
    resetHordeConfig(); setHordeConfig({ generationIntervalTurns: 1, squadsPerPortal: 25, maxSoldiers: 40 }); const t = game(); addPortal(t, 14, 14); endPlayerTurn(t); expect(aswangSoldiers(t)).toBeGreaterThanOrEqual(40); expect(aswangSoldiers(t)).toBeLessThan(40 + 11);
  });
  it('the composition is the Aswang roster round-robin when unset (without the Lord), or the configured one', () => {
    setHordeConfig({ composition: null });
    expect(hordeUnits().every((u) => getDef(u).faction === ASWANG && getDef(u).classId !== null)).toBe(true); expect(hordeUnits()).not.toContain('aswang_lord');
    setHordeConfig({ composition: ['kapre'], generationIntervalTurns: 1, squadsPerPortal: 3 }); const s = game(); addPortal(s, 14, 14); endPlayerTurn(s); expect(aswangArmies(s)[0]!.squads.map((q) => q.unitId)).toEqual(['kapre', 'kapre', 'kapre']);
  });
  it('no duplicate generation: the same Aswang turn never runs twice, and a reload continues exactly where it left off', () => {
    setHordeConfig({ generationIntervalTurns: 1, squadsPerPortal: 2 }); const s = game(); addPortal(s, 14, 14); endPlayerTurn(s); processFactionEconomy(s, ASWANG); const n = squadCount(s); processFactionEconomy(s, ASWANG); expect(squadCount(s)).toBe(n); // round 2's Aswang turn once, never twice
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back).toEqual(s); for (let i = 0; i < 2; i++) { endPlayerTurn(back); endPlayerTurn(s); } expect(back).toEqual(s); expect(squadCount(back)).toBeGreaterThan(n); // the reloaded game generates exactly what the original does
  });
  it('extra approved sources keep generating after every Portal is destroyed', () => {
    setHordeConfig({ generationIntervalTurns: 1, squadsPerPortal: 1 }); HORDE_SOURCES.push(() => [{ col: 10, row: 10, squads: 2 }]); const s = game(); const p = addPortal(s, 14, 14); p.active = false;
    expect(generationSources(s)).toBe(1); endPlayerTurn(s); expect(squadCount(s)).toBe(2); expect(aswangArmies(s)[0]).toMatchObject({ col: 10, row: 10 });
  });
});

describe('Aswang elimination follows the generation sources', () => {
  it('is not eliminated while an active Portal remains, even with no army; or before they ever appeared', () => {
    const s = game(); expect(aswangEliminated(s).eliminated).toBe(false); expect(aswangEliminationStatus(s).blockedBy).toMatch(/no presence/); updateEliminations(s); expect(isEliminated(s, ASWANG)).toBe(false);
    addPortal(s, 14, 14); generateHorde(s); expect(aswangEliminated(s)).toMatchObject({ eliminated: false }); expect(aswangEliminated(s).blockedBy).toMatch(/Portal/); updateEliminations(s); expect(isEliminated(s, ASWANG)).toBe(false);
  });
  it('destroying every Portal does not end them while another source or an army remains; with none left they are eliminated and the humans win', () => {
    setHordeConfig({ generationIntervalTurns: 1, squadsPerPortal: 1 }); const s = game(); const p = addPortal(s, 14, 14); endPlayerTurn(s); p.active = false;
    expect(aswangEliminated(s).blockedBy).toMatch(/army/); HORDE_SOURCES.push(() => [{ col: 1, row: 1, squads: 0 }]); for (const a of aswangArmies(s)) delete s.armies[a.id]; expect(aswangEliminated(s).blockedBy).toMatch(/source/);
    HORDE_SOURCES.length = 0; updateEliminations(s); expect(isEliminated(s, ASWANG)).toBe(true); expect(evaluateConquerVictory(s).status).toBe('humanVictory');
  });
  it('winning a Siege Attack on a Portal destroys it, so it stops generating and spreading', () => {
    setHordeConfig({ generationIntervalTurns: 1, squadsPerPortal: 1 }); const s = game(), a = armiesList(s).find((x) => x.faction === 'pintado')!, hex = neighboursOf({ cols: MAP.cols, rows: MAP.rows }, a)[0]!, p = addPortal(s, hex.col, hex.row);
    const r = startBattle(s, a.id, hex); if (!r.ok) throw new Error(r.reasons.join()); const f = createField(battleSetupFor(s, r.request), 1); f.phase = 'victory'; applyBattleResult(s, r.request, f);
    expect(p.active).toBe(false); const before = squadCount(s); endPlayerTurn(s); expect(squadCount(s)).toBe(before); expect(spreadCorruption(s)).toEqual([]);
  });
});

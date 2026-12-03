import { afterEach, describe, expect, it } from 'vitest';
import { placeImprovementNear } from './territory';
import { ASWANG, aiConfigFor, SETUP_RULES } from './gameSetup';
import { AI_PHASES, endPlayerTurn } from './turnManager';
import { growPopulation, POPULATION_GROWTH, processFactionEconomy } from './turns';
import { captureSettlement, populationCapacity, tierRequirements, upgradeTier } from './buildings';
import { addSettlement, createOverworld, migrateOverworld, type OverworldState } from './state';
import { addPortal, corruptedCount, corruptionAt, markCorrupted, setCorruption, spreadCorruption } from './corruption';
import { FORCE_SOURCES, aswangEliminationStatus, canGenerateForces, humanEliminatedByRule, updateEliminations } from './elimination';
import { evaluateConquerVictory, isEliminated, markEliminated } from './victory';
import { createArmy, validateArmies, maxSoldiers } from './armies';
import { rosterOf } from '../battle/defs';
import { generateWorld, hexDistance, neighboursOf, index, MAP } from './world';
import { startPositions } from './startPositions';
import { devSetPopulation } from './dev';
import aswangStart from '../../data/aswangStart.json';

const conquer = (humans: string[], player = humans[0]!, difficulty: 'easy' | 'normal' | 'hard' = 'normal'): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: humans, playerFaction: player, difficulty });
const campaign = (): OverworldState => createOverworld(7);
const hexOf = (s: { col: number; row: number }) => s.row * MAP.cols + s.col;
const homeOf = (st: OverworldState, f: string) => Object.values(st.settlements).find((s) => s.faction === f)!;

describe('population growth (Conquer Mode)', () => {
  it('grows by the configured amount on the owner\'s turn, for the player and for AI factions, and not twice in a round', () => {
    const s = conquer(['pintado', 'tagalog']), mine = homeOf(s, 'pintado'), theirs = homeOf(s, 'tagalog'); expect([mine.population, theirs.population]).toEqual([20, 20]);
    endPlayerTurn(s); expect([mine.population, theirs.population]).toEqual([22, 20]); expect(POPULATION_GROWTH.perTurn).toBe(2); // round 1 was pre-processed: each faction first grows on its round-2 turn
    processFactionEconomy(s, 'pintado'); expect(mine.population).toBe(22); // the same round again: nothing
    endPlayerTurn(s); expect([mine.population, theirs.population]).toEqual([24, 22]);
  });
  it('stops at capacity (tier base plus Housing), never exceeds it, resumes when capacity rises, and never takes people away', () => {
    const s = conquer(['pintado']), v = homeOf(s, 'pintado'), cap = populationCapacity(v); v.population = cap - 1;
    growPopulation(v); expect(v.population).toBe(cap); growPopulation(v); expect(v.population).toBe(cap);
    v.buildings[0] = { id: 'housing', level: 1 }; expect(populationCapacity(v)).toBeGreaterThan(cap); growPopulation(v); expect(v.population).toBe(cap + 2);
    v.buildings[0] = null; v.population = cap + 5; growPopulation(v); expect(v.population).toBe(cap + 5); // above capacity: kept, not reduced, not grown
  });
  it('does not grow settlements of factions that are not in the game, and introduces no food use or loss', () => {
    const s = conquer(['pintado']), out = addSettlement(s, 'village-9', 'moro', 20, 20); const food = homeOf(s, 'pintado').inventory.food;
    for (let i = 0; i < 5; i++) endPlayerTurn(s); expect(out.population).toBe(20); expect(homeOf(s, 'pintado').inventory.food).toBe(food); expect(homeOf(s, 'pintado').population).toBeGreaterThan(20);
  });
  it('real growth gates tier progression with no development tool: population must reach the threshold', () => {
    const s = conquer(['pintado']), v = homeOf(s, 'pintado'); v.inventory = { gold: 500, lumber: 500, iron: 0, food: 0 }; expect(placeImprovementNear(s, v, 'island_gardens', 1)).toBeDefined();
    expect(upgradeTier(s, v.id).reasons.join()).toMatch(/Population: 20 of 25/); endPlayerTurn(s); expect(v.population).toBe(22); expect(upgradeTier(s, v.id).ok).toBe(false);
    endPlayerTurn(s); endPlayerTurn(s); expect(v.population).toBe(26); v.inventory = { gold: 500, lumber: 500, iron: 0, food: 0 }; expect(tierRequirements(s, v).ok).toBe(true);
    expect(upgradeTier(s, v.id).ok).toBe(true); expect(v.tier).toBe('largeVillage'); expect(v.population).toBe(26); // not reset by the upgrade
  });
  it('population is saved and restored, and the dev tool is not what makes it grow', () => {
    const s = conquer(['pintado']); endPlayerTurn(s); endPlayerTurn(s); const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(homeOf(back, 'pintado').population).toBe(24);
    const t = conquer(['pintado']); for (let i = 0; i < 3; i++) endPlayerTurn(t); expect(homeOf(t, 'pintado').population).toBe(26); void devSetPopulation;
  });
  it('Campaign Mode grows population by default (approved economy fix) and growth can be disabled by configuration', () => {
    expect(SETUP_RULES.modeRules.campaign).toEqual({ populationGrowth: true, corruption: false, elimination: false, aiStarts: false, ai: false, fog: true });
    const c = campaign(), h = homeOf(c, 'pintado'); const seen = [h.population]; for (let i = 0; i < 6; i++) { endPlayerTurn(c); seen.push(h.population); expect(h.population).toBeLessThanOrEqual(populationCapacity(h)); } expect(seen).toEqual([20, 22, 24, 26, 28, 30, 30]); // existing BV-63 rate (+2/owner turn), capped by Housing
    SETUP_RULES.modeRules.campaign.populationGrowth = false; try { const d = campaign(); for (let i = 0; i < 5; i++) endPlayerTurn(d); expect(homeOf(d, 'pintado').population).toBe(20); } finally { SETUP_RULES.modeRules.campaign.populationGrowth = true; }
  });
});

describe('faction elimination (its own evaluator)', () => {
  const strip = (st: OverworldState, f: string, what: { settlements?: boolean; armies?: boolean }) => { if (what.settlements) for (const s of Object.values(st.settlements)) if (s.faction === f) delete st.settlements[s.id]; if (what.armies) for (const a of Object.values(st.armies)) if (a.faction === f) delete st.armies[a.id]; };
  it('losing every settlement while an army lives, or every army while a settlement stands, is not elimination', () => {
    const a = conquer(['pintado', 'tagalog']); strip(a, 'tagalog', { settlements: true }); expect(humanEliminatedByRule(a, 'tagalog')).toBe(false); expect(updateEliminations(a)).toEqual([]);
    const b = conquer(['pintado', 'tagalog']); strip(b, 'tagalog', { armies: true }); expect(humanEliminatedByRule(b, 'tagalog')).toBe(false); expect(updateEliminations(b)).toEqual([]);
  });
  it('no settlements, no armies and no way to bring forces is elimination; a force source keeps a faction alive', () => {
    const s = conquer(['pintado', 'tagalog']); strip(s, 'tagalog', { settlements: true, armies: true }); expect(canGenerateForces(s, 'tagalog')).toBe(false);
    FORCE_SOURCES.push((_st, f) => f === 'tagalog'); expect(humanEliminatedByRule(s, 'tagalog')).toBe(false); FORCE_SOURCES.pop();
    expect(updateEliminations(s)).toEqual(['tagalog']); expect(isEliminated(s, 'tagalog')).toBe(true); expect(isEliminated(s, 'pintado')).toBe(false);
  });
  it('losing the capital is not elimination, a corrupted settlement is not elimination, and a captured settlement counts for its new owner', () => {
    const s = conquer(['pintado', 'tagalog']), v = homeOf(s, 'tagalog'); const extra = addSettlement(s, 'village-8', 'tagalog', 25, 25); v.tier = 'capitol';
    captureSettlement(s, v.id, 'pintado'); expect(homeOf(s, 'pintado').id).toBeDefined(); expect(Object.values(s.settlements).filter((x) => x.faction === 'tagalog')).toEqual([extra]); // the capital went, the faction lives
    markCorrupted(s, [hexOf(extra)]); strip(s, 'tagalog', { armies: true }); expect(updateEliminations(s)).toEqual([]); expect(Object.values(s.settlements).filter((x) => x.faction === 'pintado')).toHaveLength(2);
  });
  it('the turn engine evaluates it after each turn in Conquer Mode and not in Campaign Mode', () => {
    const s = conquer(['pintado', 'tagalog']); strip(s, 'tagalog', { settlements: true, armies: true }); endPlayerTurn(s); expect(isEliminated(s, 'tagalog')).toBe(true);
    const c = createOverworld(7, { humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado' }); endPlayerTurn(c); expect(c.eliminated).toBeUndefined();
  });
  it('Aswang victory only after every participating human faction is eliminated; excluded factions do not count; full corruption does not decide it', () => {
    const s = conquer(['pintado', 'tagalog']); markCorrupted(s, Array.from({ length: 900 }, (_, i) => i)); expect(evaluateConquerVictory(s).status).toBe('ongoing'); expect(updateEliminations(s)).toEqual([]);
    strip(s, 'tagalog', { settlements: true, armies: true }); updateEliminations(s); expect(evaluateConquerVictory(s).status).toBe('ongoing'); expect(s.outcome).toBeUndefined(); // pintado lives
    strip(s, 'pintado', { settlements: true, armies: true }); updateEliminations(s); expect(evaluateConquerVictory(s).status).toBe('aswangVictory'); expect(s.outcome).toEqual({ status: 'aswangVictory', round: 1 });
    const one = conquer(['pintado']); markEliminated(one, 'moro'); expect(evaluateConquerVictory(one).status).toBe('ongoing'); // moro is not in this game
  });
  it('the Aswang cannot be judged eliminated before they have ever had a presence, so humans cannot win by a shortcut', () => {
    const s = conquer(['pintado']); expect(aswangEliminationStatus(s)).toMatchObject({ eliminated: false }); expect(aswangEliminationStatus(s).blockedBy).toMatch(/no presence/); updateEliminations(s); expect(evaluateConquerVictory(s).status).toBe('ongoing');
    markEliminated(s, ASWANG); expect(aswangEliminationStatus(s).eliminated).toBe(true);
  });
  it('the three evaluations stay separate: elimination changes neither corruption nor ownership', () => {
    const s = conquer(['pintado', 'tagalog']); markCorrupted(s, [1, 2]); const owners = Object.values(s.settlements).map((x) => x.faction); strip(s, 'tagalog', { settlements: true, armies: true }); updateEliminations(s);
    expect(corruptedCount(s)).toBe(2); expect(Object.values(s.settlements).map((x) => x.faction)).toEqual([owners[0]]);
  });
});

describe('world corruption', () => {
  const withPortal = (): { s: OverworldState; src: number } => { const s = conquer(['pintado']); const p = addPortal(s, 14, 14); return { s, src: p.row * 30 + p.col }; };
  it('every hex is Pure, Corrupted or Blighted; Pure is the default and is not stored', () => {
    const s = conquer(['pintado']); expect(corruptionAt(s, 5)).toBe('pure'); setCorruption(s, 5, 'corrupted'); setCorruption(s, 6, 'blighted'); expect([corruptionAt(s, 5), corruptionAt(s, 6)]).toEqual(['corrupted', 'blighted']);
    setCorruption(s, 5, 'pure'); expect(corruptionAt(s, 5)).toBe('pure'); expect(Object.keys(s.corruption!)).toEqual(['6']); expect(setCorruption(s, 99999, 'corrupted')).toBe(false);
  });
  it('each active Portal corrupts exactly one adjacent hex per Aswang turn, and only on Aswang turns, once per round', () => {
    const { s, src } = withPortal(); const grid = { cols: 30, rows: 30 };
    processFactionEconomy(s, 'pintado'); expect(corruptedCount(s)).toBe(0); // a human turn: nothing
    endPlayerTurn(s); expect(corruptedCount(s)).toBe(1); const first = Number(Object.keys(s.corruption!)[0]);
    expect(neighboursOf(grid, { col: src % 30, row: Math.floor(src / 30) }).map((n) => n.row * 30 + n.col)).toContain(first);
    processFactionEconomy(s, ASWANG); const n = corruptedCount(s); expect(n).toBe(2); processFactionEconomy(s, ASWANG); expect(corruptedCount(s)).toBe(n); // round 2's Aswang turn spreads once, and not again if called again
  });
  it('several Portals each add one hex and never process the same hex twice in a turn; a destroyed Portal adds nothing', () => {
    const s = conquer(['pintado']); addPortal(s, 14, 14); addPortal(s, 15, 14); const two = spreadCorruption(s); expect(two).toHaveLength(2); expect(new Set(two).size).toBe(2);
    expect(spreadCorruption(s)).toHaveLength(2); expect(corruptedCount(s)).toBe(4); s.portals![1]!.active = false; expect(spreadCorruption(s)).toHaveLength(1);
    const again = conquer(['pintado']); addPortal(again, 14, 14); addPortal(again, 15, 14); expect(spreadCorruption(again)).toEqual(two); // deterministic
  });
  it('a Corrupted hex becomes Blighted after three Aswang turns, tracked per hex', () => {
    const s = conquer(['pintado']); addPortal(s, 14, 14); const [a] = spreadCorruption(s); expect(corruptionAt(s, a!)).toBe('corrupted');
    spreadCorruption(s); spreadCorruption(s); expect(corruptionAt(s, a!)).toBe('corrupted'); const [late] = Object.keys(s.corruption!).map(Number).filter((i) => i !== a && s.corruption![i]!.age === 0);
    spreadCorruption(s); expect(corruptionAt(s, a!)).toBe('blighted'); expect(late === undefined || corruptionAt(s, late) === 'corrupted').toBe(true); // the newer hexes have their own, later clock
  });
  it('corruption never changes ownership or destroys a settlement, and is independent of elimination and victory', () => {
    const s = conquer(['pintado']), v = homeOf(s, 'pintado'); setCorruption(s, hexOf(v), 'blighted'); addPortal(s, v.col + 1, v.row);
    for (let i = 0; i < 6; i++) endPlayerTurn(s);
    expect(s.settlements[v.id]).toBe(v); expect(v.faction).toBe('pintado'); expect(v.buildings.filter((b) => !b?.builtIn)).toHaveLength(1); expect(isEliminated(s, 'pintado')).toBe(false); expect(evaluateConquerVictory(s).status).toBe('ongoing');
  });
  it('nothing spreads without a Portal (none exist at the start: their number is undecided)', () => { const none = conquer(['pintado']); expect(none.portals).toBeUndefined(); for (let i = 0; i < 3; i++) endPlayerTurn(none); expect(corruptedCount(none)).toBe(0); });
  it('corruption progress and Portals are saved and restored, and older forms migrate', () => {
    const { s } = withPortal(); for (let i = 0; i < 3; i++) endPlayerTurn(s); const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back.corruption).toEqual(s.corruption); expect(back.portals).toEqual(s.portals);
    spreadCorruption(back); spreadCorruption(s); expect(back.corruption).toEqual(s.corruption); // the clocks continue exactly
    const old = JSON.parse(JSON.stringify(s)); old.corruption = [3, 4]; expect(migrateOverworld(old)!.corruption).toEqual({ 3: { level: 'corrupted', age: 0 }, 4: { level: 'corrupted', age: 0 } });
    const mid = JSON.parse(JSON.stringify(s)); mid.corruption = { 5: 'blighted' }; expect(migrateOverworld(mid)!.corruption).toEqual({ 5: { level: 'blighted', age: 0 } });
    const bad = JSON.parse(JSON.stringify(s)); bad.corruption = { 5: { level: 'ruined', age: 0 } }; expect(migrateOverworld(bad)).toBeUndefined();
  });
  it('Campaign Mode has no corruption', () => { const c = campaign(); addPortal(c, 14, 14); for (let i = 0; i < 3; i++) endPlayerTurn(c); expect(corruptedCount(c)).toBe(0); });
});

describe('starting configurations', () => {
  it('every participating human faction starts with one Small Village and one army of three full Infantry squads of its own faction, and the same baseline', () => {
    const humans = ['tagalog', 'pintado', 'moro', 'cordillera'], s = conquer(humans, 'moro');
    expect(Object.keys(s.settlements)).toHaveLength(4); expect(Object.keys(s.armies)).toHaveLength(4);
    for (const f of humans) {
      const v = homeOf(s, f), armies = Object.values(s.armies).filter((a) => a.faction === f), inf = rosterOf(f).find((u) => u.classId === 'infantry')!;
      expect(v.tier).toBe('smallVillage'); expect(v.population).toBe(20); expect(v.inventory).toEqual({ gold: 100, lumber: 100, iron: 0, food: 50 });
      expect(armies).toHaveLength(1); expect(armies[0]!.squads).toHaveLength(3); expect(armies[0]!.squads.every((q) => q.unitId === inf.id && q.soldiers === maxSoldiers(inf.id))).toBe(true);
      expect(armies[0]!.squads.length).toBeLessThanOrEqual(10); expect([armies[0]!.col, armies[0]!.row]).toEqual([v.col, v.row]);
    }
    expect(validateArmies(s)).toEqual([]);
  });
  it('there are no duplicate assets: unique ids, names and positions, and the player start is where it always was', () => {
    const s = conquer(['tagalog', 'pintado', 'moro', 'cordillera'], 'pintado'), sets = Object.values(s.settlements);
    expect(new Set(sets.map((x) => `${x.col},${x.row}`)).size).toBe(4); expect(new Set(sets.map((x) => x.name)).size).toBe(4); expect(new Set(Object.values(s.armies).flatMap((a) => a.squads.map((q) => q.id))).size).toBe(12);
    expect([homeOf(s, 'pintado').col, homeOf(s, 'pintado').row]).toEqual([MAP.playerStart.col, MAP.playerStart.row]);
  });
  it('the other starting places are at least 10 hexes from the player and from each other, on valid terrain, the same for the same seed', () => {
    const a = conquer(['tagalog', 'pintado', 'moro', 'cordillera'], 'pintado'), b = conquer(['tagalog', 'pintado', 'moro', 'cordillera'], 'pintado'); expect(Object.values(a.settlements)).toEqual(Object.values(b.settlements));
    const w = generateWorld(7), sets = Object.values(a.settlements); for (const x of sets) expect(w.terrain[index(w, x)]).toBe('plains');
    for (let i = 0; i < sets.length; i++) for (let j = i + 1; j < sets.length; j++) expect(hexDistance(sets[i]!, sets[j]!)).toBeGreaterThanOrEqual(10);
    expect(startPositions(w, [], 2)).toEqual(startPositions(w, [], 2));
  });
  it('only the player is player-controlled; the others are AI; Campaign Mode still starts with the player only', () => {
    const s = conquer(['tagalog', 'pintado', 'moro'], 'moro'); expect(s.setup.playerFaction).toBe('moro'); expect(s.setup.aiFactions).toEqual(['tagalog', 'pintado']);
    const c = createOverworld(7, { humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado' }); expect(Object.keys(c.settlements)).toHaveLength(1); expect(Object.keys(c.armies)).toHaveLength(1);
  });
  it('the Aswang have their own configuration (approved defaults) and none of the human starting content', () => {
    expect(aswangStart.status).toBe('configured'); for (const k of ['territory', 'unitQuantities', 'resources'] as const) expect(aswangStart[k]).toBeNull(); // approved defaults; no Aswang territory system
    const s = conquer(['pintado', 'tagalog']); expect(Object.values(s.settlements).some((x) => x.faction === ASWANG)).toBe(false); expect(Object.values(s.armies).some((x) => x.faction === ASWANG)).toBe(false); expect(s.treasuries[ASWANG]).toBeUndefined();
  });
  it('the starting content is created once: a reload and a turn do not add any', () => {
    const s = conquer(['tagalog', 'pintado']); endPlayerTurn(s); const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(Object.keys(back.settlements)).toHaveLength(2); expect(Object.keys(back.armies)).toHaveLength(2); createArmy(back, 'tagalog', { col: 1, row: 1 }, []);
  });
});

describe('difficulty', () => {
  afterEach(() => { delete AI_PHASES.tagalog; delete AI_PHASES[ASWANG]; });
  it('the three approved levels carry qualitative profiles only, no numbers or modifiers', () => {
    expect(SETUP_RULES.difficulties).toEqual(['easy', 'normal', 'hard']);
    for (const d of SETUP_RULES.difficulties) for (const v of Object.values(SETUP_RULES.difficultyProfiles[d])) expect(typeof v).toBe('string');
    expect(SETUP_RULES.difficultyProfiles.easy.posture).toBe('defensive'); expect(SETUP_RULES.difficultyProfiles.hard.attacks).toBe('coordinated');
  });
  it('every AI faction, including the Aswang, receives the selected difficulty through its AI configuration', () => {
    const got: Record<string, string> = {}; AI_PHASES.tagalog = (_s, f, c) => { got[f] = `${c.difficulty}:${c.profile.posture}`; }; AI_PHASES[ASWANG] = (_s, f, c) => { got[f] = `${c.difficulty}:${c.profile.posture}`; };
    const s = conquer(['pintado', 'tagalog'], 'pintado', 'hard'); endPlayerTurn(s); expect(got).toEqual({ tagalog: 'hard:offensive', aswang: 'hard:offensive' });
    expect(aiConfigFor(s.setup, 'moro')).toEqual({ faction: 'moro', difficulty: 'hard', profile: SETUP_RULES.difficultyProfiles.hard });
  });
  it('the difficulty persists with the game, an invalid one is refused, and it changes nothing until AI behaviour exists', () => {
    const s = conquer(['pintado'], 'pintado', 'easy'); expect(migrateOverworld(JSON.parse(JSON.stringify(s)))!.setup.difficulty).toBe('easy');
    expect(() => createOverworld(7, { mode: 'conquer', humanFactions: ['pintado'], playerFaction: 'pintado', difficulty: 'nightmare' as never })).toThrow(/difficulty/);
    const a = conquer(['pintado', 'tagalog'], 'pintado', 'easy'), b = conquer(['pintado', 'tagalog'], 'pintado', 'hard'); for (const g of [a, b]) { endPlayerTurn(g); g.setup.difficulty = 'normal'; } expect(a).toEqual(b);
  });
});

import { aiStartMinDistance, StartPlacementError } from './startPositions';
import { SIEGE_TEST } from '../field/testBattles';
import { createField } from '../field/FieldSim';
import { testBattle } from '../field/testBattles';
describe('BV-63 approved balance defaults', () => {
  it('siege values: Portal 3000, Walls 2500, defense timer 300 seconds', () => {
    expect([SIEGE_TEST.portalHp, SIEGE_TEST.wallHp, SIEGE_TEST.defenseSecs]).toEqual([3000, 2500, 300]);
    expect(createField(testBattle('SIEGE_ATTACK', 'ASWANG')).baseObjective!.hp).toBe(3000); expect(createField(testBattle('SIEGE_ATTACK', 'HUMAN')).baseObjective!.hp).toBe(2500); expect(createField(testBattle('SIEGE_DEFENSE', 'ASWANG')).defenseTimer).toBe(300);
  });
  it('AI starts are at least 10 hex steps from the player and from each other on every seed tried, deterministically (the +2 growth value is the approved table value)', () => {
    expect(aiStartMinDistance()).toBe(10); expect(POPULATION_GROWTH.perTurn).toBe(2);
    for (let seed = 1; seed <= 40; seed++) { const s = createOverworld(seed, { mode: 'conquer', humanFactions: ['tagalog', 'pintado', 'moro', 'cordillera'], playerFaction: 'pintado' }), sets = Object.values(s.settlements); expect(sets).toHaveLength(4); for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) expect(hexDistance(sets[i]!, sets[j]!)).toBeGreaterThanOrEqual(10); }
  });
  it('an impossible placement fails loudly instead of breaking the distance, and a smaller distance is only ever used when asked for', () => {
    const w = generateWorld(7); expect(() => startPositions(w, [MAP.playerStart], 12)).toThrow(StartPlacementError); expect(() => startPositions(w, [MAP.playerStart], 3, 60)).toThrow(/at least 60 hexes/);
    const near = startPositions(w, [MAP.playerStart], 3, 4); for (const p of near) expect(hexDistance(p, MAP.playerStart)).toBeGreaterThanOrEqual(4);
    expect(hexDistance({ col: 0, row: 0 }, { col: 0, row: 10 })).toBe(10); // the distance is in hexes, not pixels
  });
});

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { aiContext, aiRecruit, BEHAVIOUR, campaignAi, setAiEnabled, strengthOf } from './ai';
import { armiesList, createArmy } from './armies';
import { createOverworld, migrateOverworld, type OverworldState } from './state';
import { endPlayerTurn } from './turnManager';
import { jobsOf, garrisonOf } from './recruitment';
import { neighboursOf, MAP, hexDistance } from './world';
import { rosterOf } from '../battle/defs';

beforeEach(() => setAiEnabled(true)); afterEach(() => setAiEnabled(false));
const grid = { cols: MAP.cols, rows: MAP.rows };
const inf = (f: string) => rosterOf(f).find((u) => u.classId === 'infantry')!.id;
const game = (difficulty: 'easy' | 'normal' | 'hard' = 'normal'): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado', difficulty });
const home = (s: OverworldState, f: string) => Object.values(s.settlements).find((x) => x.faction === f)!;
const army = (s: OverworldState, f: string) => armiesList(s).find((a) => a.faction === f)!;

describe('AI recruitment and assignment', () => {
  it('an AI settlement queues a squad it can afford, the squad completes, and is assigned to the army on the hex or forms a new one', () => {
    const s = game(), v = home(s, 'tagalog'); v.inventory = { gold: 2000, lumber: 500, iron: 0, food: 2000 };
    const r = aiRecruit(aiContext(s, 'tagalog')); expect(r.queued).toBe(1); expect(jobsOf(v)).toHaveLength(1);
    for (let i = 0; i < 4; i++) endPlayerTurn(s); // training takes its configured turns, then the next AI turn assigns the waiting squad
    const squadsNow = armiesList(s).filter((a) => a.faction === 'tagalog').reduce((n, a) => n + a.squads.length, 0); expect(squadsNow + garrisonOf(v).length).toBeGreaterThan(3);
  });
  it('without resources it recruits nothing, and the Aswang never recruit', () => {
    const s = game(), v = home(s, 'tagalog'); v.inventory = { gold: 0, lumber: 0, iron: 0, food: 0 }; expect(aiRecruit(aiContext(s, 'tagalog')).queued).toBe(0); expect(aiRecruit(aiContext(s, 'aswang')).queued).toBe(0);
  });
  it('never exceeds 10 squads per army: with a full army on the hex a waiting squad forms a new army', () => {
    const s = game(), v = home(s, 'tagalog'); const a = army(s, 'tagalog'); a.col = v.col; a.row = v.row; while (a.squads.length < 10) a.squads.push({ id: `x${a.squads.length}`, unitId: inf('tagalog'), soldiers: 8 });
    v.garrison = [{ id: 'g1', unitId: inf('tagalog'), soldiers: 8 }]; const before = armiesList(s).length; aiRecruit(aiContext(s, 'tagalog')); expect(armiesList(s).length).toBe(before + 1); expect(a.squads.length).toBe(10);
  });
});

describe('difficulty changes decision quality (placeholders), never combat or economy numbers', () => {
  /** A small Tagalog army next to a much larger Pintado army (the player's). */
  const outmatched = (d: 'easy' | 'normal' | 'hard') => { const s = game(d), a = army(s, 'tagalog'), p = army(s, 'pintado'); const hex = neighboursOf(grid, p)[0]!; a.col = hex.col; a.row = hex.row; a.squads = [{ id: 'weak', unitId: inf('tagalog'), soldiers: 1 }]; for (let i = 0; i < 9; i++) p.squads.push({ id: `big${i}`, unitId: inf('pintado'), soldiers: 8 }); return { s, a, p }; };
  it('Easy does not judge strength: the weak army attacks; Hard declines the fight and retreats to its settlement', () => {
    const e = outmatched('easy'); const re = campaignAi(e.s, 'tagalog'); expect(re.attacks).toBe(1);
    const h = outmatched('hard'); const rh = campaignAi(h.s, 'tagalog'); expect(rh.attacks).toBe(0); expect(rh.retreated).toBe(1); expect(hexDistance(h.a, home(h.s, 'tagalog'))).toBeLessThan(hexDistance(neighboursOf(grid, h.p)[0]!, home(h.s, 'tagalog')));
  });
  it('Normal does not throw the weak army at a hopeless fight (planning finds it inadequate, it waits in reserve) and does not retreat', () => {
    const n = outmatched('normal'); const r = campaignAi(n.s, 'tagalog'); expect(r.attacks).toBe(0); expect(r.retreated).toBe(0); expect(n.s.objectives![n.a.id]!.role).toBe('reserve');
  });
  it('difficulty changes no unit, combat or economy value: the same state differs only through decisions', () => {
    const a = game('easy'), b = game('hard'); expect(a.treasuries).toEqual(b.treasuries); expect(Object.values(a.settlements).map((x) => x.inventory)).toEqual(Object.values(b.settlements).map((x) => x.inventory)); expect(strengthOf(army(a, 'tagalog'))).toBe(strengthOf(army(b, 'tagalog')));
    expect(BEHAVIOUR.difficulty.easy).toBeDefined(); expect(BEHAVIOUR.difficulty.hard!.attackMinStrengthRatio).toBeGreaterThan(BEHAVIOUR.difficulty.easy!.attackMinStrengthRatio);
  });
  it('the AI is deterministic: the same game and difficulty play out identically', () => {
    const run = (d: 'easy' | 'hard') => { const s = game(d); for (let i = 0; i < 5; i++) endPlayerTurn(s); return JSON.stringify(s); };
    expect(run('hard')).toBe(run('hard')); expect(run('easy')).toBe(run('easy'));
  });
});

describe('defending threatened settlements', () => {
  it('a free army moves to a settlement with an enemy army nearby (Normal and Hard), but not on Easy', () => {
    const setup = (d: 'easy' | 'normal' | 'hard') => { const s = game(d), v = home(s, 'tagalog'), a = army(s, 'tagalog'); a.col = Math.min(MAP.cols - 1, v.col + 5); a.row = v.row; a.remainingMovement = 4; createArmy(s, 'pintado', neighboursOf(grid, v)[3]!, [{ unitId: inf('pintado'), soldiers: 8 }]); return { s, v, a }; };
    const n = setup('normal'), before = hexDistance(n.a, n.v); const rn = campaignAi(n.s, 'tagalog'); expect(rn.defended).toBe(1); expect(hexDistance(n.a, n.v)).toBeLessThan(before);
    const e = setup('easy'); expect(campaignAi(e.s, 'tagalog').defended).toBe(0);
  });
  it('an army standing on a threatened settlement holds it (Normal)', () => {
    const s = game('normal'), v = home(s, 'tagalog'), a = army(s, 'tagalog'); a.col = v.col; a.row = v.row; a.remainingMovement = 4; createArmy(s, 'pintado', neighboursOf(grid, v)[3]!, [{ unitId: inf('pintado'), soldiers: 1 }]);
    const r = campaignAi(s, 'tagalog'); expect([a.col, a.row]).toEqual([v.col, v.row]); expect(r.moves).toBe(0);
  });
  it('AI state saved and loaded keeps the same decisions (no hidden state)', () => {
    const s = game('hard'); endPlayerTurn(s); const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; endPlayerTurn(s); endPlayerTurn(back); expect(JSON.stringify(back)).toBe(JSON.stringify(s));
  });
});

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { aiContext, ASWANG_PROFILE, campaignAi, campaignAiActive, HUMAN_PROFILE, hostile, profileFor, setAiEnabled, stepToward, targetsFor } from './ai';
import { AI_PHASES, endPlayerTurn, isPlayerTurn, runAiAction, activeFaction } from './turnManager';
import { armiesList, createArmy, isEnemy, validateArmies, MAX_SQUADS } from './armies';
import { createOverworld, migrateOverworld, type OverworldState } from './state';
import { hexDistance, neighboursOf, MAP } from './world';
import { FACTIONS, rosterOf } from '../battle/defs';
import { ASWANG } from './gameSetup';
import { recruitOptions } from './recruitment';

beforeEach(() => setAiEnabled(true)); afterEach(() => { setAiEnabled(false); delete AI_PHASES.tagalog; delete AI_PHASES[ASWANG]; });
const game = (humans = ['pintado', 'tagalog'], difficulty: 'easy' | 'normal' | 'hard' = 'normal'): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: humans, playerFaction: 'pintado', difficulty });
const of = (s: OverworldState, f: string) => armiesList(s).find((a) => a.faction === f)!;
const grid = { cols: MAP.cols, rows: MAP.rows };
const unit = (f: string) => rosterOf(f).find((u) => u.classId === 'infantry')!.id;

describe('AI turn execution', () => {
  it('acts only in its own turn, never in the player\'s, then passes control back, in the established order with the Aswang last', () => {
    const s = game(['pintado', 'tagalog', 'moro']); const ev = endPlayerTurn(s); const acted = ev.filter((e) => e.type === 'aiAction').map((e) => e.faction);
    expect(acted).toEqual(['tagalog', 'moro', 'aswang']); expect(acted).not.toContain('pintado'); expect(activeFaction(s)).toBe('pintado'); expect(isPlayerTurn(s)).toBe(true); expect(s.turn).toBe(2);
  });
  it('it is on only where the mode enables it: Conquer yes, Campaign no, and not when switched off', () => {
    expect(campaignAiActive(game())).toBe(true); const c = createOverworld(7, { humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado' }); expect(campaignAiActive(c)).toBe(false);
    const before = JSON.stringify(of(c, 'tagalog') ?? {}); endPlayerTurn(c); expect(JSON.stringify(of(c, 'tagalog') ?? {})).toBe(before); setAiEnabled(false); expect(campaignAiActive(game())).toBe(false);
  });
  it('never acts twice in one turn, and not again after a reload in the same round', () => {
    const s = game(); endPlayerTurn(s); const t = of(s, 'tagalog'), snap = JSON.stringify(t); const again = runAiAction(s, {}, []); expect(JSON.stringify(of(s, 'tagalog'))).toBe(snap); expect(again).toBeDefined();
    expect(s.turnState.aiRound!.tagalog).toBe(1); const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back.turnState.aiRound!.tagalog).toBe(1);
  });
  it('cannot get stuck: a failing AI phase is recorded and the turn goes on, and an AI with no armies finishes at once', () => {
    AI_PHASES.tagalog = () => { throw new Error('bad'); }; const s = game(); const ev = endPlayerTurn(s); expect(ev.some((e) => e.type === 'aiFailed')).toBe(true); expect(isPlayerTurn(s)).toBe(true);
    delete AI_PHASES.tagalog; for (const a of armiesList(s)) if (a.faction === 'tagalog') delete s.armies[a.id]; expect(campaignAi(s, 'tagalog')).toMatchObject({ attacks: 0, moves: 0, idle: 0 });
  });
  it('the player cannot act while an AI faction executes (it is not the player\'s turn then)', () => {
    const seen: boolean[] = []; AI_PHASES.tagalog = (st) => { seen.push(isPlayerTurn(st)); }; const s = game(); endPlayerTurn(s); expect(seen).toEqual([false]);
  });
});

describe('relations and targets', () => {
  it('every faction is hostile to every other (free for all): humans to humans, humans to the Aswang, the player to the AI, with no alliances', () => {
    const ids = Object.keys(FACTIONS); for (const a of ids) for (const b of ids) expect(hostile(a, b)).toBe(a !== b);
    const s = game(['pintado', 'tagalog']); expect(isEnemy(of(s, 'tagalog'), of(s, 'pintado'))).toBe(true); const w = createArmy(s, ASWANG, { col: 3, row: 3 }, [{ unitId: rosterOf(ASWANG)[0]!.id }]); expect(isEnemy(of(s, 'tagalog'), w)).toBe(true); expect(isEnemy(of(s, 'pintado'), w)).toBe(true);
  });
  it('the human AI picks the nearest enemy settlement or army, never its own or a friendly one, the same way every time', () => {
    const s = game(), t = of(s, 'tagalog'), ctx = aiContext(s, 'tagalog'); const list = targetsFor(ctx, t); expect(list.length).toBeGreaterThan(0); expect(list.every((x) => x.distance === hexDistance(t, x.hex))).toBe(true);
    for (let i = 1; i < list.length; i++) expect(list[i]!.distance).toBeGreaterThanOrEqual(list[i - 1]!.distance); for (const x of list) { const owner = x.kind === 'settlement' ? s.settlements[x.id]!.faction : s.armies[x.id]!.faction; expect(owner).not.toBe('tagalog'); }
    expect(JSON.stringify(targetsFor(ctx, t))).toBe(JSON.stringify(targetsFor(aiContext(game(), 'tagalog'), of(game(), 'tagalog'))));
  });
  it('the Aswang use their own profile: they go for human settlements first even when a human army is nearer; the human profile takes the nearest of either', () => {
    expect(profileFor(ASWANG)).toBe(ASWANG_PROFILE); expect(profileFor('moro')).toBe(HUMAN_PROFILE); expect(ASWANG_PROFILE).not.toEqual(HUMAN_PROFILE);
    const s = game(), home = Object.values(s.settlements).find((x) => x.faction === 'pintado')!; const w = createArmy(s, ASWANG, { col: home.col + 6, row: home.row }, [{ unitId: rosterOf(ASWANG)[0]!.id }]);
    const near = createArmy(s, 'pintado', { col: w.col - 1, row: w.row }, [{ unitId: unit('pintado') }]); expect(near.col).toBe(w.col - 1);
    const a = targetsFor(aiContext(s, ASWANG), w)[0]!; expect(a.kind).toBe('settlement'); const h = createArmy(s, 'tagalog', { col: w.col + 1, row: w.row }, [{ unitId: unit('tagalog') }]); expect(targetsFor(aiContext(s, 'tagalog'), h)[0]!.distance).toBeLessThanOrEqual(targetsFor(aiContext(s, 'tagalog'), h).at(-1)!.distance);
  });
  it('with no valid target the army stays where it is', () => {
    const s = game(); for (const a of armiesList(s)) if (a.faction === 'pintado') delete s.armies[a.id]; for (const x of Object.values(s.settlements)) if (x.faction === 'pintado') delete s.settlements[x.id];
    const t = of(s, 'tagalog'), at = [t.col, t.row]; expect(targetsFor(aiContext(s, 'tagalog'), t)).toEqual([]); expect(campaignAi(s, 'tagalog')).toMatchObject({ attacks: 0, moves: 0, idle: 1 }); expect([t.col, t.row]).toEqual(at); expect(t.remainingMovement).toBe(t.movementAllowance);
  });
});

describe('AI movement', () => {
  it('moves toward its selected target within its movement allowance and never beyond the map', () => {
    const s = game(), t = of(s, 'tagalog'), tgt = targetsFor(aiContext(s, 'tagalog'), t)[0]!, d0 = hexDistance(t, tgt.hex), allow = t.movementAllowance; campaignAi(s, 'tagalog');
    expect(hexDistance(t, tgt.hex)).toBe(d0 - allow); expect(t.remainingMovement).toBe(0); expect(t.col).toBeGreaterThanOrEqual(0); expect(t.row).toBeLessThan(MAP.rows); // 4 hexes closer, no more
  });
  it('closes the distance turn after turn and re-evaluates its target each turn', () => {
    const s = game(); const d: number[] = []; for (let i = 0; i < 2; i++) { const t = of(s, 'tagalog'); if (!t) break; d.push(targetsFor(aiContext(s, 'tagalog'), t)[0]?.distance ?? 0); endPlayerTurn(s); } expect(d[1]!).toBeLessThan(d[0]!);
  });
  it('does not walk through or onto enemy-occupied hexes (it attacks them instead), and uses only reachable hexes', () => {
    const s = game(), t = of(s, 'tagalog'); const tgt = targetsFor(aiContext(s, 'tagalog'), t)[0]!; const blocker = createArmy(s, 'moro', { col: t.col + Math.sign(tgt.hex.col - t.col), row: t.row }, [{ unitId: unit('moro') }]);
    const step = stepToward(s, t, tgt.hex); if (step) { expect(step.col === blocker.col && step.row === blocker.row).toBe(false); expect(neighboursOf(grid, step).length).toBeGreaterThan(0); }
  });
  it('an AI army next to the player\'s army attacks it; the battle waits for the player to defend (BV-70), nothing resolved yet', () => {
    const s = game(), p = of(s, 'pintado'), hex = neighboursOf(grid, p)[0]!; const foe = createArmy(s, 'tagalog', hex, [{ unitId: unit('tagalog') }, { unitId: unit('tagalog') }, { unitId: unit('tagalog') }]); const r = campaignAi(s, 'tagalog');
    expect(r.attacks).toBe(1); expect(s.resolvedBattles).toBeUndefined(); expect(s.pendingBattle?.playerSide).toBe('defender'); expect(validateArmies(s)).toEqual([]); void foe;
  });
  it('never exceeds the 10-squad limit (it never changes squads) and leaves every army valid', () => {
    const s = game(['pintado', 'tagalog', 'moro', 'cordillera']); for (let i = 0; i < 6; i++) endPlayerTurn(s); for (const a of armiesList(s)) expect(a.squads.length).toBeLessThanOrEqual(MAX_SQUADS); expect(validateArmies(s)).toEqual([]);
  });
});

describe('difficulty and recruitment access', () => {
  it('difficulty reaches the AI through its config but changes no decision yet: Easy, Normal and Hard play identically', () => {
    const run = (d: 'easy' | 'normal' | 'hard') => { const s = game(['pintado', 'tagalog'], d); for (let i = 0; i < 3; i++) endPlayerTurn(s); s.setup.difficulty = 'normal'; return JSON.stringify(s); };
    expect(aiContext(game(['pintado', 'tagalog'], 'hard'), 'tagalog').config.difficulty).toBe('hard'); expect(run('easy')).toBe(run('hard'));
  });
  it('the human AI can reach the recruitment system (options, queue, assign, form) through its context', () => {
    const s = game(), ctx = aiContext(s, 'tagalog'), v = Object.values(s.settlements).find((x) => x.faction === 'tagalog')!; v.inventory = { gold: 900, lumber: 0, iron: 0, food: 200 };
    expect(ctx.recruitment.options(v).some((o) => o.available)).toBe(true); expect(ctx.recruitment.queue(v.id, 'infantry', 2).ok).toBe(true); expect(ctx.recruitment.training(v.id)).toBe(1); expect(ctx.recruitment.waiting(v.id)).toBe(0);
    v.garrison = [{ id: 'squad-5000', unitId: unit('tagalog'), soldiers: 3 }]; expect(ctx.recruitment.form(v.id, ['squad-5000']).ok).toBe(true); expect(recruitOptions).toBeDefined();
  });
});

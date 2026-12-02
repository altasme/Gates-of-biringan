import { describe, expect, it } from 'vitest';
import { autoresolveField } from '../field/FieldAI';
import { createField, validateBattle } from '../field/FieldSim';
import { applyBattleResult, armyOf, battleSetup, CAMPAIGN_DATA, createCampaign, endTurn, hexDef, legalMoves, moveArmy, neighbours, soldiersIn, survivorsOf } from './CampaignSim';

describe('campaign map (Phase 3)', () => {
  it('has 12 hexes with symmetric neighbours and a way from the home town to the Aswang stronghold', () => {
    expect(CAMPAIGN_DATA.hexes).toHaveLength(12);
    for (const h of CAMPAIGN_DATA.hexes) { expect(neighbours(h.id).length).toBeGreaterThanOrEqual(2); for (const n of neighbours(h.id)) expect(neighbours(n)).toContain(h.id); }
    const seen = new Set(['home']); let grew = true;
    while (grew) { grew = false; for (const id of [...seen]) for (const n of neighbours(id)) if (!seen.has(n)) { seen.add(n); grew = true; } }
    expect(seen.has(CAMPAIGN_DATA.winHex)).toBe(true); expect(seen.size).toBe(12);
  });
  it('starts on turn 1 with the player holding the home town, an army in it, and the Aswang holding the stronghold', () => {
    const s = createCampaign(); expect(s.turn).toBe(1); expect(s.phase).toBe('playing');
    expect(s.hexes.home!.owner).toBe('player'); expect(armyOf(s, 'army-1')!.hex).toBe('home'); expect(s.hexes.gate!.owner).toBe('aswang');
    expect(soldiersIn(armyOf(s, 'army-1')!)).toBe(31);
  });
});

describe('movement and capture', () => {
  it('an army moves one hex a turn; an empty hex is taken at once; the next turn it can move again', () => {
    const s = createCampaign(); const first = neighbours('home').find((n) => !s.hexes[n]!.garrison)!;
    expect(legalMoves(s, 'army-1').sort()).toEqual(neighbours('home').sort());
    const r = moveArmy(s, 'army-1', first); expect(r).toEqual({ kind: 'moved', captured: true });
    expect(s.hexes[first]!.owner).toBe('player'); expect(armyOf(s, 'army-1')!.hex).toBe(first);
    expect(legalMoves(s, 'army-1')).toEqual([]); expect(moveArmy(s, 'army-1', 'home').kind).toBe('illegal');
    endTurn(s); expect(s.turn).toBe(2); expect(legalMoves(s, 'army-1').length).toBeGreaterThan(0);
  });
  it('rejects a move to a hex that is not next door, and moves after the campaign has ended', () => {
    const s = createCampaign(); expect(moveArmy(s, 'army-1', 'gate')).toEqual({ kind: 'illegal', reason: 'not a neighbouring hex' });
    expect(moveArmy(s, 'nobody', 'banyan').kind).toBe('illegal'); s.phase = 'lost'; expect(moveArmy(s, 'army-1', 'rice-fields').kind).toBe('illegal');
  });
  it('moving into a defended Aswang hex starts a battle and changes nothing until the result is written back', () => {
    const s = createCampaign(); const a = armyOf(s, 'army-1')!; a.hex = 'rice-fields'; const snap = structuredClone(s);
    const r = moveArmy(s, 'army-1', 'haunted-plain'); expect(r).toEqual({ kind: 'battle', request: { armyId: 'army-1', from: 'rice-fields', target: 'haunted-plain' } });
    expect(s).toEqual(snap);
  });
});

describe('launching a battle and writing the result back', () => {
  const near = () => { const s = createCampaign(); armyOf(s, 'army-1')!.hex = 'rice-fields'; return s; };
  const request = { armyId: 'army-1', from: 'rice-fields', target: 'haunted-plain' };
  it('the battle is the army against the garrison: groups of the roster number, a smaller last group, the commander, the Lord', () => {
    const s = near(); const a = armyOf(s, 'army-1')!; a.units.pintado_warrior = 11;
    const setup = battleSetup(s, request); expect(validateBattle(setup)).toEqual([]); expect(setup.battle).toEqual({ type: 'FIELD_BATTLE', enemyFactionType: 'ASWANG' });
    const groups = (u: string) => setup.player.filter((p) => p.unit === u).map((p) => [p.available, p.troops]);
    expect(groups('pintado_warrior')).toEqual([[1, 8], [1, 3]]); expect(groups('pintado_marksman')).toEqual([[2, 5]]); expect(groups('commander')).toEqual([[1, undefined]]);
    expect(setup.enemy.pool.every((p) => p.regiments === s.hexes['haunted-plain']!.garrison)).toBe(true); expect(setup.enemy.leader?.unit).toBe('aswang_lord');
    const f = createField(setup, 1); expect(f.reserve.filter((r) => r.defId === 'pintado_warrior').reduce((n, r) => n + r.troops, 0)).toBe(11);
  });
  it('a victory takes the hex, removes the dead from the army and changes Cohesion by +10', () => {
    const s = near(); const before = soldiersIn(armyOf(s, 'army-1')!); const setup = battleSetup(s, request);
    let won; for (let seed = 1; seed < 40 && !won; seed++) { const r = autoresolveField(setup, seed); if (r.result.phase === 'victory') won = r.state; }
    expect(won, 'the battle AI should win this easy garrison at least once').toBeDefined();
    const alive = survivorsOf(won!); applyBattleResult(s, request, won!);
    const a = armyOf(s, 'army-1')!; expect(s.hexes['haunted-plain']!.owner).toBe('player'); expect(a.hex).toBe('haunted-plain'); expect(a.moved).toBe(true);
    expect(soldiersIn(a)).toBe(Object.entries(alive).filter(([id]) => id !== 'commander').reduce((n, [, c]) => n + c, 0)); expect(soldiersIn(a)).toBeLessThanOrEqual(before);
    expect(a.cohesion).toBe(100); expect(s.lastBattle).toMatchObject({ result: 'victory', hex: 'haunted-plain', cohesionDelta: 10 });
  });
  it('a defeat destroys the army, leaves the hex with the Aswang, and loses the campaign when no army remains', () => {
    const s = near(); const a = armyOf(s, 'army-1')!; a.units = { pintado_warrior: 1 }; a.commander = false; a.cohesion = 50;
    const setup = battleSetup(s, request); setup.enemy.pool.forEach((p) => (p.regiments = 4));
    let lost; for (let seed = 1; seed < 40 && !lost; seed++) { const r = autoresolveField(setup, seed); if (r.result.phase === 'defeat') lost = r.state; }
    expect(lost).toBeDefined(); applyBattleResult(s, request, lost!);
    expect(s.armies).toHaveLength(0); expect(s.hexes['haunted-plain']!.owner).toBe('aswang'); expect(s.phase).toBe('lost');
  });
  it('an unfinished battle changes nothing', () => {
    const s = near(); const snap = structuredClone(s); applyBattleResult(s, request, createField(battleSetup(s, request), 1)); expect(s).toEqual(snap);
  });
  it('taking the stronghold wins the campaign', () => {
    const s = createCampaign(); armyOf(s, 'army-1')!.hex = 'haunted-plain'; s.hexes.gate!.garrison = 0; expect(moveArmy(s, 'army-1', 'gate').kind).toBe('moved'); expect(s.phase).toBe('won');
    expect(hexDef('gate').stronghold).toBe(true);
  });
});

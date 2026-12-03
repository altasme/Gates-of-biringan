import { describe, expect, it } from 'vitest';
import { autoresolveField } from './FieldAI';
import { applyFieldCommand, createField, deployRegiment, enemyTroopsOnField, FIELD_STEP, objectiveMet, playerEliminated, playerTroops, stepField, validateBattle } from './FieldSim';
import { FIELD_TEST } from './defs';
import type { FieldSetup, FieldState } from './types';

/** Field Battle rules (BUILD SPECIFICATION: THREE BATTLE TYPES, sections 2, 3, 6, 10): victory and defeat are separate evaluations. */
const FIXED = { start: 10, cap: 10, regenPerSecs: 0 };
const NO_BROOD = { night: false, waveInterval: 999, waveIntervalJitter: 0, firstWaveAt: 999, baseWaveSize: 1, waveJitter: 0, pool: [] as { unit: string; regiments: number }[] };
const aswangBattle = (over: Partial<FieldSetup> = {}): FieldSetup => ({ command: FIXED, player: [{ unit: 'pintado_warrior', available: 1, troops: 3 }, { unit: 'commander', available: 1 }], battle: { type: 'FIELD_BATTLE', enemyFactionType: 'ASWANG' }, enemy: { ...NO_BROOD, leader: { unit: 'aswang_lord', x: 3000 } }, ...over });
const humanBattle = (over: Partial<FieldSetup> = {}): FieldSetup => ({ command: FIXED, player: [{ unit: 'pintado_warrior', available: 1, troops: 3 }, { unit: 'commander', available: 1 }], battle: { type: 'FIELD_BATTLE', enemyFactionType: 'HUMAN' }, enemy: { ...NO_BROOD, leader: { unit: 'commander', x: 3000 } }, ...over });
const start = (setup: FieldSetup): FieldState => { const s = createField(setup, 1); deployRegiment(s, 'pintado_warrior'); applyFieldCommand(s, { type: 'order', order: 'hold' }); for (let i = 0; i < 20; i++) stepField(s); return s; }; // a second, so the whole group has walked out
const kill = (s: FieldState, pred: (o: FieldState['soldiers'][number]) => boolean): void => { for (const o of s.soldiers) if (pred(o)) o.hp = 0; };
const settle = (s: FieldState): void => { stepField(s, FIELD_STEP); };
const lord = (s: FieldState) => s.soldiers.find((o) => o.id === s.leaderId);
const withTroops = (setup: FieldSetup, n: number): FieldSetup => ({ ...setup, enemy: { ...setup.enemy, pool: [{ unit: 'tagalog_warrior', regiments: n }] }, placed: [{ unit: 'tagalog_warrior', x: 2900, count: 2 }] });

describe('Field Battle against the Aswang: kill the Aswang Lord', () => {
  it('the Lord stays at his base, does not walk, and the objective is not met while he lives', () => {
    const s = start(aswangBattle()); const x0 = lord(s)!.x;
    applyFieldCommand(s, { type: 'order', order: 'charge' });
    for (let i = 0; i < 100; i++) stepField(s);
    expect(lord(s)!.x).toBe(x0); expect(objectiveMet(s)).toBe(false);
  });
  it('killing the Lord is victory at once, even with summoned Aswang still alive', () => {
    const s = start(withTroops(aswangBattle(), 1)); applyFieldCommand(s, { type: 'order', order: 'hold' });
    expect(enemyTroopsOnField(s)).toBeGreaterThan(0);
    kill(s, (o) => o.id === s.leaderId); settle(s);
    expect(s.leaderDead).toBe(true); expect(s.phase).toBe('victory'); expect(enemyTroopsOnField(s)).toBeGreaterThan(0);
  });
  it('killing every summoned Aswang without the Lord is not victory', () => {
    const s = start(withTroops(aswangBattle(), 1));
    kill(s, (o) => o.side === 'enemy' && o.id !== s.leaderId); settle(s);
    expect(s.phase).toBe('active'); expect(objectiveMet(s)).toBe(false);
  });
  it('after victory nothing spawns or fights any more (the result is final)', () => {
    const s = start(withTroops(aswangBattle(), 3)); kill(s, (o) => o.id === s.leaderId); settle(s);
    expect(s.phase).toBe('victory'); const n = s.soldiers.length, t = s.time;
    for (let i = 0; i < 200; i++) stepField(s);
    expect(s.soldiers.length).toBe(n); expect(s.time).toBe(t); expect(s.phase).toBe('victory');
  });
  it('the Lord fights when the player reaches his base', () => {
    const s = createField(aswangBattle({ enemy: { ...NO_BROOD, leader: { unit: 'aswang_lord', x: 400 } } }), 1);
    deployRegiment(s, 'pintado_warrior'); applyFieldCommand(s, { type: 'order', order: 'charge' });
    for (let i = 0; i < 200; i++) stepField(s);
    expect(s.soldiers.filter((o) => o.side === 'player').some((o) => o.hp < o.maxHp) || s.killed.player > 0).toBe(true);
  });
});

describe('Field Battle against a human faction: kill the Commander AND eliminate all enemy troops', () => {
  it('killing the Commander while troops remain is not victory', () => {
    const s = start(withTroops(humanBattle(), 2)); kill(s, (o) => o.id === s.leaderId); settle(s);
    expect(s.leaderDead).toBe(true); expect(s.phase).toBe('active');
  });
  it('eliminating every troop while the Commander lives is not victory', () => {
    const s = start(withTroops(humanBattle(), 0)); kill(s, (o) => o.side === 'enemy' && o.id !== s.leaderId); settle(s);
    expect(s.phase).toBe('active');
  });
  it('both together is victory', () => {
    const s = start(withTroops(humanBattle(), 0)); kill(s, (o) => o.side === 'enemy'); settle(s);
    expect(s.phase).toBe('victory');
  });
  it('troops still undeployed count by default: the Commander and the field cleared is not enough', () => {
    const s = start(withTroops(humanBattle(), 5)); kill(s, (o) => o.side === 'enemy'); settle(s);
    expect(s.phase).toBe('active'); expect(objectiveMet(s)).toBe(false);
  });
  it('UNRESOLVED rule kept configurable: with "stop", undeployed troops no longer count after the Commander dies', () => {
    const setup = withTroops(humanBattle(), 5); setup.enemy.undeployedAfterLeaderDeath = 'stop';
    const s = start(setup); kill(s, (o) => o.side === 'enemy'); settle(s);
    expect(s.phase).toBe('victory');
  });
  it('a human battle with no troops at all ends when the Commander falls (no invalid state)', () => {
    const s = start(humanBattle()); expect(enemyTroopsOnField(s)).toBe(0); expect(s.phase).toBe('active');
    kill(s, (o) => o.id === s.leaderId); settle(s); expect(s.phase).toBe('victory');
  });
});

describe('player defeat: all player units eliminated (both battle kinds)', () => {
  for (const [name, setup] of [['Aswang', aswangBattle()], ['human', humanBattle()]] as const) {
    it(`${name}: all player units eliminated is defeat`, () => {
      const s = start({ ...setup, player: [{ unit: 'pintado_warrior', available: 1, troops: 3 }] });
      kill(s, (o) => o.side === 'player'); settle(s);
      expect(playerEliminated(s)).toBe(true); expect(s.phase).toBe('defeat');
    });
    it(`${name}: the player's Commander dying alone is not defeat while other units live`, () => {
      const s = createField(setup, 1); deployRegiment(s, 'commander'); deployRegiment(s, 'pintado_warrior'); for (let i = 0; i < 200; i++) stepField(s);
      kill(s, (o) => o.side === 'player' && o.defId === 'commander'); settle(s);
      expect(s.commanderDied).toBe(true); expect(s.phase).toBe('active'); expect(playerTroops(s)).toBeGreaterThan(0);
    });
  }
  it('the player is not defeated while groups can still be deployed', () => {
    const s = start(aswangBattle({ player: [{ unit: 'pintado_warrior', available: 2, troops: 3 }] })); kill(s, (o) => o.side === 'player'); settle(s);
    expect(s.phase).toBe('active');
  });
  it('if the last player unit and the Lord fall in the same update the result is DEFEAT (deterministic, flagged for approval)', () => {
    const s = start(aswangBattle({ player: [{ unit: 'pintado_warrior', available: 1, troops: 3 }] }));
    kill(s, (o) => o.side === 'player' || o.id === s.leaderId); settle(s);
    expect(s.phase).toBe('defeat');
  });
});

describe('battle configuration', () => {
  it('rejects invalid combinations instead of starting with the wrong objective', () => {
    expect(validateBattle(aswangBattle({ battle: { type: 'SIEGE_ATTACK', enemyFactionType: 'ASWANG' } })).join()).toMatch(/needs a portal to destroy/); // the siege types are built now: each needs its own objective data
    expect(validateBattle(aswangBattle({ battle: { type: 'SIEGE_DEFENSE', enemyFactionType: 'HUMAN' }, enemy: { ...NO_BROOD } })).join()).toMatch(/empty army is refused/);
    expect(validateBattle(aswangBattle({ enemy: { ...NO_BROOD } })).join()).toMatch(/needs an enemy leader/);
    expect(validateBattle(aswangBattle({ enemy: { ...NO_BROOD, leader: { unit: 'commander', x: 3000 } } })).join()).toMatch(/Aswang Lord/);
    expect(validateBattle(humanBattle({ enemy: { ...NO_BROOD, leader: { unit: 'aswang_lord', x: 3000 } } })).join()).toMatch(/Commander/);
    expect(validateBattle(humanBattle({ enemy: { ...NO_BROOD, leader: { unit: 'nobody', x: 3000 } } })).join()).toMatch(/unknown leader/);
    expect(() => createField(aswangBattle({ battle: { type: 'SIEGE_ATTACK', enemyFactionType: 'ASWANG' } }))).toThrow(/invalid battle/);
    expect(validateBattle(aswangBattle())).toEqual([]); expect(validateBattle(humanBattle())).toEqual([]);
  });
  it('the real test battle is a field battle against the Aswang with the Aswang Lord at the gate', () => {
    expect(FIELD_TEST.battle).toEqual({ type: 'FIELD_BATTLE', enemyFactionType: 'ASWANG' });
    const s = createField(structuredClone(FIELD_TEST), 1);
    expect(lord(s)!.defId).toBe('aswang_lord'); expect(s.battle.enemyFactionType).toBe('ASWANG');
  });
  it('a battle with no leader keeps the old rule (no enemies and none to send)', () => {
    const s = createField({ ...aswangBattle(), battle: undefined, enemy: { ...NO_BROOD } }, 1);
    deployRegiment(s, 'pintado_warrior'); stepField(s); settle(s); expect(s.phase).toBe('victory');
  });
  it('the whole real battle is decided exactly once and the AI can finish it', () => {
    const { result, state } = autoresolveField(undefined, 3);
    expect(['victory', 'defeat']).toContain(result.phase);
    if (result.phase === 'victory') expect(state.leaderDead).toBe(true);
  });
});

describe('Command (director): slowly accumulating, better units cost more, kills add Command', () => {
  it('the real configuration starts low, builds slowly and rewards kills', () => {
    expect(FIELD_TEST.command).toEqual({ start: 3, cap: 10, regenPerSecs: 4, killRewardFactor: 0.5 });
    const s = createField(structuredClone(FIELD_TEST), 1); expect(s.command).toBe(3);
    deployRegiment(s, 'pintado_warrior'); for (let i = 0; i < 200; i++) stepField(s); // 10 s: +2.5 regenerated, minus the Warrior's 1
    expect(s.command).toBeCloseTo(3 - 1 + 10 / 4, 1);
  });
  it('better units cost more Command: Infantry 1, Archer 2, Spearman 2, Support 3, Heavy 4, the commander free', () => {
    const cost = (id: string) => createField(structuredClone(FIELD_TEST), 1) && Object.fromEntries(['pintado_warrior', 'pintado_marksman', 'pintado_spearman', 'pintado_shaman', 'pintado_berserker', 'commander'].map((u) => [u, 0]))[id];
    expect(cost('commander')).toBe(0);
    const s = createField({ ...structuredClone(FIELD_TEST), command: { start: 100, cap: 100, regenPerSecs: 0 } }, 1);
    const spend = (u: string) => { const before = s.command; deployRegiment(s, u); return before - s.command; };
    expect([spend('pintado_warrior'), spend('pintado_marksman'), spend('pintado_spearman'), spend('pintado_shaman'), spend('pintado_berserker'), spend('commander')]).toEqual([1, 2, 2, 3, 4, 0]);
  });
  it('killing an enemy adds half its deploy cost in Command (capped), and killing the Lord adds none', () => {
    const s = start(withTroops(aswangBattle({ command: { start: 2, cap: 10, regenPerSecs: 0, killRewardFactor: 0.5 } }), 0));
    const before = s.command; kill(s, (o) => o.side === 'enemy' && o.id !== s.leaderId); settle(s);
    expect(s.command).toBeCloseTo(before + 2 * 0.5 * 1, 5); // two Tagalog Warriors (Infantry, cost 1)
    const c = s.command; kill(s, (o) => o.id === s.leaderId); settle(s); expect(s.command).toBe(c);
    const capped = start({ ...aswangBattle({ command: { start: 10, cap: 10, regenPerSecs: 0, killRewardFactor: 0.5 } }), placed: [{ unit: 'tagalog_warrior', x: 2900, count: 6 }] }); // 9 after the Warrior deploy, +3 from six kills, capped at 10
    kill(capped, (o) => o.side === 'enemy' && o.id !== capped.leaderId); settle(capped); expect(capped.command).toBe(10);
  });
  it('no kill reward when the factor is absent', () => {
    const s = start(withTroops(aswangBattle(), 0)); const before = s.command; kill(s, (o) => o.side === 'enemy' && o.id !== s.leaderId); settle(s);
    expect(s.command).toBe(before);
  });
});

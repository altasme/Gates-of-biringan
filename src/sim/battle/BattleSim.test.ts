import { describe, expect, it } from 'vitest';
import { balance } from '../../data/types';
import { autoresolve } from './autoresolve';
import { applyCommand, createBattle, damageFor, step, STEP } from './BattleSim';
import { SCENARIOS } from './defs';
import type { BattleState, Scenario, Unit } from './types';

const unit = (defId: string, side: 'player' | 'enemy', x: number, id = `${defId}${x}`): Unit => ({ id, defId, side, x, prevX: x, hp: 1000, maxHp: 1000, cooldown: 0 });
const run = (s: BattleState, secs: number) => { for (let i = 0; i < secs / STEP; i++) step(s); };

/** A battle with no enemy brood and hand-placed units. */
function sandbox(): BattleState {
  const sc: Scenario = { name: 't', player: [{ unit: 'batukan', count: 4 }], enemy: { brood: 0, kapre: 0, kapreWave: 1, night: false, waveInterval: 999, firstWaveAt: 999, baseWaveSize: 1 } };
  const s = createBattle(sc, 1);
  s.reserve = [{ id: 'keep', defId: 'batukan' }]; // keep the battle from ending
  s.brood.budget = 1; // enemy never finishes, so the sandbox stays open
  return s;
}

describe('damage rules', () => {
  it('armor reduces damage by a flat amount, minimum 1', () => {
    expect(damageFor(unit('tigbangkaw', 'player', 0), unit('kapre', 'enemy', 30), 30)).toBe(18 - 3 + 0); // spear 9 x2 vs Large, -3 armor
    expect(damageFor(unit('batukan', 'player', 0), unit('kapre', 'enemy', 30), 30)).toBe(7);
    expect(damageFor(unit('tigpana', 'player', 0), unit('kapre', 'enemy', 300), 300)).toBe(5);
    expect(damageFor(unit('tigpana', 'player', 0), unit('kapre', 'enemy', 300), 300, 0.1)).toBe(1); // never below 1
  });
  it('archers deal half damage in melee', () => {
    expect(damageFor(unit('tigpana', 'player', 0), unit('balbal', 'enemy', 300), 300)).toBe(8);
    expect(damageFor(unit('tigpana', 'player', 0), unit('balbal', 'enemy', 20), 20)).toBe(4);
  });
});

describe('command and deployment', () => {
  it('starts at 4, regenerates 1 per 3 s and caps at 10', () => {
    const s = sandbox();
    expect(s.command).toBe(4);
    run(s, 9); expect(s.command).toBeCloseTo(7, 1);
    run(s, 60); expect(s.command).toBe(10);
  });
  it('deploying spends Command and takes soldiers from reserve', () => {
    const s = createBattle('test-1', 1);
    expect(applyCommand(s, { type: 'deploy', unitId: 'batukan' })).toBe('ok');
    expect(s.command).toBe(3); expect(s.units).toHaveLength(1); expect(s.reserve).toHaveLength(13);
  });
  it('refuses when Command is short or reserve is empty', () => {
    const s = createBattle('test-1', 1);
    s.command = 0.5;
    expect(applyCommand(s, { type: 'deploy', unitId: 'batukan' })).toBe('no-command');
    expect(applyCommand(s, { type: 'deploy', unitId: 'kapre' })).toBe('no-reserve');
  });
  it('Deploy all spends everything it can afford', () => {
    const s = createBattle('test-1', 1);
    applyCommand(s, { type: 'deployAll' });
    expect(s.units).toHaveLength(4); expect(s.command).toBe(0);
  });
  it('respects the on-field cap', () => {
    const s = createBattle('test-1', 1);
    s.command = 10;
    for (let i = 0; i < balance.battle.onFieldCap; i++) s.units.push(unit('batukan', 'player', 500 + i * 20, `x${i}`));
    expect(applyCommand(s, { type: 'deploy', unitId: 'batukan' })).toBe('field-full');
  });
  it('spawns deployed soldiers without overlapping', () => {
    const s = createBattle('test-1', 1); s.command = 10;
    applyCommand(s, { type: 'deployAll' });
    const xs = s.units.map((u) => u.x).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) expect((xs[i] as number) - (xs[i - 1] as number)).toBeGreaterThanOrEqual(balance.battle.spacing);
  });
});

describe('orders', () => {
  it('hold stays, advance moves toward the enemy base, retreat returns', () => {
    const s = sandbox(); s.units.push(unit('batukan', 'player', 600, 'a'));
    run(s, 2); expect(s.units[0]?.x).toBe(600);
    applyCommand(s, { type: 'order', order: 'advance' }); run(s, 2);
    expect(s.units[0]?.x).toBeCloseTo(600 + 45 * 2, 0);
    applyCommand(s, { type: 'order', order: 'retreat' }); run(s, 60);
    expect(Math.abs((s.units[0]?.x ?? 0) - balance.battle.baseXPlayer)).toBeLessThan(1.5);
  });
  it('melee units stop at their attack range and fight', () => {
    const s = sandbox(); const a = unit('batukan', 'player', 600, 'a'); const e = unit('balbal', 'enemy', 900, 'e');
    s.units.push(a, e); applyCommand(s, { type: 'order', order: 'advance' }); run(s, 20);
    expect(Math.abs(a.x - e.x)).toBeLessThanOrEqual(24 + 1e-6);
    expect(e.hp).toBeLessThan(1000);
  });
  it('units never pass through each other', () => {
    const s = sandbox(); s.units.push(unit('batukan', 'player', 600, 'a'), unit('batukan', 'player', 580, 'b'));
    applyCommand(s, { type: 'order', order: 'advance' }); run(s, 5);
    const [a, b] = s.units as [Unit, Unit];
    expect(a.x - b.x).toBeGreaterThanOrEqual(balance.battle.spacing - 1e-6);
  });
});

describe('Aswang side', () => {
  it('starts Frenzy at 20 by day and 50 at night', () => {
    expect(createBattle('test-1', 1).frenzy).toBe(20);
    expect(createBattle('test-night', 1).frenzy).toBe(50);
  });
  it('spends its Brood budget exactly in waves and then runs out', () => {
    const s = createBattle('test-1', 3); let spawned = 0;
    s.recordEvents = true;
    while (!s.outcome && s.time < 400) { step(s); spawned += s.events.filter((e) => e.t === 'spawn').length; s.events = []; }
    expect(spawned).toBe(SCENARIOS['test-1']?.enemy.brood);
    expect(s.brood.budget).toBe(0);
  });
  it('a cleared field pulls the next wave forward', () => {
    const s = createBattle('test-1', 3);
    s.brood.nextWaveAt = 100; s.reserve.push({ id: 'keep', defId: 'batukan' }); // far-off wave, empty field
    step(s);
    expect(s.brood.nextWaveAt).toBeLessThanOrEqual(s.time + balance.battle.clearFieldWaveDelaySecs + 1e-9);
    run(s, 6); expect(s.units.some((u) => u.side === 'enemy')).toBe(true);
  });
  it('Kapre cleaves up to 3 targets', () => {
    const s = sandbox(); s.units.push(unit('kapre', 'enemy', 700, 'k'));
    for (const x of [690, 685, 680, 675]) s.units.push(unit('batukan', 'player', x));
    s.order = 'hold'; run(s, 0.1);
    expect(s.units.filter((u) => u.side === 'player' && u.hp < 1000)).toHaveLength(3);
  });
  it('Frenzy rises when a player soldier dies and decays over time', () => {
    const s = sandbox(); const v = unit('batukan', 'player', 600, 'v'); v.hp = 1; s.units.push(v, unit('balbal', 'enemy', 610, 'b'));
    const before = s.frenzy; step(s);
    expect(s.killed.player).toEqual(['v']); expect(s.frenzy).toBeGreaterThan(before);
    const f = s.frenzy; run(s, 3); expect(s.frenzy).toBeLessThan(f);
  });
});

describe('determinism and autoresolve', () => {
  it('same seed gives an identical result; different seeds can differ', () => {
    const a = autoresolve('test-1', 48213).result, b = autoresolve('test-1', 48213).result;
    expect(a).toEqual(b);
    const durations = new Set([1, 2, 3, 4, 5].map((i) => autoresolve('test-1', i).result.durationSecs));
    expect(durations.size).toBeGreaterThan(1);
  });
  it('terminates inside the 10-minute cap and accounts for every soldier', () => {
    for (const id of Object.keys(SCENARIOS)) {
      const { result } = autoresolve(id, 7);
      expect(result.durationSecs).toBeLessThanOrEqual(10 * 60 + 1);
      const army = (SCENARIOS[id]?.player ?? []).reduce((n, e) => n + e.count, 0);
      expect(result.playerKilled.length + result.survivors.length).toBe(army);
    }
  });
  it('a defeat leaves no survivors and a victory leaves some', () => {
    const win = autoresolve('test-1', 1).result;
    expect(win.outcome).toBe('victory'); expect(win.survivors.length).toBeGreaterThan(0);
    const lose = autoresolve({ ...(SCENARIOS['test-1'] as Scenario), player: [{ unit: 'batukan', count: 1 }] }, 1).result;
    expect(lose.outcome).toBe('defeat'); expect(lose.survivors).toHaveLength(0);
  });
  it('same rules for the human and the AI: replaying commands reproduces the battle', () => {
    const s = createBattle('test-1', 5); applyCommand(s, { type: 'deployAll' }); applyCommand(s, { type: 'order', order: 'advance' });
    const t = createBattle('test-1', 5); applyCommand(t, { type: 'deployAll' }); applyCommand(t, { type: 'order', order: 'advance' });
    run(s, 30); run(t, 30);
    expect(s).toEqual(t);
  });
});

describe('balance bands (test-1, 60 seeded runs)', () => {
  it('is winnable but not trivial, and lasts 2-6 minutes', () => {
    let wins = 0; const lens: number[] = [];
    for (let i = 1; i <= 60; i++) { const r = autoresolve('test-1', i).result; if (r.outcome === 'victory') wins++; lens.push(r.durationSecs); }
    lens.sort((a, b) => a - b);
    expect(wins / 60).toBeGreaterThan(0.4);
    expect(wins / 60).toBeLessThan(1);
    expect(lens[30]).toBeGreaterThan(120); expect(lens[30]).toBeLessThan(360);
  });
});

import { describe, expect, it } from 'vitest';
import { OBJECTIVE_ID, applyFieldCommand, createField, deployRegiment, enemyTroopsOnField, FIELD_STEP, objectiveMet, playerEliminated, stepField, validateBattle } from './FieldSim';
import { committedAccounting, objectiveLines } from './siege';
import { committedTroops, snapshotArmy, snapshotToPlayer, snapshotToPool } from './campaignBridge';
import { sampleAttackingArmy, SIEGE_TEST, testBattle } from './testBattles';
import { createArmy } from '../campaign/armies';
import { createOverworld } from '../campaign/state';
import { rosterOf } from '../battle/defs';
import type { FieldSetup, FieldState } from './types';

/** BUILD SPECIFICATION: THREE BATTLE TYPES: Siege Attack, Siege Defense, the player defeat evaluator and the committed-army accounting. */
const FIXED = { start: 10, cap: 10, regenPerSecs: 0 };
const NO_BROOD = { night: false, waveInterval: 999, waveIntervalJitter: 0, firstWaveAt: 999, baseWaveSize: 1, waveJitter: 0, pool: [] as { unit: string; regiments?: number; soldiers?: number }[] };
const PLAYER = [{ unit: 'pintado_warrior', available: 1, troops: 3 }, { unit: 'commander', available: 1 }];
const LORD = { unit: 'aswang_lord', x: 3540 }, CMDR = { unit: 'commander', x: 3540 };
const attack = (enemy: 'ASWANG' | 'HUMAN', over: Partial<FieldSetup> = {}): FieldSetup => ({ command: FIXED, player: PLAYER, battle: { type: 'SIEGE_ATTACK', enemyFactionType: enemy }, enemy: { ...NO_BROOD, leader: enemy === 'ASWANG' ? LORD : CMDR }, baseObjective: enemy === 'ASWANG' ? { kind: 'portal', hp: 500 } : { kind: 'base', hp: 500 }, ...over });
const defendAswang = (over: Partial<FieldSetup> = {}): FieldSetup => ({ command: FIXED, player: PLAYER, battle: { type: 'SIEGE_DEFENSE', enemyFactionType: 'ASWANG' }, enemy: { ...NO_BROOD, leader: LORD }, defense: { durationSecs: 60 }, ...over });
const defendHuman = (over: Partial<FieldSetup> = {}): FieldSetup => ({ command: FIXED, player: PLAYER, battle: { type: 'SIEGE_DEFENSE', enemyFactionType: 'HUMAN' }, enemy: { ...NO_BROOD, leader: CMDR, pool: snapshotToPool(sampleAttackingArmy()) }, ...over });
/** Deploy everything and let the battle become Active (the player holds at the base). */
const start = (setup: FieldSetup): FieldState => { const s = createField(setup, 1); deployRegiment(s, 'pintado_warrior'); deployRegiment(s, 'commander'); applyFieldCommand(s, { type: 'order', order: 'hold' }); for (let i = 0; i < 30; i++) stepField(s); return s; };
const kill = (s: FieldState, pred: (o: FieldState['soldiers'][number]) => boolean): void => { for (const o of s.soldiers) if (pred(o)) o.hp = 0; };
const settle = (s: FieldState): void => stepField(s, FIELD_STEP);
const players = (s: FieldState) => s.soldiers.filter((o) => o.side === 'player');

describe('Siege Attack against the Aswang: destroy the Portal', () => {
  it('killing the Aswang Lord while the Portal stands is not victory, and the Lord alone never ends the battle', () => {
    const s = start(attack('ASWANG')); kill(s, (o) => o.id === s.leaderId); settle(s);
    expect(s.leaderDead).toBe(true); expect(s.baseObjective!.hp).toBe(500); expect(objectiveMet(s)).toBe(false); expect(s.phase).toBe('active');
  });
  it('the Portal has health that the player\'s soldiers damage through the ordinary combat step, and zero health is victory', () => {
    const s = start(attack('ASWANG', { baseObjective: { kind: 'portal', hp: 40 } })); applyFieldCommand(s, { type: 'order', order: 'charge' });
    for (const u of players(s)) u.x = s.baseObjective!.x - 20; // the warriors stand at the Portal
    const hp0 = s.baseObjective!.hp; stepField(s); expect(s.baseObjective!.hp).toBeLessThan(hp0);
    for (let i = 0; i < 400 && s.phase === 'active'; i++) stepField(s);
    expect(s.baseObjective!.hp).toBe(0); expect(s.phase).toBe('victory');
  });
  it('the Lord keeps fighting and summoning while the Portal is attacked, and his death does not stop the objective working', () => {
    const s = start(attack('ASWANG', { baseObjective: { kind: 'portal', hp: 30 } })); kill(s, (o) => o.id === s.leaderId); settle(s); applyFieldCommand(s, { type: 'order', order: 'charge' });
    for (const u of players(s)) u.x = s.baseObjective!.x - 20;
    for (let i = 0; i < 400 && s.phase === 'active'; i++) stepField(s);
    expect(s.phase).toBe('victory');
  });
  it('setting the Portal to zero health is victory at once (no destruction delay; unapproved)', () => { const s = start(attack('ASWANG')); s.baseObjective!.hp = 0; settle(s); expect(s.phase).toBe('victory'); });
});

describe('Siege Attack against a human faction: destroy the base', () => {
  it('killing the Commander while the Walls stand is not victory', () => { const s = start(attack('HUMAN')); kill(s, (o) => o.id === s.leaderId); settle(s); expect(s.leaderDead).toBe(true); expect(s.phase).toBe('active'); });
  it('breaching the Walls is victory, and the Commander may still be alive', () => { const s = start(attack('HUMAN')); s.baseObjective!.hp = 0; settle(s); expect(s.phase).toBe('victory'); expect(s.leaderDead).toBe(false); });
  it('the base takes damage from soldiers in reach, and the base health shows', () => {
    const s = start(attack('HUMAN')); kill(s, (o) => o.id === s.leaderId); settle(s); applyFieldCommand(s, { type: 'order', order: 'charge' }); for (const u of players(s)) u.x = s.baseObjective!.x - 20;
    stepField(s); expect(s.baseObjective!.hp).toBeLessThan(500); expect(objectiveLines(s)[0]).toBe('OBJECTIVE: DESTROY THE BASE'); expect(objectiveLines(s)[1]).toMatch(/^BASE HEALTH: \d+ \/ 500$/);
  });
  it('soldiers walk up to the base and strike it (they do not walk past it or stand idle), and every strike is an attack the picture can show', () => {
    const s = createField(attack('HUMAN', { baseObjective: { kind: 'base', hp: 400 } }), 1, true); deployRegiment(s, 'pintado_warrior'); deployRegiment(s, 'commander'); applyFieldCommand(s, { type: 'order', order: 'charge' });
    const strikes: string[] = []; let hits = 0; for (let i = 0; i < 4000 && s.phase === 'active'; i++) { stepField(s); for (const e of s.events) { if (e.t === 'attack' && e.to === OBJECTIVE_ID) strikes.push(e.from); if (e.t === 'hit' && e.to === OBJECTIVE_ID) hits++; } s.events = []; }
    expect(strikes.length).toBeGreaterThan(5); expect(hits).toBe(strikes.length); expect(s.baseObjective!.hp).toBeLessThan(400); for (const u of players(s)) expect(u.x).toBeLessThanOrEqual(s.baseObjective!.x + 5);
  });
  it('the Commander still spawns the available troops', () => {
    const s = createField(attack('HUMAN', { enemy: { ...NO_BROOD, firstWaveAt: 1, baseWaveSize: 4, leader: CMDR, pool: [{ unit: 'tagalog_warrior', soldiers: 4 }] } }), 1); deployRegiment(s, 'pintado_warrior');
    for (let i = 0; i < 400; i++) stepField(s); expect(committedAccounting(s).deployed).toBe(4);
  });
});

describe('Siege Attack: player defeat', () => {
  it('all player units eliminated is defeat, whatever happens to the Portal or Walls', () => {
    for (const enemy of ['ASWANG', 'HUMAN'] as const) { const s = start(attack(enemy)); kill(s, (o) => o.side === 'player'); settle(s); expect(s.phase).toBe('defeat'); }
  });
  it('the player\'s Commander dying while other units live is not defeat', () => { const s = start(attack('ASWANG')); kill(s, (o) => o.defId === 'commander' && o.side === 'player'); settle(s); expect(s.commanderDied).toBe(true); expect(s.phase).toBe('active'); expect(playerEliminated(s)).toBe(false); });
  it('the last player unit and the objective falling together is DEFEAT, deterministically (unapproved rule)', () => { const s = start(attack('ASWANG')); s.baseObjective!.hp = 0; kill(s, (o) => o.side === 'player'); settle(s); expect(s.phase).toBe('defeat'); });
});

describe('Siege Defense against the Aswang: survive until the timer ends', () => {
  it('the timer counts down while the battle runs and the HUD shows it', () => {
    const s = start(defendAswang()); const t0 = s.defenseTimer!; expect(t0).toBeLessThan(60); for (let i = 0; i < 40; i++) stepField(s);
    expect(s.defenseTimer!).toBeLessThan(t0); expect(s.phase).toBe('active'); expect(objectiveLines(s)[0]).toBe('OBJECTIVE: SURVIVE'); expect(objectiveLines(s)[1]).toMatch(/^TIME REMAINING: \d+:\d\d$/);
  });
  it('the timer reaching zero with defenders alive is victory', () => { const s = start(defendAswang()); s.defenseTimer = 0.01; stepField(s); expect(s.defenseTimer).toBe(0); expect(s.phase).toBe('victory'); });
  it('all defenders eliminated before the timer ends is defeat', () => { const s = start(defendAswang()); kill(s, (o) => o.side === 'player'); settle(s); expect(s.defenseTimer!).toBeGreaterThan(0); expect(s.phase).toBe('defeat'); });
  it('the Commander dying while other defenders live is not defeat', () => { const s = start(defendAswang()); kill(s, (o) => o.defId === 'commander' && o.side === 'player'); settle(s); expect(s.phase).toBe('active'); });
  it('the Aswang Lord dying is not victory', () => { const s = start(defendAswang()); kill(s, (o) => o.id === s.leaderId); settle(s); expect(s.leaderDead).toBe(true); expect(s.phase).toBe('active'); expect(objectiveMet(s)).toBe(false); });
  it('the last defender falling as the timer ends is DEFEAT, deterministically (unapproved rule)', () => { const s = start(defendAswang()); s.defenseTimer = 0.01; kill(s, (o) => o.side === 'player'); stepField(s); expect(s.phase).toBe('defeat'); });
  it('the result is final: nothing spawns or fights after it', () => {
    const s = start(defendAswang({ enemy: { ...NO_BROOD, firstWaveAt: 1, pool: [{ unit: 'corrupted_soul', regiments: 2 }], leader: LORD } })); s.defenseTimer = 0.01; stepField(s); expect(s.phase).toBe('victory');
    const n = s.soldiers.length, t = s.time; for (let i = 0; i < 300; i++) stepField(s); expect(s.soldiers.length).toBe(n); expect(s.time).toBe(t); expect(s.phase).toBe('victory');
  });
});

describe('Siege Defense against a human faction: eliminate the committed attacking army', () => {
  const run = (setup: FieldSetup, secs = 600): { s: FieldState; seen: Map<string, string> } => {
    const s = createField(setup, 3); deployRegiment(s, 'pintado_warrior'); deployRegiment(s, 'commander'); const seen = new Map<string, string>();
    for (let i = 0; i < secs / FIELD_STEP && s.phase === 'active' || (i < 5 && s.phase !== 'victory'); i++) { stepField(s); for (const o of s.soldiers) if (o.side === 'enemy' && o.id !== s.leaderId) seen.set(o.id, o.defId); }
    return { s, seen };
  };
  const big = (): FieldSetup => defendHuman({ player: [{ unit: 'pintado_warrior', available: 1, troops: 400 }, { unit: 'commander', available: 1 }], enemy: { ...NO_BROOD, firstWaveAt: 1, waveInterval: 4, waveIntervalJitter: 0, baseWaveSize: 14, leader: CMDR, pool: snapshotToPool(sampleAttackingArmy()) } });
  it('the campaign army is loaded exactly: squads become the enemy pool, 38 troops committed, nothing added', () => {
    const w = createOverworld(1); const squads = sampleAttackingArmy().squads.map((q) => ({ unit: q.unitId })); const a = createArmy(w, 'tagalog', { col: 3, row: 3 }, squads.map((q, i) => ({ unitId: q.unit, soldiers: sampleAttackingArmy().squads[i]!.soldiers })));
    const snap = snapshotArmy(a); expect(committedTroops(snap)).toBe(38); expect(Object.isFrozen(snap)).toBe(true); expect(Object.isFrozen(snap.squads)).toBe(true); expect(Object.isFrozen(snap.squads[0])).toBe(true);
    const byClass = (cls: string): number => snapToPool(snap).filter((p) => rosterOf('tagalog').find((u) => u.id === p.unit)!.classId === cls).reduce((n, p) => n + p.soldiers!, 0);
    expect([byClass('infantry'), byClass('archer'), byClass('spearman'), byClass('heavy'), byClass('support')]).toEqual([20, 10, 5, 2, 1]);
    const s = createField(defendHuman({ enemy: { ...NO_BROOD, leader: CMDR, pool: snapshotToPool(snap) } }), 1); expect(s.committed).toBe(38); expect(committedAccounting(s)).toMatchObject({ committed: 38, deployed: 0, undeployed: 38, eliminated: 0, survivingDeployed: 0, remaining: 38 });
    a.squads[0]!.soldiers = 1; expect(committedTroops(snap)).toBe(38); // the snapshot is a copy: later campaign changes do not alter it
  });
  it('the enemy deploys exactly the campaign composition: never more than committed, no duplicate, every deployment lowers the undeployed count, and spawning stops', () => {
    const { s, seen } = run(big(), 300);
    const bag: Record<string, number> = {}; for (const d of seen.values()) bag[d] = (bag[d] ?? 0) + 1;
    const want: Record<string, number> = {}; for (const p of snapshotToPool(sampleAttackingArmy())) want[p.unit] = p.soldiers!;
    expect(seen.size).toBeLessThanOrEqual(38); expect(bag).toEqual(want); expect(seen.size).toBe(38); // all of them came out, none twice
    const a = committedAccounting(s); expect(a.undeployed).toBe(0); expect(a.deployed).toBe(38); expect(a.eliminated + a.survivingDeployed).toBe(38); expect(a.committed).toBe(a.deployed + a.undeployed);
    const before = s.soldiers.length; for (let i = 0; i < 400 && s.phase === 'active'; i++) stepField(s); expect(committedAccounting(s).deployed).toBe(38); expect(s.brood.pool.every((p) => p.left === 0)).toBe(true); void before;
  });
  it('the undeployed count only ever goes down, one deployment at a time', () => {
    const s = createField(big(), 3); deployRegiment(s, 'pintado_warrior'); let last = 38, steps = 0;
    while (s.phase === 'active' || steps < 3) { stepField(s); const a = committedAccounting(s); expect(a.undeployed).toBeLessThanOrEqual(last); expect(a.undeployed + a.deployed).toBe(38); last = a.undeployed; if (++steps > 4000) break; }
  });
  it('killing the Commander while troops remain is not victory', () => { const s = start(defendHuman()); kill(s, (o) => o.id === s.leaderId); settle(s); expect(s.leaderDead).toBe(true); expect(s.phase).toBe('active'); expect(objectiveMet(s)).toBe(false); });
  it('eliminating every committed enemy troop while defenders survive is victory, even with the Commander alive', () => {
    const s = start(defendHuman()); for (const p of s.brood.pool) p.left = 0; kill(s, (o) => o.side === 'enemy' && o.id !== s.leaderId); settle(s);
    expect(s.leaderDead).toBe(false); expect(committedAccounting(s).remaining).toBe(0); expect(s.phase).toBe('victory');
  });
  it('all defending troops eliminated while enemy troops remain is defeat; the Commander dying alone is not', () => {
    const a = start(defendHuman()); kill(a, (o) => o.side === 'player'); settle(a); expect(a.phase).toBe('defeat'); expect(committedAccounting(a).remaining).toBeGreaterThan(0);
    const b = start(defendHuman()); kill(b, (o) => o.defId === 'commander' && o.side === 'player'); settle(b); expect(b.phase).toBe('active');
  });
  it('both armies eliminated in the same update is DEFEAT, deterministically (unapproved rule)', () => {
    const s = start(defendHuman()); for (const p of s.brood.pool) p.left = 0; kill(s, (o) => o.id !== s.leaderId); settle(s); expect(s.phase).toBe('defeat');
  });
  it('an empty attacking army is refused (unapproved rule) instead of ending at once or starting broken', () => {
    const empty = defendHuman({ enemy: { ...NO_BROOD, leader: CMDR, pool: [] } }); expect(validateBattle(empty).join()).toMatch(/empty army is refused/); expect(() => createField(empty, 1)).toThrow(/invalid battle/);
    expect(validateBattle(defendHuman({ enemy: { ...NO_BROOD, leader: CMDR, pool: [{ unit: 'tagalog_warrior', soldiers: 0 }] } })).join()).toMatch(/empty army/);
  });
  it('the HUD shows committed, deployed, undeployed, remaining and the defending troops', () => {
    const s = createField(defendHuman(), 1); const l = objectiveLines(s); expect(l[0]).toBe('OBJECTIVE: ELIMINATE THE ATTACKING ARMY'); expect(l[1]).toBe('COMMITTED: 38  DEPLOYED: 0'); expect(l[2]).toBe('UNDEPLOYED: 38  REMAINING: 38'); expect(l[3]).toMatch(/^DEFENDING TROOPS: \d+$/);
  });
  it('undeployed troops after the Commander dies follow the unresolved option, kept isolated: they deploy by default', () => {
    const d = start(defendHuman()); kill(d, (o) => o.id === d.leaderId); settle(d); expect(committedAccounting(d).remaining).toBe(38);
    const k = start(defendHuman({ enemy: { ...NO_BROOD, leader: CMDR, pool: snapshotToPool(sampleAttackingArmy()), undeployedAfterLeaderDeath: 'stop' } })); kill(k, (o) => o.id === k.leaderId); settle(k); expect(committedAccounting(k).undeployed).toBe(38); expect(committedAccounting(k).remaining).toBe(enemyTroopsOnField(k));
  });
});

describe('battle configuration, results and the six playable test battles', () => {
  it('rejects battles whose objective data does not fit their type', () => {
    const bad = (s: FieldSetup): string => validateBattle(s).join(' | ');
    expect(bad(attack('ASWANG', { baseObjective: undefined }))).toMatch(/needs a portal/); expect(bad(attack('HUMAN', { baseObjective: undefined }))).toMatch(/needs a base/);
    expect(bad(attack('ASWANG', { baseObjective: { kind: 'base', hp: 5 } }))).toMatch(/destroys the portal, not the base/); expect(bad(attack('HUMAN', { baseObjective: { kind: 'portal', hp: 5 } }))).toMatch(/destroys the base/);
    expect(bad(attack('ASWANG', { baseObjective: { kind: 'portal', hp: 0 } }))).toMatch(/positive health/);
    expect(bad(defendAswang({ defense: undefined }))).toMatch(/defense timer/); expect(bad(defendAswang({ defense: { durationSecs: 0 } }))).toMatch(/defense timer/);
    expect(bad(attack('ASWANG', { defense: { durationSecs: 9 } }))).toMatch(/only a siege defense/); expect(bad({ ...defendAswang(), baseObjective: { kind: 'portal', hp: 5 } })).toMatch(/only a siege attack/);
    expect(bad({ ...attack('ASWANG'), battle: { type: 'FIELD_BATTLE', enemyFactionType: 'ASWANG' } })).toMatch(/only a siege attack/);
    expect(bad(attack('ASWANG', { enemy: { ...NO_BROOD, leader: undefined } }))).toMatch(/needs an enemy leader/);
    expect(bad(defendHuman({ enemy: { ...NO_BROOD, leader: CMDR, pool: [{ unit: 'tagalog_warrior', soldiers: 3, regiments: 1 }] } }))).toMatch(/exactly one/);
    expect(bad(defendHuman({ enemy: { ...NO_BROOD, leader: CMDR, pool: [{ unit: 'nobody', soldiers: 3 }] } }))).toMatch(/unknown enemy unit/);
    expect(bad({ ...attack('ASWANG'), battle: { type: 'SIEGE_RAID' as never, enemyFactionType: 'ASWANG' } })).toMatch(/unknown battle type/);
  });
  it('all six test battles are valid and initialize in the Ready state with an empty field', () => {
    for (const type of ['FIELD_BATTLE', 'SIEGE_ATTACK', 'SIEGE_DEFENSE'] as const) for (const enemy of ['ASWANG', 'HUMAN'] as const) {
      const setup = testBattle(type, enemy); expect(validateBattle(setup)).toEqual([]); const s = createField(setup, 1); expect(s.phase).toBe('ready'); expect(s.battle).toEqual({ type, enemyFactionType: enemy });
      expect(s.baseObjective?.kind).toBe(type === 'SIEGE_ATTACK' ? (enemy === 'ASWANG' ? 'portal' : 'base') : undefined); expect(s.defenseTimer).toBe(type === 'SIEGE_DEFENSE' && enemy === 'ASWANG' ? SIEGE_TEST.defenseSecs : undefined);
    }
  });
  it('a reset gives a fresh, independent battle', () => {
    const setup = testBattle('SIEGE_ATTACK', 'ASWANG'); const a = createField(setup, 5), b = createField(setup, 5); expect(a).toEqual(b);
    deployRegiment(a, 'pintado_warrior'); for (let i = 0; i < 50; i++) stepField(a); a.baseObjective!.hp = 1; expect(createField(setup, 5)).toEqual(b); expect(b.baseObjective!.hp).toBe(SIEGE_TEST.portalHp);
  });
  it('the battle is deterministic: the same seed and inputs replay the same siege', () => {
    const run2 = (): string => { const s = createField(testBattle('SIEGE_ATTACK', 'HUMAN'), 9); deployRegiment(s, 'pintado_warrior'); applyFieldCommand(s, { type: 'order', order: 'charge' }); for (let i = 0; i < 600; i++) stepField(s); return JSON.stringify([s.baseObjective, s.killed, s.phase, s.soldiers.length]); };
    expect(run2()).toBe(run2());
  });
  it('the objective lines follow the spec for every battle type', () => {
    expect(objectiveLines(createField(testBattle('FIELD_BATTLE', 'ASWANG')))[0]).toBe('OBJECTIVE: DEFEAT THE ASWANG LORD'); expect(objectiveLines(createField(testBattle('FIELD_BATTLE', 'HUMAN')))[0]).toBe('OBJECTIVE: DEFEAT THE COMMANDER');
    expect(objectiveLines(createField(testBattle('SIEGE_ATTACK', 'ASWANG'))).slice(0, 2)).toEqual(['OBJECTIVE: DESTROY THE PORTAL', `PORTAL HEALTH: ${SIEGE_TEST.portalHp} / ${SIEGE_TEST.portalHp}`]);
    expect(objectiveLines(createField(testBattle('SIEGE_DEFENSE', 'ASWANG')))[1]).toBe('TIME REMAINING: 5:00');
  });
  it('the player army can be built from campaign squads, each squad one deployment with its exact soldiers', () => {
    const w = createOverworld(1), a = Object.values(w.armies)[0]!; const p = snapshotToPlayer(snapshotArmy(a)); expect(p).toEqual([{ unit: 'commander', available: 1, enabled: true }, ...a.squads.map((q) => ({ unit: q.unitId, available: 1, troops: q.soldiers, enabled: true }))]);
    const s = createField({ command: FIXED, player: p, battle: { type: 'SIEGE_DEFENSE', enemyFactionType: 'HUMAN' }, enemy: { ...NO_BROOD, leader: CMDR, pool: snapshotToPool(sampleAttackingArmy()) } }, 1); expect(s.reserve.filter((r) => r.defId === 'pintado_warrior').map((r) => r.troops)).toEqual([8, 8, 8]);
  });
});
const snapToPool = snapshotToPool;

import { RECONCILIATION_IMPLEMENTED } from './campaignBridge';
describe('BV-62 approved rules (the director confirmed the defaults)', () => {
  it('1. the Commander\'s death does not stop the remaining committed troops from deploying, within the original army', () => {
    const big = defendHuman({ player: [{ unit: 'pintado_warrior', available: 1, troops: 400 }, { unit: 'commander', available: 1 }], enemy: { ...NO_BROOD, firstWaveAt: 1, waveInterval: 4, waveIntervalJitter: 0, baseWaveSize: 14, leader: CMDR, pool: snapshotToPool(sampleAttackingArmy()) } });
    const s = createField(big, 3); expect(s.undeployedAfterLeaderDeath).toBe('deploy'); deployRegiment(s, 'pintado_warrior'); const seen = new Map<string, string>(); let killed = false;
    for (let i = 0; i < 6000 && s.phase === 'active'; i++) { stepField(s); if (!killed && s.time > 2) { kill(s, (o) => o.id === s.leaderId); killed = true; } for (const o of s.soldiers) if (o.side === 'enemy' && o.id !== s.leaderId) seen.set(o.id, o.defId); }
    expect(s.leaderDead).toBe(true); expect(seen.size).toBe(38); const bag: Record<string, number> = {}; for (const d of seen.values()) bag[d] = (bag[d] ?? 0) + 1;
    const want: Record<string, number> = {}; for (const p of snapshotToPlayer0()) want[p.unit] = p.soldiers!; expect(bag).toEqual(want); // exactly the committed composition, nothing more, nothing less
    expect(committedAccounting(s).committed).toBe(38);
  });
  it('1. the "stop" option stays off: nothing in the game turns it on', () => {
    for (const enemy of ['ASWANG', 'HUMAN'] as const) for (const type of ['FIELD_BATTLE', 'SIEGE_ATTACK', 'SIEGE_DEFENSE'] as const) expect(createField(testBattle(type, enemy), 1).undeployedAfterLeaderDeath).toBe('deploy');
    expect(createField(defendHuman(), 1).undeployedAfterLeaderDeath).toBe('deploy');
  });
  it('2. an empty attacking army is invalid: refused with a clear error, no battle state is created, and it is neither victory nor defeat', () => {
    for (const pool of [[], [{ unit: 'tagalog_warrior', soldiers: 0 }], [{ unit: 'tagalog_warrior', regiments: 0 }]]) {
      const setup = defendHuman({ enemy: { ...NO_BROOD, leader: CMDR, pool } }); const problems = validateBattle(setup); expect(problems.join()).toMatch(/needs an attacking army with at least one committed troop/);
      let made: FieldState | undefined; expect(() => { made = createField(setup, 1); }).toThrow(/invalid battle: .*empty army is refused/); expect(made).toBeUndefined();
    }
    const fromCampaign = snapshotToPool({ armyId: 'a', faction: 'tagalog', squads: [] }); expect(fromCampaign).toEqual([]); expect(validateBattle(defendHuman({ enemy: { ...NO_BROOD, leader: CMDR, pool: fromCampaign } })).length).toBeGreaterThan(0);
  });
  it('3. the Portal or Walls reaching zero health wins in that very update, with no delay', () => {
    for (const enemy of ['ASWANG', 'HUMAN'] as const) {
      const s = start(attack(enemy, { baseObjective: { kind: enemy === 'ASWANG' ? 'portal' : 'base', hp: 20 } })); applyFieldCommand(s, { type: 'order', order: 'charge' }); for (const u of players(s)) u.x = s.baseObjective!.x - 20;
      let won = false; for (let i = 0; i < 600 && s.phase === 'active'; i++) { stepField(s); if (s.baseObjective!.hp === 0) { expect(s.phase).toBe('victory'); won = true; } } expect(won).toBe(true); // the update that zeroed the health is the update that ended the battle
    }
  });
  it('4. writing siege-defense survivors and losses back to the campaign army is NOT implemented, and the battle never changes the campaign army or its snapshot', () => {
    expect(RECONCILIATION_IMPLEMENTED).toBe(false);
    const w = createOverworld(1), a = Object.values(w.armies)[0]!, before = JSON.stringify(a), snap = snapshotArmy(a);
    const s = createField({ command: FIXED, player: snapshotToPlayer(snap), battle: { type: 'SIEGE_DEFENSE', enemyFactionType: 'HUMAN' }, enemy: { ...NO_BROOD, leader: CMDR, pool: snapshotToPool(sampleAttackingArmy()) } }, 1);
    for (let k = 0; k < 3; k++) deployRegiment(s, 'pintado_warrior'); deployRegiment(s, 'commander'); for (let i = 0; i < 200; i++) stepField(s); kill(s, (o) => o.side === 'player'); settle(s);
    expect(s.phase).toBe('defeat'); expect(JSON.stringify(a)).toBe(before); expect(committedTroops(snap)).toBe(24); expect(snap.armyId).toBe(a.id); // the army and its snapshot are untouched by the battle
  });
  it('5. both sides eliminated in one update, and the timer ending as the last defender falls, are DEFEAT whatever order things die in', () => {
    const orders = [(x: FieldState) => x.soldiers.reverse(), (x: FieldState) => x.soldiers.sort((p, q) => (p.id < q.id ? -1 : 1)), (x: FieldState) => x.soldiers.sort((p, q) => (p.id < q.id ? 1 : -1))];
    for (const reorder of orders) {
      const h = start(defendHuman()); for (const p of h.brood.pool) p.left = 0; reorder(h); kill(h, (o) => o.id !== h.leaderId); settle(h); expect(h.phase).toBe('defeat');
      const d = start(defendAswang()); d.defenseTimer = 0.01; reorder(d); kill(d, (o) => o.side === 'player'); stepField(d); expect(d.phase).toBe('defeat');
      const a = start(attack('ASWANG')); a.baseObjective!.hp = 0; reorder(a); kill(a, (o) => o.side === 'player'); settle(a); expect(a.phase).toBe('defeat');
    }
  });
});
const snapshotToPlayer0 = () => snapshotToPool(sampleAttackingArmy());

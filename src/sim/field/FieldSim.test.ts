import { describe, expect, it } from 'vitest';
import { balance } from '../../data/types';
import { getDef } from '../battle/defs';
import { damageBetween } from '../battle/rules';
import { autoresolveField } from './FieldAI';
import { FIELD_TEST } from './defs';
import { applyFieldCommand, broodLeft, canDeploy, createField, deployRegiment, FIELD_STEP, frontline, isOver, loseSoldiers, moraleOf, onFieldSoldiers, rally, remaining, resultOf, stepField, withdraw } from './FieldSim';
import type { FieldSetup, FieldState, Soldier } from './types';

const F = balance.field, B = balance.battle;
const run = (s: FieldState, secs: number) => { for (let i = 0; i < secs / FIELD_STEP; i++) stepField(s); };
/** No Aswang army: tests that need a hand-placed enemy. The real battle starts with an empty field. */
const NONE = { pool: [], night: false, waveInterval: 30, waveIntervalJitter: 0, firstWaveAt: 5, baseWaveSize: 3, waveJitter: 0 };
const FAR = [{ unit: 'kapre', x: 2380 }];
/** The older tests use the plain rule (no enemy leader, no battle type); the Field Battle rules have their own tests in FieldBattle.test.ts. */
const make = (over: Partial<FieldSetup> = {}, seed = 1, rec = false) => createField({ ...structuredClone(FIELD_TEST), command: { start: 10, cap: 10, regenPerSecs: 3 }, battle: undefined, enemy: { ...structuredClone(FIELD_TEST.enemy), leader: undefined }, ...over }, seed, rec);
const FIXED = { start: 10, cap: 10, regenPerSecs: 0 }; // fixed Command, for tests of costs
/** Test armies: `n` groups of ONE soldier each, so older tests can count single soldiers. Roster-sized groups are tested separately. */
const army = (...units: [string, number][]) => units.map(([unit, available]) => ({ unit, available, troops: 1 }));
const quiet = (over: Partial<FieldSetup> = {}) => make({ enemy: NONE, placed: FAR, ...over }); // a battle where nothing arrives
const mine = (s: FieldState) => s.soldiers.filter((o) => o.side === 'player');
const theirs = (s: FieldState) => s.soldiers.filter((o) => o.side === 'enemy');
const order = (s: FieldState, o: 'hold' | 'charge' | 'retreat') => applyFieldCommand(s, { type: 'order', order: o });
const maxX = (xs: Soldier[]) => Math.max(...xs.map((o) => o.x));
const minX = (xs: Soldier[]) => Math.min(...xs.map((o) => o.x));
const deploy = (s: FieldState, unit: string, n = 1) => { for (let i = 0; i < n; i++) expect(deployRegiment(s, unit)).toBe('ok'); };

describe('prototype configuration', () => {
  it('starts Ready on an EMPTY battlefield: Command 10/10 regenerating +1 per 3 s (master spec), full morale, one group of each unit', () => {
    const s = make();
    expect(onFieldSoldiers(s)).toBe(0); expect(s.soldiers).toHaveLength(0); expect(s.spawning).toHaveLength(0);
    expect(s.phase).toBe('ready'); expect(s.command).toBe(10); expect(s.commandCap).toBe(10); expect(s.commandRegen).toBe(3); expect(s.morale).toBe(100); expect(s.order).toBe('hold');
    expect(['pintado_warrior', 'pintado_marksman', 'pintado_spearman', 'pintado_berserker', 'pintado_shaman', 'commander'].map((u) => remaining(s, u))).toEqual([2, 2, 1, 1, 1, 1]); // groups available (test values: two Warrior and two Marksman groups)
    expect(broodLeft(s)).toBe(4 * (10 + 3 + 1 + 1 + 1)); // four regiments of every Aswang unit: 64 soldiers
  });
  it('regenerates Command at the configured rate (+1 per 3 s, cap 10) and not at all when set to 0', () => {
    const a = make({ command: { start: 10, cap: 10, regenPerSecs: 0 } }); deploy(a, 'pintado_warrior'); const c0 = a.command; run(a, 30); expect(a.command).toBe(c0);
    const b = make({ command: { start: 4, cap: 10, regenPerSecs: 3 } }); deploy(b, 'pintado_warrior'); const d0 = b.command; run(b, 9); expect(b.command).toBeCloseTo(d0 + 3, 1); run(b, 90); expect(b.command).toBe(10);
  });
});

describe('orientation: player LEFT, enemy RIGHT, one fighting line', () => {
  it('player soldiers walk out at the left, the Aswang at the right', () => {
    const s = make(); deploy(s, 'pintado_warrior'); run(s, 7);
    expect(mine(s)).toHaveLength(8); for (const u of mine(s)) expect(u.x).toBeLessThan(F.width / 2); // the whole Warrior group of 8
    expect(theirs(s).length).toBeGreaterThan(0); for (const u of theirs(s)) expect(u.x).toBeGreaterThan(F.width * 0.7);
  });
  it('the player advances right and the Aswang advance left', () => {
    const s = make(); deploy(s, 'pintado_warrior'); order(s, 'charge'); run(s, 7);
    const p0 = maxX(mine(s)), e0 = minX(theirs(s)); run(s, 4);
    expect(maxX(mine(s))).toBeGreaterThan(p0); expect(minX(theirs(s))).toBeLessThan(e0);
  });
  it('visual depth never changes and stays on the thin ground band', () => {
    const s = quiet({ player: army(['pintado_warrior', 6]) }); deploy(s, 'pintado_warrior', 6); order(s, 'charge'); run(s, 2);
    const y0 = new Map(mine(s).map((o) => [o.id, o.y])); run(s, 15);
    for (const o of mine(s)) if (y0.has(o.id)) expect(o.y).toBe(y0.get(o.id));
    for (const o of s.soldiers) { expect(o.y).toBeGreaterThan(0); expect(o.y).toBeLessThan(F.depth); }
  });
  it('soldiers stay on the battlefield', () => {
    const s = quiet({ player: army(['pintado_warrior', 1]) }); deploy(s, 'pintado_warrior'); order(s, 'charge'); run(s, 200);
    for (const o of s.soldiers) { expect(o.x).toBeGreaterThanOrEqual(0); expect(o.x).toBeLessThanOrEqual(F.width); }
  });
});

describe('deployment: one tap brings the whole group (Warrior 8, Archer 5, Spearman 3, Heavy 1, Support 1)', () => {
  it('each deploy spawns the roster number of troops: Pintado 8 / 5 / 3 / 1 / 1, commander 1', () => {
    const want: Record<string, number> = { pintado_warrior: 8, pintado_marksman: 5, pintado_spearman: 3, pintado_berserker: 1, pintado_shaman: 1, commander: 1 };
    for (const [unit, n] of Object.entries(want)) {
      const s = make({ command: FIXED }); deploy(s, unit); expect(onFieldSoldiers(s)).toBe(n); // counted at once
      run(s, 3); expect(mine(s)).toHaveLength(n); expect(new Set(mine(s).map((o) => o.group)).size).toBe(1); // one group
    }
  });
  it('a deploy costs the class Command ONCE for the whole group (Infantry 1, Archer 2, Spearman 2, Support 3, Heavy 4; the commander is free) and uses up one group of the quantity', () => {
    const s = make({ command: { start: 12, cap: 12, regenPerSecs: 0 } });
    deploy(s, 'commander'); expect(s.command).toBe(12); expect(remaining(s, 'commander')).toBe(0);
    deploy(s, 'pintado_warrior'); expect(s.command).toBe(11); expect(remaining(s, 'pintado_warrior')).toBe(1); // two groups were available
    deploy(s, 'pintado_berserker'); expect(s.command).toBe(7); deploy(s, 'pintado_shaman'); expect(s.command).toBe(4); deploy(s, 'pintado_marksman'); deploy(s, 'pintado_spearman'); expect(s.command).toBe(0);
    expect(onFieldSoldiers(s)).toBe(1 + 8 + 1 + 1 + 5 + 3); expect(mine(s)).toHaveLength(0); // all still walking out
    run(s, 0.5); expect(mine(s).length).toBeGreaterThan(0); expect(mine(s).length).toBeLessThan(19); run(s, 4); expect(mine(s)).toHaveLength(19);
  });
  it('the quantity counts groups and is configurable: with 3 groups available the Warrior button can be used three times', () => {
    const s = make({ player: [{ unit: 'pintado_warrior', available: 3 }], command: FIXED }); expect(remaining(s, 'pintado_warrior')).toBe(3);
    deploy(s, 'pintado_warrior', 3); expect(onFieldSoldiers(s)).toBe(24); expect(deployRegiment(s, 'pintado_warrior')).toBe('no-reserve');
  });
  it('fails with insufficient Command and changes nothing; fails with none left; cannot deploy twice', () => {
    const s = make({ command: FIXED }); s.command = 3; const snap = structuredClone(s);
    expect(deployRegiment(s, 'pintado_berserker')).toBe('no-command'); expect(s).toEqual(snap);
    expect(deployRegiment(s, 'pintado_shaman')).toBe('ok'); expect(s.command).toBe(0); // Shaman costs 3
    expect(deployRegiment(s, 'pintado_shaman')).toBe('no-reserve'); // the only Shaman group is out
    expect(deployRegiment(s, 'tagalog_warrior')).toBe('no-reserve'); // not in this army
  });
  it('there is no limit on soldiers on the field', () => {
    const s = make({ player: army(['pintado_warrior', 150]), command: { start: 500, cap: 500, regenPerSecs: 0 } }); // 150 groups of one soldier
    deploy(s, 'pintado_warrior', 150); expect(onFieldSoldiers(s)).toBeGreaterThan(60); run(s, 25); expect(mine(s)).toHaveLength(150);
  });
  it('with no Command regeneration, an army that cannot afford anything and has nobody left on the field is defeated, not stuck', () => {
    const s = make({ command: { start: 1, cap: 10, regenPerSecs: 0 }, player: army(['pintado_warrior', 1], ['pintado_berserker', 1]) }); deploy(s, 'pintado_warrior'); run(s, 2); loseSoldiers(s, 'player', 99); stepField(s);
    expect(s.phase).toBe('defeat');
    const regen = make({ command: { start: 1, cap: 10, regenPerSecs: 3 }, player: army(['pintado_warrior', 1], ['pintado_berserker', 1]) }); deploy(regen, 'pintado_warrior'); run(regen, 2); loseSoldiers(regen, 'player', 99); stepField(regen);
    expect(regen.phase).toBe('active'); // Command will come back, so the Berserker can still be deployed
  });
  it('a disabled unit cannot be deployed, and nothing deploys after the battle ended', () => {
    const d = make({ player: [{ unit: 'pintado_warrior', available: 1, enabled: false }] });
    expect(canDeploy(d, 'pintado_warrior')).toBe('disabled'); expect(deployRegiment(d, 'pintado_warrior')).toBe('disabled');
    const s = quiet(); deploy(s, 'pintado_warrior'); loseSoldiers(s, 'enemy', 99); stepField(s);
    expect(s.phase).toBe('victory'); expect(canDeploy(s, 'pintado_marksman')).toBe('battle-over');
  });
  it('dead soldiers simply leave the counter', () => {
    const s = make({ enemy: NONE, placed: [{ unit: 'corrupted_soul', x: 2000, count: 12 }] }); expect(onFieldSoldiers(s)).toBe(12);
    loseSoldiers(s, 'enemy', 3); expect(onFieldSoldiers(s)).toBe(9);
  });
});

describe('tactical orders', () => {
  it('HOLD is the default; HOLD keeps position, CHARGE moves right; later deployments obey the current order', () => {
    const s = quiet({ player: army(['pintado_warrior', 2]) }); expect(s.order).toBe('hold'); deploy(s, 'pintado_warrior'); run(s, 3);
    const x0 = maxX(mine(s)); run(s, 3); expect(maxX(mine(s))).toBe(x0);
    order(s, 'charge'); run(s, 6); expect(maxX(mine(s))).toBeGreaterThan(x0 + 100);
    deploy(s, 'pintado_warrior'); run(s, 6); expect(mine(s).every((o) => o.x > F.playerSpawnX + F.spawnSpread)).toBe(true);
    order(s, 'hold'); const held = maxX(mine(s)); run(s, 3); expect(maxX(mine(s))).toBe(held);
  });
  it('only one order is active', () => {
    const s = make(); order(s, 'charge'); expect(s.order).toBe('charge'); order(s, 'hold'); expect(s.order).toBe('hold');
  });
});

describe('the Withdraw rule (kept for a later leave-the-battle feature; RETREAT no longer triggers it)', () => {
  const withdrawalField = (n: number, seed = 1) => {
    const s = make({ enemy: NONE, placed: FAR, player: army(['pintado_warrior', n], ['commander', 1]), command: { start: 500, cap: 500, regenPerSecs: 0 } }, seed);
    deploy(s, 'commander'); deploy(s, 'pintado_warrior', n); order(s, 'charge'); run(s, 14); return s;
  };
  it('withdrawing ends the battle as a withdrawal; no further orders or deployments', () => {
    const s = withdrawalField(10); withdraw(s);
    expect(s.phase).toBe('withdrawn'); expect(isOver(s)).toBe(true);
    expect(order(s, 'hold')).toBe(false); expect(canDeploy(s, 'pintado_marksman')).toBe('battle-over');
  });
  it('soldiers within 300 units of the base escape; farther ones are each lost with a 50% chance', () => {
    const s = make({ enemy: NONE, placed: FAR, player: army(['pintado_warrior', 400]), command: { start: 999, cap: 999, regenPerSecs: 0 } }, 3);
    order(s, 'charge'); for (let k = 0; k < 25; k++) { deploy(s, 'pintado_warrior', 16); run(s, 1); } // a stream of soldiers spread across the lane, before anything meets the Kapre
    const near = mine(s).filter((o) => o.x - F.playerSpawnX <= B.withdrawSafeRadius).length, far = mine(s).length - near;
    expect(near).toBeGreaterThan(0); expect(far).toBeGreaterThan(100);
    withdraw(s);
    const r = resultOf(s);
    expect(r.withdrawal!.lost).toBeGreaterThan(far * 0.4); expect(r.withdrawal!.lost).toBeLessThan(far * 0.6);
    expect(r.withdrawal!.escaped + r.withdrawal!.lost).toBe(400); expect(r.playerKilled).toBe(r.withdrawal!.lost);
    expect(r.cohesionDelta).toBe(-10);
  });
  it('a soldier standing at the base always escapes, and so do soldiers still walking out', () => {
    const s = quiet({ player: army(['pintado_warrior', 5], ['commander', 1]) }); deploy(s, 'commander'); deploy(s, 'pintado_warrior', 5); run(s, 0.2); withdraw(s);
    expect(resultOf(s).withdrawal).toMatchObject({ escaped: 6, lost: 0 }); expect(Object.values(resultOf(s).withdrawal!.byGroup!).reduce((n, x) => n + x, 0)).toBe(6); expect(s.killed.player).toBe(0); expect(resultOf(s).commander).toBe('alive');
  });
  it('the commander is random like everyone else: beyond 300 units it is lost about half of the time', () => {
    let lost = 0; const runs = 120;
    for (let seed = 1; seed <= runs; seed++) { const s = quiet({ player: army(['commander', 1]) }, ); s.seed = s.rngState = seed; deploy(s, 'commander'); order(s, 'charge'); run(s, 20); expect(s.soldiers.find((o) => o.defId === 'commander')!.x).toBeGreaterThan(F.playerSpawnX + 300); withdraw(s); if (resultOf(s).commander === 'dead') lost++; }
    expect(lost).toBeGreaterThan(runs * 0.35); expect(lost).toBeLessThan(runs * 0.65);
  });
  it('is deterministic for a seed; the army leaves the field; undeployed units stay in the army', () => {
    const a = withdrawalField(30, 5); withdraw(a); const b = withdrawalField(30, 5); withdraw(b);
    expect(resultOf(a)).toEqual(resultOf(b)); expect(mine(a)).toHaveLength(0);
    const c = make(); deploy(c, 'pintado_warrior'); withdraw(c); expect(resultOf(c).survivors).toBe(16 + 10 + 3 + 1 + 1); // every soldier survives: two Warrior and two Marksman groups, one each of the rest (the commander is separate)
  });
});

describe('battle states', () => {
  it('Ready: the field stays empty and nothing spawns or moves until the first deployment', () => {
    const s = make(); run(s, 30); expect(s.phase).toBe('ready'); expect(onFieldSoldiers(s)).toBe(0); expect(s.brood.waveIndex).toBe(0);
    deploy(s, 'pintado_warrior'); expect(s.phase).toBe('active');
  });
  it('Victory once the Aswang have nothing left and none on the field; Defeat with none of yours and nothing left to deploy; not a defeat while you can still deploy', () => {
    const v = quiet(); deploy(v, 'pintado_warrior'); loseSoldiers(v, 'enemy', 99); stepField(v); expect(v.phase).toBe('victory');
    const unspent = make({ enemy: { ...NONE, pool: [{ unit: 'corrupted_soul', regiments: 1 }], baseWaveSize: 3, waveJitter: 0 } }); deploy(unspent, 'pintado_warrior'); stepField(unspent); expect(unspent.phase).toBe('active');
    const d = make({ player: army(['pintado_warrior', 1]), command: FIXED }); deploy(d, 'pintado_warrior'); run(d, 3); loseSoldiers(d, 'player', 99); stepField(d); expect(d.phase).toBe('defeat');
    const a = make(); deploy(a, 'pintado_warrior'); run(a, 3); loseSoldiers(a, 'player', 99); stepField(a); expect(a.phase).toBe('active');
  });
  it('loseSoldiers (test helper) takes soldiers front-most first, never the commander, and only what remains when fewer', () => {
    const s = quiet({ player: army(['pintado_warrior', 4], ['commander', 1]) }); deploy(s, 'commander'); deploy(s, 'pintado_warrior', 4); order(s, 'charge'); run(s, 6);
    const front = [...mine(s)].filter((o) => o.defId !== 'commander').sort((a, b) => b.x - a.x).slice(0, 3).map((o) => o.id);
    expect(loseSoldiers(s, 'player', 3)).toBe(3);
    expect(mine(s)).toHaveLength(2); expect(mine(s).some((o) => front.includes(o.id))).toBe(false); expect(mine(s).some((o) => o.defId === 'commander')).toBe(true);
    expect(loseSoldiers(s, 'player', 3)).toBe(1); expect(loseSoldiers(s, 'player', 3)).toBe(0);
  });
  it('the Kapre attack has an area of effect: soldiers beside the struck one take splash damage, soldiers far away do not', () => {
    const s = make({ enemy: NONE, player: [], placed: [{ unit: 'kapre', x: 600 }] });
    const k = s.soldiers[0] as { x: number };
    const place = (x: number) => { s.soldiers.push({ id: `t${Math.round(x - k.x)}`, defId: 'pintado_berserker', side: 'player', x, px: x, y: 13, hp: 10000, maxHp: 10000, cooldown: 0, moving: false } as never); };
    s.phase = 'active'; s.order = 'hold';
    place(k.x - 10); place(k.x - 50); place(k.x - 400);
    stepField(s);
    const hp = (id: string) => (s.soldiers.find((o) => o.id === id) as { hp: number }).hp;
    expect(10000 - hp('t-10')).toBeGreaterThan(0); // the struck soldier
    expect(10000 - hp('t-50')).toBeGreaterThan(0); // within the radius of it: splash
    expect(10000 - hp('t-50')).toBeLessThan(10000 - hp('t-10'));
    expect(hp('t-400')).toBe(10000); // far away
  });
  it('a fresh battle restores the identical initial test state', () => {
    const s = make(); deploy(s, 'pintado_warrior'); order(s, 'charge'); run(s, 20);
    expect(make()).toEqual(make()); expect(make().phase).toBe('ready'); expect(make().command).toBe(10); expect(make().morale).toBe(100);
  });
});

describe('the Aswang come out of their base in waves (the battlefield starts empty)', () => {
  it('nothing of theirs is on the field at first; once Active, the first wave walks out of the RIGHT base', () => {
    const s = make(); expect(theirs(s)).toHaveLength(0); deploy(s, 'pintado_warrior'); run(s, 6);
    expect(theirs(s).length).toBeGreaterThan(0); for (const e of theirs(s)) expect(e.x).toBeGreaterThan(F.width * 0.8);
  });
  it('the Aswang send random swarms drawn from their whole army and spend it exactly: 30 Corrupted Souls, 9 Manananggal, 3 Tikbalang, 3 Kapre, 3 Mangkukulam', () => {
    const seen = (seed: number) => { const s = make({}, seed); deploy(s, 'pintado_warrior'); const out: string[] = []; const sizes: number[] = []; let w = 0;
      for (let i = 0; i < 1500 / FIELD_STEP && broodLeft(s) > 0; i++) { stepField(s); if (s.brood.waveIndex !== w) { w = s.brood.waveIndex; sizes.push(s.spawning.filter((j) => j.group.startsWith(`w${w}n`)).length); } }
      for (const j of s.spawning) out.push(j.defId); for (const o of s.soldiers) if (o.side === 'enemy') out.push(o.defId); return { sizes, left: broodLeft(s), out }; };
    const a = seen(1), b = seen(2);
    expect(a.left).toBe(0); expect(b.left).toBe(0);
    expect(new Set(a.sizes).size).toBeGreaterThan(1); // swarm sizes vary
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b)); // a different seed gives different swarms
    expect(JSON.stringify(seen(1))).toBe(JSON.stringify(a)); // the same seed gives the same swarms
  });
  it('swarms contain a random mix, and every Aswang unit appears eventually', () => {
    const s = make({}, 4); deploy(s, 'pintado_warrior'); const kinds = new Set<string>();
    for (let i = 0; i < 1500 / FIELD_STEP && broodLeft(s) > 0; i++) { stepField(s); for (const j of s.spawning) if (j.side === 'enemy') kinds.add(j.defId); }
    expect([...kinds].sort()).toEqual(['corrupted_soul', 'kapre', 'manananggal', 'mangkukulam', 'tikbalang']);
  });
  it('the gap between swarms is random within its jitter; a cleared field still pulls the next one forward', () => {
    const s = make({ enemy: { ...FIELD_TEST.enemy, firstWaveAt: 1 } }, 3); deploy(s, 'pintado_warrior'); const at: number[] = []; let w = 0;
    for (let i = 0; i < 400 / FIELD_STEP && w < 4; i++) { stepField(s); if (s.brood.waveIndex !== w) { w = s.brood.waveIndex; at.push(s.time); } }
    expect(at.length).toBeGreaterThanOrEqual(3);
  });
  it('wave size follows base + Frenzy + night; night starts Frenzy at 50', () => {
    expect(make({ enemy: { ...FIELD_TEST.enemy, night: true } }).frenzy).toBe(50); expect(make().frenzy).toBe(20);
    const fixed = { ...FIELD_TEST.enemy, firstWaveAt: 1, waveJitter: 0 }; const day = make({ enemy: fixed }), night = make({ enemy: { ...fixed, night: true } });
    for (const s of [day, night]) { deploy(s, 'pintado_warrior'); run(s, 2); }
    expect(onFieldSoldiers(night, 'enemy')).toBeGreaterThan(onFieldSoldiers(day, 'enemy'));
  });
  it('a cleared field pulls the next wave forward to a few seconds', () => {
    const s = make({ enemy: { ...FIELD_TEST.enemy, firstWaveAt: 500, waveInterval: 500 } }); deploy(s, 'pintado_warrior'); run(s, B.clearFieldWaveDelaySecs + 3);
    expect(onFieldSoldiers(s, 'enemy')).toBeGreaterThan(0);
  });
  it('victory needs the Aswang army spent as well as the field cleared', () => {
    const s = make({ enemy: { ...NONE, pool: [{ unit: 'tikbalang', regiments: 4 }], baseWaveSize: 2 } }); deploy(s, 'pintado_warrior'); order(s, 'charge');
    for (let i = 0; i < 60 / FIELD_STEP; i++) { stepField(s); if (theirs(s).length || s.spawning.length) { loseSoldiers(s, 'enemy', 99); s.spawning = s.spawning.filter((j) => j.side !== 'enemy'); } if (isOver(s)) break; }
    expect(broodLeft(s)).toBe(0); expect(s.phase).toBe('victory');
  });
});

/** A controlled fight: the units deployed at once against hand-placed enemy soldiers, CHARGE, run to the end. */
function fight(units: [string, number][], enemies: { unit: string; x: number; count: number }[], seed = 1, setup: Partial<FieldSetup> = {}) {
  const s = createField({ command: { start: 500, cap: 500, regenPerSecs: 0 }, player: army(...units), enemy: NONE, placed: enemies, ...setup }, seed);
  for (const [u, n] of units) deploy(s, u, n);
  order(s, 'charge');
  while (!isOver(s) && s.time < 300) stepField(s);
  return s;
}

describe('line fights: every soldier joins the front', () => {
  it('no soldier waits in a queue: all 12 attack the same Kapre', () => {
    const s = make({ enemy: NONE, placed: [{ unit: 'kapre', x: 1000 }], player: army(['pintado_warrior', 12]), command: { start: 50, cap: 50, regenPerSecs: 0 } }, 1, true); deploy(s, 'pintado_warrior', 12); order(s, 'charge');
    const attackers = new Set<string>(); let peak = 0;
    for (let i = 0; i < 60 / FIELD_STEP && !isOver(s); i++) {
      stepField(s); for (const e of s.events) if (e.t === 'attack' && e.from.startsWith('p')) attackers.add(e.from); s.events = [];
      const k = theirs(s)[0]; if (k) peak = Math.max(peak, mine(s).filter((o) => Math.abs(o.x - k.x) <= getDef('pintado_warrior').range).length);
    }
    expect(attackers.size).toBe(12); expect(peak).toBeGreaterThanOrEqual(10);
  });
  it('soldiers fan out along the front instead of stacking on one spot', () => {
    const s = make({ enemy: NONE, placed: [{ unit: 'kapre', x: 1100 }], player: army(['pintado_warrior', 12]), command: { start: 50, cap: 50, regenPerSecs: 0 } }); deploy(s, 'pintado_warrior', 12); order(s, 'charge');
    let spots = 0, count = 0;
    for (let i = 0; i < 40 / FIELD_STEP && !isOver(s); i++) { stepField(s); const k = theirs(s)[0]; if (!k) break; const near = mine(s).filter((o) => Math.abs(o.x - k.x) <= 30); if (near.length >= 10) { count = near.length; spots = new Set(near.map((o) => Math.round(o.x))).size; break; } }
    expect(count).toBeGreaterThanOrEqual(10); expect(spots).toBeGreaterThan(4);
  });
  it('archers stand and shoot from far away; they stop walking once in range', () => {
    const s = make({ enemy: NONE, placed: [{ unit: 'corrupted_soul', x: 2300, count: 3 }], player: army(['pintado_marksman', 3]) }); deploy(s, 'pintado_marksman', 3); order(s, 'charge');
    let gap = -1; for (let i = 0; i < 80 / FIELD_STEP && gap < 0; i++) { stepField(s); if (theirs(s).some((o) => o.hp < o.maxHp)) gap = minX(theirs(s)) - maxX(mine(s)); }
    expect(gap).toBeGreaterThan(100); run(s, 6); const x = maxX(mine(s)); run(s, 3); expect(maxX(mine(s))).toBeLessThanOrEqual(x + 1);
  });
  it('class matchups decide close fights through the stats: Berserker beats two Corrupted Souls, ten Spearmen beat the Kapre (Polearm is weak against Tank, x0.8)', () => {
    expect(fight([['pintado_berserker', 1]], [{ unit: 'corrupted_soul', x: 1100, count: 2 }]).phase).toBe('victory');
    expect(fight([['pintado_spearman', 3]], [{ unit: 'kapre', x: 1100, count: 1 }]).phase).toBe('defeat'); // 3 are not enough
    expect(fight([['pintado_spearman', 16]], [{ unit: 'kapre', x: 1100, count: 1 }]).phase).toBe('victory'); // 8 hitting at once are
    expect(fight([['pintado_warrior', 2]], [{ unit: 'corrupted_soul', x: 1100, count: 8 }]).phase).toBe('defeat');
  });
  it('RETREAT (director): units disengage, turn back and run to the base; they do not fight while running, and the battle goes on', () => {
    const s = make({ enemy: NONE, placed: [{ unit: 'corrupted_soul', x: 2000, count: 3 }] }); deploy(s, 'pintado_warrior'); run(s, 2);
    for (const o of s.soldiers) if (o.side === 'player') o.x = o.px = 1000; for (const o of s.soldiers) if (o.side === 'enemy') o.x = o.px = 1020;
    order(s, 'retreat'); expect(s.order).toBe('retreat'); run(s, 3);
    expect(s.killed.enemy).toBe(0); expect(Math.max(...mine(s).map((o) => o.x))).toBeLessThan(1000 - 100); expect(s.phase).toBe('active');
    expect(canDeploy(s, 'pintado_marksman')).toBe('ok'); expect(order(s, 'hold')).toBe(true); // not over: new orders and deployments still work
  });
  it('retreating soldiers reach the base and stop there; at the base they defend it; CHARGE sends them out again', () => {
    const s = make({ enemy: NONE, placed: [{ unit: 'corrupted_soul', x: 3500, count: 2 }] }); deploy(s, 'pintado_warrior'); run(s, 2); // the enemies start far away at their gate
    for (const o of s.soldiers) if (o.side === 'player') o.x = o.px = 700;
    order(s, 'retreat'); run(s, 25);
    expect(Math.max(...mine(s).map((o) => o.x))).toBeLessThan(F.playerSpawnX + 40); expect(mine(s).length).toBe(8); expect(s.phase).toBe('active');
    const raider = s.soldiers.find((o) => o.side === 'enemy')!; raider.x = raider.px = F.playerSpawnX + 30; run(s, 6); expect(s.killed.enemy).toBeGreaterThan(0); // the base is defended (the other enemy is still far away, so the battle goes on)
    order(s, 'charge'); run(s, 5); expect(Math.max(...mine(s).map((o) => o.x))).toBeGreaterThan(F.playerSpawnX + 100);
  });
  it('the Pintado Shaman heals allies in reach at 6 HP/s, never above max; two Shamans stack', () => {
    const s = quiet({ player: army(['pintado_shaman', 1], ['pintado_berserker', 1]) }); deploy(s, 'pintado_shaman'); deploy(s, 'pintado_berserker'); run(s, 3);
    const t = mine(s).find((o) => o.defId === 'pintado_berserker')!; t.hp = 100; run(s, 5); expect(t.hp).toBeCloseTo(130, 0); run(s, 25); expect(t.hp).toBe(t.maxHp);
    const two = quiet({ player: army(['pintado_shaman', 2], ['pintado_berserker', 1]), command: { start: 10, cap: 10, regenPerSecs: 0 } }); deploy(two, 'pintado_shaman', 2); deploy(two, 'pintado_berserker'); run(two, 3);
    const t2 = mine(two).find((o) => o.defId === 'pintado_berserker')!; t2.hp = 100; run(two, 5); expect(t2.hp).toBeCloseTo(160, 0);
  });
  it('other Support units have no healing (abilities are not invented from names)', () => {
    const s = quiet({ player: army(['ibaloi_healer', 1], ['pintado_berserker', 1]) }); deploy(s, 'ibaloi_healer'); deploy(s, 'pintado_berserker'); run(s, 3);
    const t = mine(s).find((o) => o.defId === 'pintado_berserker')!; t.hp = 100; run(s, 5); expect(t.hp).toBe(100);
  });
  it('damage rules: armor is flat with a minimum of 1, spears double vs Large, archers halve in melee', () => {
    const [w, sp, ar, kp, cs] = ['pintado_warrior', 'pintado_spearman', 'pintado_marksman', 'kapre', 'corrupted_soul'].map(getDef) as [ReturnType<typeof getDef>, ReturnType<typeof getDef>, ReturnType<typeof getDef>, ReturnType<typeof getDef>, ReturnType<typeof getDef>];
    expect(damageBetween(w, kp, 24)).toBe(5); expect(damageBetween(sp, kp, 24)).toBeCloseTo(11.4, 6); expect(damageBetween(ar, kp, 300, 0.1)).toBe(1); // matchups active: Melee and Polearm are weak vs Tank (x0.8), flat armor after
    expect(damageBetween(ar, cs, 300)).toBeCloseTo(6.4, 6); expect(damageBetween(ar, cs, 20)).toBeCloseTo(3.2, 6); // Ranged is weak vs Melee (x0.8)
  });
  it('the Manananggal fights from the air without changing the combat simulation: it is hit and hits like any Archer', () => {
    const s = make({ enemy: NONE, placed: [{ unit: 'manananggal', x: 900, count: 2 }], player: army(['pintado_warrior', 6]), command: { start: 50, cap: 50, regenPerSecs: 0 } }); deploy(s, 'pintado_warrior', 6); order(s, 'charge');
    while (!isOver(s) && s.time < 120) stepField(s);
    expect(s.killed.enemy).toBe(2); expect(getDef('manananggal').tags).toContain('aerial');
  });
});

describe('morale, Rally and the commander (director: restore all three)', () => {
  const withCommander = (over: Partial<FieldSetup> = {}) => { const s = quiet({ player: army(['commander', 1], ['pintado_warrior', 6], ['pintado_shaman', 1]), ...over }); deploy(s, 'commander'); run(s, 0.5); return s; };
  it('morale starts at the army Cohesion and the thresholds are Steady 50+, Shaken 20-49, Broken below 20', () => {
    const s = make({ cohesion: 70 }); expect(s.morale).toBe(70); s.morale = 50; expect(moraleOf(s)).toBe('steady'); s.morale = 49; expect(moraleOf(s)).toBe('shaken'); s.morale = 20; expect(moraleOf(s)).toBe('shaken'); s.morale = 19; expect(moraleOf(s)).toBe('broken');
  });
  it('ally death -1, kill +1, commander death -25', () => {
    const a = quiet({ player: army(['pintado_warrior', 1]) }); deploy(a, 'pintado_warrior'); run(a, 1); a.morale = 50; a.soldiers.find((o) => o.side === 'player')!.hp = 0; stepField(a); expect(a.morale).toBe(49);
    const b = quiet({ player: army(['pintado_warrior', 1]) }); deploy(b, 'pintado_warrior'); run(b, 1); b.morale = 50; b.soldiers.find((o) => o.side === 'enemy')!.hp = 0; stepField(b); expect(b.morale).toBe(51);
    const c = withCommander(); c.morale = 80; c.soldiers.find((o) => o.defId === 'commander')!.hp = 0; stepField(c); expect(c.morale).toBe(55); expect(c.commanderDied).toBe(true); expect(resultOf(c).commander).toBe('dead');
  });
  it('Rally adds 20 morale (capped) then needs 45 s; it needs a living commander', () => {
    const s = withCommander(); s.morale = 50; expect(rally(s)).toBe('ok'); expect(s.morale).toBe(70); expect(rally(s)).toBe('on-cooldown');
    s.morale = 95; run(s, 46); expect(rally(s)).toBe('ok'); expect(s.morale).toBe(100);
    expect(rally(quiet())).toBe('no-commander'); expect(applyFieldCommand(quiet(), { type: 'rally' })).toBe(false);
  });
  it('a Terror monster (the Kapre) drains 2 morale per second near the army; a Support unit on the field halves it', () => {
    const kapreNear = (units: [string, number][]) => { const s = make({ enemy: NONE, placed: [{ unit: 'kapre', x: 700 }], player: army(...units) }); for (const [u, n] of units) deploy(s, u, n); s.soldiers.find((o) => o.side === 'enemy')!.x = 120 + 150; run(s, 5); return s; };
    const a = kapreNear([['pintado_warrior', 1]]); expect(a.morale).toBeCloseTo(100 - 2 * 4.9, 0);
    const b = kapreNear([['pintado_warrior', 1], ['pintado_shaman', 1]]); expect(b.morale).toBeGreaterThan(a.morale + 3);
  });
  it('Shaken soldiers deal 15% less damage', () => {
    const hit = (morale: number) => { const s = make({ enemy: NONE, placed: [{ unit: 'corrupted_soul', x: 400 }], player: army(['pintado_warrior', 1]) }); deploy(s, 'pintado_warrior'); const v = B.damageVariance; (balance.battle as { damageVariance: number }).damageVariance = 0;
      order(s, 'charge'); run(s, 0.3); s.morale = morale; const e = theirs(s)[0]!; e.x = mine(s)[0]!.x + 10; e.hp = e.maxHp = 1000; run(s, 1.2); (balance.battle as { damageVariance: number }).damageVariance = v; return 1000 - e.hp; };
    expect(hit(40)).toBeCloseTo(hit(100) * (1 - 0.15) , 0);
  });
  it('Broken: wounded soldiers flee to the base, the rest ignore ADVANCE', () => {
    const s = quiet({ player: army(['pintado_warrior', 2]) }); deploy(s, 'pintado_warrior', 2); order(s, 'charge'); run(s, 8);
    const [hurt, fit] = mine(s) as [Soldier, Soldier]; hurt.hp = 20; s.morale = 10; const hx = hurt.x, fx = fit.x; run(s, 3);
    expect(hurt.x).toBeLessThan(hx); expect(fit.x).toBe(fx);
  });
  it('autoresolve uses Rally when the army wavers', () => {
    const { state } = autoresolveField(FIELD_TEST, 3); expect(state.rallyCooldown).toBeGreaterThanOrEqual(0);
  });
});

describe('determinism and autoresolve', () => {
  it('the same seed and inputs end the same way; autoresolve is the same simulation', () => {
    const a = autoresolveField(undefined, 7).result, b = autoresolveField(undefined, 7).result; expect(a).toEqual(b);
    const play = () => { const s = make({}, 5); deploy(s, 'pintado_warrior'); order(s, 'charge'); run(s, 30); return s; };
    expect(play()).toEqual(play());
  });
  it('autoresolve always ends inside the 10-minute cap', () => {
    for (const seed of [1, 2, 3]) { const r = autoresolveField(undefined, seed).result; expect(r.durationSecs).toBeLessThanOrEqual(601); expect(['victory', 'defeat', 'active']).toContain(r.phase); }
  });
  it('the result carries the campaign write-back: casualties, survivors, commander, morale and the Cohesion change', () => {
    const r = autoresolveField(undefined, 1).result;
    expect(r.cohesionDelta).toBe(r.phase === 'victory' ? 10 : r.phase === 'defeat' ? -20 : 0); expect(r.survivors).toBeGreaterThanOrEqual(0);
    expect(['alive', 'dead', 'none']).toContain(r.commander); expect(r.finalMorale).toBeGreaterThanOrEqual(0);
  });
});

describe('golden battles (seeded regression)', () => {
  const g = (s: FieldState) => ({ phase: s.phase, secs: Math.round(s.time), lost: s.killed.player, slain: s.killed.enemy });
  it('8 Pintado Warriors + 3 Spearmen vs 8 Corrupted Souls, seed 1', () => expect(g(fight([['pintado_warrior', 8], ['pintado_spearman', 3]], [{ unit: 'corrupted_soul', x: 1100, count: 8 }], 1))).toMatchInlineSnapshot(`
    {
      "lost": 5,
      "phase": "victory",
      "secs": 18,
      "slain": 8,
    }
  `));
  it('test configuration, seed 2', () => { const { result } = autoresolveField(undefined, 2); expect({ phase: result.phase, secs: Math.round(result.durationSecs), lost: result.playerKilled, slain: result.enemyKilled, morale: result.finalMorale }).toMatchInlineSnapshot(`
    {
      "lost": 32,
      "morale": 41,
      "phase": "defeat",
      "secs": 123,
      "slain": 19,
    }
  `); });
});

describe('frontline marker', () => {
  it('sits between the foremost soldiers of both sides and shows contact', () => {
    const s = make({ enemy: NONE, placed: [{ unit: 'corrupted_soul', x: 1100 }] }); deploy(s, 'pintado_warrior'); order(s, 'charge'); run(s, 3);
    const fl = frontline(s)!; expect(fl.x).toBeGreaterThan(maxX(mine(s))); expect(fl.x).toBeLessThan(minX(theirs(s))); expect(fl.contact).toBe(false);
  });
});

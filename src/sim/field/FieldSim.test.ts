import { describe, expect, it } from 'vitest';
import { balance } from '../../data/types';
import { getDef } from '../battle/defs';
import { damageBetween } from '../battle/rules';
import { autoresolveField } from './FieldAI';
import { FIELD_TEST } from './defs';
import { applyFieldCommand, canDeploy, createField, deployRegiment, FIELD_STEP, frontline, isOver, loseSoldiers, onFieldSoldiers, remaining, stepField } from './FieldSim';
import type { FieldSetup, FieldState, Soldier } from './types';

const F = balance.field;
/** No Brood: tests that need a hand-placed enemy. The real battle starts with an empty field. */
const NONE = { brood: 0, kapre: 0, kapreWave: 1, night: false, waveInterval: 30, firstWaveAt: 5, baseWaveSize: 3 };
const FAR = [{ unit: 'kapre', x: 2380 }];
const B_CLEAR = balance.battle.clearFieldWaveDelaySecs;
const run = (s: FieldState, secs: number) => { for (let i = 0; i < secs / FIELD_STEP; i++) stepField(s); };
const make = (over: Partial<FieldSetup> = {}, seed = 1, rec = false) => createField({ ...structuredClone(FIELD_TEST), ...over }, seed, rec);
const army = (...units: [string, number][]) => units.map(([unit, available]) => ({ unit, available }));
const mine = (s: FieldState) => s.soldiers.filter((o) => o.side === 'player');
const theirs = (s: FieldState) => s.soldiers.filter((o) => o.side === 'enemy');
const order = (s: FieldState, o: 'hold' | 'advance' | 'retreat') => applyFieldCommand(s, { type: 'order', order: o });
const maxX = (xs: Soldier[]) => Math.max(...xs.map((o) => o.x));
const minX = (xs: Soldier[]) => Math.min(...xs.map((o) => o.x));

describe('prototype configuration (v4.0 §6, §9, §10)', () => {
  it('starts Ready with Command 10/10, no regeneration, no soldier limit and the example army', () => {
    const s = make();
    expect(onFieldSoldiers(s)).toBe(0); expect(s.soldiers).toHaveLength(0); expect(s.spawning).toHaveLength(0); // the battlefield starts empty
    expect(s.phase).toBe('ready'); expect(s.command).toBe(10); expect(s.commandCap).toBe(10); expect(s.commandRegen).toBe(0);
    expect(['batukan', 'tigbangkaw', 'tigpana', 'tamingan', 'babaylan'].map((u) => remaining(s, u))).toEqual([1, 0, 1, 1, 1]);
  });
  it('regenerates Command only if configured', () => {
    const a = make(); deployRegiment(a, 'batukan'); const c0 = a.command; run(a, 30); expect(a.command).toBe(c0);
    const b = make({ command: { start: 4, cap: 10, regenPerSecs: 3 } }); deployRegiment(b, 'batukan'); const d0 = b.command; run(b, 9); expect(b.command).toBeCloseTo(d0 + 3, 1);
    run(b, 90); expect(b.command).toBe(10);
  });
});

describe('orientation: player LEFT, enemy RIGHT, one fighting line', () => {
  it('player soldiers spawn at the left, the enemy stands at the right', () => {
    const s = make(); deployRegiment(s, 'batukan'); run(s, 3);
    expect(mine(s).length).toBe(12);
    for (const u of mine(s)) expect(u.x).toBeLessThan(F.width / 2);
    for (const u of theirs(s)) expect(u.x).toBeGreaterThan(F.width / 2);
    expect(minX(mine(s))).toBeGreaterThanOrEqual(0); // spawned around the left spawn point
  });
  it('the player advances right and the enemy advances left', () => {
    const s = make(); deployRegiment(s, 'batukan'); order(s, 'advance'); run(s, 1);
    const p0 = maxX(mine(s)), e0 = minX(theirs(s)); run(s, 4);
    expect(maxX(mine(s))).toBeGreaterThan(p0); expect(minX(theirs(s))).toBeLessThan(e0);
  });
  it('visual depth never changes: soldiers do not drift up or down', () => {
    const s = make(); deployRegiment(s, 'batukan'); order(s, 'advance'); run(s, 1);
    const y0 = new Map(mine(s).map((o) => [o.id, o.y])); run(s, 15);
    for (const o of mine(s)) if (y0.has(o.id)) expect(o.y).toBe(y0.get(o.id));
    for (const o of s.soldiers) { expect(o.y).toBeGreaterThan(0); expect(o.y).toBeLessThan(F.depth); }
  });
  it('soldiers stay on the battlefield', () => {
    const s = make({ enemy: NONE, placed: FAR, player: army(['batukan', 1]) }); deployRegiment(s, 'batukan'); s.phase = 'active'; order(s, 'advance'); run(s, 200);
    for (const o of s.soldiers) { expect(o.x).toBeGreaterThanOrEqual(0); expect(o.x).toBeLessThanOrEqual(F.width); }
  });
});

describe('deployment validation (v4.0 §9, §10)', () => {
  it('a deployed unit costs Command and consumes its quantity; soldiers count immediately and walk out one by one', () => {
    const s = make(); const before = onFieldSoldiers(s);
    expect(deployRegiment(s, 'tamingan')).toBe('ok');
    expect(s.command).toBe(7); expect(remaining(s, 'tamingan')).toBe(0); expect(onFieldSoldiers(s)).toBe(before + 8);
    expect(mine(s)).toHaveLength(0); // nobody on the line yet
    run(s, 0.5); expect(mine(s).length).toBeGreaterThan(0); expect(mine(s).length).toBeLessThan(8); expect(onFieldSoldiers(s)).toBe(before + 8);
    run(s, 2); expect(mine(s)).toHaveLength(8);
  });
  it('fails with insufficient Command and changes nothing', () => {
    const s = make(); s.command = 2; const snap = structuredClone(s);
    expect(deployRegiment(s, 'tamingan')).toBe('no-command'); expect(s).toEqual(snap);
    expect(deployRegiment(s, 'babaylan')).toBe('ok'); expect(s.command).toBe(0);
  });
  it('fails with no remaining quantity (Tigbangkaw x0), and a unit cannot be deployed twice', () => {
    const s = make(); expect(deployRegiment(s, 'tigbangkaw')).toBe('no-reserve');
    expect(deployRegiment(s, 'batukan')).toBe('ok'); expect(deployRegiment(s, 'batukan')).toBe('no-reserve');
  });
  it('there is no limit on soldiers on the field: any number of groups can be deployed', () => {
    const s = make({ player: army(['batukan', 10], ['tigpana', 10]) }); s.command = 100; s.commandCap = 100;
    for (let i = 0; i < 20; i++) expect(deployRegiment(s, i % 2 ? 'tigpana' : 'batukan')).toBe('ok');
    expect(onFieldSoldiers(s)).toBe(10 * 12 + 10 * 8); expect(onFieldSoldiers(s)).toBeGreaterThan(60);
    run(s, 30); expect(mine(s)).toHaveLength(200);
  });
  it('Command is the only thing that paces deployment: an unaffordable group changes nothing', () => {
    const s = make(); s.command = 0; expect(deployRegiment(s, 'batukan')).toBe('no-command'); expect(onFieldSoldiers(s)).toBe(0); expect(s.phase).toBe('ready');
  });
  it('dead soldiers simply leave the counter', () => {
    const s = make({ enemy: NONE, placed: [{ unit: 'balbal', x: 2000 }, { unit: 'balbal', x: 2100 }] }); expect(onFieldSoldiers(s)).toBe(24);
    loseSoldiers(s, 'enemy', 3); expect(onFieldSoldiers(s)).toBe(21);
  });
  it('a disabled unit cannot be deployed, and nothing deploys after the battle ended', () => {
    const d = make({ player: [{ unit: 'batukan', available: 1, enabled: false }] });
    expect(canDeploy(d, 'batukan')).toBe('disabled'); expect(deployRegiment(d, 'batukan')).toBe('disabled');
    const s = make({ enemy: NONE, placed: FAR }); deployRegiment(s, 'batukan'); loseSoldiers(s, 'enemy', 99); stepField(s);
    expect(s.phase).toBe('victory'); expect(canDeploy(s, 'tigpana')).toBe('battle-over');
  });
});

describe('tactical orders (v4.0 §11)', () => {
  it('only one order is active; HOLD is the default', () => {
    const s = make(); expect(s.order).toBe('hold');
    order(s, 'advance'); expect(s.order).toBe('advance'); order(s, 'retreat'); expect(s.order).toBe('retreat'); order(s, 'hold'); expect(s.order).toBe('hold');
  });
  it('HOLD keeps position, ADVANCE moves right, RETREAT returns to the left; later deployments obey the current order', () => {
    const s = make({ enemy: NONE, placed: [{ unit: 'kapre', x: 1260 }], player: army(['batukan', 1], ['tigpana', 1]) }); deployRegiment(s, 'batukan'); run(s, 3);
    const x0 = maxX(mine(s)); run(s, 3); expect(maxX(mine(s))).toBe(x0);
    order(s, 'advance'); run(s, 6); const far = maxX(mine(s)); expect(far).toBeGreaterThan(x0 + 100);
    deployRegiment(s, 'tigpana'); run(s, 6); expect(mine(s).every((o) => o.x > F.playerSpawnX + F.spawnSpread)).toBe(true);
    order(s, 'hold'); const held = maxX(mine(s)); run(s, 3); expect(maxX(mine(s))).toBe(held);
    order(s, 'retreat'); run(s, 90); for (const o of mine(s)) expect(o.x).toBeCloseTo(F.playerSpawnX, 0);
  });
  it('RETREAT is its own state, and orders are refused after the battle has ended', () => {
    const s = make({ enemy: NONE, placed: FAR }); deployRegiment(s, 'batukan'); expect(s.phase).toBe('active');
    order(s, 'retreat'); expect(s.phase).toBe('retreating'); order(s, 'advance'); expect(s.phase).toBe('active');
    loseSoldiers(s, 'enemy', 99); stepField(s); expect(order(s, 'hold')).toBe(false); expect(s.order).toBe('advance');
  });
});

describe('battle states (v4.0 §16)', () => {
  it('Ready: the field stays empty and nothing spawns or moves until the first deployment', () => {
    const s = make(); run(s, 30);
    expect(s.phase).toBe('ready'); expect(onFieldSoldiers(s)).toBe(0); expect(s.brood.waveIndex).toBe(0);
    deployRegiment(s, 'batukan'); expect(s.phase).toBe('active');
  });
  it('Victory once the Brood is spent and no enemy soldier is left; Defeat with none of yours and nothing left to deploy; not a defeat while you can still deploy', () => {
    const v = make({ enemy: NONE, placed: FAR }); deployRegiment(v, 'batukan'); loseSoldiers(v, 'enemy', 99); stepField(v); expect(v.phase).toBe('victory');
    const unspent = make({ enemy: { ...NONE, brood: 5 } }); deployRegiment(unspent, 'batukan'); stepField(unspent); expect(unspent.phase).toBe('active'); // Brood left: not won yet
    const d = make({ player: army(['batukan', 1]) }); deployRegiment(d, 'batukan'); run(d, 3); loseSoldiers(d, 'player', 99); stepField(d); expect(d.phase).toBe('defeat');
    const a = make(); deployRegiment(a, 'batukan'); run(a, 3); loseSoldiers(a, 'player', 99); stepField(a); expect(a.phase).toBe('active');
  });
});

describe('the Aswang come out of their base in waves (the battlefield starts empty)', () => {
  it('nothing is on the field at the start; once Active, the first wave walks out of the RIGHT base', () => {
    const s = make(); expect(theirs(s)).toHaveLength(0);
    deployRegiment(s, 'batukan'); run(s, 6);
    expect(theirs(s).length).toBeGreaterThan(0);
    expect(s.spawning.filter((j) => j.side === 'enemy').length + theirs(s).length).toBeGreaterThan(0);
    for (const e of theirs(s)) expect(e.x).toBeGreaterThan(F.width * 0.8); // fresh from the right-hand base
  });
  it('wave size is the base size plus Frenzy and night; the Brood is spent exactly, then the Kapre arrives', () => {
    const s = make({ enemy: { ...NONE, brood: 10, kapre: 1, kapreWave: 2, baseWaveSize: 3 } }); deployRegiment(s, 'batukan'); order(s, 'hold');
    let spawned = 0;
    for (let i = 0; i < 400 / FIELD_STEP && !isOver(s); i++) { stepField(s); spawned = Math.max(spawned, s.brood.waveIndex); }
    const kapres = s.killed.enemy + theirs(s).filter((e) => e.defId === 'kapre').length;
    expect(s.brood.budget).toBe(0); expect(s.brood.kapreLeft).toBe(0); expect(spawned).toBeGreaterThan(1); expect(kapres).toBeGreaterThan(0);
    const night = make({ enemy: { ...NONE, brood: 30, night: true } }); expect(night.frenzy).toBe(50); expect(make().frenzy).toBe(20);
  });
  it('a cleared field pulls the next wave forward to a few seconds', () => {
    const s = make({ enemy: { ...NONE, brood: 30, firstWaveAt: 500, waveInterval: 500 } }); deployRegiment(s, 'batukan'); run(s, B_CLEAR + 3);
    expect(theirs(s).length + s.spawning.filter((j) => j.side === 'enemy').length).toBeGreaterThan(0);
  });
  it('waves are never held back by a soldier limit: a huge wave comes out in full', () => {
    const s = make({ enemy: { ...NONE, brood: 100, baseWaveSize: 80, firstWaveAt: 1 } }); deployRegiment(s, 'batukan'); run(s, 15);
    expect(onFieldSoldiers(s, 'enemy') + s.killed.enemy).toBeGreaterThanOrEqual(80);
  });
});

describe('LOSE 3 and RESET (v4.0 §13)', () => {
  it('removes three living player soldiers, front-most first, across groups; only what remains when fewer', () => {
    const s = make({ player: army(['babaylan', 1], ['tigpana', 1]) }); deployRegiment(s, 'babaylan'); deployRegiment(s, 'tigpana'); order(s, 'advance'); run(s, 4);
    expect(mine(s)).toHaveLength(12);
    const front = [...mine(s)].sort((a, b) => b.x - a.x).slice(0, 3).map((o) => o.id);
    applyFieldCommand(s, { type: 'lose', side: 'player', count: 3 });
    expect(mine(s)).toHaveLength(9); expect(mine(s).some((o) => front.includes(o.id))).toBe(false);
    applyFieldCommand(s, { type: 'lose', side: 'player', count: 3 }); applyFieldCommand(s, { type: 'lose', side: 'player', count: 3 }); expect(mine(s)).toHaveLength(3);
    expect(loseSoldiers(s, 'player', 3)).toBe(3); expect(loseSoldiers(s, 'player', 3)).toBe(0);
  });
  it('a fresh battle restores the identical initial test state', () => {
    const s = make(); deployRegiment(s, 'batukan'); order(s, 'advance'); run(s, 20); applyFieldCommand(s, { type: 'lose', side: 'player', count: 3 });
    expect(make()).toEqual(make()); expect(make().phase).toBe('ready'); expect(make().order).toBe('hold'); expect(make().command).toBe(10); expect(remaining(make(), 'batukan')).toBe(1);
  });
});

/** A controlled fight: the units deployed at once against the given enemy groups, ADVANCE, run to the end. */
function fight(units: string[], enemies: { unit: string; x: number }[], seed = 1) {
  const counts = units.reduce<Record<string, number>>((m, u) => ({ ...m, [u]: (m[u] ?? 0) + 1 }), {});
  const s = createField({ command: { start: 10, cap: 10, regenPerSecs: 0 }, player: Object.entries(counts).map(([unit, available]) => ({ unit, available })), enemy: NONE, placed: enemies }, seed);
  for (const u of units) deployRegiment(s, u);
  order(s, 'advance');
  while (!isOver(s) && s.time < 300) stepField(s);
  return s;
}

describe('line fights: every soldier joins the front (v4.0 + director update)', () => {
  it('no soldier waits in a queue: the whole army reaches the enemy and attacks at once', () => {
    const s = make({ enemy: NONE, placed: [{ unit: 'kapre', x: 1000 }], player: army(['batukan', 1]) }, 1, true); deployRegiment(s, 'batukan'); order(s, 'advance');
    const attackers = new Set<string>(); let peak = 0;
    for (let i = 0; i < 60 / FIELD_STEP && !isOver(s); i++) {
      stepField(s);
      const now = new Set(s.events.filter((e) => e.t === 'attack').map((e) => (e.t === 'attack' ? e.from : '')));
      s.events = []; now.forEach((a) => { if (a.startsWith('p')) attackers.add(a); }); const k = theirs(s)[0]; if (k) peak = Math.max(peak, mine(s).filter((o) => Math.abs(o.x - k.x) <= getDef('batukan').range).length);
    }
    expect(attackers.size).toBe(12); // all 12 Batukan fought, not just a front rank of 4
    expect(peak).toBeGreaterThanOrEqual(10); // ten or more were within reach of the same enemy at the same moment
  });
  it('soldiers are never blocked by their own side and fan out along the front instead of stacking on one spot', () => {
    const s = make({ enemy: NONE, placed: [{ unit: 'kapre', x: 1100 }], player: army(['batukan', 1]) }); deployRegiment(s, 'batukan'); order(s, 'advance');
    let spots = 0, count = 0;
    for (let i = 0; i < 40 / FIELD_STEP && !isOver(s); i++) {
      stepField(s); const k = theirs(s)[0]; if (!k) break;
      const near = mine(s).filter((o) => Math.abs(o.x - k.x) <= 30);
      if (near.length >= 10) { count = near.length; spots = new Set(near.map((o) => Math.round(o.x))).size; break; }
    }
    expect(count).toBeGreaterThanOrEqual(10); expect(spots).toBeGreaterThan(4); // a spread of stand-off spots, not one stack
  });
  it('ranged soldiers stop and shoot from far away; melee soldiers walk in', () => {
    const s = make({ enemy: NONE, placed: [{ unit: 'balbal', x: 1250 }], player: army(['tigpana', 1]) }, 1); deployRegiment(s, 'tigpana'); order(s, 'advance');
    let gap = -1;
    for (let i = 0; i < 40 / FIELD_STEP && gap < 0; i++) { stepField(s); if (theirs(s).some((o) => o.hp < o.maxHp)) gap = minX(theirs(s)) - maxX(mine(s)); }
    expect(gap).toBeGreaterThan(100);
    run(s, 6); const x = maxX(mine(s)); run(s, 3); expect(maxX(mine(s))).toBeLessThanOrEqual(x + 1);
  });
  it('matchups follow the unit stats: Balbal beat Batukan, Tamingan beat Balbal, Spearmen and a full Batukan line beat the Kapre', () => {
    expect(fight(['batukan'], [{ unit: 'balbal', x: 1100 }]).phase).toBe('defeat');
    const tam = fight(['tamingan'], [{ unit: 'balbal', x: 1100 }]); expect(tam.phase).toBe('victory'); expect(onFieldSoldiers(tam, 'player')).toBeGreaterThan(3);
    expect(fight(['tigbangkaw'], [{ unit: 'kapre', x: 1100 }]).phase).toBe('victory');
    expect(fight(['batukan'], [{ unit: 'kapre', x: 1100 }]).phase).toBe('victory'); // all 12 hit it at once
    expect(fight(['batukan'], [{ unit: 'balbal', x: 1100 }, { unit: 'balbal', x: 1180 }]).phase).toBe('defeat');
  });
  it('casualties are removed and the soldier counter drops', () => {
    const s = fight(['tamingan'], [{ unit: 'balbal', x: 1100 }]);
    expect(s.killed.enemy).toBe(12); expect(onFieldSoldiers(s, 'enemy')).toBe(0);
    expect(onFieldSoldiers(s, 'player')).toBe(8 - s.killed.player);
  });
  it('a retreating army does not stand and fight', () => {
    const s = make({ enemy: NONE, placed: [{ unit: 'balbal', x: 500 }] }); deployRegiment(s, 'batukan'); order(s, 'retreat'); run(s, 30);
    expect(s.killed.enemy).toBe(0); for (const o of mine(s)) expect(o.x).toBeCloseTo(F.playerSpawnX, 0);
  });
  it('a Babaylan group heals as ONE source: 6 HP/s however many of its soldiers live; separate groups stack; never above max', () => {
    const s = make({ enemy: NONE, placed: FAR, player: army(['babaylan', 1], ['tamingan', 1]) }); s.command = 10; deployRegiment(s, 'babaylan'); deployRegiment(s, 'tamingan'); run(s, 2);
    const t = mine(s).find((o) => o.defId === 'tamingan')!; t.hp = 100; run(s, 5); expect(t.hp).toBeCloseTo(130, 0);
    const lone = mine(s).filter((o) => o.defId === 'babaylan'); expect(lone).toHaveLength(4);
    lone.slice(1).forEach((o) => { s.soldiers = s.soldiers.filter((x) => x.id !== o.id); }); // three of the four fall: still one aura
    t.hp = 100; run(s, 5); expect(t.hp).toBeCloseTo(130, 0);
    run(s, 25); expect(t.hp).toBe(t.maxHp);
    const two = make({ enemy: NONE, placed: FAR, player: army(['babaylan', 2], ['tamingan', 1]) }); two.command = 10; for (const u of ['babaylan', 'babaylan', 'tamingan']) deployRegiment(two, u); run(two, 2);
    const t2 = mine(two).find((o) => o.defId === 'tamingan')!; t2.hp = 100; run(two, 5); expect(t2.hp).toBeCloseTo(160, 0); // two groups = 12 HP/s
  });
  it('Frenzy decays over time and rises with player deaths', () => {
    const s = make(); deployRegiment(s, 'batukan'); const f0 = s.frenzy; run(s, 2); expect(s.frenzy).toBeLessThan(f0);
    expect(fight(['batukan'], [{ unit: 'balbal', x: 1100 }]).frenzy).toBeGreaterThan(0);
  });
  it('damage rules: armor is flat with a minimum of 1, spears double vs Large, archers halve in melee', () => {
    const [bat, spear, archer, kapre, balbal] = ['batukan', 'tigbangkaw', 'tigpana', 'kapre', 'balbal'].map(getDef) as [ReturnType<typeof getDef>, ReturnType<typeof getDef>, ReturnType<typeof getDef>, ReturnType<typeof getDef>, ReturnType<typeof getDef>];
    expect(damageBetween(bat, kapre, 24)).toBe(7); expect(damageBetween(spear, kapre, 24)).toBe(15); expect(damageBetween(archer, kapre, 300, 0.1)).toBe(1);
    expect(damageBetween(archer, balbal, 300)).toBe(8); expect(damageBetween(archer, balbal, 20)).toBe(4);
  });
});

describe('determinism and autoresolve', () => {
  it('the same seed and inputs end the same way; autoresolve is the same simulation', () => {
    const a = autoresolveField(undefined, 7).result, b = autoresolveField(undefined, 7).result; expect(a).toEqual(b);
    const play = () => { const s = make({}, 5); deployRegiment(s, 'batukan'); order(s, 'advance'); run(s, 30); return s; };
    expect(play()).toEqual(play());
  });
  it('autoresolve always ends inside the 10-minute cap', () => {
    for (const seed of [1, 2, 3]) { const r = autoresolveField(undefined, seed).result; expect(r.durationSecs).toBeLessThanOrEqual(601); expect(['victory', 'defeat', 'active', 'retreating']).toContain(r.phase); }
  });
});

describe('golden battles (seeded regression)', () => {
  const g = (s: FieldState) => ({ phase: s.phase, secs: Math.round(s.time), lost: s.killed.player, slain: s.killed.enemy });
  it('12 Batukan + 8 Tigpana vs 12 Balbal, seed 1', () => expect(g(fight(['batukan', 'tigpana'], [{ unit: 'balbal', x: 1100 }], 1))).toMatchInlineSnapshot(`
    {
      "lost": 4,
      "phase": "victory",
      "secs": 16,
      "slain": 12,
    }
  `));
  it('test configuration, seed 2', () => { const { result } = autoresolveField(undefined, 2); expect({ phase: result.phase, secs: Math.round(result.durationSecs), lost: result.playerKilled, slain: result.enemyKilled }).toMatchInlineSnapshot(`
    {
      "lost": 2,
      "phase": "victory",
      "secs": 85,
      "slain": 31,
    }
  `); });
});

describe('frontline marker', () => {
  it('sits between the foremost soldiers of both sides and shows contact', () => {
    const s = make({ enemy: NONE, placed: [{ unit: 'balbal', x: 1100 }] }); deployRegiment(s, 'batukan'); order(s, 'advance'); run(s, 3);
    const fl = frontline(s)!; expect(fl.x).toBeGreaterThan(maxX(mine(s))); expect(fl.x).toBeLessThan(minX(theirs(s))); expect(fl.contact).toBe(false);
    run(s, 25); expect(frontline(s)?.contact ?? true).toBe(true);
  });
});

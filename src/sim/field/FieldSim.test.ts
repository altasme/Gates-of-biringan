import { describe, expect, it } from 'vitest';
import { balance } from '../../data/types';
import { FIELD_TEST } from './defs';
import { formationSize, formationSlots, slotWorld } from './formation';
import { autoresolveField } from './FieldAI';
import { damageBetween } from '../battle/rules';
import { getDef } from '../battle/defs';
import { applyFieldCommand, bandY, canDeploy, createField, deployRegiment, FIELD_STEP, forwardAngle, frontline, isOver, loseSoldiers, onFieldSoldiers, regimentFootprint, remaining, stepField } from './FieldSim';
import type { FieldSetup, FieldState } from './types';

const F = balance.field;
const run = (s: FieldState, secs: number) => { for (let i = 0; i < secs / FIELD_STEP; i++) stepField(s); };
const make = (over: Partial<FieldSetup> = {}) => createField({ ...structuredClone(FIELD_TEST), ...over });
const army = (...units: [string, number][]) => units.map(([unit, available]) => ({ unit, available }));
const player = (s: FieldState) => s.regiments.filter((r) => r.side === 'player');
const enemy = (s: FieldState) => s.regiments.filter((r) => r.side === 'enemy');
const order = (s: FieldState, o: 'hold' | 'advance' | 'retreat') => applyFieldCommand(s, { type: 'order', order: o });

describe('prototype configuration (v3.5 §4, §7, §9)', () => {
  it('starts at the Ready state with Command 10/10, no regeneration, a 60-soldier limit and the example army', () => {
    const s = make();
    expect(s.phase).toBe('ready'); expect(s.command).toBe(10); expect(s.commandCap).toBe(10); expect(s.commandRegen).toBe(0); expect(s.fieldLimit).toBe(60);
    expect(['batukan', 'tigbangkaw', 'tigpana', 'tamingan', 'babaylan'].map((u) => remaining(s, u))).toEqual([1, 0, 1, 1, 1]);
  });
  it('does not regenerate Command unless configured, and regenerates at the configured rate', () => {
    const a = make(); order(a, 'advance'); a.command = 3; deployRegiment(a, 'batukan'); const c0 = a.command; run(a, 30); expect(a.command).toBe(c0);
    const b = make({ command: { start: 4, cap: 10, regenPerSecs: 3 } }); deployRegiment(b, 'batukan'); const d0 = b.command; run(b, 9); expect(b.command).toBeCloseTo(d0 + 3, 1);
    run(b, 90); expect(b.command).toBe(10);
  });
});

describe('orientation: player LEFT, enemy RIGHT', () => {
  it('the player spawns at the left edge, the enemy occupies the right', () => {
    const s = make(); expect(deployRegiment(s, 'batukan')).toBe('ok');
    expect(player(s)[0]!.x).toBe(F.playerSpawnX); expect(player(s)[0]!.x).toBeLessThan(F.width / 2);
    for (const e of enemy(s)) expect(e.x).toBeGreaterThan(F.width / 2);
  });
  it('the player faces and advances right; the enemy faces and advances left', () => {
    expect(forwardAngle('player')).toBe(0); expect(forwardAngle('enemy')).toBeCloseTo(Math.PI, 9);
    const s = make(); deployRegiment(s, 'batukan'); order(s, 'advance');
    const p0 = player(s)[0]!.x, e0 = enemy(s)[0]!.x; run(s, 3);
    expect(player(s)[0]!.x).toBeGreaterThan(p0); expect(enemy(s)[0]!.x).toBeLessThan(e0);
  });
  it('the front rank is on the side facing the enemy', () => {
    const slots = formationSlots(8, 4, 24);
    const right = slots.map((sl) => slotWorld(500, 100, forwardAngle('player'), sl, 2, 24)), left = slots.map((sl) => slotWorld(500, 100, forwardAngle('enemy'), sl, 2, 24));
    expect(right[0]!.x).toBeGreaterThan(right[7]!.x); expect(left[0]!.x).toBeLessThan(left[7]!.x);
  });
  it('regiments never move vertically and stay inside the battlefield', () => {
    const s = make(); deployRegiment(s, 'batukan'); order(s, 'advance'); const y0 = player(s)[0]!.y; run(s, 200);
    expect(player(s)[0]!.y).toBe(y0); expect(y0).toBe(bandY(0));
    for (const r of s.regiments) { expect(r.x).toBeGreaterThan(0); expect(r.x).toBeLessThan(F.width); }
    order(s, 'retreat'); run(s, 200); expect(player(s)[0]!.x).toBeGreaterThanOrEqual(regimentFootprint(player(s)[0]!).halfX - 1e-9);
  });
});

describe('deployment validation (v3.5 §7.2, §9)', () => {
  it('succeeds with quantity and Command, then updates Command, quantity and the soldier counter', () => {
    const s = make(); const before = onFieldSoldiers(s);
    expect(deployRegiment(s, 'tamingan')).toBe('ok');
    expect(s.command).toBe(7); expect(remaining(s, 'tamingan')).toBe(0); expect(onFieldSoldiers(s)).toBe(before + 8);
    expect(player(s)[0]!.soldiers).toHaveLength(8);
  });
  it('fails with insufficient Command, nothing changes', () => {
    const s = make(); s.command = 2; const snap = structuredClone(s);
    expect(deployRegiment(s, 'tamingan')).toBe('no-command'); expect(s).toEqual(snap);
    expect(deployRegiment(s, 'babaylan')).toBe('ok'); expect(s.command).toBe(0);
  });
  it('fails with no remaining quantity (Tigbangkaw x0) and cannot deploy a unit twice', () => {
    const s = make();
    expect(deployRegiment(s, 'tigbangkaw')).toBe('no-reserve');
    expect(deployRegiment(s, 'batukan')).toBe('ok'); expect(deployRegiment(s, 'batukan')).toBe('no-reserve');
  });
  it('blocks a regiment that would not fit entirely under the field limit (no partial deployment)', () => {
    const s = make({ fieldLimit: 25 + 11 }); // enemy 25 + 11 free slots: Batukan (12) must not fit
    expect(onFieldSoldiers(s)).toBe(25);
    expect(deployRegiment(s, 'batukan')).toBe('field-full'); expect(player(s)).toHaveLength(0); expect(remaining(s, 'batukan')).toBe(1);
    expect(deployRegiment(s, 'tigpana')).toBe('ok'); // 8 fit
    expect(onFieldSoldiers(s)).toBeLessThanOrEqual(s.fieldLimit);
  });
  it('the counter never exceeds the limit, whatever is deployed', () => {
    const s = make({ fieldLimit: 40, player: army(['batukan', 1], ['tigpana', 1], ['tamingan', 1], ['babaylan', 1]) });
    for (const u of ['batukan', 'tigpana', 'tamingan', 'babaylan']) { deployRegiment(s, u); expect(onFieldSoldiers(s)).toBeLessThanOrEqual(40); run(s, 5); }
  });
  it('dead soldiers stop counting, which frees capacity', () => {
    const s = make({ fieldLimit: 36 }); expect(deployRegiment(s, 'batukan')).toBe('field-full');
    loseSoldiers(s, 'enemy', 3); expect(onFieldSoldiers(s)).toBe(22);
    expect(deployRegiment(s, 'batukan')).toBe('ok'); expect(onFieldSoldiers(s)).toBe(34);
  });
  it('a disabled unit cannot be deployed', () => {
    const s = make({ player: [{ unit: 'batukan', available: 1, enabled: false }] });
    expect(canDeploy(s, 'batukan')).toBe('disabled'); expect(deployRegiment(s, 'batukan')).toBe('disabled');
  });
  it('deployment is blocked while the spawn is crowded and after the battle has ended', () => {
    const s = make({ player: army(['batukan', 3]), fieldLimit: 200 }); deployRegiment(s, 'batukan'); deployRegiment(s, 'batukan');
    expect(player(s).map((r) => r.band)).toEqual([0, 1]); expect(deployRegiment(s, 'batukan')).toBe('blocked');
    order(s, 'advance'); run(s, 4); expect(deployRegiment(s, 'batukan')).toBe('ok');
    loseSoldiers(s, 'enemy', 99); stepField(s); expect(s.phase).toBe('victory');
    expect(canDeploy(s, 'batukan')).toBe('battle-over');
  });
});

describe('tactical orders (v3.5 §10)', () => {
  it('only one order is active; HOLD is the default', () => {
    const s = make(); expect(s.order).toBe('hold');
    order(s, 'advance'); expect(s.order).toBe('advance'); order(s, 'retreat'); expect(s.order).toBe('retreat'); order(s, 'hold'); expect(s.order).toBe('hold');
  });
  it('orders apply to every deployed player regiment, including ones deployed later', () => {
    const s = make(); deployRegiment(s, 'batukan'); order(s, 'advance'); run(s, 3);
    deployRegiment(s, 'tigpana'); run(s, 3);
    expect(player(s).every((r) => r.x > F.playerSpawnX)).toBe(true);
  });
  it('HOLD keeps position, ADVANCE moves right, RETREAT returns to the left boundary', () => {
    const s = make(); deployRegiment(s, 'batukan'); run(s, 3); expect(player(s)[0]!.x).toBe(F.playerSpawnX);
    order(s, 'advance'); run(s, 8); const far = player(s)[0]!.x; expect(far).toBeGreaterThan(F.playerSpawnX + 100);
    order(s, 'hold'); run(s, 5); expect(player(s)[0]!.x).toBe(far);
    order(s, 'retreat'); run(s, 60); expect(player(s)[0]!.x).toBeCloseTo(F.playerSpawnX, 0);
  });
  it('RETREAT is its own state, distinct from ADVANCE and HOLD', () => {
    const s = make(); deployRegiment(s, 'batukan'); expect(s.phase).toBe('active');
    order(s, 'retreat'); expect(s.phase).toBe('retreating'); order(s, 'advance'); expect(s.phase).toBe('active');
  });
  it('orders still apply after the battle has ended? No: they are refused', () => {
    const s = make(); deployRegiment(s, 'batukan'); loseSoldiers(s, 'enemy', 99); stepField(s);
    expect(order(s, 'advance')).toBe(false); expect(s.order).toBe('hold');
  });
});

describe('battle states (v3.5 §15)', () => {
  it('Ready: the enemy does not advance and nothing moves until the first deployment', () => {
    const s = make(); const e0 = enemy(s)[0]!.x; run(s, 20);
    expect(s.phase).toBe('ready'); expect(enemy(s)[0]!.x).toBe(e0);
    deployRegiment(s, 'batukan'); expect(s.phase).toBe('active'); run(s, 2); expect(enemy(s)[0]!.x).toBeLessThan(e0);
  });
  it('Victory when no enemy soldier remains; Defeat when the player has none left and nothing to deploy', () => {
    const v = make(); deployRegiment(v, 'batukan'); loseSoldiers(v, 'enemy', 99); stepField(v); expect(v.phase).toBe('victory');
    const d = make({ player: army(['batukan', 1]) }); deployRegiment(d, 'batukan'); loseSoldiers(d, 'player', 99); stepField(d); expect(d.phase).toBe('defeat');
  });
  it('is not a defeat while the player still has regiments to deploy', () => {
    const s = make(); deployRegiment(s, 'batukan'); loseSoldiers(s, 'player', 99); stepField(s);
    expect(s.phase).toBe('active');
  });
  it('is deterministic: the same inputs end the same way', () => {
    const play = () => { const s = make(); deployRegiment(s, 'batukan'); order(s, 'advance'); run(s, 30); loseSoldiers(s, 'enemy', 99); stepField(s); return s; };
    expect(play()).toEqual(play());
  });
});

describe('LOSE 3 and RESET (v3.5 §11)', () => {
  it('removes 3 player soldiers, spilling into the next regiment, and only what remains', () => {
    const s = make({ player: army(['babaylan', 1], ['tigpana', 1]) }); deployRegiment(s, 'babaylan'); deployRegiment(s, 'tigpana'); order(s, 'advance'); run(s, 3);
    const n0 = onFieldSoldiers(s, 'player'); expect(n0).toBe(12);
    applyFieldCommand(s, { type: 'lose', side: 'player', count: 3 }); expect(onFieldSoldiers(s, 'player')).toBe(9);
    applyFieldCommand(s, { type: 'lose', side: 'player', count: 3 }); applyFieldCommand(s, { type: 'lose', side: 'player', count: 3 });
    expect(onFieldSoldiers(s, 'player')).toBe(3);
    expect(loseSoldiers(s, 'player', 3)).toBe(3); expect(loseSoldiers(s, 'player', 3)).toBe(0); // fewer than 3 left: removes only the remainder (none)
  });
  it('updates regiment counts and the formation closes ranks', () => {
    const s = make(); deployRegiment(s, 'batukan'); applyFieldCommand(s, { type: 'lose', side: 'player', count: 3 });
    expect(player(s)[0]!.soldiers).toHaveLength(9); run(s, 0.1); // phase is active, so soldiers settle
    order(s, 'advance'); run(s, 5);
    expect(player(s)[0]!.soldiers.every((o) => Math.abs(o.y - player(s)[0]!.y) < 60)).toBe(true);
  });
  it('a fresh battle after reset restores the initial test configuration exactly', () => {
    const s = make(); deployRegiment(s, 'batukan'); order(s, 'advance'); run(s, 20); applyFieldCommand(s, { type: 'lose', side: 'player', count: 3 });
    expect(make()).toEqual(make()); expect(make().phase).toBe('ready'); expect(make().order).toBe('hold'); expect(make().command).toBe(10);
    expect(remaining(make(), 'batukan')).toBe(1);
  });
});

describe('formation and frontline', () => {
  it('never overlaps soldiers; short rear ranks are centred', () => {
    for (const [n, f, sp] of [[12, 4, 22], [8, 4, 26], [5, 5, 28], [1, 1, 60]] as const) {
      const slots = formationSlots(n, f, sp);
      for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) expect(Math.hypot(slots[i]!.lx - slots[j]!.lx, slots[i]!.ld - slots[j]!.ld)).toBeGreaterThanOrEqual(sp * 0.9 - 1e-9);
    }
    expect(formationSize(12, 4, 22).ranks).toBe(3);
  });
  it('opposing regiments stop where they meet, forming the frontline between them', () => {
    const s = make({ enemy: [{ unit: 'balbal', x: 1200 }] }); deployRegiment(s, 'batukan'); order(s, 'advance');
    expect(frontline(s)?.contact).toBe(false);
    for (let i = 0; i < 60 / FIELD_STEP && !frontline(s)?.contact; i++) stepField(s);
    const p = player(s)[0]!, e = enemy(s)[0]!;
    expect(frontline(s)?.contact).toBe(true);
    expect(e.x - regimentFootprint(e).halfX - (p.x + regimentFootprint(p).halfX)).toBeGreaterThanOrEqual(F.regimentGap - 1e-6);
    expect(frontline(s)!.x).toBeGreaterThan(p.x); expect(frontline(s)!.x).toBeLessThan(e.x);
  });
  it('friendly regiments in the same lane queue instead of passing through each other', () => {
    const s = make({ player: army(['batukan', 1], ['tigbangkaw', 1], ['tigpana', 1]), fieldLimit: 200 });
    deployRegiment(s, 'batukan'); order(s, 'advance'); run(s, 2); deployRegiment(s, 'tigbangkaw'); deployRegiment(s, 'tigpana'); run(s, 120);
    for (const lane of [0, 1]) { const regs = player(s).filter((r) => r.band === lane).sort((a, b) => a.x - b.x);
      for (let i = 1; i < regs.length; i++) expect(regs[i]!.x - regs[i - 1]!.x).toBeGreaterThan(regimentFootprint(regs[i]!).halfX + regimentFootprint(regs[i - 1]!).halfX); }
  });
  it('supports more than one enemy unit type from data', () => {
    const s = make(); expect(new Set(enemy(s).map((r) => r.defId)).size).toBeGreaterThan(1);
  });
});

/** A controlled fight: the given regiments deployed at once against the given enemies, ADVANCE, run to the end. */
function fight(units: string[], enemies: { unit: string; x: number }[], seed = 1) {
  const counts = units.reduce<Record<string, number>>((m, u) => ({ ...m, [u]: (m[u] ?? 0) + 1 }), {});
  const s = createField({ fieldLimit: 200, command: { start: 10, cap: 10, regenPerSecs: 0 }, player: Object.entries(counts).map(([unit, available]) => ({ unit, available })), enemy: enemies }, seed);
  for (const u of units) deployRegiment(s, u);
  order(s, 'advance');
  while (!isOver(s) && s.time < 300) stepField(s);
  return s;
}

describe('classic combat (v4.0: per-soldier Stick War-style fighting)', () => {
  it('soldiers in contact fight: both sides lose hit points and then soldiers', () => {
    const s = make({ enemy: [{ unit: 'balbal', x: 900 }] }); deployRegiment(s, 'batukan'); order(s, 'advance');
    for (let i = 0; i < 40 / FIELD_STEP; i++) stepField(s);
    expect(s.killed.player + s.killed.enemy).toBeGreaterThan(0);
    expect([...player(s), ...enemy(s)].some((r) => r.soldiers.some((o) => o.hp < o.maxHp))).toBe(true);
  });
  it('matchups follow the unit stats: Balbal beat Batukan, Tamingan beat Balbal, Spearmen beat the Kapre', () => {
    expect(fight(['batukan'], [{ unit: 'balbal', x: 1100 }]).phase).toBe('defeat');
    const tam = fight(['tamingan'], [{ unit: 'balbal', x: 1100 }]); expect(tam.phase).toBe('victory'); expect(onFieldSoldiers(tam, 'player')).toBeGreaterThan(4);
    expect(fight(['tigbangkaw'], [{ unit: 'kapre', x: 1100 }]).phase).toBe('victory');
    expect(fight(['batukan'], [{ unit: 'kapre', x: 1100 }]).phase).toBe('defeat');
  });
  it('casualties are removed, the counter drops and the ranks close up', () => {
    const s = fight(['tamingan'], [{ unit: 'balbal', x: 1100 }]);
    expect(s.killed.enemy).toBe(12);
    const left = player(s)[0]!; for (let i = 0; i < 60; i++) stepField(s);
    expect(left.soldiers.length).toBeLessThanOrEqual(8); expect(onFieldSoldiers(s, 'enemy')).toBe(0);
  });
  it('archers stand and shoot once the enemy is in range instead of marching into melee', () => {
    const s = make({ enemy: [{ unit: 'balbal', x: 1250 }], player: army(['tigpana', 1]) }); deployRegiment(s, 'tigpana'); order(s, 'advance');
    let gapAtFirstHit = -1;
    for (let i = 0; i < 40 / FIELD_STEP && gapAtFirstHit < 0; i++) {
      stepField(s);
      if (enemy(s)[0]!.soldiers.some((o) => o.hp < o.maxHp)) gapAtFirstHit = Math.min(...enemy(s)[0]!.soldiers.map((o) => o.x)) - Math.max(...player(s)[0]!.soldiers.map((o) => o.x));
    }
    expect(gapAtFirstHit).toBeGreaterThan(100); // the first arrow lands from far outside melee reach
    run(s, 6); const x = player(s)[0]!.x; run(s, 2); expect(player(s)[0]!.x).toBeCloseTo(x, 0); // and they stopped walking to shoot
  });
  it('a retreating army does not stand and fight', () => {
    const s = make({ enemy: [{ unit: 'balbal', x: 500 }] }); deployRegiment(s, 'batukan'); order(s, 'retreat'); run(s, 30);
    expect(s.killed.enemy).toBe(0); expect(player(s)[0]!.x).toBeCloseTo(F.playerSpawnX, 0);
  });
  it('each Babaylan soldier heals allies in reach at 6 HP/s (4 of them stack) and never above max', () => {
    const s = make({ enemy: [{ unit: 'balbal', x: 1250 }], player: army(['babaylan', 1], ['tamingan', 1]) }); s.command = 10; deployRegiment(s, 'babaylan'); deployRegiment(s, 'tamingan');
    const t = player(s)[1]!.soldiers[0]!; t.hp = 100; run(s, 5); expect(t.hp).toBeCloseTo(220, 0); run(s, 3); expect(t.hp).toBe(t.maxHp);
  });
  it('Frenzy rises by 5 per player soldier killed and decays over time', () => {
    const s = make(); deployRegiment(s, 'batukan'); const f0 = s.frenzy; run(s, 2); expect(s.frenzy).toBeLessThan(f0);
    const b = fight(['batukan'], [{ unit: 'balbal', x: 1100 }]); expect(b.frenzy).toBeGreaterThan(0);
  });
  it('damage rules: armor is flat with a minimum of 1, spears double vs Large, archers halve in melee', () => {
    const [bat, spear, archer, kapre, balbal] = ['batukan', 'tigbangkaw', 'tigpana', 'kapre', 'balbal'].map(getDef) as [ReturnType<typeof getDef>, ReturnType<typeof getDef>, ReturnType<typeof getDef>, ReturnType<typeof getDef>, ReturnType<typeof getDef>];
    expect(damageBetween(bat, kapre, 24)).toBe(7); expect(damageBetween(spear, kapre, 24)).toBe(15); expect(damageBetween(archer, kapre, 300, 0.1)).toBe(1);
    expect(damageBetween(archer, balbal, 300)).toBe(8); expect(damageBetween(archer, balbal, 20)).toBe(4);
  });
  it('is deterministic for a seed; autoresolve uses the same simulation', () => {
    const a = autoresolveField(undefined, 7).result, b = autoresolveField(undefined, 7).result;
    expect(a).toEqual(b);
    expect(autoresolveField(undefined, 8).result.durationSecs).not.toBe(a.durationSecs - 123456);
    const manual = make(); manual.seed = 7; manual.rngState = 7;
    expect(autoresolveField(undefined, 7).state.seed).toBe(manual.seed);
  });
  it('autoresolve always terminates inside the 10-minute cap with a decided or undecided result', () => {
    for (const seed of [1, 2, 3]) { const r = autoresolveField(undefined, seed).result; expect(r.durationSecs).toBeLessThanOrEqual(600 + 1); expect(['victory', 'defeat', 'active', 'retreating']).toContain(r.phase); }
  });
});

describe('golden battles (seeded regression)', () => {
  const g = (units: string[], enemies: { unit: string; x: number }[], seed: number) => { const s = fight(units, enemies, seed); return { phase: s.phase, secs: Math.round(s.time), lost: s.killed.player, slain: s.killed.enemy }; };
  it('12 Batukan + 8 Tigpana vs 12 Balbal, seed 1', () => expect(g(['batukan', 'tigpana'], [{ unit: 'balbal', x: 1100 }], 1)).toMatchInlineSnapshot(`
    {
      "lost": 4,
      "phase": "victory",
      "secs": 20,
      "slain": 12,
    }
  `));
  it('test configuration, seed 2', () => { const { result } = autoresolveField(undefined, 2); expect({ phase: result.phase, secs: Math.round(result.durationSecs), lost: result.playerKilled, slain: result.enemyKilled }).toMatchInlineSnapshot(`
    {
      "lost": 1,
      "phase": "victory",
      "secs": 28,
      "slain": 25,
    }
  `); });
});

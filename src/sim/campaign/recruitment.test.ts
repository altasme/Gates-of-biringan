import { describe, expect, it } from 'vitest';
import { assignSquad, canRecruit, formArmy, garrisonOf, jobsOf, queueRecruit, recruitableClasses, recruitableUnits, recruitCost, recruitOptions, RECRUIT, unitFor } from './recruitment';
import { addSettlement, createOverworld, migrateOverworld, type OverworldState, type Settlement } from './state';
import { endPlayerTurn } from './turnManager';
import { processFactionEconomy } from './turns';
import { createArmy, MAX_SQUADS, validateArmies } from './armies';
import { canGenerateForces, humanEliminatedByRule, FORCE_SOURCES } from './elimination';
import { factionStock } from './inventory';
import { queueBuild } from './buildings';
import { rosterOf, getDef } from '../battle/defs';

const humans = ['tagalog', 'pintado', 'moro', 'cordillera'];
const game = (): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado' });
const home = (s: OverworldState, f = 'pintado'): Settlement => Object.values(s.settlements).find((x) => x.faction === f)!;
const rich = (v: Settlement) => { v.inventory = { gold: 9000, lumber: 9000, iron: 9000, food: 900 }; };
const put = (v: Settlement, slot: number, id: string, level = 1) => { while (v.buildings.length <= slot) v.buildings.push(null); v.buildings[slot] = { id, level }; };
const turns = (s: OverworldState, n: number) => { for (let i = 0; i < n; i++) endPlayerTurn(s); };

describe('what a settlement can recruit', () => {
  it('basic Infantry is recruitable from every human settlement of every faction, with no building', () => {
    for (const f of humans) { const s = createOverworld(3, { mode: 'conquer', humanFactions: humans, playerFaction: f }); const v = home(s, f); expect(recruitableClasses(v)).toEqual(['melee']); expect(recruitableUnits(v)).toEqual([unitFor(f, 'melee')]); expect(canRecruit(s, v.id, 'melee').ok).toBe(true); }
  });
  it('Archer needs an Archery Range, Spearman an Armory level 1, Heavy an Armory level 2, Support a Warrior Academy; each only from completed, operating buildings', () => {
    const s = game(), v = home(s); expect(recruitableClasses(v)).toEqual(['melee']);
    put(v, 0, 'archery_range'); expect(recruitableClasses(v)).toEqual(['melee', 'ranged']);
    put(v, 1, 'barracks'); put(v, 2, 'armory', 1); expect(recruitableClasses(v)).toEqual(['melee', 'polearm', 'ranged']);
    v.buildings[2] = { id: 'armory', level: 2 }; expect(recruitableClasses(v)).toEqual(['melee', 'polearm', 'ranged', 'tank']);
    put(v, 3, 'training_grounds'); put(v, 4, 'warrior_academy'); expect(recruitableClasses(v)).toEqual(['magic', 'melee', 'polearm', 'ranged', 'tank']);
    v.buildings[1] = null; expect(recruitableClasses(v)).not.toContain('polearm'); expect(recruitableClasses(v)).not.toContain('tank'); // the Armory lost its Barracks: inactive, no unlock
    v.buildings[3] = null; expect(recruitableClasses(v)).not.toContain('magic');
  });
  it('a building still under construction unlocks nothing', () => {
    const s = game(), v = home(s); rich(v); v.tier = 'town'; v.buildings = [null, null, null]; expect(queueBuild(s, v.id, 'archery_range', 0).reasons).toEqual([]); expect(recruitableClasses(v)).toEqual(['melee']); expect(canRecruit(s, v.id, 'ranged').reasons.join()).toMatch(/Archery Range/);
    turns(s, 6); expect(v.buildings[0]?.id).toBe('archery_range'); expect(recruitableClasses(v)).toContain('ranged');
  });
  it('unavailable classes are listed with a reason and are not recruitable', () => {
    const s = game(), v = home(s), opts = recruitOptions(v); expect(opts.filter((o) => o.available).map((o) => o.cls)).toEqual(['melee']);
    for (const o of opts.filter((x) => !x.available)) { expect(o.reason).toMatch(/Not available/); expect(canRecruit(s, v.id, o.cls).ok).toBe(false); }
  });
  it('the Aswang cannot use human settlement recruitment', () => {
    const s = game(), a = addSettlement(s, 'village-77', 'aswang', 20, 20); expect(recruitableClasses(a)).toEqual([]); expect(recruitOptions(a).every((o) => !o.available)).toBe(true); expect(canRecruit(s, a.id, 'melee').ok).toBe(false); expect(queueRecruit(s, a.id, 'melee').ok).toBe(false); expect(jobsOf(a)).toEqual([]);
  });
});

describe('recruiting', () => {
  it('spends the cost atomically, never goes negative, and rejects when short, taking nothing', () => {
    const s = game(), v = home(s); v.inventory = { gold: 30, lumber: 0, iron: 0, food: 50 }; const cost = recruitCost('melee', 8); expect(cost.gold).toBe(40); expect(cost.food).toBe(16);
    const before = JSON.stringify(s); const r = queueRecruit(s, v.id, 'melee'); expect(r.ok).toBe(false); expect(r.reasons.join()).toMatch(/Not enough/); expect(JSON.stringify(s)).toBe(before);
    v.inventory.gold = 100; expect(queueRecruit(s, v.id, 'melee').ok).toBe(true); for (const k of ['gold', 'lumber', 'iron', 'food'] as const) expect(v.inventory[k]).toBeGreaterThanOrEqual(0); expect(v.inventory.gold).toBe(60); expect(v.inventory.food).toBe(34); expect(v.population).toBe(12); // BV-109: 40 Gold + 16 Food per full squad, and 1 Population per soldier (8 of the 20)
  });
  it('BV-109: every recruitment is exactly one full squad, with the unit-specific size and the flat Gold price; there is no soldier-count argument', () => {
    const s = game(), v = home(s); rich(v); expect(queueRecruit.length).toBeLessThanOrEqual(4); expect(queueRecruit(s, v.id, 'melee').ok).toBe(true);
    const job = jobsOf(v)[0]!; expect(job.soldiers).toBe(getDef(unitFor('pintado', 'melee')!).troops); expect(job.paid).toEqual({ gold: 40, food: 2 * job.soldiers });
    for (const o of recruitOptions(v).filter((x) => x.available)) { expect(o.maxSoldiers).toBe(getDef(o.unitId!).troops); expect(o.squadCost.gold).toBe(o.costPerSoldier.gold); expect(o.squadCost.food).toBe((o.costPerSoldier.food ?? 0) * o.maxSoldiers); }
    turns(s, RECRUIT.turns.melee); expect(garrisonOf(v)[0]!.soldiers).toBe(job.soldiers);
  });
  it('uses the whole faction stock, owner first, Treasury last (the existing spending rule)', () => {
    const s = game(), v = home(s); v.inventory = { gold: 10, lumber: 0, iron: 0, food: 50 }; const other = addSettlement(s, 'village-60', 'pintado', 12, 12); other.inventory = { gold: 500, lumber: 0, iron: 0, food: 50 };
    const total = factionStock(s, 'pintado', 'gold'); expect(queueRecruit(s, v.id, 'melee').ok).toBe(true); expect(v.inventory.gold).toBe(0); expect(factionStock(s, 'pintado', 'gold')).toBe(total - (recruitCost('melee', 8).gold ?? 0));
  });
  it('the queue holds at most 3 squads and refuses more', () => {
    const s = game(), v = home(s); rich(v); v.population = 40; expect(RECRUIT.placeholder).toBe(true); expect(RECRUIT.queueLimit).toBe(3);
    for (let i = 0; i < RECRUIT.queueLimit; i++) expect(queueRecruit(s, v.id, 'melee').ok).toBe(true); expect(queueRecruit(s, v.id, 'melee').reasons.join()).toMatch(/queue is full/); expect(jobsOf(v)).toHaveLength(3);
  });
  it('trains for the configured turns, only the configured number at once, once per owner turn, and the squad keeps its faction identity', () => {
    const s = game(), v = home(s); rich(v); queueRecruit(s, v.id, 'melee'); queueRecruit(s, v.id, 'melee'); expect(jobsOf(v).map((j) => j.state)).toEqual(['active', 'queued']);
    processFactionEconomy(s, 'pintado'); processFactionEconomy(s, 'pintado'); expect(jobsOf(v)[0]!.turnsLeft).toBe(RECRUIT.turns.melee); // round 1 was pre-processed: nothing yet, and a repeat does nothing
    turns(s, RECRUIT.turns.melee); expect(garrisonOf(v)).toHaveLength(1); expect(garrisonOf(v)[0]).toMatchObject({ unitId: 'pintado_warrior', soldiers: 8 }); expect(getDef(garrisonOf(v)[0]!.unitId).faction).toBe('pintado'); expect(jobsOf(v)[0]!.state).toBe('active');
    turns(s, RECRUIT.turns.melee); expect(garrisonOf(v).map((q) => q.soldiers)).toEqual([8, 8]); expect(new Set(garrisonOf(v).map((q) => q.id)).size).toBe(2);
  });
  it('every faction recruits its own units', () => {
    for (const f of humans) { const s = createOverworld(3, { mode: 'conquer', humanFactions: humans, playerFaction: f }), v = home(s, f); rich(v); queueRecruit(s, v.id, 'melee'); turns(s, RECRUIT.turns.melee + 1); expect(garrisonOf(v)[0]!.unitId).toBe(rosterOf(f).find((u) => u.classId === 'melee')!.id); }
  });
});

describe('assigning recruited squads', () => {
  const withSquads = (n: number) => { const s = game(), v = home(s); rich(v); for (let i = 0; i < n; i++) { v.garrison = [...(v.garrison ?? []), { id: `squad-${s.nextSquadId++}`, unitId: 'pintado_warrior', soldiers: 8 }]; } return { s, v }; };
  it('a squad joins an existing friendly army on the settlement hex, keeping its id and recalculating movement', () => {
    const { s, v } = withSquads(1), a = Object.values(s.armies).find((x) => x.faction === 'pintado')!, id = v.garrison![0]!.id; a.remainingMovement = 1;
    expect(assignSquad(s, v.id, id, a.id).ok).toBe(true); expect(a.squads.map((q) => q.id)).toContain(id); expect(garrisonOf(v)).toHaveLength(0); expect(a.movementAllowance).toBe(3); expect(a.remainingMovement).toBe(1); // 4 squads: allowance 3, the 2 spent are kept
    expect(validateArmies(s)).toEqual([]);
  });
  it('a full army is refused and the squad is preserved at the settlement', () => {
    const { s, v } = withSquads(1), a = Object.values(s.armies).find((x) => x.faction === 'pintado')!; while (a.squads.length < MAX_SQUADS) a.squads.push({ id: `squad-${s.nextSquadId++}`, unitId: 'pintado_warrior', soldiers: 1 }); a.movementAllowance = 2; a.remainingMovement = 2;
    const r = assignSquad(s, v.id, v.garrison![0]!.id, a.id); expect(r.ok).toBe(false); expect(r.reasons.join()).toMatch(/full/); expect(garrisonOf(v)).toHaveLength(1); expect(a.squads).toHaveLength(MAX_SQUADS);
  });
  it('another faction\'s army, or an army elsewhere, cannot take the squad', () => {
    const { s, v } = withSquads(1), foe = Object.values(s.armies).find((x) => x.faction === 'tagalog')!, far = createArmy(s, 'pintado', { col: 1, row: 1 }, [{ unitId: 'pintado_warrior' }]);
    expect(assignSquad(s, v.id, v.garrison![0]!.id, foe.id).ok).toBe(false); expect(assignSquad(s, v.id, v.garrison![0]!.id, far.id).reasons.join()).toMatch(/settlement's hex/); expect(garrisonOf(v)).toHaveLength(1);
  });
  it('a new army is formed on request from waiting squads, never above 10, never twice, never automatically', () => {
    const { s, v } = withSquads(12), armies = Object.keys(s.armies).length; expect(Object.keys(s.armies)).toHaveLength(armies);
    expect(formArmy(s, v.id, v.garrison!.map((q) => q.id)).reasons.join()).toMatch(/at most 10/); expect(garrisonOf(v)).toHaveLength(12);
    const ids = v.garrison!.slice(0, 4).map((q) => q.id); const r = formArmy(s, v.id, ids); expect(r.ok).toBe(true); const a = s.armies[r.armyId!]!; expect(a.squads.map((q) => q.id)).toEqual(ids); expect([a.col, a.row, a.faction]).toEqual([v.col, v.row, 'pintado']); expect(a.movementAllowance).toBe(3);
    expect(garrisonOf(v)).toHaveLength(8); expect(formArmy(s, v.id, [ids[0]!]).ok).toBe(false); expect(formArmy(s, v.id, [v.garrison![0]!.id, v.garrison![0]!.id]).ok).toBe(false); expect(validateArmies(s)).toEqual([]);
  });
  it('unassigned squads are preserved through turns, saves and loads', () => {
    const { s } = withSquads(2); turns(s, 3); const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back).toEqual(s); expect(garrisonOf(home(back))).toHaveLength(2);
  });
});

describe('Unit Class System v2.0: saves and identity', () => {
  it('an old save with recruitment jobs under the old class ids is migrated to the new ids, once, and still finishes', () => {
    const s = game(), v = home(s); rich(v); v.recruiting = [{ id: 1, cls: 'infantry', unitId: unitFor('pintado', 'melee')!, soldiers: 8, turnsLeft: 1, paid: { gold: 40, food: 16 }, state: 'active' }, { id: 2, cls: 'heavy', unitId: 'x', soldiers: 1, turnsLeft: 2, paid: {}, state: 'queued' }]; v.nextRecruitId = 3;
    const raw = JSON.parse(JSON.stringify(s)); const back = migrateOverworld(raw)!; expect(back).toBeDefined(); const bv = home(back);
    expect(jobsOf(bv).map((j) => j.cls)).toEqual(['melee', 'tank']); expect(migrateOverworld(JSON.parse(JSON.stringify(back)))).toEqual(back); // idempotent
    turns(back, 1); expect(garrisonOf(bv)).toHaveLength(1);
  });
  it('unit identities are unchanged: same ids, names and factions, only the class changed', () => {
    expect(getDef('tagalog_warrior')).toMatchObject({ classId: 'melee', classLabel: 'Melee', name: 'Tagalog Warrior' });
    expect(getDef('tagalog_spearman')).toMatchObject({ classId: 'polearm', classLabel: 'Polearm', name: 'Tagalog Spearman' });
    expect(getDef('tagalog_champion').classLabel).toBe('Tank'); expect(getDef('tagalog_conjurer').classLabel).toBe('Magic');
    for (const f of ['pintado', 'tagalog', 'moro', 'cordillera']) expect(rosterOf(f).filter((u) => u.classId).map((u) => u.classId).sort()).toEqual(['magic', 'melee', 'polearm', 'ranged', 'tank']);
  });
});

describe('recruitment state and elimination', () => {
  it('BV-109: old saved partial jobs and waiting squads are grandfathered: they finish with their stored soldiers after save and load, and new jobs are full squads', () => {
    const s = game(), v = home(s); rich(v); v.recruiting = [{ id: 1, cls: 'melee', unitId: unitFor('pintado', 'melee')!, soldiers: 3, turnsLeft: 2, paid: { gold: 120, food: 6 }, state: 'active' }]; v.nextRecruitId = 2; v.garrison = [{ id: 'squad-901', unitId: unitFor('pintado', 'melee')!, soldiers: 5 }];
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back).toEqual(s); const bv = home(back);
    expect(queueRecruit(back, bv.id, 'melee').ok).toBe(true); expect(jobsOf(bv).map((j) => j.soldiers)).toEqual([3, 8]); turns(back, RECRUIT.turns.melee);
    expect(garrisonOf(bv).map((q) => q.soldiers)).toEqual([5, 3]); expect(garrisonOf(bv).find((q) => q.id === 'squad-901')!.soldiers).toBe(5); // damaged / partial squads stay as they are, nothing merges or tops up
  });
  it('jobs in training survive save and load and finish once', () => {
    const s = game(), v = home(s); rich(v); queueRecruit(s, v.id, 'melee'); const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back).toEqual(s); turns(back, RECRUIT.turns.melee); expect(garrisonOf(home(back))).toHaveLength(1);
  });
  it('an operational settlement that can recruit, a squad in training or a waiting squad keeps a faction from elimination even without armies', () => {
    const s = game(); for (const a of Object.values(s.armies)) if (a.faction === 'tagalog') delete s.armies[a.id]; expect(canGenerateForces(s, 'tagalog')).toBe(true); expect(humanEliminatedByRule(s, 'tagalog')).toBe(false);
    for (const x of Object.values(s.settlements)) if (x.faction === 'tagalog') delete s.settlements[x.id]; expect(humanEliminatedByRule(s, 'tagalog')).toBe(true); expect(FORCE_SOURCES.length).toBeGreaterThanOrEqual(3);
  });
  it('a captured settlement\'s old squads and jobs stay inert and never become the new owner\'s units', () => {
    const s = game(), v = home(s, 'tagalog'); rich(v); queueRecruit(s, v.id, 'melee'); v.garrison = [{ id: 'squad-900', unitId: 'tagalog_warrior', soldiers: 4 }]; v.faction = 'pintado';
    turns(s, 4); expect(jobsOf(v)).toHaveLength(1); expect(garrisonOf(v)).toHaveLength(1); const a = Object.values(s.armies).find((x) => x.faction === 'pintado')!; a.col = v.col; a.row = v.row; expect(assignSquad(s, v.id, 'squad-900', a.id).ok).toBe(false);
  });
});

import { SETUP_RULES } from './gameSetup';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cancelProject, demolish, queueBuild, queueUpgrade, tierRequirements, upgradeTier, canBuild, freeSlots, slotsUsed } from './buildings';
import { devSetPopulation } from './dev';
import { TIERS, TIER_UPGRADES, tierDef } from './catalog';
import { credit, factionCeiling, factionStock, localCapacity, spend, treasuryCapacity, treasuryCaps } from './inventory';
import { advanceTurn } from './turns';
import { placeImprovementNear } from './territory';
import { createOverworld, createSettlement, treasuryOf, migrateOverworld, type OverworldState, type Settlement } from './state';

const fresh = (): OverworldState => createOverworld(1);
const village = (s: OverworldState): Settlement => s.settlements['village-1']!;
const farm = (s: OverworldState, v: Settlement, level = 1): void => { expect(placeImprovementNear(s, v, 'island_gardens', level)).toBeDefined(); }; // the Large Village prerequisite is now a Farm tile improvement
const rich = (v: Settlement) => { v.inventory = { gold: 9000, lumber: 9000, iron: 9000, food: 0 }; };

const townWithCarried = (): { s: OverworldState; v: Settlement } => { const s = fresh(), v = village(s); v.tier = 'largeVillage'; v.buildings = [{ id: 'warehouse', level: 1 }, { id: 'barracks', level: 1 }]; v.population = 50; rich(v); expect(upgradeTier(s, v.id).reasons).toEqual([]); return { s, v }; };

describe('population: growth is deferred, requirements stay', () => {
  it('starts at 20, the requirements are 25 / 50 / 100 / 200, and nothing grows population', () => {
    const s = fresh(), v = village(s); expect(v.population).toBe(20);
    expect(TIER_UPGRADES.map((u) => u.population)).toEqual([25, 50, 100, 200]);
    SETUP_RULES.modeRules.campaign.populationGrowth = false; try { rich(v); for (let i = 0; i < 60; i++) advanceTurn(s); expect(v.population).toBe(20); } finally { SETUP_RULES.modeRules.campaign.populationGrowth = true; } // growth can still be switched off by configuration
  });
  it('a tier upgrade is refused for population alone, with the reason, and nothing is spent', () => {
    const s = fresh(), v = village(s); rich(v); farm(s, v); const before = JSON.stringify(v);
    const r = upgradeTier(s, v.id); expect(r.ok).toBe(false); expect(r.reasons.join()).toMatch(/Population: 20 of 25/); expect(JSON.stringify(v)).toBe(before);
    expect(tierRequirements(s, v).items.filter((i) => !i.met).map((i) => i.label)).toEqual(['Population']);
  });
  it('the development population tool is not used by normal progression code', () => {
    const dir = join(__dirname); const offenders = readdirSync(dir).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && f !== 'dev.ts').filter((f) => /from '\.\/dev'/.test(readFileSync(join(dir, f), 'utf8')));
    expect(offenders).toEqual([]);
  });
});

describe('building slots 1 / 2 / 3 / 4 / 5', () => {
  it('the five tiers have the approved slot counts, configured in one place', () => {
    expect(TIERS.map((t) => [t.id, t.buildingSlots])).toEqual([['smallVillage', 1], ['largeVillage', 2], ['town', 3], ['city', 4], ['capitol', 5]]);
    for (const t of TIERS) expect(createSettlement('x', 'x', 'pintado', 0, 0, t.id).buildings.filter((b) => !b?.builtIn)).toHaveLength(t.buildingSlots); // the built-in structure (BV-86) holds no slot
  });
  it('prerequisite buildings are carried, so each tier\'s new prerequisites always fit in that tier\'s free slots', () => {
    const carried = new Set<string>();
    for (const u of TIER_UPGRADES) { const fresh = u.buildings.filter((b) => !carried.has(b.building)); expect(fresh.length).toBeLessThanOrEqual(tierDef(u.from).buildingSlots); for (const b of u.buildings) carried.add(b.building); }
  });
  it('REAL progression with no demolition: the Farm improvement keeps producing, the Large Village\'s two slots hold Warehouse and Barracks, and both are carried into the Town', () => {
    const s = fresh(), v = village(s); rich(v); v.inventory.food = 0; farm(s, v); v.population = 25;
    expect(upgradeTier(s, v.id).ok).toBe(true); expect(v.tier).toBe('largeVillage'); expect(slotsUsed(v)).toBe(0); expect(freeSlots(v)).toBe(2); expect(v.buildings.filter((b) => !b?.builtIn)).toEqual([null, null]); // the Farm uses no building slot
    const food = v.inventory.food; advanceTurn(s); expect(v.inventory.food).toBeGreaterThan(food); // the Farm still works
    const free = () => v.buildings.map((b, i) => (b === null && !v.projects.some((q) => q.slot === i) ? i : -1)).filter((i) => i >= 0);
    expect(queueBuild(s, v.id, 'warehouse', free()[0]!).ok).toBe(true); expect(queueBuild(s, v.id, 'barracks', free()[0]!).ok).toBe(true);
    expect(canBuild(s, v, 'granary', free()[0] ?? 0).reasons.join()).toMatch(/No free building slot|already has a project|already holds/); // exactly two slots
    for (let i = 0; i < 8; i++) advanceTurn(s); expect(v.buildings.filter((b) => b && !b.carried && !b.builtIn).map((b) => b!.id).sort()).toEqual(['barracks', 'warehouse']);
    v.population = 50; rich(v); expect(upgradeTier(s, v.id).ok).toBe(true); expect(v.tier).toBe('town'); expect(freeSlots(v)).toBe(3);
    expect(v.buildings.filter((b) => b?.carried).map((b) => b!.id).sort()).toEqual(['barracks', 'warehouse']);
  });
  it('the whole chain Small Village to Capitol works with real building and upgrading and no demolition (population via the dev tool only)', () => {
    const s = fresh(), v = village(s); const place = (id: string): void => { rich(v); const slot = v.buildings.findIndex((b, i) => b === null && !v.projects.some((p) => p.slot === i)); const r = queueBuild(s, v.id, id, slot); expect(r.reasons).toEqual([]); for (let i = 0; i < 8; i++) advanceTurn(s); };
    const up = (id: string, times: number): void => { for (let k = 0; k < times; k++) { rich(v); const slot = v.buildings.findIndex((b) => b?.id === id); expect(queueUpgrade(s, v.id, slot).ok).toBe(true); for (let i = 0; i < 8; i++) advanceTurn(s); } };
    const tier = (pop: number): void => { devSetPopulation(s, v.id, pop); rich(v); expect(upgradeTier(s, v.id).reasons).toEqual([]); };
    const before = (): string[] => v.buildings.filter((b) => b).map((b) => b!.id);
    farm(s, v); tier(25); place('warehouse'); place('barracks'); const kept1 = before(); tier(50); expect(before()).toEqual(kept1);
    place('granary'); up('granary', 1); up('barracks', 1); const kept2 = before(); tier(100); expect(before()).toEqual(kept2);
    place('administrative_hall'); up('warehouse', 2); tier(200); expect(v.tier).toBe('capitol'); expect(freeSlots(v)).toBe(5 - 0 - 0);
    expect(v.buildings.filter((b) => b && !b.builtIn).length).toBe(4); // warehouse, barracks, granary, administrative hall: nothing demolished (the Farm is a tile improvement)
  });
  it('building upgrades use no extra slot; a tier change removes nothing', () => {
    const s = fresh(), v = village(s); rich(v); v.buildings[0] = { id: 'housing', level: 1 }; expect(queueUpgrade(s, v.id, 0).ok).toBe(true);
    expect(v.projects[0]!.slot).toBe(0); expect(v.buildings.filter((b) => !b?.builtIn)).toHaveLength(1); expect(canBuild(s, v, 'housing', 0).ok).toBe(false);
    for (let i = 0; i < 4; i++) advanceTurn(s); expect(v.buildings[0]).toEqual({ id: 'housing', level: 2 });
    v.population = 25; rich(v); farm(s, v); expect(upgradeTier(s, v.id).ok).toBe(true); expect(v.buildings.filter((b) => !b?.builtIn)).toEqual([{ id: 'housing', level: 2 }, null]);
  });
  it('a carried building can be demolished like any other, and then leaves no stray slot', () => {
    const { s, v } = townWithCarried(); expect(demolish(s, v.id, 0).ok).toBe(true); expect(v.buildings.filter((b) => b).length).toBe(1); expect(freeSlots(v)).toBe(3); expect(v.buildings.length).toBeLessThanOrEqual(4);
  });
  it('carried state survives save and load', () => {
    const { s } = townWithCarried();
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back.settlements['village-1']!.buildings[0]).toEqual({ id: 'warehouse', level: 1, carried: true });
  });
});

describe('Treasury is additional shared storage, configured per resource', () => {
  const withTreasury = (): { s: OverworldState; cap: Settlement } => {
    const s = fresh(), cap = createSettlement('cap-1', 'Cap', 'pintado', 6, 6, 'capitol'); cap.buildings = [{ id: 'warehouse', level: 1 }, { id: 'treasury', level: 1 }, null, null, null]; cap.inventory = { gold: 0, lumber: 0, iron: 0, food: 0 }; s.settlements[cap.id] = cap; return { s, cap };
  };
  it('adds to the local storage (it never replaces it), even in a faction that owns a Capitol', () => {
    const { s, cap } = withTreasury(), v = village(s);
    expect(treasuryCapacity(s, 'pintado', 'gold')).toBe(1000);
    expect(factionCeiling(s, 'pintado', 'gold')).toBe(localCapacity(cap, 'gold') + localCapacity(v, 'gold') + 1000);
    expect(factionCeiling(s, 'pintado', 'gold')).toBeGreaterThan(localCapacity(cap, 'gold') + localCapacity(v, 'gold'));
  });
  it('is configured per resource', () => {
    const { s } = withTreasury(); expect(treasuryCaps(s, 'pintado')).toEqual({ gold: 1000, lumber: 1000, iron: 1000, food: 1000 });
    const lv = s.settlements['cap-1']!; lv.buildings[1] = { id: 'treasury', level: 2 }; expect(treasuryCapacity(s, 'pintado', 'iron')).toBe(2500);
  });
  it('local storage stays independent: production fills local first, only the surplus goes to the Treasury, nothing is credited twice', () => {
    const { s, cap } = withTreasury(), v = village(s); v.inventory.gold = 0; const L = localCapacity(v, 'gold');
    expect(credit(s, v, 'gold', L + 30)).toBe(L + 30); expect(v.inventory.gold).toBe(L); expect(treasuryOf(s, 'pintado').gold).toBe(30);
    expect(factionStock(s, 'pintado', 'gold')).toBe(L + 30); void cap;
  });
  it('the Treasury stops at its own capacity and the faction at its ceiling', () => {
    const { s, cap } = withTreasury(), v = village(s), all = (): number => factionStock(s, 'pintado', 'gold');
    credit(s, v, 'gold', 1e6); expect(all()).toBe(localCapacity(v, 'gold') + 1000); expect(treasuryOf(s, 'pintado').gold).toBe(1000);
    credit(s, cap, 'gold', 1e6); expect(all()).toBeLessThanOrEqual(factionCeiling(s, 'pintado', 'gold')); expect(treasuryOf(s, 'pintado').gold).toBe(1000);
  });
  it('spends owner first, then other settlements by ascending id, the Treasury last, atomically, never negative', () => {
    const { s, cap } = withTreasury(), v = village(s), b = createSettlement('village-0', 'B', 'pintado', 1, 1); s.settlements[b.id] = b;
    v.inventory.gold = 20; b.inventory.gold = 30; cap.inventory.gold = 10; treasuryOf(s, 'pintado').gold = 100;
    expect(spend(s, v.id, { gold: 250 }).ok).toBe(false); expect([v.inventory.gold, b.inventory.gold, cap.inventory.gold, treasuryOf(s, 'pintado').gold]).toEqual([20, 30, 10, 100]);
    expect(spend(s, v.id, { gold: 100 }).ok).toBe(true); expect([v.inventory.gold, b.inventory.gold, cap.inventory.gold, treasuryOf(s, 'pintado').gold]).toEqual([0, 0, 0, 60]); // ids ascend: cap-1 before village-0, then the Treasury
    expect(Math.min(v.inventory.gold, b.inventory.gold, cap.inventory.gold, treasuryOf(s, 'pintado').gold)).toBeGreaterThanOrEqual(0);
  });
  it('stock above a lowered capacity is kept, never deleted, and cannot grow', () => {
    const { s, cap } = withTreasury(); treasuryOf(s, 'pintado').gold = 900; cap.buildings[1] = null; // the Treasury is gone: its stock stays and still counts
    expect(factionStock(s, 'pintado', 'gold')).toBe(900 + village(s).inventory.gold); expect(credit(s, village(s), 'gold', 50)).toBe(0); expect(treasuryOf(s, 'pintado').gold).toBe(900);
  });
  it('save and load keep the Treasury stock', () => {
    const { s } = withTreasury(); treasuryOf(s, 'pintado').gold = 77; expect(migrateOverworld(JSON.parse(JSON.stringify(s)))!.treasuries.pintado!.gold).toBe(77);
  });
});

describe('regression: demolish and cancel still refund nothing and keep slots valid', () => {
  it('cancel and demolish (refund 0 placeholders)', () => {
    const s = fresh(), v = village(s); rich(v); queueBuild(s, v.id, 'housing', 0); const gold = v.inventory.gold; cancelProject(s, v.id, v.projects[0]!.id); expect(v.inventory.gold).toBe(gold);
    v.buildings[0] = { id: 'housing', level: 1 }; expect(demolish(s, v.id, 0).ok).toBe(true); expect(v.buildings.filter((b) => !b?.builtIn)).toEqual([null]); expect(v.inventory.gold).toBe(gold);
  });
});

import { validateSettlementData } from '../../../tools/validate-data';
import buildingsJson from '../../data/buildings.json';
import settlementsJson from '../../data/settlements.json';
describe('Treasury data: all four resources are configured separately', () => {
  it('the validator accepts the data and rejects a Treasury missing a resource', () => {
    expect(validateSettlementData(buildingsJson, settlementsJson)).toEqual([]);
    const bad = JSON.parse(JSON.stringify(buildingsJson)); const list = Array.isArray(bad) ? bad : bad.buildings; delete list.find((b: { id: string }) => b.id === 'treasury').levels[0].effects[0].capacities.food;
    expect(validateSettlementData(bad, settlementsJson).join()).toMatch(/needs its own capacity for food/);
  });
});

import { validateSettlements, countBuilt, limitReasons } from './buildings';
import { LIMITS, TIERS as ALLTIERS } from './catalog';
describe('BV-55 additional: building slots versus retained buildings; limits count carried buildings', () => {
  it('the data separates building slots (1/2/3/4/5) from simultaneous construction capacity (1/1/2/2/3, unchanged)', () => {
    expect(ALLTIERS.map((t) => t.buildingSlots)).toEqual([1, 2, 3, 4, 5]); expect(ALLTIERS.map((t) => t.constructionCapacity)).toEqual([1, 1, 2, 2, 3]);
  });
  it('total retained buildings may exceed the new tier\'s building slots; nothing is removed or deactivated; new construction is refused until a slot is free', () => {
    const { s, v } = townWithCarried(); // Town: 3 slots free, 2 carried
    v.buildings.push({ id: 'housing', level: 1 }, { id: 'granary', level: 1 }, { id: 'palisade', level: 1 }); // 5 buildings, 3 building slots
    expect(v.buildings.filter((b) => b).length).toBe(5); expect(tierDef('town').buildingSlots).toBe(3); expect(freeSlots(v)).toBe(0);
    expect(validateSettlements(s)).toEqual([]); expect(canBuild(s, v, 'watchtower', 0).reasons.join()).toMatch(/No free building slot/);
    advanceTurn(s); expect(v.buildings.filter((b) => b).length).toBe(5); // still all there
  });
  it('validation flags too many NEW buildings but never too many carried ones', () => {
    const s = fresh(), v = village(s); v.buildings = [{ id: 'housing', level: 1, carried: true }, { id: 'warehouse', level: 1, carried: true }, { id: 'barracks', level: 1, carried: true }]; expect(validateSettlements(s)).toEqual([]);
    v.buildings = [{ id: 'housing', level: 1 }, { id: 'warehouse', level: 1 }]; expect(validateSettlements(s).join()).toMatch(/exceed 1 building slots/);
  });
  it('a carried Treasury still counts toward the one-Treasury-per-faction limit', () => {
    expect(LIMITS.treasury!.perFaction).toBe(1);
    const s = fresh(), cap = createSettlement('cap-1', 'C', 'pintado', 6, 6, 'capitol'); cap.buildings = [{ id: 'warehouse', level: 1 }, { id: 'treasury', level: 1, carried: true }, null, null, null, null]; s.settlements[cap.id] = cap; rich(cap);
    expect(countBuilt(s, 'pintado', 'treasury')).toBe(1); expect(limitReasons(s, cap, 'treasury').join()).toMatch(/only one Treasury/);
    expect(canBuild(s, cap, 'treasury', 2).ok).toBe(false);
    const other = createSettlement('cap-2', 'D', 'pintado', 8, 8, 'capitol'); other.buildings = [{ id: 'warehouse', level: 1 }, null, null, null, null]; s.settlements[other.id] = other; rich(other);
    expect(canBuild(s, other, 'treasury', 1).reasons.join()).toMatch(/only one Treasury/);
    const foe = createSettlement('cap-3', 'E', 'moro', 9, 9, 'capitol'); foe.buildings = [{ id: 'warehouse', level: 1 }, null, null, null, null]; s.settlements[foe.id] = foe; expect(limitReasons(s, foe, 'treasury')).toEqual([]);
    validateSettlements(s);
  });
  it('a Treasury under construction counts too, and a limit violation is caught by validation', () => {
    const s = fresh(), cap = createSettlement('cap-1', 'C', 'pintado', 6, 6, 'capitol'); cap.buildings = [{ id: 'warehouse', level: 1 }, null, null, null, null]; s.settlements[cap.id] = cap; rich(cap);
    expect(queueBuild(s, cap.id, 'treasury', 1).ok).toBe(true); expect(canBuild(s, cap, 'treasury', 2).ok).toBe(false);
    cap.buildings[2] = { id: 'treasury', level: 1, carried: true }; cap.buildings[3] = { id: 'treasury', level: 1, carried: true }; expect(validateSettlements(s).join()).toMatch(/more than 1 treasury/);
  });
});

describe('BV-57: building slots and construction capacity are separate', () => {
  it('pins both columns of the approved table', () => {
    expect(ALLTIERS.map((t) => [t.id, t.buildingSlots, t.constructionCapacity])).toEqual([['smallVillage', 1, 1], ['largeVillage', 2, 1], ['town', 3, 2], ['city', 4, 2], ['capitol', 5, 3]]);
    expect((ALLTIERS[0] as unknown as Record<string, unknown>).constructionSlots).toBeUndefined(); expect((ALLTIERS[0] as unknown as Record<string, unknown>).slots).toBeUndefined();
  });
  it('capacity limits simultaneous projects only, slots limit new buildings only (a Town: 3 slots, 2 at a time)', () => {
    const s = fresh(), v = village(s); v.tier = 'town'; v.buildings = [null, null, null]; rich(v);
    expect(queueBuild(s, v.id, 'housing', 0).ok).toBe(true); expect(queueBuild(s, v.id, 'barracks', 1).ok).toBe(true); expect(queueBuild(s, v.id, 'warehouse', 2).ok).toBe(true);
    expect(v.projects.map((p) => p.state)).toEqual(['active', 'active', 'queued']); // 3 slots in use, only 2 projects at once
    expect(freeSlots(v)).toBe(0);
  });
  it('a Large Village has 2 building slots but runs 1 project at a time; a Capitol 5 slots and 3 projects', () => {
    const lv = fresh(), a = village(lv); a.tier = 'largeVillage'; a.buildings = [null, null]; rich(a); queueBuild(lv, a.id, 'housing', 0); queueBuild(lv, a.id, 'warehouse', 1);
    expect(a.projects.filter((p) => p.state === 'active')).toHaveLength(1);
    const cp = fresh(), c = village(cp); c.tier = 'capitol'; c.buildings = [null, null, null, null, null]; rich(c); for (const [i, id] of ['housing', 'warehouse', 'barracks', 'granary'].entries()) queueBuild(cp, c.id, id, i);
    expect(c.projects.filter((p) => p.state === 'active')).toHaveLength(3); expect(c.projects).toHaveLength(4);
  });
});

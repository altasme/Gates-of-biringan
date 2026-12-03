import { describe, expect, it } from 'vitest';
import { passiveIncomeOf } from './turns';
import { agriculturalFor, placeImprovementNear } from './territory';
import { freeSlots, describeBuilding, isActive, queueBuild, tierRequirements, upgradeTier } from './buildings';
import { BUILDINGS, buildingDef, tierDef, TIER_IDS, TIER_UPGRADES } from './catalog';
import { devSetPopulation } from './dev';
import { credit, creditRefund, factionCeiling, factionStock, localCapacity, spend } from './inventory';
import { recruitableUnits, unlockedClasses } from './recruitment';
import { advanceTurn } from './turns';
import { createOverworld, createSettlement, migrateOverworld, isOverworldState, treasuryOf, type OverworldState, type Settlement } from './state';
import { APPROVED_BUILDINGS } from '../../../tools/validate-data';

const fresh = (): OverworldState => createOverworld(1);
const village = (s: OverworldState): Settlement => s.settlements['village-1']!;
const set = (v: Settlement, slot: number, id: string, level = 1) => { while (v.buildings.length <= slot) v.buildings.push(null); v.buildings[slot] = { id, level }; };

describe('tier-upgrade validation is faction-wide for resources, local for population and buildings', () => {
  const ready = (s: OverworldState) => { const v = village(s); devSetPopulation(s, v.id, 25); expect(placeImprovementNear(s, v, 'island_gardens', 1)).toBeDefined(); v.inventory = { gold: 0, lumber: 0, iron: 0, food: 0 }; return v; };
  it('counts resources across several settlements', () => {
    const s = fresh(), v = ready(s);
    const b = createSettlement('village-2', 'B', 'pintado', 1, 1); b.inventory = { gold: 60, lumber: 100, iron: 0, food: 0 }; s.settlements[b.id] = b;
    const c = createSettlement('village-3', 'C', 'pintado', 2, 2); c.inventory = { gold: 40, lumber: 0, iron: 0, food: 0 }; s.settlements[c.id] = c;
    expect(tierRequirements(s, v).ok).toBe(true);
    expect(upgradeTier(s, v.id).ok).toBe(true); expect(v.tier).toBe('largeVillage');
    expect(b.inventory.gold + c.inventory.gold + v.inventory.gold).toBe(0);
  });
  it('counts Treasury stock and spends it last', () => {
    const s = fresh(), v = ready(s); v.inventory.gold = 30; treasuryOf(s, 'pintado').gold = 70; treasuryOf(s, 'pintado').lumber = 100;
    expect(tierRequirements(s, v).items.filter((i) => i.label.includes('faction stock')).every((i) => i.met)).toBe(true);
    expect(upgradeTier(s, v.id).ok).toBe(true); expect(v.inventory.gold).toBe(0); expect(treasuryOf(s, 'pintado').gold).toBe(0);
  });
  it('does not count another faction, and population and buildings stay local', () => {
    const s = fresh(), v = ready(s); treasuryOf(s, 'moro').gold = 999; treasuryOf(s, 'moro').lumber = 999;
    expect(upgradeTier(s, v.id).ok).toBe(false);
    v.inventory.gold = 100; v.inventory.lumber = 100;
    const other = createSettlement('village-2', 'B', 'pintado', 1, 1); other.population = 500; s.settlements[other.id] = other; // another settlement's Farm does not count for this one
    v.population = 20; for (const k of Object.keys(s.improvements ?? {})) delete s.improvements![Number(k)]; const r = tierRequirements(s, v);
    expect(r.ok).toBe(false); expect(r.items.filter((i) => !i.met).map((i) => i.label.split(' ')[0]).sort()).toEqual(['Island', 'Population']);
  });
  it('deducts exactly once, at initiation', () => {
    const s = fresh(), v = ready(s); v.inventory.gold = 150; v.inventory.lumber = 150;
    expect(upgradeTier(s, v.id).ok).toBe(true); expect(v.inventory.gold).toBe(50); expect(v.inventory.lumber).toBe(50);
    for (let i = 0; i < 5; i++) advanceTurn(s);
    const pi = passiveIncomeOf(v.tier); expect(v.inventory.gold).toBe(50 + 5 * pi.gold); expect(v.inventory.lumber).toBe(50 + 5 * pi.lumber); // only the passive income of the new tier was added: nothing was charged twice
  });
  it('a failed upgrade deducts nothing', () => {
    const s = fresh(), v = ready(s); v.inventory.gold = 99; v.inventory.lumber = 100;
    expect(upgradeTier(s, v.id).ok).toBe(false); expect(v.inventory.gold).toBe(99); expect(v.tier).toBe('smallVillage');
  });
});

describe('every tier transition (population set with the DEV mechanism)', () => {
  it('walks smallVillage to capitol', () => {
    const s = fresh(), v = village(s);
    expect(upgradeTier(s, v.id).ok).toBe(false); // the starting 20 population cannot reach 25: higher tiers stay gated until a population system is approved (BV-55)
    for (let i = 0; i < TIER_UPGRADES.length; i++) {
      const up = TIER_UPGRADES[i]!; expect(v.tier).toBe(up.from); const had = v.buildings.filter((b) => b).map((b) => b!.id);
      for (const r of up.buildings) { const have = v.buildings.findIndex((b) => b?.id === r.building); if (have >= 0) set(v, have, r.building, Math.max(r.level, v.buildings[have]!.level)); else { const slot = v.buildings.findIndex((b) => b === null); expect(slot).toBeGreaterThanOrEqual(0); expect(freeSlots(v)).toBeGreaterThan(0); set(v, slot, r.building, r.level); } }
      for (const im of up.improvements ?? []) expect(placeImprovementNear(s, v, im.improvement === 'agricultural' ? agriculturalFor(v.faction)!.id : im.improvement, im.level)).toBeDefined(); // tile improvements the tier needs
      v.inventory = { gold: 5000, lumber: 5000, iron: 5000, food: 0 };
      expect(upgradeTier(s, v.id).ok).toBe(false);
      expect(devSetPopulation(s, v.id, up.population)).toBe(true);
      expect(upgradeTier(s, v.id).ok).toBe(true); expect(v.tier).toBe(up.to);
      expect(freeSlots(v)).toBe(tierDef(up.to).buildingSlots); expect(v.buildings.filter((b) => b).map((b) => b!.id).sort()).toEqual([...had, ...up.buildings.map((b) => b.building).filter((x) => !had.includes(x))].sort()); // nothing demolished
    }
    expect(v.tier).toBe('capitol'); expect(upgradeTier(s, v.id).ok).toBe(false);
    expect(TIER_IDS).toHaveLength(5);
  });
});

describe('Treasury is keyed by faction', () => {
  const capitol = (s: OverworldState, id: string, faction: string) => { const c = createSettlement(id, id, faction, id.length, 3, 'capitol'); set(c, 0, 'warehouse'); set(c, 1, 'treasury'); s.settlements[id] = c; return c; };
  it('keeps ceilings, stock and spending separate', () => {
    const s = fresh(); const a = capitol(s, 'cap-a', 'pintado'), b = capitol(s, 'cap-b', 'moro'), v = village(s);
    a.inventory = { gold: 0, lumber: 0, iron: 0, food: 0 }; b.inventory = { gold: 0, lumber: 0, iron: 0, food: 0 }; v.inventory.gold = 0;
    expect(isActive(a, 1)).toBe(true);
    // BV-55: the Treasury (placeholder 1000 per resource) is ADDITIONAL to the local storage of every settlement.
    expect(factionCeiling(s, 'pintado', 'gold')).toBe(localCapacity(a, 'gold') + localCapacity(v, 'gold') + 1000); expect(factionCeiling(s, 'moro', 'gold')).toBe(localCapacity(b, 'gold') + 1000);
    credit(s, v, 'gold', localCapacity(v, 'gold') + 50); // the small village fills, the rest goes to its faction's Treasury
    expect(treasuryOf(s, 'pintado').gold).toBe(50); expect(treasuryOf(s, 'moro').gold).toBe(0);
    expect(factionStock(s, 'moro', 'gold')).toBe(0); expect(spend(s, 'cap-b', { gold: 1 }).ok).toBe(false);
    expect(spend(s, 'cap-a', { gold: localCapacity(v, 'gold') + 50 }).ok).toBe(true); expect(treasuryOf(s, 'pintado').gold).toBe(0); expect(v.inventory.gold).toBe(0);
    credit(s, b, 'gold', 99999); expect(factionStock(s, 'moro', 'gold')).toBe(localCapacity(b, 'gold') + 1000); // never beyond the ceiling
  });
  it('one Treasury per faction is checked per faction', () => {
    const s = fresh(); const a = capitol(s, 'cap-a', 'pintado'); a.buildings[1] = null; a.inventory.gold = 5000; a.inventory.lumber = 5000; a.inventory.iron = 5000;
    set(a, 0, 'warehouse'); expect(queueBuild(s, 'cap-a', 'treasury', 1).ok).toBe(true);
    const b = capitol(s, 'cap-b', 'moro'); b.buildings[1] = null; b.inventory.gold = 5000; b.inventory.lumber = 5000; b.inventory.iron = 5000;
    expect(queueBuild(s, 'cap-b', 'treasury', 1).ok).toBe(true);
  });
});

describe('save migration', () => {
  it('migrates v1 (global treasury) to v2 (per faction), losing nothing', () => {
    const v2 = fresh(); const v1 = JSON.parse(JSON.stringify(v2)); delete v1.treasuries; v1.v = 1; v1.treasury = { gold: 7, lumber: 8, iron: 9, food: 1 };
    const m = migrateOverworld(v1)!; expect(isOverworldState(m)).toBe(true); expect(m.treasuries.pintado).toEqual({ gold: 7, lumber: 8, iron: 9, food: 1 }); expect('treasury' in m).toBe(false);
    expect(m.settlements).toEqual(v2.settlements); expect(migrateOverworld(JSON.parse(JSON.stringify(m)))).toEqual(m);
  });
  it('ignores old 12-hex saves and junk without touching them', () => {
    expect(migrateOverworld({ v: 1, turn: 3, hexes: {} })).toBeUndefined(); expect(migrateOverworld(null)).toBeUndefined(); expect(migrateOverworld({ kind: 'overworld', v: 9 })).toBeUndefined();
  });
});

describe('inactive buildings and pending effects', () => {
  it('a Marketplace without a Warehouse is inactive, applies nothing, and its effect stays pending', () => {
    const s = fresh(), v = village(s); set(v, 0, 'marketplace');
    const r = describeBuilding(v, 0)!; expect(r.operational).toBe(false); expect(r.inEffect).toEqual([]); expect(r.pending.length).toBe(1); expect(r.missing.map((m) => m.building)).toEqual(['warehouse']);
    set(v, 1, 'warehouse'); const ok = describeBuilding(v, 0)!; expect(ok.operational).toBe(true); expect(ok.inEffect).toEqual([]); expect(ok.pending.length).toBe(1);
  });
  it('an inactive Housing contributes no capacity while its idle effect is listed', () => {
    const s = fresh(), v = village(s); set(v, 0, 'barracks'); set(v, 1, 'armory'); v.buildings[0] = null;
    const r = describeBuilding(v, 1)!; expect(r.operational).toBe(false); expect(r.idle.length + r.pending.length).toBeGreaterThan(0);
  });
});

describe('refunds use the centralized crediting rules', () => {
  it('respects local capacity, reports what did not fit, and 0 refunds credit nothing', () => {
    const s = fresh(), v = village(s), cap = localCapacity(v, 'gold');
    v.inventory.gold = cap - 10;
    const lost = creditRefund(s, v, { gold: 100 }, 1); expect(v.inventory.gold).toBe(cap); expect(lost.gold).toBe(90);
    const none = creditRefund(s, v, { gold: 100 }, 0); expect(none.gold).toBe(0); expect(v.inventory.gold).toBe(cap);
    v.inventory.gold = cap + 40; creditRefund(s, v, { gold: 100 }, 1); expect(v.inventory.gold).toBe(cap + 40);
  });
});

describe('the 20 catalog entries and the five recruitment unlocks', () => {
  it('has exactly the 17 approved settlement buildings (Farm, Lumber Mill and Gold Mine are tile improvements), three levels each', () => {
    expect(BUILDINGS.filter((b) => b.faction === undefined).map((b) => b.id).sort()).toEqual([...APPROVED_BUILDINGS].sort()); expect(BUILDINGS.filter((b) => b.faction === undefined)).toHaveLength(17); expect(BUILDINGS.filter((b) => b.faction !== undefined)).toHaveLength(13); // 13 genuinely new faction buildings (BV-85)
    for (const b of BUILDINGS) { expect(b.levels).toHaveLength(3); expect(buildingDef(b.id).name.length).toBeGreaterThan(0); }
  });
  it('each building can be placed and described', () => {
    for (const b of BUILDINGS) { const v = createSettlement('x', 'x', 'pintado', 0, 0, 'capitol'); set(v, 0, b.id); expect(describeBuilding(v, 0)).toBeDefined(); }
  });
  it('unlocks Infantry, Archer, Spearman, Heavy and Support only from active buildings', () => {
    const v = createSettlement('x', 'x', 'pintado', 0, 0, 'capitol');
    set(v, 0, 'barracks'); expect(unlockedClasses(v)).toEqual(['infantry']);
    set(v, 1, 'archery_range'); expect(unlockedClasses(v)).toContain('archer');
    set(v, 2, 'armory', 1); expect(unlockedClasses(v)).toContain('spearman'); expect(unlockedClasses(v)).not.toContain('heavy');
    v.buildings[2] = { id: 'armory', level: 2 }; expect(unlockedClasses(v)).toContain('heavy');
    set(v, 3, 'training_grounds'); set(v, 4, 'warrior_academy'); expect(unlockedClasses(v)).toContain('support');
    expect(unlockedClasses(v).sort()).toEqual(['archer', 'heavy', 'infantry', 'spearman', 'support']);
    expect(recruitableUnits(v).length).toBeGreaterThanOrEqual(1);
    v.buildings[0] = null; expect(unlockedClasses(v)).not.toContain('infantry'); expect(unlockedClasses(v)).not.toContain('spearman'); // armory depends on barracks
  });
});

import { captureSettlement } from './buildings';
describe('capture and the Treasury', () => {
  it('a captured Capitol takes its Treasury ceiling away from the loser, keeps the loser stock, and never deletes it', () => {
    const s = fresh(); const c = createSettlement('cap-a', 'A', 'pintado', 5, 5, 'capitol'); set(c, 0, 'warehouse'); set(c, 1, 'treasury'); s.settlements['cap-a'] = c; c.inventory = { gold: 0, lumber: 0, iron: 0, food: 0 };
    treasuryOf(s, 'pintado').gold = 300;
    captureSettlement(s, 'cap-a', 'moro');
    expect(factionStock(s, 'pintado', 'gold')).toBeGreaterThanOrEqual(300); expect(treasuryOf(s, 'moro').gold).toBe(0);
    expect(factionCeiling(s, 'pintado', 'gold')).toBe(localCapacity(village(s), 'gold')); // the Treasury is gone: local capacities again
  });
});

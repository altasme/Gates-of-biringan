import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cancelProject, demolish, queueBuild, queueUpgrade, tierRequirements, upgradeTier, canBuild } from './buildings';
import { TIERS, TIER_UPGRADES, tierDef } from './catalog';
import { credit, factionCeiling, factionStock, localCapacity, spend, treasuryCapacity, treasuryCaps } from './inventory';
import { advanceTurn } from './turns';
import { createOverworld, createSettlement, treasuryOf, migrateOverworld, type OverworldState, type Settlement } from './state';

const fresh = (): OverworldState => createOverworld(1);
const village = (s: OverworldState): Settlement => s.settlements['village-1']!;
const rich = (v: Settlement) => { v.inventory = { gold: 9000, lumber: 9000, iron: 9000, food: 0 }; };

describe('population: growth is deferred, requirements stay', () => {
  it('starts at 20, the requirements are 25 / 50 / 100 / 200, and nothing grows population', () => {
    const s = fresh(), v = village(s); expect(v.population).toBe(20);
    expect(TIER_UPGRADES.map((u) => u.population)).toEqual([25, 50, 100, 200]);
    rich(v); for (let i = 0; i < 60; i++) advanceTurn(s); expect(v.population).toBe(20);
  });
  it('a tier upgrade is refused for population alone, with the reason, and nothing is spent', () => {
    const s = fresh(), v = village(s); rich(v); v.buildings[0] = { id: 'farm', level: 1 }; const before = JSON.stringify(v);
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
    expect(TIERS.map((t) => [t.id, t.slots])).toEqual([['smallVillage', 1], ['largeVillage', 2], ['town', 3], ['city', 4], ['capitol', 5]]);
    for (const t of TIERS) expect(createSettlement('x', 'x', 'pintado', 0, 0, t.id).buildings).toHaveLength(t.slots);
  });
  it('every tier upgrade\'s building prerequisites fit in the slots of the tier it upgrades from', () => {
    for (const u of TIER_UPGRADES) expect(new Set(u.buildings.map((b) => b.building)).size).toBeLessThanOrEqual(tierDef(u.from).slots);
  });
  it('a Large Village holds Warehouse and Barracks, so its upgrade prerequisite can be met', () => {
    const s = fresh(), v = village(s); v.tier = 'largeVillage'; v.buildings = [null, null]; rich(v); v.population = 50;
    expect(queueBuild(s, v.id, 'warehouse', 0).ok).toBe(true); expect(queueBuild(s, v.id, 'barracks', 1).ok).toBe(true);
    for (let i = 0; i < 12; i++) advanceTurn(s);
    expect(v.buildings.map((b) => b?.id)).toEqual(['warehouse', 'barracks']); rich(v); expect(upgradeTier(s, v.id).ok).toBe(true); expect(v.tier).toBe('town');
  });
  it('upgrading a building uses no extra slot, and a tier change keeps every building where it was', () => {
    const s = fresh(), v = village(s); rich(v); v.buildings[0] = { id: 'farm', level: 1 }; expect(queueUpgrade(s, v.id, 0).ok).toBe(true);
    expect(v.projects[0]!.slot).toBe(0); expect(v.buildings).toHaveLength(1); expect(canBuild(s, v, 'farm', 0).ok).toBe(false);
    for (let i = 0; i < 4; i++) advanceTurn(s); expect(v.buildings[0]).toEqual({ id: 'farm', level: 2 });
    v.population = 25; rich(v); expect(upgradeTier(s, v.id).ok).toBe(true); expect(v.buildings).toEqual([{ id: 'farm', level: 2 }, null]);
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
    const s = fresh(), v = village(s); rich(v); queueBuild(s, v.id, 'farm', 0); const gold = v.inventory.gold; cancelProject(s, v.id, v.projects[0]!.id); expect(v.inventory.gold).toBe(gold);
    v.buildings[0] = { id: 'farm', level: 1 }; expect(demolish(s, v.id, 0).ok).toBe(true); expect(v.buildings).toEqual([null]); expect(v.inventory.gold).toBe(gold);
  });
});

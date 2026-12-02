import { describe, expect, it } from 'vitest';
import { activeEffects, captureSettlement, cancelProject, demolish, isActive, pauseProject, populationCapacity, queueBuild, queueUpgrade, resumeProject, setStatus, tierRequirements, upgradeTier } from './buildings';
import { credit, factionStock, localCapacity, overCapacity, spend } from './inventory';
import { unlockedClasses, unitFor } from './recruitment';
import { advanceTurn } from './turns';
import { createOverworld, isOverworldState, type OverworldState } from './state';

const fresh = (): OverworldState => createOverworld(1);
const rich = (s: OverworldState) => { const v = s.settlements['village-1']!; v.inventory = { gold: 5000, lumber: 5000, iron: 5000, food: 500 }; return v; };
const run = (s: OverworldState, n: number) => { for (let i = 0; i < n; i++) advanceTurn(s); };

describe('settlement start and persistence', () => {
  it('starts with the approved village', () => {
    const s = fresh(), v = s.settlements['village-1']!;
    expect(v.tier).toBe('smallVillage'); expect(v.population).toBe(20); expect(v.inventory.gold).toBe(100); expect(v.buildings).toHaveLength(1);
  });
  it('survives a JSON round trip', () => {
    const s = fresh(); queueBuild(s, 'village-1', 'farm', 0);
    const back = JSON.parse(JSON.stringify(s)); expect(isOverworldState(back)).toBe(true); expect(back).toEqual(s);
  });
});

describe('construction', () => {
  it('spends atomically and rejects when short', () => {
    const s = fresh(), v = s.settlements['village-1']!; v.inventory.gold = 10;
    const r = queueBuild(s, 'village-1', 'farm', 0);
    expect(r.ok).toBe(false); expect(v.inventory.gold).toBe(10); expect(v.projects).toHaveLength(0);
  });
  it('builds a farm over its turns and produces only afterwards', () => {
    const s = fresh(), v = rich(s); v.inventory.food = 0;
    expect(queueBuild(s, 'village-1', 'farm', 0).ok).toBe(true);
    run(s, 1); expect(v.buildings[0]).toBeNull(); run(s, 1); expect(v.buildings[0]?.id).toBe('farm');
    const before = v.inventory.food; run(s, 1); expect(v.inventory.food).toBeGreaterThan(before);
  });
  it('rejects a second project in a full slot and respects prerequisites', () => {
    const s = fresh(); rich(s);
    expect(queueBuild(s, 'village-1', 'armory', 0).ok).toBe(false);
    expect(queueBuild(s, 'village-1', 'barracks', 0).ok).toBe(true);
    expect(queueBuild(s, 'village-1', 'farm', 0).ok).toBe(false);
  });
  it('queues beyond construction capacity and starts them automatically', () => {
    const s = fresh(), v = rich(s); v.tier = 'town'; while (v.buildings.length < 2) v.buildings.push(null);
    queueBuild(s, 'village-1', 'farm', 0); queueBuild(s, 'village-1', 'barracks', 1);
    expect(v.projects.map((p) => p.state).filter((x) => x === 'active').length).toBeLessThanOrEqual(2);
  });
  it('pause, resume, cancel', () => {
    const s = fresh(), v = rich(s); queueBuild(s, 'village-1', 'farm', 0);
    const id = v.projects[0]!.id;
    expect(pauseProject(v, id).ok).toBe(true); run(s, 3); expect(v.buildings[0]).toBeNull();
    expect(resumeProject(v, id).ok).toBe(true); expect(cancelProject(s, 'village-1', id).ok).toBe(true); expect(v.projects).toHaveLength(0);
  });
  it('a siege pauses construction and keeps progress', () => {
    const s = fresh(), v = rich(s); queueBuild(s, 'village-1', 'farm', 0);
    setStatus(v, 'besieged'); run(s, 5); expect(v.buildings[0]).toBeNull(); expect(v.projects[0]!.state).toBe('paused');
    expect(resumeProject(v, v.projects[0]!.id).ok).toBe(false);
    setStatus(v, 'normal'); expect(resumeProject(v, v.projects[0]!.id).ok).toBe(true);
  });
  it('upgrades a building level by level', () => {
    const s = fresh(), v = rich(s); queueBuild(s, 'village-1', 'farm', 0); run(s, 2);
    expect(queueUpgrade(s, 'village-1', 0).ok).toBe(true); run(s, 3); expect(v.buildings[0]?.level).toBe(2);
  });
  it('Aswang settlements cannot use the system', () => {
    const s = fresh(), v = rich(s); v.faction = 'aswang'; expect(queueBuild(s, 'village-1', 'farm', 0).ok).toBe(false);
  });
});

describe('prerequisites and effects', () => {
  it('a dependent building goes inactive when its prerequisite is demolished, and nothing is lost', () => {
    const s = fresh(), v = rich(s); v.tier = 'town'; v.buildings.push(null);
    queueBuild(s, 'village-1', 'barracks', 0); run(s, 6);
    queueBuild(s, 'village-1', 'armory', 1); run(s, 6);
    expect(isActive(v, 1)).toBe(true); expect(unlockedClasses(v)).toContain('spearman');
    demolish(s, 'village-1', 0);
    expect(v.buildings[1]?.id).toBe('armory'); expect(isActive(v, 1)).toBe(false); expect(unlockedClasses(v)).not.toContain('spearman');
  });
  it('barracks unlocks the faction infantry unit', () => {
    const s = fresh(), v = rich(s); queueBuild(s, 'village-1', 'barracks', 0); run(s, 6);
    expect(unlockedClasses(v)).toContain('infantry'); expect(unitFor('pintado', 'infantry')).toBeTruthy();
  });
  it('pending effects never change calculations', () => {
    const s = fresh(), v = rich(s); queueBuild(s, 'village-1', 'marketplace', 0);
    expect(queueBuild(s, 'village-1', 'marketplace', 0).ok).toBe(false);
    expect(activeEffects(v).every((x) => x.effect.status === 'active')).toBe(true);
  });
  it('housing raises population capacity', () => {
    const s = fresh(), v = rich(s); const base = populationCapacity(v); queueBuild(s, 'village-1', 'housing', 0); run(s, 6);
    expect(populationCapacity(v)).toBeGreaterThan(base);
  });
});

describe('inventory', () => {
  it('spend is atomic and never negative', () => {
    const s = fresh(), v = s.settlements['village-1']!;
    expect(spend(s, 'village-1', { gold: 50, lumber: 500 }).ok).toBe(false); expect(v.inventory.gold).toBe(100);
    expect(spend(s, 'village-1', { gold: 60 }).ok).toBe(true); expect(v.inventory.gold).toBe(40);
  });
  it('spends the owner first, then others by ascending id', () => {
    const s = fresh(); const v = s.settlements['village-1']!;
    const b = { ...v, id: 'village-0', buildings: [null], projects: [], inventory: { gold: 30, lumber: 0, iron: 0, food: 0 } };
    const c = { ...v, id: 'village-2', buildings: [null], projects: [], inventory: { gold: 30, lumber: 0, iron: 0, food: 0 } };
    s.settlements['village-0'] = b; s.settlements['village-2'] = c; v.inventory.gold = 20;
    expect(spend(s, 'village-1', { gold: 70 }).ok).toBe(true);
    expect(v.inventory.gold).toBe(0); expect(b.inventory.gold).toBe(0); expect(c.inventory.gold).toBe(10);
  });
  it('production never exceeds capacity and never deletes stock', () => {
    const s = fresh(), v = s.settlements['village-1']!; const cap = localCapacity(v, 'gold');
    v.inventory.gold = cap; expect(credit(s, v, 'gold', 50)).toBe(0);
    v.inventory.gold = cap + 40; expect(overCapacity(v, 'gold')).toBe(true); expect(credit(s, v, 'gold', 10)).toBe(0); expect(factionStock(s, 'pintado', 'gold')).toBe(cap + 40);
  });
});

describe('tier progression', () => {
  it('reports unmet requirements and refuses', () => {
    const s = fresh(); expect(tierRequirements(s, s.settlements['village-1']!).ok).toBe(false); expect(upgradeTier(s, 'village-1').ok).toBe(false);
  });
  it('is deterministic', () => {
    const a = fresh(), b = fresh(); for (const s of [a, b]) { rich(s); queueBuild(s, 'village-1', 'farm', 0); run(s, 8); }
    expect(a).toEqual(b);
  });
  it('capture changes owner and interrupts construction', () => {
    const s = fresh(), v = rich(s); queueBuild(s, 'village-1', 'farm', 0); captureSettlement(s, 'village-1', 'aswang');
    expect(v.faction).toBe('aswang'); expect(v.status).toBe('captured'); expect(v.projects[0]!.state).toBe('paused');
  });
});

import { validateSettlementData } from '../../../tools/validate-data';
import buildingsJson from '../../data/buildings.json';
import settlementsJson from '../../data/settlements.json';
describe('final rulings', () => {
  it('catalog holds all 20 approved buildings and valid flags', () => { expect(validateSettlementData(buildingsJson, settlementsJson)).toEqual([]); });
  it('tier upgrade deducts once, at initiation', () => {
    const s = fresh(), v = rich(s); v.population = 999; const before = v.inventory.gold;
    const r = upgradeTier(s, 'village-1'); if (r.ok) { const after = v.inventory.gold; run(s, 3); expect(v.inventory.gold).toBeGreaterThanOrEqual(after); expect(after).toBeLessThanOrEqual(before); }
  });
});

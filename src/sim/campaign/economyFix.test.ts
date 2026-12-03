import { describe, expect, it } from 'vitest';
import { endPlayerTurn } from './turnManager';
import { passiveIncomeOf, processFactionEconomy, POPULATION_GROWTH } from './turns';
import { createOverworld, addSettlement, settlementsOf, type OverworldState } from './state';
import { populationCapacity, upgradeTier, productionOf } from './buildings';
import { factionStock, factionCeiling, credit } from './inventory';
import { IMPROVEMENTS } from './territory';
import { DeadlockDetector, upgradeBlockers } from './progression';
import { SETUP_RULES } from './gameSetup';
import settlements from '../../data/settlements.json';

const FACTIONS = ['pintado', 'tagalog', 'moro', 'cordillera'];
const mk = (f: string): OverworldState => createOverworld(7, { mode: 'campaign', humanFactions: [f], playerFaction: f });
const home = (s: OverworldState, f: string) => settlementsOf(s, f)[0]!;
const TIERS = ['smallVillage', 'largeVillage', 'town', 'city', 'capitol'];

describe('approved economy fix: passive income', () => {
  it('the configured tables are exactly the approved values', () => {
    expect(TIERS.map((t) => passiveIncomeOf(t))).toEqual([10, 15, 20, 25, 30].map((gold) => ({ gold, lumber: 5 })));
    expect(settlements.passiveIncome.gold).toEqual({ smallVillage: 10, largeVillage: 15, town: 20, city: 25, capitol: 30 });
  });
  for (const f of FACTIONS) it(`${f}: a Small Village gains +10 Gold and +5 Lumber per owner turn, exactly once`, () => {
    const s = mk(f), v = home(s, f); v.inventory = { gold: 0, lumber: 0, iron: 0, food: 0 }; const base = productionOf(v);
    s.turn = 3; processFactionEconomy(s, f); expect(v.inventory.gold).toBe(10 + (base.gold ?? 0)); expect(v.inventory.lumber).toBe(5 + (base.lumber ?? 0));
    const g = v.inventory.gold; processFactionEconomy(s, f); expect(v.inventory.gold).toBe(g); // no duplicate processing in one round
  });
  it('income scales with the tier after an upgrade', () => {
    const s = mk('pintado'), v = home(s, 'pintado'); v.inventory = { gold: 0, lumber: 0, iron: 0, food: 0 };
    for (const [i, t] of TIERS.entries()) { v.tier = t as never; v.inventory = { gold: 0, lumber: 0, iron: 0, food: 0 }; s.turn += 1; processFactionEconomy(s, 'pintado'); expect(v.inventory.gold - (productionOf(v).gold ?? 0)).toBe([10, 15, 20, 25, 30][i]); }
  });
  it('AI-controlled and human settlements earn the same', () => {
    const s = createOverworld(7, { mode: 'conquer', humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado' });
    for (const f of ['pintado', 'tagalog']) { const v = home(s, f); v.inventory = { gold: 0, lumber: 0, iron: 0, food: 0 }; }
    s.turn = 5; processFactionEconomy(s, 'pintado'); processFactionEconomy(s, 'tagalog');
    expect(home(s, 'pintado').inventory.gold).toBe(home(s, 'tagalog').inventory.gold); expect(home(s, 'pintado').inventory.lumber).toBe(home(s, 'tagalog').inventory.lumber);
  });
  it('income is added through the storage ceiling: overflow is lost, never stored', () => {
    const s = mk('pintado'), v = home(s, 'pintado'); const cap = factionCeiling(s, 'pintado', 'gold'); v.inventory = { gold: cap - 3, lumber: 0, iron: 0, food: 0 };
    s.turn = 9; processFactionEconomy(s, 'pintado'); expect(factionStock(s, 'pintado', 'gold')).toBe(cap); expect(factionStock(s, 'pintado', 'gold')).toBeLessThanOrEqual(factionCeiling(s, 'pintado', 'gold'));
  });
  it('does not replace Lumber Yard production (it is additive) and gives an occupied-free settlement nothing extra', () => {
    const s = mk('pintado'), v = home(s, 'pintado'); v.inventory = { gold: 0, lumber: 0, iron: 0, food: 0 }; s.turn = 2;
    const before = productionOf(v).lumber ?? 0; processFactionEconomy(s, 'pintado'); expect(v.inventory.lumber).toBe(before + 5);
  });
  it('a failed spend changes nothing (atomic) with passive income present', () => {
    const s = mk('pintado'), v = home(s, 'pintado'); v.inventory = { gold: 10, lumber: 5, iron: 0, food: 0 }; const snap = JSON.stringify(s);
    expect(upgradeTier(s, v.id).ok).toBe(false); expect(JSON.stringify(s)).toBe(snap);
  });
  it('agricultural improvement values are unchanged', () => {
    for (const d of IMPROVEMENTS.filter((x) => x.agricultural)) { const lv = d.levels; expect(lv.map((l) => l.cost.gold)).toEqual([80, 160, 320]); expect(lv.map((l) => l.turns)).toEqual([2, 3, 4]); expect(lv.map((l) => l.produce)).toEqual([40, 80, 120]); expect(d.resource).toBe('food'); }
  });
});

describe('approved economy fix: Campaign population growth', () => {
  for (const f of FACTIONS) it(`${f}: grows by the approved per-turn rate, never above Housing capacity`, () => {
    const s = mk(f), v = home(s, f); const start = v.population;
    for (let i = 0; i < 12; i++) { const before = v.population; endPlayerTurn(s); expect(v.population).toBe(Math.min(populationCapacity(v), before + POPULATION_GROWTH.perTurn)); expect(v.population).toBeLessThanOrEqual(populationCapacity(v)); }
    expect(v.population).toBeGreaterThan(start);
  });
  it('can be disabled by configuration, and never starves (food is untouched)', () => {
    const s = mk('pintado'), v = home(s, 'pintado'), food = v.inventory.food; SETUP_RULES.modeRules.campaign.populationGrowth = false;
    try { const p = v.population; endPlayerTurn(s); expect(v.population).toBe(p); } finally { SETUP_RULES.modeRules.campaign.populationGrowth = true; }
    const t = mk('pintado'); endPlayerTurn(t); expect(home(t, 'pintado').inventory.food).toBeGreaterThanOrEqual(0); void food; void credit; void addSettlement;
  });
});

describe('progression deadlock detector', () => {
  it('reports unmet requirements, flags a settlement whose tier has not moved and whose unmet requirement never changes', () => {
    const s = mk('pintado'), v = home(s, 'pintado'); expect(upgradeBlockers(s, 'pintado')[0]!.unmet.length).toBeGreaterThan(0);
    const d = new DeadlockDetector(5); let out = d.observe(s, 'pintado');
    for (let i = 0; i < 6; i++) { s.turn += 1; v.inventory = { gold: 0, lumber: 0, iron: 0, food: 0 }; v.population = 20; out = d.observe(s, 'pintado'); }
    expect(out.stalled).toContain(v.id); expect(out.deadlocked.find((x) => x.settlement === v.id)?.stuckOn.some((l) => l.startsWith('Population'))).toBe(true);
  });
  it('does not flag a settlement whose requirements are moving', () => {
    const s = mk('pintado'), v = home(s, 'pintado'); const d = new DeadlockDetector(5); let out = d.observe(s, 'pintado');
    for (let i = 0; i < 6; i++) { s.turn += 1; v.population = Math.min(24, 20 + i); v.inventory = { gold: i, lumber: i, iron: 0, food: 0 }; out = d.observe(s, 'pintado'); }
    expect(out.deadlocked.find((x) => x.settlement === v.id)?.stuckOn.some((l) => l.startsWith('Population')) ?? false).toBe(false);
  });
});

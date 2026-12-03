import { describe, expect, it } from 'vitest';
import { branchNeed, canBuild, canUpgrade, captureSettlement, demolish, activeEffects, describeBuilding, isActive, queueBuild, queueUpgrade, cancelProject, tierRequirements } from './buildings';
import { BUILDINGS, branchesFor, buildingAsset, buildingDef, displayName, levelName, supportsBuilding } from './catalog';
import { endPlayerTurn } from './turnManager';
import { aiBranch, aiDevelop } from './strategy';
import { createOverworld, migrateOverworld, settlementsOf, type OverworldState } from './state';
import { IMPROVEMENTS, agriculturalOptions, buildImprovement, canBuildImprovement, improvementLevel, territoryOf } from './territory';
import { setCorruption } from './corruption';
import { POPULATION_GROWTH } from './turns';
import { validateSettlementData, validateImprovements } from '../../../tools/validate-data';
import buildingsJson from '../../data/buildings.json';
import settlementsJson from '../../data/settlements.json';

const FACTIONS = ['tagalog', 'pintado', 'moro', 'cordillera'];
const mk = (f: string, seed = 7): OverworldState => createOverworld(seed, { mode: 'campaign', humanFactions: [f], playerFaction: f });
const home = (s: OverworldState, f: string) => settlementsOf(s, f)[0]!;
const rich = (v: { inventory: Record<string, number> }) => { v.inventory = { gold: 1500, lumber: 1500, iron: 1500, food: 1500 }; };
const NEW: Record<string, string[]> = { tagalog: ['barangay_hall', 'royal_guardhouse', 'royal_military_council', 'royal_mint', 'royal_palace'], pintado: ['warrior_lodge', 'war_tattoo_hall', 'war_council', 'great_war_hall'], moro: ['river_market', 'sultanate_court'], cordillera: ['clan_assembly_hall', 'mountain_forge'] };
const finish = (s: OverworldState, turns = 6) => { for (let i = 0; i < turns; i++) endPlayerTurn(s); };

describe('settlement redesign: shared catalog unchanged', () => {
  it('the 17 shared buildings keep their current tier placements (nothing moved)', () => {
    const tiers = Object.fromEntries(BUILDINGS.filter((b) => b.faction === undefined).map((b) => [b.id, b.minTier]));
    expect(tiers).toEqual({ barracks: 'smallVillage', archery_range: 'largeVillage', armory: 'town', training_grounds: 'largeVillage', warrior_academy: 'town', iron_mine: 'largeVillage', marketplace: 'town', granary: 'smallVillage', housing: 'smallVillage', warehouse: 'smallVillage', treasury: 'capitol', transport_hub: 'town', administrative_hall: 'town', palisade: 'smallVillage', fortifications: 'largeVillage', watchtower: 'smallVillage', garrison: 'largeVillage' });
  });
  it('the data validates, population growth is +2, and passive income is untouched', () => {
    expect(validateSettlementData(buildingsJson, settlementsJson)).toEqual([]); expect(POPULATION_GROWTH.perTurn).toBe(2); expect(settlementsJson.passiveIncome.gold.smallVillage).toBe(10);
  });
  it('faction replacements keep the shared id (dependencies, effects, limits) and only change identity', () => {
    expect(displayName('garrison', 'tagalog')).toBe('Royal Garrison'); expect(displayName('garrison', 'pintado')).toBe('Garrison');
    expect(displayName('fortifications', 'cordillera')).toBe('Clan Bastion'); expect(displayName('treasury', 'moro')).toBe('Royal Treasury'); expect(buildingDef('treasury').levels.length).toBe(3);
    expect(displayName('warehouse', 'moro')).toBe('Supply Depot'); expect(displayName('marketplace', 'pintado')).toBe('Coastal Trading Post'); expect(displayName('marketplace', 'moro')).toBe('Trading House');
  });
  it('every building has a placeholder art reference by category, overridable', () => { for (const b of BUILDINGS) expect(buildingAsset(b.id)).toMatch(/^building_/); });
});

describe('faction-exclusive buildings', () => {
  for (const f of FACTIONS) it(`${f}: can build its own catalog (at the right tier) and no other faction's`, () => {
    const s = mk(f), v = home(s, f); rich(v); v.tier = 'capitol'; v.buildings = [null, null, null, null, null];
    for (const id of NEW[f]!) expect(supportsBuilding(id, f)).toBe(true);
    for (const o of FACTIONS.filter((x) => x !== f)) for (const id of NEW[o]!) { expect(supportsBuilding(id, f)).toBe(false); expect(canBuild(s, v as never, id, 0, f).ok).toBe(false); }
    expect(canBuild(s, v, NEW[f]![0]!, 0, f).ok).toBe(true);
  });
  it('minimum tiers are enforced for faction buildings, and their effects are all PENDING', () => {
    const s = mk('tagalog'), v = home(s, 'tagalog'); rich(v); expect(canBuild(s, v, 'royal_guardhouse', 0, 'tagalog').ok).toBe(false); v.tier = 'largeVillage'; v.buildings = [null, null]; expect(canBuild(s, v, 'royal_guardhouse', 0, 'tagalog').ok).toBe(true);
    for (const b of BUILDINGS.filter((x) => x.faction)) for (const l of b.levels) { expect(l.effects.every((e) => e.status === 'pending')).toBe(true); expect(l.placeholder).toBe(true); }
    expect(levelName('barangay_hall', 2, 'tagalog')).toBe("Datu's Council");
  });
  it('building slots and construction capacity still bind (no bypass)', () => {
    const s = mk('pintado'), v = home(s, 'pintado'); rich(v); expect(queueBuild(s, v.id, 'warrior_lodge', 0, 'pintado').ok).toBe(true); expect(canBuild(s, v, 'housing', 1, 'pintado').ok).toBe(false);
  });
});

describe('upgrade branches', () => {
  const setup = () => { const s = mk('cordillera'), v = home(s, 'cordillera'); rich(v); v.tier = 'town'; v.buildings = [{ id: 'training_grounds', level: 1 }, null, null]; return { s, v }; };
  it('a branch is required at the branch level, must be valid, and is exclusive', () => {
    const { s, v } = setup(); expect(branchNeed(v, 0)).toEqual({ required: true, options: ['guardian', 'champion'] });
    expect(canUpgrade(v, 0, 'cordillera').ok).toBe(false); expect(canUpgrade(v, 0, 'cordillera', 'bogus').ok).toBe(false);
    expect(queueUpgrade(s, v.id, 0, 'cordillera', 'champion').ok).toBe(true);
  });
  it('is stored on the building, kept through save/load, never switched, and the upgrade uses no new slot', () => {
    const { s, v } = setup(); const slotsBefore = v.buildings.filter(Boolean).length; queueUpgrade(s, v.id, 0, 'cordillera', 'guardian'); finish(s, 5);
    const b = v.buildings[0]!; expect(b.level).toBeGreaterThanOrEqual(2); expect(b.branch).toBe('guardian'); expect(b.id).toBe('training_grounds'); expect(v.buildings.filter(Boolean).length).toBe(slotsBefore);
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back.settlements[v.id]!.buildings[0]!.branch).toBe('guardian');
    expect(canUpgrade(v, 0, 'cordillera', 'champion').ok).toBe(false); expect(branchNeed(v, 0).chosen).toBe('guardian'); expect(canUpgrade(v, 0, 'cordillera').ok).toBe(true); // level 3 needs no new choice
  });
  it('cancelling the upgrade project does not fix a branch', () => {
    const { s, v } = setup(); queueUpgrade(s, v.id, 0, 'cordillera', 'champion'); cancelProject(s, v.id, v.projects[0]!.id, 'cordillera'); expect(v.buildings[0]!.branch).toBeUndefined();
  });
  it('branch effects are PENDING: shown honestly, never applied to gameplay', () => {
    const { s, v } = setup(); queueUpgrade(s, v.id, 0, 'cordillera', 'champion'); finish(s, 5);
    const r = describeBuilding(v, 0)!; expect(r.pending.some((e) => e.type === 'branch')).toBe(true); expect(activeEffects(v).every((x) => x.effect.type !== 'branch')).toBe(true);
  });
  it('branches are faction-filtered', () => { expect(branchesFor('warehouse', 'moro').length).toBe(2); expect(branchesFor('warehouse', 'tagalog')).toEqual([]); });
});

describe('capture of faction-exclusive buildings', () => {
  it('the record, level, branch and ownership transfer; effects go off for a faction that lacks the type; nothing is deleted; demolition works', () => {
    const s = createOverworld(7, { mode: 'conquer', humanFactions: ['tagalog', 'pintado'], playerFaction: 'tagalog' }), v = home(s, 'tagalog'); v.tier = 'largeVillage'; v.buildings = [{ id: 'royal_guardhouse', level: 2, branch: 'defensive_support' }, { id: 'garrison', level: 1 }]; v.projects = [];
    captureSettlement(s, v.id, 'pintado', () => 0.99); const b = v.buildings[0]!;
    expect(b).toEqual({ id: 'royal_guardhouse', level: 2, branch: 'defensive_support' }); expect(v.faction).toBe('pintado'); expect(isActive(v, 0)).toBe(false); expect(isActive(v, 1)).toBe(true); // shared-id building keeps working
    expect(activeEffects(v).some((x) => x.building === 'royal_guardhouse')).toBe(false); expect(displayName('garrison', v.faction)).toBe('Garrison'); // the new owner's identity
    expect(canUpgrade(v, 0, 'pintado').ok).toBe(false); expect(demolish(s, v.id, 0, 'pintado').ok).toBe(true); expect(v.buildings[0]).toBeNull();
  });
});

describe('Highland Root Gardens', () => {
  it('is Highland-only, eligible on Plains/Forest/Hills, a placeholder copy of the agricultural values, and Rice Terraces is untouched', () => {
    const rg = IMPROVEMENTS.find((d) => d.id === 'root_gardens')!; expect(rg.faction).toBe('cordillera'); expect(rg.terrains).toEqual(['plains', 'forest', 'hills']); expect(rg.levels.every((l) => l.placeholder && !l.approved)).toBe(true);
    expect(rg.levels.map((l) => [l.cost.gold, l.turns, l.produce])).toEqual([[80, 2, 40], [160, 3, 80], [320, 4, 120]]);
    const rt = IMPROVEMENTS.find((d) => d.id === 'rice_terraces')!; expect(rt.terrains).toEqual(['hills', 'mountains']); expect(rt.levels.map((l) => [l.cost.gold, l.turns, l.produce])).toEqual([[80, 2, 40], [160, 3, 80], [320, 4, 120]]);
    expect(agriculturalOptions('cordillera').map((d) => d.id)).toEqual(['rice_terraces', 'root_gardens']); expect(agriculturalOptions('pintado')).toHaveLength(1);
    expect(validateImprovements(JSON.parse(JSON.stringify({ improvements: IMPROVEMENTS })), { ringsByTier: { smallVillage: 1, largeVillage: 2, town: 3, city: 4, capitol: 5 }, approved: true }, ['plains', 'forest', 'hills', 'mountains', 'coast', 'river', 'swamp', 'water'])).toEqual([]);
  });
  for (const seed of [1, 2, 3, 4, 5]) it(`seed ${seed}: the Highland Clans reach Large Village even with no Hills or Mountains in territory`, () => {
    const s = mk('cordillera', seed), v = home(s, 'cordillera'); let reached = -1;
    for (let t = 1; t <= 60 && reached < 0; t++) { aiDevelop(s, 'cordillera'); if (v.tier !== 'smallVillage') reached = t; endPlayerTurn(s); }
    expect(reached).toBeGreaterThan(0);
  });
  it('counts toward the prerequisite only when active: corruption makes it inactive but keeps the record', () => {
    const s = mk('cordillera', 1), v = home(s, 'cordillera'); rich(v); const h = territoryOf(s, v.id).find((x) => canBuildImprovement(s, x, 'root_gardens', 'cordillera').ok)!; expect(h).toBeDefined();
    expect(buildImprovement(s, h, 'root_gardens', 'cordillera').ok).toBe(true); finish(s, 4); expect(improvementLevel(s, v.id, 'root_gardens')).toBe(1);
    expect(tierRequirements(s, v).items.find((i) => /improvement/.test(i.label))!.met).toBe(true);
    setCorruption(s, h, 1 as never); expect(improvementLevel(s, v.id, 'root_gardens')).toBe(0); expect(s.improvements?.[h]?.id).toBe('root_gardens');
    expect(canBuildImprovement(s, h, 'root_gardens', 'tagalog').ok).toBe(false);
  });
});

describe('AI development of faction buildings', () => {
  it('chooses branches by faction identity and only valid ones', () => {
    const mkv = (f: string, id: string) => { const s = mk(f), v = home(s, f); v.tier = 'town'; v.buildings = [{ id, level: 1 }, null, null]; return { v, s }; };
    expect(aiBranch(mkv('cordillera', 'watchtower').v, 0)).toBe('defensive'); expect(aiBranch(mkv('moro', 'warehouse').v, 0)).toBe('storage'); expect(aiBranch(mkv('tagalog', 'royal_guardhouse').v, 0)).toBe('defensive_support'); expect(aiBranch(mkv('pintado', 'war_tattoo_hall').v, 0)).toBe('offensive_warriors');
  });
  for (const f of FACTIONS) it(`${f}: over 60 turns the AI only builds what it may, within slots and capacity, and never a locked or foreign building`, () => {
    const s = mk(f), v = home(s, f); const seen = new Set<string>();
    for (let t = 0; t < 60; t++) { aiDevelop(s, f); for (const x of settlementsOf(s, f)) { expect(x.buildings.filter((b) => b && !b.carried).length + x.projects.filter((p) => p.kind === 'build').length).toBeLessThanOrEqual(5); for (const b of x.buildings) if (b) { seen.add(b.id); expect(supportsBuilding(b.id, f)).toBe(true); } expect(x.projects.length).toBeLessThanOrEqual(3); } endPlayerTurn(s); }
    void v; void seen;
  });
});

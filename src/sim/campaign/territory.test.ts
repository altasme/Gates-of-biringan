import { describe, expect, it } from 'vitest';
import { BUILDINGS, tierDef, type TierId } from './catalog';
import { captureSettlement, freeSlots, slotsUsed, tierRequirements, upgradeTier } from './buildings';
import { devSetPopulation } from './dev';
import { hexDistance, hexesWithin } from './world';
import { mapDims } from './gameSetup';
import { setCorruption } from './corruption';
import { addSettlement, createOverworld, migrateOverworld, type OverworldState, type Settlement } from './state';
import { advanceTurn } from './turns';
import { IMPROVEMENTS, RINGS_BY_TIER, buildImprovement, canBuildImprovement, canPlaceUnplaced, canUpgradeImprovement, improvementActive, placeUnplaced, placementHexes, ensureTerritory, expandTerritory, improvementProduction, migrateToTerritory, placeImprovementNear, ringOf, ringsFor, terrainOfHex, territoryOf, territoryOwner, upgradeImprovement, validateTerritory } from './territory';

const fresh = (seed = 1): OverworldState => createOverworld(seed);
const home = (s: OverworldState): Settlement => s.settlements['village-1']!;
const rich = (s: OverworldState): void => { for (const v of Object.values(s.settlements)) v.inventory = { gold: 9000, lumber: 9000, iron: 9000, food: 0 }; };
const idx = (s: OverworldState, o: { col: number; row: number }): number => o.row * mapDims(s.setup.mapSize).cols + o.col;
const grid = (s: OverworldState) => mapDims(s.setup.mapSize);
/** Raise a settlement to a tier directly (tests of territory only), then let it claim. */
const setTier = (s: OverworldState, v: Settlement, tier: TierId): void => { v.tier = tier; expandTerritory(s, v); };
const hexOfTerrain = (s: OverworldState, v: Settlement, terrain: string): number | undefined => territoryOf(s, v.id).find((h) => terrainOfHex(s, h) === terrain && h !== idx(s, v));

describe('territory: fixed rings around the founding hex', () => {
  it('a new settlement receives its initial territory (the configured rings of its tier)', () => {
    const s = fresh(), v = home(s), t = territoryOf(s, v.id);
    expect(t).toContain(idx(s, v)); expect(t.length).toBeGreaterThan(1); expect(ringsFor('smallVillage')).toBe(RINGS_BY_TIER.smallVillage);
    expect(t.every((h) => ringOf(s, h)! <= ringsFor('smallVillage'))).toBe(true);
    const late = addSettlement(s, 'village-9', 'moro', 20, 20); expect(territoryOf(s, late.id)).toContain(idx(s, late));
  });
  it('territory expands after a successful tier upgrade, with the next tier\'s rings', () => {
    const s = fresh(), v = home(s); rich(s); devSetPopulation(s, v.id, 25); placeImprovementNear(s, v, 'island_gardens', 1);
    const before = territoryOf(s, v.id).length; expect(upgradeTier(s, v.id).ok).toBe(true);
    expect(territoryOf(s, v.id).length).toBeGreaterThan(before); expect(Math.max(...territoryOf(s, v.id).map((h) => ringOf(s, h)!))).toBe(ringsFor('largeVillage'));
  });
  it('expansion uses fixed hex rings and is centred on the founding hex', () => {
    const s = fresh(), v = home(s); setTier(s, v, 'town'); const g = grid(s);
    const expected = [v, ...hexesWithin(g, v, ringsFor('town'))].map((h) => idx(s, h)).sort((a, b) => a - b);
    expect(territoryOf(s, v.id)).toEqual(expected); // every in-bounds hex within the rings, nothing beyond
    expect(territoryOwner(s, idx(s, v))?.id).toBe(v.id); expect(ringOf(s, idx(s, v))).toBe(0);
  });
  it('previously owned territory stays owned after expansion', () => {
    const s = fresh(), v = home(s), before = territoryOf(s, v.id); setTier(s, v, 'city'); const after = new Set(territoryOf(s, v.id));
    expect(before.every((h) => after.has(h))).toBe(true);
  });
  it('the ring counts are centralized configuration, one ring per tier as a placeholder', () => {
    expect(Object.values(RINGS_BY_TIER)).toEqual([1, 2, 3, 4, 5]); expect(tierDef('capitol').id).toBe('capitol');
  });
});

describe('territory: first claim wins, deterministically', () => {
  const overlapping = (): { s: OverworldState; a: Settlement; b: Settlement } => {
    const s = fresh(), a = home(s), spot = hexesWithin(grid(s), a, 2).find((h) => hexDistance(a, h) === 2)!;
    const b = addSettlement(s, 'village-2', 'tagalog', spot.col, spot.row); return { s, a, b };
  };
  it('the first settlement to claim an overlapping hex keeps it, and another cannot overwrite it', () => {
    const { s, a, b } = overlapping(); const shared = territoryOf(s, a.id).filter((h) => hexDistance(b, { col: h % grid(s).cols, row: Math.floor(h / grid(s).cols) }) <= 1);
    expect(shared.length).toBeGreaterThan(0); expect(territoryOf(s, b.id).some((h) => shared.includes(h))).toBe(false);
    const snapshot = JSON.stringify(s.territory); b.tier = 'capitol'; const got = expandTerritory(s, b);
    expect(got.some((h) => shared.includes(h))).toBe(false); for (const h of shared) expect(s.territory![h]).toBe(a.id); void snapshot;
  });
  it('a hex holding another settlement is never claimed by a neighbour', () => {
    const { s, a, b } = overlapping(); setTier(s, a, 'capitol'); expect(territoryOwner(s, idx(s, b))?.id).toBe(b.id);
  });
  it('simultaneous claims resolve by turn order then id, whatever order the settlements were added in', () => {
    const build = (reverse: boolean): Record<number, string> => {
      const s = createOverworld(1, { mode: 'conquer', humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado' }), a = home(s), spot = hexesWithin(grid(s), a, 2).find((h) => hexDistance(a, h) === 2)!;
      delete s.territory; const b = { ...a, id: 'village-2', faction: 'tagalog', col: spot.col, row: spot.row, buildings: [null] };
      if (reverse) { s.settlements = { 'village-2': b as Settlement, 'village-1': a }; } else { s.settlements['village-2'] = b as Settlement; }
      ensureTerritory(s); return s.territory!;
    };
    expect(build(false)).toEqual(build(true)); expect(build(false)).toEqual(build(false));
  });
});

describe('tile improvements', () => {
  const find = (terrain: string, seeds = [1, 2, 3, 4, 5, 6]): { s: OverworldState; v: Settlement; hex: number } => {
    for (const seed of seeds) { const s = fresh(seed), v = home(s); setTier(s, v, 'capitol'); rich(s); const hex = hexOfTerrain(s, v, terrain); if (hex !== undefined) return { s, v, hex }; }
    throw new Error(`no ${terrain} hex found`);
  };
  const kinds: [string, string, string][] = [['island_gardens', 'plains', 'food'], ['lumber_yard', 'forest', 'lumber'], ['gold_mine', 'mountains', 'gold']];
  for (const [id, terrain, resource] of kinds) {
    it(`${id} can only be built on a controlled ${terrain} hex, and produces ${resource}`, () => {
      const { s, hex } = find(terrain); expect(canBuildImprovement(s, hex, id).ok).toBe(true);
      for (const [other, t] of kinds.filter((k) => k[0] !== id).map((k) => [k[0], k[1]] as const)) { const r = canBuildImprovement(s, hex, other); expect(r.ok).toBe(false); expect(r.reasons.join()).toMatch(new RegExp(`needs ${t}`)); }
      const unowned = [...Array(grid(s).cols * grid(s).rows).keys()].find((h) => !s.territory![h] && terrainOfHex(s, h) === terrain)!;
      expect(canBuildImprovement(s, unowned, id).reasons.join()).toMatch(/not controlled/); expect(buildImprovement(s, unowned, id).ok).toBe(false);
      expect(IMPROVEMENTS.find((i) => i.id === id)!.resource).toBe(resource);
    });
  }
  it('a hex holds one improvement, and another faction\'s territory cannot be developed', () => {
    const { s, hex } = find('plains'); expect(buildImprovement(s, hex, 'island_gardens').ok).toBe(true); expect(buildImprovement(s, hex, 'island_gardens').reasons.join()).toMatch(/already has an improvement/);
    const other = [...Object.keys(s.treasuries)]; void other; expect(canBuildImprovement(s, hex, 'island_gardens', 'moro').reasons.join()).toMatch(/another faction/);
  });
  it('improvements use no building slot, no construction capacity and no settlement project', () => {
    const { s, v, hex } = find('plains'); const slots = freeSlots(v), used = slotsUsed(v), buildings = JSON.stringify(v.buildings);
    expect(buildImprovement(s, hex, 'island_gardens').ok).toBe(true); expect(v.projects).toEqual([]); expect(freeSlots(v)).toBe(slots); expect(slotsUsed(v)).toBe(used); expect(JSON.stringify(v.buildings)).toBe(buildings);
  });
  it('construction takes its configured turns, produces only afterwards, and upgrades level by level', () => {
    const { s, v, hex } = find('plains'); v.inventory.food = 0; const lv = IMPROVEMENTS.find((i) => i.id === 'island_gardens')!.levels;
    buildImprovement(s, hex, 'island_gardens'); expect(improvementProduction(s, v.id)).toEqual({}); // not built yet
    for (let i = 0; i < lv[0]!.turns; i++) advanceTurn(s); expect(s.improvements![hex]).toEqual({ id: 'island_gardens', level: 1 }); expect(v.inventory.food).toBe(0); // finished this turn: starts next turn
    advanceTurn(s); expect(v.inventory.food).toBe(lv[0]!.produce);
    expect(upgradeImprovement(s, hex).ok).toBe(true); expect(upgradeImprovement(s, hex).reasons.join()).toMatch(/still being constructed/);
    for (let i = 0; i < lv[1]!.turns; i++) advanceTurn(s); expect(s.improvements![hex]!.level).toBe(2);
  });
  it('a Large Village needs a Farm improvement on its territory (the former Farm building requirement)', () => {
    const s = fresh(), v = home(s); devSetPopulation(s, v.id, 25); rich(s);
    expect(tierRequirements(s, v).items.filter((i) => !i.met).map((i) => i.label)).toEqual([expect.stringMatching(/Island Gardens improvement level 1/)]);
    placeImprovementNear(s, v, 'island_gardens', 1); expect(tierRequirements(s, v).ok).toBe(true);
  });
  it('ownership transfer moves territory and improvements with the settlement: future production to the new owner, none retroactive, none twice', () => {
    const s = createOverworld(7, { mode: 'conquer', humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado' }), v = home(s); rich(s);
    const hex = placeImprovementNear(s, v, 'island_gardens', 1)!; const owner = v.faction; const other = Object.values(s.settlements).find((x) => x.faction !== owner)!;
    const before = other.inventory.food; captureSettlement(s, v.id, other.faction); expect(territoryOwner(s, hex)?.faction).toBe(other.faction); expect(s.improvements![hex]!.level).toBe(1);
    expect(other.inventory.food).toBe(before); // no retroactive production
    expect(improvementProduction(s, v.id)).toEqual({ food: 40 });
    const prevOwner = Object.values(s.settlements).filter((x) => x.faction === owner).reduce((n, x) => n + x.inventory.food, 0);
    for (let i = 0; i < 3; i++) advanceTurn(s);
    expect(Object.values(s.settlements).filter((x) => x.faction === owner).reduce((n, x) => n + x.inventory.food, 0)).toBe(prevOwner); // the previous owner no longer earns from it
  });
});

describe('catalog: buildings versus improvements', () => {
  it('Farm, Lumber Mill and Gold Mine are no longer settlement buildings; the recruitment unlocks are intact', () => {
    const ids = BUILDINGS.map((b) => b.id); for (const gone of ['farm', 'lumber_mill', 'gold_mine']) expect(ids).not.toContain(gone);
    const unlocks = (id: string, level: number): string[] => BUILDINGS.find((b) => b.id === id)!.levels[level - 1]!.effects.filter((e) => e.type === 'unlockRecruit' && e.status === 'active').map((e) => e.class!);
    expect(unlocks('barracks', 1)).toEqual(['infantry']); expect(unlocks('archery_range', 1)).toEqual(['archer']); expect(unlocks('armory', 1)).toContain('spearman');
    expect(unlocks('armory', 2)).toContain('heavy'); expect(unlocks('warrior_academy', 1)).toContain('support');
  });
  it('Iron has exactly one improvement, and it needs an Iron deposit (BV-86), not a terrain', () => { expect(IMPROVEMENTS.filter((i) => i.resource === 'iron').map((i) => [i.id, i.deposit])).toEqual([['iron_diggings', 'iron']]); expect([...new Set(IMPROVEMENTS.map((i) => i.resource))].sort()).toEqual(['food', 'gold', 'iron', 'lumber']); });
});

describe('save and load', () => {
  it('territory and improvements (with construction state) persist through a JSON round trip', () => {
    const { s, v, hex } = (() => { const s = fresh(), v = home(s); setTier(s, v, 'capitol'); rich(s); const hex = territoryOf(s, v.id).find((h) => terrainOfHex(s, h) === 'plains' && h !== idx(s, v))!; return { s, v, hex }; })();
    buildImprovement(s, hex, 'island_gardens'); advanceTurn(s); void v;
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back).toBeDefined(); expect(back.territory).toEqual(s.territory); expect(back.improvements).toEqual(s.improvements); expect(validateTerritory(back)).toEqual([]);
  });
  it('an older save (no territory, with Farm / Lumber Mill / Gold Mine buildings and projects) migrates once, keeping the levels and the project progress (no refund, no deletion)', () => {
    const s = fresh(), v = home(s); setTier(s, v, 'town');
    const legacy = JSON.parse(JSON.stringify(s)) as OverworldState & { territory?: unknown; improvements?: unknown }; delete legacy.territory; delete legacy.improvements;
    const lv = legacy.settlements['village-1']!; lv.buildings = [{ id: 'farm', level: 2 } as never, { id: 'lumber_mill', level: 1 } as never, { id: 'gold_mine', level: 1, carried: true } as never, { id: 'barracks', level: 1 }];
    lv.projects = [{ id: 1, kind: 'build', building: 'farm', slot: 9, toLevel: 1, turnsLeft: 1, paid: { gold: 80 }, state: 'active' }]; lv.inventory = { gold: 0, lumber: 0, iron: 0, food: 0 };
    const m = migrateOverworld(legacy)!; expect(m).toBeDefined(); expect(m.v).toBe(4);
    expect(m.settlements['village-1']!.buildings.some((b) => b && ['farm', 'lumber_mill', 'gold_mine'].includes(b.id))).toBe(false);
    expect(m.settlements['village-1']!.buildings.some((b) => b?.id === 'barracks')).toBe(true);
    expect(m.settlements['village-1']!.projects).toEqual([]); expect(m.settlements['village-1']!.inventory.gold).toBe(0); // no refund: the project's progress moved to the improvement
    const placed = Object.values(m.improvements!).map((i) => `${i.id}:${i.level}`).concat(m.migrationNotes ?? []); expect(placed.join()).toMatch(/island_gardens:2/);
    expect(validateTerritory(m)).toEqual([]); const again = JSON.parse(JSON.stringify(m)); migrateToTerritory(again); expect(again).toEqual(JSON.parse(JSON.stringify(m))); // idempotent
  });
  it('an invalid improvement makes the save unusable (ignored, never repaired silently)', () => {
    const s = fresh(); s.improvements = { 0: { id: 'island_gardens', level: 1 } }; expect(validateTerritory(s).length).toBeGreaterThan(0);
  });
});

describe('corruption effects on improvements (Doc A)', () => {
  const setup = () => { const s = fresh(), v = home(s); setTier(s, v, 'capitol'); rich(s); const hex = territoryOf(s, v.id).find((h) => terrainOfHex(s, h) === 'plains' && h !== idx(s, v))!; return { s, v, hex }; };
  it('cannot be built or upgraded on a Corrupted or Blighted hex', () => {
    const { s, hex } = setup();
    for (const level of ['corrupted', 'blighted'] as const) { setCorruption(s, hex, level); expect(canBuildImprovement(s, hex, 'island_gardens').ok).toBe(false); }
    setCorruption(s, hex, 'pure'); expect(buildImprovement(s, hex, 'island_gardens').ok).toBe(true);
    s.improvements![hex]!.level = 1; delete s.improvements![hex]!.build; setCorruption(s, hex, 'corrupted'); expect(canUpgradeImprovement(s, hex).ok).toBe(false);
  });
  it('an existing improvement goes inactive (zero production) but its record, type, level and owner stay; Blighted stays inactive', () => {
    const { s, v, hex } = setup();
    s.improvements = { [hex]: { id: 'island_gardens', level: 2 } }; const live = improvementProduction(s, v.id).food ?? 0; expect(live).toBeGreaterThan(0);
    setCorruption(s, hex, 'corrupted'); expect(improvementProduction(s, v.id)).toEqual({}); expect(s.improvements[hex]).toEqual({ id: 'island_gardens', level: 2 }); expect(s.territory![hex]).toBe(v.id);
    setCorruption(s, hex, 'blighted'); expect(improvementProduction(s, v.id)).toEqual({}); expect(improvementActive(s, hex)).toBe(false);
  });
  it('it is the only production path: a corrupted improvement adds nothing to the economy and never makes a balance negative', () => {
    const { s, v, hex } = setup();
    s.improvements = { [hex]: { id: 'island_gardens', level: 2 } }; setCorruption(s, hex, 'corrupted');
    const bare = JSON.parse(JSON.stringify(s)) as OverworldState; bare.improvements = {};
    advanceTurn(s); advanceTurn(bare); expect(v.inventory).toEqual(bare.settlements[v.id]!.inventory); // same as having no improvement at all
    expect(Object.values(s.settlements).every((x) => Object.values(x.inventory).every((n) => n >= 0))).toBe(true);
  });
});

describe('safe migration of legacy improvements (Doc A)', () => {
  const legacyWith = (mutate?: (s: OverworldState, vid: string) => void) => {
    const s = fresh(), v = home(s); setTier(s, v, 'town');
    const legacy = JSON.parse(JSON.stringify(s)) as OverworldState & { territory?: unknown; improvements?: unknown }; delete legacy.territory; delete legacy.improvements;
    const lv = legacy.settlements[v.id]!; lv.buildings = [{ id: 'farm', level: 2 } as never, { id: 'barracks', level: 1 }];
    lv.projects = [{ id: 1, kind: 'upgrade', building: 'farm', slot: 0, toLevel: 3, turnsLeft: 2, paid: { gold: 80 }, state: 'active' }]; lv.inventory = { gold: 0, lumber: 0, iron: 0, food: 0 };
    mutate?.(legacy, v.id); return { legacy, vid: v.id };
  };
  const corruptAllPlains = (s: OverworldState, vid: string) => { const probe = migrateOverworld(JSON.parse(JSON.stringify(s)))!; for (const h of territoryOf(probe, vid)) if (['plains', 'coast'].includes(terrainOfHex(probe, h))) (s.corruption ??= {})[h] = { level: 'corrupted', age: 0 }; };
  it('with no eligible hex the building becomes an unplaced record keeping settlement, type, level and upgrade progress; nothing is refunded', () => {
    const { legacy, vid } = legacyWith(corruptAllPlains); const m = migrateOverworld(legacy)!;
    expect(m.unplacedImprovements).toHaveLength(1); const u = m.unplacedImprovements![0]!;
    expect(u).toMatchObject({ settlementId: vid, kind: 'island_gardens', level: 2, build: { toLevel: 3, turnsLeft: 2, paid: { gold: 80 } } }); expect(u.id).toBe(`legacy-${vid}-island_gardens-1`);
    expect(Object.keys(m.improvements!)).toEqual([]); expect(m.settlements[vid]!.inventory.gold).toBe(0); expect(m.migrationNotes!.join()).toMatch(/unplaced/);
    expect(improvementProduction(m, vid)).toEqual({}); expect(validateTerritory(m)).toEqual([]);
  });
  it('a placeable building keeps its level and its upgrade progress on the hex; existing placements are untouched on a second run', () => {
    const { legacy, vid } = legacyWith(); const m = migrateOverworld(legacy)!; expect(m.unplacedImprovements).toBeUndefined();
    const [hex, im] = Object.entries(m.improvements!)[0]!; expect(im).toMatchObject({ id: 'island_gardens', level: 2, build: { toLevel: 3, turnsLeft: 2 } }); void hex; void vid;
    const again = JSON.parse(JSON.stringify(m)); migrateToTerritory(again); expect(again).toEqual(JSON.parse(JSON.stringify(m)));
    expect(migrateOverworld(JSON.parse(JSON.stringify(m)))).toEqual(m);
  });
  it('an unplaced record is placed later on an eligible owned uncorrupted hex of its own settlement, with normal validation, once', () => {
    const { legacy, vid } = legacyWith(corruptAllPlains); const m = migrateOverworld(legacy)!, id = m.unplacedImprovements![0]!.id;
    const own = territoryOf(m, vid), plains = own.filter((h) => terrainOfHex(m, h) === 'plains'), other = own.find((h) => terrainOfHex(m, h) !== 'plains' && h !== idx(m, m.settlements[vid]!))!;
    expect(canPlaceUnplaced(m, id, plains[0]!).ok).toBe(false); // corrupted
    expect(canPlaceUnplaced(m, id, other).ok).toBe(false); // wrong terrain
    expect(canPlaceUnplaced(m, id, 0 === plains[0] ? 1 : 0).ok).toBe(false); // not owned / wrong hex
    expect(canPlaceUnplaced(m, id, plains[0]!, 'aswang').ok).toBe(false); // wrong faction
    setCorruption(m, plains[0]!, 'pure'); expect(placementHexes(m, id)).toEqual([plains[0]]);
    expect(placeUnplaced(m, id, plains[0]!).ok).toBe(true); expect(m.improvements![plains[0]!]).toMatchObject({ id: 'island_gardens', level: 2, build: { toLevel: 3 } });
    expect(m.unplacedImprovements).toBeUndefined(); expect(placeUnplaced(m, id, plains[0]!).ok).toBe(false); // no duplicate
    expect(m.settlements[vid]!.inventory.gold).toBe(0); expect(validateTerritory(m)).toEqual([]);
  });
});

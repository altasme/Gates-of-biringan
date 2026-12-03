import { describe, expect, it } from 'vitest';
import { tierRequirements } from './buildings';
import { setCorruption } from './corruption';
import { mapDims } from './gameSetup';
import { advanceTurn } from './turns';
import { createOverworld, migrateOverworld, type OverworldState, type Settlement } from './state';
import { IMPROVEMENTS, agriculturalFor, availableTo, buildImprovement, canBuildImprovement, eligibleTerrain, expandTerritory, improvementLevel, improvementProduction, improvementRequirement, ringOf, terrainOfHex, territoryOf } from './territory';
import { hexesWithin } from './world';
import { validateImprovements } from '../../../tools/validate-data';
import improvementsJson from '../../data/improvements.json';
import territoryJson from '../../data/territory.json';
import { TERRAIN_IDS } from './world';

const FACTIONS = ['tagalog', 'pintado', 'moro', 'cordillera'] as const;
const rich = (s: OverworldState): void => { for (const v of Object.values(s.settlements)) v.inventory = { gold: 9000, lumber: 9000, iron: 9000, food: 0 }; };
const idx = (s: OverworldState, o: { col: number; row: number }): number => o.row * mapDims(s.setup.mapSize).cols + o.col;
/** A conquer game where `f` is the player, its home raised to a Capitol territory (rings only; tests of improvements). */
const gameFor = (f: string, seed: number): { s: OverworldState; v: Settlement } => {
  const other = f === 'pintado' ? 'tagalog' : 'pintado', s = createOverworld(seed, { mode: 'conquer', humanFactions: [f, other], playerFaction: f }), v = Object.values(s.settlements).find((x) => x.faction === f)!;
  v.tier = 'capitol'; expandTerritory(s, v); rich(s); return { s, v };
};
const firstWith = (f: string, want: (s: OverworldState, v: Settlement, hex: number) => boolean): { s: OverworldState; v: Settlement; hex: number } => {
  for (let seed = 1; seed <= 12; seed++) { const { s, v } = gameFor(f, seed), hex = territoryOf(s, v.id).find((h) => h !== idx(s, v) && want(s, v, h)); if (hex !== undefined) return { s, v, hex }; }
  throw new Error(`no matching hex for ${f}`);
};
const agri = (f: string) => agriculturalFor(f)!;

describe('faction-specific agriculture: configuration', () => {
  it('each human faction has a primary agricultural improvement (the Highland Clans have a second, Root Gardens), the Aswang have none, and every one has an asset reference', () => {
    expect(agri('tagalog').name).toBe('Lowland Rice Paddies'); expect(agri('pintado').name).toBe('Island Gardens'); expect(agri('moro').name).toBe('Irrigated Fields'); expect(agri('cordillera').name).toBe('Rice Terraces');
    expect(agriculturalFor('aswang')).toBeUndefined(); for (const f of FACTIONS) { expect(agri(f).asset).toMatch(/^improvement:/); expect(agri(f).faction).toBe(f); expect(agri(f).resource).toBe('food'); }
    expect(IMPROVEMENTS.filter((d) => d.agricultural)).toHaveLength(5); // + Highland Root Gardens (BV-85), an alternative for the Highland Clans only
  });
  it('the shipped data validates, and bad configurations are rejected', () => {
    expect(validateImprovements(improvementsJson, territoryJson, [...TERRAIN_IDS])).toEqual([]);
    const bad = JSON.parse(JSON.stringify(improvementsJson)); bad.improvements.find((i: { id: string }) => i.id === 'rice_terraces').terrains.push('river');
    expect(validateImprovements(bad, territoryJson, [...TERRAIN_IDS]).join()).toMatch(/river hex is never buildable/);
    const bad2 = JSON.parse(JSON.stringify(improvementsJson)); bad2.improvements = bad2.improvements.filter((i: { id: string }) => i.id !== 'island_gardens'); expect(validateImprovements(bad2, territoryJson, [...TERRAIN_IDS]).length).toBeGreaterThan(0);
  });
});

describe('faction-specific agriculture: where it can be built', () => {
  it('Lowland Rice Paddies (Lusong): Plains only', () => {
    const { s, hex } = firstWith('tagalog', (s2, _v, h) => terrainOfHex(s2, h) === 'plains'); expect(canBuildImprovement(s, hex, 'rice_paddies', 'tagalog').ok).toBe(true);
    const { s: s2, hex: h2 } = firstWith('tagalog', (st, _v, h) => terrainOfHex(st, h) === 'forest'); expect(canBuildImprovement(s2, h2, 'rice_paddies', 'tagalog').ok).toBe(false);
  });
  it('Island Gardens (Pintado): Plains or coastal land', () => {
    for (const t of ['plains', 'coast']) { const { s, hex } = firstWith('pintado', (st, _v, h) => terrainOfHex(st, h) === t); expect(canBuildImprovement(s, hex, 'island_gardens', 'pintado').ok, t).toBe(true); }
    const { s, hex } = firstWith('pintado', (st, _v, h) => terrainOfHex(st, h) === 'forest'); expect(canBuildImprovement(s, hex, 'island_gardens', 'pintado').ok).toBe(false);
  });
  it('Irrigated Fields (Sultanates): Plains, or land next to a river; the river hex itself is never buildable', () => {
    const next = (st: OverworldState, h: number) => hexesWithin(mapDims(st.setup.mapSize), { col: h % mapDims(st.setup.mapSize).cols, row: Math.floor(h / mapDims(st.setup.mapSize).cols) }, 1).some((n) => terrainOfHex(st, idx(st, n)) === 'river');
    const a = firstWith('moro', (st, _v, h) => terrainOfHex(st, h) === 'plains'); expect(canBuildImprovement(a.s, a.hex, 'irrigated_fields', 'moro').ok).toBe(true);
    const b = firstWith('moro', (st, _v, h) => terrainOfHex(st, h) !== 'plains' && terrainOfHex(st, h) !== 'river' && next(st, h)); expect(canBuildImprovement(b.s, b.hex, 'irrigated_fields', 'moro').ok).toBe(true);
    const c = firstWith('moro', (st, _v, h) => terrainOfHex(st, h) !== 'plains' && terrainOfHex(st, h) !== 'river' && !next(st, h)); expect(canBuildImprovement(c.s, c.hex, 'irrigated_fields', 'moro').ok).toBe(false);
    const r = firstWith('moro', (st, _v, h) => terrainOfHex(st, h) === 'river'); expect(canBuildImprovement(r.s, r.hex, 'irrigated_fields', 'moro').ok).toBe(false); expect(eligibleTerrain(r.s, agri('moro'), r.hex)).toBe(false);
    for (const id of IMPROVEMENTS.map((d) => d.id)) expect(canBuildImprovement(r.s, r.hex, id, 'moro').ok).toBe(false);
  });
  it('Rice Terraces (Highland Clans): Hills and Mountains, no Plains needed (and not on Plains)', () => {
    for (const t of ['hills', 'mountains']) { const { s, hex } = firstWith('cordillera', (st, _v, h) => terrainOfHex(st, h) === t); expect(canBuildImprovement(s, hex, 'rice_terraces', 'cordillera').ok, t).toBe(true); }
    const { s, hex } = firstWith('cordillera', (st, _v, h) => terrainOfHex(st, h) === 'plains'); expect(canBuildImprovement(s, hex, 'rice_terraces', 'cordillera').ok).toBe(false);
  });
  it('a faction cannot build another faction\'s agriculture, and the Aswang cannot build any', () => {
    const { s, hex } = firstWith('tagalog', (st, _v, h) => terrainOfHex(st, h) === 'plains');
    for (const id of ['island_gardens', 'irrigated_fields', 'rice_terraces']) expect(canBuildImprovement(s, hex, id, 'tagalog').reasons.join()).toMatch(/not available to this faction/);
    for (const d of IMPROVEMENTS) expect(availableTo(d, 'aswang')).toBe(false);
  });
  it('every faction produces food from its agriculture after construction', () => {
    for (const f of FACTIONS) {
      const def = agri(f), { s, v, hex } = firstWith(f, (st, vv, h) => eligibleTerrain(st, def, h) && canBuildImprovement(st, h, def.id, f).ok && vv.tier === 'capitol');
      expect(buildImprovement(s, hex, def.id, f).ok).toBe(true); for (let i = 0; i < def.levels[0]!.turns; i++) advanceTurn(s);
      expect(s.improvements![hex]).toMatchObject({ id: def.id, level: 1 }); expect(improvementProduction(s, v.id)).toEqual({ food: def.levels[0]!.produce });
    }
  });
});

describe('Large Village agricultural prerequisite', () => {
  const place = (s: OverworldState, hex: number, id: string, level: number, build?: boolean) => { (s.improvements ??= {})[hex] = { id, level, ...(build ? { build: { toLevel: level + 1, turnsLeft: 2, paid: {} } } : {}) }; };
  it('is met by the faction\'s own completed active improvement anywhere in the territory (not only Ring 1)', () => {
    const { s, v, hex } = firstWith('tagalog', (st, vv, h) => eligibleTerrain(st, agri('tagalog'), h) && (ringOf(st, h) ?? 0) >= 2 && vv.tier === 'capitol');
    v.tier = 'smallVillage'; const req = { improvement: 'agricultural', level: 1 };
    expect(improvementRequirement(s, v, req).met).toBe(false); place(s, hex, 'rice_paddies', 1); expect(improvementRequirement(s, v, req)).toMatchObject({ met: true, name: 'Lowland Rice Paddies' });
    expect(tierRequirements(s, v).items.find((i) => /Rice Paddies/.test(i.label))?.met).toBe(true);
  });
  it('is not met by an unfinished improvement, another faction\'s, another faction\'s territory, or the wrong terrain', () => {
    const { s, v, hex } = firstWith('tagalog', (st, vv, h) => eligibleTerrain(st, agri('tagalog'), h) && vv.tier === 'capitol'); v.tier = 'smallVillage'; const req = { improvement: 'agricultural', level: 1 };
    place(s, hex, 'rice_paddies', 0, true); expect(improvementRequirement(s, v, req).met).toBe(false); // still under first construction
    place(s, hex, 'island_gardens', 1); expect(improvementRequirement(s, v, req).met).toBe(false); // another faction's improvement id
    place(s, hex, 'lumber_yard', 3); expect(improvementRequirement(s, v, req).met).toBe(false); // not agricultural
    const other = Object.values(s.settlements).find((x) => x.faction !== 'tagalog')!; place(s, hex, 'rice_paddies', 1);
    expect(improvementRequirement(s, other, req).met).toBe(false); // it stands in v's territory, not other's
    const bad = territoryOf(s, v.id).find((h) => !eligibleTerrain(s, agri('tagalog'), h))!; delete s.improvements![hex]; place(s, bad, 'rice_paddies', 1); expect(improvementRequirement(s, v, req).met).toBe(false); // wrong terrain
  });
  it('an inactive (Corrupted or Blighted) improvement never satisfies it: the record stays, production stops, no recovery mechanic', () => {
    const { s, v, hex } = firstWith('tagalog', (st, vv, h) => eligibleTerrain(st, agri('tagalog'), h) && vv.tier === 'capitol'); v.tier = 'smallVillage'; const req = { improvement: 'agricultural', level: 1 };
    place(s, hex, 'rice_paddies', 2); expect(improvementRequirement(s, v, req).met).toBe(true); expect(improvementProduction(s, v.id).food).toBeGreaterThan(0);
    for (const level of ['corrupted', 'blighted'] as const) { setCorruption(s, hex, level); expect(improvementRequirement(s, v, req).met).toBe(false); expect(improvementLevel(s, v.id, 'rice_paddies')).toBe(0); expect(improvementProduction(s, v.id)).toEqual({}); expect(s.improvements![hex]).toEqual({ id: 'rice_paddies', level: 2 }); }
    setCorruption(s, hex, 'pure'); expect(improvementRequirement(s, v, req).met).toBe(true);
  });
  it('the Aswang have no agricultural prerequisite to meet', () => { const { s, v } = gameFor('tagalog', 1); v.faction = 'aswang'; expect(improvementRequirement(s, v, { improvement: 'agricultural', level: 1 }).met).toBe(false); });
});

describe('legacy generic Farm migration', () => {
  const legacySave = (f: string, terrain: string) => {
    const { s, v, hex } = firstWith(f, (st, _vv, h) => terrainOfHex(st, h) === terrain); const raw = JSON.parse(JSON.stringify(s)) as OverworldState; raw.improvements = { [hex]: { id: 'farm', level: 2, build: { toLevel: 3, turnsLeft: 2, paid: { gold: 5 } } } }; return { raw, v, hex };
  };
  it('a Farm on an eligible hex becomes the faction\'s agriculture, keeping level and construction progress', () => {
    for (const [f, t] of [['tagalog', 'plains'], ['pintado', 'plains'], ['moro', 'plains'], ['cordillera', 'hills']] as const) {
      const { raw, hex } = legacySave(f, t), m = migrateOverworld(raw)!; expect(m.improvements![hex]).toMatchObject({ id: agri(f).id, level: 2, build: { toLevel: 3, turnsLeft: 2 } }); expect(m.unplacedImprovements).toBeUndefined();
    }
  });
  it('a Farm on a hex the new improvement cannot use becomes an unplaced record, never deleted, and can be placed later', () => {
    const { raw, v, hex } = legacySave('cordillera', 'plains'), m = migrateOverworld(raw)!;
    expect(m.improvements![hex]).toBeUndefined(); expect(m.unplacedImprovements).toHaveLength(1); expect(m.unplacedImprovements![0]).toMatchObject({ settlementId: v.id, kind: 'rice_terraces', level: 2, build: { toLevel: 3, turnsLeft: 2 } }); expect(m.migrationNotes!.join()).toMatch(/Rice Terraces/);
    expect(migrateOverworld(JSON.parse(JSON.stringify(m)))!.unplacedImprovements).toHaveLength(1); // idempotent
  });
  it('an old unplaced Farm record is renamed to the faction\'s agriculture', () => {
    const { s, v } = gameFor('moro', 1), raw = JSON.parse(JSON.stringify(s)) as OverworldState; raw.unplacedImprovements = [{ id: 'legacy-x-farm-1', settlementId: v.id, kind: 'farm', level: 1, legacy: { building: 'farm', level: 1, reason: 'test' } }];
    expect(migrateOverworld(raw)!.unplacedImprovements![0]!.kind).toBe('irrigated_fields');
  });
});

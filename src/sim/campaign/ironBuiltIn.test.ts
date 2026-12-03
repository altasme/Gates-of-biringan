import { describe, expect, it } from 'vitest';
import { activeEffects, canBuild, constructionCapacity, demolish, freeSlots, queueBuild, slotsUsed, captureSettlement } from './buildings';
import { builtInFor, buildingDef, displayName } from './catalog';
import { createOverworld, ensureBuiltInStructures, migrateOverworld, settlementsOf, type OverworldState } from './state';
import { depositHexes, ensureDeposits } from './deposits';
import { IMPROVEMENTS, buildImprovement, canBuildImprovement, expandTerritory, improvementProduction, territoryOf } from './territory';
import { aiDevelop } from './strategy';
import { endPlayerTurn } from './turnManager';
import { factionStock, factionCeiling } from './inventory';
import { validateImprovements } from '../../../tools/validate-data';

const FACTIONS = ['tagalog', 'pintado', 'moro', 'cordillera'];
const IDS: Record<string, string> = { tagalog: 'barangay_hall', pintado: 'warrior_lodge', moro: 'river_market', cordillera: 'clan_assembly_hall' };
const mk = (f: string, seed = 7): OverworldState => createOverworld(seed, { mode: 'campaign', humanFactions: [f], playerFaction: f });
const four = (seed: number): OverworldState => createOverworld(seed, { mode: 'conquer', humanFactions: FACTIONS, playerFaction: 'pintado' });
const home = (s: OverworldState, f: string) => settlementsOf(s, f)[0]!;
const rich = (v: { inventory: Record<string, number> }) => { v.inventory = { gold: 1500, lumber: 1500, iron: 0, food: 1500 }; };

describe('built-in Small Village structure (BV-86)', () => {
  for (const f of FACTIONS) it(`${f}: founded with ${IDS[f]}, no slot used, no construction capacity used, Housing still buildable`, () => {
    const s = mk(f), v = home(s, f), b = v.buildings.find((x) => x?.builtIn)!;
    expect(builtInFor(f)).toBe(IDS[f]); expect(b.id).toBe(IDS[f]); expect(b.level).toBe(1); expect(v.buildings.filter((x) => x?.builtIn)).toHaveLength(1);
    expect(slotsUsed(v)).toBe(0); expect(freeSlots(v)).toBe(1); expect(constructionCapacity(v)).toBe(1); expect(v.projects).toHaveLength(0);
    expect(displayName(IDS[f]!, f)).toBe(buildingDef(IDS[f]!).name); expect(canBuild(s, v, IDS[f]!, 0, f).ok).toBe(false); // cannot be built a second time
    rich(v); const slot = v.buildings.findIndex((x) => x === null); expect(queueBuild(s, v.id, 'housing', slot, f).ok).toBe(true); expect(v.projects).toHaveLength(1);
  });
  it('is pending-only (no duplicated shared effects), and its own faction cannot demolish it', () => {
    const s = mk('pintado'), v = home(s, 'pintado'); expect(activeEffects(v).filter((x) => x.building === 'warrior_lodge')).toEqual([]);
    const i = v.buildings.findIndex((x) => x?.builtIn); expect(demolish(s, v.id, i, 'pintado').ok).toBe(false); expect(v.buildings[i]).not.toBeNull();
  });
  it('the Aswang settlements get none, and a captured built-in structure of a foreign faction can be demolished', () => {
    expect(builtInFor('aswang')).toBeUndefined();
    const s = createOverworld(7, { mode: 'conquer', humanFactions: ['tagalog', 'pintado'], playerFaction: 'tagalog' }), v = home(s, 'tagalog'); captureSettlement(s, v.id, 'pintado', () => 0.99);
    const i = v.buildings.findIndex((x) => x?.id === 'barangay_hall'); expect(i).toBeGreaterThanOrEqual(0); expect(demolish(s, v.id, i, 'pintado').ok).toBe(true);
  });
  it('migration adds the structure once, is idempotent, converts an existing one keeping its level, and loses nothing', () => {
    const s = mk('moro'), v = home(s, 'moro'); v.buildings = [{ id: 'housing', level: 2 }]; // an old save: no structure
    const old = JSON.parse(JSON.stringify(s)); const m1 = migrateOverworld(old)!; const v1 = m1.settlements[v.id]!;
    expect(v1.buildings.filter((x) => x?.builtIn && x.id === 'river_market')).toHaveLength(1); expect(v1.buildings[0]).toEqual({ id: 'housing', level: 2 }); expect(slotsUsed(v1)).toBe(1);
    const again = JSON.stringify(v1); ensureBuiltInStructures(m1); ensureBuiltInStructures(m1); expect(JSON.stringify(v1)).toBe(again);
    const w = mk('pintado'), x = home(w, 'pintado'); x.buildings = [{ id: 'housing', level: 1 }, { id: 'warrior_lodge', level: 3 }]; // AI built it into a slot earlier
    const m2 = migrateOverworld(JSON.parse(JSON.stringify(w)))!, x2 = m2.settlements[x.id]!; expect(x2.buildings.filter((b) => b?.id === 'warrior_lodge')).toEqual([{ id: 'warrior_lodge', level: 3, builtIn: true }]); expect(slotsUsed(x2)).toBe(1); expect(freeSlots(x2)).toBe(0);
  });
  it('a construction project for it in an old save is kept and finishes without a duplicate', () => {
    const s = mk('tagalog'), v = home(s, 'tagalog'); v.buildings = [null]; rich(v); v.projects = [{ id: 1, kind: 'build', building: 'barangay_hall', slot: 0, toLevel: 1, turnsLeft: 1, paid: {}, state: 'active' }]; v.nextProjectId = 2;
    const m = migrateOverworld(JSON.parse(JSON.stringify(s)))!, v2 = m.settlements[v.id]!; expect(v2.buildings.filter((b) => b?.id === 'barangay_hall')).toHaveLength(0);
    for (let i = 0; i < 3; i++) endPlayerTurn(m); expect(v2.buildings.filter((b) => b?.id === 'barangay_hall')).toHaveLength(1); expect(v2.buildings.find((b) => b?.id === 'barangay_hall')!.builtIn).toBe(true); ensureBuiltInStructures(m); expect(v2.buildings.filter((b) => b?.id === 'barangay_hall')).toHaveLength(1);
  });
});

describe('Iron deposits and Iron Diggings (BV-86)', () => {
  const iron = IMPROVEMENTS.find((d) => d.id === 'iron_diggings')!;
  it('Iron has one deposit improvement, flagged placeholder, and the data validates', () => {
    expect(iron.deposit).toBe('iron'); expect(iron.resource).toBe('iron'); expect(iron.minTier).toBe('largeVillage'); expect(iron.levels.every((l) => l.placeholder)).toBe(true); expect(iron.levels.map((l) => l.produce)).toEqual([5, 10, 15]);
    expect(validateImprovements({ improvements: IMPROVEMENTS }, { ringsByTier: { smallVillage: 1, largeVillage: 2, town: 3, city: 4, capitol: 5 }, approved: true }, ['plains', 'forest', 'hills', 'mountains', 'coast', 'river', 'swamp'])).toEqual([]);
  });
  it('deposits are generated, deterministic, saved and never regenerated differently', () => {
    const a = mk('pintado', 3), b = mk('pintado', 3); expect(depositHexes(a).length).toBeGreaterThan(0); expect(depositHexes(a)).toEqual(depositHexes(b));
    const back = migrateOverworld(JSON.parse(JSON.stringify(a)))!; expect(depositHexes(back)).toEqual(depositHexes(a)); const before = depositHexes(a); ensureDeposits(a); expect(depositHexes(a)).toEqual(before);
  });
  it('every human faction has a buildable Iron deposit in its Large Village territory, on every tested seed (guaranteed, not only Mountains)', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const s = four(seed); for (const f of FACTIONS) { home(s, f).tier = 'largeVillage'; expandTerritory(s, home(s, f)); rich(home(s, f)); }
      for (const f of FACTIONS) { const v = home(s, f); expect(territoryOf(s, v.id).some((h) => s.deposits?.[h] === 'iron' && canBuildImprovement(s, h, 'iron_diggings', f).ok), `seed ${seed} ${f}`).toBe(true); }
    }
  });
  it('Iron Diggings need a deposit and a Large Village; production is credited to the owner only', () => {
    const s = four(3), a = home(s, 'pintado'), o = home(s, 'tagalog'); for (const v of [a, o]) { v.tier = 'largeVillage'; expandTerritory(s, v); rich(v); }
    const mine = territoryOf(s, a.id), dep = mine.find((h) => s.deposits?.[h] === 'iron')!, plain = mine.find((h) => !s.deposits?.[h] && !s.improvements?.[h] && h !== a.row * 1000)!;
    expect(dep).toBeDefined(); expect(canBuildImprovement(s, dep, 'iron_diggings', 'pintado').ok).toBe(true); expect(canBuildImprovement(s, dep, 'iron_diggings', 'tagalog').ok).toBe(false); // not their territory
    expect(canBuildImprovement(s, plain, 'iron_diggings', 'pintado').reasons.join(' ')).toMatch(/iron deposit/);
    const small = mk('pintado'); expect(canBuildImprovement(small, territoryOf(small, home(small, 'pintado').id)[0]!, 'iron_diggings', 'pintado').ok).toBe(false);
    const tag = factionStock(s, 'tagalog', 'iron'), pin = factionStock(s, 'pintado', 'iron'); expect(buildImprovement(s, dep, 'iron_diggings', 'pintado').ok).toBe(true);
    for (let i = 0; i < 4; i++) endPlayerTurn(s);
    expect(factionStock(s, 'pintado', 'iron')).toBeGreaterThan(pin); expect(factionStock(s, 'tagalog', 'iron')).toBe(tag); expect(improvementProduction(s, a.id).iron).toBe(5);
  });
  it('storage limits hold: Iron production never exceeds the ceiling', () => {
    const s = mk('pintado'), v = home(s, 'pintado'); v.tier = 'largeVillage'; expandTerritory(s, v); rich(v); const dep = territoryOf(s, v.id).find((h) => s.deposits?.[h] === 'iron')!;
    buildImprovement(s, dep, 'iron_diggings', 'pintado'); v.inventory.iron = factionCeiling(s, 'pintado', 'iron') - 1; for (let i = 0; i < 6; i++) endPlayerTurn(s);
    expect(factionStock(s, 'pintado', 'iron')).toBeLessThanOrEqual(factionCeiling(s, 'pintado', 'iron'));
  });
  it('the AI develops Iron only when the next tier upgrade needs it, through the same rules, and gets no free Iron', () => {
    const s = mk('tagalog'), v = home(s, 'tagalog'); v.tier = 'largeVillage'; expandTerritory(s, v); rich(v);
    aiDevelop(s, 'tagalog'); expect(Object.values(s.improvements ?? {}).some((i) => i.id === 'iron_diggings')).toBe(false); // Large -> Town does not need Iron
    v.tier = 'town'; expandTerritory(s, v); for (let i = 0; i < 12; i++) { rich(v); aiDevelop(s, 'tagalog'); endPlayerTurn(s); } expect(Object.values(s.improvements ?? {}).some((i) => i.id === 'iron_diggings')).toBe(true); // Town -> City needs 200 Iron
    for (const f of FACTIONS) { const w = mk(f); for (let i = 0; i < 20; i++) endPlayerTurn(w); expect(factionStock(w, f, 'iron')).toBe(0); } // no passive or hidden Iron
  });
});

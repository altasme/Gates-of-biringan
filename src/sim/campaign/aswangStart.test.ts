import { afterEach, describe, expect, it } from 'vitest';
import { applyAswangStart, ASWANG_START, resetAswangStart, setAswangStart, validateAswangStart } from './aswangStart';
import { armiesList } from './armies';
import { corruptedCount, activePortals } from './corruption';
import { ASWANG } from './gameSetup';
import { createOverworld, migrateOverworld } from './state';
import { hexDistance, neighboursOf, MAP } from './world';
import { rosterOf } from '../battle/defs';

afterEach(() => resetAswangStart());
const aswangUnit = () => rosterOf(ASWANG).find((u) => u.classId !== null && !u.tags.includes('aswang_lord'))!;
const conquer = () => createOverworld(7, { mode: 'conquer', humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado' });

describe('Aswang starting configuration', () => {
  it('with an undecided start nothing is invented (no Portal, army, corruption or territory)', () => {
    expect(ASWANG_START.status).toBe('undecided'); /* neutralized by the test setup */ const s = conquer(); expect(s.portals ?? []).toHaveLength(0); expect(armiesList(s).some((a) => a.faction === ASWANG)).toBe(false); expect(corruptedCount(s)).toBe(0);
    expect(applyAswangStart(s)).toEqual({ portals: 0, armies: 0, corrupted: 0 });
  });
  it('a configured count of Portals is placed deterministically, away from every human start, with armies at the Portals and starting corruption', () => {
    setAswangStart({ status: 'configured', portals: { count: 2 }, army: [{ at: 'portal', squads: [{ unit: aswangUnit().id, soldiers: 4 }] }, { at: 'portal', squads: [{ unit: aswangUnit().id, soldiers: 4 }] }], corruptionSources: { hexes: [{ col: 15, row: 15 }] } });
    const a = conquer(), b = conquer(); expect(JSON.stringify(a)).toBe(JSON.stringify(b)); expect(activePortals(a)).toHaveLength(2);
    const humans = Object.values(a.settlements); for (const p of activePortals(a)) for (const h of humans) expect(hexDistance(p, h)).toBeGreaterThanOrEqual(10);
    expect(armiesList(a).filter((x) => x.faction === ASWANG)).toHaveLength(2); expect(corruptedCount(a)).toBe(1); expect(a.aswangEverPresent).toBe(true);
  });
  it('explicit Portal locations are used as given and validated against the map and the humans', () => {
    const s = conquer(), human = Object.values(s.settlements)[0]!;
    expect(validateAswangStart(s, { ...ASWANG_START, status: 'configured', portals: { locations: [{ col: human.col, row: human.row }] } }).join()).toMatch(/on a human settlement/);
    expect(validateAswangStart(s, { ...ASWANG_START, status: 'configured', portals: { locations: [{ col: 99, row: 0 }] } }).join()).toMatch(/not on the map/);
    setAswangStart({ status: 'configured', portals: { locations: [{ col: 20, row: 20 }] } }); const g = conquer(); expect(activePortals(g).map((p) => [p.col, p.row])).toEqual([[20, 20]]);
  });
  it('invalid configurations are reported, never silently fixed: unknown or non-Aswang units, oversize squads, unsupported territory', () => {
    const s = conquer(); const bad = (c: object) => validateAswangStart(s, { ...ASWANG_START, status: 'configured', ...c } as never).join();
    expect(bad({ portals: { count: 1 }, army: [{ at: 'portal', squads: [{ unit: 'nope', soldiers: 1 }] }] })).toMatch(/unknown unit/);
    expect(bad({ portals: { count: 1 }, army: [{ at: 'portal', squads: [{ unit: 'pintado_warrior', soldiers: 1 }] }] })).toMatch(/not an Aswang unit/);
    expect(bad({ portals: { count: 1 }, army: [{ at: 'portal', squads: [{ unit: aswangUnit().id, soldiers: 999 }] }] })).toMatch(/soldiers/);
    expect(bad({ territory: { hexes: 5 } })).toMatch(/territory: not supported/); expect(bad({ portals: null, army: [{ at: 'portal', squads: [{ unit: aswangUnit().id, soldiers: 1 }] }] })).toMatch(/no portals are configured/);
    setAswangStart({ status: 'configured', territory: 1 }); expect(() => conquer()).toThrow(/invalid Aswang start/);
  });
  it('Campaign Mode is unchanged by it, and the created content is saved once and not repeated', () => {
    setAswangStart({ status: 'configured', portals: { count: 1 } }); const c = createOverworld(7); expect(c.portals ?? []).toHaveLength(0);
    const s = conquer(); const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back.portals).toEqual(s.portals); expect(activePortals(back)).toHaveLength(1);
  });
});

describe('approved Aswang starting defaults (design decisions)', () => {
  const seeds = [1, 3, 7, 11, 42, 99];
  it('the data file carries the approved defaults', () => {
    resetAswangStart(); expect(ASWANG_START).toMatchObject({ status: 'configured', portals: { count: 2, minDistance: 8 }, blightedHexes: 0, territory: null, lordAt: 'primaryPortal', corruptionSources: { adjacentPerPortal: 1 } });
    expect(ASWANG_START.army).toEqual([{ at: 'portal', squads: [{ unit: 'corrupted_soul', soldiers: 10 }, { unit: 'corrupted_soul', soldiers: 10 }, { unit: 'corrupted_soul', soldiers: 10 }] }]);
  });
  it('a Conquer game starts with 2 separated Portals, 1 army of 3 Corrupted Soul squads x 10 at the primary Portal, 1 Corrupted hex per Portal, no Blight', () => {
    resetAswangStart();
    for (const seed of seeds) {
      const s = createOverworld(seed, { mode: 'conquer', humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado' }), ps = activePortals(s), humans = Object.values(s.settlements);
      expect(ps).toHaveLength(2); expect(hexDistance(ps[0]!, ps[1]!)).toBeGreaterThanOrEqual(8); for (const p of ps) for (const h of humans) expect(hexDistance(p, h)).toBeGreaterThanOrEqual(8);
      const armies = armiesList(s).filter((a) => a.faction === ASWANG); expect(armies).toHaveLength(1); expect([armies[0]!.col, armies[0]!.row]).toEqual([ps[0]!.col, ps[0]!.row]);
      expect(armies[0]!.squads.map((q) => [q.unitId, q.soldiers])).toEqual([['corrupted_soul', 10], ['corrupted_soul', 10], ['corrupted_soul', 10]]);
      expect(corruptedCount(s)).toBe(2); expect(Object.values(s.corruption ?? {}).every((c) => c.level === 'corrupted')).toBe(true);
      for (const p of ps) expect(neighboursOf({ cols: MAP.cols, rows: MAP.rows }, p).filter((n) => s.corruption?.[n.row * MAP.cols + n.col]).length).toBeGreaterThanOrEqual(1); // a Corrupted hex next to every Portal
      expect(Object.values(s.settlements).some((x) => x.faction === ASWANG)).toBe(false); // no Aswang territory
    }
  });
  it('is deterministic for a seed, Campaign Mode is untouched, and a save reloads unchanged', () => {
    resetAswangStart(); const a = conquer(), b = conquer(); expect(JSON.stringify(a)).toBe(JSON.stringify(b)); expect(migrateOverworld(JSON.parse(JSON.stringify(a)))).toEqual(a);
    expect((createOverworld(7).portals ?? []).length).toBe(0);
  });
});

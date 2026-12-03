import { afterEach, describe, expect, it } from 'vitest';
import { applyAswangStart, ASWANG_START, resetAswangStart, setAswangStart, validateAswangStart } from './aswangStart';
import { armiesList } from './armies';
import { corruptedCount, activePortals } from './corruption';
import { ASWANG } from './gameSetup';
import { createOverworld, migrateOverworld } from './state';
import { hexDistance } from './world';
import { rosterOf } from '../battle/defs';

afterEach(() => resetAswangStart());
const aswangUnit = () => rosterOf(ASWANG).find((u) => u.classId !== null && !u.tags.includes('aswang_lord'))!;
const conquer = () => createOverworld(7, { mode: 'conquer', humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado' });

describe('Aswang starting configuration', () => {
  it('is undecided by default: nothing is invented (no Portal, army, corruption or territory)', () => {
    expect(ASWANG_START.status).toBe('undecided'); const s = conquer(); expect(s.portals ?? []).toHaveLength(0); expect(armiesList(s).some((a) => a.faction === ASWANG)).toBe(false); expect(corruptedCount(s)).toBe(0);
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
    expect(bad({ territory: { hexes: 5 } })).toMatch(/territory: not supported/); expect(bad({ army: [{ at: 'portal', squads: [{ unit: aswangUnit().id, soldiers: 1 }] }] })).toMatch(/no portals are configured/);
    setAswangStart({ status: 'configured', territory: 1 }); expect(() => conquer()).toThrow(/invalid Aswang start/);
  });
  it('Campaign Mode is unchanged by it, and the created content is saved once and not repeated', () => {
    setAswangStart({ status: 'configured', portals: { count: 1 } }); const c = createOverworld(7); expect(c.portals ?? []).toHaveLength(0);
    const s = conquer(); const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back.portals).toEqual(s.portals); expect(activePortals(back)).toHaveLength(1);
  });
});

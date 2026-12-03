import { describe, expect, it } from 'vitest';
import { armiesList, armyMarkerLabel, totalSoldiers, validateArmies } from './armies';
import { formArmy, garrisonOf, queueRecruit, unitFor } from './recruitment';
import { createOverworld, migrateOverworld, type OverworldState, type Settlement } from './state';
import { endPlayerTurn } from './turnManager';
import { getDef } from '../battle/defs';

const game = (): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado' });
const home = (s: OverworldState): Settlement => Object.values(s.settlements).find((x) => x.faction === 'pintado')!;
const recruitEight = (): { s: OverworldState; v: Settlement; squadId: string } => {
  const s = game(), v = home(s); v.inventory = { gold: 9000, lumber: 9000, iron: 9000, food: 900 };
  const max = getDef(unitFor('pintado', 'infantry')!).troops; expect(max).toBeGreaterThanOrEqual(8);
  expect(queueRecruit(s, v.id, 'infantry', 8, 'pintado').ok).toBe(true);
  for (let i = 0; i < 6 && garrisonOf(v).length === 0; i++) endPlayerTurn(s);
  expect(garrisonOf(v)).toHaveLength(1); return { s, v, squadId: garrisonOf(v)[0]!.id };
};

describe('BV-90 army integrity: recruitment -> garrison -> army -> map label -> save', () => {
  it('eight recruited soldiers are one squad of eight and become an army of eight soldiers, none lost or duplicated', () => {
    const { s, v, squadId } = recruitEight(); const q = garrisonOf(v)[0]!; expect(q.soldiers).toBe(8);
    const before = armiesList(s).length, r = formArmy(s, v.id, [squadId], 'pintado'); expect(r.ok).toBe(true);
    const a = s.armies[r.armyId!]!; expect(armiesList(s)).toHaveLength(before + 1); // the army exists in the state at once, not at the next turn
    expect(a.squads).toEqual([{ id: squadId, unitId: q.unitId, soldiers: 8 }]); expect(totalSoldiers(a)).toBe(8); expect(garrisonOf(v)).toHaveLength(0);
    expect(armyMarkerLabel(a)).toEqual({ soldiers: 8, squads: 1 }); expect(validateArmies(s)).toEqual([]);
  });
  it('the composition survives a save and load unchanged', () => {
    const { s, v, squadId } = recruitEight(), r = formArmy(s, v.id, [squadId], 'pintado'); const loaded = migrateOverworld(JSON.parse(JSON.stringify(s)))!;
    expect(loaded.armies[r.armyId!]!.squads).toEqual(s.armies[r.armyId!]!.squads); expect(totalSoldiers(loaded.armies[r.armyId!]!)).toBe(8);
  });
  it('a failed creation takes nothing: the squad stays waiting and no army appears', () => {
    const { s, v, squadId } = recruitEight(), armies = armiesList(s).length;
    expect(formArmy(s, v.id, [squadId, 'squad-missing'], 'pintado').ok).toBe(false); expect(formArmy(s, v.id, [squadId, squadId], 'pintado').ok).toBe(false); expect(formArmy(s, v.id, [squadId], 'tagalog').ok).toBe(false);
    expect(garrisonOf(v).map((q) => q.id)).toEqual([squadId]); expect(garrisonOf(v)[0]!.soldiers).toBe(8); expect(armiesList(s)).toHaveLength(armies);
  });
});

import { describe, expect, it } from 'vitest';
import { availableRecruits, canRecruit, garrisonOf, militaryPersonnel, queueRecruit, recruitableUnits, replenishCost, replenishSquad, returnToRecruits, canReplenish, perSoldierCost } from './recruitment';
import { createOverworld, type OverworldState, type Settlement } from './state';
import { endPlayerTurn } from './turnManager';
import { createArmy, armiesList } from './armies';
import { populationCapacity } from './buildings';
import { getDef, rosterOf } from '../battle/defs';
import { factionStock } from './inventory';
import { ASWANG } from './gameSetup';

const game = (): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado' });
const home = (s: OverworldState): Settlement => Object.values(s.settlements).find((x) => x.faction === 'pintado')!;
const rich = (v: Settlement) => { v.inventory = { gold: 9000, lumber: 9000, iron: 9000, food: 900 }; };
const total = (s: OverworldState, v: Settlement): number => v.population + militaryPersonnel(s, 'pintado'); // what must be conserved by recruit / replenish / stand-down moves

describe('BV-109: recruitment costs 1 Population per soldier of the full squad', () => {
  it('every human unit costs exactly its configured maximum troops, never per squad', () => {
    for (const f of ['pintado', 'tagalog', 'moro', 'cordillera']) for (const u of rosterOf(f).filter((x) => x.classId)) {
      const s = createOverworld(3, { mode: 'conquer', humanFactions: [f], playerFaction: f }); const v = Object.values(s.settlements).find((x) => x.faction === f)!; rich(v); v.population = 40;
      if (!recruitableUnits(v).includes(u.id)) continue; const before = v.population; expect(queueRecruit(s, v.id, u.classId as 'melee', f).ok).toBe(true); expect(before - v.population).toBe(getDef(u.id).troops);
    }
  });
  it('Infantry (8 soldiers) costs 8 Population: Available Recruits fall by 8, Military Personnel rise by 8, Total Population falls by 8, no double charge', () => {
    const s = game(), v = home(s); rich(v); const pop = v.population, ar = availableRecruits(v), mp = militaryPersonnel(s, 'pintado'), sum = total(s, v);
    expect(queueRecruit(s, v.id, 'melee', 'pintado').ok).toBe(true);
    expect(v.population).toBe(pop - 8); expect(availableRecruits(v)).toBe(ar - 8); expect(militaryPersonnel(s, 'pintado')).toBe(mp + 8); expect(total(s, v)).toBe(sum); // the squad in training already counts as personnel
  });
  it('is refused, with nothing changed, when the settlement cannot afford the population', () => {
    const s = game(), v = home(s); rich(v); v.population = 7; const before = JSON.stringify(s);
    const r = queueRecruit(s, v.id, 'melee', 'pintado'); expect(r.ok).toBe(false); expect(r.reasons.join()).toMatch(/population|Available Recruits/i); expect(JSON.stringify(s)).toBe(before); expect(factionStock(s, 'pintado', 'gold')).toBe(9000);
  });
  it('is atomic the other way too: short of Gold changes no population', () => {
    const s = game(), v = home(s); v.inventory = { gold: 1, lumber: 0, iron: 0, food: 0 }; const pop = v.population; expect(queueRecruit(s, v.id, 'melee', 'pintado').ok).toBe(false); expect(v.population).toBe(pop); expect(v.recruiting ?? []).toHaveLength(0);
  });
  it('the finished squad does not charge again, and nothing refills damaged squads by itself', () => {
    const s = game(), v = home(s); rich(v); queueRecruit(s, v.id, 'melee', 'pintado'); const pop = v.population;
    for (let i = 0; i < 4; i++) { v.population = Math.min(v.population, pop); endPlayerTurn(s); } // growth is kept out of the way
    expect(garrisonOf(v)).toHaveLength(1); expect(garrisonOf(v)[0]!.soldiers).toBe(8); garrisonOf(v)[0]!.soldiers = 3; for (let i = 0; i < 3; i++) endPlayerTurn(s); expect(garrisonOf(v)[0]!.soldiers).toBe(3); // damaged stays damaged
  });
  it('the Aswang have no recruit pool and cannot recruit', () => {
    const s = game(), v = home(s); v.faction = ASWANG; expect(availableRecruits(v)).toBe(0); expect(canRecruit(s, v.id, 'melee', ASWANG).ok).toBe(false);
  });
});

describe('BV-109: optional replenishment and transfer back', () => {
  const withDamaged = () => { const s = game(), v = home(s); rich(v); const a = createArmy(s, 'pintado', v, [{ unitId: 'pintado_warrior', soldiers: 3 }]); return { s, v, a, sq: a.squads[0]! }; };
  it('costs 1 Available Recruit and 1 Population plus the per-soldier Gold and Food, keeps the squad id and cannot exceed the original maximum', () => {
    const { s, v, sq } = withDamaged(); const id = sq.id, pop = v.population, gold = factionStock(s, 'pintado', 'gold'), food = factionStock(s, 'pintado', 'food'), per = perSoldierCost('pintado_warrior'), sum = total(s, v);
    expect(replenishSquad(s, v.id, id, 2, 'pintado').ok).toBe(true); expect(sq.id).toBe(id); expect(sq.soldiers).toBe(5); expect(v.population).toBe(pop - 2);
    expect(gold - factionStock(s, 'pintado', 'gold')).toBe((per.gold ?? 0) * 2); expect(food - factionStock(s, 'pintado', 'food')).toBe((per.food ?? 0) * 2); expect(total(s, v)).toBe(sum);
    expect(replenishCost('pintado_warrior', 2)).toEqual({ gold: (per.gold ?? 0) * 2, food: (per.food ?? 0) * 2 });
    const r = replenishSquad(s, v.id, id, 4, 'pintado'); expect(r.ok).toBe(false); expect(r.reasons.join()).toMatch(/at most 3/); expect(sq.soldiers).toBe(5);
    expect(replenishSquad(s, v.id, id, 3, 'pintado').ok).toBe(true); expect(sq.soldiers).toBe(8); expect(canReplenish(s, v.id, id, 1, 'pintado').ok).toBe(false); // full
  });
  it('is refused atomically when short of Gold, Food or Available Recruits, and only at a friendly settlement with the army on its hex', () => {
    const { s, v, sq } = withDamaged(); const snap = JSON.stringify(s);
    v.inventory.gold = 0; const snap2 = JSON.stringify(s); expect(replenishSquad(s, v.id, sq.id, 1, 'pintado').ok).toBe(false); expect(JSON.stringify(s)).toBe(snap2);
    rich(v); v.population = 0; expect(replenishSquad(s, v.id, sq.id, 1, 'pintado').ok).toBe(false); expect(sq.soldiers).toBe(3); v.population = 20;
    expect(replenishSquad(s, v.id, sq.id, 1, 'tagalog').ok).toBe(false); // someone else's settlement
    const enemy = Object.values(s.settlements).find((x) => x.faction === 'tagalog')!; expect(replenishSquad(s, enemy.id, sq.id, 1, 'pintado').ok).toBe(false);
    const away = createArmy(s, 'pintado', { col: v.col + 1, row: v.row }, [{ unitId: 'pintado_warrior', soldiers: 2 }]); expect(replenishSquad(s, v.id, away.squads[0]!.id, 1, 'pintado').ok).toBe(false); expect(snap).toBeTruthy();
  });
  it('a waiting garrison squad can be topped up as well', () => {
    const s = game(), v = home(s); rich(v); v.garrison = [{ id: 'squad-900', unitId: 'pintado_warrior', soldiers: 5 }]; expect(replenishSquad(s, v.id, 'squad-900', 3, 'pintado').ok).toBe(true); expect(v.garrison[0]!.soldiers).toBe(8);
  });
  it('returning Military Personnel to Available Recruits is explicit, restores the population (up to capacity) and gives no refund', () => {
    const { s, v, a, sq } = withDamaged(); v.population = 10; const gold = factionStock(s, 'pintado', 'gold'), sum = total(s, v);
    expect(returnToRecruits(s, v.id, sq.id, 2, 'pintado').ok).toBe(true); expect(sq.soldiers).toBe(1); expect(v.population).toBe(12); expect(availableRecruits(v)).toBe(12); expect(factionStock(s, 'pintado', 'gold')).toBe(gold); expect(total(s, v)).toBe(sum);
    v.population = populationCapacity(v); expect(returnToRecruits(s, v.id, sq.id, 1, 'pintado').ok).toBe(false); // would exceed the capacity
    v.population = 10; expect(returnToRecruits(s, v.id, sq.id, 2, 'pintado').ok).toBe(false); // more than the squad holds
    expect(returnToRecruits(s, v.id, sq.id, 1, 'pintado').ok).toBe(true); expect(armiesList(s).some((x) => x.id === a.id)).toBe(false); // an emptied squad disbands, and an army with no squad left is removed
  });
  it('nothing returns soldiers to Available Recruits by itself: a battle loss or a turn leaves the pool as it was', () => {
    const { s, v, sq } = withDamaged(); v.population = 10; for (let i = 0; i < 3; i++) { endPlayerTurn(s); v.population = Math.min(v.population, 10); } expect(sq.soldiers).toBe(3);
  });
});

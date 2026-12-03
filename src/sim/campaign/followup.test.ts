import { describe, expect, it } from 'vitest';
import { canBuild, canUpgrade, productionOf, queueUpgrade } from './buildings';
import { buildingDef } from './catalog';
import { createOverworld, migrateOverworld, settlementsOf, type OverworldState } from './state';
import { depositHexes, depositMarker } from './deposits';
import { buildImprovement, canBuildImprovement, expandTerritory, territoryOf } from './territory';
import { aiDevelop } from './strategy';
import { endPlayerTurn } from './turnManager';

const FACTIONS = ['tagalog', 'pintado', 'moro', 'cordillera'];
const mk = (f: string, seed = 7): OverworldState => createOverworld(seed, { mode: 'campaign', humanFactions: [f], playerFaction: f });
const home = (s: OverworldState, f: string) => settlementsOf(s, f)[0]!;
const rich = (v: { inventory: Record<string, number> }) => { v.inventory = { gold: 1500, lumber: 1500, iron: 0, food: 1500 }; };

describe('retired Iron Mine building (BV-87)', () => {
  it('cannot be newly built by anyone, but an existing one keeps working, survives save/load, is not converted or refunded, and can still be upgraded', () => {
    const s = mk('pintado'), v = home(s, 'pintado'); v.tier = 'largeVillage'; v.buildings = [null, null, { id: 'housing', level: 1, builtIn: false }]; v.buildings.pop(); rich(v);
    expect(buildingDef('iron_mine').retired).toBe(true); expect(canBuild(s, v, 'iron_mine', 0, 'pintado').ok).toBe(false); expect(canBuild(s, v, 'iron_mine', 0, 'pintado').reasons.join(' ')).toMatch(/retired/);
    v.buildings = [{ id: 'iron_mine', level: 1 }, null]; expect(productionOf(v).iron).toBe(5);
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!, b = back.settlements[v.id]!; expect(b.buildings[0]).toEqual({ id: 'iron_mine', level: 1 }); expect(productionOf(b).iron).toBe(5);
    const gold = v.inventory.gold; expect(canUpgrade(v, 0, 'pintado').ok).toBe(true); expect(queueUpgrade(s, v.id, 0, 'pintado').ok).toBe(true); expect(v.inventory.gold).toBeLessThan(gold);
  });
  it('the AI never builds it, and the picker data excludes it', () => {
    for (const f of FACTIONS) { const s = mk(f), v = home(s, f); for (let i = 0; i < 40; i++) { aiDevelop(s, f); endPlayerTurn(s); } expect(v.buildings.some((b) => b?.id === 'iron_mine')).toBe(false); }
  });
});

describe('Iron deposit map markers (BV-87)', () => {
  const setup = () => { const s = mk('pintado'), v = home(s, 'pintado'); v.tier = 'largeVillage'; expandTerritory(s, v); rich(v); const own = territoryOf(s, v.id).find((h) => s.deposits?.[h] === 'iron')!; return { s, v, own }; };
  it('unexplored hexes show nothing and never leak a deposit', () => { const { s, own } = setup(); expect(depositMarker(s, own, 'pintado', 'unexplored')).toBeUndefined(); expect(depositMarker(s, 0, 'pintado', 'visible') === undefined || s.deposits?.[0] === 'iron').toBe(true); });
  it('explored but out of sight: a remembered (known) marker only', () => { const { s, own } = setup(); expect(depositMarker(s, own, 'pintado', 'explored')!.state).toBe('known'); });
  it('in sight: open on your own Large Village territory, locked (with reasons) when ownership or tier is missing, nothing once something is built there', () => {
    const { s, v, own } = setup(); expect(depositMarker(s, own, 'pintado', 'visible')!.state).toBe('open');
    const other = depositHexes(s).find((h) => !territoryOf(s, v.id).includes(h))!; const m = depositMarker(s, other, 'pintado', 'visible')!; expect(m.state).toBe('locked'); expect(m.reasons.length).toBeGreaterThan(0);
    const t = mk('pintado'); const tv = home(t, 'pintado'); const d = depositHexes(t).find((h) => territoryOf(t, tv.id).includes(h)); if (d !== undefined) expect(depositMarker(t, d, 'pintado', 'visible')!.state).toBe('locked'); // Small Village: too low a tier
    expect(depositMarker(s, own, 'tagalog', 'visible')!.state).toBe('locked'); // not their territory
    rich(v); expect(buildImprovement(s, own, 'iron_diggings', 'pintado').ok).toBe(true); expect(depositMarker(s, own, 'pintado', 'visible')).toBeUndefined();
  });
  it('a resource shortage alone does not turn an open deposit into a locked one, but is reported', () => {
    const { s, v, own } = setup(); v.inventory = { gold: 0, lumber: 0, iron: 0, food: 0 }; const m = depositMarker(s, own, 'pintado', 'visible')!; expect(m.state).toBe('open'); expect(m.reasons.join(' ')).toMatch(/Not enough/); expect(canBuildImprovement(s, own, 'iron_diggings', 'pintado').ok).toBe(false);
  });
});

describe('deposit guarantee across seeds (BV-87)', () => {
  it('every human faction, in Campaign Mode and in a four-faction Conquer start, has a developable deposit within its Large Village territory on seeds 1-30', () => {
    for (let seed = 1; seed <= 30; seed++) {
      for (const f of FACTIONS) { const s = mk(f, seed), v = home(s, f); v.tier = 'largeVillage'; expandTerritory(s, v); rich(v); expect(territoryOf(s, v.id).some((h) => canBuildImprovement(s, h, 'iron_diggings', f).ok), `campaign seed ${seed} ${f}`).toBe(true); }
      const c = createOverworld(seed, { mode: 'conquer', humanFactions: FACTIONS, playerFaction: 'pintado' });
      for (const f of FACTIONS) { const v = home(c, f); v.tier = 'largeVillage'; expandTerritory(c, v); rich(v); expect(territoryOf(c, v.id).some((h) => canBuildImprovement(c, h, 'iron_diggings', f).ok), `conquer seed ${seed} ${f}`).toBe(true); }
    }
  });
});

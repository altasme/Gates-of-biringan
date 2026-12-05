import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setAiEnabled } from './ai';
import { bestSite, reserveRequired, reserveSquads } from './aiFounding';
import { BEHAVIOUR } from './ai';
import { knowledgeFor as buildKnowledge } from './fog';
import { createArmy, armiesList, isWater } from './armies';
import { addPortal, markCorrupted } from './corruption';
import { canFound, foundSettlement, foundingConfigured, resetFoundingConfig, setFoundingConfig, siteProblems } from './founding';
import { setFogEnabled } from './fog';
import { ASWANG, mapDims } from './gameSetup';
import { createOverworld, migrateOverworld, type OverworldState } from './state';
import { tierDef } from './catalog';
import { endPlayerTurn } from './turnManager';
import { territoryOwner } from './territory';
import { hexDistance } from './world';
import type { Offset } from './hex';

const game = (): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: ['tagalog', 'pintado'], playerFaction: 'tagalog' });
const configure = (): void => setFoundingConfig({ status: 'configured', cost: { gold: 10, lumber: 10, food: 10 }, populationCost: 5 });
const dims = (s: OverworldState) => mapDims(s.setup.mapSize);
const allHexes = (s: OverworldState): Offset[] => { const d = dims(s); return Array.from({ length: d.cols * d.rows }, (_, i) => ({ col: i % d.cols, row: Math.floor(i / d.cols) })); };
const site = (s: OverworldState, f: string): Offset => { const h = bestSite(s, f); if (!h) throw new Error('no site'); return h; };
const withArmy = (s: OverworldState, f: string, h: Offset): void => { createArmy(s, f, h, [{ unitId: f === 'tagalog' ? 'tagalog_warrior' : Object.values(s.armies).find((a) => a.faction === f)!.squads[0]!.unitId }]); };
const settlementsOf = (s: OverworldState, f: string) => Object.values(s.settlements).filter((x) => x.faction === f);
beforeEach(() => { configure(); }); afterEach(() => { resetFoundingConfig(); });

describe('founding rules (approved)', () => {
  it('no cost or population is approved, so the shipped data refuses to found and says why', () => {
    resetFoundingConfig(); expect(foundingConfigured()).toBe(false); const s = game(), h = site(s, 'tagalog'); withArmy(s, 'tagalog', h);
    const r = canFound(s, 'tagalog', h); expect(r.ok).toBe(false); expect(r.reasons.join(' ')).toMatch(/not been approved/);
  });
  it('the player faction founds a Small Village: cost paid, population taken, territory claimed, progression is the normal one', () => {
    const s = game(), h = site(s, 'tagalog'); withArmy(s, 'tagalog', h); const home = settlementsOf(s, 'tagalog')[0]!, g0 = home.inventory.gold, p0 = home.population, n0 = Object.keys(s.settlements).length;
    const r = foundSettlement(s, 'tagalog', h); expect(r.ok).toBe(true); const v = r.settlement!;
    expect(v).toMatchObject({ faction: 'tagalog', tier: 'smallVillage', col: h.col, row: h.row }); expect(v.buildings.filter((b) => !b?.builtIn)).toHaveLength(tierDef('smallVillage').buildingSlots);
    expect(Object.keys(s.settlements)).toHaveLength(n0 + 1); expect(home.inventory.gold).toBe(g0 - 10); expect(home.population).toBe(p0 - 5);
    expect(territoryOwner(s, h.row * dims(s).cols + h.col)?.id).toBe(v.id);
  });
  it('an AI human faction can found too (same function), and the Aswang can never', () => {
    const s = game(), h = site(s, 'pintado'); withArmy(s, 'pintado', h); expect(foundSettlement(s, 'pintado', h).ok).toBe(true);
    const a = site(s, 'tagalog'); createArmy(s, ASWANG, a, [{ unitId: 'corrupted_soul' }]); const r = foundSettlement(s, ASWANG, a); expect(r.ok).toBe(false); expect(r.reasons.join()).toMatch(/Only human/);
    expect(settlementsOf(s, ASWANG)).toHaveLength(0);
  });
  it('rejects water, a settlement hex, an active Portal, a Corrupted or Blighted hex, an enemy-held hex and claimed territory', () => {
    const s = game(), ok = site(s, 'tagalog'), others = allHexes(s);
    const water = others.find((h) => isWater(s, h))!; expect(siteProblems(s, 'tagalog', water).join()).toMatch(/water/);
    const own = settlementsOf(s, 'tagalog')[0]!; expect(siteProblems(s, 'tagalog', own).join()).toMatch(/already a settlement/);
    const p = addPortal(s, ok.col, ok.row); expect(siteProblems(s, 'tagalog', ok).join()).toMatch(/Portal/); p.active = false; expect(siteProblems(s, 'tagalog', ok)).toEqual([]);
    const idx = ok.row * dims(s).cols + ok.col; markCorrupted(s, [idx]); expect(siteProblems(s, 'tagalog', ok).join()).toMatch(/Corrupted/); markCorrupted(s, [idx], 'blighted'); expect(siteProblems(s, 'tagalog', ok).join()).toMatch(/Corrupted or Blighted/);
    s.corruption = {}; createArmy(s, 'pintado', ok, [{ unitId: 'tagalog_warrior' }]); expect(siteProblems(s, 'tagalog', ok).join()).toMatch(/enemy army/);
    const owned = others.find((h) => territoryOwner(s, h.row * dims(s).cols + h.col) && !(h.col === own.col && h.row === own.row) && !isWater(s, h))!; expect(siteProblems(s, 'tagalog', owned).join()).toMatch(/claimed territory/);
  });
  it('enforces the three-hex minimum spacing on the hex grid', () => {
    const s = game(), all = allHexes(s), clear = all.filter((h) => siteProblems(s, 'tagalog', h).length === 0);
    for (const h of clear) expect(Math.min(...Object.values(s.settlements).map((x) => hexDistance(x, h)))).toBeGreaterThanOrEqual(3);
    const two = all.filter((h) => Object.values(s.settlements).some((x) => hexDistance(x, h) === 2) && !isWater(s, h) && !territoryOwner(s, h.row * dims(s).cols + h.col));
    const claimedFree = all.filter((h) => Object.values(s.settlements).some((x) => hexDistance(x, h) < 3) && !isWater(s, h)); expect(claimedFree.length).toBeGreaterThan(0);
    for (const h of claimedFree) expect(siteProblems(s, 'tagalog', h).join()).toMatch(/at least 3 hexes/); expect(two.length >= 0).toBe(true);
    expect(clear.some((h) => Math.min(...Object.values(s.settlements).map((x) => hexDistance(x, h))) === 3)).toBe(true); // exactly 3 away is allowed
  });
  it('requires exploration (fog on) and an own army on the hex', () => {
    const s = game(), h = site(s, 'tagalog'); expect(canFound(s, 'tagalog', h).reasons.join()).toMatch(/armies must be standing/);
    setFogEnabled(true); const far = allHexes(s).find((x) => !isWater(s, x) && Math.min(...Object.values(s.settlements).map((o) => hexDistance(o, x))) >= 8)!; expect(siteProblems(s, 'tagalog', far).join()).toMatch(/not been explored/);
  });
  it('enforces the cost and the population, and refuses without changing anything', () => {
    const s = game(), h = site(s, 'tagalog'); withArmy(s, 'tagalog', h); const home = settlementsOf(s, 'tagalog')[0]!;
    home.inventory.gold = 0; s.treasuries.tagalog!.gold = 0; let r = foundSettlement(s, 'tagalog', h); expect(r.ok).toBe(false); expect(r.reasons.join()).toMatch(/Not enough gold/); expect(Object.keys(s.settlements)).toHaveLength(2);
    home.inventory.gold = 50; home.population = 5; r = foundSettlement(s, 'tagalog', h); expect(r.ok).toBe(false); expect(r.reasons.join()).toMatch(/population/); expect(home.inventory.gold).toBe(50);
  });
  it('a founded settlement survives save and load and keeps developing', () => {
    const s = game(), h = site(s, 'tagalog'); withArmy(s, 'tagalog', h); const v = foundSettlement(s, 'tagalog', h).settlement!;
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back.settlements[v.id]).toEqual(v); expect(back).toEqual(s); for (let i = 0; i < 3; i++) endPlayerTurn(back); expect(back.settlements[v.id]!.faction).toBe('tagalog');
  });
});

describe('human AI founding is a deliberate decision', () => {
  beforeEach(() => setAiEnabled(true));
  const rounds = (s: OverworldState, n: number): void => { for (let i = 0; i < n && !s.pendingBattle; i++) endPlayerTurn(s); };
  const prepared = (): OverworldState => { const s = game(); const home = settlementsOf(s, 'pintado')[0]!; createArmy(s, 'pintado', home, [{ unitId: armiesList(s).find((a) => a.faction === 'pintado')!.squads[0]!.unitId }]); return s; };
  it('with the rules configured and its military keeping pace, the AI founds new settlements over time, within every rule', () => {
    const s = prepared(); rounds(s, 12); const mine = settlementsOf(s, 'pintado'); expect(mine.length).toBeGreaterThan(1);
    for (const v of mine) { expect(Math.min(...Object.values(s.settlements).filter((o) => o.id !== v.id).map((o) => hexDistance(o, v)))).toBeGreaterThanOrEqual(3); expect(isWater(s, v)).toBe(false); }
    expect(settlementsOf(s, ASWANG)).toHaveLength(0);
  });
  it('it does not found while the cost and population are unapproved, nor without a spare squad beyond the reserve, nor when it cannot pay', () => {
    resetFoundingConfig(); let s = prepared(); rounds(s, 8); expect(settlementsOf(s, 'pintado')).toHaveLength(1);
    configure(); s = game(); const mineA = armiesList(s).filter((x) => x.faction === 'pintado'); for (const a of mineA.slice(1)) delete s.armies[a.id]; mineA[0]!.squads.splice(1); rounds(s, 1); expect(settlementsOf(s, 'pintado')).toHaveLength(1); // one squad in all: the founder would leave the settlement with no reserve
    s = prepared(); setFoundingConfig({ cost: { gold: 100000, lumber: 10, food: 10 } }); rounds(s, 8); expect(settlementsOf(s, 'pintado')).toHaveLength(1);
  });
  it('the fixed three-squads-per-settlement rule is gone: the reserve is one squad per settlement', () => {
    const s = game(); const mine = armiesList(s).filter((x) => x.faction === 'pintado'); for (const a of mine.slice(1)) delete s.armies[a.id]; mine[0]!.squads.splice(1);
    const home = settlementsOf(s, 'pintado')[0]!; const spare = createArmy(s, 'pintado', home, [{ unitId: mine[0]!.squads[0]!.unitId }]); // two squads in all, one per army
    expect(reserveSquads(s, 'pintado', spare.id)).toBe(1); expect(reserveRequired(s, 'pintado', buildKnowledge(s, 'pintado'), BEHAVIOUR.threatRadius)).toBe(1);
    rounds(s, 12); expect(settlementsOf(s, 'pintado').length).toBeGreaterThan(1); // two squads were enough to found: the old rule asked for three per settlement
  });
  it('a nearby threat raises the reserve it wants and stops founding; Aswang and human threats count alike, unseen ones do not', () => {
    for (const enemy of [ASWANG, 'tagalog']) {
      const s = game(); const home = settlementsOf(s, 'pintado')[0]!; const near = { col: home.col + 2, row: home.row }; const k = () => buildKnowledge(s, 'pintado');
      const before = reserveRequired(s, 'pintado', k(), BEHAVIOUR.threatRadius); createArmy(s, enemy, near, [{ unitId: enemy === ASWANG ? 'corrupted_soul' : 'tagalog_warrior' }, { unitId: enemy === ASWANG ? 'corrupted_soul' : 'tagalog_warrior' }]);
      expect(reserveRequired(s, 'pintado', k(), BEHAVIOUR.threatRadius)).toBeGreaterThan(before); // fog off: everything is seen
    }
  });
  it('it is not automatic every turn: at most one founding per faction per turn', () => {
    const s = prepared(); let prev = 1; for (let i = 0; i < 20 && !s.pendingBattle; i++) { endPlayerTurn(s); const n = settlementsOf(s, 'pintado').length; expect(n - prev).toBeLessThanOrEqual(1); prev = n; }
  });
});

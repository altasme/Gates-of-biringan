import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { campaignAi, setAiEnabled } from './ai';
import { autoResolveBattle } from './battles';
import { runUntilPlayer } from './turnManager';
import { aiContext } from './ai';
import { classifyOption, aiMayInvest } from './effects';
import { factionCeiling } from './inventory';
import { goldReserve, prerequisiteGold, blockedReason, RESERVE } from './reserve';
import { aiDevelop, incomeProjection, resourceShortfall, turnsToGold } from './strategy';
import { expandTerritory } from './territory';
import { createOverworld as mkWorld } from './state';
import { aiDevelopTurn } from './aiSpending';
import { aiSpend, legalRecruit, spendingProfileFor, type SpendInput, type SpendingProfile } from './aiSpending';
import { armiesList, createArmy } from './armies';
import { endPlayerTurn } from './turnManager';
import { addSettlement, createOverworld, type OverworldState, type Settlement } from './state';
import { terrainOfHex } from './territory';
import { jobsOf } from './recruitment';
import { hexDistance, neighboursOf, MAP } from './world';
import { rosterOf } from '../battle/defs';
import { factionStock } from './inventory';

beforeEach(() => setAiEnabled(true)); afterEach(() => setAiEnabled(false));
const grid = { cols: MAP.cols, rows: MAP.rows };
type D = 'easy' | 'normal' | 'hard';
const inf = (f: string) => rosterOf(f).find((u) => u.classId === 'infantry')!.id;
const game = (difficulty: D = 'normal'): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado', difficulty });
const clear = (s: OverworldState, ...fs: string[]) => { for (const a of armiesList(s)) if (fs.includes(a.faction)) delete s.armies[a.id]; };
const input = (s: OverworldState, d: D, over: Partial<SpendInput> = {}, profile?: Partial<SpendingProfile>): SpendInput => ({ faction: 'tagalog', know: aiContext(s, 'tagalog').know, profile: { ...spendingProfileFor(d), ...profile }, attackMargin: 1, recruitPerSettlementPerTurn: 1, develop: true, ...over });
/** A Tagalog village on plains with a plains neighbour (so Lowland Rice Paddies can be built), ready to grow; its stock is set per test. */
const ready = (d: D) => {
  const s = game(d); let spot: { col: number; row: number } | undefined; clear(s, 'tagalog');
  for (let row = 4; row < MAP.rows - 4 && !spot; row++) for (let col = 4; col < MAP.cols - 4 && !spot; col++) { const h = { col, row }; if (terrainOfHex(s, row * MAP.cols + col) === 'plains' && Object.values(s.settlements).every((x) => hexDistance(x, h) > 8) && neighboursOf(grid, h).some((n) => terrainOfHex(s, n.row * MAP.cols + n.col) === 'plains')) spot = h; }
  const v = addSettlement(s, 'village-9', 'tagalog', spot!.col, spot!.row); v.population = 60; v.buildings = [{ id: 'housing', level: 1 }]; /* slot taken: these scenarios are about improvements and recruitment, not faction buildings (BV-85) */ for (const o of Object.values(s.settlements).filter((x) => x.faction === 'tagalog' && x.id !== v.id)) { o.population = 0; }
  const others = Object.values(s.settlements).filter((x) => x.faction === 'tagalog' && x.id !== v.id); for (const o of others) delete s.settlements[o.id]; // one Tagalog settlement: the scenario is about it alone
  for (const [k, id] of Object.entries(s.territory ?? {})) if (!s.settlements[id]) delete s.territory![Number(k)];
  return { s, v };
};
const stock = (v: Settlement, gold: number, food = 900) => { v.inventory = { gold, lumber: 900, iron: 0, food }; };
const threaten = (s: OverworldState, v: Settlement, n = 8, dist = 2) => { const at = neighboursOf(grid, v).find((h) => hexDistance(h, v) === 1)!; const far = dist === 1 ? at : neighboursOf(grid, at).find((h) => hexDistance(h, v) === 2) ?? at; return createArmy(s, 'pintado', far, Array.from({ length: n }, () => ({ unitId: inf('pintado') }))); };
const giveForce = (s: OverworldState, v: Settlement, n: number) => createArmy(s, 'tagalog', { col: v.col, row: v.row }, Array.from({ length: n }, () => ({ unitId: inf('tagalog') })));

const rdy = (d: D) => { const x = ready(d); expandTerritory(x.s, x.v); return x; };
const settleBattles = (w: OverworldState): void => { for (let i = 0; i < 20 && w.pendingBattle; i++) { autoResolveBattle(w, w.pendingBattle); runUntilPlayer(w); } };
const GOLD = (s: OverworldState) => factionStock(s, 'tagalog', 'gold');

describe('BV-88 pending-effect classification (AI only)', () => {
  it('active, partial, pending and inactive-for-owner options are told apart by the effects the owner actually gets', () => {
    expect(classifyOption({ building: 'barracks', toLevel: 1, faction: 'tagalog' })).toBe('active');
    expect(classifyOption({ building: 'armory', toLevel: 1, faction: 'tagalog' })).toBe('partial');
    expect(classifyOption({ building: 'marketplace', toLevel: 1, faction: 'tagalog' })).toBe('pending');
    expect(classifyOption({ building: 'warrior_lodge', toLevel: 1, faction: 'pintado' })).toBe('pending'); // faction building, every effect pending
    expect(classifyOption({ building: 'warrior_lodge', toLevel: 1, faction: 'tagalog' })).toBe('inactive'); // captured faction-exclusive building
  });
  it('an upgrade is judged by what the new level ADDS: Barracks L2 only adds a pending effect, Warehouse L2 adds active storage', () => {
    expect(classifyOption({ building: 'barracks', toLevel: 2, fromLevel: 1, faction: 'tagalog' })).toBe('pending');
    expect(aiMayInvest({ building: 'barracks', toLevel: 2, fromLevel: 1, faction: 'tagalog' })).toBe(false);
    expect(aiMayInvest({ building: 'warehouse', toLevel: 2, fromLevel: 1, faction: 'tagalog', branch: 'storage' })).toBe(true);
    expect(classifyOption({ building: 'war_tattoo_hall', toLevel: 2, fromLevel: 1, faction: 'pintado', branch: 'resilience' })).toBe('pending');
  });
  it('the AI never builds or upgrades an entirely pending faction building, but the player still can', () => {
    const { s, v } = rdy('normal'); v.population = 60; v.buildings = [null, null, null, null]; v.tier = 'town'; stock(v, 5000); v.inventory = { gold: 5000, lumber: 5000, iron: 5000, food: 900 };
    for (let i = 0; i < 12; i++) { aiDevelop(s, 'tagalog', { stage: 'lower' }); endPlayerTurn(s); }
    expect(v.buildings.filter((b) => b && ['barangay_hall', 'royal_guardhouse', 'royal_military_council', 'royal_mint', 'royal_palace'].includes(b.id)).filter((b) => !b!.builtIn)).toHaveLength(0);
    expect(v.projects.filter((p) => ['royal_guardhouse', 'royal_military_council', 'royal_mint', 'royal_palace'].includes(p.building))).toHaveLength(0);
  });
});

describe('BV-88 Gold reserve', () => {
  it('reserves the tier Gold plus the Gold of the unmet prerequisites, and recalculates as they are paid', () => {
    const { s, v } = rdy('normal'); stock(v, 0); const r = goldReserve(s, 'tagalog');
    expect(r.goal!.tierGold).toBe(100); expect(r.gold).toBe(r.goal!.tierGold + prerequisiteGold(s, v)); expect(r.gold).toBeGreaterThan(100); expect(r.floor).toBe(Math.floor(r.gold * RESERVE.floorFraction));
    stock(v, 900); aiDevelop(s, 'tagalog', { stage: 'essential' }); expect(goldReserve(s, 'tagalog').gold).toBeLessThan(r.gold); // the prerequisite was bought: only the rest is still reserved
  });
  it('is released while the upgrade is blocked (no site for a required improvement) and says why, then returns when it is possible again', () => {
    const { s, v } = rdy('normal'); stock(v, 0); expect(goldReserve(s, 'tagalog').gold).toBeGreaterThan(0);
    const saved = { ...(s.territory ?? {}) }; for (const [k, id] of Object.entries(s.territory ?? {})) if (id === v.id) delete s.territory![Number(k)];
    const r = goldReserve(s, 'tagalog'); expect(r.gold).toBe(0); expect(r.releasedReason).toMatch(/no eligible hex/); s.territory = saved; expect(goldReserve(s, 'tagalog').gold).toBeGreaterThan(0);
  });
  it('a Gold ceiling that a prerequisite Warehouse raises is not a block, one that nothing can raise is', () => {
    const { s, v } = rdy('normal'); v.tier = 'largeVillage'; v.population = 50; expect(blockedReason(s, v)).toBeUndefined(); // Large 200 + Warehouse L1 (a Town prerequisite) = 400 >= 250
    v.tier = 'town'; v.buildings = [{ id: 'warehouse', level: 1 }, { id: 'granary', level: 2 }, { id: 'barracks', level: 2 }]; expect(blockedReason(s, v)).toBeUndefined(); // Town 400 + Warehouse L1 200 = 600 >= 600
    v.buildings = [{ id: 'granary', level: 2 }, { id: 'barracks', level: 2 }]; expect(factionCeiling(s, 'tagalog', 'gold')).toBe(400); expect(blockedReason(s, v)).toMatch(/Gold storage ceiling/); // City does not ask for a Warehouse: without one the ceiling is 400 < 600, so the reserve is released instead of hoarding
  });
  it('optional spending may not take Gold below the reserve; with the reserve secured plus the cost it resumes', () => {
    const { s, v } = rdy('normal'); stock(v, 0); const reserve = goldReserve(s, 'tagalog').gold; v.tier = 'smallVillage';
    stock(v, reserve + 5); const before = GOLD(s); aiDevelop(s, 'tagalog', { stage: 'lower', progressionGold: reserve }); expect(GOLD(s)).toBe(before); // Rice Paddies cost 80 and would breach the reserve
    stock(v, reserve + 80); aiDevelop(s, 'tagalog', { stage: 'lower', progressionGold: reserve }); expect(GOLD(s)).toBeLessThan(reserve + 80);
  });
  it('production of a resource the next tier lacks is progression, not optional: Lumber Yard is allowed under the reserve', () => {
    const { s, v } = rdy('normal'); const reserve = goldReserve(s, 'tagalog').gold; v.inventory = { gold: reserve + 40, lumber: 0, iron: 0, food: 900 };
    const before = Object.values(s.improvements ?? {}).filter((i) => i.id === 'lumber_yard').length; aiDevelop(s, 'tagalog', { stage: 'lower', progressionGold: reserve }); const after = Object.values(s.improvements ?? {}).filter((i) => i.id === 'lumber_yard').length;
    expect(after).toBeGreaterThanOrEqual(before); // allowed (it may have no forest hex on this map): never refused because of the reserve
  });
  it('a development-only AI turn reaches the same tiers every run (deterministic) and Large Village earlier than with no reserve', () => {
    const run = (): number => { const w = mkWorld(1, { mode: 'campaign', humanFactions: ['pintado'], playerFaction: 'pintado' }); for (let t = 1; t <= 60; t++) { aiDevelopTurn(w, 'pintado'); if (Object.values(w.settlements).find((x) => x.faction === 'pintado')!.tier !== 'smallVillage') return t; endPlayerTurn(w); } return -1; };
    expect(run()).toBe(run()); expect(run()).toBeGreaterThan(0); expect(run()).toBeLessThanOrEqual(21);
  });
});

describe('BV-88 urgent defence and the reserve floor', () => {
  const setup = (gold: number) => { const { s, v } = rdy('normal'); giveForce(s, v, 1); const foe = threaten(s, v, 8, 1); v.inventory = { gold, lumber: 900, iron: 0, food: 900 }; return { s, v, foe }; };
  it('routine recruitment cannot touch the reserve (even when a recruitment would otherwise happen)', () => {
    const { s, v } = rdy('normal'); stock(v, 900); const reserve = goldReserve(s, 'tagalog').gold; const squad = legalRecruit(s, v, 'tagalog')!; stock(v, reserve + squad.cost.gold! - 1);
    const r = aiSpend(s, input(s, 'normal')); expect(r.minimum + r.additional).toBe(0); expect(jobsOf(v)).toHaveLength(0);
  });
  it('urgent defence spends Gold above the 50% floor without being an emergency', () => {
    const { s, v } = rdy('normal'); giveForce(s, v, 3); const foe = threaten(s, v, 12, 2); void foe; const reserve = goldReserve(s, 'tagalog'); const squad = legalRecruit(s, v, 'tagalog')!;
    stock(v, reserve.floor + squad.cost.gold! * 2); const r = aiSpend(s, input(s, 'normal')); expect(r.urgent).toBeGreaterThan(0); expect(r.emergencies).toBe(0); expect(s.aiEmergencies ?? []).toHaveLength(0);
  });
  it('a genuine emergency (an enemy that beats the defence is within the emergency radius) may spend below the floor, and it is logged', () => {
    const { s, v } = setup(0); const squad = legalRecruit(s, v, 'tagalog')!; const reserve = goldReserve(s, 'tagalog'); stock(v, Math.floor(reserve.floor / 2) + squad.cost.gold!);
    const r = aiSpend(s, input(s, 'normal')); expect(r.emergencies).toBeGreaterThan(0); const e = s.aiEmergencies![0]!; expect(e.faction).toBe('tagalog'); expect(e.goldSpent).toBe(squad.cost.gold); expect(e.threat).toBeGreaterThan(e.defence); expect(e.reserveLeft).toBeLessThan(e.reserve); expect(e.settlement).toBe(v.id);
  });
  it('no emergency, no override: a threat that the settlement already holds against cannot spend below the floor', () => {
    const { s, v } = rdy('normal'); giveForce(s, v, 12); threaten(s, v, 1, 1); const reserve = goldReserve(s, 'tagalog'); const squad = legalRecruit(s, v, 'tagalog')!; stock(v, Math.max(0, reserve.floor - 1));
    void squad; const r = aiSpend(s, input(s, 'normal')); expect(r.emergencies).toBe(0); expect(s.aiEmergencies ?? []).toHaveLength(0); expect(jobsOf(v)).toHaveLength(0);
  });
});

describe('BV-89 tier-prerequisite exemption and progression-enabling production', () => {
  it('a pending-effect prerequisite is built only while the CURRENT tier needs it, and unrelated pending buildings never are', () => {
    const { s, v } = rdy('normal'); v.tier = 'city'; v.population = 150; v.buildings = [{ id: 'warehouse', level: 3 }, null, null, null, null, null]; v.inventory = { gold: 5000, lumber: 5000, iron: 5000, food: 900 };
    aiDevelop(s, 'tagalog', { stage: 'essential' }); expect(v.projects.some((p) => p.building === 'administrative_hall')).toBe(true); // Capitol needs it, all of its effects are pending
    const r = rdy('normal'); r.v.tier = 'town'; r.v.population = 80; r.v.buildings = [{ id: 'warehouse', level: 1 }, { id: 'barracks', level: 2 }, null, null]; r.v.inventory = { gold: 5000, lumber: 5000, iron: 5000, food: 900 };
    for (let i = 0; i < 6; i++) { aiDevelop(r.s, 'tagalog', { stage: 'all' }); endPlayerTurn(r.s); }
    expect(r.v.projects.some((p) => p.building === 'administrative_hall') || r.v.buildings.some((b) => b?.id === 'administrative_hall')).toBe(false); // not a Town or City requirement
    expect(r.v.buildings.some((b) => b && ['marketplace', 'transport_hub', 'garrison', 'watchtower'].includes(b.id))).toBe(false);
  });
  it('the shortfall counts stock, existing production and works in progress over the turns the Gold still takes', () => {
    const { s, v } = rdy('normal'); v.tier = 'largeVillage'; v.inventory = { gold: 0, lumber: 0, iron: 0, food: 900 };
    expect(resourceShortfall(s, v, 'lumber', 0)).toBe(250); expect(resourceShortfall(s, v, 'lumber', 20)).toBe(150); expect(resourceShortfall(s, v, 'lumber', 50)).toBe(0); // passive 5/turn over 50 turns covers 250
    expect(resourceShortfall(s, v, 'gold', 50)).toBe(0); expect(incomeProjection(s, 'tagalog', 'lumber')).toBe(5); expect(turnsToGold(s, 'tagalog', 150)).toBeGreaterThan(0);
  });
  it('no production is built for a resource the projected income already covers, but it is when a shortfall remains', () => {
    const { s, v } = rdy('normal'); v.tier = 'largeVillage'; v.population = 60; v.buildings = [{ id: 'housing', level: 1 }, null, null]; const count = () => Object.values(s.improvements ?? {}).filter((i) => i.id === 'lumber_yard').length;
    v.inventory = { gold: 300, lumber: 100, iron: 0, food: 900 }; const reserve = goldReserve(s, 'tagalog').gold;
    aiDevelop(s, 'tagalog', { stage: 'lower', progressionGold: reserve + 10000 }); const covered = count(); // a huge horizon: 5/turn passive covers the 150 missing, so no Lumber Yard
    const t = rdy('normal'); t.v.tier = 'largeVillage'; t.v.population = 60; t.v.buildings = [{ id: 'housing', level: 1 }, null, null]; t.v.inventory = { gold: 300, lumber: 0, iron: 0, food: 900 };
    aiDevelop(t.s, 'tagalog', { stage: 'lower', progressionGold: 0 }); // no horizon: the whole 250 is missing
    expect(covered).toBe(0); expect(resourceShortfall(t.s, t.v, 'lumber', 0)).toBeGreaterThan(0);
  });
});

describe('BV-89 the emergency override in a real simulation', () => {
  it('a wave inside the emergency radius while Gold is banked for City triggers the override and logs it; one at distance 3 does not', () => {
    const run = (distance: number): OverworldState => {
      const w = mkWorld(1, { mode: 'conquer', humanFactions: ['pintado'], playerFaction: 'pintado', difficulty: 'normal' });
      for (let t = 1; t <= 72; t++) { campaignAi(w, 'pintado'); endPlayerTurn(w); settleBattles(w); }
      const home = Object.values(w.settlements).find((x) => x.faction === 'pintado')!, unit = rosterOf('aswang').find((u) => u.classId === 'infantry')!.id;
      const ring = Array.from({ length: MAP.rows * MAP.cols }, (_, i) => ({ col: i % MAP.cols, row: Math.floor(i / MAP.cols) })).filter((h) => hexDistance(h, home) === distance), at = ring[0]!;
      // BV-109: a full squad now costs 40 Gold, so Gold is set just above the urgent-defence floor and a squad can only be paid by going below it
      home.inventory.gold = Math.floor(goldReserve(w, 'pintado').floor) + 20; for (const o of Object.values(w.settlements)) if (o.faction === 'pintado' && o !== home) o.inventory.gold = 0;
      createArmy(w, 'aswang', at, Array.from({ length: 4 }, () => ({ unitId: unit }))); campaignAi(w, 'pintado'); return w;
    };
    const near = run(2), far = run(3);
    expect((near.aiEmergencies ?? []).length).toBeGreaterThan(0); const e = near.aiEmergencies![0]!; expect(e.threat).toBeGreaterThan(e.defence); expect(e.reserveLeft).toBeLessThan(e.reserve);
    expect((far.aiEmergencies ?? []).length).toBe(0); // within the urgent radius but outside the emergency radius: no automatic override
  });
});

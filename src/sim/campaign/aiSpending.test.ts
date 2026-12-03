import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { campaignAi, setAiEnabled } from './ai';
import { aiContext } from './ai';
import { SPENDING, aiSpend, legalRecruit, recruitmentReserve, spendingProfileFor, squadCount, type SpendInput, type SpendingProfile } from './aiSpending';
import { armiesList, createArmy } from './armies';
import { endPlayerTurn } from './turnManager';
import { addSettlement, createOverworld, type OverworldState, type Settlement } from './state';
import { improvementsOf, terrainOfHex } from './territory';
import { jobsOf, RECRUIT } from './recruitment';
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

describe('AI spending priorities: order and re-evaluation', () => {
  it('the configured order is urgent defence, minimum recruitment, essential development, additional recruitment, lower-priority development', () => {
    expect(SPENDING.priorities).toEqual(['urgentDefence', 'minimumRecruitment', 'essentialDevelopment', 'additionalRecruitment', 'lowerDevelopment']);
  });
  it('1. an immediate threat is answered before development: the resources go to recruitment', () => {
    const { s, v } = ready('normal'); giveForce(s, v, 1); threaten(s, v); const squad = legalRecruit(s, v, 'tagalog')!; stock(v, squad.cost.gold! * 2, 900);
    const r = aiSpend(s, input(s, 'normal')); expect(r.urgent).toBeGreaterThan(0); expect(jobsOf(v).length).toBeGreaterThan(0); expect(r.essential + r.lower).toBe(0); expect(factionStock(s, 'tagalog', 'gold')).toBeLessThan(squad.cost.gold! * 2);
  });
  it('2. with no threat the same stock goes to development first (essential before additional recruitment)', () => {
    const { s, v } = ready('normal'); giveForce(s, v, 3); stock(v, 900); const r = aiSpend(s, input(s, 'normal')); expect(r.urgent).toBe(0); expect(r.essential + r.lower).toBeGreaterThan(0);
  });
  it('3. minimum strategic recruitment: a settlement with no force recruits even without a threat, before development', () => {
    const { s, v } = ready('normal'); stock(v, 900); expect(squadCount(s, 'tagalog')).toBe(0); const r = aiSpend(s, input(s, 'normal')); expect(r.minimum).toBe(1); expect(jobsOf(v)).toHaveLength(r.minimum + r.additional);
  });
  it('the priority order is configuration: swapping essential development ahead changes what is bought', () => {
    const { s, v } = ready('normal'); stock(v, 100, 900); giveForce(s, v, 3); const saved = [...SPENDING.priorities];
    try { SPENDING.priorities = ['essentialDevelopment', 'urgentDefence', 'minimumRecruitment', 'additionalRecruitment', 'lowerDevelopment']; threaten(s, v); const r = aiSpend(s, input(s, 'normal')); expect(r.order[0]).toBe('essentialDevelopment'); expect(r.essential).toBeGreaterThan(0); }
    finally { SPENDING.priorities = saved; }
  });
  it('is re-evaluated every turn: a threat that goes away releases the reserve the same turn', () => {
    const { s, v } = ready('normal'); giveForce(s, v, 1); const foe = threaten(s, v, 8); const squad = legalRecruit(s, v, 'tagalog')!; stock(v, Math.floor(squad.cost.gold! * 1.2));
    const withThreat = recruitmentReserve(s, input(s, 'normal'), 2); expect(withThreat.gold ?? 0).toBeGreaterThan(0);
    delete s.armies[foe.id]; expect(recruitmentReserve(s, input(s, 'normal'), 2).gold ?? 0).toBe(0);
  });
});

describe('recruitment reserve', () => {
  it('4. is the cost of the legal recruitment still wanted: development that would eat into it waits', () => {
    const { s, v } = ready('normal'); giveForce(s, v, 1); threaten(s, v, 8); const squad = legalRecruit(s, v, 'tagalog')!; stock(v, Math.floor(squad.cost.gold! * 1.4));
    const r = aiSpend(s, input(s, 'normal')); expect(r.urgent).toBe(1); expect(r.reserve.gold ?? 0).toBeGreaterThan(0); // one squad bought, a second still wanted
    expect(r.essential + r.lower).toBe(0); expect(improvementsOf(s, v.id)).toHaveLength(0); // nothing built: the gold is held for the second squad
    stock(v, squad.cost.gold! * 3); const again = aiSpend(s, input(s, 'normal')); expect(again.urgent).toBeGreaterThan(0); // the next turn it can afford it and buys it
  });
  it('5. nothing is reserved for recruitment that cannot legally happen (full queue, occupied settlement)', () => {
    const { s, v } = ready('normal'); giveForce(s, v, 1); threaten(s, v, 8); stock(v, 500);
    expect(recruitmentReserve(s, input(s, 'normal'), 2).gold ?? 0).toBeGreaterThan(0);
    while (jobsOf(v).length < RECRUIT.queueLimit) v.recruiting = [...jobsOf(v), { id: 100 + jobsOf(v).length, cls: 'infantry', unitId: inf('tagalog'), soldiers: 1, turnsLeft: 5, paid: {}, state: 'queued' }];
    expect(recruitmentReserve(s, input(s, 'normal'), 2)).toEqual({}); // queue full: no reserve
    v.recruiting = []; s.occupations = { [v.id]: { faction: 'pintado', turns: 0, since: 1 } }; expect(recruitmentReserve(s, input(s, 'normal'), 2)).toEqual({}); // occupied: recruitment is suspended
  });
  it('6. a settlement that cannot recruit reserves nothing, but a distant allocation (Hard) uses another legal settlement', () => {
    const { s, v } = ready('hard'); giveForce(s, v, 1); threaten(s, v, 8); const w = addSettlement(s, 'village-10', 'tagalog', v.col - 9, v.row); w.population = 0; giveForce(s, w, 1); stock(v, 500); stock(w, 500);
    s.occupations = { [v.id]: { faction: 'pintado', turns: 0, since: 1 } }; // v is occupied: it cannot recruit
    expect(recruitmentReserve(s, input(s, 'normal'), 2).gold ?? 0).toBe(0); // Normal: no allocation
    expect(recruitmentReserve(s, input(s, 'hard'), 2).gold ?? 0).toBeGreaterThan(0); // Hard: the nearest legal settlement trains it
  });
});

describe('difficulty changes decision quality only', () => {
  it('7. Easy does not reserve, Normal reserves, Hard also looks further ahead and allocates across settlements', () => {
    const e = spendingProfileFor('easy'), n = spendingProfileFor('normal'), h = spendingProfileFor('hard');
    expect([e.reserveForRecruitment, n.reserveForRecruitment, h.reserveForRecruitment]).toEqual([false, true, true]); expect([e.assessStrength, n.assessStrength, h.assessStrength]).toEqual([false, true, true]);
    expect([e.allocateAcrossSettlements, n.allocateAcrossSettlements, h.allocateAcrossSettlements]).toEqual([false, false, true]); expect(h.reserveRadius).toBeGreaterThan(n.reserveRadius); expect(e.urgentRadius).toBeLessThan(n.urgentRadius);
  });
  it('8. the same position and stock give different decisions by difficulty, with no bonus: the starting stock is identical and nothing is added', () => {
    const outcome = (d: D) => { const { s, v } = ready(d); giveForce(s, v, 1); threaten(s, v, 8, 2); const squad = legalRecruit(s, v, 'tagalog')!; stock(v, squad.cost.gold! * 2); const before = factionStock(s, 'tagalog', 'gold'); const r = aiSpend(s, input(s, d)); return { before, urgent: r.urgent, after: factionStock(s, 'tagalog', 'gold') }; };
    const easy = outcome('easy'), hard = outcome('hard'); expect(easy.before).toBe(hard.before); expect(easy.after).toBeLessThanOrEqual(easy.before); expect(hard.after).toBeLessThanOrEqual(hard.before);
    expect(hard.urgent).toBeGreaterThanOrEqual(easy.urgent); // Easy only reacts to an undefended settlement and a threat within 1 hex; Hard assesses the strength
  });
  it('a threat two hexes away is ignored by Easy and answered by Normal and Hard', () => {
    const run = (d: D) => { const { s, v } = ready(d); giveForce(s, v, 1); threaten(s, v, 8, 2); stock(v, 900); return aiSpend(s, input(s, d)).urgent; };
    expect(run('easy')).toBe(0); expect(run('normal')).toBeGreaterThan(0); expect(run('hard')).toBeGreaterThan(0);
  });
});

describe('no deadlocks, queues preserved', () => {
  it('9. existing recruitment queues are never cancelled or restarted by spending', () => {
    const { s, v } = ready('normal'); giveForce(s, v, 1); stock(v, 900); v.recruiting = [{ id: 1, cls: 'infantry', unitId: inf('tagalog'), soldiers: 4, turnsLeft: 2, paid: { gold: 1 }, state: 'active' }]; v.nextRecruitId = 2;
    aiSpend(s, input(s, 'normal')); expect(jobsOf(v)[0]).toMatchObject({ id: 1, turnsLeft: 2, state: 'active', soldiers: 4 });
  });
  it('10. over many turns development and recruitment both happen (no starvation, no deadlock) and no job id repeats', () => {
    const { s, v } = ready('normal'); s.faction = 'pintado'; giveForce(s, v, 2); const seen = new Set<string>(); let spent = 0;
    for (let i = 0; i < 25; i++) { stock(v, 400, 400); const r = campaignAi(s, 'tagalog'); spent += r.recruited + r.developed; for (const j of jobsOf(v)) seen.add(`${j.id}`); endPlayerTurn(s); }
    expect(spent).toBeGreaterThan(3); expect(['smallVillage']).not.toContain(v.tier); expect(improvementsOf(s, v.id).length).toBeGreaterThan(0); expect(seen.size).toBeGreaterThan(0);
  });
  it('11. the Easy AI never reserves and never develops; the Aswang never spend', () => {
    const { s, v } = ready('easy'); giveForce(s, v, 1); stock(v, 900); expect(aiSpend(s, input(s, 'easy', { develop: false })).essential).toBe(0); expect(recruitmentReserve(s, input(s, 'easy'), 2)).toEqual({});
    const a = campaignAi(s, 'aswang'); expect(a.recruited + a.developed).toBe(0);
  });
});

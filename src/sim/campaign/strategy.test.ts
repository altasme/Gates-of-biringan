import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { campaignAi, setAiEnabled } from './ai';
import { autoResolveBattle } from './battles';
import { resetAswangStart } from './aswangStart';
import { resetHordeConfig } from './horde';
import { endPlayerTurn } from './turnManager';
import { armiesList, createArmy } from './armies';
import { occupationOf } from './occupation';
import { addSettlement, createOverworld, migrateOverworld, type OverworldState } from './state';
import { aiDevelop, planObjectives, strengthOf, type PlanSettings } from './strategy';
import { improvementsOf, progressImprovements, terrainOfHex } from './territory';
import { hexDistance, neighboursOf, MAP } from './world';
import { rosterOf } from '../battle/defs';
import { ASWANG } from './gameSetup';

beforeEach(() => setAiEnabled(true)); afterEach(() => setAiEnabled(false));
const grid = { cols: MAP.cols, rows: MAP.rows };
const inf = (f: string) => rosterOf(f).find((u) => u.classId === 'infantry')!.id;
const squads = (f: string, n: number[]) => n.map((soldiers) => ({ unitId: inf(f), soldiers }));
type D = 'easy' | 'normal' | 'hard';
const game = (difficulty: D = 'normal', humans = ['pintado', 'tagalog', 'moro']): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: humans, playerFaction: 'pintado', difficulty });
const home = (s: OverworldState, f: string) => Object.values(s.settlements).find((x) => x.faction === f)!;
const cfg = (o: Partial<PlanSettings> = {}): PlanSettings => ({ threatRadius: 3, weakArmyFraction: 0.4, attackMargin: 1, reinforceAllies: false, retreatWeak: false, targetSelection: 'nearest', ...o });
/** Remove every army of these factions, so a scenario places exactly the armies it needs. */
const clear = (s: OverworldState, ...fs: string[]) => { for (const a of armiesList(s)) if (fs.includes(a.faction)) delete s.armies[a.id]; };

describe('roles, objectives and persistence', () => {
  it('every army of an AI faction gets one saved objective with a role; the objectives survive a save and load', () => {
    const s = game(); campaignAi(s, 'tagalog'); const mine = armiesList(s).filter((a) => a.faction === 'tagalog');
    expect(Object.keys(s.objectives!).sort()).toEqual(mine.map((a) => a.id).sort()); for (const o of Object.values(s.objectives!)) expect(['attack', 'defend', 'reinforce', 'reserve']).toContain(o.role);
    expect(migrateOverworld(JSON.parse(JSON.stringify(s)))!.objectives).toEqual(s.objectives);
  });
  it('an unchanged objective keeps its start round and a changed one is revised', () => {
    const s = game(); const a = planObjectives(s, 'tagalog', cfg()); const [id] = Object.keys(a); const since = a[id!]!.since; s.turn += 3;
    expect(planObjectives(s, 'tagalog', cfg())[id!]!.since).toBe(since); // same role and target
    const target = a[id!]!.target; if (target) { delete s.settlements[target.id]; expect(planObjectives(s, 'tagalog', cfg())[id!]!.since).toBe(s.turn); } // target gone: re-planned
  });
  it('objectives of destroyed armies are forgotten', () => {
    const s = game(); planObjectives(s, 'tagalog', cfg()); const id = armiesList(s).find((a) => a.faction === 'tagalog')!.id; delete s.armies[id]; expect(planObjectives(s, 'tagalog', cfg())[id]).toBeUndefined(); expect(s.objectives![id]).toBeUndefined();
  });
  it('the Aswang never use the planner and Easy does not plan', () => {
    const s = game(); createArmy(s, ASWANG, { col: 15, row: 15 }, [{ unitId: rosterOf(ASWANG)[0]!.id, soldiers: 5 }]); campaignAi(s, ASWANG); expect(s.objectives).toBeUndefined();
    const e = game('easy'); campaignAi(e, 'tagalog'); expect(e.objectives).toBeUndefined();
  });
});

describe('coordination without duplicate effort', () => {
  /** Two Tagalog armies; Pintado holds its village with a big army, Moro's village is empty. */
  const fronts = (d: D = 'normal') => {
    const s = game(d); clear(s, 'tagalog', 'moro'); const t = home(s, 'tagalog'), m = home(s, 'moro'), p = home(s, 'pintado');
    const pa = armiesList(s).find((a) => a.faction === 'pintado')!; pa.col = p.col; pa.row = p.row; while (pa.squads.length < 10) pa.squads.push({ id: `p${pa.squads.length}`, unitId: inf('pintado'), soldiers: 10 });
    const a = createArmy(s, 'tagalog', { col: t.col, row: t.row }, squads('tagalog', [8, 8, 8])), b = createArmy(s, 'tagalog', neighboursOf(grid, t)[0]!, squads('tagalog', [8, 8, 8])); return { s, a, b, m, p };
  };
  it('one army goes for the exposed target; the other does not pile onto it and does not throw itself at the strongly held one', () => {
    const { s, a, b, m } = fronts(); const plan = planObjectives(s, 'tagalog', cfg());
    const attackers = [a, b].filter((x) => plan[x.id]!.role === 'attack'); expect(attackers).toHaveLength(1); expect(plan[attackers[0]!.id]!.target!.id).toBe(m.id);
    const other = [a, b].find((x) => plan[x.id]!.role !== 'attack')!; expect(plan[other.id]!.role).toBe('reserve');
  });
  it('several armies are sent to a target only until the assigned force is adequate', () => {
    const run = (pintadoSquads: number[]) => { const { s, a, b, m } = fronts(); delete s.settlements[m.id]; armiesList(s).find((x) => x.faction === 'pintado')!.squads = squads('pintado', pintadoSquads).map((q, i) => ({ id: `ps${i}`, ...q })); const plan = planObjectives(s, 'tagalog', cfg()); return [a, b].map((x) => plan[x.id]!); };
    const strong = run([10, 10, 10, 10]); expect(strong.map((o) => o.role)).toEqual(['attack', 'attack']); expect(strong[0]!.target!.id).toBe(strong[1]!.target!.id); // 40 defenders need both 24-strong armies
    const weak = run([10, 10]); expect(weak.filter((o) => o.role === 'attack')).toHaveLength(1); expect(weak.filter((o) => o.role === 'reserve')).toHaveLength(1); // 20 defenders: one army is enough, the other is not wasted on the same target
  });
  it('an attack that executes uses the existing Siege Attack and begins the normal occupation', () => {
    const { s, a, b, m } = fronts(); a.col = neighboursOf(grid, m)[0]!.col; a.row = neighboursOf(grid, m)[0]!.row; a.remainingMovement = 4; void b;
    const r = campaignAi(s, 'tagalog'); expect(r.attacks).toBe(1); expect(occupationOf(s, m.id)).toMatchObject({ faction: 'tagalog', turns: 0 }); expect(m.faction).toBe('moro'); // still the owner: the 3-turn occupation decides
  });
});

describe('defend, retreat and reinforce', () => {
  it('a threatened settlement is covered by the nearest free army, and only as many armies as the threat needs', () => {
    const s = game(); clear(s, 'tagalog', 'pintado', 'moro'); const t = home(s, 'tagalog');
    const near = createArmy(s, 'tagalog', neighboursOf(grid, t)[1]!, squads('tagalog', [8, 8, 8])), far = createArmy(s, 'tagalog', { col: Math.max(0, t.col - 6), row: t.row }, squads('tagalog', [8, 8, 8]));
    createArmy(s, 'pintado', neighboursOf(grid, t)[3]!, squads('pintado', [8, 8])); const plan = planObjectives(s, 'tagalog', cfg());
    expect(plan[near.id]).toMatchObject({ role: 'defend', target: { id: t.id } }); expect(plan[far.id]!.role).not.toBe('defend');
  });
  it('a defending army that executes moves to the settlement or holds it', () => {
    const s = game(); clear(s, 'tagalog', 'pintado', 'moro'); const t = home(s, 'tagalog'); const a = createArmy(s, 'tagalog', { col: Math.min(MAP.cols - 1, t.col + 4), row: t.row }, squads('tagalog', [8, 8, 8])); a.remainingMovement = 4;
    createArmy(s, 'pintado', neighboursOf(grid, t)[3]!, squads('pintado', [8])); const before = hexDistance(a, t); expect(campaignAi(s, 'tagalog').defended).toBe(1); expect(hexDistance(a, t)).toBeLessThan(before);
  });
  it('Hard retreats a weakened army to its nearest settlement and keeps it in reserve; Normal does not', () => {
    const run = (d: D) => { const s = game(d); clear(s, 'tagalog', 'moro'); const t = home(s, 'tagalog'); const w = createArmy(s, 'tagalog', { col: t.col, row: Math.min(MAP.rows - 1, t.row + 5) }, squads('tagalog', [1, 1, 1])); const p = planObjectives(s, 'tagalog', cfg({ retreatWeak: d === 'hard' })); return { p, w, t }; };
    const h = run('hard'); expect(h.p[h.w.id]).toMatchObject({ role: 'reserve', target: { id: h.t.id } }); const n = run('normal'); expect(n.p[n.w.id]!.role).toBe('attack'); // Normal still uses it against the undefended village; only Hard pulls a weakened army back
  });
  it('Hard sends spare armies to reinforce a friendly army that has room; Normal keeps them in reserve', () => {
    const run = (d: D) => { const s = game(d); clear(s, 'tagalog', 'moro'); const t = home(s, 'tagalog'); const lead = createArmy(s, 'tagalog', { col: t.col, row: t.row }, squads('tagalog', [8, 8, 8])), spare = createArmy(s, 'tagalog', neighboursOf(grid, t)[0]!, squads('tagalog', [8, 8])); return { s, lead, spare, plan: planObjectives(s, 'tagalog', cfg({ reinforceAllies: d === 'hard' })) }; };
    const h = run('hard'); const roles = [h.plan[h.lead.id]!.role, h.plan[h.spare.id]!.role]; expect(roles).toContain('attack'); const spare = h.plan[h.spare.id]!; if (spare.role !== 'attack') expect(spare).toMatchObject({ role: 'reinforce', target: { id: h.lead.id } });
    const n = run('normal'); expect(n.plan[n.spare.id]!.role).not.toBe('reinforce');
  });
});

describe('difficulty changes decisions (placeholders), never bonuses', () => {
  it('target selection: Hard goes for the weakest-held settlement even when farther; Normal for the nearest', () => {
    const run = (d: D) => { const s = game(d); clear(s, 'tagalog', 'moro', 'pintado'); const p = home(s, 'pintado'), m = home(s, 'moro'), t = home(s, 'tagalog');
      const a = createArmy(s, 'tagalog', neighboursOf(grid, p)[0]!, squads('tagalog', [10, 10, 10])); void t; createArmy(s, 'pintado', { col: p.col, row: p.row }, squads('pintado', [8, 8])); createArmy(s, 'moro', { col: m.col, row: m.row }, squads('moro', [1]));
      return { id: planObjectives(s, 'tagalog', cfg({ targetSelection: d === 'hard' ? 'weakest' : 'nearest' }))[a.id]!.target!.id, p, m, a, s }; };
    const n = run('normal'), h = run('hard'); expect(hexDistance(n.a, n.m)).toBeGreaterThan(hexDistance(n.a, n.p)); expect(n.id).toBe(n.p.id); expect(h.id).toBe(h.m.id);
  });
  it('Easy and Hard produce different decisions from the same position, with identical strengths (no hidden bonus)', () => {
    const run = (d: D) => { const s = game(d); campaignAi(s, 'tagalog'); return s; }; const e = run('easy'), h = run('hard');
    expect(strengthOf(armiesList(e).find((a) => a.faction === 'tagalog')!)).toBe(strengthOf(armiesList(h).find((a) => a.faction === 'tagalog')!)); expect(e.objectives).toBeUndefined(); expect(h.objectives).toBeDefined();
  });
  it('planning is deterministic', () => { const r = (): string => { const s = game('hard'); for (let i = 0; i < 4; i++) campaignAi(s, 'tagalog'); return JSON.stringify([s.objectives, armiesList(s)]); }; expect(r()).toBe(r()); });
});

describe('settlement development through the normal rules', () => {
  /** A Tagalog village whose first ring has plains (the Farm prerequisite needs one), ready with population and stock. */
  const ready = (d: D) => {
    const s = game(d, ['pintado', 'tagalog']); let spot: { col: number; row: number } | undefined;
    for (let row = 4; row < MAP.rows - 4 && !spot; row++) for (let col = 4; col < MAP.cols - 4 && !spot; col++) { const h = { col, row }; if (terrainOfHex(s, row * MAP.cols + col) === 'plains' && Object.values(s.settlements).every((x) => hexDistance(x, h) > 8) && neighboursOf(grid, h).some((n) => terrainOfHex(s, n.row * MAP.cols + n.col) === 'plains')) spot = h; }
    const v = addSettlement(s, 'village-9', 'tagalog', spot!.col, spot!.row); const fill = (): void => { v.population = 60; v.inventory = { gold: 900, lumber: 900, iron: 0, food: 900 }; }; fill(); return { s, v, fill };
  };
  it('builds the Farm improvement the tier needs, then upgrades the tier by the existing requirements and costs', () => {
    const { s, v, fill } = ready('normal'); aiDevelop(s, 'tagalog');
    expect(improvementsOf(s, v.id).map((x) => x.improvement.id)).toContain('rice_paddies'); expect(v.tier).toBe('smallVillage'); // the Farm is still under construction: no upgrade yet
    for (let i = 0; i < 8 && v.tier === 'smallVillage'; i++) { progressImprovements(s, 'tagalog'); fill(); aiDevelop(s, 'tagalog'); }
    expect(v.tier).toBe('largeVillage'); expect(improvementsOf(s, v.id).some((x) => x.improvement.id === 'rice_paddies' && x.improvement.level >= 1)).toBe(true);
  });
  it('Easy never develops; AI development spends only what the rules allow (no negative balances)', () => {
    const e = ready('easy'); expect(campaignAi(e.s, 'tagalog').developed).toBe(0); expect(improvementsOf(e.s, 'village-9')).toHaveLength(0);
    const n = ready('normal'); for (const x of Object.values(n.s.settlements)) x.inventory = { gold: 0, lumber: 0, iron: 0, food: 0 }; for (const k of Object.keys(n.s.treasuries)) n.s.treasuries[k] = { gold: 0, lumber: 0, iron: 0, food: 0 }; expect(aiDevelop(n.s, 'tagalog')).toBe(0); expect(Object.values(n.v.inventory).every((x) => x >= 0)).toBe(true);
  });
  it('an occupied settlement is not developed', () => {
    const { s } = ready('normal'); s.occupations = Object.fromEntries(Object.values(s.settlements).filter((x) => x.faction === 'tagalog').map((x) => [x.id, { faction: 'pintado', turns: 0, since: 1 }])); expect(aiDevelop(s, 'tagalog')).toBe(0);
  });
});

describe('a long AI game stays valid (approved Aswang start and horde active)', () => {
  for (const d of ['easy', 'normal', 'hard'] as const) it(`${d}: 20 rounds with the AI, Portals, horde and corruption never break the state, a save reloads equal, and no balance goes negative`, () => {
    resetAswangStart(); resetHordeConfig();
    const s = game(d); let rounds = 0;
    for (; rounds < 20; rounds++) { if (s.pendingBattle) autoResolveBattle(s, s.pendingBattle); if (s.pendingBattle || s.finalResult) break; endPlayerTurn(s); }
    expect(rounds).toBeGreaterThan(3); const back = migrateOverworld(JSON.parse(JSON.stringify(s))); expect(back).toBeDefined(); expect(back).toEqual(s);
    for (const x of Object.values(s.settlements)) for (const n of Object.values(x.inventory)) expect(n).toBeGreaterThanOrEqual(0);
    for (const t of Object.values(s.treasuries)) for (const n of Object.values(t)) expect(n).toBeGreaterThanOrEqual(0);
  });
});

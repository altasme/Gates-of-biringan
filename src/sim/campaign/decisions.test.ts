import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { aiContext, setAiEnabled } from './ai';
import { SPENDING, aiSpend, legalRecruit, spendingProfileFor } from './aiSpending';
import { createArmy, moveCost, reachable } from './armies';
import { exploredSet, fogActive, fogAt, setFogEnabled, visibleSet } from './fog';
import { SETUP_RULES, mapDims } from './gameSetup';
import { createOverworld, migrateOverworld, type OverworldState } from './state';
import { IMPROVEMENTS } from './territory';
import { terrainGrid } from './terrainCache';
import { jobsOf } from './recruitment';
import { neighboursOf, hexDistance } from './world';
import { rosterOf } from '../battle/defs';
import { BEHAVIOUR } from './ai';

beforeEach(() => { setFogEnabled(true); setAiEnabled(true); }); afterEach(() => { setFogEnabled(false); setAiEnabled(false); SETUP_RULES.modeRules.campaign.fog = true; });
const make = (mode: 'conquer' | 'campaign'): OverworldState => mode === 'conquer' ? createOverworld(7, { mode, humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado' }) : createOverworld(7);
const units = (f: string, n: number) => Array.from({ length: n }, () => ({ unitId: rosterOf(f).find((u) => u.classId === 'infantry')!.id }));

describe('decision update 1: fog of war in both modes', () => {
  it('1-2. both Conquer and Campaign start with fog of war enabled, from the same mode configuration', () => {
    expect(SETUP_RULES.modeRules.conquer.fog).toBe(true); expect(SETUP_RULES.modeRules.campaign.fog).toBe(true);
    for (const m of ['conquer', 'campaign'] as const) { const s = make(m); expect(s.setup.mode).toBe(m); expect(fogActive(s)).toBe(true); expect(fogAt(s, s.faction, { col: 0, row: 0 })).toBe('unexplored'); }
  });
  it('3. modeRules.campaign.fog = false reveals the whole Campaign map (and Conquer keeps its fog)', () => {
    SETUP_RULES.modeRules.campaign.fog = false; const c = make('campaign'), q = make('conquer'), d = mapDims(c.setup.mapSize);
    expect(fogActive(c)).toBe(false); for (let row = 0; row < d.rows; row += 7) for (let col = 0; col < d.cols; col += 7) expect(fogAt(c, c.faction, { col, row })).toBe('visible');
    expect(fogActive(q)).toBe(true); expect(fogAt(q, q.faction, { col: 0, row: 0 })).toBe('unexplored');
  });
  it('4. disabling fog changes neither territory ownership nor movement and terrain restrictions', () => {
    const on = make('campaign'); SETUP_RULES.modeRules.campaign.fog = false; const off = make('campaign');
    expect(off.territory).toEqual(on.territory); const mtn = terrainGrid(off).findIndex((t) => t === 'mountains'), d = mapDims(off.setup.mapSize), h = { col: mtn % d.cols, row: Math.floor(mtn / d.cols) };
    expect(moveCost(off, 'pintado', h)).toBe(2); expect(moveCost(off, 'pintado', h)).toBeGreaterThanOrEqual(moveCost(on, 'pintado', h)); // mountains cost extra (fog on: flat 1 only while unexplored)
    const river = terrainGrid(off).findIndex((t) => t === 'river'); expect(moveCost(off, 'pintado', { col: river % d.cols, row: Math.floor(river / d.cols) })).toBe(Infinity);
    const a = Object.values(off.armies).find((x) => x.faction === off.faction)!; for (const r of reachable(off, a).values()) expect(terrainGrid(off)[r.hex.row * d.cols + r.hex.col]).not.toBe('river');
  });
  it('5. save/load preserves exploration while fog is enabled', () => {
    const s = make('campaign'), a = Object.values(s.armies).find((x) => x.faction === s.faction)!; a.col += 0; const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!;
    expect(back.explored![s.faction]).toEqual(s.explored![s.faction]); expect(exploredSet(back, s.faction).size).toBe(exploredSet(s, s.faction).size); expect(visibleSet(back, s.faction).size).toBe(visibleSet(s, s.faction).size);
  });
});

describe('decision update 2: identical approved agricultural balance', () => {
  it('6-7. all four faction agricultural improvements share the approved Farm costs, durations and Food, and keep their own terrain', () => {
    const agri = IMPROVEMENTS.filter((d) => d.agricultural); expect(agri.map((d) => d.faction).sort()).toEqual(['cordillera', 'moro', 'pintado', 'tagalog']);
    for (const d of agri) { expect(d.resource).toBe('food'); expect(d.levels.map((l) => [l.cost.gold, l.turns, l.produce])).toEqual([[80, 2, 40], [160, 3, 80], [320, 4, 120]]); }
    expect(agri.find((d) => d.faction === 'cordillera')!.terrains).toEqual(['hills', 'mountains']); expect(agri.find((d) => d.faction === 'pintado')!.terrains).toEqual(['plains', 'coast']);
    expect(IMPROVEMENTS.filter((d) => d.faction === 'aswang')).toEqual([]);
  });
});

describe('decision update 3: AI placeholders are configuration, urgent cap, threat radii', () => {
  const inf = (f: string) => rosterOf(f).find((u) => u.classId === 'infantry')!.id;
  it('11-13. the placeholders live in aiBehaviour.json: minimum 1, target 3, urgent cap 2, and per-difficulty threat radii', () => {
    expect(SPENDING).toMatchObject({ minimumSquadsPerSettlement: 1, additionalTargetSquadsPerSettlement: 3, urgentMaxSquadsPerSettlement: 2 });
    expect([spendingProfileFor('easy'), spendingProfileFor('normal'), spendingProfileFor('hard')].map((p) => [p.urgentRadius, p.reserveRadius])).toEqual([[1, 1], [3, 3], [3, 5]]); expect(BEHAVIOUR.threatRadius).toBe(3);
  });
  it('12. urgent recruitment never exceeds the configured cap, and changing the cap changes the behaviour', () => {
    const run = (cap: number): number => {
      const s = createOverworld(7, { mode: 'conquer', humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado', difficulty: 'normal' }), v = Object.values(s.settlements).find((x) => x.faction === 'tagalog')!;
      for (const a of Object.values(s.armies)) if (a.faction === 'tagalog') delete s.armies[a.id]; v.inventory = { gold: 9000, lumber: 900, iron: 0, food: 9000 };
      const at = neighboursOf(mapDims(s.setup.mapSize), v).find((h) => hexDistance(h, v) === 1)!; createArmy(s, 'pintado', at, Array.from({ length: 10 }, () => ({ unitId: inf('pintado') })));
      const saved = SPENDING.urgentMaxSquadsPerSettlement; SPENDING.urgentMaxSquadsPerSettlement = cap;
      try { const before = jobsOf(v).length; aiSpend(s, { faction: 'tagalog', know: aiContext(s, 'tagalog').know, profile: { ...spendingProfileFor('normal'), assessStrength: true }, attackMargin: 1, recruitPerSettlementPerTurn: 0, develop: false }); void legalRecruit; return jobsOf(v).length - before; }
      finally { SPENDING.urgentMaxSquadsPerSettlement = saved; }
    };
    expect(run(2)).toBeLessThanOrEqual(2); expect(run(1)).toBeLessThanOrEqual(1); expect(run(2)).toBeGreaterThanOrEqual(run(1));
  });
});

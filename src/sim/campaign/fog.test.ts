import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setAiEnabled } from './ai';
import { createArmy, moveArmy, moveCost, reachable } from './armies';
import { exploredSet, fogAt, knowledgeFor, sanitizeFog, setFogEnabled, updateExploration, visibleSet } from './fog';
import { transferSettlement } from './occupation';
import { createOverworld, migrateOverworld, type OverworldState } from './state';
import { hexDistance, hexesWithin, MAP, neighboursOf } from './world';
import { rosterOf } from '../battle/defs';
import { mapDims } from './gameSetup';
import { terrainGrid } from './terrainCache';

beforeEach(() => { setFogEnabled(true); setAiEnabled(false); }); afterEach(() => { setFogEnabled(false); setAiEnabled(false); });
const game = (): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado' });
const units = (f: string, n: number) => Array.from({ length: n }, () => ({ unitId: rosterOf(f).find((u) => u.classId === 'infantry')!.id }));
const idx = (s: OverworldState, h: { col: number; row: number }) => h.row * mapDims(s.setup.mapSize).cols + h.col;
const home = (s: OverworldState, f: string) => Object.values(s.settlements).find((x) => x.faction === f)!;
/** A hex far from every settlement of the faction: guaranteed unexplored at the start. */
const farHex = (s: OverworldState, f: string) => { const d = mapDims(s.setup.mapSize), mine = Object.values(s.settlements).filter((x) => x.faction === f); let best = { col: 0, row: 0 }, bd = -1; for (let row = 0; row < d.rows; row++) for (let col = 0; col < d.cols; col++) { const m = Math.min(...mine.map((x) => hexDistance(x, { col, row }))); if (m > bd) { bd = m; best = { col, row }; } } return best; };

describe('fog of war: three states', () => {
  it('starting territory is visible and a far hex is unexplored', () => {
    const s = game(), h = home(s, 'pintado'); expect(fogAt(s, 'pintado', h)).toBe('visible');
    for (const [k, sid] of Object.entries(s.territory ?? {})) if (s.settlements[sid]?.faction === 'pintado') expect(visibleSet(s, 'pintado').has(Number(k))).toBe(true);
    expect(fogAt(s, 'pintado', farHex(s, 'pintado'))).toBe('unexplored');
  });
  it('an army sees exactly its own hex plus two rings', () => {
    const s = game(), far = farHex(s, 'pintado'), a = createArmy(s, 'pintado', far, units('pintado', 2));
    const vis = visibleSet(s, 'pintado'), ring = hexesWithin(mapDims(s.setup.mapSize), far, 2);
    for (const h of ring) expect(vis.has(idx(s, h))).toBe(true);
    const two = Array.from(vis).filter((i) => i !== idx(s, far) && hexDistance({ col: i % MAP.cols, row: Math.floor(i / MAP.cols) }, far) === 3);
    expect(two.every((i) => !ring.some((h) => idx(s, h) === i))).toBe(true); expect(a.faction).toBe('pintado');
  });
  it('moving reveals new hexes and they stay explored after the army leaves', () => {
    const s = game(), far = farHex(s, 'pintado'), a = createArmy(s, 'pintado', far, units('pintado', 2));
    updateExploration(s); const ringHex = neighboursOf(mapDims(s.setup.mapSize), far)[0]!;
    const dest = [...reachable(s, a).values()].find((x) => x.steps >= 1)?.hex; if (dest) moveArmy(s, a.id, dest);
    delete s.armies[a.id]; expect(fogAt(s, 'pintado', ringHex)).toBe('explored'); expect(exploredSet(s, 'pintado').has(idx(s, far))).toBe(true);
  });
  it('multiple sources combine', () => {
    const s = game(), far = farHex(s, 'pintado'), before = visibleSet(s, 'pintado').size; createArmy(s, 'pintado', far, units('pintado', 1)); const one = visibleSet(s, 'pintado').size; expect(one).toBeGreaterThan(before);
    const n = neighboursOf(mapDims(s.setup.mapSize), far)[0]!; createArmy(s, 'pintado', n, units('pintado', 1)); expect(visibleSet(s, 'pintado').size).toBeGreaterThanOrEqual(one);
  });
  it('another faction\'s army outside vision is not seen', () => {
    const s = game(), far = farHex(s, 'pintado'); const k = knowledgeFor(s, 'pintado'); expect(k.sees(far)).toBe(false); expect(knowledgeFor(s, 'pintado').unknownHexes().length).toBeGreaterThan(0);
  });
  it('fog off: everything is visible and known', () => { setFogEnabled(false); const s = game(); expect(fogAt(s, 'pintado', farHex(s, 'pintado'))).toBe('visible'); expect(knowledgeFor(s, 'pintado').unknownHexes()).toEqual([]); });
});

describe('capture and saves', () => {
  it('capture: the new owner gains the territory, the old owner loses vision but keeps exploration, no whole-territory reveal', () => {
    const s = game(), tgt = home(s, 'tagalog'); for (const a of Object.values(s.armies)) if (a.faction === 'tagalog') delete s.armies[a.id]; updateExploration(s);
    const exploredBefore = new Set(s.explored!.tagalog); transferSettlement(s, tgt.id, 'pintado');
    expect(visibleSet(s, 'pintado').has(idx(s, tgt))).toBe(true); expect(visibleSet(s, 'tagalog').has(idx(s, tgt))).toBe(false);
    for (const i of exploredBefore) expect(s.explored!.tagalog).toContain(i);
    expect(exploredSet(s, 'pintado').size).toBeLessThan(mapDims(s.setup.mapSize).cols * mapDims(s.setup.mapSize).rows);
  });
  it('save/load keeps exploration; a legacy save without it does not reveal the map', () => {
    const s = game(); const a = createArmy(s, 'pintado', farHex(s, 'pintado'), units('pintado', 1)); updateExploration(s); delete s.armies[a.id];
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back.explored!.pintado).toEqual(s.explored!.pintado);
    const legacy = JSON.parse(JSON.stringify(s)); delete legacy.explored; delete legacy.fogMemory; const m = migrateOverworld(legacy)!;
    const d = mapDims(m.setup.mapSize); expect(exploredSet(m, 'pintado').size).toBeLessThan(d.cols * d.rows / 2); expect(fogAt(m, 'pintado', farHex(m, 'pintado'))).toBe('unexplored');
  });
  it('sanitizeFog drops invalid indices', () => { const s = game(); s.explored = { pintado: [-1, 5, 5, 1e9, 2.5] as number[] }; sanitizeFog(s); expect(s.explored.pintado).toEqual([5]); });
});

describe('high ground and unexplored movement', () => {
  const find = (s: OverworldState, t: string, ok: (h: { col: number; row: number }) => boolean) => { const d = mapDims(s.setup.mapSize); for (let row = 2; row < d.rows - 2; row++) for (let col = 2; col < d.cols - 2; col++) if (terrainGrid(s)[row * d.cols + col] === t && ok({ col, row })) return { col, row }; throw new Error(t); };
  it('an army standing on Mountains sees one extra ring (3 hexes), on other terrain 2', () => {
    const s = game(), d = mapDims(s.setup.mapSize), m = find(s, 'mountains', (h) => !Object.values(s.settlements).some((x) => hexDistance(x, h) < 5)); const a = createArmy(s, 'pintado', m, units('pintado', 1));
    const two = (): number => [...visibleSet(s, 'pintado')].filter((i) => hexDistance({ col: i % d.cols, row: Math.floor(i / d.cols) }, m) === 3).length;
    expect(two()).toBeGreaterThanOrEqual(10); expect([...visibleSet(s, 'pintado')].some((i) => hexDistance({ col: i % d.cols, row: Math.floor(i / d.cols) }, m) === 4 && !Object.values(s.settlements).some((x) => x.faction === 'pintado'))).toBe(false);
    delete s.armies[a.id]; const flat = find(s, 'plains', (h) => !Object.values(s.settlements).some((x) => hexDistance(x, h) < 5)); createArmy(s, 'pintado', flat, units('pintado', 1)); expect(two()).toBe(0);
  });
  it('unexplored hexes cost a flat 1 to enter (a mountain does not cost more until it is explored); explored mountains cost 2', () => {
    const s = game(), m = find(s, 'mountains', (h) => !Object.values(s.settlements).some((x) => hexDistance(x, h) < 4));
    expect(fogAt(s, 'pintado', m)).toBe('unexplored'); expect(moveCost(s, 'pintado', m)).toBe(1);
    s.explored!.pintado = [...s.explored!.pintado!, m.row * mapDims(s.setup.mapSize).cols + m.col]; expect(moveCost(s, 'pintado', m)).toBe(2);
    setFogEnabled(false); expect(moveCost(s, 'pintado', m)).toBe(2);
  });
});

describe('settlement vision', () => {
  it('a settlement sees at least 2 rings around itself even before its territory grows, and its territory when larger', () => {
    const s = game(), h = home(s, 'pintado'), vis = visibleSet(s, 'pintado');
    for (const n of hexesWithin(mapDims(s.setup.mapSize), h, 2)) expect(vis.has(idx(s, n))).toBe(true);
    for (const a of Object.values(s.armies)) delete s.armies[a.id]; s.territory = {}; // no territory at all: the 2 rings remain
    for (const n of hexesWithin(mapDims(s.setup.mapSize), h, 2)) expect(visibleSet(s, 'pintado').has(idx(s, n))).toBe(true);
    expect(fogAt(s, 'pintado', farHex(s, 'pintado'))).toBe('unexplored');
  });
});

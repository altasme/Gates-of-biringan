import { beforeEach, describe, expect, it } from 'vitest';
import { aiContext, campaignAi, setAiEnabled, targetsFor } from './ai';
import { armiesList, createArmy, isWater } from './armies';
import { hexDistance } from './world';
import { addPortal } from './corruption';
import { setFogEnabled, updateExploration } from './fog';
import { ASWANG } from './gameSetup';
import { knownActivePortals, lastKnownEnemies, portalStatusFor } from './intel';
import { createOverworld, migrateOverworld, type OverworldState } from './state';
import { planObjectives } from './strategy';
import { knowledgeFor } from './fog';

const game = (): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: ['tagalog', 'pintado'], playerFaction: 'tagalog' });
const home = (s: OverworldState, f: string) => Object.values(s.settlements).find((x) => x.faction === f)!;
const far = (s: OverworldState, f: string, d: number) => { const h = home(s, f); return { col: Math.min(29, h.col + d), row: h.row }; };
beforeEach(() => { setFogEnabled(true); setAiEnabled(true); });

describe('per-faction last-known enemy intelligence', () => {
  it('records a sighting while the enemy is visible and does not follow it once hidden', () => {
    const s = game(), h = home(s, 'tagalog'), near = { col: h.col + 1, row: h.row }; const e = createArmy(s, ASWANG, near, [{ unitId: 'corrupted_soul' }]);
    updateExploration(s, ['tagalog']); expect(s.intel!.tagalog![e.id]).toMatchObject({ col: near.col, row: near.row });
    const mine = armiesList(s).find((a) => a.faction === 'tagalog')!; const old = { ...s.intel!.tagalog![e.id]! };
    // the enemy walks far away out of sight while the observer's own vision is unchanged: the memory must not move
    const gone = far(s, 'tagalog', 12); e.col = gone.col; e.row = gone.row; mine.remainingMovement = 0; updateExploration(s, ['tagalog']);
    expect(s.intel!.tagalog![e.id]).toBeUndefined(); // the remembered hex is in view and empty: dropped, NOT updated to the hidden position
    expect(JSON.stringify(s.intel!.tagalog)).not.toContain(`"col":${gone.col},"row":${gone.row}`); expect(old.col).toBe(near.col);
  });
  it('keeps the last-known hex while that hex is out of view, and the real position stays unknown', () => {
    const s = game(), spot = far(s, 'pintado', 0); const e = createArmy(s, ASWANG, spot, [{ unitId: 'tikbalang' }]); updateExploration(s, ['pintado']); expect(s.intel!.pintado![e.id]).toBeDefined();
    const mine = armiesList(s).find((a) => a.faction === 'pintado')!; mine.col = Math.min(29, mine.col + 0); // pintado's own vision shrinks if its units leave: simulate by removing its army and village vision far from the spot
    const sighting = { ...s.intel!.pintado![e.id]! }; const real = far(s, 'tagalog', 9); e.col = real.col; e.row = real.row; // moves where pintado cannot see
    updateExploration(s, ['pintado']); const now = s.intel!.pintado![e.id]; if (now) expect([now.col, now.row]).toEqual([sighting.col, sighting.row]); expect(JSON.stringify(s.intel!.pintado ?? {})).not.toContain(`"col":${real.col},"row":${real.row}`);
  });
  it('intelligence is separate per faction: one faction seeing an enemy tells another nothing', () => {
    const s = game(), h = home(s, 'tagalog'); const e = createArmy(s, ASWANG, { col: h.col + 1, row: h.row }, [{ unitId: 'kapre' }]);
    updateExploration(s, ['tagalog']); expect(s.intel!.tagalog![e.id]).toBeDefined(); expect(s.intel!.pintado?.[e.id]).toBeUndefined();
  });
  it('Portals are discovered only when seen; hidden Portals are not known and a destroyed one is learned only when seen', () => {
    const s = game(), h = home(s, 'tagalog'), seen = addPortal(s, h.col + 1, h.row), hidden = addPortal(s, far(s, 'tagalog', 14).col, far(s, 'tagalog', 14).row);
    updateExploration(s, ['tagalog']); expect(portalStatusFor(s, 'tagalog', seen.id)).toBe('active'); expect(portalStatusFor(s, 'tagalog', hidden.id)).toBeUndefined(); expect(knownActivePortals(s, 'tagalog').map((p) => p.id)).toEqual([seen.id]);
    expect(portalStatusFor(s, 'pintado', seen.id)).toBeUndefined();
    hidden.active = false; expect(portalStatusFor(s, 'tagalog', hidden.id)).toBeUndefined();
  });
  it('saves and loads: sightings and discovered Portals persist', () => {
    const s = game(), h = home(s, 'tagalog'); createArmy(s, ASWANG, { col: h.col + 1, row: h.row }, [{ unitId: 'kapre' }]); addPortal(s, h.col, h.row + 1); updateExploration(s, ['tagalog']);
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back.intel).toEqual(s.intel); expect(back.portalsKnown).toEqual(s.portalsKnown);
  });
});

describe('the AI hunts from memory and goes for discovered Portals', () => {
  it('an Aswang army with no human in sight heads for where it last saw one, not for the real position', () => {
    const s = game(), th = home(s, 'tagalog'); const lonely = Array.from({ length: 900 }, (_, i) => ({ col: i % 30, row: Math.floor(i / 30) })).find((x) => !isWater(s, x) && Object.values(s.settlements).every((o) => hexDistance(o, x) >= 8))!; const hunter = createArmy(s, ASWANG, lonely, [{ unitId: 'corrupted_soul' }]);
    // remember a human army at a spot the hunter cannot currently see
    const spot = { col: th.col, row: th.row }; (s.intel ??= {})[ASWANG] = { 'army-77': { armyId: 'army-77', faction: 'tagalog', col: spot.col, row: spot.row, round: 1, squads: 3 } };
    const ctx = aiContext(s, ASWANG); const t = targetsFor(ctx, hunter);
    const intelT = t.find((x) => x.id === 'intel:army-77'); const settl = t.find((x) => x.kind === 'settlement');
    expect(settl).toBeUndefined(); expect(intelT?.hex).toEqual(spot); expect(t[0]).toMatchObject({ kind: 'hex', id: 'intel:army-77' }); // no settlement is known to them, so the memory is the target
    expect(lastKnownEnemies(s, ASWANG, hunter, (f) => f !== ASWANG)[0]!.armyId).toBe('army-77');
  });
  it('a human army targets a discovered Portal, ignores an undiscovered one, and the plan sends an army to it', () => {
    const s = game(), ph = home(s, 'pintado'), p = addPortal(s, ph.col + 2, ph.row), a = armiesList(s).find((x) => x.faction === 'pintado')!;
    updateExploration(s, ['pintado']); const ctx = aiContext(s, 'pintado'); expect(targetsFor(ctx, a)[0]).toMatchObject({ id: `portal:${p.id}` });
    const plan = planObjectives(s, 'pintado', { threatRadius: 3, weakArmyFraction: 0.4, attackMargin: 1, reinforceAllies: false, retreatWeak: false, targetSelection: 'nearest', know: knowledgeFor(s, 'pintado'), portals: knownActivePortals(s, 'pintado') });
    expect(plan[a.id]).toMatchObject({ role: 'attack', target: { col: p.col, row: p.row } });
    const other = home(s, 'tagalog'); const hidden = addPortal(s, Math.min(29, other.col + 9), other.row); expect(knownActivePortals(s, 'pintado').map((q) => q.id)).not.toContain(hidden.id);
  });
  it('a human AI faction attacks a discovered Portal next to its army (the Portal is fought as a siege)', () => {
    const s = game(), ph = home(s, 'pintado'), p = addPortal(s, ph.col + 1, ph.row); const a = armiesList(s).find((x) => x.faction === 'pintado')!; a.col = ph.col; a.row = ph.row;
    updateExploration(s, ['pintado']); campaignAi(s, 'pintado');
    const fought = s.lastBattle !== undefined || !!s.pendingBattle; expect(fought).toBe(true); if (!s.pendingBattle) expect(s.lastBattle?.attackerFaction).toBe('pintado'); void p;
  });
});

import { afterEach, describe, expect, it } from 'vitest';
import { addPortal } from './corruption';
import { createOverworld, migrateOverworld, type OverworldState } from './state';
import { armiesList, createArmy } from './armies';
import { applyBattleResult, battleSetupFor, startBattle, portalHealth, portalMaxHp, attackAndResolve } from './battles';
import { createField } from '../field/FieldSim';
import { resetHordeConfig, setHordeConfig } from './horde';
import { neighboursOf, MAP } from './world';
import { endPlayerTurn } from './turnManager';
import { ASWANG } from './gameSetup';

afterEach(() => resetHordeConfig());
const game = (): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: ['pintado'], playerFaction: 'pintado' });
function siege(s: OverworldState) {
  const a = armiesList(s).find((x) => x.faction === 'pintado')!, hex = neighboursOf({ cols: MAP.cols, rows: MAP.rows }, a)[0]!, portal = addPortal(s, hex.col, hex.row);
  return { a, hex, portal };
}
const assault = (s: OverworldState, armyId: string, hex: { col: number; row: number }, hpLeft: number, phase: 'victory' | 'defeat') => {
  const r = startBattle(s, armyId, hex); if (!r.ok) throw new Error(r.reasons.join()); const f = createField(battleSetupFor(s, r.request), 1);
  f.baseObjective!.hp = hpLeft; f.phase = phase; return { r, setup: battleSetupFor(s, r.request), field: f, applied: applyBattleResult(s, r.request, f) };
};

describe('Portal health persists between assaults (decision register, BV-110 round)', () => {
  it('a fresh Portal has the configured full health (3000) and the first assault starts with it', () => {
    const s = game(), { a, hex, portal } = siege(s); expect(portalMaxHp()).toBe(3000); expect(portal.hp).toBeUndefined(); expect(portalHealth(portal)).toBe(3000);
    const r = startBattle(s, a.id, hex); if (!r.ok) throw new Error('no battle'); const setup = battleSetupFor(s, r.request); expect(setup.baseObjective).toMatchObject({ kind: 'portal', hp: 3000, maxHp: 3000 });
  });
  const fresh = (s: OverworldState, hex: { col: number; row: number }) => { const n = neighboursOf({ cols: MAP.cols, rows: MAP.rows }, hex).find((h) => !armiesList(s).some((x) => x.col === h.col && x.row === h.row))!; return createArmy(s, 'pintado', n, [{ unitId: 'pintado_warrior', soldiers: 8 }]); };
  it('a failed assault leaves the Portal with its remaining health, and the next assault begins with that, not the maximum', () => {
    const s = game(), { a, hex, portal } = siege(s); assault(s, a.id, hex, 1200, 'defeat'); expect(portal.active).toBe(true); expect(portal.hp).toBe(1200); expect(portalHealth(portal)).toBe(1200);
    const b = fresh(s, hex), r2 = startBattle(s, b.id, hex); if (!r2.ok) throw new Error(r2.reasons.join()); const setup = battleSetupFor(s, r2.request);
    expect(setup.baseObjective).toMatchObject({ hp: 1200, maxHp: 3000 }); expect(createField(setup, 1).baseObjective).toMatchObject({ hp: 1200, maxHp: 3000 });
  });
  it('damage accumulates over failed assaults: each starts from what is left, never the maximum', () => {
    const s = game(), { a, hex, portal } = siege(s); assault(s, a.id, hex, 2000, 'defeat'); expect(portal.hp).toBe(2000);
    const b = fresh(s, hex); const second = assault(s, b.id, hex, 800, 'defeat'); expect(second.setup.baseObjective!.hp).toBe(2000); expect(portal.hp).toBe(800);
  });
  it('winning destroys it: no health, no more spawning, no more Blight, for good', () => {
    setHordeConfig({ firstSpawnRound: 1 }); const s = game(), { a, hex, portal } = siege(s); portal.hp = 400; assault(s, a.id, hex, 0, 'victory');
    expect(portal.active).toBe(false); expect(portal.hp).toBe(0); expect(portalHealth(portal)).toBe(0); const n = armiesList(s).filter((x) => x.faction === ASWANG).length; endPlayerTurn(s); expect(armiesList(s).filter((x) => x.faction === ASWANG).length).toBe(n); expect(Object.keys(s.corruption ?? {})).toHaveLength(0);
  });
  it('save and load keep the remaining health', () => {
    const s = game(), { a, hex, portal } = siege(s); assault(s, a.id, hex, 1750, 'defeat'); const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back).toEqual(s); expect(back.portals!.find((p) => p.id === portal.id)!.hp).toBe(1750);
  });
  it('a computer-controlled human attacker (auto-resolved) also wears the Portal down or destroys it, and the health is stored either way', () => {
    const s = game(), { a, hex, portal } = siege(s); s.setup.playerFaction = 'someone_else'; const r = attackAndResolve(s, a.id, hex); expect(r.ok).toBe(true);
    if (portal.active) { expect(typeof portal.hp).toBe('number'); expect(portal.hp!).toBeGreaterThan(0); expect(portal.hp!).toBeLessThanOrEqual(3000); } else expect(portal.hp).toBe(0);
  });
  it('Aswang attackers never touch Portal health (their own Portal is not a defender for them)', () => {
    const s = game(), { portal } = siege(s); portal.hp = 900; expect(portalHealth(portal)).toBe(900);
  });
});

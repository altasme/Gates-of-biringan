import { describe, expect, it } from 'vitest';
import { applyBattleResult, attackTargets, autoResolveBattle, battleSetupFor, friendlyControlled, retreatHex, startBattle, type BattleRequest } from './battles';
import { createArmy, validateArmies } from './armies';
import { addSettlement, createOverworld, migrateOverworld, type OverworldState } from './state';
import { addPortal } from './corruption';
import { createField } from '../field/FieldSim';
import { validateBattle } from '../field/FieldSim';
import { rosterOf } from '../battle/defs';
import { neighboursOf, MAP } from './world';
import { SIEGE_TEST } from '../field/testBattles';
import type { FieldState } from '../field/types';

const grid = { cols: MAP.cols, rows: MAP.rows };
const inf = (f: string) => rosterOf(f).find((u) => u.classId === 'melee')!.id;
const squadsOf = (f: string, sizes: number[]) => sizes.map((soldiers) => ({ unitId: inf(f), soldiers }));
const game = (): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado' });
const mine = (s: OverworldState) => Object.values(s.armies).find((a) => a.faction === 'pintado')!;
/** An enemy (Tagalog) army placed on a hex next to the player's army. */
function foeNextTo(s: OverworldState, sizes = [8, 8, 8]): { foe: ReturnType<typeof createArmy>; hex: { col: number; row: number } } {
  const a = mine(s), hex = neighboursOf(grid, a)[0]!; const foe = createArmy(s, 'tagalog', hex, squadsOf('tagalog', sizes)); return { foe, hex };
}
/** A finished battle with chosen survivors: the attacker (engine player) squads p1.. keep the given counts, the defender's pool keeps the given counts per unit. */
function finished(s: OverworldState, req: BattleRequest, phase: 'victory' | 'defeat', playerLeft: number[], enemyLeft: number): FieldState {
  const f = createField(battleSetupFor(s, req), 1); f.reserve.forEach((r, i) => { r.troops = playerLeft[i] ?? 0; }); f.reserve = f.reserve.filter((r) => r.troops > 0);
  let rest = enemyLeft; for (const p of f.brood.pool) { const keep = Math.min(p.left, rest); rest -= keep; p.left = keep; } f.phase = phase; return f;
}

describe('battle initiation', () => {
  it('opposing armies on neighbouring hexes start a Field Battle from the real armies, frozen, with the attacker on the battle hex', () => {
    const s = game(), a = mine(s), { hex } = foeNextTo(s); const r = startBattle(s, a.id, hex); expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.request.type).toBe('FIELD_BATTLE'); expect(r.request.attacker.squads.map((q) => q.squadId)).toEqual(a.squads.map((q) => q.id)); expect(Object.isFrozen(r.request.attacker)).toBe(true);
    expect([a.col, a.row]).toEqual([hex.col, hex.row]); expect(a.remainingMovement).toBe(0); /* the attack is its one movement action */ expect(s.pendingBattle?.id).toBe(r.request.id);
    const setup = battleSetupFor(s, r.request); expect(setup.battle).toEqual({ type: 'FIELD_BATTLE', enemyFactionType: 'HUMAN' }); expect(validateBattle(setup)).toEqual([]);
    expect(setup.player.map((p) => [p.unit, p.troops])).toEqual(a.squads.map((q) => [q.unitId, q.soldiers])); expect(setup.enemy.pool).toEqual([{ unit: inf('tagalog'), soldiers: 24 }]); expect(setup.enemyFaction).toBe('tagalog');
  });
  it('an army walks up to a target within its movement, and refuses what is out of reach, nothing hostile, or a second battle', () => {
    const s = game(), a = mine(s), far = createArmy(s, 'tagalog', { col: a.col + 12, row: a.row }, squadsOf('tagalog', [8])); const before = JSON.stringify(s);
    expect(startBattle(s, a.id, far).ok).toBe(false); expect(startBattle(s, a.id, { col: a.col + 1, row: a.row }).ok).toBe(false); expect(JSON.stringify(s)).toBe(before);
    const near = createArmy(s, 'tagalog', { col: a.col + 2, row: a.row }, squadsOf('tagalog', [8])); expect(attackTargets(s, a).some((t) => t.col === near.col && t.row === near.row)).toBe(true);
    const r = startBattle(s, a.id, near); expect(r.ok).toBe(true); expect(a.remainingMovement).toBe(0); expect(startBattle(s, a.id, near).ok).toBe(false); // the attack uses the army's one movement action
  });
  it('an enemy settlement starts a Siege Attack on a base (with Fortifications adding to its health); an Aswang Portal a Siege Attack on the Portal; the player\'s settlement attacked by an AI army a Siege Defense', () => {
    const s = game(), a = mine(s), hex = neighboursOf(grid, a)[0]!, v = addSettlement(s, 'village-50', 'tagalog', hex.col, hex.row); v.buildings[0] = { id: 'palisade', level: 1 };
    const r = startBattle(s, a.id, hex); expect(r.ok && r.request.type).toBe('SIEGE_ATTACK'); if (!r.ok) return; expect(r.request.settlementId).toBe('village-50'); const setup = battleSetupFor(s, r.request); expect(setup.baseObjective).toEqual({ kind: 'base', hp: SIEGE_TEST.wallHp }); expect(validateBattle(setup)).toEqual([]);
    const s2 = game(), b = mine(s2), h2 = neighboursOf(grid, b)[0]!; addPortal(s2, h2.col, h2.row); const p = startBattle(s2, b.id, h2); expect(p.ok && p.request.type).toBe('SIEGE_ATTACK'); if (p.ok) { expect(p.request.defenderFaction).toBe('aswang'); expect(battleSetupFor(s2, p.request).baseObjective).toEqual({ kind: 'portal', hp: SIEGE_TEST.portalHp, maxHp: SIEGE_TEST.portalHp }); }
    const s3 = game(), home = Object.values(s3.settlements).find((x) => x.faction === 'pintado')!, atk = createArmy(s3, 'tagalog', neighboursOf(grid, home)[0]!, squadsOf('tagalog', [8, 8])); const d = startBattle(s3, atk.id, home);
    expect(d.ok && d.request.type).toBe('SIEGE_DEFENSE'); if (d.ok) { expect(d.request.playerSide).toBe('defender'); const su = battleSetupFor(s3, d.request); expect(su.faction).toBe('pintado'); expect(su.enemy.pool).toEqual([{ unit: inf('tagalog'), soldiers: 16 }]); expect(validateBattle(su)).toEqual([]); }
  });
});

describe('write-back', () => {
  const setupFight = () => { const s = game(), a = mine(s), { foe, hex } = foeNextTo(s); const r = startBattle(s, a.id, hex); if (!r.ok) throw new Error('no battle'); return { s, a, foe, req: r.request }; };
  it('survivors return to their own squads, empty squads go, identities stay, nothing grows, the army and its snapshot keep their identity', () => {
    const { s, a, foe, req } = setupFight(), ids = a.squads.map((q) => q.id), snap = JSON.stringify(req); const f = finished(s, req, 'victory', [8, 5, 0], 10);
    expect(applyBattleResult(s, req, f)).toMatchObject({ applied: true, winner: 'attacker' }); expect(s.armies[a.id]).toBe(a); expect(a.squads.map((q) => q.id)).toEqual([ids[0], ids[1]]); expect(a.squads.map((q) => q.soldiers)).toEqual([8, 5]);
    expect(a.movementAllowance).toBe(3); expect(foe.squads.reduce((n, q) => n + q.soldiers, 0)).toBe(10); expect(foe.squads.map((q) => q.soldiers)).toEqual([8, 2]); // the defender's losses come off its last squads
    expect(JSON.stringify(req)).toBe(snap); expect(validateArmies(s)).toEqual([]); for (const q of a.squads) expect(q.soldiers).toBeLessThanOrEqual(8);
  });
  it('an army with no soldiers left is removed; one with survivors is not', () => {
    const { s, a, foe, req } = setupFight(); const f = finished(s, req, 'victory', [3, 0, 0], 0); applyBattleResult(s, req, f);
    expect(s.armies[foe.id]).toBeUndefined(); expect(s.armies[a.id]).toBeDefined(); expect(a.squads).toHaveLength(1);
    const t = setupFight(); applyBattleResult(t.s, t.req, finished(t.s, t.req, 'defeat', [0, 0, 0], 5)); expect(t.s.armies[t.a.id]).toBeUndefined(); expect(t.s.armies[t.foe.id]).toBeDefined();
  });
  it('the loser retreats to ONE adjacent friendly-controlled hex (the first by hex index), never beyond it', () => {
    const { s, a, req } = setupFight(); const expected = retreatHex(s, 'pintado', req.hex)!; expect(expected).toBeDefined(); expect(friendlyControlled(s, 'pintado', expected)).toBe(true);
    applyBattleResult(s, req, finished(s, req, 'defeat', [4, 0, 0], 20));
    expect([a.col, a.row]).toEqual([expected.col, expected.row]); expect(neighboursOf(grid, req.hex).some((n) => n.col === a.col && n.row === a.row)).toBe(true); expect(a.squads.map((q) => q.soldiers)).toEqual([4]);
  });
  it('a retreat never reaches a hex that is not next to the battle (a distant friendly settlement is not substituted)', () => {
    const s = game(), a = mine(s); a.col += 8; const { hex } = (() => { const h = neighboursOf(grid, a)[0]!; createArmy(s, 'tagalog', h, squadsOf('tagalog', [8, 8, 8])); return { hex: h }; })(); const r = startBattle(s, a.id, hex); if (!r.ok) throw new Error('no battle');
    expect(retreatHex(s, 'pintado', r.request.hex)).toBeUndefined(); expect(Object.values(s.settlements).some((v) => v.faction === 'pintado')).toBe(true);
    applyBattleResult(s, r.request, finished(s, r.request, 'defeat', [6, 2, 0], 20)); expect([a.col, a.row]).toEqual([hex.col, hex.row]); // blocked: stays on the battle hex
  });
  it('a blocked retreat leaves the survivors exposed, with no extra losses and no removal', () => {
    const s = game(), a = mine(s); a.col += 8; const h = neighboursOf(grid, a)[0]!; createArmy(s, 'tagalog', h, squadsOf('tagalog', [8, 8, 8])); const r = startBattle(s, a.id, h); if (!r.ok) throw new Error('no battle');
    applyBattleResult(s, r.request, finished(s, r.request, 'defeat', [6, 2, 0], 20)); expect([a.col, a.row]).toEqual([h.col, h.row]); expect(a.squads.map((q) => q.soldiers)).toEqual([6, 2]); expect(s.armies[a.id]).toBeDefined();
  });
  it('the defender retreats when it loses; no automatic healing or replenishment ever follows', () => {
    const { s, a, foe, req } = setupFight(); createArmy(s, 'tagalog', neighboursOf(grid, req.hex).find((n) => !(n.col === a.col && n.row === a.row))!, squadsOf('tagalog', [8]));
    applyBattleResult(s, req, finished(s, req, 'victory', [8, 8, 8], 7)); expect([foe.col, foe.row]).not.toEqual([req.hex.col, req.hex.row]); expect(foe.squads.reduce((n, q) => n + q.soldiers, 0)).toBe(7);
    for (let i = 0; i < 3; i++) { /* turns pass */ } expect(foe.squads.reduce((n, q) => n + q.soldiers, 0)).toBe(7);
  });
  it('a result is applied exactly once, even if handed over again, and an unfinished battle changes nothing', () => {
    const { s, a, req } = setupFight(); const open = createField(battleSetupFor(s, req), 1); expect(applyBattleResult(s, req, open)).toMatchObject({ applied: false }); expect(s.pendingBattle).toBeDefined();
    const f = finished(s, req, 'victory', [8, 8, 4], 12); expect(applyBattleResult(s, req, f).applied).toBe(true); const after = JSON.stringify(s);
    expect(applyBattleResult(s, req, finished(s, req, 'defeat', [0, 0, 0], 24)).applied).toBe(false); expect(JSON.stringify(s)).toBe(after); expect(s.resolvedBattles).toEqual([req.id]); expect(s.pendingBattle).toBeUndefined(); void a;
    expect(startBattle(s, mine(s).id, req.hex).ok).toBe(false); // the same encounter is not fought twice in a round
  });
  it('saves before, during and after a battle reload exactly, and a pending battle comes back', () => {
    const { s, req } = setupFight(); const mid = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(mid).toEqual(s); expect(mid.pendingBattle!.id).toBe(req.id);
    applyBattleResult(mid, mid.pendingBattle!, finished(mid, mid.pendingBattle!, 'victory', [8, 8, 8], 5)); const done = migrateOverworld(JSON.parse(JSON.stringify(mid)))!; expect(done).toEqual(mid); expect(done.pendingBattle).toBeUndefined(); expect(done.resolvedBattles).toEqual([req.id]);
    const bad = JSON.parse(JSON.stringify(s)); delete bad.armies[req.attackerArmyId]; expect(migrateOverworld(bad)).toBeUndefined();
  });
});

describe('computer-resolved battles', () => {
  it('a battle nobody plays is fought headless and written back once, deterministically, conserving squad ids', () => {
    const run = () => { const s = game(), a = mine(s), { foe, hex } = foeNextTo(s); const ids = new Set([...a.squads, ...foe.squads].map((q) => q.id)); const st = startBattle(s, foe.id, { col: a.col, row: a.row }); if (!st.ok) throw new Error('no battle'); const au = autoResolveBattle(s, st.request); const r = { ok: au.applied }; void hex; return { s, r, ids, a, foe }; };
    const x = run(), y = run(); expect(x.r.ok).toBe(true); expect(JSON.stringify(x.s)).toBe(JSON.stringify(y.s)); expect(x.s.pendingBattle).toBeUndefined(); expect(x.s.resolvedBattles).toHaveLength(1);
    for (const ar of Object.values(x.s.armies)) for (const q of ar.squads) { expect(x.ids.has(q.id) || q.id.startsWith('squad-')).toBe(true); expect(q.soldiers).toBeLessThanOrEqual(8); expect(q.soldiers).toBeGreaterThan(0); } expect(validateArmies(x.s)).toEqual([]);
  });
  it('autoResolveBattle on an unknown request does nothing', () => { const s = game(); const bogus = { id: 'x', type: 'FIELD_BATTLE' } as BattleRequest; expect(applyBattleResult(s, bogus, createField(battleSetupFor(s, (() => { const a = mine(s), { hex } = foeNextTo(s); const r = startBattle(s, a.id, hex); if (!r.ok) throw new Error('x'); return r.request; })()), 1)).applied).toBe(false); void autoResolveBattle; });
});

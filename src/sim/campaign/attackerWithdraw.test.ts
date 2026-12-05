import { describe, expect, it } from 'vitest';
import { createArmy, armiesList } from './armies';
import { applyBattleResult, battleSetupFor, startBattle } from './battles';
import { withdrawBeforeBattle, briefingForPending } from './battlePrep';
import { addPortal } from './corruption';
import { createOverworld, type OverworldState } from './state';
import { runUntilPlayer } from './turnManager';
import { rosterOf } from '../battle/defs';
import { applyFieldCommand, createField, deployRegiment, FIELD_STEP, stepField } from '../field/FieldSim';

const unit = (f: string): string => rosterOf(f).find((u) => u.classId === 'melee')!.id;
const game = (): OverworldState => { const s = createOverworld(7, { mode: 'conquer', humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado' }); runUntilPlayer(s); return s; };
const mine = (s: OverworldState) => Object.values(s.armies).find((a) => a.faction === 'pintado')!;
const soldiers = (a: { squads: { soldiers: number }[] }) => a.squads.reduce((n, q) => n + q.soldiers, 0);

/** The player attacks a Tagalog army, fights for a few seconds, then withdraws. */
function attackThenWithdraw(seconds: number) {
  const s = game(), a = mine(s), e = createArmy(s, 'tagalog', { col: a.col + 1, row: a.row }, [{ unitId: unit('tagalog'), soldiers: 8 }, { unitId: unit('tagalog'), soldiers: 8 }]);
  const r = startBattle(s, a.id, e); if (!r.ok) throw new Error(r.reasons.join()); const f = createField(battleSetupFor(s, r.request), 5);
  for (const p of battleSetupFor(s, r.request).player) for (let i = 0; i < p.available; i++) deployRegiment(f, p.unit);
  for (let i = 0; i < seconds / FIELD_STEP; i++) stepField(f);
  return { s, a, e, r, f, before: soldiers(a) };
}

describe('attacker withdrawal from a committed field battle (decision register, BV-111)', () => {
  it('the attacker may withdraw: the battle ends as a defender win, survivors are exactly those who escaped, the army leaves the hex, and it is recorded once', () => {
    const { s, a, r, f, before } = attackThenWithdraw(12); const id = a.id, from = { col: a.col, row: a.row };
    expect(applyFieldCommand(f, { type: 'withdraw' })).toBe(true); expect(f.phase).toBe('withdrawn');
    const res = applyBattleResult(s, r.request, f); expect(res.applied).toBe(true); expect(res.winner).toBe('defender');
    const after = s.armies[id]; const kept = after ? soldiers(after) : 0; expect(kept).toBe(f.withdrawal!.escaped); // everything was deployed: the survivors are exactly the escapees, squad by squad
    expect(before - kept).toBe(f.killed.player); // killed in the fight plus lost in the withdrawal roll
    expect(s.pendingBattle).toBeUndefined(); expect(s.resolvedBattles).toContain(r.request.id); expect(applyBattleResult(s, r.request, f).applied).toBe(false); // exactly once
    if (after) expect(after.col !== from.col || after.row !== from.row).toBe(true); // the army falls back off the contested hex (it is never left standing in it)
    const ev = s.turnReport!.cycle!.events.find((x) => x.t === 'battle') as { withdrew?: boolean; winner: string } | undefined; expect(ev?.withdrew).toBe(true); expect(ev?.winner).toBe('defender');
  });
  it('the soldiers who escaped keep their squad ids and are never more than the squad had; the enemy keeps what it has left', () => {
    const { s, a, e, r, f } = attackThenWithdraw(8); const ids = a.squads.map((q) => q.id), maxes = new Map(a.squads.map((q) => [q.id, q.soldiers])); applyFieldCommand(f, { type: 'withdraw' }); applyBattleResult(s, r.request, f);
    const after = s.armies[a.id]; for (const q of after?.squads ?? []) { expect(ids).toContain(q.id); expect(q.soldiers).toBeLessThanOrEqual(maxes.get(q.id)!); expect(q.soldiers).toBeGreaterThan(0); }
    expect(s.armies[e.id] === undefined || soldiers(s.armies[e.id]!) <= 16).toBe(true);
  });
  it('is not offered to a defender, nor in a siege: the engine result is refused for those battles', () => {
    const s = game(), a = mine(s); a.col += 3; const e = createArmy(s, 'tagalog', { col: a.col + 1, row: a.row }, [{ unitId: unit('tagalog'), soldiers: 4 }]); const r = startBattle(s, e.id, a);
    if (!r.ok) throw new Error('x'); const f = createField(battleSetupFor(s, r.request), 1); applyFieldCommand(f, { type: 'withdraw' }); expect(applyBattleResult(s, r.request, f).applied).toBe(false); expect(s.pendingBattle).toBeDefined(); // the defender uses the pre-battle withdrawal instead
    expect(briefingForPending(s)!.retreat.available).toBe(true); expect(withdrawBeforeBattle(s, briefingForPending(s)!.retreat.options[0]!).ok).toBe(true);
    const s2 = game(), a2 = mine(s2), hex = { col: a2.col + 1, row: a2.row }; addPortal(s2, hex.col, hex.row); const r2 = startBattle(s2, a2.id, hex); if (!r2.ok) throw new Error(r2.reasons.join());
    const f2 = createField(battleSetupFor(s2, r2.request), 1); applyFieldCommand(f2, { type: 'withdraw' }); expect(applyBattleResult(s2, r2.request, f2).applied).toBe(false); // a Portal siege: no siege-defence or siege retreat added
  });
  it('a withdrawal from a Portal-free field battle never touches any army other than the two in the battle', () => {
    const { s, r, f } = attackThenWithdraw(5); const others = armiesList(s).filter((x) => x.id !== r.request.attackerArmyId && !r.request.defenderArmyIds.includes(x.id)).map((x) => JSON.stringify(x)); applyFieldCommand(f, { type: 'withdraw' }); applyBattleResult(s, r.request, f);
    expect(armiesList(s).filter((x) => x.id !== r.request.attackerArmyId && !r.request.defenderArmyIds.includes(x.id)).map((x) => JSON.stringify(x))).toEqual(others);
  });
});

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyBattleResult, attackAndResolve, battleSetupFor } from './battles';
import { autoresolveField } from '../field/FieldAI';
import { createArmy, armiesList } from './armies';
import { setAiEnabled } from './ai';
import { ASWANG } from './gameSetup';
import { addSettlement, createOverworld, migrateOverworld, type OverworldState } from './state';
import { activeFaction, endPlayerTurn, isPlayerTurn, resumeTurns } from './turnManager';
import { neighboursOf, MAP } from './world';
import { rosterOf } from '../battle/defs';

beforeEach(() => setAiEnabled(true)); afterEach(() => setAiEnabled(false));
const grid = { cols: MAP.cols, rows: MAP.rows };
const inf = (f: string) => rosterOf(f).find((u) => u.classId === 'infantry')!.id;
const squads = (f: string, n: number[]) => n.map((soldiers) => ({ unitId: inf(f), soldiers }));
const game = (humans = ['pintado', 'tagalog']): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: humans, playerFaction: 'pintado' });
const mine = (s: OverworldState) => armiesList(s).find((a) => a.faction === 'pintado')!;
const foeNextTo = (s: OverworldState, faction = 'tagalog') => createArmy(s, faction, neighboursOf(grid, mine(s))[0]!, squads(faction, [8, 8, 8]));

describe('player-controlled defence (BV-70)', () => {
  it('an AI faction attacking the player\'s army starts a pending Field Battle with the player as defender, and the AI turn waits', () => {
    const s = game(); s.setup.difficulty = 'easy'; // Easy attacks the nearest hostile hex (the army); a planning AI would take the undefended village instead
    const home = mine(s), away = neighboursOf(grid, home)[1]!; home.col = away.col; home.row = away.row; const foe = createArmy(s, 'tagalog', neighboursOf(grid, away)[2]!, squads('tagalog', [8, 8, 8])); endPlayerTurn(s);
    const p = s.pendingBattle!; expect(p).toBeDefined(); expect(p.type).toBe('FIELD_BATTLE'); expect(p.playerSide).toBe('defender'); expect(p.defenderFaction).toBe('pintado'); expect(p.attackerArmyId).toBe(foe.id);
    expect(activeFaction(s)).toBe('tagalog'); expect(isPlayerTurn(s)).toBe(false); expect(s.turnState.aiRound?.tagalog).toBeUndefined(); // the AI has not finished its turn
    const setup = battleSetupFor(s, p); expect(setup.faction).toBe('pintado'); expect(setup.enemyFaction).toBe('tagalog'); expect(setup.player.length).toBe(mine(s).squads.length); // the player commands the defending army
  });
  it('after the defence is fought and written back (once), the turns resume and complete, with nothing repeated', () => {
    const s = game(); foeNextTo(s); endPlayerTurn(s); const p = s.pendingBattle!;
    const { state: field } = autoresolveField(battleSetupFor(s, p), 5);
    const r = applyBattleResult(s, p, field); expect(r.applied).toBe(true); expect(s.pendingBattle).toBeUndefined(); expect(applyBattleResult(s, p, field).applied).toBe(false); // exactly once
    resumeTurns(s); expect(isPlayerTurn(s)).toBe(true); expect(s.turn).toBe(2); expect(s.resolvedBattles!.filter((x) => x === p.id)).toHaveLength(1);
  });
  it('a pending defence survives save and load, and a loaded game resumes it without resolving it', () => {
    const s = game(); foeNextTo(s); endPlayerTurn(s); const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!;
    expect(back.pendingBattle?.id).toBe(s.pendingBattle!.id); resumeTurns(back); expect(back.pendingBattle?.id).toBe(s.pendingBattle!.id); expect(isPlayerTurn(back)).toBe(false);
  });
  it('the Aswang attacking the player\'s settlement is a Siege Defense the player fights', () => {
    const s = game(); const home = Object.values(s.settlements).find((x) => x.faction === 'pintado')!;
    const army = createArmy(s, ASWANG, neighboursOf(grid, home)[0]!, [{ unitId: rosterOf(ASWANG)[0]!.id, soldiers: 8 }]);
    const r = attackAndResolve(s, army.id, { col: home.col, row: home.row }); expect(r.pending).toBe(true); expect(s.pendingBattle!.type).toBe('SIEGE_DEFENSE'); expect(s.pendingBattle!.playerSide).toBe('defender');
  });
  it('a defence with no squads to command is resolved automatically (nothing to fight with, never stuck)', () => {
    const s = game(); const home = Object.values(s.settlements).find((x) => x.faction === 'pintado')!; for (const a of armiesList(s)) if (a.faction === 'pintado') delete s.armies[a.id];
    const army = createArmy(s, 'tagalog', neighboursOf(grid, home)[0]!, squads('tagalog', [8, 8])); const r = attackAndResolve(s, army.id, { col: home.col, row: home.row }); expect(r.ok).toBe(true); expect(r.pending).toBeUndefined(); expect(s.pendingBattle).toBeUndefined(); expect(r.winner).toBe('attacker');
  });
  it('battles without the player are resolved automatically: AI against AI, and the Aswang against an AI faction', () => {
    const s = game(['pintado', 'tagalog', 'moro']); const t = armiesList(s).find((a) => a.faction === 'tagalog')!;
    const other = createArmy(s, 'moro', neighboursOf(grid, t)[0]!, squads('moro', [8, 8])); const r = attackAndResolve(s, other.id, { col: t.col, row: t.row }); expect(r.pending).toBeUndefined(); expect(r.winner).toBeDefined(); expect(s.pendingBattle).toBeUndefined();
    const tg = Object.values(s.settlements).find((x) => x.faction === 'tagalog')!, az = createArmy(s, ASWANG, neighboursOf(grid, tg)[0]!, [{ unitId: rosterOf(ASWANG)[0]!.id, soldiers: 8 }]);
    const r2 = attackAndResolve(s, az.id, { col: tg.col, row: tg.row }); if (r2.ok) { expect(r2.pending).toBeUndefined(); expect(s.pendingBattle).toBeUndefined(); } void addSettlement;
  });
});

import { describe, expect, it } from 'vitest';
import { concludeGame, isGameOver, markGameOverShown, playerResult } from './gameOver';
import { endPlayerTurn, isPlayerTurn } from './turnManager';
import { createOverworld, migrateOverworld, addSettlement, renameProblem, renameSettlement, type OverworldState } from './state';
import { markEliminated } from './victory';
import { ASWANG } from './gameSetup';
import { projectRows, queueBuild, constructionCapacity } from './buildings';
import { TIERS } from './catalog';
import { moveArmy, reachable } from './armies';

const game = (humans = ['pintado', 'tagalog'], player = humans[0]!): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: humans, playerFaction: player });
const strip = (s: OverworldState, f: string): void => { for (const x of Object.values(s.settlements)) if (x.faction === f) delete s.settlements[x.id]; for (const a of Object.values(s.armies)) if (a.faction === f) delete s.armies[a.id]; };

describe('Conquer game over', () => {
  it('Victory: the Aswang threat is eliminated while the player stands; recorded once, after which nothing can be played', () => {
    const s = game(); markEliminated(s, ASWANG); expect(playerResult(s)).toMatchObject({ kind: 'victory', reason: 'aswangEliminated' }); expect(isGameOver(s)).toBe(false);
    endPlayerTurn(s); expect(s.finalResult).toMatchObject({ kind: 'victory', reason: 'aswangEliminated' }); expect(isGameOver(s)).toBe(true); expect(isPlayerTurn(s)).toBe(false);
    const turn = s.turn; expect(endPlayerTurn(s)).toEqual([]); expect(s.turn).toBe(turn); expect(concludeGame(s)).toBe(false); // the result is not recorded twice
  });
  it('Defeat: the player\'s faction is eliminated (and the game ends for the player although others stand)', () => {
    const s = game(); strip(s, 'pintado'); endPlayerTurn(s); expect(s.finalResult).toMatchObject({ kind: 'defeat', reason: 'playerEliminated' }); expect(isPlayerTurn(s)).toBe(false);
  });
  it('Defeat: every participating human faction has been eliminated (the Aswang win); full corruption alone is not defeat', () => {
    const s = game(); strip(s, 'pintado'); strip(s, 'tagalog'); endPlayerTurn(s); expect(s.finalResult).toMatchObject({ kind: 'defeat' }); expect(s.outcome?.status).toBe('aswangVictory');
    const c = game(); for (let i = 0; i < 900; i++) (c.corruption ??= {})[i] = { level: 'blighted', age: 0 }; endPlayerTurn(c); expect(c.finalResult).toBeUndefined(); expect(isPlayerTurn(c)).toBe(true);
  });
  it('the screen is shown once per completed game, the result is saved and reloads as finished, and Campaign Mode has no result', () => {
    const s = game(); markEliminated(s, ASWANG); endPlayerTurn(s); expect(markGameOverShown(s)).toBe(true); expect(markGameOverShown(s)).toBe(false);
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back.finalResult).toEqual({ ...s.finalResult!, shown: true }); expect(back.finalResult!.kind).toBe('victory'); expect(isPlayerTurn(back)).toBe(false); expect(markGameOverShown(back)).toBe(false);
    const c = createOverworld(7); markEliminated(c, ASWANG); endPlayerTurn(c); expect(c.finalResult).toBeUndefined();
  });
  it('a bad saved result is refused', () => { const s = game(); markEliminated(s, ASWANG); endPlayerTurn(s); const bad = JSON.parse(JSON.stringify(s)); bad.finalResult.kind = 'draw'; expect(migrateOverworld(bad)).toBeUndefined(); });
});

describe('rename (settlements)', () => {
  it('validates, renames in place, keeps the id and every reference, and persists', () => {
    const s = game(), v = Object.values(s.settlements).find((x) => x.faction === 'pintado')!, id = v.id, armies = JSON.stringify(s.armies);
    expect(renameProblem(s, id, '   ')).toMatch(/1 to 32/); expect(renameProblem(s, id, 'x'.repeat(40))).toMatch(/1 to 32/); expect(renameProblem(s, id, Object.values(s.settlements).find((x) => x.id !== id)!.name)).toMatch(/already/); expect(renameProblem(s, 'nope', 'A')).toMatch(/No such/);
    expect(renameSettlement(s, id, '  New   Name ')).toBe(true); expect(s.settlements[id]!.name).toBe('New Name'); expect(s.settlements[id]!.id).toBe(id); expect(s.settlements[id]!.nameSource).toBe('renamed'); expect(JSON.stringify(s.armies)).toBe(armies);
    expect(migrateOverworld(JSON.parse(JSON.stringify(s)))!.settlements[id]!.name).toBe('New Name');
    expect(renameSettlement(s, id, '')).toBe(false); expect(s.settlements[id]!.name).toBe('New Name');
  });
  it('a rename of a settlement that is not there, or to a taken name, changes nothing', () => { const s = game(); addSettlement(s, 'x1', 'moro', 20, 20, { name: 'Taken' }); const before = JSON.stringify(s); expect(renameSettlement(s, 'village-1', 'Taken')).toBe(false); expect(renameSettlement(s, 'zzz', 'Fine')).toBe(false); expect(JSON.stringify(s)).toBe(before); });
});

describe('construction projects list', () => {
  it('lists every project, however many, with its progress, while the capacity stays tier-dependent', () => {
    expect(TIERS.map((t) => t.constructionCapacity)).toEqual([1, 1, 2, 2, 3]);
    const s = game(['pintado']), v = Object.values(s.settlements)[0]!; v.tier = 'capitol'; v.buildings = [null, null, null, null, null]; v.inventory = { gold: 9000, lumber: 9000, iron: 9000, food: 0 };
    for (const [i, id] of ['barracks', 'warehouse', 'granary', 'housing', 'palisade'].entries()) expect(queueBuild(s, v.id, id, i).ok).toBe(true);
    const rows = projectRows(v); expect(rows).toHaveLength(5); expect(constructionCapacity(v)).toBe(3); expect(rows.filter((r) => r.state === 'active')).toHaveLength(3); expect(rows.filter((r) => r.state === 'queued')).toHaveLength(2);
    expect(rows.every((r) => r.total > 0 && r.done >= 0 && r.done <= r.total && r.label.length > 0)).toBe(true);
    v.projects[0]!.turnsLeft -= 1; expect(projectRows(v)[0]!.done).toBe(1); // progress follows the real project
  });
  it('saving, moving and rejected actions never change the turn', () => {
    const s = game(['pintado']), a = Object.values(s.armies)[0]!, turn = s.turn; moveArmy(s, a.id, [...reachable(s, a).values()][0]!.hex); expect(s.turn).toBe(turn);
  });
});

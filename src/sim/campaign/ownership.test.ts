import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { campaignAi, setAiEnabled } from './ai';
import { cancelProject, demolish, moveProject, pauseProject, playerMayManage, queueBuild, queueUpgrade, resumeProject, upgradeTier } from './buildings';
import { armiesList } from './armies';
import { assignSquad, formArmy, queueRecruit } from './recruitment';
import { createOverworld, renameSettlement, type OverworldState, type Settlement } from './state';
import { transferSettlement } from './occupation';
import { buildImprovement, placeUnplaced, upgradeImprovement, territoryOf, terrainOfHex, canBuildImprovement } from './territory';

beforeEach(() => setAiEnabled(false)); afterEach(() => setAiEnabled(false));
const game = (): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado' });
const own = (s: OverworldState): Settlement => Object.values(s.settlements).find((x) => x.faction === 'pintado')!;
const foe = (s: OverworldState): Settlement => Object.values(s.settlements).find((x) => x.faction === 'tagalog')!;
const rich = (v: Settlement): void => { v.inventory = { gold: 5000, lumber: 5000, iron: 5000, food: 5000 }; };

describe('settlement ownership enforcement', () => {
  it('the player manages their own settlement', () => {
    const s = game(), v = own(s); rich(v); expect(playerMayManage(s, v.id).ok).toBe(true);
    expect(queueBuild(s, v.id, 'housing', 0, 'pintado').ok).toBe(true); expect(queueRecruit(s, v.id, 'infantry', 2, 'pintado').ok).toBe(true); expect(renameSettlement(s, v.id, 'Mine Now', 'pintado')).toBe(true);
  });
  it('the player cannot build, upgrade, demolish, recruit, rename, upgrade the tier or manage projects in another faction\'s settlement', () => {
    const s = game(), v = foe(s); rich(v); const me = 'pintado', before = JSON.stringify(v);
    expect(queueBuild(s, v.id, 'housing', 0, me).ok).toBe(false); expect(queueUpgrade(s, v.id, 0, me).ok).toBe(false); expect(demolish(s, v.id, 0, me).ok).toBe(false);
    expect(queueRecruit(s, v.id, 'infantry', 2, me).ok).toBe(false); expect(upgradeTier(s, v.id, me).ok).toBe(false); expect(renameSettlement(s, v.id, 'Stolen', me)).toBe(false);
    queueBuild(s, v.id, 'housing', 0); const p = v.projects[0]!; // the owner starts a project; the player cannot touch it
    expect(pauseProject(v, p.id, me).ok).toBe(false); expect(resumeProject(v, p.id, me).ok).toBe(false); expect(moveProject(v, p.id, 1, me).ok).toBe(false); expect(cancelProject(s, v.id, p.id, me).ok).toBe(false);
    expect(v.projects).toHaveLength(1); expect(v.name).not.toBe('Stolen'); expect(JSON.stringify(v)).not.toBe(before); // only the owner's own project start changed it
    expect(playerMayManage(s, v.id)).toMatchObject({ ok: false, reasons: ['This settlement belongs to another faction.'] }); // what the UI asks before opening a panel
  });
  it('the player cannot assign squads or form armies from another faction\'s garrison', () => {
    const s = game(), v = foe(s); v.garrison = [{ id: 'g1', unitId: armiesList(s).find((a) => a.faction === 'tagalog')!.squads[0]!.unitId, soldiers: 5 }];
    const army = armiesList(s).find((a) => a.faction === 'pintado')!;
    expect(assignSquad(s, v.id, 'g1', army.id, 'pintado').ok).toBe(false); expect(formArmy(s, v.id, ['g1'], 'pintado').ok).toBe(false); expect(v.garrison).toHaveLength(1);
    expect(formArmy(s, v.id, ['g1'], 'tagalog').ok).toBe(true); // its owner can
  });
  it('the player cannot build, upgrade or place improvements on another faction\'s territory', () => {
    const s = game(), v = foe(s); rich(v); const hex = territoryOf(s, v.id).find((h) => canBuildImprovement(s, h, 'lumber_yard').ok || canBuildImprovement(s, h, 'island_gardens').ok || canBuildImprovement(s, h, 'gold_mine').ok);
    for (const h of territoryOf(s, v.id)) for (const id of ['farm', 'lumber_yard', 'gold_mine']) expect(buildImprovement(s, h, id, 'pintado').ok).toBe(false);
    if (hex !== undefined) { expect(buildImprovement(s, hex, terrainOfHex(s, hex) === 'forest' ? 'lumber_yard' : 'farm', 'pintado').ok).toBe(false); }
    s.improvements = { [territoryOf(s, v.id)[0]!]: { id: 'farm', level: 1 } }; expect(upgradeImprovement(s, territoryOf(s, v.id)[0]!, 'pintado').ok).toBe(false);
    s.unplacedImprovements = [{ id: 'u1', settlementId: v.id, kind: 'farm', level: 1, legacy: { building: 'farm', level: 1, reason: 'test' } }]; expect(placeUnplaced(s, 'u1', territoryOf(s, v.id)[1]!, 'pintado').ok).toBe(false);
  });
  it('the AI still manages its own settlements', () => {
    setAiEnabled(true); const s = game(), v = foe(s); rich(v); const r = campaignAi(s, 'tagalog'); expect(r.recruited + r.developed).toBeGreaterThan(0);
    expect(queueRecruit(s, v.id, 'infantry', 1, 'tagalog').ok).toBe(true);
  });
  it('a captured settlement becomes manageable by its new owner and not by the old one', () => {
    const s = game(), v = own(s); rich(v); transferSettlement(s, v.id, 'tagalog');
    expect(queueBuild(s, v.id, 'housing', 0, 'pintado').ok).toBe(false); expect(queueBuild(s, v.id, 'housing', 0, 'tagalog').ok).toBe(true); expect(playerMayManage(s, v.id).ok).toBe(false);
  });
});

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setAiEnabled } from './ai';
import { resetAswangStart } from './aswangStart';
import { addPortal } from './corruption';
import { createOverworld, type OverworldState } from './state';
import { endPlayerTurn } from './turnManager';
import { resetHordeConfig } from './horde';
import { ASWANG } from './gameSetup';
import { canUpgrade, queueBuild, queueUpgrade, upgradeTier } from './buildings';
import { canRecruit, queueRecruit } from './recruitment';
import { buildImprovement, progressImprovements, upgradeImprovement } from './territory';
import { foundSettlement } from './founding';
import { aiDevelopTurn } from './aiSpending';
import { armiesList } from './armies';
import { setFogEnabled } from './fog';

beforeEach(() => { setAiEnabled(true); resetAswangStart(); resetHordeConfig(); setFogEnabled(true); });
afterEach(() => { resetHordeConfig(); });
const game = (): OverworldState => createOverworld(11, { mode: 'conquer', humanFactions: ['tagalog', 'pintado'], playerFaction: 'tagalog' });
const aswangOwned = (s: OverworldState) => Object.values(s.settlements).filter((x) => x.faction === ASWANG);

describe('Aswang are exempt from every human economy system (audit of all decision paths, decision register item 5)', () => {
  it('forty AI rounds with Portals: the Aswang never found, build, recruit, queue, hold stock or spend (state invariants every round)', () => {
    const s = game(); addPortal(s, 14, 14); addPortal(s, 20, 20); const stockBefore = JSON.stringify(s.settlements);
    for (let r = 0; r < 40 && !s.pendingBattle; r++) {
      endPlayerTurn(s);
      for (const x of aswangOwned(s)) { expect(x.projects).toHaveLength(0); expect(x.recruiting ?? []).toHaveLength(0); expect(x.garrison ?? []).toHaveLength(0); }
      for (const a of armiesList(s).filter((q) => q.faction === ASWANG)) for (const q of a.squads) expect(q.soldiers).toBeGreaterThan(0);
    }
    expect(aswangOwned(s).filter((x) => !JSON.parse(stockBefore)[x.id])).toHaveLength(0); // no Aswang settlement was ever founded
    expect(Object.keys(s.settlements).every((id) => s.settlements[id]!.faction !== ASWANG || JSON.parse(stockBefore)[id])).toBe(true);
  });
  it('every direct API refuses an Aswang-owned settlement or hex: build, upgrade, tier, recruit, improvement, found', () => {
    const s = game(); const home = Object.values(s.settlements).find((x) => x.faction === 'pintado')!; home.faction = ASWANG; // as if an Aswang army had taken it
    expect(queueBuild(s, home.id, 'barracks', 0, ASWANG).ok).toBe(false); expect(queueUpgrade(s, home.id, 0, ASWANG).ok).toBe(false); expect(canUpgrade(home, 0, ASWANG).ok).toBe(false);
    expect(upgradeTier(s, home.id, ASWANG).ok).toBe(false); expect(canRecruit(s, home.id, 'melee', ASWANG).ok).toBe(false); expect(queueRecruit(s, home.id, 'melee', ASWANG).ok).toBe(false);
    expect(home.projects).toHaveLength(0); expect(home.recruiting ?? []).toHaveLength(0);
    const hex = { col: home.col + 4, row: home.row }; expect(foundSettlement(s, ASWANG, hex).ok).toBe(false); expect(foundSettlement(s, ASWANG, hex).reasons.join()).toMatch(/human/i);
    const k = Object.keys(s.territory ?? {}).map(Number).find((i) => s.territory![i] === home.id && i !== home.row * 40 + home.col);
    if (k !== undefined) { expect(buildImprovement(s, k, 'lumber_camp', ASWANG).ok).toBe(false); }
  });
  it('an improvement that was still under construction when its hex fell to the Aswang stays frozen (the Aswang never construct)', () => {
    const s = game(); const home = Object.values(s.settlements).find((x) => x.faction === 'pintado')!;
    const k = Object.keys(s.territory ?? {}).map(Number).find((i) => s.territory![i] === home.id && i !== home.row * (s.setup.mapSize === undefined ? 40 : 40) + home.col)!;
    (s.improvements ??= {})[k] = { id: 'lumber_camp', level: 0, build: { toLevel: 1, turnsLeft: 1, paid: {} } }; home.faction = ASWANG;
    progressImprovements(s, ASWANG); expect(s.improvements[k]!.build).toBeDefined(); expect(s.improvements[k]!.level).toBe(0); expect(upgradeImprovement(s, k, ASWANG).ok).toBe(false);
  });
  it('the AI spending entry points do nothing for the Aswang', () => {
    const s = game(); addPortal(s, 14, 14); const snap = (): string => JSON.stringify([s.settlements, s.armies, s.portals, s.improvements]); const before = snap(); const r = aiDevelopTurn(s, ASWANG); expect(r).toEqual({ essential: 0, lower: 0 }); expect(snap()).toBe(before); // no settlement, stock, army, Portal or improvement changed
  });
});

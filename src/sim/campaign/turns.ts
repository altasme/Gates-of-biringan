import { tradeMultiplier } from './diplomacy';
import { knownByPlayer, rec } from './turnReport/recorder';
import { updateExploration } from './fog';
import { RESOURCES, type Resource } from './catalog';
import { productionOf, progressConstruction, managed } from './buildings';
import { credit } from './inventory';
import { endPlayerTurn, type TurnEvent } from './turnManager';
import { settlementsOf, type OverworldState } from './state';
import { ASWANG, rulesFor } from './gameSetup';
import { spreadCorruption } from './corruption';
import { generateHorde } from './horde';
import { populationCapacity } from './buildings';
import { ensureTerritory, improvementProduction, progressImprovements } from './territory';
import { processOccupations } from './occupation';
import { processRecruitment } from './recruitment';
import populationJson from '../../data/settlements.json';

/** Passive income of a human settlement per owner turn (approved economy fix, settlements.json `passiveIncome`): Gold by tier plus a flat Lumber amount. */
const PASSIVE = (populationJson as unknown as { passiveIncome: { gold: Record<string, number>; lumber: number } }).passiveIncome;
export const passiveIncomeOf = (tier: string): { gold: number; lumber: number } => ({ gold: PASSIVE.gold[tier] ?? 0, lumber: PASSIVE.lumber });

/** Population added per owner turn (a configurable placeholder, settlements.json). */
export const POPULATION_GROWTH = (populationJson as unknown as { populationGrowth: { perTurn: number } }).populationGrowth;

/** Automatic growth: up to the settlement's capacity (tier base plus Housing), never above it, nothing taken away, no food use. A settlement already above capacity keeps its people. */
export function growPopulation(s: { population: number; id?: string; faction?: string } & Parameters<typeof populationCapacity>[0], state?: OverworldState): void {
  const cap = populationCapacity(s), before = s.population; if (s.population < cap) s.population = Math.min(cap, s.population + POPULATION_GROWTH.perTurn);
  if (state && s.id && s.faction && s.population > before) rec(state, { t: 'population', faction: s.faction, settlement: s.id, delta: s.population - before, cause: 'growth' });
}

/**
 * Settlement production and construction for ONE faction, at the start of that faction's turn, in ascending settlement id. Only that faction's
 * settlements are processed and a faction is processed once per round (guarded by `economyRound`, which is saved), so a reload or a repeated
 * call never doubles production or construction. A building finished this turn starts producing next turn.
 */
export function processFactionEconomy(state: OverworldState, faction: string): void {
  if (state.turnState.economyRound[faction] === state.turn) return;
  ensureTerritory(state);
  for (const s of settlementsOf(state, faction)) {
    if (!managed(s)) continue;
    const occupied = !!state.occupations?.[s.id]; // APPROVED: during an occupation the settlement's production, new recruitment and recruitment progress are suspended
    if (!occupied) {
      const prod = { ...productionOf(s) };
      for (const [r, n] of Object.entries(improvementProduction(state, s.id))) prod[r as Resource] = (prod[r as Resource] ?? 0) + n; // tile improvements on the territory this settlement controls now
      const pi = passiveIncomeOf(s.tier); prod.gold = (prod.gold ?? 0) + pi.gold; prod.lumber = (prod.lumber ?? 0) + pi.lumber; // passive income, once per owner turn (this function runs once per faction per round)
      const trade = tradeMultiplier(state, faction); // Trade Pact: one configurable bonus on this faction's income when any pact is active (derived from the treaties each time, so a reload or a repeated call never stacks it)
      for (const r of RESOURCES) credit(state, s, r as Resource, Math.round((prod[r] ?? 0) * trade), 'production');
    }
    progressConstruction(state, s);
    if (!occupied) processRecruitment(state, s); // squads in training advance once per owner turn
    if (rulesFor(state.setup).populationGrowth) growPopulation(s, state); // once per owner turn: this function runs once per faction per round
  }
  processOccupations(state, faction); // after the faction's own production: a settlement it takes this turn produces for it only from its next turn
  progressImprovements(state, faction); // improvement construction: no building slot or construction capacity used
  if (faction === ASWANG && rulesFor(state.setup).corruption) { generateHorde(state); const was = Object.entries(state.corruption ?? {}).filter(([, c]) => c.level === 'corrupted').map(([k]) => Number(k)); const fresh = spreadCorruption(state); const aged = was.filter((k) => state.corruption?.[k]?.level === 'blighted'); const kf = fresh.filter((i) => knownByPlayer(state, i)), ka = aged.filter((i) => knownByPlayer(state, i)); rec(state, { t: 'blight', corrupted: kf.length, blighted: ka.length, hexes: [...kf, ...ka] }); } // the Aswang turn: the horde grows, then corruption spreads; // corruption spreads once per Aswang turn, never on a human turn
  updateExploration(state, [faction]);
  state.turnState.economyRound[faction] = state.turn;
}

/** The player ends their turn: the faction queue runs (AI factions and the Aswang act or no-op) until the player's next turn. Returns the events for the interface to play. */
export const advanceTurn = (state: OverworldState): TurnEvent[] => endPlayerTurn(state);

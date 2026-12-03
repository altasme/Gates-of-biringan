/**
 * `npx tsx tools/gold-feasibility.ts [--faction=pintado] [--seeds=1,3,4] [--turns=100]`
 * Feasibility study for the City bottleneck (BV-88). INVESTIGATION ONLY: the policies below are TOOL-SIDE MODELS of proposed AI rules (nothing in the game changes; scenario C also
 * raises Town Gold storage in memory for the run only). Output is clearly split into the closed-form THEORETICAL model and the SIMULATED runs (Campaign Mode, development only, Aswang irrelevant).
 *  A current AI | B saves for the next tier (optional spending only once the Gold reserve for it is secured; production of a resource the next tier lacks counts as needed)
 *  C = B but never buys optional/pending-effect upgrades and has sufficient Gold storage | D = C with Iron developed one tier earlier (Large Village)
 */
import { setAiEnabled } from '../src/sim/campaign/ai';
import { aiDevelop } from '../src/sim/campaign/strategy';
import { setFogEnabled } from '../src/sim/campaign/fog';
import { createOverworld, settlementsOf, type OverworldState } from '../src/sim/campaign/state';
import { endPlayerTurn, isPlayerTurn } from '../src/sim/campaign/turnManager';
import { factionCeiling, factionStock } from '../src/sim/campaign/inventory';
import { tierUpgradeFor, type Resource } from '../src/sim/campaign/catalog';
import { IMPROVEMENTS, availableTo, buildImprovement, canBuildImprovement, canUpgradeImprovement, improvementsOf, territoryOf, upgradeImprovement } from '../src/sim/campaign/territory';
import { tierRequirements } from '../src/sim/campaign/buildings';
import settlementsJson from '../src/data/settlements.json';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=') as [string, string]));
const faction = args.faction ?? 'pintado', seeds = (args.seeds ?? '1,3,4').split(',').map(Number), turns = Number(args.turns ?? 100);
setFogEnabled(false); setAiEnabled(false);

// ---------------------------------------------------------------- THEORETICAL
const INCOME = { smallVillage: 10, largeVillage: 15, town: 20, city: 25 };
console.log('THEORETICAL MODEL (closed form, one settlement, passive Gold only, no production, no recruitment)');
console.log('  Town->City cost: Gold 600 + prerequisites (Granary L1+L2 = 120, Barracks L2 = 100, Iron Diggings L1 = 40; upgrading Diggings to L3 adds 40+80+160 = 280 more for 15 Iron/turn instead of 5) = 860 Gold minimum, 1140 with Diggings at L3.');
console.log('  Iron 200 needs 40 turns at L1 (5/turn) or about 14 turns at L3 (15/turn) AFTER the Diggings exist, so Iron must start early enough as well as Gold.');
console.log('  Town turn | Gold earned Town->turn 100 (20/turn) | needed 860 | surplus (+) / shortfall (-) | earliest City turn if all Gold is saved');
for (const tt of [66, 45, 38, 30, 20]) { const earned = (turns - tt) * INCOME.town, need = 860; console.log(`  ${String(tt).padStart(9)} | ${String(earned).padStart(36)} | ${need} | ${earned - need >= 0 ? '+' : ''}${earned - need} | ${tt + Math.ceil(need / INCOME.town)}${tt + Math.ceil(need / INCOME.town) > turns ? ' (after turn 100)' : ''}`); }
console.log('  (Town needs Gold 250 at Large Village at 15/turn, Large needs 100 at 10/turn: saving everything from turn 1 gives Large at about turn 10 and Town at about turn 28 before optional spending of any kind; see the simulated runs.)');

// ---------------------------------------------------------------- SIMULATED
type Policy = 'A' | 'B' | 'C' | 'D';
const needsResource = (s: OverworldState, r: Resource, tier: string, lookahead: boolean): boolean => {
  const ups = [tierUpgradeFor(tier as never), lookahead ? tierUpgradeFor((({ smallVillage: 'largeVillage', largeVillage: 'town', town: 'city', city: 'capitol', capitol: 'capitol' }) as Record<string, string>)[tier] as never) : undefined];
  return ups.some((u) => (u?.resources[r] ?? 0) > factionStock(s, faction, r));
};
function neededProduction(s: OverworldState, lookahead: boolean): void {
  const v = settlementsOf(s, faction)[0]!;
  for (const d of IMPROVEMENTS.filter((x) => availableTo(x, faction) && (x.resource === 'lumber' || x.resource === 'iron') && needsResource(s, x.resource, v.tier, lookahead && x.resource === 'iron'))) {
    const have = improvementsOf(s, v.id).filter((x) => x.improvement.id === d.id); if (have.some((x) => x.improvement.build)) continue;
    const up = have.find((x) => canUpgradeImprovement(s, x.hex, faction).ok); if (up) { upgradeImprovement(s, up.hex, faction); continue; }
    if (!have.length) { const h = territoryOf(s, v.id).filter((x) => canBuildImprovement(s, x, d.id, faction).ok && (d.deposit || !s.deposits?.[x]))[0]; if (h !== undefined) buildImprovement(s, h, d.id, faction); }
  }
}
function act(s: OverworldState, p: Policy): void {
  if (p === 'A') { aiDevelop(s, faction); return; }
  aiDevelop(s, faction, { stage: 'essential' }); neededProduction(s, p === 'D');
  const v = settlementsOf(s, faction)[0]!, up = tierUpgradeFor(v.tier); if (!up) return;
  const target = (up.resources.gold ?? 0), secured = factionStock(s, faction, 'gold') >= target;
  if (p === 'B' && secured) aiDevelop(s, faction, { stage: 'lower' });
}
const result: Record<string, { L: number[]; T: number[]; C: number[]; gold: number[]; lumber: number[]; iron: number[]; ceilGold: number[]; lost: number[] }> = {};
for (const p of ['A', 'B', 'C', 'D'] as Policy[]) {
  const town = settlementsJson.tiers.find((t) => t.id === 'town')!.baseStorage as Record<string, number>, orig = town.gold; if (p === 'C' || p === 'D') town.gold = 1000; // storage sufficient (this run only)
  result[p] = { L: [], T: [], C: [], gold: [], lumber: [], iron: [], ceilGold: [], lost: [] };
  for (const seed of seeds) {
    const s = createOverworld(seed, { mode: 'campaign', humanFactions: [faction], playerFaction: faction }); const first: Record<string, number> = {}; let lost = 0;
    for (let t = 1; t <= turns && isPlayerTurn(s); t++) {
      act(s, p); const v = settlementsOf(s, faction)[0]!; first[v.tier] ??= t;
      const g = factionStock(s, faction, 'gold'), room = factionCeiling(s, faction, 'gold') - g; if (room <= 0) lost++; // a turn spent at the Gold ceiling: income that turn is not stored
      endPlayerTurn(s);
    }
    const v = settlementsOf(s, faction)[0]!, r = result[p]!; r.L.push(first.largeVillage ?? NaN); r.T.push(first.town ?? NaN); r.C.push(first.city ?? NaN); r.gold.push(factionStock(s, faction, 'gold')); r.lumber.push(factionStock(s, faction, 'lumber')); r.iron.push(factionStock(s, faction, 'iron')); r.ceilGold.push(factionCeiling(s, faction, 'gold')); r.lost.push(lost); if (seed === seeds[0]) console.log(`  [${p}] seed ${seed} final buildings: ${v.buildings.filter(Boolean).map((b) => `${b!.id}${b!.level}`).join(', ')}; improvements: ${Object.values(s.improvements ?? {}).map((i) => `${i.id}${i.level}`).join(', ')}`); void tierRequirements;
  }
  town.gold = orig!;
}
console.log(`\nSIMULATED (tool-side policy models; ${faction}; seeds ${seeds.join(',')}; Campaign, development only; per seed in order)`);
for (const p of ['A', 'B', 'C', 'D'] as Policy[]) { const r = result[p]!; console.log(`  ${p}: Large ${r.L.join('/')} Town ${r.T.join('/')} City ${r.C.map((x) => (Number.isNaN(x) ? '-' : x)).join('/')} | at t${turns}: Gold ${r.gold.join('/')} (ceiling ${r.ceilGold.join('/')}, turns at Gold ceiling ${r.lost.join('/')}) Lumber ${r.lumber.join('/')} Iron ${r.iron.join('/')}`); }

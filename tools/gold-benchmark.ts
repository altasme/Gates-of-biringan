/**
 * `npx tsx tools/gold-benchmark.ts [--seeds=1,2,3,4,5] [--turns=100] [--factions=tagalog,pintado,moro,cordillera]`
 * BV-88 benchmark: 100-turn DEVELOPMENT-ONLY runs (Campaign Mode, one human faction, no enemies, Aswang irrelevant) of the REAL AI development rules (aiDevelopTurn: essential
 * development, then optional development under the Gold reserve). Measured, not modelled. Reports settlement tier turns, Gold at turns 10/20/30/50/100, Gold spent on essential
 * development (tier upgrades + prerequisites) and on optional construction (lower stage, which includes needed Lumber/Iron production), recruitment (none in this scenario) and the Gold
 * reserve held for progression. Recruitment and AI-versus-AI results come from tools/ai-sim.ts.
 */
import { setAiEnabled } from '../src/sim/campaign/ai';
import { aiDevelopTurn } from '../src/sim/campaign/aiSpending';
import { goldReserve } from '../src/sim/campaign/reserve';
import { setFogEnabled } from '../src/sim/campaign/fog';
import { createOverworld, settlementsOf } from '../src/sim/campaign/state';
import { endPlayerTurn, isPlayerTurn } from '../src/sim/campaign/turnManager';
import { factionStock } from '../src/sim/campaign/inventory';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=') as [string, string]));
const seeds = (args.seeds ?? '1,2,3,4,5').split(',').map(Number), turns = Number(args.turns ?? 100), factions = (args.factions ?? 'tagalog,pintado,moro,cordillera').split(',');
const CP = [10, 20, 30, 50, 100];
setFogEnabled(false); setAiEnabled(false);
const f1 = (n: number): string => (Number.isNaN(n) ? '-' : String(Math.round(n * 10) / 10));
const mean = (a: number[]): number => { const b = a.filter((x) => !Number.isNaN(x)); return b.length ? b.reduce((x, y) => x + y, 0) / b.length : NaN; };
console.log(`CONFIG: Campaign, development only, Aswang irrelevant (no horde), BV-88 reserve ON, seeds ${seeds.join(',')}, ${turns} turns`);
for (const faction of factions) {
  console.log(`\n== ${faction}`);
  const rows: { L: number; T: number; C: number; K: number; gold: number[]; ess: number; opt: number; reserve: number[] }[] = [];
  for (const seed of seeds) {
    const s = createOverworld(seed, { mode: 'campaign', humanFactions: [faction], playerFaction: faction });
    const r = { L: NaN, T: NaN, C: NaN, K: NaN, gold: [] as number[], ess: 0, opt: 0, reserve: [] as number[] };
    for (let t = 1; t <= turns && isPlayerTurn(s); t++) {
      const sp = aiDevelopTurn(s, faction); r.ess += sp.essential; r.opt += sp.lower;
      const v = settlementsOf(s, faction)[0]!; if (v.tier === 'largeVillage' && Number.isNaN(r.L)) r.L = t; if (v.tier === 'town' && Number.isNaN(r.T)) r.T = t; if (v.tier === 'city' && Number.isNaN(r.C)) r.C = t; if (v.tier === 'capitol' && Number.isNaN(r.K)) r.K = t;
      if (CP.includes(t)) { r.gold.push(factionStock(s, faction, 'gold')); r.reserve.push(goldReserve(s, faction).gold); }
      endPlayerTurn(s);
    }
    rows.push(r);
    console.log(`  seed ${seed}: Large ${f1(r.L)} Town ${f1(r.T)} City ${f1(r.C)} Capitol ${f1(r.K)} | Gold at ${CP.join('/')}: ${r.gold.join('/')} | reserve held then: ${r.reserve.join('/')} | essential Gold ${r.ess}, optional Gold ${r.opt}, recruitment 0 (none in this scenario)`);
  }
  console.log(`  mean: Large ${f1(mean(rows.map((x) => x.L)))} Town ${f1(mean(rows.map((x) => x.T)))} City ${f1(mean(rows.map((x) => x.C)))} (reached ${rows.filter((x) => !Number.isNaN(x.C)).length}/${rows.length}) Capitol ${f1(mean(rows.map((x) => x.K)))} (reached ${rows.filter((x) => !Number.isNaN(x.K)).length}/${rows.length}) | mean Gold ${CP.map((_, i) => f1(mean(rows.map((x) => x.gold[i]!)))).join('/')} | mean essential ${f1(mean(rows.map((x) => x.ess)))} optional ${f1(mean(rows.map((x) => x.opt)))} | emergencies 0 (no enemies)`);
}

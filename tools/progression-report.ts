/**
 * `npx tsx tools/progression-report.ts [--seeds=1,2,3,4,5] [--turns=100] [--player=ai|dev] [--mode=campaign|conquer]`
 * Economy fix verification: runs a campaign per faction and seed, reports the turn each faction first reaches Large Village / Town / City / Capitol,
 * the faction's summed stock at turns 10/20/30/50/100, whether it ever stays at Small Village, accumulation against storage ceilings, and
 * progression deadlocks (see DeadlockDetector). player=ai: plays like the Normal human AI (with recruitment); player=dev: development only (best case).
 */
import { campaignAi, setAiEnabled } from '../src/sim/campaign/ai';
import { aiDevelop } from '../src/sim/campaign/strategy';
import { setFogEnabled } from '../src/sim/campaign/fog';
import { createOverworld, settlementsOf } from '../src/sim/campaign/state';
import { endPlayerTurn, isPlayerTurn } from '../src/sim/campaign/turnManager';
import { factionCeiling, factionStock } from '../src/sim/campaign/inventory';
import { DeadlockDetector, upgradeBlockers } from '../src/sim/campaign/progression';
import { RESOURCES } from '../src/sim/campaign/catalog';
import { depositHexes } from '../src/sim/campaign/deposits';
import { improvementProduction, territoryOwner } from '../src/sim/campaign/territory';
import { productionOf } from '../src/sim/campaign/buildings';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=') as [string, string]));
const seeds = (args.seeds ?? '1,2,3,4,5').split(',').map(Number), turns = Number(args.turns ?? 100), player = args.player ?? 'ai', mode = (args.mode ?? 'campaign') as 'campaign' | 'conquer';
const FACTIONS = ['pintado', 'tagalog', 'moro', 'cordillera'], TIERS = ['largeVillage', 'town', 'city', 'capitol'], CHECK = [10, 20, 30, 50, 100];
setFogEnabled(false); setAiEnabled(player === 'ai' && mode === 'conquer');
const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : NaN);
const agg: Record<string, Record<string, number[]>> = {}; const lines: string[] = []; let stuckSmall = 0, deadlocks = 0, atCeiling = 0, samples = 0;
for (const f of FACTIONS) {
  agg[f] = Object.fromEntries(TIERS.map((t) => [t, [] as number[]]));
  for (const seed of seeds) {
    const other = f === 'pintado' ? 'tagalog' : 'pintado';
    const s = createOverworld(seed, mode === 'campaign' ? { mode, playerFaction: f, humanFactions: [f] } : { mode, humanFactions: [f, other], playerFaction: f });
    const first: Record<string, number> = {}, bal: Record<number, string> = {}, det = new DeadlockDetector(30), dl = new Set<string>(); let ceilHits = 0, ironMade = 0;
    for (let t = 1; t <= turns && isPlayerTurn(s); t++) {
      if (player === 'ai') campaignAi(s, f); else aiDevelop(s, f);
      const mine = settlementsOf(s, f); for (const v of mine) ironMade += (improvementProduction(s, v.id).iron ?? 0) + (productionOf(v).iron ?? 0);
      for (const v of mine) first[v.tier] ??= t;
      if (CHECK.includes(t)) bal[t] = RESOURCES.map((r) => `${r[0]}${factionStock(s, f, r)}`).join('/');
      samples++; if (factionStock(s, f, 'gold') >= factionCeiling(s, f, 'gold')) { atCeiling++; ceilHits++; }
      for (const d of det.observe(s, f).deadlocked) dl.add(`${d.settlement}:${d.stuckOn.join('+')}`);
      endPlayerTurn(s);
    }
    for (const t of TIERS) if (first[t] !== undefined) agg[f]![t]!.push(first[t]!);
    const small = settlementsOf(s, f).some((v) => v.tier === 'smallVillage') && first.largeVillage === undefined; if (small) stuckSmall++; deadlocks += dl.size;
    lines.push(`${f} seed ${seed}: tiers ${TIERS.map((t, k) => `${['L', 'T', 'City', 'Cap'][k]}${first[t] ?? '-'}`).join(' ')} | stock g/l/i/f ${CHECK.map((c) => `t${c} ${bal[c] ?? 'n/a'}`).join(' ')} | iron: deposits ${depositHexes(s).length} accessible ${depositHexes(s).filter((h) => territoryOwner(s, h)?.faction === f).length} mines ${Object.values(s.improvements ?? {}).filter((i) => i.id === 'iron_diggings').length} produced ${ironMade} | built ${settlementsOf(s, f).flatMap((v) => v.buildings.filter(Boolean).map((b) => `${b!.id}${b!.level}${b!.branch ? `(${b!.branch})` : ''}`)).join(',') || '-'} | gold-at-ceiling turns ${ceilHits} | final ${settlementsOf(s, f).map((v) => v.tier).join(',')}${small ? ' STUCK-SMALL' : ''}${dl.size ? ` DEADLOCK ${[...dl].join(',')}` : ''}${upgradeBlockers(s, f).length ? ` | blockers ${upgradeBlockers(s, f).map((b) => b.unmet.join('; ')).join(' || ')}` : ''}`);
  }
}
console.log(`mode=${mode} player=${player} turns=${turns} seeds=${seeds.join(',')}\n` + lines.join('\n'));
console.log('\nAVERAGE TURN FIRST REACHING TIER (n = runs that reached it of ' + seeds.length + ')');
for (const f of FACTIONS) console.log(`${f}: ` + TIERS.map((t) => `${t} ${avg(agg[f]![t]!)} (n=${agg[f]![t]!.length})`).join(', '));
console.log(`\nruns stuck at Small Village: ${stuckSmall}/${FACTIONS.length * seeds.length}; deadlocks flagged: ${deadlocks}; gold-at-ceiling turn share: ${Math.round((atCeiling / samples) * 1000) / 10}%`);

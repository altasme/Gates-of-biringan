/**
 * `npx tsx tools/economy-probe.ts [--mode=conquer|campaign] [--faction=pintado] [--seed=1] [--turns=100] [--player=dev|ai]`
 * Investigation tool for the 100-turn economy report (read-only, no rules changed): drives one human faction for N turns and prints a checkpoint table of
 * stock, ceiling, production, population, tiers, improvements and the NEXT tier upgrade's requirements against what is available.
 * player=dev: every turn the faction does only development (aiDevelop, all stages, no recruitment): the best case for progression.
 * player=ai: the faction plays like the Normal human AI (priority spending including recruitment).
 */
import { campaignAi, setAiEnabled } from '../src/sim/campaign/ai';
import { aiDevelop } from '../src/sim/campaign/strategy';
import { setFogEnabled } from '../src/sim/campaign/fog';
import { createOverworld, type OverworldState } from '../src/sim/campaign/state';
import { endPlayerTurn, isPlayerTurn } from '../src/sim/campaign/turnManager';
import { factionCeiling, factionStock } from '../src/sim/campaign/inventory';
import { productionOf, populationCapacity, tierRequirements } from '../src/sim/campaign/buildings';
import { improvementProduction, IMPROVEMENTS, availableTo, canBuildImprovement, territoryOf } from '../src/sim/campaign/territory';
import { settlementsOf } from '../src/sim/campaign/state';
import { RESOURCES, type Resource } from '../src/sim/campaign/catalog';
import { credit } from '../src/sim/campaign/inventory';
import { SETUP_RULES } from '../src/sim/campaign/gameSetup';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=') as [string, string]));
const mode = (args.mode ?? 'campaign') as 'campaign' | 'conquer', faction = args.faction ?? 'pintado', seed = Number(args.seed ?? 1), turns = Number(args.turns ?? 100), player = args.player ?? 'dev', aiOn = (args.ai ?? (player === 'ai' ? '1' : '0')) === '1';
setFogEnabled(false); setAiEnabled(aiOn);
// WHAT-IF switches (experiments only, never saved): --whatifGold=N credits N gold per settlement per turn; --popgrowth=1 turns Campaign population growth on.
const whatifGold = Number(args.whatifGold ?? 0); if (args.popgrowth === '1') SETUP_RULES.modeRules.campaign.populationGrowth = true;
const other = faction === 'pintado' ? 'tagalog' : 'pintado';
const s: OverworldState = createOverworld(seed, mode === 'campaign' ? { mode, playerFaction: faction, humanFactions: [faction] } : { mode, humanFactions: [faction, other], playerFaction: faction });
const CHECK = new Set([1, 10, 20, 30, 40, 50, 60, 80, 100]);
const tiers: string[] = []; const rows: string[] = []; let prevStock: Record<Resource, number> | undefined; const spent: Record<Resource, number> = { gold: 0, lumber: 0, iron: 0, food: 0 };
const stock = (): Record<Resource, number> => Object.fromEntries(RESOURCES.map((r) => [r, factionStock(s, faction, r)])) as Record<Resource, number>;
function prod(): Record<Resource, number> { const o = { gold: 0, lumber: 0, iron: 0, food: 0 } as Record<Resource, number>; for (const v of settlementsOf(s, faction)) { for (const [r, n] of Object.entries({ ...productionOf(v) })) o[r as Resource] += n ?? 0; for (const [r, n] of Object.entries(improvementProduction(s, v.id))) o[r as Resource] += n ?? 0; } return o; }
for (let t = 1; t <= turns; t++) {
  if (!isPlayerTurn(s)) { console.log(`not the player's turn at ${t}`); break; }
  const before = stock(), p = prod();
  if (player === 'ai') campaignAi(s, faction); else aiDevelop(s, faction);
  const after = stock(); for (const r of RESOURCES) spent[r] += Math.max(0, before[r] - after[r]);
  if (CHECK.has(t)) {
    const mine = settlementsOf(s, faction), ceil = Object.fromEntries(RESOURCES.map((r) => [r, factionCeiling(s, faction, r)])), imps = Object.entries(s.improvements ?? {}).filter(([k]) => mine.some((v) => s.territory?.[Number(k)] === v.id)).map(([, im]) => `${im.id}:L${im.level}${im.build ? '+' : ''}`);
    const free = mine.map((v) => IMPROVEMENTS.filter((d) => availableTo(d, faction)).map((d) => `${d.id}=${territoryOf(s, v.id).filter((h) => canBuildImprovement(s, h, d.id, faction).ok || (s.improvements?.[h] === undefined && false)).length}`).join(' ')).join(' | ');
    const need = mine.map((v) => { const r = tierRequirements(s, v); return r.next ? `${v.id}[${v.tier}->${r.next}] ${r.items.map((i) => `${i.met ? 'ok' : 'NO'}:${i.label.replace(/ \(.*\)/, '')} ${i.have}/${i.need}`).join('; ')}` : `${v.id}[${v.tier}] max`; });
    rows.push([`TURN ${t}`, `stock ${JSON.stringify(after)}`, `ceiling ${JSON.stringify(ceil)}`, `production/turn ${JSON.stringify(p)}`, `spent so far ${JSON.stringify(spent)}`,
      `settlements ${mine.length} pop ${mine.map((v) => `${v.population}/${populationCapacity(v)}`).join(',')} slots-used ${mine.map((v) => `${v.buildings.filter(Boolean).length}/${v.buildings.length}`).join(',')} projects ${mine.map((v) => v.projects.length).join(',')}`,
      `improvements ${imps.join(' ') || 'none'}`, `buildable hexes now (by improvement) ${free}`, ...need.map((n) => `NEXT ${n}`)].join('\n  '));
  }
  void prevStock; prevStock = after; endPlayerTurn(s);
  if (whatifGold) for (const v of settlementsOf(s, faction)) credit(s, v, 'gold', whatifGold);
  if (CHECK.has(t) || t % 10 === 0) tiers.push(`t${t}:${settlementsOf(s, faction).map((v) => v.tier).join('/')}`);
}
console.log(`TIERS ${tiers.join(' ')}`);
console.log(`mode=${mode} faction=${faction} seed=${seed} player=${player} ai=${aiOn}\n` + rows.join('\n'));

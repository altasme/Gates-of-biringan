/**
 * `npx tsx tools/ai-sim.ts --scenario=recruit|aivai [--seeds=1,2,3] [--turns=100]`
 * Separate from the development-only report (tools/progression-report.ts):
 *  recruit: ONE faction per run plays like the Normal human AI (campaignAi: recruitment AND development with the spending priorities) in Conquest Mode against one AI opponent (Campaign Mode has no recruiting AI); reports squads recruited, tier and Iron.
 *  aivai:   Conquest Mode, all four human factions at once, every faction AI-controlled (the player faction through campaignAi, the others through the turn engine), Aswang start undecided; reports per-faction outcome.
 * Same rules for every side; no bonuses.
 */
import { campaignAi, setAiEnabled } from '../src/sim/campaign/ai';
import { setFogEnabled } from '../src/sim/campaign/fog';
import { createOverworld, settlementsOf } from '../src/sim/campaign/state';
import { endPlayerTurn, isPlayerTurn, runUntilPlayer } from '../src/sim/campaign/turnManager';
import { factionStock } from '../src/sim/campaign/inventory';
import { autoResolveBattle } from '../src/sim/campaign/battles';
import { setAswangStart } from '../src/sim/campaign/aswangStart';
import { setHordeConfig } from '../src/sim/campaign/horde';
import { squadCount } from '../src/sim/campaign/aiSpending';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=') as [string, string]));
const seeds = (args.seeds ?? '1,2,3').split(',').map(Number), turns = Number(args.turns ?? 100), scenario = args.scenario ?? 'recruit';
const FACTIONS = ['pintado', 'tagalog', 'moro', 'cordillera'];
console.log(`CONFIG: scenario=${scenario}, Aswang ${(args.aswang ?? 'off') === 'off' ? 'OFF (human-economy benchmark; the only valid basis for judging human progression)' : 'ON (approved defaults; STRESS TEST, not a basis for judging human progression)'}`);
setFogEnabled(false); setAiEnabled(true);
// --aswang=off (default): no Aswang start army and no horde, so the run isolates the human factions' economy/recruitment; --aswang=on: the approved defaults (they erase every human faction by turn ~35, see the report).
if ((args.aswang ?? 'off') === 'off') { setAswangStart({ status: 'undecided' }); setHordeConfig({ generationIntervalTurns: null }); }
/** The simulated player's own battles are auto-resolved with the battle engine's autoresolve, the same as AI-versus-AI fights. */
const settle = (s: ReturnType<typeof createOverworld>): void => { for (let i = 0; i < 20 && s.pendingBattle; i++) { autoResolveBattle(s, s.pendingBattle); runUntilPlayer(s); } };
const tiers = (s: ReturnType<typeof createOverworld>, f: string) => settlementsOf(s, f).map((v) => v.tier).join('/') || 'none';
if (scenario === 'recruit') {
  for (const f of FACTIONS) for (const seed of seeds) {
    const other = f === 'pintado' ? 'tagalog' : 'pintado', s = createOverworld(seed, { mode: 'conquer', playerFaction: f, humanFactions: [f, other] }); let recruited = 0, peak = 0; const first: Record<string, number> = {};
    for (let t = 1; t <= turns && (settle(s), isPlayerTurn(s)); t++) { recruited += campaignAi(s, f).recruited; peak = Math.max(peak, squadCount(s, f)); for (const v of settlementsOf(s, f)) first[v.tier] ??= t; endPlayerTurn(s); settle(s); }
    console.log(`recruit ${f} seed ${seed}: recruited ${recruited} squads, peak ${peak}, final squads ${squadCount(s, f)}, tiers ${tiers(s, f)} (L${first.largeVillage ?? '-'} T${first.town ?? '-'}), iron ${factionStock(s, f, 'iron')}, gold ${factionStock(s, f, 'gold')}, urgent-defence overrides ${(s.aiEmergencies ?? []).filter((e) => e.faction === f).length}`);
  }
} else {
  for (const seed of seeds) for (const player of ['pintado']) {
    const s = createOverworld(seed, { mode: 'conquer', humanFactions: FACTIONS, playerFaction: player, difficulty: 'normal' }); const peak: Record<string, number> = {}, first: Record<string, Record<string, number>> = Object.fromEntries(FACTIONS.map((f) => [f, {}]));
    for (let t = 1; t <= turns && (settle(s), isPlayerTurn(s)); t++) {
      campaignAi(s, player);
      for (const f of FACTIONS) { peak[f] = Math.max(peak[f] ?? 0, squadCount(s, f)); for (const v of settlementsOf(s, f)) first[f]![v.tier] ??= t; }
      endPlayerTurn(s); settle(s);
    }
    console.log(`aivai seed ${seed} (turn ${s.turn}):`);
    for (const f of FACTIONS) console.log(`  ${f}: settlements ${settlementsOf(s, f).length} tiers ${tiers(s, f)} (L${first[f]!.largeVillage ?? '-'} T${first[f]!.town ?? '-'}) squads peak ${peak[f]} final ${squadCount(s, f)} iron ${factionStock(s, f, 'iron')} gold ${factionStock(s, f, 'gold')} overrides ${(s.aiEmergencies ?? []).filter((e) => e.faction === f).length} eliminated ${!!s.eliminated?.includes?.(f)}`);
  }
}

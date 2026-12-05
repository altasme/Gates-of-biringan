/**
 * `npx tsx tools/gold-investigation.ts [--scenario=dev|recruit] [--faction=pintado] [--seeds=1,3] [--turns=100] [--aswang=off|on]`
 * READ-ONLY investigation of Gold (BV-87, no rules changed). Per turn it attributes every Gold change: income (passive per tier, building/improvement production,
 * lost to overflow) and spending (tier upgrades, tier-prerequisite buildings, other buildings, each improvement kind, recruitment), found by diffing the state around the AI's actions
 * (so it measures the real rules, not a model of them). It also records the Gold held, how long a settlement waited on Gold alone for its next tier, and what was bought meanwhile.
 *  dev:     Campaign Mode, development only (the 100-turn test).  recruit: Conquest Mode against one AI, the faction plays like the Normal human AI (development + recruitment).
 */
import { campaignAi, setAiEnabled } from '../src/sim/campaign/ai';
import { aiDevelop } from '../src/sim/campaign/strategy';
import { setFogEnabled } from '../src/sim/campaign/fog';
import { setAswangStart } from '../src/sim/campaign/aswangStart';
import { setHordeConfig } from '../src/sim/campaign/horde';
import { createOverworld, settlementsOf, type OverworldState } from '../src/sim/campaign/state';
import { endPlayerTurn, isPlayerTurn, runUntilPlayer } from '../src/sim/campaign/turnManager';
import { autoResolveBattle } from '../src/sim/campaign/battles';
import { factionStock } from '../src/sim/campaign/inventory';
import { buildingDef, tierUpgradeFor } from '../src/sim/campaign/catalog';
import { passiveIncomeOf } from '../src/sim/campaign/turns';
import { productionOf, tierRequirements } from '../src/sim/campaign/buildings';
import { improvementDef, improvementProduction } from '../src/sim/campaign/territory';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=') as [string, string]));
// --policy=essential is a COUNTERFACTUAL experiment only (nothing in the game changes): the AI skips optional improvement/faction-building spending ('lower' stage) so we can see how much Gold optional spending costs.
const policy = args.policy ?? 'current';
const scenario = args.scenario ?? 'dev', faction = args.faction ?? 'pintado', seeds = (args.seeds ?? '1,3').split(',').map(Number), turns = Number(args.turns ?? 100), aswang = args.aswang ?? 'off';
setFogEnabled(false); setAiEnabled(scenario === 'recruit');
if (aswang === 'off') { setAswangStart({ status: 'undecided' }); setHordeConfig({ generationIntervalTurns: null }); }
const settle = (s: OverworldState): void => { for (let i = 0; i < 20 && s.pendingBattle; i++) { autoResolveBattle(s, s.pendingBattle); runUntilPlayer(s); } };
type Snap = { imps: Record<number, { id: string; level: number; to: number }>; projects: Set<string>; jobs: Set<string>; tiers: Record<string, string> };
const snap = (s: OverworldState): Snap => ({
  imps: Object.fromEntries(Object.entries(s.improvements ?? {}).map(([h, i]) => [Number(h), { id: i.id, level: i.level, to: i.build?.toLevel ?? i.level }])),
  projects: new Set(settlementsOf(s, faction).flatMap((v) => v.projects.map((p) => `${v.id}:${p.id}:${p.building}:${p.toLevel}:${p.kind}`))),
  jobs: new Set(settlementsOf(s, faction).flatMap((v) => (v.recruiting ?? []).map((j) => `${v.id}:${j.id}:${j.paid.gold ?? 0}`))), tiers: Object.fromEntries(settlementsOf(s, faction).map((v) => [v.id, v.tier])),
});
const add = (m: Record<string, number>, k: string, n: number) => { if (n) m[k] = (m[k] ?? 0) + n; };

for (const seed of seeds) {
  const other = faction === 'pintado' ? 'tagalog' : 'pintado';
  const s = scenario === 'recruit' ? createOverworld(seed, { mode: 'conquer', humanFactions: [faction, other], playerFaction: faction }) : createOverworld(seed, { mode: 'campaign', humanFactions: [faction], playerFaction: faction });
  const phases: { name: string; from: number; income: Record<string, number>; spend: Record<string, number>; held: number[]; waitGoldOnly: number; waitSpent: number; wait: number }[] = [];
  const phaseOf = (tier: string) => { let p = phases.find((x) => x.name === tier); if (!p) { p = { name: tier, from: s.turn, income: {}, spend: {}, held: [], waitGoldOnly: 0, waitSpent: 0, wait: 0 }; phases.push(p); } return p; };
  const reached: Record<string, number> = {};
  for (let t = 1; t <= turns && (settle(s), isPlayerTurn(s)); t++) {
    const home = settlementsOf(s, faction)[0]; if (!home) break; const ph = phaseOf(home.tier); reached[home.tier] ??= t;
    const before = snap(s), g0 = factionStock(s, faction, 'gold'); if (scenario === 'recruit') campaignAi(s, faction); else aiDevelop(s, faction, policy === 'essential' ? { stage: 'essential' } : {});
    const after = snap(s), g1 = factionStock(s, faction, 'gold'), spend: Record<string, number> = {};
    for (const [h, a] of Object.entries(after.imps)) { const b = before.imps[Number(h)], def = improvementDef(a.id); if (!b) add(spend, `improvement:${a.id}`, def.levels[a.to - 1]!.cost.gold ?? 0); else if (a.to > b.to) add(spend, `improvement:${a.id}`, def.levels[a.to - 1]!.cost.gold ?? 0); }
    for (const p of after.projects) if (!before.projects.has(p)) { const [, , b, lv, kind] = p.split(':'); const c = buildingDef(b!).levels[Number(lv) - 1]!.cost.gold ?? 0; add(spend, `building:${b}${kind === 'upgrade' ? '(upgrade)' : ''}`, c); }
    for (const j of after.jobs) if (!before.jobs.has(j)) add(spend, 'recruitment', Number(j.split(':')[2]));
    for (const [id, tier] of Object.entries(after.tiers)) if (before.tiers[id] !== tier) add(spend, 'tier upgrade', tierUpgradeFor(before.tiers[id] as never)?.resources.gold ?? 0);
    const attributed = Object.values(spend).reduce((a, b) => a + b, 0), real = Math.max(0, g0 - g1); add(spend, 'unattributed', real - attributed);
    for (const [k, v] of Object.entries(spend)) add(ph.spend, k, v);
    ph.held.push(g1);
    // waiting for the next tier: every requirement but Gold is met
    const req = tierRequirements(s, settlementsOf(s, faction)[0]!), unmet = req.items.filter((i) => !i.met);
    if (req.next) { ph.wait++; if (unmet.length && unmet.every((i) => /^Gold/.test(i.label))) { ph.waitGoldOnly++; if (real > 0) ph.waitSpent += real; } }
    const income: Record<string, number> = {}, gBefore = factionStock(s, faction, 'gold');
    for (const v of settlementsOf(s, faction)) { if (s.occupations?.[v.id]) continue; add(income, 'passive (tier table)', passiveIncomeOf(v.tier).gold); add(income, 'building production', productionOf(v).gold ?? 0); add(income, 'improvement production (Gold Mine)', improvementProduction(s, v.id).gold ?? 0); }
    endPlayerTurn(s); settle(s); const gain = factionStock(s, faction, 'gold') - gBefore, expected = Object.values(income).reduce((a, b) => a + b, 0); add(income, 'lost to storage overflow / other', gain - expected);
    for (const [k, v] of Object.entries(income)) add(ph.income, k, v);
  }
  const home = settlementsOf(s, faction)[0];
  console.log(`\n=== Gold investigation: ${scenario}, ${faction}, seed ${seed}, Aswang ${aswang.toUpperCase()}, policy ${policy}, ${turns} turns | tiers reached ${Object.entries(reached).map(([k, v]) => `${k} t${v}`).join(', ')} | final Gold ${factionStock(s, faction, 'gold')}`);
  for (const p of phases) {
    const inc = Object.values(p.income).reduce((a, b) => a + b, 0), sp = Object.values(p.spend).reduce((a, b) => a + b, 0), n = p.held.length;
    console.log(`  [${p.name}] turns ${n}: income ${inc} (${Object.entries(p.income).map(([k, v]) => `${k} ${v}`).join('; ')}) | spent ${sp} (${Object.entries(p.spend).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join('; ')}) | avg Gold held ${Math.round(p.held.reduce((a, b) => a + b, 0) / Math.max(1, n))}, max ${Math.max(0, ...p.held)} | waiting for next tier: ${p.wait} turns, ${p.waitGoldOnly} of them on Gold alone, Gold spent elsewhere meanwhile ${p.waitSpent}`);
  }
  if (home) { const r = tierRequirements(s, home); console.log(`  next tier (${r.next ?? 'none'}) at the end: ${r.items.map((i) => `${i.met ? 'ok' : 'NO'} ${i.label.replace(/ \(.*\)/, '')} ${i.have}/${i.need}`).join('; ')}`); }
}

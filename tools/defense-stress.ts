/**
 * `npx tsx tools/defense-stress.ts [--scenario=ordinary|overwhelming|prolonged|all] [--seeds=1,2,3] [--factions=pintado,tagalog,moro,cordillera] [--turns=100] [--label=text] [--waveDistance=N] [--emergencyRadius=N (diagnostic, current AI only)]`
 * BV-89 defence stress test (hostile source: the Aswang faction with its start army and horde OFF; scripted waves only; no Aswang value is changed). Run the SAME file against the previous AI (a checkout of commit f43d4aa, which has no Gold reserve) and the current AI, so the two share the starting
 * conditions, seeds, factions, difficulty (normal) and scripted enemy waves. Conquer Mode, Aswang OFF, fog off. The faction under test plays like the Normal human AI (`campaignAi`:
 * recruitment AND development); the tested faction is the only human faction in a Conquer map, so it has no conquest to march off to; the scripted Aswang armies are placed at a given distance from the tested faction's first settlement and are then driven by the normal turn engine (they attack like any AI).
 *  (A squad is 10 corrupted souls; the faction starts with 3 squads of 8. Waves come once a Barracks normally exists, because recruitment needs one.)
 *  none:         CONTROL, no waves: the progression and Gold the faction reaches undisturbed, to read the other scenarios against.
 *  ordinary:     turn 50, ONE army of 3 squads (30) at distance 4.
 *  overwhelming: turn 50, ONE army of 6 squads (60) at distance 3 (it reaches distance 2 within a turn: a genuine emergency when the defence is small).
 *  late:         turn 72, ONE army of 4 squads (40) at distance 3, when the current AI is saving for City (Gold banked below its reserve) and the previous AI is not.
 *  lateNear / lateOverwhelming: turn 72, 4 or 8 squads at distance 2 (inside the emergency radius).
 *  multi:        two settlements (a second village 7 hexes from the first is added at turn 1) and waves of 4 squads every 8 turns from turn 56, so armies can be sent between them.
 *  prolonged:    turns 40, 48, ... 96: an army of 4 squads (40) at distance 4, each wave from a different side (multi-front pressure).
 * Measured per run: squads recruited, Gold spent on recruitment (sum of recruitment jobs started), Gold held at the end and tier turns (progression), settlements lost, waves defended
 * (no settlement lost between the wave and the next wave or turn+12), scripted enemy armies eliminated, defensive reinforcements (armies of the faction that moved while an enemy was within
 * 3 hexes of one of its settlements: an approximation), emergency overrides (`state.aiEmergencies`, absent in the previous AI), and recovery time (turns for Gold to regain the level held
 * before the first threatened recruitment).
 */
import { campaignAi, setAiEnabled } from '../src/sim/campaign/ai';
import { armiesList, createArmy } from '../src/sim/campaign/armies';
import { setFogEnabled } from '../src/sim/campaign/fog';
import { addSettlement, createOverworld, settlementsOf, type OverworldState } from '../src/sim/campaign/state';
import { endPlayerTurn, isPlayerTurn, runUntilPlayer } from '../src/sim/campaign/turnManager';
import { autoResolveBattle } from '../src/sim/campaign/battles';
import { factionStock } from '../src/sim/campaign/inventory';
import { setAswangStart } from '../src/sim/campaign/aswangStart';
import { setHordeConfig } from '../src/sim/campaign/horde';
import { squadCount } from '../src/sim/campaign/aiSpending';
import { ASWANG } from '../src/sim/campaign/gameSetup';
import { rosterOf } from '../src/sim/battle/defs';
import { ensureTerritory, terrainOfHex } from '../src/sim/campaign/territory';
import { hexDistance, MAP } from '../src/sim/campaign/world';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=') as [string, string]));
const seeds = (args.seeds ?? '1,2,3').split(',').map(Number), turns = Number(args.turns ?? 100), factions = (args.factions ?? 'pintado,tagalog,moro,cordillera').split(','), which = args.scenario ?? 'all';
console.log(`CONFIG: waveDistance ${args.waveDistance ?? "scenario default"}, emergencyRadius ${args.emergencyRadius ?? 'configured'}`);
const scenarios = which === 'all' ? ['none', 'ordinary', 'overwhelming', 'prolonged', 'late', 'lateNear', 'lateOverwhelming', 'multi'] : which === 'extra' ? ['lateNear', 'lateOverwhelming', 'multi'] : [which];
if (args.emergencyRadius) { const m = await import('../src/sim/campaign/reserve'); m.RESERVE.emergencyRadius = Number(args.emergencyRadius); } // DIAGNOSTIC only (in memory, this run): never a change to the configured value
setFogEnabled(false); setAiEnabled(true); setAswangStart({ status: 'undecided' }); setHordeConfig({ generationIntervalTurns: null });
const settle = (s: OverworldState): void => { for (let i = 0; i < 20 && s.pendingBattle; i++) { autoResolveBattle(s, s.pendingBattle); runUntilPlayer(s); } };
interface Wave { turn: number; squads: number; distance: number; side: number }
const dist = args.waveDistance ? Number(args.waveDistance) : undefined; // optional: place every wave at this distance instead of the scenario's own
const wavesOf = (sc: string): Wave[] => wavesOfBase(sc).map((w) => ({ ...w, distance: dist ?? w.distance }));
const wavesOfBase = (sc: string): Wave[] => sc === 'none' ? [] : sc === 'ordinary' ? [{ turn: 50, squads: 3, distance: 4, side: 0 }] : sc === 'overwhelming' ? [{ turn: 50, squads: 6, distance: 3, side: 0 }] : sc === 'late' ? [{ turn: 72, squads: 4, distance: 3, side: 0 }] : sc === 'lateNear' ? [{ turn: 72, squads: 4, distance: 2, side: 0 }] : sc === 'lateOverwhelming' ? [{ turn: 72, squads: 8, distance: 2, side: 0 }] : sc === 'multi' ? Array.from({ length: 6 }, (_, i) => ({ turn: 56 + 8 * i, squads: 4, distance: 4, side: i })) : Array.from({ length: 8 }, (_, i) => ({ turn: 40 + 8 * i, squads: 4, distance: 4, side: i }));
/** A land hex at `distance` from the settlement, the `side`-th around it (deterministic): the one nearest that direction among the hexes at exactly that distance. */
function hexAt(s: OverworldState, home: { col: number; row: number }, distance: number, side: number): { col: number; row: number } | undefined {
  const ring: { col: number; row: number }[] = [];
  for (let row = 0; row < MAP.rows; row++) for (let col = 0; col < MAP.cols; col++) if (hexDistance({ col, row }, home) === distance && !Object.values(s.settlements).some((x) => x.col === col && x.row === row) && !armiesList(s).some((a) => a.col === col && a.row === row)) ring.push({ col, row });
  ring.sort((a, b) => Math.atan2(a.row - home.row, a.col - home.col) - Math.atan2(b.row - home.row, b.col - home.col));
  return ring.length ? ring[Math.floor(((side * 5) % 8) * ring.length / 8) % ring.length] : undefined;
}
interface Result { recruited: number; recruitGold: number; goldEnd: number; tiers: string; L: number; T: number; C: number; lost: number; waves: number; defended: number; eliminated: number; spawned: number; reinforce: number; overrides: number; recovery: string; squadsEnd: number; goldWave: number }
function run(sc: string, f: string, seed: number): Result {
  const other = ASWANG, s = createOverworld(seed, { mode: 'conquer', humanFactions: [f], playerFaction: f, difficulty: 'normal' }); // the faction stands alone: the hostile source is the Aswang faction, whose start army and horde are OFF, so only the scripted waves attack it
  if (sc === 'multi') { // a second village for the tested faction
    const home = settlementsOf(s, f)[0]!; let spot: { col: number; row: number } | undefined;
    for (let row = 2; row < MAP.rows - 2 && !spot; row++) for (let col = 2; col < MAP.cols - 2 && !spot; col++) if (terrainOfHex(s, row * MAP.cols + col) === 'plains' && hexDistance({ col, row }, home) === 7 && !Object.values(s.settlements).some((x) => hexDistance(x, { col, row }) < 4)) spot = { col, row };
    if (spot) { addSettlement(s, 'village-9', f, spot.col, spot.row); ensureTerritory(s); }
  }
  const waves = wavesOf(sc), spawned: string[] = [], own0 = settlementsOf(s, f).map((v) => v.id), seenJobs = new Set<string>(), first: Record<string, number> = {};
  const r: Result = { recruited: 0, recruitGold: 0, goldEnd: 0, tiers: '', L: NaN, T: NaN, C: NaN, lost: 0, waves: waves.length, defended: 0, eliminated: 0, spawned: 0, reinforce: 0, overrides: 0, recovery: 'n/a', squadsEnd: 0, goldWave: NaN };
  const inf = rosterOf(other).find((u) => u.classId === 'infantry')!.id; // corrupted soul: 10 soldiers a squad (the start army is 3 squads of 8 = 24)
  const lostAt: number[] = []; let preGold = NaN, recoverFrom = -1, prevPos = new Map<string, string>(); const lostSet = new Set<string>();
  // destroying the lone scripted Aswang army would end the game as a human victory; the test measures what happens NEXT (progression, recovery), so that result is cleared (a defeat is never cleared)
  const goOn = (): boolean => { settle(s); if (s.finalResult && s.finalResult.kind === 'victory') delete s.finalResult; return isPlayerTurn(s); };
  for (let t = 1; t <= turns && goOn(); t++) {
    const home = settlementsOf(s, f)[0] ?? settlementsOf(s, f)[0]; for (const w of waves.filter((x) => x.turn === t)) { const ref = home ?? s.settlements[own0[0]!]; if (!ref) continue; const at = hexAt(s, ref, w.distance, w.side); if (!at) continue; const a = createArmy(s, other, at, Array.from({ length: w.squads }, () => ({ unitId: inf }))); spawned.push(a.id); }
    if (waves.some((w) => w.turn === t) && Number.isNaN(r.goldWave)) r.goldWave = factionStock(s, f, 'gold');
    const threatened = settlementsOf(s, f).some((v) => armiesList(s).some((e) => e.faction !== f && hexDistance(e, v) <= 3));
    const gold0 = factionStock(s, f, 'gold'); r.recruited += campaignAi(s, f).recruited; let newJobs = 0;
    for (const v of settlementsOf(s, f)) for (const j of v.recruiting ?? []) { const k = `${v.id}:${j.id}`; if (!seenJobs.has(k)) { seenJobs.add(k); newJobs++; r.recruitGold += j.paid.gold ?? 0; } }
    if (threatened && newJobs > 0 && Number.isNaN(preGold)) { preGold = gold0; recoverFrom = t; } // first recruitment while threatened
    if (recoverFrom > 0 && r.recovery === 'n/a' && t > recoverFrom && factionStock(s, f, 'gold') >= preGold) r.recovery = String(t - recoverFrom);
    // reinforcements (approximation): our armies that changed hex while an enemy stood within 3 hexes of one of our settlements
    const pos = new Map(armiesList(s).filter((a) => a.faction === f).map((a) => [a.id, `${a.col},${a.row}`])); if (threatened) for (const [id, p] of pos) if (prevPos.has(id) && prevPos.get(id) !== p) r.reinforce++; prevPos = pos;
    for (const v of settlementsOf(s, f)) first[v.tier] ??= t;
    endPlayerTurn(s); settle(s);
    for (const id of own0) if (s.settlements[id]?.faction !== f && !lostSet.has(id)) { lostSet.add(id); lostAt.push(t); }
    void lostAt;
  }
  // a wave is defended when no settlement was lost from its turn until the next wave (or 12 turns)
  for (let i = 0; i < waves.length; i++) { const from = waves[i]!.turn, to = Math.min(waves[i + 1]?.turn ?? Infinity, from + 12); if (!lostAt.some((x) => x >= from && x < to + 1)) r.defended++; }
  r.lost = lostSet.size; r.spawned = spawned.length; r.eliminated = spawned.filter((id) => !s.armies[id]).length; r.goldEnd = factionStock(s, f, 'gold'); r.overrides = (s.aiEmergencies ?? []).filter((e) => e.faction === f).length;
  r.tiers = settlementsOf(s, f).map((v) => v.tier).join('/') || 'none'; r.L = first.largeVillage ?? NaN; r.T = first.town ?? NaN; r.C = first.city ?? NaN; r.squadsEnd = squadCount(s, f);
  return r;
}
const avg = (a: number[]): string => { const b = a.filter((x) => !Number.isNaN(x)); return b.length ? (Math.round((b.reduce((x, y) => x + y, 0) / b.length) * 10) / 10).toString() : '-'; };
console.log(`CONFIG: defence stress, ${args.label ?? 'current AI'}, Conquer, Aswang OFF, difficulty normal, seeds ${seeds.join(',')}, factions ${factions.join(',')}, ${turns} turns`);
for (const sc of scenarios) {
  const rows = factions.flatMap((f) => seeds.map((seed) => ({ f, seed, r: run(sc, f, seed) })));
  console.log(`\n== ${sc} (${rows.length} runs)`);
  for (const { f, seed, r } of rows) console.log(`  ${f} s${seed}: recruited ${r.recruited} (Gold ${r.recruitGold}) squads end ${r.squadsEnd} | defended ${r.defended}/${r.waves}, settlements lost ${r.lost}, enemy armies eliminated ${r.eliminated}/${r.spawned}, reinforcement moves ${r.reinforce}, overrides ${r.overrides}, recovery ${r.recovery} | Gold at first wave ${r.goldWave}, Gold end ${r.goldEnd}, L${r.L} T${r.T} C${r.C}, tiers ${r.tiers}`);
  const x = rows.map((y) => y.r);
  console.log(`  MEAN: recruited ${avg(x.map((y) => y.recruited))}, recruitment Gold ${avg(x.map((y) => y.recruitGold))}, squads end ${avg(x.map((y) => y.squadsEnd))}, waves defended ${x.reduce((n, y) => n + y.defended, 0)}/${x.reduce((n, y) => n + y.waves, 0)}, settlements lost ${x.reduce((n, y) => n + y.lost, 0)}, enemy armies eliminated ${x.reduce((n, y) => n + y.eliminated, 0)}/${x.reduce((n, y) => n + y.spawned, 0)}, reinforcement moves ${avg(x.map((y) => y.reinforce))}, overrides total ${x.reduce((n, y) => n + y.overrides, 0)}, recovery turns ${avg(x.map((y) => Number(y.recovery)))} (${x.filter((y) => y.recovery !== 'n/a').length} runs), Gold at first wave ${avg(x.map((y) => y.goldWave))}, Gold end ${avg(x.map((y) => y.goldEnd))}, Large ${avg(x.map((y) => y.L))} Town ${avg(x.map((y) => y.T))} City ${avg(x.map((y) => y.C))} (City in ${x.filter((y) => !Number.isNaN(y.C)).length}/${x.length})`);
}

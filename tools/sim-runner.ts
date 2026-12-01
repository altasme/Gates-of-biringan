/** `npm run sim -- --runs=1000 [--seed=1]`: headless seeded battles of the prototype test config and win-rate stats (SPEC §6.5). */
import { autoresolveField } from '../src/sim/field/FieldAI';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=') as [string, string]));
const runs = Number(args.runs ?? 1000);
const seed0 = Number(args.seed ?? 1);

const out = { victory: 0, defeat: 0, undecided: 0 };
const durations: number[] = [];
let lost = 0;
const t0 = performance.now();
for (let i = 0; i < runs; i++) {
  const { result } = autoresolveField(undefined, seed0 + i);
  if (result.phase === 'victory') out.victory++; else if (result.phase === 'defeat') out.defeat++; else out.undecided++;
  durations.push(result.durationSecs);
  lost += result.playerKilled;
}
durations.sort((a, b) => a - b);
const pct = (p: number) => durations[Math.min(durations.length - 1, Math.floor(p * durations.length))] ?? 0;
const fmt = (secs: number) => `${Math.floor(secs / 60)}:${String(Math.round(secs % 60)).padStart(2, '0')}`;
console.log(`test battle: ${runs} runs in ${Math.round(performance.now() - t0)} ms`);
console.log(`win ${(100 * out.victory / runs).toFixed(1)}%  loss ${(100 * out.defeat / runs).toFixed(1)}%  undecided ${(100 * out.undecided / runs).toFixed(1)}%`);
console.log(`length  p10 ${fmt(pct(0.1))}  median ${fmt(pct(0.5))}  p90 ${fmt(pct(0.9))}   avg soldiers lost ${(lost / runs).toFixed(1)}`);

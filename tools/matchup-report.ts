/**
 * `npm run matchups`: how the class matchup multipliers change eight-versus-eight fights (director addendum: report proposed values for approval).
 * Each cell is the win rate of the ROW class against the COLUMN class over seeded runs, with the active multipliers and the proposed ones.
 */
import { MATCHUPS } from '../src/sim/battle/matchups';
import { createField, deployRegiment, applyFieldCommand, isOver, stepField } from '../src/sim/field/FieldSim';
import type { FieldSetup } from '../src/sim/field/types';

const CLASSES = ['melee', 'ranged', 'polearm', 'tank', 'magic'] as const;
const UNIT: Record<string, string> = { melee: 'tagalog_warrior', ranged: 'tagalog_bowman', polearm: 'tagalog_spearman', tank: 'tagalog_champion', magic: 'tagalog_conjurer' };
const N = Number(process.argv[2] ?? 8), RUNS = Number(process.argv[3] ?? 60);
const NONE = { pool: [], night: false, waveInterval: 30, waveIntervalJitter: 0, firstWaveAt: 5, baseWaveSize: 3, waveJitter: 0 };

function winRate(a: string, b: string): number {
  let wins = 0;
  for (let seed = 1; seed <= RUNS; seed++) {
    const setup: FieldSetup = { command: { start: 999, cap: 999, regenPerSecs: 0 }, player: [{ unit: UNIT[a] as string, available: N }], enemy: NONE, placed: [{ unit: UNIT[b] as string, x: 1100, count: N }] };
    const s = createField(setup, seed);
    for (let i = 0; i < N; i++) deployRegiment(s, UNIT[a] as string);
    applyFieldCommand(s, { type: 'order', order: 'charge' });
    while (!isOver(s) && s.time < 300) stepField(s);
    if (s.phase === 'victory') wins++;
  }
  return Math.round((100 * wins) / RUNS);
}

function table(label: string): string {
  const rows = CLASSES.map((a) => `| ${a} | ${CLASSES.map((b) => (a === b ? '-' : `${winRate(a, b)}%`)).join(' | ')} |`);
  return `**${label}** (row beats column, ${N} v ${N}, ${RUNS} seeded runs)\n\n| | ${CLASSES.join(' | ')} |\n| --- | ${CLASSES.map(() => '---').join(' | ')} |\n${rows.join('\n')}\n`;
}

const active = { ...MATCHUPS.multipliers };
MATCHUPS.multipliers.strong = 1; MATCHUPS.multipliers.weak = 1;
console.log(table('Neutral multipliers (1.0 / 1.0), for comparison'));
MATCHUPS.multipliers.strong = active.strong; MATCHUPS.multipliers.weak = active.weak;
console.log(table(`Active multipliers (strong ${MATCHUPS.multipliers.strong}, weak ${MATCHUPS.multipliers.weak})`));

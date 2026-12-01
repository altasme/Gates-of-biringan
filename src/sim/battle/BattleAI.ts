import { balance } from '../../data/types';
import { applyCommand } from './BattleSim';
import { getDef } from './defs';
import type { BattleState } from './types';

/** Desired mix of the front line: infantry hold, spears support, archers shoot from behind. */
const SHARES: Record<string, number> = { infantry: 0.4, spearman: 0.3, archer: 0.3 };

/**
 * Battle AI for the player side. Used for autoresolve and balance runs (SPEC §4.4); the human player
 * uses the same commands through the UI. Deterministic: no randomness.
 */
export function playerAI(s: BattleState): void {
  if (s.outcome) return;
  const deployed = s.units.filter((u) => u.side === 'player');
  // Hold at base until a fighting line exists, then advance together.
  if (s.order === 'hold' && (deployed.length >= 6 || (s.reserve.length === 0 && deployed.length > 0))) {
    applyCommand(s, { type: 'order', order: 'advance' });
  }
  if (s.reserve.length === 0 || deployed.length >= balance.battle.onFieldCap) return;

  const counts: Record<string, number> = {};
  for (const u of deployed) { const c = getDef(u.defId).classId ?? 'other'; counts[c] = (counts[c] ?? 0) + 1; }
  let best: { defId: string; deficit: number } | undefined;
  for (const defId of new Set(s.reserve.map((r) => r.defId))) {
    const c = getDef(defId).classId ?? 'other';
    const deficit = (SHARES[c] ?? 0.3) * (deployed.length + 1) - (counts[c] ?? 0);
    if (!best || deficit > best.deficit) best = { defId, deficit };
  }
  if (best) applyCommand(s, { type: 'deploy', unitId: best.defId });
}

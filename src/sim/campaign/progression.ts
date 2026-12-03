import { tierRequirements } from './buildings';
import { settlementsOf, type OverworldState } from './state';

/** Why a settlement cannot take its next tier upgrade right now (the unmet requirement labels). */
export interface Blocker { settlement: string; tier: string; next: string; unmet: string[] }

/** Unmet next-upgrade requirements for every settlement of a faction (empty = nothing is blocked or everything is max tier). */
export function upgradeBlockers(state: OverworldState, faction: string): Blocker[] {
  const out: Blocker[] = [];
  for (const v of settlementsOf(state, faction)) { const r = tierRequirements(state, v); if (r.next && !r.ok) out.push({ settlement: v.id, tier: v.tier, next: r.next, unmet: r.items.filter((i) => !i.met).map((i) => `${i.label} ${i.have}/${i.need}`) }); }
  return out;
}

/**
 * Progression deadlock detector (diagnostic, read-only). Feed it once per owner turn; it reports a settlement as deadlocked when its tier has not changed
 * for `window` turns AND the same requirement labels have stayed unmet the whole time without the stock of that requirement moving at all
 * (a requirement whose have-value never changes cannot be reached by waiting). `stalled` is the softer signal: no tier change for `window` turns.
 */
export class DeadlockDetector {
  private last = new Map<string, { tier: string; since: number; unmet: Map<string, Set<number>> }>();
  constructor(readonly window = 30) {}
  observe(state: OverworldState, faction: string): { stalled: string[]; deadlocked: { settlement: string; stuckOn: string[] }[] } {
    const stalled: string[] = [], deadlocked: { settlement: string; stuckOn: string[] }[] = [];
    for (const v of settlementsOf(state, faction)) {
      const r = tierRequirements(state, v); let e = this.last.get(v.id);
      if (!e || e.tier !== v.tier) { e = { tier: v.tier, since: state.turn, unmet: new Map() }; this.last.set(v.id, e); }
      const bad = new Set(r.items.filter((i) => !i.met).map((i) => i.label));
      for (const l of [...e.unmet.keys()]) if (!bad.has(l)) e.unmet.delete(l); // met at some point: no longer a candidate
      for (const i of r.items) if (!i.met) { const seen = e.unmet.get(i.label) ?? new Set<number>(); seen.add(i.have); e.unmet.set(i.label, seen); }
      if (!r.next || state.turn - e.since < this.window) continue;
      stalled.push(v.id);
      const stuck = [...e.unmet].filter(([, vals]) => vals.size === 1).map(([l]) => l); if (stuck.length) deadlocked.push({ settlement: v.id, stuckOn: stuck });
    }
    return { stalled, deadlocked };
  }
}

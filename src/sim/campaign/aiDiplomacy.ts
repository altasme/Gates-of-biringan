import { DIPLO, atWar, canDeclareWar, declareWar, discoveredBy } from './diplomacy';
import { hexDistance } from './world';
import { armiesList, moveArmy, reachable } from './armies';
import { depthIn, graceOf } from './diplomacyTerritory';
import type { Knowledge } from './fog';
import type { OverworldState } from './state';

/** An AI faction's deliberate declaration of war, made BEFORE any of its armies enters the target's land (which then stops being a violation: the pair is at war). */
export function declareIntendedWar(state: OverworldState, faction: string, target: string, reason: string): boolean {
  if (!canDeclareWar(state, faction, target).ok) return false;
  return declareWar(state, faction, target, reason, false, 'AI declaration');
}

/**
 * The war-intent policy (a PLACEHOLDER, off by default until the director approves it: diplomacy.json proposed.aiWarPolicy). With it on, an AI faction that is at war
 * with no human faction picks the nearest met faction whose settlement it knows of (legitimate knowledge only) and declares war on it. Deterministic.
 */
export function aiConsiderWar(state: OverworldState, faction: string, know: Knowledge): string | undefined {
  if (!DIPLO.proposed.aiWarPolicy.enabled || !state.diplomacy) return undefined;
  const humans = state.setup.humanFactions.filter((f) => f !== faction);
  if (humans.some((f) => atWar(state, faction, f))) return undefined;
  const mine = Object.values(state.settlements).filter((s) => s.faction === faction); if (!mine.length) return undefined;
  let best: { f: string; d: number } | undefined;
  for (const f of discoveredBy(state, faction)) for (const s of Object.values(state.settlements)) {
    if (s.faction !== f || !know.knows(s) || !canDeclareWar(state, faction, f).ok) continue;
    const d = Math.min(...mine.map((m) => hexDistance(m, s))); if (!best || d < best.d || (d === best.d && f < best.f)) best = { f, d };
  }
  if (!best) return undefined;
  return declareIntendedWar(state, faction, best.f, `${faction} judged an attack on ${best.f} worthwhile.`) ? best.f : undefined;
}

/**
 * Withdrawal grace (spec 7.5) for an AI faction: each army on grace heads for the hex that leaves the granter's land (or gets shallowest) this turn, before anything else it
 * would do. Returns the ids it handled, so the normal orders skip them. The same movement rules apply (only toward the exit).
 */
export function aiWithdrawGrace(state: OverworldState, faction: string): Set<string> {
  const handled = new Set<string>(); if (!state.diplomacy?.graces?.length) return handled;
  for (const a of armiesList(state).filter((x) => x.faction === faction)) {
    const g = graceOf(state, a); if (!g) continue; handled.add(a.id); if (a.remainingMovement < 1) continue;
    let best: { hex: { col: number; row: number }; depth: number; steps: number } | undefined;
    for (const r of reachable(state, a).values()) { const depth = depthIn(state, g.granter, r.hex); if (!best || depth < best.depth || (depth === best.depth && r.steps < best.steps)) best = { hex: r.hex, depth, steps: r.steps }; }
    if (best && best.depth < depthIn(state, g.granter, a)) moveArmy(state, a.id, best.hex);
  }
  return handled;
}

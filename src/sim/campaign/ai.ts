import { attackAndResolve, attackTargets } from './battles';
import { armiesList, isEnemy, moveArmy, reachable } from './armies';
import { aiConfigFor, ASWANG, rulesFor, type AiConfig } from './gameSetup';
import { hexKey, type Offset } from './hex';
import { occupiedHexBy } from './occupation';
import { assignSquad, formArmy, garrisonOf, jobsOf, queueRecruit, recruitOptions } from './recruitment';
import { hexDistance } from './world';
import type { Army, OverworldState } from './state';

/**
 * The first campaign AI: simple, deterministic and rule-based, built so smarter behaviour can be added later without a rewrite. It works only on the
 * existing campaign state (settlements, armies, hex distances, the army movement rules and battle integration): no second map, no random choices.
 * An AI faction acts only in its own turn, once per round, and every loop is bounded by its number of armies, so it always finishes.
 *  - Relations: free for all. Every faction is hostile to every other (all four human factions fight each other and the Aswang, who fight all of them);
 *    there are no alliances and nothing cooperates against the Aswang.
 *  - Targets: the human profile goes for the NEAREST enemy settlement or army; the Aswang profile for the nearest HUMAN SETTLEMENT first and, with
 *    none, the nearest human army. Ties break by id, so the result is always the same.
 *  - Movement: an army that can attack its target (or any hostile hex in reach) attacks it (the battle is resolved automatically); otherwise it moves along
 *    the existing movement rules to the reachable hex nearest the target; with no target it stays; it never enters an enemy hex except by attacking.
 * Difficulty is passed in (`AiConfig`) but NO decision uses it yet, so Easy, Normal and Hard play the same: that is pending, not implemented.
 * Not built (out of scope): recruitment strategy (the recruitment API is exposed on the context only), expansion, defence, preserving armies, coordination.
 */
export interface AiProfile { id: 'human' | 'aswang'; description: string; /** Which kinds of target it looks at, in order of priority (the first kind that has any target is used). */ targetPriority: string[] }
export const HUMAN_PROFILE: AiProfile = { id: 'human', description: 'nearest enemy settlement or army', targetPriority: ['enemySettlement', 'enemyArmy'] };
export const ASWANG_PROFILE: AiProfile = { id: 'aswang', description: 'nearest human settlement, then nearest human army', targetPriority: ['humanSettlement', 'humanArmy'] };
export const profileFor = (faction: string): AiProfile => (faction === ASWANG ? ASWANG_PROFILE : HUMAN_PROFILE);

/** Free-for-all: every faction is hostile to every other one. */
export const hostile = (a: string, b: string): boolean => a !== b;

/** What an AI faction can see and do: the state, its own config and profile, and the recruitment interface (exposed for later strategy; used by no rule here). */
export interface AiContext {
  state: OverworldState; faction: string; config: AiConfig; profile: AiProfile;
  recruitment: { options: typeof recruitOptions; queue: (settlementId: string, cls: Parameters<typeof queueRecruit>[2], soldiers: number) => ReturnType<typeof queueRecruit>; assign: (settlementId: string, squadId: string, armyId: string) => ReturnType<typeof assignSquad>; form: (settlementId: string, squadIds: string[]) => ReturnType<typeof formArmy>; waiting: (settlementId: string) => number; training: (settlementId: string) => number };
}
export function aiContext(state: OverworldState, faction: string): AiContext {
  return { state, faction, config: aiConfigFor(state.setup, faction), profile: profileFor(faction), recruitment: {
    options: recruitOptions, queue: (id, cls, n) => queueRecruit(state, id, cls, n), assign: (id, sq, ar) => assignSquad(state, id, sq, ar), form: (id, sqs) => formArmy(state, id, sqs),
    waiting: (id) => garrisonOf(state.settlements[id]!).length, training: (id) => jobsOf(state.settlements[id]!).length } };
}

/** Whether the campaign AI runs for this game (the mode enables it) and is switched on (tests switch it off). */
let aiOn = true;
export const setAiEnabled = (on: boolean): void => { aiOn = on; };
export const campaignAiActive = (state: OverworldState): boolean => aiOn && rulesFor(state.setup).ai;

export interface Target { kind: 'settlement' | 'army'; id: string; hex: Offset; distance: number }
const hexIndex = (state: OverworldState, h: Offset): number => h.row * 1000 + h.col;

/** The targets for one army, nearest first (ties by kind, then id): the human profile takes the nearest enemy settlement or army; the Aswang profile the human settlements, or with none the human armies. */
export function targetsFor(ctx: AiContext, army: Army): Target[] {
  const { state, profile } = ctx;
  const settlements = Object.values(state.settlements).filter((s) => hostile(army.faction, s.faction)).map((s): Target => ({ kind: 'settlement', id: s.id, hex: { col: s.col, row: s.row }, distance: hexDistance(army, s) }));
  const armies = armiesList(state).filter((a) => a.id !== army.id && isEnemy(army, a)).map((a): Target => ({ kind: 'army', id: a.id, hex: { col: a.col, row: a.row }, distance: hexDistance(army, a) }));
  const sort = (l: Target[]): Target[] => l.sort((a, b) => a.distance - b.distance || (a.kind === b.kind ? (a.id < b.id ? -1 : 1) : a.kind < b.kind ? -1 : 1));
  if (profile.id === 'human') return sort([...settlements, ...armies]);
  const humanSettlements = settlements.filter((t) => state.settlements[t.id]!.faction !== ASWANG), humanArmies = armies.filter((t) => state.armies[t.id]!.faction !== ASWANG);
  return sort(humanSettlements.length ? humanSettlements : humanArmies);
}

/** The reachable hex nearest the target (never the army's own hex unless nothing is closer; ties by hex index), or undefined to stay. */
export function stepToward(state: OverworldState, army: Army, target: Offset): Offset | undefined {
  let best: { hex: Offset; d: number; idx: number } | undefined; const here = hexDistance(army, target);
  for (const r of reachable(state, army).values()) { const d = hexDistance(r.hex, target), idx = hexIndex(state, r.hex); if (d < here && (!best || d < best.d || (d === best.d && idx < best.idx))) best = { hex: r.hex, d, idx }; }
  return best?.hex;
}

/**
 * One AI faction's turn: each of its armies (ascending id), once, attacks a hostile hex in reach (the target if possible, else the nearest) or moves toward
 * its nearest target. Returns what it did, for tests and logs.
 */
export function campaignAi(state: OverworldState, faction: string): { attacks: number; moves: number; idle: number } {
  const ctx = aiContext(state, faction), result = { attacks: 0, moves: 0, idle: 0 };
  const ids = armiesList(state).filter((a) => a.faction === faction).map((a) => a.id);
  for (const id of ids) {
    const army = state.armies[id]; if (!army || army.remainingMovement < 1) { result.idle++; continue; } // a battle may have removed it
    if (occupiedHexBy(state, faction, army)) { result.idle++; continue; } // hold the settlement until the occupation completes
    const targets = targetsFor(ctx, army); if (!targets.length) { result.idle++; continue; }
    const inReach = attackTargets(state, army), target = targets[0]!;
    const aim = inReach.find((h) => hexKey(h) === hexKey(target.hex)) ?? inReach.sort((a, b) => hexDistance(army, a) - hexDistance(army, b) || hexIndex(state, a) - hexIndex(state, b))[0];
    if (aim) { const r = attackAndResolve(state, army.id, aim); if (r.ok) { result.attacks++; if (r.pending) break; continue; } } // the player defends: the turn waits for that battle
    const step = stepToward(state, army, target.hex); if (step && moveArmy(state, army.id, step).ok) result.moves++; else result.idle++;
  }
  return result;
}

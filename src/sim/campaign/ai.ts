import { atWar } from './diplomacy';
import { aiConsiderWar, aiWithdrawGrace } from './aiDiplomacy';
import { aiProposeOffers, aiRespondToOffers } from './diplomacyOffers';
import { attackAndResolve, attackTargets } from './battles';
import { armiesList, isEnemy, moveArmy, reachable } from './armies';
import { aiConfigFor, ASWANG, rulesFor, type AiConfig } from './gameSetup';
import { hexKey, type Offset } from './hex';
import { occupiedHexBy } from './occupation';
import { assignSquad, formArmy, garrisonOf, jobsOf, queueRecruit, recruitOptions, RECRUIT } from './recruitment';
import { hexDistance } from './world';
import { getDef } from '../battle/defs';
import behaviourJson from '../../data/aiBehaviour.json';
import { defendersAt } from './battles';
import { fogActive, knowledgeFor, type Knowledge } from './fog';
import { activePortals } from './corruption';
import { knownActivePortals, lastKnownEnemies } from './intel';
import { aiSpend, type SpendingProfile } from './aiSpending';
import { aiFound } from './aiFounding';
import { objectiveHex, planObjectives, sameHex, strengthOf } from './strategy';
import type { Army, OverworldState } from './state';
export { strengthOf };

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

/** Hostility is the war state (diplomacy.ts): peace and treaties are not hostile; the Aswang are hostile to everyone. */
export const hostile = (state: OverworldState, a: string, b: string): boolean => atWar(state, a, b);

/** What an AI faction can see and do: the state, its own config and profile, and the recruitment interface (exposed for later strategy; used by no rule here). */
export interface AiContext {
  state: OverworldState; faction: string; config: AiConfig; profile: AiProfile;
  /** What this faction may know under fog of war (enemy armies only when visible, enemy settlements only when explored). */ know: Knowledge;
  recruitment: { options: typeof recruitOptions; queue: (settlementId: string, cls: Parameters<typeof queueRecruit>[2]) => ReturnType<typeof queueRecruit>; assign: (settlementId: string, squadId: string, armyId: string) => ReturnType<typeof assignSquad>; form: (settlementId: string, squadIds: string[]) => ReturnType<typeof formArmy>; waiting: (settlementId: string) => number; training: (settlementId: string) => number };
}
export function aiContext(state: OverworldState, faction: string): AiContext {
  return { state, faction, config: aiConfigFor(state.setup, faction), profile: profileFor(faction), know: knowledgeFor(state, faction), recruitment: {
    options: recruitOptions, queue: (id, cls) => queueRecruit(state, id, cls), assign: (id, sq, ar) => assignSquad(state, id, sq, ar), form: (id, sqs) => formArmy(state, id, sqs),
    waiting: (id) => garrisonOf(state.settlements[id]!).length, training: (id) => jobsOf(state.settlements[id]!).length } };
}

/** Whether the campaign AI runs for this game (the mode enables it) and is switched on (tests switch it off). */
let aiOn = true;
export const setAiEnabled = (on: boolean): void => { aiOn = on; };
export const campaignAiActive = (state: OverworldState): boolean => aiOn && rulesFor(state.setup).ai;

export interface Target { kind: 'settlement' | 'army' | 'hex'; id: string; hex: Offset; distance: number }
const hexIndex = (state: OverworldState, h: Offset): number => h.row * 1000 + h.col;

/** The targets for one army, nearest first (ties by kind, then id): the human profile takes the nearest enemy settlement or army; the Aswang profile the human settlements, or with none the human armies. */
export function targetsFor(ctx: AiContext, army: Army): Target[] {
  const { state, profile } = ctx;
  const settlements = Object.values(state.settlements).filter((s) => hostile(state, army.faction, s.faction) && ctx.know.knows(s)).map((s): Target => ({ kind: 'settlement', id: s.id, hex: { col: s.col, row: s.row }, distance: hexDistance(army, s) }));
  const armies = armiesList(state).filter((a) => a.id !== army.id && isEnemy(state, army, a) && ctx.know.sees(a)).map((a): Target => ({ kind: 'army', id: a.id, hex: { col: a.col, row: a.row }, distance: hexDistance(army, a) }));
  const sort = (l: Target[]): Target[] => l.sort((a, b) => a.distance - b.distance || (a.kind === b.kind ? (a.id < b.id ? -1 : 1) : a.kind < b.kind ? -1 : 1));
  const scout = (): Target[] => exploreTarget(ctx, army);
  // Hunting from memory (no omniscience): the hex where this faction last SAW an enemy army, never where it is now. Only with fog of war on (otherwise everything is seen).
  const hunt = (accept: (f: string) => boolean): Target[] => lastKnownEnemies(state, army.faction, army, accept).map((s): Target => ({ kind: 'hex', id: `intel:${s.armyId}`, hex: { col: s.col, row: s.row }, distance: hexDistance(army, s) }));
  if (profile.id === 'human') {
    // Aswang first: a discovered Portal is a target for every human faction (it is attacked like a siege), then the usual enemies, then the last known positions, then exploring
    const portals = (fogActive(state) ? knownActivePortals(state, army.faction) : activePortals(state)).map((p): Target => ({ kind: 'hex', id: `portal:${p.id}`, hex: { col: p.col, row: p.row }, distance: hexDistance(army, p) }));
    const aswangArmies = armies.filter((t) => state.armies[t.id]!.faction === ASWANG);
    const first = sort([...aswangArmies, ...portals]); if (first.length) return first;
    return settlements.length + armies.length ? sort([...settlements, ...armies]) : (() => { const h = hunt((f) => hostile(state, army.faction, f)); return h.length ? h : scout(); })();
  }
  const humanSettlements = settlements.filter((t) => state.settlements[t.id]!.faction !== ASWANG), humanArmies = armies.filter((t) => state.armies[t.id]!.faction !== ASWANG);
  const known = humanSettlements.length ? humanSettlements : humanArmies; if (known.length) return sort(known);
  const hunted = hunt((f) => f !== ASWANG); return hunted.length ? hunted : scout(); // hunt where a human was last seen; with nothing remembered, explore
}
/** Nothing known to attack: head for the nearest hex this faction has not explored (a legitimate use of its own knowledge; terrain there is unknown to it). */
export function exploreTarget(ctx: AiContext, army: Army): Target[] {
  const unknown = ctx.know.unknownHexes().sort((a, b) => hexDistance(army, a) - hexDistance(army, b) || a.row - b.row || a.col - b.col)[0];
  return unknown ? [{ kind: 'hex', id: `${unknown.col},${unknown.row}`, hex: unknown, distance: hexDistance(army, unknown) }] : [];
}

/**
 * The hex to move to this turn on the way to a target, using the SAME legal movement rules as the player (water impassable, mountain cost, allowance):
 * the army follows the cheapest land route and goes as far along it as its remaining movement allows. With no land route (or the target blocked by an
 * enemy army) it falls back to the reachable hex nearest the target, and with nothing closer it stays. Never chooses an impossible hex.
 */
export function stepToward(state: OverworldState, army: Army, target: Offset): Offset | undefined {
  const full = reachable(state, army, 200), goal = full.get(hexKey(target));
  if (goal) {
    let cur = goal; const chain = [cur]; while (cur.from) { const prev = full.get(cur.from); if (!prev) break; chain.unshift(prev); cur = prev; }
    const best = [...chain].reverse().find((n) => n.steps <= army.remainingMovement && !(n.hex.col === army.col && n.hex.row === army.row)); return best?.hex;
  }
  let best: { hex: Offset; d: number; idx: number } | undefined; const here = hexDistance(army, target);
  for (const r of reachable(state, army).values()) { const d = hexDistance(r.hex, target), idx = hexIndex(state, r.hex); if (d < here && (!best || d < best.d || (d === best.d && idx < best.idx))) best = { hex: r.hex, d, idx }; }
  return best?.hex;
}

/** Decision-quality settings per difficulty (aiBehaviour.json, all unapproved placeholders): never bonuses to combat or economy. */
export interface Behaviour { attackMinStrengthRatio: number; defendSettlements: boolean; retreatWhenOutmatched: boolean; recruitPerSettlementPerTurn: number; planning: boolean; reinforceAllies: boolean; developSettlements: boolean; targetSelection: 'nearest' | 'weakest'; /** Spending-priority quality (Doc 4). */ spending: SpendingProfile }
export const BEHAVIOUR = behaviourJson as unknown as { threatRadius: number; outmatchedRatio: number; weakArmyFraction: number; attackMargin: number; difficulty: Record<string, Behaviour> };
export const behaviourFor = (config: AiConfig): Behaviour => BEHAVIOUR.difficulty[config.difficulty] ?? BEHAVIOUR.difficulty.normal!;
const enemyArmiesNear = (state: OverworldState, faction: string, h: Offset, radius: number, sees: (h: Offset) => boolean = () => true): Army[] => armiesList(state).filter((e) => atWar(state, faction, e.faction) && hexDistance(e, h) <= radius && sees(e));

/**
 * Recruitment: each owned settlement (ascending id) queues up to `recruitPerSettlementPerTurn` squads of the strongest class it can afford, with the full
 * roster size of the unit; waiting squads join an army standing on the settlement (room permitting), else form a new army. Aswang do not recruit.
 */
export function aiRecruit(ctx: AiContext): { queued: number; assigned: number; formed: number } {
  const { state, faction } = ctx, b = behaviourFor(ctx.config), out = { queued: 0, assigned: 0, formed: 0 };
  if (faction === ASWANG) return out;
  const order = ['tank', 'polearm', 'ranged', 'magic', 'melee'] as const;
  for (const s of Object.values(state.settlements).filter((x) => x.faction === faction).sort((a, c) => (a.id < c.id ? -1 : 1))) {
    // 1. waiting squads: to a friendly army on the hex with room, else a new army
    for (const q of [...garrisonOf(s)]) {
      const army = armiesList(state).find((a) => a.faction === faction && a.col === s.col && a.row === s.row && a.squads.length < 10);
      if (army && assignSquad(state, s.id, q.id, army.id).ok) out.assigned++; else if (formArmy(state, s.id, [q.id]).ok) out.formed++;
    }
    // 2. new recruitment
    let queued = 0;
    while (queued < b.recruitPerSettlementPerTurn && jobsOf(s).length < RECRUIT.queueLimit) {
      const opt = recruitOptions(s).filter((o) => o.available).sort((a, c) => order.indexOf(a.cls as never) - order.indexOf(c.cls as never)).find((o) => queueRecruit(state, s.id, o.cls).ok);
      if (!opt) break; queued++; out.queued++;
    }
  }
  return out;
}

/**
 * One AI faction's turn: each of its armies (ascending id), once, attacks a hostile hex in reach (the target if possible, else the nearest) or moves toward
 * its nearest target. Returns what it did, for tests and logs.
 */
export function campaignAi(state: OverworldState, faction: string): { attacks: number; moves: number; idle: number; recruited: number; defended: number; retreated: number; declined: number; developed: number } {
  const ctx = aiContext(state, faction), result = { attacks: 0, moves: 0, idle: 0, recruited: 0, defended: 0, retreated: 0, declined: 0, developed: 0 }, b = behaviourFor(ctx.config);
  let settler: string | undefined; // human AI only: a deliberate founding decision (aiFounding.ts), taken before the turn's spending so the cost is still there; the army off founding gets no military order this turn
  if (faction !== ASWANG) { const f = aiFound(state, faction, ctx.know, BEHAVIOUR.threatRadius, stepToward); settler = f.busy; if (f.founded) result.developed++; }
  if (faction !== ASWANG) { // spending in priority order, re-evaluated every turn (aiSpending.ts); the Aswang do not recruit or develop
    const sp = aiSpend(state, { faction, know: ctx.know, profile: b.spending, attackMargin: BEHAVIOUR.attackMargin, recruitPerSettlementPerTurn: b.recruitPerSettlementPerTurn, develop: b.developSettlements });
    result.developed = sp.essential + sp.lower; result.recruited = sp.urgent + sp.minimum + sp.additional;
  }
  const plan = faction !== ASWANG && b.planning ? planObjectives(state, faction, { threatRadius: BEHAVIOUR.threatRadius, weakArmyFraction: BEHAVIOUR.weakArmyFraction, attackMargin: BEHAVIOUR.attackMargin, reinforceAllies: b.reinforceAllies, retreatWeak: b.retreatWhenOutmatched, know: ctx.know, targetSelection: b.targetSelection, portals: fogActive(state) ? knownActivePortals(state, faction) : activePortals(state) }) : undefined;
  if (settler && plan) delete plan[settler];
  if (faction !== ASWANG) { aiRespondToOffers(state, faction, ctx.know); aiProposeOffers(state, faction, ctx.know); aiConsiderWar(state, faction, ctx.know); } // answer waiting offers, then (policies off until approved) offer and declare // a deliberate war is declared BEFORE any army moves, so entering the target's land is no violation
  const withdrawing = faction !== ASWANG ? aiWithdrawGrace(state, faction) : new Set<string>(); // armies on a Military Access withdrawal grace leave first
  const ids = armiesList(state).filter((a) => a.faction === faction && a.id !== settler && !withdrawing.has(a.id)).map((a) => a.id);
  for (const id of ids) {
    const army = state.armies[id]; if (!army || army.remainingMovement < 1) { result.idle++; continue; } // a battle may have removed it
    if (occupiedHexBy(state, faction, army)) { result.idle++; continue; } // hold the settlement until the occupation completes
    const mine = Object.values(state.settlements).filter((s) => s.faction === faction && faction !== ASWANG);
    const obj = plan?.[id];
    if (obj) { // the planned objective decides: defend / reserve / reinforce move or hold; attack goes for its own target only
      const dest = objectiveHex(state, obj);
      if (obj.role !== 'attack') {
        if (!dest || sameHex(army, dest)) { result.idle++; continue; }
        const step = stepToward(state, army, dest); if (step && moveArmy(state, army.id, step).ok) { if (obj.role === 'defend') result.defended++; else if (obj.role === 'reserve' && b.retreatWhenOutmatched && strengthOf(army) < BEHAVIOUR.weakArmyFraction * army.squads.reduce((n, q) => n + getDef(q.unitId).troops, 0)) result.retreated++; else result.moves++; } else result.idle++;
        continue;
      }
      if (!dest) { result.idle++; continue; }
      const reach = attackTargets(state, army).filter((h) => ctx.know.sees(h)), aim = reach.find((h) => sameHex(h, dest)) ?? [...reach].sort((x, y) => hexDistance(army, x) - hexDistance(army, y) || hexIndex(state, x) - hexIndex(state, y))[0]; // its own target, else the nearest hostile hex in reach if the fight is judged favourable
      if (aim) {
        if (b.attackMinStrengthRatio > 0 && !favourable(state, army, aim, b.attackMinStrengthRatio)) result.declined++;
        else { const r = attackAndResolve(state, army.id, aim); if (r.ok) { result.attacks++; if (r.pending) break; continue; } }
      }
      const step = stepToward(state, army, dest); if (step && moveArmy(state, army.id, step).ok) result.moves++; else result.idle++;
      continue;
    }
    // retreat: outmatched by a nearby enemy army, fall back toward the nearest own settlement (hard decision quality)
    if (b.retreatWhenOutmatched && faction !== ASWANG && mine.length) {
      const foes = enemyArmiesNear(state, faction, army, BEHAVIOUR.threatRadius, ctx.know.sees), foe = foes.sort((x, y) => strengthOf(y) - strengthOf(x))[0];
      if (foe && strengthOf(army) < strengthOf(foe) * BEHAVIOUR.outmatchedRatio) {
        const home = mine.sort((x, y) => hexDistance(army, x) - hexDistance(army, y) || (x.id < y.id ? -1 : 1))[0]!;
        if (!(army.col === home.col && army.row === home.row)) { const step = stepToward(state, army, home); if (step && moveArmy(state, army.id, step).ok) { result.retreated++; continue; } }
        else { result.idle++; continue; }
      }
    }
    // defend: a settlement with an enemy army close by is held, or reinforced by the nearest free army
    if (b.defendSettlements && faction !== ASWANG) {
      const threatened = mine.filter((s) => enemyArmiesNear(state, faction, s, BEHAVIOUR.threatRadius, ctx.know.sees).length > 0).sort((x, y) => hexDistance(army, x) - hexDistance(army, y) || (x.id < y.id ? -1 : 1))[0];
      if (threatened) {
        if (army.col === threatened.col && army.row === threatened.row) { result.idle++; continue; }
        const others = armiesList(state).filter((a) => a.faction === faction && a.id !== army.id && a.col === threatened.col && a.row === threatened.row);
        if (!others.length) { const step = stepToward(state, army, threatened); if (step && moveArmy(state, army.id, step).ok) { result.defended++; continue; } }
      }
    }
    const targets = targetsFor(ctx, army); if (!targets.length) { result.idle++; continue; }
    const inReach = attackTargets(state, army).filter((h) => ctx.know.sees(h)), target = targets[0]!;
    const wanted = inReach.find((h) => hexKey(h) === hexKey(target.hex)) ?? inReach.sort((a, c) => hexDistance(army, a) - hexDistance(army, c) || hexIndex(state, a) - hexIndex(state, c))[0];
    // judge the fight: the defender's strength against this army's (easy never judges; the Aswang always attack)
    const aim = wanted && faction !== ASWANG && b.attackMinStrengthRatio > 0 && !favourable(state, army, wanted, b.attackMinStrengthRatio) ? undefined : wanted;
    if (wanted && !aim) result.declined++;
    if (aim) { const r = attackAndResolve(state, army.id, aim); if (r.ok) { result.attacks++; if (r.pending) break; continue; } } // the player defends: the turn waits for that battle
    const step = stepToward(state, army, target.hex); if (step && moveArmy(state, army.id, step).ok) result.moves++; else result.idle++;
  }
  return result;
}

/** Whether attacking this hex is judged worthwhile: this army's soldiers against the defending armies' (a settlement with no army in it is no obstacle). */
function favourable(state: OverworldState, army: Army, hex: Offset, minRatio: number): boolean {
  const def = defendersAt(state, army, hex); if (!def) return true;
  const foe = def.armies.reduce((n, a) => n + strengthOf(a), 0); return foe === 0 || strengthOf(army) >= foe * minRatio;
}

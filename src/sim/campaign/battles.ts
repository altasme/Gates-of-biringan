import { autoresolveField } from '../field/FieldAI';
import { rec, seenByPlayer } from './turnReport/recorder';
import { committedTroops, snapshotArmy, snapshotToPlayer, snapshotToPool, type ArmySnapshot } from '../field/campaignBridge';
import { FIELD_TEST } from '../field/defs';
import { SIEGE_TEST } from '../field/testBattles';
import type { BattleType, FieldSetup, FieldState } from '../field/types';
import { hash01 } from '../core/hash';
import { activeEffects } from './buildings';
import { activePortals, type Portal } from './corruption';
import { beginOccupation, reviewOccupation } from './occupation';
import { DIRECTIONS, toAxial, toOffset, hexKey, type Offset } from './hex';
import { updateExploration } from './fog';
import { atWar } from './diplomacy';
import { mayEnter, territoryFactionAt } from './diplomacyTerritory';
import { isEnemy, rebalanceMovement, reachable, armiesAt, moveCost } from './armies';
import { ASWANG, mapDims } from './gameSetup';
import type { Army, OverworldState } from './state';
import { inBounds } from './world';

/**
 * Overworld to battle: when opposing armies meet (or an army attacks an enemy settlement), a battle is started from the campaign armies with the
 * existing battle engine, and its result is written back to those armies exactly once. All of it is pure and deterministic; the scene only
 * launches the battle and hands back the finished field.
 * Approved write-back (director): squads with no survivors are removed and surviving squads keep their identity; survivors return to their own
 * squads and never exceed the committed composition; an army with no soldiers left is removed; a surviving army that loses retreats to ONE adjacent
 * friendly-controlled hex (never the nearest settlement, never several hexes), and if there is none it stays where it is, exposed, with no extra
 * losses; no automatic healing or replenishment.
 * Interpretations to confirm: 'friendly-controlled' = a hex with a friendly settlement or friendly army and no enemy army (there is no wider territory
 * yet); the defender's losses by unit type are applied to its squads in ascending squad id; the army that attacks enters the battle hex and stays there
 * after a win; a battle the autoresolve cannot finish in its time cap changes nothing.
 */
export interface BattleRequest {
  id: string; type: BattleType; hex: Offset; round: number;
  attackerArmyId: string; attackerFaction: string; defenderFaction: string; defenderArmyIds: string[];
  /** Where the attacking army stood before it entered the battle hex (optional: older saves lack it). A pre-battle withdrawal moves away from it. */
  attackerFrom?: Offset;
  /** The committed armies, frozen at initiation (the defender's squads are those of all its armies on the hex). */
  attacker: ArmySnapshot; defender: ArmySnapshot;
  /** Which side the battle engine's player (the side with commands and deployment) is: the attacker, or the defender in a Siege Defense. */
  playerSide: 'attacker' | 'defender';
  settlementId?: string; portalId?: string;
}
export interface BattleLog { id: string; round: number; hex: Offset; winner: 'attacker' | 'defender'; attackerFaction: string; defenderFaction: string; /** What it cost (optional: older saves lack it). */ attackerLost?: number; defenderLost?: number; mode?: 'fought' | 'simulated' | 'auto'; destroyed?: number; retreated?: number }

const ADJACENT = (state: OverworldState, h: Offset): Offset[] => { const a = toAxial(h), d = mapDims(state.setup.mapSize); return DIRECTIONS.map((x) => toOffset({ q: a.q + x.q, r: a.r + x.r })).filter((n) => inBounds(d, n)); };
const settlementAt = (state: OverworldState, h: Offset) => Object.values(state.settlements).find((s) => s.col === h.col && s.row === h.row);

/** A hex is friendly-controlled by a faction when it holds that faction's settlement or army and no enemy army. */
export function friendlyControlled(state: OverworldState, faction: string, h: Offset): boolean {
  const here = armiesAt(state, h); if (here.some((a) => a.faction !== faction)) return false;
  const s = settlementAt(state, h); return here.some((a) => a.faction === faction) || s?.faction === faction;
}
/** The one hex a losing army retreats to: the first adjacent friendly-controlled hex (lowest index), or undefined if there is none. */
export function retreatHex(state: OverworldState, faction: string, from: Offset): Offset | undefined {
  const d = mapDims(state.setup.mapSize);
  return ADJACENT(state, from).filter((n) => friendlyControlled(state, faction, n)).sort((a, b) => a.row * d.cols + a.col - (b.row * d.cols + b.col))[0];
}

/** What stands against an attacker on a hex: enemy armies (of one faction), an enemy settlement, an Aswang Portal. Undefined if nothing hostile is there. */
export function defendersAt(state: OverworldState, attacker: Army, hex: Offset): { faction: string; armies: Army[]; settlementId?: string; portalId?: string } | undefined {
  const enemies = armiesAt(state, hex).filter((a) => isEnemy(state, attacker, a)), s = settlementAt(state, hex), portal = attacker.faction === ASWANG ? undefined : activePortals(state).find((p) => p.col === hex.col && p.row === hex.row); // an Aswang army never attacks its own Portal (it used to, and destroyed it)
  const hostileSettlement = s && atWar(state, attacker.faction, s.faction) ? s : undefined, faction = enemies[0]?.faction ?? hostileSettlement?.faction ?? (portal ? ASWANG : undefined);
  if (!faction) return undefined;
  return { faction, armies: enemies.filter((a) => a.faction === faction), settlementId: hostileSettlement?.faction === faction ? hostileSettlement.id : undefined, portalId: portal && faction === ASWANG ? portal.id : undefined };
}

/** Hexes an army could attack this turn: a hostile hex next to one it can reach (or stand on), with a step left to enter it. */
export function attackTargets(state: OverworldState, army: Army): Offset[] {
  if (state.pendingBattle || army.remainingMovement < 1) return [];
  const reach = reachable(state, army, army.remainingMovement - 1), starts = [{ hex: { col: army.col, row: army.row }, steps: 0 }, ...reach.values()], seen = new Map<string, Offset>();
  for (const st of starts) for (const n of ADJACENT(state, st.hex)) if (!seen.has(hexKey(n)) && !(n.col === army.col && n.row === army.row) && st.steps + moveCost(state, army.faction, n) <= army.remainingMovement && mayEnter(state, army.faction, n) && defendersAt(state, army, n)) seen.set(hexKey(n), n); // entering the battle hex costs its terrain (water is never entered)
  const d = mapDims(state.setup.mapSize); return [...seen.values()].sort((a, b) => a.row * d.cols + a.col - (b.row * d.cols + b.col));
}

export function battleIdFor(state: OverworldState, armyId: string, hex: Offset): string { return `battle-r${state.turn}-${armyId}-${hex.col}x${hex.row}`; }

/**
 * Attack a hostile hex: the army walks the shortest free path to a hex next to it, enters the battle hex (one step each, within its remaining
 * movement) and the battle is recorded as pending on the state. Refused with a reason if it cannot (not in reach, nothing hostile, another battle
 * pending, the same encounter already fought this round). Nothing changes when refused.
 */
/** Everything `startBattle` checks, with NOTHING changed: the validated encounter as a request (attackers and defenders, battle type, frozen snapshots), or the reasons it cannot happen. The preview of the pre-battle briefing is built from it. */
export function planBattle(state: OverworldState, armyId: string, hex: Offset): { ok: true; request: BattleRequest } | { ok: false; reasons: string[] } {  const a = state.armies[armyId]; if (!a) return { ok: false, reasons: ['No such army.'] };
  if (state.pendingBattle) return { ok: false, reasons: ['A battle is already waiting to be resolved.'] };
  const id = battleIdFor(state, armyId, hex); if (state.resolvedBattles?.includes(id)) return { ok: false, reasons: ['That encounter was already fought this round.'] };
  const def = defendersAt(state, a, hex); if (!def) return { ok: false, reasons: ['Nothing hostile is on that hex.'] };
  if (!mayEnter(state, a.faction, hex)) return { ok: false, reasons: [`That hex is inside ${territoryFactionAt(state, hex)} territory and you have no permission to enter it.`] };
  if (!attackTargets(state, a).some((t) => t.col === hex.col && t.row === hex.row)) return { ok: false, reasons: ['That hex is out of reach this turn.'] };
  // the defender: every squad of its armies on the hex, frozen
  const defSnapshot: ArmySnapshot = Object.freeze({ armyId: def.armies[0]?.id ?? `garrison-${hex.col}x${hex.row}`, faction: def.faction, squads: Object.freeze(def.armies.flatMap((x) => snapshotArmy(x).squads)) });
  const playerDefends = def.faction === state.setup.playerFaction && a.faction !== state.setup.playerFaction; // the player's side is attacked: the player fights it (BV-70)
  const humanDefends = playerDefends && !!def.settlementId;
  const type: BattleType = def.settlementId || def.portalId ? (humanDefends ? 'SIEGE_DEFENSE' : 'SIEGE_ATTACK') : 'FIELD_BATTLE';
  const request: BattleRequest = { id, type, hex: { col: hex.col, row: hex.row }, round: state.turn, attackerArmyId: a.id, attackerFrom: { col: a.col, row: a.row }, attackerFaction: a.faction, defenderFaction: def.faction, defenderArmyIds: def.armies.map((x) => x.id), attacker: snapshotArmy(a), defender: defSnapshot, playerSide: type === 'SIEGE_DEFENSE' || playerDefends ? 'defender' : 'attacker', ...(def.settlementId ? { settlementId: def.settlementId } : {}), ...(def.portalId ? { portalId: def.portalId } : {}) };
  return { ok: true, request };
}


/** Commit a planned battle: the army enters the battle hex (its one movement action this turn) and the battle becomes pending. Call only with a request that `planBattle` just returned for the current state. */
export function commitRequest(state: OverworldState, request: BattleRequest): void {
  const a = state.armies[request.attackerArmyId]!;
  a.remainingMovement = 0; a.col = request.hex.col; a.row = request.hex.row; state.pendingBattle = request; updateExploration(state, [a.faction]);
}

export function startBattle(state: OverworldState, armyId: string, hex: Offset): { ok: true; request: BattleRequest } | { ok: false; reasons: string[] } {
  const p = planBattle(state, armyId, hex); if (!p.ok) return p;
  commitRequest(state, p.request); return p;
}

/** A Portal's full health (src/data/siegeTest.json) and its remaining health: damage from earlier assaults persists, and a destroyed Portal has none. */
export const portalMaxHp = (): number => SIEGE_TEST.portalHp;
export const portalHealth = (p: Portal): number => !p.active ? 0 : Math.max(1, Math.min(portalMaxHp(), Math.ceil(typeof p.hp === 'number' && Number.isFinite(p.hp) ? p.hp : portalMaxHp())));

/** The engine setup for a request: the player-side army as deployable squads, the other side as the exact committed pool with its leader and, in a siege attack, the Portal or base. */
export function battleSetupFor(state: OverworldState, request: BattleRequest): FieldSetup & { faction: string } {
  const base = structuredClone(FIELD_TEST), playerSnap = request.playerSide === 'attacker' ? request.attacker : request.defender, enemySnap = request.playerSide === 'attacker' ? request.defender : request.attacker;
  const enemyFaction = enemySnap.faction, aswang = enemyFaction === ASWANG, setup: FieldSetup & { faction: string } = {
    ...base, faction: playerSnap.faction, battle: { type: request.type, enemyFactionType: aswang ? 'ASWANG' : 'HUMAN' }, campaignBattleId: request.id,
    player: snapshotToPlayer(playerSnap, false), enemy: { ...base.enemy, pool: snapshotToPool(enemySnap), leader: { unit: aswang ? 'aswang_lord' : 'commander', x: base.enemy.leader?.x ?? 3540 } },
    ...(aswang ? {} : { enemyFaction }),
  };
  if (request.type === 'SIEGE_ATTACK') {
    if (aswang) { const portal = request.portalId ? (state.portals ?? []).find((x) => x.id === request.portalId) : undefined; setup.baseObjective = { kind: 'portal', hp: portal ? portalHealth(portal) : SIEGE_TEST.portalHp, maxHp: SIEGE_TEST.portalHp }; } // an assault starts with the Portal's REMAINING health
    else { const s = request.settlementId ? state.settlements[request.settlementId] : undefined, pct = s ? activeEffects(s).filter((e) => e.effect.type === 'defense').reduce((n, e) => n + (e.effect.baseHpBonusPct ?? 0), 0) : 0; setup.baseObjective = { kind: 'base', hp: Math.round(SIEGE_TEST.wallHp * (1 + pct / 100)) }; } // Fortifications raise the base's health (the approved SPEC 5.4 percentages)
  }
  if (request.type === 'SIEGE_DEFENSE' && aswang) setup.defense = { durationSecs: SIEGE_TEST.defenseSecs };
  return setup;
}

/** The soldiers of the engine-player deployment `group` that are still alive: on the field, walking out, or never deployed. */
const groupAlive = (f: FieldState, group: string): number => f.soldiers.filter((o) => o.side === 'player' && o.group === group).length + f.spawning.filter((j) => j.side === 'player' && j.group === group).reduce((n, j) => n + j.left, 0) + f.reserve.filter((r) => r.id === group).reduce((n, r) => n + r.troops, 0);
/** The other side's surviving troops by unit type (the leader is not a troop). */
function enemyAliveByUnit(f: FieldState): Record<string, number> {
  const out: Record<string, number> = {}; const add = (u: string, n: number): void => { if (n > 0) out[u] = (out[u] ?? 0) + n; };
  for (const o of f.soldiers) if (o.side === 'enemy' && o.id !== f.leaderId) add(o.defId, 1);
  for (const j of f.spawning) if (j.side === 'enemy') add(j.defId, j.left);
  for (const p of f.brood.pool) add(p.unit, p.left);
  return out;
}

function retreatAll(state: OverworldState, faction: string, armyIds: string[], from: Offset): string[] {
  const moved: string[] = [];
  for (const id of armyIds) { const a = state.armies[id]; if (!a || a.col !== from.col || a.row !== from.row) continue; const to = retreatHex(state, faction, from); if (to) { a.col = to.col; a.row = to.row; moved.push(id); } } // blocked: it stays, untouched
  return moved;
}
/** What a battle cost each side, for the report and the result screen. */
export interface BattleOutcome { /** The attacker left the battle (Withdraw): recorded as a defender's win. */ withdrew?: boolean; /** The Portal's health after a Siege Attack on it (written back so damage persists). */ portalHp?: number; attackerLost: number; defenderLost: number; destroyed: { faction: string; armyId: string }[]; mode: 'fought' | 'simulated' | 'auto' }

/**
 * Write a finished battle back to the campaign armies, exactly once. Returns what happened (applied false if it was already applied, belongs to no
 * pending battle, or the battle is not over). The committed snapshots in the request are never changed.
 */
export function applyBattleResult(state: OverworldState, request: BattleRequest, field: FieldState, mode: BattleOutcome['mode'] = 'fought'): { applied: boolean; reason?: string; winner?: 'attacker' | 'defender' } {
  if (state.resolvedBattles?.includes(request.id)) return { applied: false, reason: 'already applied' };
  if (!state.pendingBattle || state.pendingBattle.id !== request.id) return { applied: false, reason: 'no such pending battle' };
  const withdrew = field.phase === 'withdrawn'; if (withdrew && !(request.type === 'FIELD_BATTLE' && request.playerSide === 'attacker')) return { applied: false, reason: 'only the attacker of a field battle may withdraw' };
  if (field.phase !== 'victory' && field.phase !== 'defeat' && !withdrew) return { applied: false, reason: 'the battle is not over' };
  const playerWon = field.phase === 'victory', winner: 'attacker' | 'defender' = (request.playerSide === 'attacker') === playerWon ? 'attacker' : 'defender';
  const playerSnap = request.playerSide === 'attacker' ? request.attacker : request.defender, enemySnap = request.playerSide === 'attacker' ? request.defender : request.attacker;
  const playerArmyIds = request.playerSide === 'attacker' ? [request.attackerArmyId] : request.defenderArmyIds, enemyArmyIds = request.playerSide === 'attacker' ? request.defenderArmyIds : [request.attackerArmyId];
  // 1. the engine player's squads: exact survivors per squad (deployment p1, p2, ... in squad order)
  const playerSurvivors = new Map<string, number>(); playerSnap.squads.forEach((q, i) => playerSurvivors.set(q.squadId, Math.min(q.soldiers, groupAlive(field, `p${i + 1}`) + (field.withdrawal?.byGroup?.[`p${i + 1}`] ?? 0)))); // a withdrawal: the soldiers who got away, per squad (random losses were rolled by the engine)
  // 2. the other side: survivors by unit type, handed to its squads in ascending squad id, never above the committed number
  const left = enemyAliveByUnit(field), enemySurvivors = new Map<string, number>();
  for (const q of [...enemySnap.squads].sort((a, b) => (a.squadId < b.squadId ? -1 : 1))) { const give = Math.min(q.soldiers, left[q.unitId] ?? 0); left[q.unitId] = (left[q.unitId] ?? 0) - give; enemySurvivors.set(q.squadId, give); }
  const write = (ids: string[], survivors: Map<string, number>): void => {
    for (const id of ids) { const a = state.armies[id]; if (!a) continue; a.squads = a.squads.filter((q) => { if (!survivors.has(q.id)) return true; const n = survivors.get(q.id)!; if (n <= 0) return false; q.soldiers = Math.min(q.soldiers, n); return true; }); if (a.squads.length === 0) delete state.armies[id]; else rebalanceMovement(a); }
  };
  write(playerArmyIds, playerSurvivors); write(enemyArmyIds, enemySurvivors);
  const sum = (m: Map<string, number>): number => [...m.values()].reduce((n, x) => n + x, 0), lost = (snap: ArmySnapshot, m: Map<string, number>): number => committedTroops(snap) - sum(m);
  const attackerSide = request.playerSide === 'attacker', aLost = attackerSide ? lost(playerSnap, playerSurvivors) : lost(enemySnap, enemySurvivors), dLost = attackerSide ? lost(enemySnap, enemySurvivors) : lost(playerSnap, playerSurvivors);
  const gone = (ids: string[], faction: string) => ids.filter((id) => !state.armies[id]).map((armyId) => ({ faction, armyId }));
  finishBattle(state, request, winner, { ...(withdrew ? { withdrew: true } : {}), ...(field.baseObjective?.kind === 'portal' ? { portalHp: field.baseObjective.hp } : {}), attackerLost: aLost, defenderLost: dLost, destroyed: [...gone([request.attackerArmyId], request.attackerFaction), ...gone(request.defenderArmyIds, request.defenderFaction)], mode }); return { applied: true, winner };
}

/** The shared end of every battle: the loser's surviving armies retreat, a destroyed Portal stops, the battle is recorded as resolved exactly once. */
function finishBattle(state: OverworldState, request: BattleRequest, winner: 'attacker' | 'defender', outcome: BattleOutcome): void {
  // 3. the loser's surviving armies retreat one hex, if they can
  const loserIsAttacker = winner === 'defender', loserFaction = loserIsAttacker ? request.attackerFaction : request.defenderFaction, loserIds = loserIsAttacker ? [request.attackerArmyId] : request.defenderArmyIds;
  const retreated = retreatAll(state, loserFaction, loserIds, request.hex).map((armyId) => ({ faction: loserFaction, armyId }));
  if (request.settlementId && winner === 'attacker') beginOccupation(state, request.settlementId, request.attackerFaction); // a won siege: the occupation begins (three turns to hold)
  reviewOccupation(state, request.hex); // an occupier driven off its hex loses the occupation at once
  if (request.portalId && winner === 'attacker' && request.attackerFaction !== ASWANG) { const portal = (state.portals ?? []).find((p) => p.id === request.portalId); if (portal) { portal.active = false; portal.hp = 0; rec(state, { t: 'portalDestroyed', portal: portal.id, hex: { col: portal.col, row: portal.row }, by: request.attackerFaction, seen: seenByPlayer(state, request.hex, request.attackerFaction) }); } } // a destroyed Portal stops generating and spreading
  else if (request.portalId && request.attackerFaction !== ASWANG && outcome.portalHp !== undefined) { const portal = (state.portals ?? []).find((p) => p.id === request.portalId); if (portal?.active) portal.hp = Math.max(1, Math.min(portalMaxHp(), Math.ceil(outcome.portalHp))); } // a failed assault leaves the Portal worn down: its remaining health persists (player and AI attackers alike)
  rec(state, { t: 'battle', id: request.id, hex: request.hex, battleType: request.type, attackerFaction: request.attackerFaction, defenderFaction: request.defenderFaction, winner, mode: outcome.mode, ...(outcome.withdrew ? { withdrew: true } : {}), attackerLost: outcome.attackerLost, defenderLost: outcome.defenderLost, destroyed: outcome.destroyed, retreated, settlement: request.settlementId, portal: request.portalId, seen: seenByPlayer(state, request.hex) || request.attackerFaction === state.setup.playerFaction || request.defenderFaction === state.setup.playerFaction });
  (state.resolvedBattles ??= []).push(request.id); delete state.pendingBattle; state.lastBattle = { id: request.id, round: request.round, hex: request.hex, winner, attackerFaction: request.attackerFaction, defenderFaction: request.defenderFaction, attackerLost: outcome.attackerLost, defenderLost: outcome.defenderLost, mode: outcome.mode, destroyed: outcome.destroyed.length, retreated: retreated.length };
}

/** Resolve a battle without anyone playing it (computer-controlled battles): the engine runs headless with its battle AI, seeded from the battle id, then the result is written back. A battle the headless run cannot finish changes nothing and is cleared (flagged, rare). */
export function autoResolveBattle(state: OverworldState, request: BattleRequest, mode: BattleOutcome['mode'] = 'auto'): { applied: boolean; winner?: 'attacker' | 'defender' } {
  if (request.defender.squads.length === 0 || request.attacker.squads.length === 0) { // nobody to fight: the side with troops wins without the engine (an undefended settlement falls to its attacker)
    if (state.pendingBattle?.id !== request.id || state.resolvedBattles?.includes(request.id)) return { applied: false };
    const winner = request.defender.squads.length === 0 ? 'attacker' : 'defender'; finishBattle(state, request, winner, { attackerLost: 0, defenderLost: 0, destroyed: [], mode: 'auto' }); return { applied: true, winner };
  }
  const seed = Math.floor(hash01(request.id) * 1e9) + 1, { state: field } = autoresolveField(battleSetupFor(state, request), seed);
  const r = applyBattleResult(state, request, field, mode);
  if (!r.applied && state.pendingBattle?.id === request.id) { (state.resolvedBattles ??= []).push(request.id); delete state.pendingBattle; }
  return { applied: r.applied, winner: r.winner };
}

/**
 * Attack and resolve at once (an AI attack): the one entry point the AI uses. When the PLAYER's side is attacked, the battle is NOT resolved: it stays pending
 * (`pending: true`) so the player can fight the defence with the existing battle engine, and its result is written back by the same rules afterwards.
 * Battles between AI factions, and the Aswang against an AI faction, are resolved automatically.
 */
export function attackAndResolve(state: OverworldState, armyId: string, hex: Offset): { ok: boolean; reasons: string[]; winner?: 'attacker' | 'defender'; pending?: boolean } {
  const s = startBattle(state, armyId, hex); if (!s.ok) return s;
  if (s.request.defenderFaction === state.setup.playerFaction && s.request.attackerFaction !== state.setup.playerFaction && s.request.defender.squads.length > 0) return { ok: true, reasons: [], pending: true }; // a defence with no squads to command cannot be fought: it is resolved automatically
  const r = autoResolveBattle(state, s.request); return { ok: true, reasons: [], winner: r.winner };
}


/** A saved pending battle must still refer to its armies (empty = valid). */
export function validateBattles(state: OverworldState): string[] {
  const p = state.pendingBattle; if (!p) return [];
  const out: string[] = []; if (!state.armies[p.attackerArmyId] && p.playerSide === 'attacker') out.push('pending battle: its attacking army is gone');
  if (state.resolvedBattles?.includes(p.id)) out.push('pending battle was already resolved'); return out;
}

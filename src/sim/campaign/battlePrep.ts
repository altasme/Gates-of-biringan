import { FACTIONS, getDef } from '../battle/defs';
import { hash01 } from '../core/hash';
import { autoresolveField } from '../field/FieldAI';
import { activeEffects } from './buildings';
import { armiesAt, isWater } from './armies';
import { autoResolveBattle, battleSetupFor, commitRequest, planBattle, type BattleRequest } from './battles';
import { mapDims, ASWANG } from './gameSetup';
import { fogActive, fogAt, updateExploration } from './fog';
import { hexKey, DIRECTIONS, toAxial, toOffset, type Offset } from './hex';
import { terrainOfHex } from './territory';
import { rec } from './turnReport/recorder';
import type { OverworldState } from './state';
import { MAP, hexDistance, inBounds } from './world';
import type { ArmySnapshot } from '../field/campaignBridge';

/**
 * Pre-battle preparation (Total War style). A battle is no longer committed the moment it is chosen: `createBattlePreview` validates the encounter and builds
 * the briefing without changing anything (cancelling costs nothing); `commitBattle` revalidates against the CURRENT state, rejects a stale preview and only then
 * moves the army and makes the battle pending, exactly once. A defence the AI starts is already committed (the AI uses `startBattle`); it is briefed from the
 * pending battle with `briefingForPending`. All pure and deterministic.
 */
export type Outlook = 'Very likely victory' | 'Likely victory' | 'Evenly matched' | 'Unfavorable' | 'Very unlikely victory';
export interface SideInfo { faction: string; factionName: string; soldiers: number; squads: number; squadList: { unitName: string; classLabel: string; soldiers: number; maxSoldiers: number }[]; composition: { unitName: string; classLabel: string; squads: number; soldiers: number }[]; leader?: string }
export interface Estimate { outlook: Outlook; wins: number; runs: number; /** Honest scope of the estimate. */ basis: string }
export interface BattleBriefing {
  battleId: string; battleType: BattleRequest['type']; title: string; role: 'attacker' | 'defender'; committed: boolean;
  attacker: SideInfo; defender: SideInfo; you: 'attacker' | 'defender';
  location: { col: number; row: number; terrain: string; elevation: number; settlement?: string; portal?: boolean };
  objective: { yours: string; enemy: string; wallHp?: number; portalHp?: number; defenceSeconds?: number };
  battlefield: { terrain: string; elevation: number; modifiers: string[]; defences: string[] };
  estimate?: Estimate;
  retreat: { available: boolean; reason?: string; options: Offset[] };
}
export type PreviewResult = { ok: true; preview: { id: string; revision: string; request: BattleRequest; briefing: BattleBriefing } } | { ok: false; reasons: string[] };
export type CommitResult = { ok: true; request: BattleRequest } | { ok: false; reasons: string[]; stale?: boolean };

const fname = (f: string): string => FACTIONS[f]?.name ?? (f === ASWANG ? 'The Aswang' : f);
const djb = (s: string): string => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };

/** A fingerprint of everything the encounter depends on: the round, both sides' positions and squads, and the hex's settlement and Portal. Any change makes the preview stale. */
export function previewRevision(state: OverworldState, request: BattleRequest): string {
  const att = state.armies[request.attackerArmyId], sides = (s: ArmySnapshot): string => `${s.armyId}:${s.squads.map((q) => `${q.squadId}/${q.unitId}/${q.soldiers}`).join(',')}`;
  const hexS = Object.values(state.settlements).find((s) => s.col === request.hex.col && s.row === request.hex.row);
  return djb([state.turn, request.id, att ? `${att.col},${att.row},${att.remainingMovement}` : 'x', sides(request.attacker), sides(request.defender), request.defenderArmyIds.join('+'), hexS ? `${hexS.id}:${hexS.faction}` : '-', (state.portals ?? []).filter((p) => p.active && p.col === request.hex.col && p.row === request.hex.row).length, state.pendingBattle ? 'p' : '-'].join('|'));
}
const idOf = (armyId: string, hex: Offset, rev: string): string => `bp1:${armyId}:${hex.col}x${hex.row}:${rev}`;
const parseId = (id: string): { armyId: string; hex: Offset; rev: string } | undefined => { const m = /^bp1:([^:]+):(\d+)x(\d+):([0-9a-z]+)$/.exec(id); return m ? { armyId: m[1]!, hex: { col: Number(m[2]), row: Number(m[3]) }, rev: m[4]! } : undefined; };

function sideInfo(snap: ArmySnapshot, leader?: string): SideInfo {
  const sq = snap.squads.map((q) => { const d = getDef(q.unitId); return { unitName: d.name, classLabel: d.classLabel, soldiers: q.soldiers, maxSoldiers: d.troops }; });
  const comp = new Map<string, { unitName: string; classLabel: string; squads: number; soldiers: number }>();
  for (const q of sq) { const c = comp.get(q.unitName) ?? { unitName: q.unitName, classLabel: q.classLabel, squads: 0, soldiers: 0 }; c.squads++; c.soldiers += q.soldiers; comp.set(q.unitName, c); }
  return { faction: snap.faction, factionName: fname(snap.faction), soldiers: sq.reduce((n, q) => n + q.soldiers, 0), squads: sq.length, squadList: sq, composition: [...comp.values()], ...(leader ? { leader } : {}) };
}

/** The player's side of a request: the side the player controls (the attacker when the player attacks, the defender when attacked). */
const playerRole = (state: OverworldState, r: BattleRequest): 'attacker' | 'defender' => (r.attackerFaction === state.setup.playerFaction ? 'attacker' : 'defender');

const OBJ = {
  humanField: 'Kill the enemy Commander and eliminate all enemy troops.', aswangField: 'Kill the Aswang Lord.',
  humanSiegeAttack: 'Destroy the Walls.', aswangSiegeAttack: 'Destroy the Portal.',
  humanSiegeDefense: 'Eliminate all the committed attacking troops.', aswangSiegeDefense: 'Survive until the timer expires with defending troops alive.',
};

/** Seeded simulations with the existing headless engine and its battle AI: the share of seeded runs the player's side wins. */
export const ESTIMATE_RUNS = 5;
export function estimateOutcome(state: OverworldState, request: BattleRequest, runs = ESTIMATE_RUNS): Estimate {
  const setup = battleSetupFor(state, request); let wins = 0;
  for (let i = 0; i < runs; i++) { const { state: f } = autoresolveField(structuredClone(setup), Math.floor(hash01(`${request.id}#est${i}`) * 1e9) + 1); if (f.phase === 'victory') wins++; }
  const p = wins / runs;
  return { outlook: p >= 0.9 ? 'Very likely victory' : p >= 0.65 ? 'Likely victory' : p >= 0.35 ? 'Evenly matched' : p >= 0.1 ? 'Unfavorable' : 'Very unlikely victory', wins, runs, basis: `${runs} seeded simulations with the battle AI in command (what SIMULATE would do). Playing the battle yourself can differ.` };
}

/** Hexes a pre-battle withdrawal can reach: up to two steps, each one strictly farther from where the attacker came from, never water, never a hex with an enemy army. */
export function withdrawalHexes(state: OverworldState, request: BattleRequest): Offset[] {
  const from = request.attackerFrom ?? request.hex, d = mapDims(state.setup.mapSize), me = state.setup.playerFaction, out = new Map<string, Offset>();
  const adj = (h: Offset): Offset[] => { const a = toAxial(h); return DIRECTIONS.map((x) => toOffset({ q: a.q + x.q, r: a.r + x.r })).filter((n) => inBounds(d, n)); };
  const free = (h: Offset): boolean => !isWater(state, h) && !armiesAt(state, h).some((a) => a.faction !== me) && !(h.col === request.hex.col && h.row === request.hex.row);
  let frontier: Offset[] = [request.hex];
  for (let step = 0; step < 2; step++) {
    const next: Offset[] = [];
    for (const h of frontier) for (const n of adj(h)) if (hexDistance(n, from) > hexDistance(h, from) && free(n) && !out.has(hexKey(n))) { out.set(hexKey(n), n); next.push(n); }
    frontier = next;
  }
  return [...out.values()].sort((a, b) => a.row * d.cols + a.col - (b.row * d.cols + b.col));
}
/** May the player withdraw from this engagement before the battle, and where to? */
export function retreatInfo(state: OverworldState, request: BattleRequest, committed: boolean): BattleBriefing['retreat'] {
  const role = playerRole(state, request);
  if (role === 'attacker') return { available: false, reason: committed ? (request.type === 'FIELD_BATTLE' && !request.settlementId && !request.portalId ? 'Your army is committed to this attack. Once the battle is under way you can WITHDRAW from it, at the cost of casualties.' : 'Your army is already committed to this attack.') : 'You have not committed your army yet: BACK TO MAP leaves it where it is, at no cost.', options: [] };
  if (request.settlementId || request.portalId) return { available: false, reason: 'Withdrawing from a besieged settlement would abandon it, and the consequences of that are not decided yet.', options: [] };
  if (!committed) return { available: false, reason: 'Nothing to withdraw from yet.', options: [] };
  const options = withdrawalHexes(state, request); return options.length ? { available: true, options } : { available: false, reason: 'There is no legal hex to withdraw to (water, enemy armies or the map edge).', options: [] };
}

/** The briefing for a request. `committed` is true when the battle is already pending (a defence). */
export function buildBriefing(state: OverworldState, request: BattleRequest, committed: boolean, withEstimate = true): BattleBriefing {
  const setup = battleSetupFor(state, request), role = playerRole(state, request), enemyHuman = (role === 'attacker' ? request.defenderFaction : request.attackerFaction) !== ASWANG;
  const d = mapDims(state.setup.mapSize), idx = request.hex.row * d.cols + request.hex.col, terrain = terrainOfHex(state, idx), tinfo = MAP.terrains[terrain];
  const settlement = request.settlementId ? state.settlements[request.settlementId] : undefined, enemyLeader = setup.enemy.leader?.unit === 'aswang_lord' ? 'Aswang Lord' : 'Commander';
  const objective: BattleBriefing['objective'] = { yours: '', enemy: '' };
  switch (request.type) {
    case 'FIELD_BATTLE': objective.yours = enemyHuman ? OBJ.humanField : OBJ.aswangField; objective.enemy = 'Destroy your army.'; break;
    case 'SIEGE_ATTACK': objective.yours = enemyHuman ? OBJ.humanSiegeAttack : OBJ.aswangSiegeAttack; objective.enemy = 'Hold the line until your army is destroyed.'; if (setup.baseObjective) { if (setup.baseObjective.kind === 'portal') objective.portalHp = setup.baseObjective.hp; else objective.wallHp = setup.baseObjective.hp; } break;
    case 'SIEGE_DEFENSE': objective.yours = enemyHuman ? OBJ.humanSiegeDefense : OBJ.aswangSiegeDefense; objective.enemy = 'Break through and take the settlement.'; if (setup.defense) objective.defenceSeconds = setup.defense.durationSecs; break;
  }
  const defences: string[] = [];
  if (settlement) {
    for (const e of activeEffects(settlement).filter((x) => x.effect.type === 'defense')) defences.push(`${e.effect.note ?? 'Defensive building'}${e.effect.baseHpBonusPct ? `: +${e.effect.baseHpBonusPct}% Wall health` : ''}`);
    if (objective.wallHp) defences.unshift(`Walls: ${objective.wallHp} HP (the existing base value plus the active defence bonuses)`);
    if (!defences.length) defences.push('No active fortification buildings.');
  }
  if (objective.portalHp) defences.unshift(`Portal: ${objective.portalHp} HP`);
  const modifiers = [`${tinfo?.name ?? terrain} (elevation ${tinfo?.elevation ?? '?'}). The battle engine fights on one fixed battlefield: no terrain, elevation or faction-terrain modifier changes combat, so none is shown.`];
  return {
    battleId: request.id, battleType: request.type, role, you: role, committed,
    title: `${request.type === 'FIELD_BATTLE' ? 'Field Battle' : request.type === 'SIEGE_ATTACK' ? 'Siege Attack' : 'Siege Defence'} - ${role === 'attacker' ? 'you attack' : 'you defend'}`,
    attacker: sideInfo(request.attacker, role === 'defender' ? enemyLeader : undefined), defender: sideInfo(request.defender, role === 'attacker' ? enemyLeader : undefined),
    location: { col: request.hex.col, row: request.hex.row, terrain: tinfo?.name ?? terrain, elevation: tinfo?.elevation ?? 0, ...(settlement ? { settlement: settlement.name } : {}), ...(request.portalId ? { portal: true } : {}) },
    objective, battlefield: { terrain: tinfo?.name ?? terrain, elevation: tinfo?.elevation ?? 0, modifiers, defences },
    ...(withEstimate ? { estimate: estimateOutcome(state, request) } : {}), retreat: retreatInfo(state, request, committed),
  };
}

/** Stage 1: validate and brief. Changes NOTHING in the state. Respects fog of war: the player can only brief an attack on a hex it can see. */
export function createBattlePreview(state: OverworldState, armyId: string, hex: Offset, withEstimate = true): PreviewResult {
  const a = state.armies[armyId]; if (a && a.faction === state.setup.playerFaction && fogActive(state) && fogAt(state, a.faction, hex) !== 'visible') return { ok: false, reasons: ['You cannot see that hex.'] };
  const p = planBattle(state, armyId, hex); if (!p.ok) return p;
  const revision = previewRevision(state, p.request);
  return { ok: true, preview: { id: idOf(armyId, hex, revision), revision, request: p.request, briefing: buildBriefing(state, p.request, false, withEstimate) } };
}
/** Stage 2: revalidate against the CURRENT state, refuse a stale or already-used preview, then commit the movement and make the battle pending, exactly once. */
export function commitBattle(state: OverworldState, previewId: string): CommitResult {
  const k = parseId(previewId); if (!k) return { ok: false, reasons: ['Not a battle preview.'] };
  const p = planBattle(state, k.armyId, k.hex);
  if (!p.ok) return { ok: false, reasons: [...p.reasons, 'The situation has changed: the preview is out of date.'], stale: true };
  if (previewRevision(state, p.request) !== k.rev) return { ok: false, reasons: ['The armies or the battlefield changed since the preview: it is out of date.'], stale: true };
  commitRequest(state, p.request); return { ok: true, request: p.request };
}
/** The briefing of the battle waiting to be fought (a defence the AI started, or a saved game left at the briefing). */
export const briefingForPending = (state: OverworldState, withEstimate = true): BattleBriefing | undefined => (state.pendingBattle ? buildBriefing(state, state.pendingBattle, true, withEstimate) : undefined);

/** SIMULATE: the existing headless engine with the same snapshots and rules as a played battle; the result is written back exactly once. */
export function simulateBattle(state: OverworldState, request: BattleRequest): { applied: boolean; winner?: 'attacker' | 'defender' } {
  if (!state.pendingBattle || state.pendingBattle.id !== request.id) return { applied: false };
  return autoResolveBattle(state, request, 'simulated');
}

/** RETREAT: the player's armies on a field battle's hex withdraw to a legal hex up to two steps back; no battle is fought, no casualties, no cost. Only for a committed field battle in which the player defends. */
export function withdrawBeforeBattle(state: OverworldState, to: Offset): { ok: boolean; reasons: string[] } {
  const r = state.pendingBattle; if (!r) return { ok: false, reasons: ['There is no battle waiting.'] };
  const info = retreatInfo(state, r, true); if (!info.available) return { ok: false, reasons: [info.reason ?? 'Withdrawal is not possible.'] };
  if (!info.options.some((h) => h.col === to.col && h.row === to.row)) return { ok: false, reasons: ['That hex is not a legal withdrawal.'] };
  const me = state.setup.playerFaction, ids = r.defenderArmyIds.filter((id) => state.armies[id]?.faction === me && state.armies[id]!.col === r.hex.col && state.armies[id]!.row === r.hex.row);
  if (!ids.length) return { ok: false, reasons: ['No army of yours is on that hex.'] };
  for (const id of ids) { const a = state.armies[id]!; a.col = to.col; a.row = to.row; }
  rec(state, { t: 'preRetreat', faction: me, armyIds: ids, from: { ...r.hex }, to: { col: to.col, row: to.row }, seen: true });
  (state.resolvedBattles ??= []).push(r.id); delete state.pendingBattle; updateExploration(state, [me]);
  return { ok: true, reasons: [] };
}

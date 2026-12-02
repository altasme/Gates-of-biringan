import campaignJson from '../../data/campaign.json';
import { getDef } from '../battle/defs';
import { balance } from '../../data/types';
import type { FieldSetup, FieldState } from '../field/types';
import { FIELD_TEST } from '../field/defs';
import type { Army, BattleRequest, CampaignState, HexDef, MoveResult } from './types';

export const CAMPAIGN_DATA = campaignJson as unknown as { faction: string; winHex: string; armyMovesPerTurn: number; startCohesion: number; hexes: HexDef[]; armies: { id: string; owner: 'player' | 'aswang'; hex: string; commander: boolean; units: Record<string, number> }[] };
const HEX = new Map(CAMPAIGN_DATA.hexes.map((h) => [h.id, h]));
export const hexDef = (id: string): HexDef => { const h = HEX.get(id); if (!h) throw new Error(`unknown hex ${id}`); return h; };

/** Axial coordinates of an odd-r offset hex (pointy-top). */
const axial = (h: HexDef): { q: number; r: number } => ({ q: h.col - (h.row - (h.row & 1)) / 2, r: h.row });
export const hexDistance = (a: HexDef, b: HexDef): number => { const p = axial(a), q = axial(b); return (Math.abs(p.q - q.q) + Math.abs(p.q + p.r - q.q - q.r) + Math.abs(p.r - q.r)) / 2; };
export const neighbours = (id: string): string[] => CAMPAIGN_DATA.hexes.filter((h) => h.id !== id && hexDistance(hexDef(id), h) === 1).map((h) => h.id);

export function createCampaign(seed = 1): CampaignState {
  return {
    v: 1, seed, turn: 1, phase: 'playing',
    hexes: Object.fromEntries(CAMPAIGN_DATA.hexes.map((h) => [h.id, { id: h.id, owner: h.owner, garrison: h.garrison ?? 0 }])),
    armies: CAMPAIGN_DATA.armies.map((a) => ({ id: a.id, owner: a.owner, hex: a.hex, units: { ...a.units }, commander: a.commander, cohesion: CAMPAIGN_DATA.startCohesion, moved: false })),
  };
}

export const armyOf = (s: CampaignState, id: string): Army | undefined => s.armies.find((a) => a.id === id);
export const soldiersIn = (a: Army): number => Object.values(a.units).reduce((n, c) => n + c, 0);
/** Where this army may move now: neighbouring hexes, once per turn. */
export function legalMoves(s: CampaignState, armyId: string): string[] {
  const a = armyOf(s, armyId);
  if (!a || a.owner !== 'player' || a.moved || s.phase !== 'playing') return [];
  return neighbours(a.hex);
}
const defended = (s: CampaignState, hexId: string): boolean => s.hexes[hexId]!.owner === 'aswang' && s.hexes[hexId]!.garrison > 0;

/** Move an army one hex. An empty hex is taken at once; a defended Aswang hex starts a battle (nothing changes until `applyBattleResult`). */
export function moveArmy(s: CampaignState, armyId: string, hexId: string): MoveResult {
  const a = armyOf(s, armyId);
  if (s.phase !== 'playing') return { kind: 'illegal', reason: 'the campaign is over' };
  if (!a) return { kind: 'illegal', reason: 'no such army' };
  if (a.moved) return { kind: 'illegal', reason: 'this army has already moved this turn' };
  if (!legalMoves(s, armyId).includes(hexId)) return { kind: 'illegal', reason: 'not a neighbouring hex' };
  if (defended(s, hexId)) return { kind: 'battle', request: { armyId, from: a.hex, target: hexId } };
  const h = s.hexes[hexId]!; const captured = h.owner !== 'player';
  h.owner = 'player'; h.garrison = 0; a.hex = hexId; a.moved = true;
  checkEnd(s);
  return { kind: 'moved', captured };
}

export function endTurn(s: CampaignState): void {
  if (s.phase !== 'playing') return;
  s.turn++;
  for (const a of s.armies) a.moved = false;
  checkEnd(s);
}

/** Won when the stronghold is the player's; lost when the player has no army left. */
function checkEnd(s: CampaignState): void {
  if (s.hexes[CAMPAIGN_DATA.winHex]!.owner === 'player') s.phase = 'won';
  else if (!s.armies.some((a) => a.owner === 'player')) s.phase = 'lost';
}

/**
 * The field battle for a request: the player's army (soldiers in groups of the roster number, a smaller last group for the remainder,
 * the commander when alive) against the garrison of the target hex (that many regiments of each Aswang unit), led by the Aswang Lord.
 */
export function battleSetup(s: CampaignState, req: BattleRequest): FieldSetup & { faction: string } {
  const army = armyOf(s, req.armyId); if (!army) throw new Error('no such army');
  const hex = s.hexes[req.target]!; const base = structuredClone(FIELD_TEST);
  const player: FieldSetup['player'] = [];
  if (army.commander) player.push({ unit: 'commander', available: 1, enabled: true });
  for (const [unit, count] of Object.entries(army.units)) {
    if (count <= 0) continue;
    const troops = getDef(unit).troops, full = Math.floor(count / troops), rest = count - full * troops;
    if (full > 0) player.push({ unit, available: full, enabled: true, troops });
    if (rest > 0) player.push({ unit, available: 1, enabled: true, troops: rest });
  }
  const pool = base.enemy.pool.map((p) => ({ unit: p.unit, regiments: hex.garrison }));
  return { ...base, faction: CAMPAIGN_DATA.faction, cohesion: army.cohesion, player, enemy: { ...base.enemy, pool } };
}

/** The soldiers of each unit type who survive a finished battle: alive on the field, still walking out, and never deployed. */
export function survivorsOf(f: FieldState): Record<string, number> {
  const out: Record<string, number> = {};
  const add = (id: string, n: number): void => { if (n > 0) out[id] = (out[id] ?? 0) + n; };
  for (const o of f.soldiers) if (o.side === 'player') add(o.defId, 1);
  for (const j of f.spawning) if (j.side === 'player') add(j.defId, j.left);
  for (const r of f.reserve) add(r.defId, r.troops);
  return out;
}

/**
 * Write a finished battle back (SPEC section 4.3): dead soldiers are gone from the army, cohesion changes (+10 win, -20 loss), and a victory
 * takes the hex. A defeat destroys the army. Anything else (a battle left unfinished) changes nothing.
 */
export function applyBattleResult(s: CampaignState, req: BattleRequest, f: FieldState): void {
  const army = armyOf(s, req.armyId); if (!army || (f.phase !== 'victory' && f.phase !== 'defeat')) return;
  const before = soldiersIn(army), alive = survivorsOf(f);
  const commanderAlive = army.commander && !f.commanderDied;
  const delta = f.phase === 'victory' ? balance.battle.cohesion.win : balance.battle.cohesion.loss;
  army.units = Object.fromEntries(Object.entries(alive).filter(([id]) => id !== 'commander'));
  army.commander = commanderAlive; army.cohesion = Math.max(0, Math.min(100, army.cohesion + delta)); army.moved = true;
  const lost = before - soldiersIn(army);
  s.lastBattle = { turn: s.turn, hex: req.target, result: f.phase, lost, cohesionDelta: delta };
  if (f.phase === 'victory') { const h = s.hexes[req.target]!; h.owner = 'player'; h.garrison = 0; army.hex = req.target; }
  else s.armies = s.armies.filter((a) => a.id !== army.id);
  checkEnd(s);
}

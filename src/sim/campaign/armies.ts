import { rec, seenByPlayer } from './turnReport/recorder';
import armiesJson from '../../data/armies.json';
import { FACTIONS, getDef, rosterOf } from '../battle/defs';
import { DIRECTIONS, hexKey, toAxial, toOffset, type Offset } from './hex';
import { MAP, inBounds, index, type TerrainId } from './world';
import { terrainGrid } from './terrainCache';
import { atWar } from './diplomacy';
import { forbiddenHexes, onArmyEntered } from './diplomacyTerritory';
import { isExplored, updateExploration } from './fog';
import type { Army, OverworldState, Settlement, Squad } from './state';

/**
 * Campaign armies (five factions; the Aswang use the same structures). Pure and deterministic. An army is squads of one unit type each;
 * movement allowance depends on the squad count; terrain costs apply (mountains +1 except Aswang and Highland Clans, water impassable); enemy armies block (encounters are a later phase).
 */
export const ARMY_RULES = armiesJson as unknown as { maxSquads: number; movement: { maxSquads: number; hexes: number }[]; terrain: { impassable: string[]; extraCost: Record<string, number>; mountainExempt: string[] }; start: { unitClass: string; squads: number } };
export const MAX_SQUADS = ARMY_RULES.maxSquads;
export interface Result { ok: boolean; reasons: string[] }
const fail = (...reasons: string[]): Result => ({ ok: false, reasons });
const OK: Result = { ok: true, reasons: [] };
const GRID = { cols: MAP.cols, rows: MAP.rows };

export const movementAllowanceFor = (squads: number): number => { for (const m of ARMY_RULES.movement) if (squads <= m.maxSquads) return m.hexes; return ARMY_RULES.movement[ARMY_RULES.movement.length - 1]!.hexes; };
export const maxSoldiers = (unitId: string): number => getDef(unitId).troops;
export const totalSoldiers = (a: Army): number => a.squads.reduce((n, s) => n + s.soldiers, 0);
/** What the overworld marker shows (BV-90): soldiers (the big number) and squads (the small one), so a squad of eight is never read as one soldier. */
export const armyMarkerLabel = (a: Army): { soldiers: number; squads: number } => ({ soldiers: totalSoldiers(a), squads: a.squads.length });
export const armiesList = (state: OverworldState): Army[] => Object.values(state.armies).sort((a, b) => (a.id < b.id ? -1 : 1));
export const armiesAt = (state: OverworldState, h: Offset): Army[] => armiesList(state).filter((a) => a.col === h.col && a.row === h.row);
/** Hostile when the two factions are at war (diplomacy.ts is the one source of truth; the Aswang are at war with every human, and a legacy campaign has every different pair at war). */
export const isEnemy = (state: OverworldState, a: Army, other: Army): boolean => atWar(state, a.faction, other.faction);

/** Create an army with its squads (full-strength unless soldiers are given). IDs come from the state's counters, so they are stable across saves. */
export function createArmy(state: OverworldState, faction: string, at: Offset, units: { unitId: string; soldiers?: number }[]): Army {
  const squads: Squad[] = units.map((u) => ({ id: `squad-${state.nextSquadId++}`, unitId: u.unitId, soldiers: u.soldiers ?? maxSoldiers(u.unitId) }));
  const allowance = movementAllowanceFor(squads.length);
  const a: Army = { id: `army-${state.nextArmyId++}`, faction, col: at.col, row: at.row, squads, movementAllowance: allowance, remainingMovement: allowance, refreshedTurn: state.turn };
  state.armies[a.id] = a; rec(state, { t: 'armyCreated', faction, armyId: a.id, hex: { col: at.col, row: at.row }, squads: squads.length, seen: seenByPlayer(state, at, faction) }); return a;
}
/** The approved start: 3 Infantry squads of the settlement's faction at full strength. Idempotent per state: does nothing if the faction already has an army. */
export function addStartingArmy(state: OverworldState, home: Settlement): Army | undefined {
  if (Object.values(state.armies).some((a) => a.faction === home.faction)) return undefined;
  const unit = rosterOf(home.faction).find((u) => u.classId === ARMY_RULES.start.unitClass); if (!unit) return undefined;
  return createArmy(state, home.faction, home, Array.from({ length: ARMY_RULES.start.squads }, () => ({ unitId: unit.id })));
}

/** Recalculate an army's allowance after its squads changed (a battle, a merge), keeping the movement already spent. */
export function rebalanceMovement(a: Army): void { recalc(a, a.movementAllowance - a.remainingMovement); }

/** Movement after a composition change: the movement already spent is kept, the allowance is recalculated, remaining is clamped. */
function recalc(a: Army, spent: number): void { a.movementAllowance = movementAllowanceFor(a.squads.length); a.remainingMovement = Math.max(0, Math.min(a.movementAllowance, a.movementAllowance - spent)); }
const spentOf = (a: Army): number => a.movementAllowance - a.remainingMovement;

/** Refresh movement at the start of ONE faction's turn. Other factions are untouched; a turn never refreshes twice. Does not touch day/night or anything else. */
export function refreshMovement(state: OverworldState, faction: string): void {
  for (const a of armiesList(state)) {
    if (a.faction !== faction || a.refreshedTurn === state.turn) continue;
    a.movementAllowance = movementAllowanceFor(a.squads.length); a.remainingMovement = a.movementAllowance; a.refreshedTurn = state.turn;
  }
}

/** Movement points needed to ENTER a hex: a flat 1 on a hex the faction has not explored; Infinity for water (impassable to everyone), 1 plus the terrain's extra cost otherwise (mountains +1 unless the faction is exempt). */
export function moveCost(state: OverworldState, faction: string, hex: Offset): number {
  const t = terrainGrid(state)[index(GRID, hex)] as TerrainId | undefined; if (!t) return Infinity;
  const rules = ARMY_RULES.terrain; if (rules.impassable.includes(t)) return Infinity;
  if (!isExplored(state, faction, hex)) return 1; // unexplored hexes never affect movement: a flat 1, terrain unknown to the mover (no extra cost leaks)
  return 1 + (rules.mountainExempt.includes(faction) ? 0 : rules.extraCost[t] ?? 0);
}
export const isWater = (state: OverworldState, hex: Offset): boolean => ARMY_RULES.terrain.impassable.includes(terrainGrid(state)[index(GRID, hex)] as string);

/** Cheapest-cost search over adjacent hexes (Dijkstra, deterministic: cost, then row, then column). Enemy-occupied hexes and water are never entered; `steps` is the movement cost to get there. */
export function reachable(state: OverworldState, a: Army, limit = a.remainingMovement): Map<string, { hex: Offset; steps: number; from?: string }> {
  const start = hexKey(a), seen = new Map<string, { hex: Offset; steps: number; from?: string }>([[start, { hex: { col: a.col, row: a.row }, steps: 0 }]]);
  const blocked = new Set(armiesList(state).filter((o) => isEnemy(state, a, o)).map((o) => hexKey(o))), done = new Set<string>();
  if (a.faction !== state.setup.playerFaction) for (const k of forbiddenHexes(state, a.faction, a)) blocked.add(k); // an AI faction never paths through foreign territory it has no permission for (no accidental wars); the player may, and bears the consequence
  const heap: { steps: number; row: number; col: number }[] = [{ steps: 0, row: a.row, col: a.col }]; // binary min-heap ordered by cost, then row, then column (deterministic)
  const less = (x: { steps: number; row: number; col: number }, y: { steps: number; row: number; col: number }): boolean => x.steps !== y.steps ? x.steps < y.steps : x.row !== y.row ? x.row < y.row : x.col < y.col;
  const push = (v: (typeof heap)[number]): void => { heap.push(v); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (!less(heap[i]!, heap[p]!)) break; [heap[i], heap[p]] = [heap[p]!, heap[i]!]; i = p; } };
  const pop = (): (typeof heap)[number] => { const top = heap[0]!, last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && less(heap[l]!, heap[m]!)) m = l; if (r < heap.length && less(heap[r]!, heap[m]!)) m = r; if (m === i) break; [heap[i], heap[m]] = [heap[m]!, heap[i]!]; i = m; } } return top; };
  while (heap.length) {
    const cur = pop(), curKey = hexKey(cur); if (done.has(curKey)) continue; done.add(curKey);
    const ax = toAxial(cur);
    for (const d of DIRECTIONS) {
      const n = toOffset({ q: ax.q + d.q, r: ax.r + d.r }), k = hexKey(n);
      if (!inBounds(GRID, n) || blocked.has(k) || done.has(k)) continue;
      const steps = cur.steps + moveCost(state, a.faction, n); if (steps > limit) continue; // water is Infinity: never entered
      const old = seen.get(k); if (!old || steps < old.steps) { seen.set(k, { hex: n, steps, from: curKey }); push({ steps, row: n.row, col: n.col }); }
    }
  }
  seen.delete(start); return seen;
}

/** The cheapest path (hexes after the start) to a destination, or why there is none. The preview range and the real move both use this. */
export function pathTo(state: OverworldState, a: Army, dest: Offset): { ok: true; path: Offset[]; cost: number } | { ok: false; reasons: string[] } {
  if (!inBounds(GRID, dest)) return { ok: false, reasons: ['That hex is outside the world.'] };
  if (dest.col === a.col && dest.row === a.row) return { ok: false, reasons: ['The army is already there.'] };
  if (armiesAt(state, dest).some((o) => isEnemy(state, a, o))) return { ok: false, reasons: ['An enemy army is there. Use an attack instead.'] };
  if (isWater(state, dest)) return { ok: false, reasons: ['Armies cannot enter water.'] };
  if (moveCost(state, a.faction, dest) > a.movementAllowance) return { ok: false, reasons: ['This army is too large to enter that terrain.'] };
  const all = reachable(state, a, a.remainingMovement), hit = all.get(hexKey(dest));
  if (!hit) {
    const far = reachable(state, a, 200).get(hexKey(dest));
    return { ok: false, reasons: [far ? `Too far: it costs ${far.steps} movement, ${a.remainingMovement} left.` : 'There is no land route there.'] };
  }
  const path: Offset[] = []; let cur: string | undefined = hexKey(dest);
  while (cur) { const e = all.get(cur); if (!e) break; path.unshift(e.hex); cur = e.from === hexKey(a) ? undefined : e.from; }
  return { ok: true, path, cost: hit.steps };
}

/** One movement action per faction turn: the army walks the cheapest path and its remaining movement drops to zero (no second command can add distance). */
export function moveArmy(state: OverworldState, armyId: string, dest: Offset): Result & { steps?: number } {
  const a = state.armies[armyId]; if (!a) return fail('No such army.');
  const p = pathTo(state, a, dest); if (!p.ok) return fail(...p.reasons);
  const from = { col: a.col, row: a.row }; a.col = dest.col; a.row = dest.row; a.remainingMovement = 0;
  { const sf = seenByPlayer(state, from, a.faction), st = seenByPlayer(state, dest, a.faction); if (a.faction !== state.setup.playerFaction && (sf || st)) rec(state, { t: 'moved', faction: a.faction, armyId: a.id, from, to: { col: dest.col, row: dest.row }, seenFrom: sf, seenTo: st }); }
  { let prev: Offset = from; for (const h of p.path) { if (onArmyEntered(state, a, h, prev)) break; prev = h; } } // diplomacy: the first hex of the route that is foreign territory without permission is an unjust declaration of war (later hexes are then at war)
  updateExploration(state, [a.faction]); return { ok: true, reasons: [], steps: p.path.length };
}

/** Merge: same faction, same hex, at most 10 squads together. The survivor keeps its id and every squad; the absorbed army disappears. */
export function canMerge(state: OverworldState, survivorId: string, absorbedId: string): Result {
  const a = state.armies[survivorId], b = state.armies[absorbedId];
  if (!a || !b || a.id === b.id) return fail('Pick two different armies.');
  const r: string[] = [];
  if (a.faction !== b.faction) r.push('Armies of different factions cannot merge.');
  if (a.col !== b.col || a.row !== b.row) r.push('The armies must be on the same hex.');
  if (a.squads.length + b.squads.length > MAX_SQUADS) r.push(`Too many squads: ${a.squads.length + b.squads.length} of ${MAX_SQUADS}.`);
  return r.length ? { ok: false, reasons: r } : OK;
}
export function mergeArmies(state: OverworldState, survivorId: string, absorbedId: string): Result {
  const can = canMerge(state, survivorId, absorbedId); if (!can.ok) return can;
  const a = state.armies[survivorId]!, b = state.armies[absorbedId]!;
  const spent = Math.max(spentOf(a), spentOf(b)); // the merged army is as tired as its more tired half (no refreshing by merging)
  a.squads.push(...b.squads); delete state.armies[b.id]; recalc(a, spent); return OK;
}

/** Transfer one complete squad between friendly armies on the same hex. Atomic; the source never becomes empty (the last squad is a merge). */
export function canTransfer(state: OverworldState, fromId: string, toId: string, squadId: string): Result {
  const a = state.armies[fromId], b = state.armies[toId];
  if (!a || !b || a.id === b.id) return fail('Pick two different armies.');
  const r: string[] = [];
  if (!a.squads.some((s) => s.id === squadId)) r.push('That squad is not in the source army.');
  if (a.faction !== b.faction) r.push('Armies of different factions cannot exchange squads.');
  if (a.col !== b.col || a.row !== b.row) r.push('The armies must be on the same hex.');
  if (b.squads.length + 1 > MAX_SQUADS) r.push(`The receiving army is full (${MAX_SQUADS} squads).`);
  return r.length ? { ok: false, reasons: r } : OK;
}
/** Moving the last squad removes the now-empty source army (the brief's rule), so the transfer then equals a merge of one squad. */
export function transferSquad(state: OverworldState, fromId: string, toId: string, squadId: string): Result {
  const can = canTransfer(state, fromId, toId, squadId); if (!can.ok) return can;
  const a = state.armies[fromId]!, b = state.armies[toId]!, sa = spentOf(a), sb = spentOf(b);
  const i = a.squads.findIndex((s) => s.id === squadId), [sq] = a.squads.splice(i, 1);
  b.squads.push(sq!); recalc(b, sb);
  if (a.squads.length === 0) delete state.armies[a.id]; else recalc(a, sa);
  return OK;
}

/** Why an army cannot merge or transfer with anyone (for the interface). */
export function friendsHere(state: OverworldState, a: Army): Army[] { return armiesAt(state, a).filter((o) => o.id !== a.id && o.faction === a.faction); }

/** Full consistency check of the army data (used when loading a save and by the tests). Empty list = valid. */
export function validateArmies(state: OverworldState): string[] {
  const issues: string[] = [], armyIds = new Set<string>(), squadIds = new Set<string>();
  if (!state.armies || typeof state.armies !== 'object') return ['armies missing'];
  for (const [key, a] of Object.entries(state.armies)) {
    if (a.id !== key) issues.push(`army key ${key} != id ${a.id}`);
    if (armyIds.has(a.id)) issues.push(`duplicate army ${a.id}`); armyIds.add(a.id);
    if (!(a.faction in FACTIONS)) issues.push(`${a.id}: unknown faction ${a.faction}`);
    if (!Number.isInteger(a.col) || !Number.isInteger(a.row) || !inBounds(GRID, a)) issues.push(`${a.id}: off the map`);
    if (!Array.isArray(a.squads) || a.squads.length < 1 || a.squads.length > MAX_SQUADS) issues.push(`${a.id}: ${a.squads?.length} squads`);
    else {
      for (const s of a.squads) {
        if (squadIds.has(s.id)) issues.push(`duplicate squad ${s.id}`); squadIds.add(s.id);
        let def; try { def = getDef(s.unitId); } catch { issues.push(`${s.id}: unknown unit ${s.unitId}`); continue; }
        if (def.faction !== a.faction) issues.push(`${s.id}: ${s.unitId} does not belong to ${a.faction}`);
        if (!Number.isInteger(s.soldiers) || s.soldiers < 1 || s.soldiers > def.troops) issues.push(`${s.id}: ${s.soldiers} soldiers (1..${def.troops})`);
      }
      if (a.movementAllowance !== movementAllowanceFor(a.squads.length)) issues.push(`${a.id}: allowance ${a.movementAllowance}`);
    }
    if (!Number.isInteger(a.remainingMovement) || a.remainingMovement < 0 || a.remainingMovement > a.movementAllowance) issues.push(`${a.id}: remaining movement ${a.remainingMovement}`);
  }
  return issues;
}

/** The world's army layer, derived from the armies (hex index to army ids). */
export function armyLayer(state: OverworldState, cols: number): Record<number, string[]> {
  const out: Record<number, string[]> = {};
  for (const a of armiesList(state)) (out[a.row * cols + a.col] ??= []).push(a.id);
  return out;
}

/** Army composition for display: squads grouped by unit type (first appearance order). Squad ids and identities stay in the army; nothing is merged. */
export interface UnitGroup { unitId: string; name: string; classLabel: string; squads: number; soldiers: number; maxSoldiers: number }
export function compositionOf(a: Army): UnitGroup[] {
  const out: UnitGroup[] = [];
  for (const q of a.squads) {
    const d = getDef(q.unitId); let g = out.find((x) => x.unitId === q.unitId);
    if (!g) { g = { unitId: q.unitId, name: d.name, classLabel: d.classLabel, squads: 0, soldiers: 0, maxSoldiers: 0 }; out.push(g); }
    g.squads++; g.soldiers += q.soldiers; g.maxSoldiers += d.troops;
  }
  return out;
}

/** The Army Panel's text: name, location and movement, the composition grouped by unit type (no squad ids), then the summary. */
export function armyCardLines(a: Army, inspectOnly = false): string[] {
  const lines = [`${FACTIONS[a.faction]?.name ?? a.faction} - Army ${a.id.replace('army-', '')}`, `Hex (${a.col}, ${a.row})    Movement ${a.remainingMovement}/${a.movementAllowance}${inspectOnly ? '    (not yours: inspect only)' : ''}`, '', 'Army composition'];
  for (const g of compositionOf(a)) lines.push(`  ${g.name} (${g.classLabel}):  ${g.squads} ${g.squads === 1 ? 'squad' : 'squads'},  ${g.soldiers} / ${g.maxSoldiers} soldiers`);
  lines.push('', `Army summary: ${a.squads.length} / ${MAX_SQUADS} squads    ${totalSoldiers(a)} soldiers`);
  return lines;
}

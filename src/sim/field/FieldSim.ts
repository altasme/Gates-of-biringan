import { balance } from '../../data/types';
import { getDef } from '../battle/defs';
import { getRegimentDef } from './defs';
import { formationSize, formationSlots, slotWorld } from './formation';
import type { FieldSetup, FieldSide, FieldState, RegOrder, Regiment } from './types';

const F = balance.field;
const C = balance.battle.command;
export const FIELD_STEP = 1 / balance.battle.stepHz;
export const forwardAngle = (side: FieldSide): number => (side === 'player' ? 0 : Math.PI);
export const bandY = (band: number): number => (F.depth * (band + 0.5)) / F.bands;

/** Half-extent of a regiment along the combat axis (ranks) and across it (frontage). */
export function regimentFootprint(r: Regiment): { halfX: number; halfY: number } {
  const d = getRegimentDef(r.defId);
  const s = formationSize(r.soldiers.length, d.frontage, d.spacing);
  return { halfX: s.halfDepth, halfY: s.halfWidth };
}

function makeRegiment(id: string, defId: string, side: FieldSide, x: number, band: number, soldiers?: number): Regiment {
  const def = getRegimentDef(defId);
  const count = soldiers ?? def.maxSoldiers;
  const y = bandY(band);
  const reg: Regiment = { id, defId, side, x, px: x, band, y, facing: forwardAngle(side), order: side === 'enemy' ? 'advance' : 'hold', soldiers: [] };
  const size = formationSize(count, def.frontage, def.spacing);
  formationSlots(count, def.frontage, def.spacing).forEach((slot, i) => {
    const p = slotWorld(x, y, reg.facing, slot, size.ranks, def.spacing);
    reg.soldiers.push({ id: `${id}s${i + 1}`, x: p.x, y: p.y, px: p.x, py: p.y, moving: false });
  });
  return reg;
}

export function createField(setup: FieldSetup): FieldState {
  const s: FieldState = { time: 0, tick: 0, width: F.width, depth: F.depth, command: C.start, reserve: [], regiments: [], deployCount: 0 };
  setup.army.forEach((defId, i) => s.reserve.push({ id: `p${i + 1}`, defId }));
  setup.enemy.forEach((e, i) => s.regiments.push(makeRegiment(`e${i + 1}`, e.unit, 'enemy', e.x, i % F.bands, e.soldiers)));
  return s;
}

export const findRegiment = (s: FieldState, id: string): Regiment | undefined => s.regiments.find((r) => r.id === id);
export const onFieldSoldiers = (s: FieldState): number => s.regiments.reduce((n, r) => n + r.soldiers.length, 0);

export type DeployResult = 'ok' | 'no-command' | 'no-reserve' | 'blocked';

function plan(s: FieldState, defId: string): { result: DeployResult; band?: number; index?: number; cost?: number } {
  const index = s.reserve.findIndex((r) => r.defId === defId);
  if (index < 0) return { result: 'no-reserve' };
  const def = getRegimentDef(defId);
  const cost = getDef(defId).deployCost;
  if (s.command < cost) return { result: 'no-command' };
  const half = formationSize(def.maxSoldiers, def.frontage, def.spacing).halfDepth;
  const free = (band: number) => !s.regiments.some((o) => o.side === 'player' && o.band === band && Math.abs(o.x - F.playerSpawnX) < regimentFootprint(o).halfX + half + F.regimentGap);
  const first = s.deployCount % F.bands;
  const band = free(first) ? first : [...Array(F.bands).keys()].find(free);
  return band === undefined ? { result: 'blocked' } : { result: 'ok', band, index, cost };
}

/** What deploying this regiment would do right now, without doing it (for greying out buttons). */
export const canDeploy = (s: FieldState, defId: string): DeployResult => plan(s, defId).result;

/** Deploy the next reserve regiment of this type at the player's LEFT spawn. Costs Command, never Gold (SPEC §4.2). */
export function deployRegiment(s: FieldState, defId: string): DeployResult {
  const p = plan(s, defId);
  if (p.result !== 'ok' || p.band === undefined || p.index === undefined || p.cost === undefined) return p.result;
  const entry = s.reserve[p.index];
  if (!entry) return 'no-reserve';
  s.command -= p.cost;
  s.reserve.splice(p.index, 1);
  s.deployCount++;
  s.regiments.push(makeRegiment(entry.id, defId, 'player', F.playerSpawnX, p.band));
  return 'ok';
}

export type FieldCommand =
  | { type: 'order'; order: RegOrder }
  | { type: 'casualties'; id: string; count: number };

/** Orders apply to every deployed player regiment (SPEC §4.2: HOLD / ADVANCE / RETREAT). */
export function applyFieldCommand(s: FieldState, cmd: FieldCommand): boolean {
  if (cmd.type === 'order') { for (const r of s.regiments) if (r.side === 'player') r.order = cmd.order; return true; }
  const r = findRegiment(s, cmd.id);
  if (!r) return false;
  removeSoldiers(r, cmd.count);
  return true;
}

/** Remove soldiers from the front rank first; the rear ranks move up to fill the gaps. */
export function removeSoldiers(r: Regiment, count: number): void {
  r.soldiers.splice(0, Math.min(count, r.soldiers.length));
}

/** Farthest x this regiment may reach moving in `dir` (+1 right, -1 left). Opposing regiments stop it only when it advances. */
function reach(s: FieldState, r: Regiment, dir: number, advancing: boolean): number {
  const me = regimentFootprint(r);
  let limit = dir > 0 ? s.width - me.halfX : me.halfX;
  for (const o of s.regiments) {
    if (o === r || o.soldiers.length === 0) continue;
    const ahead = (o.x - r.x) * dir > 0;
    if (!ahead) continue;
    const sameLane = o.side === r.side && o.band === r.band;
    const opposing = o.side !== r.side && advancing;
    if (!sameLane && !opposing) continue;
    const of = regimentFootprint(o);
    const stop = o.x - dir * (of.halfX + me.halfX + F.regimentGap);
    limit = dir > 0 ? Math.min(limit, stop) : Math.max(limit, stop);
  }
  return limit;
}

/** Advance the battlefield by one fixed step. Pure TypeScript: no Phaser, no DOM. */
export function stepField(s: FieldState, dt = FIELD_STEP): void {
  s.time += dt;
  s.tick++;
  s.command = Math.min(C.cap, s.command + dt / C.regenPerSecs);
  for (const r of s.regiments) {
    r.px = r.x;
    const def = getRegimentDef(r.defId);
    const fwd = r.side === 'player' ? 1 : -1;
    if (r.order !== 'hold' && r.soldiers.length > 0) {
      const dir = r.order === 'advance' ? fwd : -fwd;
      let limit = reach(s, r, dir, r.order === 'advance');
      if (r.order === 'retreat') { const home = r.side === 'player' ? F.playerSpawnX : F.enemySpawnX; limit = dir > 0 ? Math.min(limit, home) : Math.max(limit, home); }
      const room = (limit - r.x) * dir;
      if (room > 0) r.x += dir * Math.min(def.speed * dt, room);
    }
    // Soldiers keep their slots: they walk to them faster than the regiment moves, and close gaps after losses.
    const size = formationSize(r.soldiers.length, def.frontage, def.spacing);
    const slots = formationSlots(r.soldiers.length, def.frontage, def.spacing);
    r.soldiers.forEach((sol, i) => {
      sol.px = sol.x; sol.py = sol.y;
      const slot = slots[i];
      if (!slot) return;
      const p = slotWorld(r.x, r.y, r.facing, slot, size.ranks, def.spacing);
      const dx = p.x - sol.x, dy = p.y - sol.y, dist = Math.hypot(dx, dy);
      const stepLen = def.speed * F.soldierSpeedFactor * dt;
      if (dist <= stepLen) { sol.x = p.x; sol.y = p.y; sol.moving = dist > 0.01; }
      else { sol.x += (dx / dist) * stepLen; sol.y += (dy / dist) * stepLen; sol.moving = true; }
    });
  }
}

/** The current frontline: the gap between the foremost player and enemy regiments. */
export function frontline(s: FieldState): { x: number; contact: boolean } | undefined {
  const p = s.regiments.filter((r) => r.side === 'player' && r.soldiers.length), e = s.regiments.filter((r) => r.side === 'enemy' && r.soldiers.length);
  if (!p.length || !e.length) return undefined;
  const pf = Math.max(...p.map((r) => r.x + regimentFootprint(r).halfX)), ef = Math.min(...e.map((r) => r.x - regimentFootprint(r).halfX));
  return { x: (pf + ef) / 2, contact: ef - pf <= F.regimentGap * 2 };
}

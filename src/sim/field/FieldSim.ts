import { balance } from '../../data/types';
import { createRng } from '../core/rng';
import { getDef, hasTag } from '../battle/defs';
import { damageBetween, frenzyMultiplier } from '../battle/rules';
import { getRegimentDef } from './defs';
import { formationSize, formationSlots, slotWorld } from './formation';
import type { BattleOrder, FieldSetup, FieldSide, FieldState, Regiment, Soldier } from './types';

const F = balance.field;
const B = balance.battle;
export const FIELD_STEP = 1 / B.stepHz;
export const forwardAngle = (side: FieldSide): number => (side === 'player' ? 0 : Math.PI);
export const bandY = (band: number): number => (F.depth * (band + 0.5)) / F.bands;
export const isOver = (s: FieldState): boolean => s.phase === 'victory' || s.phase === 'defeat';
const SOLDIER_RADIUS = 8;
const RANGED_FROM = 100; // units with at least this range stop and shoot instead of walking into melee

/** Half-extent of a regiment along the combat axis, measured to its outermost soldiers' edges, and across it. */
export function regimentFootprint(r: Regiment): { halfX: number; halfY: number } {
  const d = getRegimentDef(r.defId);
  const sz = formationSize(r.soldiers.length, d.frontage, d.spacing);
  return { halfX: Math.max(0, sz.ranks - 1) * d.spacing * F.rankSpacingFactor / 2 + SOLDIER_RADIUS, halfY: sz.halfWidth };
}

function makeSoldier(id: string, defId: string, x: number, y: number): Soldier {
  const hp = getDef(defId).hp;
  return { id, defId, hp, maxHp: hp, cooldown: 0, x, y, px: x, py: y, moving: false };
}

function makeRegiment(id: string, defId: string, side: FieldSide, x: number, band: number, soldiers?: number): Regiment {
  const def = getRegimentDef(defId);
  const count = soldiers ?? def.maxSoldiers;
  const y = bandY(band);
  const reg: Regiment = { id, defId, side, x, px: x, band, y, facing: forwardAngle(side), soldiers: [] };
  const size = formationSize(count, def.frontage, def.spacing);
  formationSlots(count, def.frontage, def.spacing).forEach((slot, i) => {
    const p = slotWorld(x, y, reg.facing, slot, size.ranks, def.spacing);
    reg.soldiers.push(makeSoldier(`${id}s${i + 1}`, defId, p.x, p.y));
  });
  return reg;
}

/** A fresh battle in the Ready state: enemy on the RIGHT, nothing of the player's deployed yet. */
export function createField(setup: FieldSetup, seed = 1, recordEvents = false): FieldState {
  const s: FieldState = {
    time: 0, tick: 0, width: F.width, depth: F.depth, phase: 'ready', order: 'hold',
    command: setup.command.start, commandCap: setup.command.cap, commandRegen: setup.command.regenPerSecs, fieldLimit: setup.fieldLimit,
    reserve: [], disabled: setup.player.filter((p) => p.enabled === false).map((p) => p.unit), regiments: [], deployCount: 0,
    seed, rngState: seed >>> 0, frenzy: B.frenzy.start, killed: { player: 0, enemy: 0 }, recordEvents, events: [],
  };
  let n = 0;
  for (const p of setup.player) for (let i = 0; i < p.available; i++) s.reserve.push({ id: `p${++n}`, defId: p.unit });
  setup.enemy.forEach((e, i) => s.regiments.push(makeRegiment(`e${i + 1}`, e.unit, 'enemy', e.x, i % F.bands, e.soldiers)));
  return s;
}

export const findRegiment = (s: FieldState, id: string): Regiment | undefined => s.regiments.find((r) => r.id === id);
/** Living soldiers on the field, both sides: the number shown as "Soldiers on field N/MAX". */
export const onFieldSoldiers = (s: FieldState, side?: FieldSide): number =>
  s.regiments.reduce((n, r) => (side && r.side !== side ? n : n + r.soldiers.length), 0);
export const remaining = (s: FieldState, defId: string): number => s.reserve.filter((r) => r.defId === defId).length;

export type DeployResult = 'ok' | 'battle-over' | 'disabled' | 'no-reserve' | 'no-command' | 'field-full' | 'blocked';

/** Why a deploy button is unavailable, in words for the UI. */
export const DEPLOY_REASON: Record<Exclude<DeployResult, 'ok'>, string> = {
  'battle-over': 'BATTLE OVER', disabled: 'DISABLED', 'no-reserve': 'NONE LEFT', 'no-command': 'NEED COMMAND', 'field-full': 'FIELD FULL', blocked: 'SPAWN BUSY',
};

function plan(s: FieldState, defId: string): { result: DeployResult; band?: number; index?: number; cost?: number } {
  if (isOver(s) || s.phase === 'resetting') return { result: 'battle-over' };
  if (s.disabled.includes(defId)) return { result: 'disabled' };
  const index = s.reserve.findIndex((r) => r.defId === defId);
  if (index < 0) return { result: 'no-reserve' };
  const def = getRegimentDef(defId);
  const cost = def.commandCost;
  if (s.command < cost) return { result: 'no-command' };
  // The whole regiment must fit; partial deployment is not allowed (v4.0 §10).
  if (onFieldSoldiers(s) + def.maxSoldiers > s.fieldLimit) return { result: 'field-full' };
  const half = regimentFootprint({ defId, soldiers: Array.from({ length: def.maxSoldiers }) } as unknown as Regiment).halfX;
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
  if (s.phase === 'ready') s.phase = s.order === 'retreat' ? 'retreating' : 'active';
  return 'ok';
}

export type FieldCommand =
  | { type: 'order'; order: BattleOrder }
  /** Debug (v4.0 §13.1): remove `count` living soldiers of a side, front-most regiment first. */
  | { type: 'lose'; side: FieldSide; count: number };

export function applyFieldCommand(s: FieldState, cmd: FieldCommand): boolean {
  if (isOver(s) || s.phase === 'resetting') return false;
  if (cmd.type === 'order') {
    s.order = cmd.order;
    if (s.phase === 'active' || s.phase === 'retreating') s.phase = cmd.order === 'retreat' ? 'retreating' : 'active';
    return true;
  }
  loseSoldiers(s, cmd.side, cmd.count);
  evaluate(s);
  return true;
}

/** Take `count` soldiers from a side, starting with its front-most regiment; stops when none remain. */
export function loseSoldiers(s: FieldState, side: FieldSide, count: number): number {
  let left = count;
  const dir = side === 'player' ? -1 : 1; // front-most = furthest toward the enemy
  for (const r of s.regiments.filter((o) => o.side === side && o.soldiers.length > 0).sort((a, b) => dir * (a.x - b.x))) {
    const take = Math.min(left, r.soldiers.length);
    for (const dead of r.soldiers.splice(0, take)) { s.killed[side]++; if (s.recordEvents) s.events.push({ t: 'death', id: dead.id, side }); }
    left -= take;
    if (left === 0) break;
  }
  return count - left;
}

/**
 * Victory when no enemy soldier is left; defeat when the player has deployed and has no soldiers left on the field and
 * nothing deployable in reserve (SPEC §4.2 field win/loss).
 */
export function evaluate(s: FieldState): void {
  if (s.phase !== 'active' && s.phase !== 'retreating') return;
  if (onFieldSoldiers(s, 'enemy') === 0) { s.phase = 'victory'; return; }
  const canStillDeploy = s.reserve.some((r) => !s.disabled.includes(r.defId));
  if (s.deployCount > 0 && onFieldSoldiers(s, 'player') === 0 && !canStillDeploy) s.phase = 'defeat';
}

/** Nearest opposing soldier ahead of x (smallest horizontal distance), for range and stop decisions. */
function nearestFoe(foes: Soldier[], x: number, y: number): { foe: Soldier; dx: number } | undefined {
  let best: { foe: Soldier; dx: number; dy: number } | undefined;
  for (const f of foes) {
    const dx = Math.abs(f.x - x), dy = Math.abs(f.y - y);
    if (!best || dx < best.dx - 1e-9 || (Math.abs(dx - best.dx) <= 1e-9 && dy < best.dy)) best = { foe: f, dx, dy };
  }
  return best;
}

/** Farthest x this regiment may reach moving in `dir` (+1 right, -1 left). Opposing regiments stop it only when it advances. */
function reach(s: FieldState, r: Regiment, dir: number, advancing: boolean): number {
  const me = regimentFootprint(r);
  let limit = dir > 0 ? s.width - me.halfX : me.halfX;
  for (const o of s.regiments) {
    if (o === r || o.soldiers.length === 0) continue;
    if ((o.x - r.x) * dir <= 0) continue;
    const sameLane = o.side === r.side && o.band === r.band;
    const opposing = o.side !== r.side && advancing;
    if (!sameLane && !opposing) continue;
    const of = regimentFootprint(o);
    const stop = o.x - dir * (of.halfX + me.halfX + F.regimentGap);
    limit = dir > 0 ? Math.min(limit, stop) : Math.max(limit, stop);
  }
  return limit;
}

/** Advance the battlefield by one fixed step. Pure TypeScript: no Phaser, no DOM. Nothing moves until the battle is Active. */
export function stepField(s: FieldState, dt = FIELD_STEP): void {
  if (isOver(s) || s.phase === 'resetting') return;
  const live = s.phase === 'active' || s.phase === 'retreating';
  if (live) {
    s.time += dt;
    s.tick++;
    if (s.commandRegen > 0) s.command = Math.min(s.commandCap, s.command + dt / s.commandRegen);
    s.frenzy = Math.max(0, s.frenzy - B.frenzy.decayPerSec * dt);
  }
  const foesOf = (side: FieldSide): Soldier[] => s.regiments.filter((r) => r.side !== side).flatMap((r) => r.soldiers);

  // 1. Regiments march (classic Stick War: advance until the front meets the enemy; archers stop once in range).
  for (const r of s.regiments) {
    r.px = r.x;
    const first = r.soldiers[0];
    if (!first) continue;
    const def = getDef(first.defId);
    const fwd = r.side === 'player' ? 1 : -1;
    const order: BattleOrder = r.side === 'player' ? s.order : 'advance'; // the Aswang always press forward
    if (live && order !== 'hold') {
      const dir = order === 'advance' ? fwd : -fwd;
      let limit = reach(s, r, dir, order === 'advance');
      if (order === 'retreat') { const home = r.side === 'player' ? F.playerSpawnX : F.enemySpawnX; limit = dir > 0 ? Math.min(limit, home) : Math.max(limit, home); }
      let go = (limit - r.x) * dir > 0;
      if (go && order === 'advance' && def.range >= RANGED_FROM) {
        const front = r.soldiers.reduce((m, o) => (fwd > 0 ? Math.max(m, o.x) : Math.min(m, o.x)), fwd > 0 ? -Infinity : Infinity);
        const near = nearestFoe(foesOf(r.side), front, r.y);
        if (near && near.dx <= def.range * 0.85) go = false; // in range: stand and shoot
      }
      if (go) r.x += dir * Math.min(def.move * frenzyMultiplier(def, s.frenzy) * dt, (limit - r.x) * dir);
    }
  }

  // 2. Soldiers keep their slots: they walk to them faster than the regiment moves, and close gaps after losses.
  for (const r of s.regiments) {
    const rd = getRegimentDef(r.defId);
    const size = formationSize(r.soldiers.length, rd.frontage, rd.spacing);
    const slots = formationSlots(r.soldiers.length, rd.frontage, rd.spacing);
    r.soldiers.forEach((sol, i) => {
      sol.px = sol.x; sol.py = sol.y;
      const slot = slots[i];
      if (!slot) return;
      const p = slotWorld(r.x, r.y, r.facing, slot, size.ranks, rd.spacing);
      const dx = p.x - sol.x, dy = p.y - sol.y, dist = Math.hypot(dx, dy);
      const stepLen = getDef(sol.defId).move * F.soldierSpeedFactor * dt;
      if (dist <= stepLen) { sol.x = p.x; sol.y = p.y; sol.moving = dist > 0.01; }
      else { sol.x += (dx / dist) * stepLen; sol.y += (dy / dist) * stepLen; sol.moving = true; }
    });
  }

  // 3. Combat: every soldier fights its nearest foe in reach (classic per-unit melee and ranged combat).
  if (live) {
    const rng = createRng(s.seed, s.rngState);
    const damage = new Map<string, number>();
    const hits: { from: string; to: string; dmg: number }[] = [];
    const sides: Record<FieldSide, Soldier[]> = { player: foesOf('enemy'), enemy: foesOf('player') };
    for (const r of s.regiments) {
      if (r.side === 'player' && s.order === 'retreat') continue; // a retreating army does not stand and fight
      const foes = sides[r.side === 'player' ? 'enemy' : 'player'];
      for (const u of r.soldiers) {
        u.cooldown = Math.max(0, u.cooldown - dt);
        const def = getDef(u.defId);
        const near = nearestFoe(foes, u.x, u.y);
        if (!near || near.dx > def.range || u.cooldown > 0) continue;
        const inReach = foes.filter((f) => Math.abs(f.x - u.x) <= def.range).sort((a, b) => Math.abs(a.x - u.x) - Math.abs(b.x - u.x) || Math.abs(a.y - u.y) - Math.abs(b.y - u.y)).slice(0, def.cleave);
        for (const f of inReach) {
          const dmg = damageBetween(def, getDef(f.defId), Math.abs(f.x - u.x), 1 + (rng.next() * 2 - 1) * B.damageVariance);
          damage.set(f.id, (damage.get(f.id) ?? 0) + dmg);
          if (s.recordEvents) hits.push({ from: u.id, to: f.id, dmg });
        }
        u.cooldown = 1 / (def.atkPerSec * frenzyMultiplier(def, s.frenzy));
        if (s.recordEvents) s.events.push({ t: 'attack', from: u.id, to: near.foe.id, ranged: hasTag(def, 'ranged') });
      }
    }
    for (const h of hits) s.events.push({ t: 'hit', ...h });
    for (const r of s.regiments) {
      for (const u of r.soldiers) u.hp -= damage.get(u.id) ?? 0;
      const dead = r.soldiers.filter((u) => u.hp <= 0);
      if (dead.length) {
        r.soldiers = r.soldiers.filter((u) => u.hp > 0); // rear ranks move up on the next step
        for (const d of dead) {
          s.killed[r.side]++;
          if (r.side === 'player') s.frenzy = Math.min(B.frenzy.max, s.frenzy + B.frenzy.perKill);
          if (s.recordEvents) s.events.push({ t: 'death', id: d.id, side: r.side });
        }
      }
    }
    // Healers (Babaylan) restore allies in reach.
    for (const r of s.regiments) for (const h of r.soldiers) {
      const hd = getDef(h.defId);
      if (hd.healPerSec <= 0) continue;
      for (const o of s.regiments) if (o.side === r.side) for (const a of o.soldiers) if (Math.abs(a.x - h.x) <= hd.healRadius) a.hp = Math.min(a.maxHp, a.hp + hd.healPerSec * dt);
    }
    s.rngState = rng.getState();
  }
  evaluate(s);
}

/** The current frontline: the gap between the foremost player and enemy regiments. */
export function frontline(s: FieldState): { x: number; contact: boolean } | undefined {
  const p = s.regiments.filter((r) => r.side === 'player' && r.soldiers.length), e = s.regiments.filter((r) => r.side === 'enemy' && r.soldiers.length);
  if (!p.length || !e.length) return undefined;
  const pf = Math.max(...p.map((r) => r.x + regimentFootprint(r).halfX)), ef = Math.min(...e.map((r) => r.x - regimentFootprint(r).halfX));
  return { x: (pf + ef) / 2, contact: ef - pf <= F.regimentGap * 2 + 1 };
}

export interface FieldResult {
  phase: FieldState['phase'];
  durationSecs: number;
  playerKilled: number;
  enemyKilled: number;
  survivors: number;
}

export const resultOf = (s: FieldState): FieldResult => ({
  phase: s.phase, durationSecs: Math.round(s.time * 100) / 100, playerKilled: s.killed.player, enemyKilled: s.killed.enemy, survivors: onFieldSoldiers(s, 'player') + s.reserve.length,
});

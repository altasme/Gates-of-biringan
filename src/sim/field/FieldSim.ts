import { balance } from '../../data/types';
import { getDef, hasTag } from '../battle/defs';
import { damageBetween, frenzyMultiplier } from '../battle/rules';
import { createRng } from '../core/rng';
import { hash01 } from '../core/hash';
import { getRegimentDef } from './defs';
import type { BattleOrder, FieldSetup, FieldSide, FieldState, Soldier } from './types';

const F = balance.field;
const B = balance.battle;
export const FIELD_STEP = 1 / B.stepHz;
export const isOver = (s: FieldState): boolean => s.phase === 'victory' || s.phase === 'defeat';
const RANGED_FROM = 100; // units with at least this range stop and shoot instead of walking into melee

/** Visual depth for a soldier on the thin ground band: a stable personal offset so a crowd stays readable; never used by movement or combat. */
const depthOf = (id: string): number => 1 + hash01(`${id}:y`) * (F.depth - 2);

function makeSoldier(group: string, index: number, defId: string, side: FieldSide, x: number): Soldier {
  const id = `${group}s${index}`;
  const hp = getDef(defId).hp;
  return { id, group, defId, side, hp, maxHp: hp, cooldown: 0, x, y: depthOf(id), px: x, moving: false };
}

/** Where a newly spawned soldier appears: around its side's spawn point, spread a little so a group is not one stack. */
const spawnX = (side: FieldSide, id: string, around: number): number => around + (hash01(`${id}:x`) - 0.5) * 2 * (side === 'player' ? F.spawnSpread : F.enemySpread);

/** A fresh battle in the Ready state: the enemy on the RIGHT, nothing of the player's deployed yet. */
export function createField(setup: FieldSetup, seed = 1, recordEvents = false): FieldState {
  const s: FieldState = {
    time: 0, tick: 0, width: F.width, depth: F.depth, phase: 'ready', order: 'hold',
    command: setup.command.start, commandCap: setup.command.cap, commandRegen: setup.command.regenPerSecs, fieldLimit: setup.fieldLimit,
    reserve: [], disabled: setup.player.filter((p) => p.enabled === false).map((p) => p.unit), soldiers: [], spawning: [], deployCount: 0,
    night: setup.enemy.night,
    brood: { budget: setup.enemy.brood, kapreLeft: setup.enemy.kapre, kapreWave: setup.enemy.kapreWave, waveIndex: 0, nextWaveAt: setup.enemy.firstWaveAt, waveInterval: setup.enemy.waveInterval, baseWaveSize: setup.enemy.baseWaveSize },
    seed, rngState: seed >>> 0, frenzy: setup.enemy.night ? B.frenzy.startNight : B.frenzy.start, killed: { player: 0, enemy: 0 }, recordEvents, events: [],
  };
  let n = 0;
  for (const p of setup.player) for (let i = 0; i < p.available; i++) s.reserve.push({ id: `p${++n}`, defId: p.unit });
  (setup.placed ?? []).forEach((e, g) => {
    const group = `e${g + 1}`, count = e.soldiers ?? getRegimentDef(e.unit).maxSoldiers;
    for (let i = 1; i <= count; i++) s.soldiers.push(makeSoldier(group, i, e.unit, 'enemy', spawnX('enemy', `${group}s${i}`, e.x)));
  });
  return s;
}

/** Living soldiers on the field plus those still walking out of the spawn: the number shown as "Soldiers on field N/MAX". */
export const onFieldSoldiers = (s: FieldState, side?: FieldSide): number =>
  s.soldiers.filter((o) => !side || o.side === side).length + s.spawning.filter((j) => !side || j.side === side).reduce((n, j) => n + j.left, 0);
export const remaining = (s: FieldState, defId: string): number => s.reserve.filter((r) => r.defId === defId).length;

export type DeployResult = 'ok' | 'battle-over' | 'disabled' | 'no-reserve' | 'no-command' | 'field-full';

/** Why a deploy button is unavailable, in words for the UI. */
export const DEPLOY_REASON: Record<Exclude<DeployResult, 'ok'>, string> = {
  'battle-over': 'BATTLE OVER', disabled: 'DISABLED', 'no-reserve': 'NONE LEFT', 'no-command': 'NEED COMMAND', 'field-full': 'FIELD FULL',
};

function plan(s: FieldState, defId: string): { result: DeployResult; index?: number; cost?: number } {
  if (isOver(s) || s.phase === 'resetting') return { result: 'battle-over' };
  if (s.disabled.includes(defId)) return { result: 'disabled' };
  const index = s.reserve.findIndex((r) => r.defId === defId);
  if (index < 0) return { result: 'no-reserve' };
  const def = getRegimentDef(defId);
  if (s.command < def.commandCost) return { result: 'no-command' };
  // The whole group must fit; partial deployment is not allowed (v4.0 §10).
  if (onFieldSoldiers(s) + def.maxSoldiers > s.fieldLimit) return { result: 'field-full' };
  return { result: 'ok', index, cost: def.commandCost };
}

/** What deploying this unit would do right now, without doing it (for greying out buttons). */
export const canDeploy = (s: FieldState, defId: string): DeployResult => plan(s, defId).result;

/** Deploy the next reserve group of this type: its soldiers walk out of the player's LEFT spawn one by one. Costs Command, never Gold. */
export function deployRegiment(s: FieldState, defId: string): DeployResult {
  const p = plan(s, defId);
  if (p.result !== 'ok' || p.index === undefined || p.cost === undefined) return p.result;
  const entry = s.reserve[p.index];
  if (!entry) return 'no-reserve';
  s.command -= p.cost;
  s.reserve.splice(p.index, 1);
  s.deployCount++;
  s.spawning.push({ group: entry.id, defId, side: 'player', left: getRegimentDef(defId).maxSoldiers, nextAt: s.time, index: 1 });
  if (s.phase === 'ready') s.phase = s.order === 'retreat' ? 'retreating' : 'active';
  return 'ok';
}

export type FieldCommand =
  | { type: 'order'; order: BattleOrder }
  /** Debug (v4.0 §13.1): remove `count` living soldiers of a side, front-most first. */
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

/** Take `count` soldiers of a side, the front-most first; stops when none remain. Returns how many were removed. */
export function loseSoldiers(s: FieldState, side: FieldSide, count: number): number {
  const dir = side === 'player' ? -1 : 1; // front-most = furthest toward the enemy
  const victims = s.soldiers.filter((o) => o.side === side).sort((a, b) => dir * (a.x - b.x) || (a.id < b.id ? -1 : 1)).slice(0, count);
  const ids = new Set(victims.map((v) => v.id));
  s.soldiers = s.soldiers.filter((o) => !ids.has(o.id));
  for (const v of victims) { s.killed[side]++; if (s.recordEvents) s.events.push({ t: 'death', id: v.id, side }); }
  return victims.length;
}

/**
 * Victory when no enemy soldier is left; defeat when the player has deployed and has no soldiers left on the field and
 * nothing deployable in reserve (SPEC §4.2 field win/loss).
 */
export function evaluate(s: FieldState): void {
  if (s.phase !== 'active' && s.phase !== 'retreating') return;
  const b = s.brood;
  if (onFieldSoldiers(s, 'enemy') === 0 && b.budget <= 0 && b.kapreLeft <= 0) { s.phase = 'victory'; return; }
  const canStillDeploy = s.reserve.some((r) => !s.disabled.includes(r.defId));
  if (s.deployCount > 0 && onFieldSoldiers(s, 'player') === 0 && !canStillDeploy) s.phase = 'defeat';
}

/** Nearest opposing soldier by horizontal distance (ties: closer in visual depth, then id), for range and stop decisions. */
function nearestFoe(foes: Soldier[], x: number, y: number): { foe: Soldier; dx: number } | undefined {
  let best: { foe: Soldier; dx: number; dy: number } | undefined;
  for (const f of foes) {
    const dx = Math.abs(f.x - x), dy = Math.abs(f.y - y);
    if (!best || dx < best.dx - 1e-9 || (Math.abs(dx - best.dx) <= 1e-9 && (dy < best.dy || (dy === best.dy && f.id < best.foe.id)))) best = { foe: f, dx, dy };
  }
  return best;
}

/** How close a soldier walks to its target: archers shoot from afar; melee soldiers stop at a personal spot inside their reach, so a crowd spreads along the front. */
function standOff(u: Soldier, range: number): number {
  return range >= RANGED_FROM ? range * F.rangedStandFactor : range * (F.meleeStandMin + F.meleeStandSpan * hash01(`${u.id}:stand`));
}

/** Spend the Aswang's Brood in waves at the right-hand base (SPEC §4.2): size = base + Frenzy/25 + 2 at night + 0-1, a Kapre after its wave. */
function sendWaves(s: FieldState, rng: ReturnType<typeof createRng>): void {
  const b = s.brood;
  if (b.budget <= 0 && b.kapreLeft <= 0) return;
  const enemies = onFieldSoldiers(s, 'enemy');
  if (enemies === 0 && b.nextWaveAt - s.time > B.clearFieldWaveDelaySecs) b.nextWaveAt = s.time + B.clearFieldWaveDelaySecs; // a cleared field pulls the next wave forward
  if (s.time < b.nextWaveAt) return;
  const size = Math.min(b.budget, b.baseWaveSize + Math.floor(s.frenzy / B.frenzy.stepSize) + (s.night ? 2 : 0) + rng.int(0, 1));
  const kapre = b.kapreLeft > 0 && (b.waveIndex + 1 >= b.kapreWave || b.budget - size <= 0) ? 1 : 0;
  // Hold the wave while the field is full (enemy cap, or the shared soldier limit); nothing is spent until it can come out.
  if (enemies + size + kapre > B.enemyOnFieldCap || onFieldSoldiers(s) + size + kapre > s.fieldLimit) return;
  b.waveIndex++;
  if (size > 0) s.spawning.push({ group: `w${b.waveIndex}`, defId: 'balbal', side: 'enemy', left: size, nextAt: s.time, index: 1 });
  if (kapre) s.spawning.push({ group: `k${b.waveIndex}`, defId: 'kapre', side: 'enemy', left: 1, nextAt: s.time + size * F.spawnIntervalSecs, index: 1 });
  b.budget -= size; b.kapreLeft -= kapre; b.nextWaveAt += b.waveInterval;
}

/** Advance the battlefield by one fixed step. Pure TypeScript: no Phaser, no DOM. Nothing moves until the battle is Active. */
export function stepField(s: FieldState, dt = FIELD_STEP): void {
  if (isOver(s) || s.phase === 'resetting') return;
  const live = s.phase === 'active' || s.phase === 'retreating';
  if (!live) { for (const u of s.soldiers) { u.px = u.x; u.moving = false; } return; }
  s.time += dt;
  s.tick++;
  if (s.commandRegen > 0) s.command = Math.min(s.commandCap, s.command + dt / s.commandRegen);
  s.frenzy = Math.max(0, s.frenzy - B.frenzy.decayPerSec * dt);

  const rng = createRng(s.seed, s.rngState);

  // 0. The Aswang's Brood: waves walk out of the right-hand base (sized by Frenzy and night); a cleared field pulls the next wave forward.
  sendWaves(s, rng);

  // 1. Spawning: a deployed group walks out of its base one soldier at a time.
  for (const j of s.spawning) {
    while (j.left > 0 && s.time >= j.nextAt) {
      const sol = makeSoldier(j.group, j.index, j.defId, j.side, 0);
      sol.x = sol.px = spawnX(j.side, sol.id, j.side === 'player' ? F.playerSpawnX : F.enemySpawnX);
      s.soldiers.push(sol);
      j.left--; j.index++; j.nextAt += F.spawnIntervalSecs;
    }
  }
  s.spawning = s.spawning.filter((j) => j.left > 0);

  // 2. Movement: every soldier marches on its own to its nearest foe. Nobody blocks anybody, so the whole army reaches the front.
  const foesOf = (side: FieldSide): Soldier[] => s.soldiers.filter((o) => o.side !== side);
  const players = foesOf('enemy'), enemies = foesOf('player');
  for (const u of s.soldiers) {
    u.px = u.x; u.moving = false;
    const def = getDef(u.defId);
    const player = u.side === 'player';
    const order: BattleOrder = player ? s.order : 'advance'; // the Aswang always press forward
    if (order === 'hold') continue;
    const speed = def.move * frenzyMultiplier(def, s.frenzy) * dt;
    if (order === 'retreat') {
      const home = F.playerSpawnX;
      if (u.x > home) { u.x = Math.max(home, u.x - speed); u.moving = true; }
      continue;
    }
    const near = nearestFoe(player ? enemies : players, u.x, u.y);
    const towards = near ? Math.sign(near.foe.x - u.x) : (player ? 1 : -1);
    const room = near ? near.dx - standOff(u, def.range) : Infinity;
    if (room > 0) {
      const step = Math.min(speed, room);
      u.x = Math.max(0, Math.min(s.width, u.x + towards * step));
      u.moving = step > 0;
    }
  }

  // 3. Combat: every soldier within reach of a foe attacks it (classic per-unit melee and ranged combat).
  const damage = new Map<string, number>();
  const hits: { from: string; to: string; dmg: number }[] = [];
  for (const u of s.soldiers) {
    u.cooldown = Math.max(0, u.cooldown - dt);
    if (u.side === 'player' && s.order === 'retreat') continue; // a retreating army does not stand and fight
    const foes = u.side === 'player' ? enemies : players;
    const def = getDef(u.defId);
    const near = nearestFoe(foes, u.x, u.y);
    if (!near || near.dx > def.range || u.cooldown > 0) continue;
    const inReach = foes.filter((f) => Math.abs(f.x - u.x) <= def.range)
      .sort((a, b) => Math.abs(a.x - u.x) - Math.abs(b.x - u.x) || (a.id < b.id ? -1 : 1)).slice(0, def.cleave);
    for (const f of inReach) {
      const dmg = damageBetween(def, getDef(f.defId), Math.abs(f.x - u.x), 1 + (rng.next() * 2 - 1) * B.damageVariance);
      damage.set(f.id, (damage.get(f.id) ?? 0) + dmg);
      if (s.recordEvents) hits.push({ from: u.id, to: f.id, dmg });
    }
    u.cooldown = 1 / (def.atkPerSec * frenzyMultiplier(def, s.frenzy));
    if (s.recordEvents) s.events.push({ t: 'attack', from: u.id, to: near.foe.id, ranged: hasTag(def, 'ranged') });
  }
  for (const h of hits) s.events.push({ t: 'hit', ...h });
  for (const u of s.soldiers) u.hp -= damage.get(u.id) ?? 0;
  const dead = s.soldiers.filter((u) => u.hp <= 0);
  if (dead.length) {
    s.soldiers = s.soldiers.filter((u) => u.hp > 0);
    for (const d of dead) {
      s.killed[d.side]++;
      if (d.side === 'player') s.frenzy = Math.min(B.frenzy.max, s.frenzy + B.frenzy.perKill);
      if (s.recordEvents) s.events.push({ t: 'death', id: d.id, side: d.side });
    }
  }
  // Healers (Babaylan) restore allies in reach. A healing group is ONE source: its aura heals an ally once per second, however many of
  // its soldiers are alive; separate groups stack.
  const healers = new Map<string, { side: FieldSide; perSec: number; radius: number; xs: number[] }>();
  for (const h of s.soldiers) { const hd = getDef(h.defId); if (hd.healPerSec > 0) { const e = healers.get(h.group) ?? { side: h.side, perSec: hd.healPerSec, radius: hd.healRadius, xs: [] }; e.xs.push(h.x); healers.set(h.group, e); } }
  for (const a of s.soldiers) for (const e of healers.values()) if (e.side === a.side && e.xs.some((x) => Math.abs(a.x - x) <= e.radius)) a.hp = Math.min(a.maxHp, a.hp + e.perSec * dt);
  s.rngState = rng.getState();
  evaluate(s);
}

/** The current frontline: where the foremost player and enemy soldiers meet. */
export function frontline(s: FieldState): { x: number; contact: boolean } | undefined {
  const p = s.soldiers.filter((o) => o.side === 'player'), e = s.soldiers.filter((o) => o.side === 'enemy');
  if (!p.length || !e.length) return undefined;
  const pf = Math.max(...p.map((o) => o.x)), ef = Math.min(...e.map((o) => o.x));
  return { x: (pf + ef) / 2, contact: ef - pf <= 40 };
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

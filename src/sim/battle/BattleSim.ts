import { balance } from '../../data/types';
import { createRng, type Rng } from '../core/rng';
import { getDef, hasTag, SCENARIOS } from './defs';
import type { BattleCommand, BattleResult, BattleState, MoraleState, Order, Scenario, Unit } from './types';

export const STEP = 1 / balance.battle.stepHz;
const B = balance.battle;
const CAP_SECS = B.autoresolveCapMinutes * 60;

export function createBattle(scenario: Scenario | string, seed: number, recordEvents = false): BattleState {
  const sc = typeof scenario === 'string' ? SCENARIOS[scenario] : scenario;
  if (!sc) throw new Error(`unknown scenario: ${String(scenario)}`);
  const reserve: BattleState['reserve'] = [];
  let n = 0;
  for (const entry of sc.player) for (let i = 0; i < entry.count; i++) reserve.push({ id: `p${++n}`, defId: entry.unit });
  const e = sc.enemy;
  const state: BattleState = {
    seed, rngState: seed >>> 0, time: 0, tick: 0,
    command: B.command.start, order: 'hold',
    morale: sc.cohesion ?? 100, rallyCooldown: 0, commanderDied: false,
    frenzy: e.night ? B.frenzy.startNight : B.frenzy.start, night: e.night,
    reserve, units: [],
    brood: {
      budget: e.brood, kapreLeft: e.kapre, kapreWave: e.kapreWave, waveIndex: 0,
      nextWaveAt: e.firstWaveAt, waveInterval: e.waveInterval, baseWaveSize: e.baseWaveSize, queue: [], nextSpawnAt: 0,
    },
    nextId: 0, killed: { player: [], enemy: 0 }, outcome: undefined, recordEvents, events: [],
  };
  // The commander deploys free at the start of the battle (SPEC §4.2).
  if (sc.commander !== false) addUnit(state, COMMANDER_ID, 'commander', 'player');
  state.events = [];
  return state;
}

export const COMMANDER_ID = 'cmd';
export const isCommander = (u: { defId: string }): boolean => hasTag(getDef(u.defId), 'commander');

export function moraleOf(s: BattleState): MoraleState {
  return s.morale < B.morale.brokenBelow ? 'broken' : s.morale < B.morale.shakenBelow ? 'shaken' : 'steady';
}

const alive = (s: BattleState, side: 'player' | 'enemy') => s.units.filter((u) => u.side === side);

/** Free x near a base: stack units in a column so none overlap. */
function spawnX(s: BattleState, side: 'player' | 'enemy'): number {
  const dir = side === 'player' ? 1 : -1;
  let x = side === 'player' ? B.baseXPlayer : B.baseXEnemy;
  while (s.units.some((u) => Math.abs(u.x - x) < B.spacing)) x += dir * B.spacing;
  return x;
}

function addUnit(s: BattleState, id: string, defId: string, side: 'player' | 'enemy'): Unit {
  const def = getDef(defId);
  const x = spawnX(s, side);
  const u: Unit = { id, defId, side, x, prevX: x, hp: def.hp, maxHp: def.hp, cooldown: 0 };
  s.units.push(u);
  if (s.recordEvents) s.events.push({ t: side === 'player' ? 'deploy' : 'spawn', id });
  return u;
}

export type CommandResult = 'ok' | 'no-command' | 'no-reserve' | 'field-full' | 'battle-over' | 'on-cooldown' | 'no-commander';

export function applyCommand(s: BattleState, cmd: BattleCommand): CommandResult {
  if (s.outcome) return 'battle-over';
  switch (cmd.type) {
    case 'order': s.order = cmd.order; return 'ok';
    case 'rally': {
      if (!s.units.some(isCommander)) return 'no-commander';
      if (s.rallyCooldown > 0) return 'on-cooldown';
      s.morale = Math.min(100, s.morale + B.morale.rally);
      s.rallyCooldown = B.commanderCooldownSecs;
      if (s.recordEvents) s.events.push({ t: 'rally' });
      return 'ok';
    }
    case 'deploy': return deployOne(s, cmd.unitId);
    case 'deployAll': {
      let last: CommandResult = 'no-reserve';
      for (const defId of [...new Set(s.reserve.map((r) => r.defId))]) {
        while (s.reserve.some((r) => r.defId === defId)) {
          last = deployOne(s, defId);
          if (last !== 'ok') break;
        }
      }
      return last;
    }
  }
}

/** Deploy the next reserve soldier of this unit type (costs Command, SPEC §4.2). */
function deployOne(s: BattleState, defId: string): CommandResult {
  const idx = s.reserve.findIndex((r) => r.defId === defId);
  const entry = s.reserve[idx];
  if (!entry) return 'no-reserve';
  if (alive(s, 'player').length >= B.onFieldCap) return 'field-full';
  const cost = getDef(defId).deployCost;
  if (s.command < cost) return 'no-command';
  s.command -= cost;
  s.reserve.splice(idx, 1);
  addUnit(s, entry.id, entry.defId, 'player');
  return 'ok';
}

function frenzyMult(s: BattleState, defId: string): number {
  if (!hasTag(getDef(defId), 'frenzy')) return 1;
  return 1 + B.frenzy.bonusPerStep * Math.floor(s.frenzy / B.frenzy.stepSize);
}

/** Aswang AI: spends a Brood budget in waves sized by Frenzy and night (SPEC §4.2). */
function enemyAI(s: BattleState, rng: Rng): void {
  const b = s.brood;
  // A cleared field pulls the next wave forward, so the player never waits on an empty lane.
  if (b.queue.length === 0 && (b.budget > 0 || b.kapreLeft > 0) && !s.units.some((u) => u.side === 'enemy'))
    b.nextWaveAt = Math.min(b.nextWaveAt, s.time + B.clearFieldWaveDelaySecs);
  if (s.time >= b.nextWaveAt && (b.budget > 0 || b.kapreLeft > 0)) {
    let size = b.baseWaveSize + Math.floor(s.frenzy / B.frenzy.stepSize) + (s.night ? 2 : 0) + rng.int(0, 1);
    size = Math.min(size, b.budget);
    for (let i = 0; i < size; i++) b.queue.push('balbal');
    b.budget -= size;
    b.waveIndex++;
    if (b.kapreLeft > 0 && (b.waveIndex >= b.kapreWave || b.budget <= 0)) { b.queue.push('kapre'); b.kapreLeft--; }
    b.nextWaveAt += b.waveInterval;
  }
  if (b.queue.length > 0 && s.time >= b.nextSpawnAt && alive(s, 'enemy').length < B.enemyOnFieldCap) {
    const defId = b.queue.shift() as string;
    addUnit(s, `e${++s.nextId}`, defId, 'enemy');
    b.nextSpawnAt = s.time + B.spawnIntervalSecs;
  }
}

function nearestEnemy(units: Unit[], u: Unit): { unit: Unit; dist: number } | undefined {
  let best: { unit: Unit; dist: number } | undefined;
  for (const o of units) {
    if (o.side === u.side) continue;
    const dist = Math.abs(o.x - u.x);
    if (!best || dist < best.dist) best = { unit: o, dist };
  }
  return best;
}

/** Armor is flat reduction per hit, minimum 1 (SPEC §5.2). */
export function damageFor(attacker: Unit, target: Unit, dist: number, mult = 1): number {
  const a = getDef(attacker.defId), t = getDef(target.defId);
  let dmg = a.dmg * mult;
  if (hasTag(a, 'antiLarge') && hasTag(t, 'large')) dmg *= 2;
  if (hasTag(a, 'ranged') && dist <= B.meleeThreshold) dmg *= 0.5;
  return Math.max(1, dmg - t.armor);
}

/** Push a unit along the lane by dx, never through another unit or off the field. */
function push(units: Unit[], u: Unit, dx: number): void {
  const dir = Math.sign(dx);
  if (dir === 0) return;
  let allowed = Math.abs(dx);
  for (const o of units) {
    if (o === u) continue;
    const ahead = (o.x - u.x) * dir;
    if (ahead > 0) allowed = Math.min(allowed, Math.max(0, ahead - B.spacing));
  }
  u.x = Math.max(0, Math.min(B.fieldWidth, u.x + dir * allowed));
}

/** Advance the battle by one fixed step. Pure TypeScript: no Phaser, no DOM. */
export function step(s: BattleState, dt = STEP): void {
  if (s.outcome) return;
  s.time += dt;
  s.tick++;
  s.command = Math.min(B.command.cap, s.command + dt / B.command.regenPerSecs);
  s.frenzy = Math.max(0, s.frenzy - B.frenzy.decayPerSec * dt);
  s.rallyCooldown = Math.max(0, s.rallyCooldown - dt);
  const rng = createRng(s.seed, s.rngState);
  enemyAI(s, rng);

  const units = s.units;
  const M = B.morale;
  for (const u of units) u.prevX = u.x;

  // Terror: a Terror monster near the army drains morale; a Support unit on the field halves it (-Terror, SPEC §5.2).
  const players = units.filter((u) => u.side === 'player');
  const terrified = units.some((e) => e.side === 'enemy' && hasTag(getDef(e.defId), 'terror') && players.some((p) => Math.abs(p.x - e.x) <= M.terrorRadius));
  if (terrified) {
    const eased = players.some((p) => getDef(p.defId).classId === 'support');
    s.morale -= M.terrorPerSec * dt * (eased ? M.supportTerrorFactor : 1);
  }
  s.morale = Math.max(0, Math.min(100, s.morale));
  const shaken = s.morale < M.shakenBelow, broken = s.morale < M.brokenBelow;

  const newX = new Map<string, number>();
  const damage = new Map<string, number>();
  const knock = new Map<string, number>();

  const move = (u: Unit, dir: number, maxStep: number, stopAt?: number): void => {
    const def = getDef(u.defId);
    const slow = u.side === 'player' && shaken ? M.shakenSpeed : 1;
    let stepLen = Math.min(def.move * frenzyMult(s, u.defId) * slow * dt, maxStep);
    if (stopAt !== undefined) stepLen = Math.min(stepLen, Math.max(0, stopAt));
    // Blocked by the nearest unit ahead (snapshot positions, so unit order never matters).
    for (const o of units) {
      if (o === u) continue;
      const ahead = (o.x - u.x) * dir;
      if (ahead > 0) stepLen = Math.min(stepLen, Math.max(0, ahead - B.spacing));
    }
    newX.set(u.id, Math.max(0, Math.min(B.fieldWidth, u.x + dir * stepLen)));
  };

  for (const u of units) {
    u.cooldown = Math.max(0, u.cooldown - dt);
    const def = getDef(u.defId);
    let order: Order = u.side === 'player' ? s.order : 'advance';
    // Broken: wounded soldiers flee to base; the rest ignore ADVANCE (SPEC §5.5).
    if (u.side === 'player' && broken) {
      if (u.hp < u.maxHp * M.fleeHpFraction) order = 'retreat';
      else if (order === 'advance') order = 'hold';
    }
    const forward = u.side === 'player' ? 1 : -1;

    if (order === 'retreat') {
      const home = u.side === 'player' ? B.baseXPlayer : B.baseXEnemy;
      if (Math.abs(u.x - home) > 1) move(u, Math.sign(home - u.x), Infinity, Math.abs(home - u.x));
      continue;
    }
    const target = nearestEnemy(units, u);
    if (!target) {
      if (order === 'advance') {
        const goal = u.side === 'player' ? B.baseXEnemy - 200 : B.baseXPlayer + 200;
        if ((goal - u.x) * forward > 0) move(u, forward, Infinity, Math.abs(goal - u.x));
      }
      continue;
    }
    if (target.dist <= def.range) {
      if (u.cooldown <= 0) {
        // Primary target plus extra nearest enemies in range for cleave.
        const hits = units
          .filter((o) => o.side !== u.side && Math.abs(o.x - u.x) <= def.range)
          .sort((a, b) => Math.abs(a.x - u.x) - Math.abs(b.x - u.x))
          .slice(0, def.cleave);
        const mult = frenzyMult(s, u.defId);
        const weak = u.side === 'player' && shaken ? M.shakenDamage : 1;
        for (const h of hits) {
          const dist = Math.abs(h.x - u.x);
          const dmg = damageFor(u, h, dist, (1 + (rng.next() * 2 - 1) * B.damageVariance) * weak);
          damage.set(h.id, (damage.get(h.id) ?? 0) + dmg);
          if (def.knockback > 0) knock.set(h.id, (knock.get(h.id) ?? 0) + Math.sign(h.x - u.x || 1) * def.knockback);
          if (s.recordEvents) s.events.push({ t: 'hit', from: u.id, to: h.id, dmg });
        }
        u.cooldown = 1 / (def.atkPerSec * mult);
        if (s.recordEvents) s.events.push({ t: 'attack', from: u.id, to: target.unit.id, ranged: hasTag(def, 'ranged') });
      }
    } else if (order === 'advance') {
      move(u, Math.sign(target.unit.x - u.x), Infinity, target.dist - def.range);
    }
  }

  for (const [id, x] of newX) { const u = units.find((o) => o.id === id); if (u) u.x = x; }

  // Apply simultaneous damage, then remove the dead.
  for (const [id, d] of damage) { const u = units.find((o) => o.id === id); if (u) u.hp -= d; }
  s.units = units.filter((u) => {
    if (u.hp > 0) return true;
    if (u.side === 'player') {
      s.killed.player.push(u.id);
      s.frenzy = Math.min(B.frenzy.max, s.frenzy + B.frenzy.perKill);
      if (isCommander(u)) { s.commanderDied = true; s.morale += M.commanderDeath; } else s.morale += M.allyDeath;
    } else { s.killed.enemy++; s.morale += M.kill; }
    if (s.recordEvents) s.events.push({ t: 'death', id: u.id, side: u.side });
    return false;
  });
  s.morale = Math.max(0, Math.min(100, s.morale));

  // Healers (Babaylan) restore allies in radius.
  for (const h of s.units) {
    const hd = getDef(h.defId);
    if (hd.healPerSec <= 0) continue;
    for (const a of s.units) if (a.side === h.side && Math.abs(a.x - h.x) <= hd.healRadius) a.hp = Math.min(a.maxHp, a.hp + hd.healPerSec * dt);
  }

  // Knockback: Aswang at max Frenzy are immune; Large units resist.
  for (const [id, dx] of knock) {
    const u = s.units.find((o) => o.id === id);
    if (!u) continue;
    const d = getDef(u.defId);
    if (hasTag(d, 'frenzy') && s.frenzy >= B.frenzy.immuneAt) continue;
    push(s.units, u, hasTag(d, 'large') ? dx * B.knockbackLargeFactor : dx);
  }

  s.rngState = rng.getState();
  checkOutcome(s);
}

function checkOutcome(s: BattleState): void {
  const playerLeft = s.reserve.length > 0 || s.units.some((u) => u.side === 'player');
  const b = s.brood;
  const enemyLeft = b.budget > 0 || b.kapreLeft > 0 || b.queue.length > 0 || s.units.some((u) => u.side === 'enemy');
  if (!playerLeft) s.outcome = 'defeat';
  else if (!enemyLeft) s.outcome = 'victory';
  else if (s.time >= CAP_SECS) s.outcome = 'timeout';
}

export function resultOf(s: BattleState): BattleResult {
  if (!s.outcome) throw new Error('battle not finished');
  const soldiers = [...s.units.filter((u) => u.side === 'player' && !isCommander(u)), ...s.reserve];
  const hadCommander = s.commanderDied || s.units.some(isCommander);
  return {
    outcome: s.outcome, seed: s.seed, durationSecs: Math.round(s.time * 100) / 100,
    playerKilled: s.killed.player.filter((id) => id !== COMMANDER_ID),
    survivors: soldiers.map((u) => ({ id: u.id, defId: u.defId })),
    enemyKilled: s.killed.enemy,
    commander: !hadCommander ? 'none' : s.commanderDied ? 'dead' : 'alive',
    finalMorale: Math.round(s.morale),
  };
}

import { balance } from '../../data/types';
import { createRng, type Rng } from '../core/rng';
import { getDef, hasTag, SCENARIOS } from './defs';
import type { BattleCommand, BattleResult, BattleState, Order, Scenario, Unit } from './types';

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
  return {
    seed, rngState: seed >>> 0, time: 0, tick: 0,
    command: B.command.start, order: 'hold',
    frenzy: e.night ? B.frenzy.startNight : B.frenzy.start, night: e.night,
    reserve, units: [],
    brood: {
      budget: e.brood, kapreLeft: e.kapre, kapreWave: e.kapreWave, waveIndex: 0,
      nextWaveAt: e.firstWaveAt, waveInterval: e.waveInterval, baseWaveSize: e.baseWaveSize, queue: [], nextSpawnAt: 0,
    },
    nextId: 0, killed: { player: [], enemy: 0 }, outcome: undefined, recordEvents, events: [],
  };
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

export type CommandResult = 'ok' | 'no-command' | 'no-reserve' | 'field-full' | 'battle-over';

export function applyCommand(s: BattleState, cmd: BattleCommand): CommandResult {
  if (s.outcome) return 'battle-over';
  switch (cmd.type) {
    case 'order': s.order = cmd.order; return 'ok';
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

/** Advance the battle by one fixed step. Pure TypeScript: no Phaser, no DOM. */
export function step(s: BattleState, dt = STEP): void {
  if (s.outcome) return;
  s.time += dt;
  s.tick++;
  s.command = Math.min(B.command.cap, s.command + dt / B.command.regenPerSecs);
  s.frenzy = Math.max(0, s.frenzy - B.frenzy.decayPerSec * dt);
  const rng = createRng(s.seed, s.rngState);
  enemyAI(s, rng);

  const units = s.units;
  for (const u of units) u.prevX = u.x;
  const newX = new Map<string, number>();
  const damage = new Map<string, number>();

  const move = (u: Unit, dir: number, maxStep: number, stopAt?: number): void => {
    const def = getDef(u.defId);
    let stepLen = Math.min(def.move * frenzyMult(s, u.defId) * dt, maxStep);
    if (stopAt !== undefined) stepLen = Math.min(stepLen, Math.max(0, stopAt));
    // Blocked by the nearest unit ahead (snapshot positions, so unit order never matters).
    for (const o of units) {
      if (o === u) continue;
      const ahead = (o.x - u.x) * dir;
      if (ahead > 0) stepLen = Math.min(stepLen, Math.max(0, ahead - B.spacing));
    }
    const x = u.x + dir * stepLen;
    newX.set(u.id, Math.max(0, Math.min(B.fieldWidth, x)));
  };

  for (const u of units) {
    u.cooldown = Math.max(0, u.cooldown - dt);
    const def = getDef(u.defId);
    const order: Order = u.side === 'player' ? s.order : 'advance';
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
        for (const h of hits) damage.set(h.id, (damage.get(h.id) ?? 0) + damageFor(u, h, Math.abs(h.x - u.x), 1 + (rng.next() * 2 - 1) * B.damageVariance));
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
    } else s.killed.enemy++;
    if (s.recordEvents) s.events.push({ t: 'death', id: u.id, side: u.side });
    return false;
  });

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
  return {
    outcome: s.outcome, seed: s.seed, durationSecs: Math.round(s.time * 100) / 100,
    playerKilled: [...s.killed.player],
    survivors: [...s.units.filter((u) => u.side === 'player'), ...s.reserve].map((u) => ({ id: u.id, defId: u.defId })),
    enemyKilled: s.killed.enemy,
  };
}

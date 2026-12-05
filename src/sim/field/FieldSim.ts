import { balance } from '../../data/types';
import { getDef, hasTag } from '../battle/defs';
import { targetRank } from '../battle/matchups';
import { damageBetween, frenzyMultiplier } from '../battle/rules';
import { createRng, type Rng } from '../core/rng';
import { hash01 } from '../core/hash';
import type { BattleConfig, BattleOrder, FieldSetup, FieldSide, FieldState, MoraleState, Soldier, Withdrawal } from './types';

const F = balance.field;
const B = balance.battle;
const M = B.morale;
export const FIELD_STEP = 1 / B.stepHz;
export const COMMANDER = 'commander';
export const isOver = (s: FieldState): boolean => s.phase === 'victory' || s.phase === 'defeat' || s.phase === 'withdrawn';
const RANGED_FROM = 100; // units with at least this range stop and shoot instead of walking into melee
const isCommanderDef = (defId: string): boolean => hasTag(getDef(defId), 'commander');

/** Visual depth for a soldier on the thin ground band: a stable personal offset so a crowd stays readable; never used by movement or combat. */
const depthOf = (id: string): number => 1 + hash01(`${id}:y`) * (F.depth - 2);

function makeSoldier(group: string, index: number, defId: string, side: FieldSide, x: number): Soldier {
  const id = `${group}s${index}`;
  const hp = getDef(defId).hp;
  return { id, group, defId, side, hp, maxHp: hp, cooldown: 0, x, y: depthOf(id), px: x, moving: false };
}

/** Where a newly spawned soldier appears: around its side's base door, spread a little so a group is not one stack. */
const spawnX = (side: FieldSide, id: string, around: number): number => around + (hash01(`${id}:x`) - 0.5) * 2 * (side === 'player' ? F.spawnSpread : F.enemySpread);

const poolTotal = (pool: FieldSetup['enemy']['pool']): number => pool.reduce((n, p) => n + (p.soldiers ?? (p.regiments ?? 0) * (hasUnit(p.unit) ? getDef(p.unit).troops : 0)), 0);
function hasUnit(id: string): boolean { try { getDef(id); return true; } catch { return false; } }
/** Where the siege objective is on the lane: the enemy base's door (against the Aswang the Portal inside it; against a human faction the base itself, not a separate wall). */
export const objectiveX = (): number => F.enemySpawnX + 20;
/** The id the objective has in battle events (attacks and hits aimed at the Portal or base instead of a soldier). */
export const OBJECTIVE_ID = 'objective';

/**
 * Reject a battle configuration that cannot be run correctly rather than starting it with the wrong objective (spec section 9).
 * Returns the problems found; empty means valid. All three battle types are built; each needs exactly what its objective needs.
 */
export function validateBattle(setup: FieldSetup): string[] {
  const out: string[] = [];
  const b: BattleConfig = setup.battle ?? { type: 'FIELD_BATTLE', enemyFactionType: 'ASWANG' };
  if (b.type !== 'FIELD_BATTLE' && b.type !== 'SIEGE_ATTACK' && b.type !== 'SIEGE_DEFENSE') out.push(`unknown battle type ${String(b.type)}`);
  if (b.enemyFactionType !== 'ASWANG' && b.enemyFactionType !== 'HUMAN') out.push(`unknown enemy faction type ${String(b.enemyFactionType)}`);
  const leader = setup.enemy.leader, aswang = b.enemyFactionType === 'ASWANG';
  for (const p of setup.enemy.pool) {
    if (!hasUnit(p.unit)) out.push(`unknown enemy unit ${p.unit}`);
    const exactly = (p.soldiers !== undefined) !== (p.regiments !== undefined), v = p.soldiers ?? p.regiments;
    if (!exactly || v === undefined || !Number.isInteger(v) || v < 0) out.push(`enemy pool entry ${p.unit} needs exactly one whole number (0 or more) of regiments or soldiers`);
  }
  if (leader) {
    let def; try { def = getDef(leader.unit); } catch { out.push(`unknown leader unit ${leader.unit}`); }
    if (def && aswang && !hasTag(def, 'aswang_lord')) out.push(`an Aswang battle needs the Aswang Lord as its leader, not ${leader.unit}`);
    if (def && !aswang && !hasTag(def, 'commander')) out.push(`a human battle needs a Commander as its leader, not ${leader.unit}`);
  }
  const needsLeader = !!setup.battle && (b.type === 'FIELD_BATTLE' || b.type === 'SIEGE_ATTACK');
  if (needsLeader && !leader) out.push(`${b.type} against ${b.enemyFactionType} needs an enemy leader`);
  const obj = setup.baseObjective;
  if (b.type === 'SIEGE_ATTACK') {
    const want = aswang ? 'portal' : 'base';
    if (!obj) out.push(`a siege attack against ${b.enemyFactionType} needs a ${want} to destroy`);
    else { if (obj.kind !== want) out.push(`a siege attack against ${b.enemyFactionType} destroys the ${want}, not the ${obj.kind}`); if (!Number.isFinite(obj.hp) || obj.hp <= 0) out.push('the siege objective needs positive health'); }
  } else if (obj) out.push(`only a siege attack has a ${obj.kind} objective`);
  if (b.type === 'SIEGE_DEFENSE' && aswang) { if (!setup.defense || !Number.isFinite(setup.defense.durationSecs) || setup.defense.durationSecs <= 0) out.push('a siege defense against the Aswang needs a positive defense timer'); }
  else if (setup.defense) out.push('only a siege defense against the Aswang has a defense timer');
  if (b.type === 'SIEGE_DEFENSE' && !aswang && poolTotal(setup.enemy.pool) <= 0) out.push('a siege defense against a human faction needs an attacking army with at least one committed troop (an empty army is refused)');
  return out;
}

/** A fresh battle in the Ready state: an EMPTY battlefield, nothing of either side on it yet. */
export function createField(setup: FieldSetup, seed = 1, recordEvents = false): FieldState {
  const problems = validateBattle(setup);
  if (problems.length) throw new Error(`invalid battle: ${problems.join('; ')}`);
  const s: FieldState = {
    battle: setup.battle ?? { type: 'FIELD_BATTLE', enemyFactionType: 'ASWANG' }, leaderDead: false, undeployedAfterLeaderDeath: setup.enemy.undeployedAfterLeaderDeath ?? 'deploy',
    time: 0, tick: 0, width: F.width, depth: F.depth, phase: 'ready', order: 'hold',
    command: setup.command.start, commandCap: setup.command.cap, commandRegen: setup.command.regenPerSecs, killReward: setup.command.killRewardFactor ?? 0,
    morale: setup.cohesion ?? 100, rallyCooldown: 0, commanderDied: false, hasCommander: setup.player.some((p) => isCommanderDef(p.unit) && p.available > 0),
    reserve: [], disabled: setup.player.filter((p) => p.enabled === false).map((p) => p.unit), soldiers: [], spawning: [], deployCount: 0,
    night: setup.enemy.night,
    brood: { pool: setup.enemy.pool.map((p) => ({ unit: p.unit, left: p.soldiers ?? (p.regiments ?? 0) * getDef(p.unit).troops })), waveIndex: 0, nextWaveAt: setup.enemy.firstWaveAt, waveInterval: setup.enemy.waveInterval, waveIntervalJitter: setup.enemy.waveIntervalJitter, baseWaveSize: setup.enemy.baseWaveSize, waveJitter: setup.enemy.waveJitter },
    committed: poolTotal(setup.enemy.pool), baseObjective: setup.baseObjective ? { kind: setup.baseObjective.kind, hp: setup.baseObjective.hp, maxHp: setup.baseObjective.maxHp ?? setup.baseObjective.hp, x: setup.baseObjective.x ?? objectiveX() } : undefined,
    defenseTimer: setup.defense?.durationSecs, defenseDuration: setup.defense?.durationSecs,
    seed, rngState: seed >>> 0, frenzy: setup.enemy.night ? B.frenzy.startNight : B.frenzy.start, killed: { player: 0, enemy: 0 }, recordEvents, events: [],
  };
  let n = 0;
  for (const p of setup.player) for (let i = 0; i < p.available; i++) s.reserve.push({ id: `p${++n}`, defId: p.unit, troops: p.troops ?? getDef(p.unit).troops });
  if (setup.enemy.leader) {
    const l = makeSoldier('lord', 1, setup.enemy.leader.unit, 'enemy', setup.enemy.leader.x);
    s.soldiers.push(l); s.leaderId = l.id;
  }
  (setup.placed ?? []).forEach((e, g) => {
    for (let i = 1; i <= (e.count ?? 1); i++) s.soldiers.push(makeSoldier(`e${g + 1}`, i, e.unit, 'enemy', spawnX('enemy', `e${g + 1}s${i}`, e.x)));
  });
  return s;
}

/** Living soldiers on the field plus those still walking out of their base: the number shown as "Soldiers on field N". There is no limit. */
export const onFieldSoldiers = (s: FieldState, side?: FieldSide): number =>
  s.soldiers.filter((o) => !side || o.side === side).length + s.spawning.filter((j) => !side || j.side === side).reduce((n, j) => n + j.left, 0);
/** Groups (regiments) of this type still available to deploy. */
export const remaining = (s: FieldState, defId: string): number => s.reserve.filter((r) => r.defId === defId).length;
export const broodLeft = (s: FieldState): number => s.brood.pool.reduce((n, p) => n + p.left, 0);
/** Enemy troops on the field or walking out, not counting the leader. */
export const enemyTroopsOnField = (s: FieldState): number => s.soldiers.filter((o) => o.side === 'enemy' && o.id !== s.leaderId).length + s.spawning.filter((j) => j.side === 'enemy').reduce((n, j) => n + j.left, 0);
/** Enemy troops still to be deployed that count towards the objective (none once deployment has stopped after the leader's death). */
export const enemyUndeployed = (s: FieldState): number => (s.leaderDead && s.undeployedAfterLeaderDeath === 'stop' ? 0 : broodLeft(s));
/** The player's remaining troops for the HUD: on the field, walking out, and still in reserve (the Commander is not a troop). */
export const playerTroops = (s: FieldState): number => s.soldiers.filter((o) => o.side === 'player' && !isCommanderDef(o.defId)).length + s.spawning.filter((j) => j.side === 'player' && !isCommanderDef(j.defId)).reduce((n, j) => n + j.left, 0) + s.reserve.filter((r) => !isCommanderDef(r.defId)).reduce((n, r) => n + r.troops, 0);

export function moraleOf(s: FieldState): MoraleState {
  return s.morale < M.brokenBelow ? 'broken' : s.morale < M.shakenBelow ? 'shaken' : 'steady';
}

export type DeployResult = 'ok' | 'battle-over' | 'disabled' | 'no-reserve' | 'no-command';

/** Why a deploy button is unavailable, in words for the UI. */
export const DEPLOY_REASON: Record<Exclude<DeployResult, 'ok'>, string> = {
  'battle-over': 'BATTLE OVER', disabled: 'DISABLED', 'no-reserve': 'NONE LEFT', 'no-command': 'NEED COMMAND',
};

function plan(s: FieldState, defId: string): { result: DeployResult; index?: number; cost?: number } {
  if (isOver(s) || s.phase === 'resetting') return { result: 'battle-over' };
  if (s.disabled.includes(defId)) return { result: 'disabled' };
  const index = s.reserve.findIndex((r) => r.defId === defId);
  if (index < 0) return { result: 'no-reserve' };
  const cost = getDef(defId).deployCost;
  if (s.command < cost) return { result: 'no-command' };
  return { result: 'ok', index, cost };
}

/** What deploying this unit would do right now, without doing it (for greying out buttons). */
export const canDeploy = (s: FieldState, defId: string): DeployResult => plan(s, defId).result;

/** Deploy one group of this type: its soldiers walk out of the player's LEFT base one by one. Costs Command, never Gold. */
export function deployRegiment(s: FieldState, defId: string): DeployResult {
  const p = plan(s, defId);
  if (p.result !== 'ok' || p.index === undefined || p.cost === undefined) return p.result;
  const entry = s.reserve[p.index];
  if (!entry) return 'no-reserve';
  s.command -= p.cost;
  s.reserve.splice(p.index, 1);
  s.deployCount++;
  s.spawning.push({ group: entry.id, defId, side: 'player', left: entry.troops, nextAt: s.time, index: 1 });
  if (s.phase === 'ready') s.phase = 'active';
  return 'ok';
}

export type RallyResult = 'ok' | 'battle-over' | 'on-cooldown' | 'no-commander';

export type FieldCommand =
  | { type: 'order'; order: BattleOrder }
  | { type: 'rally' }
  /** Leave the battle (SPEC §4.2 Withdraw): only offered to the attacker of a committed campaign field battle. */
  | { type: 'withdraw' };

/** The Rally ability: the commander steadies the army (+morale), then needs the cooldown (SPEC §5.5, §5.10). */
export function rally(s: FieldState): RallyResult {
  if (isOver(s) || s.phase === 'resetting') return 'battle-over';
  if (!s.soldiers.some((o) => o.side === 'player' && isCommanderDef(o.defId))) return 'no-commander';
  if (s.rallyCooldown > 0) return 'on-cooldown';
  s.morale = Math.min(100, s.morale + M.rally);
  s.rallyCooldown = B.commanderCooldownSecs;
  if (s.recordEvents) s.events.push({ t: 'rally' });
  return 'ok';
}

export function applyFieldCommand(s: FieldState, cmd: FieldCommand): boolean {
  if (isOver(s) || s.phase === 'resetting') return false;
  switch (cmd.type) {
    case 'rally': return rally(s) === 'ok';
    case 'order':
      s.order = cmd.order;
      return true;
    case 'withdraw': withdraw(s); return s.phase === 'withdrawn';
  }
}

/** Test and tooling helper (the LOSE 3 debug button was dropped): take `count` soldiers of a side (never the commander), the front-most first; returns how many were removed. */
export function loseSoldiers(s: FieldState, side: FieldSide, count: number): number {
  const dir = side === 'player' ? -1 : 1; // front-most = furthest toward the enemy
  const victims = s.soldiers.filter((o) => o.side === side && !isCommanderDef(o.defId)).sort((a, b) => dir * (a.x - b.x) || (a.id < b.id ? -1 : 1)).slice(0, count);
  const ids = new Set(victims.map((v) => v.id));
  s.soldiers = s.soldiers.filter((o) => !ids.has(o.id));
  for (const v of victims) { s.killed[side]++; applyMoraleForDeath(s, v); if (s.recordEvents) s.events.push({ t: 'death', id: v.id, side }); }
  return victims.length;
}

/**
 * Withdraw (SPEC §4.2), kept for a later 'leave the battle' feature (RETREAT no longer triggers it, director): the battle ends. Soldiers within `withdrawSafeRadius` of the player's base escape; every other soldier is lost
 * with a 50% chance (seeded), the commander included (director: it is random). Soldiers still walking out of the base escape. Undeployed units never left the reserve.
 */
export function withdraw(s: FieldState): void {
  if (isOver(s) || s.phase === 'resetting') return;
  const rng = createRng(s.seed, s.rngState);
  const byGroup: Record<string, number> = {}; for (const j of s.spawning) if (j.side === 'player' && j.left > 0) byGroup[j.group] = (byGroup[j.group] ?? 0) + j.left;
  let escaped = s.spawning.filter((j) => j.side === 'player').reduce((n, j) => n + j.left, 0), lost = 0;
  for (const u of [...s.soldiers]) {
    if (u.side !== 'player') continue;
    const safe = u.x - F.playerSpawnX <= B.withdrawSafeRadius;
    if (safe || !rng.chance(0.5)) { escaped++; byGroup[u.group] = (byGroup[u.group] ?? 0) + 1; continue; }
    lost++; s.killed.player++;
    if (isCommanderDef(u.defId)) s.commanderDied = true;
    s.soldiers = s.soldiers.filter((o) => o.id !== u.id);
    if (s.recordEvents) s.events.push({ t: 'death', id: u.id, side: 'player' });
  }
  s.soldiers = s.soldiers.filter((o) => o.side !== 'player'); // the surviving army leaves the field
  s.spawning = s.spawning.filter((j) => j.side !== 'player');
  s.rngState = rng.getState();
  s.withdrawal = { escaped, lost, byGroup };
  s.phase = 'withdrawn';
}

function applyMoraleForDeath(s: FieldState, dead: Soldier): void {
  if (dead.side === 'player') {
    s.frenzy = Math.min(B.frenzy.max, s.frenzy + B.frenzy.perKill);
    if (isCommanderDef(dead.defId)) { s.commanderDied = true; s.morale += M.commanderDeath; } else s.morale += M.allyDeath;
  } else s.morale += M.kill;
  s.morale = Math.max(0, Math.min(100, s.morale));
}

/** Enemy troops not yet eliminated: on the field, walking out, or counted as still to deploy. This is the committed army's remaining strength. */
export const enemyCommittedRemaining = (s: FieldState): number => enemyTroopsOnField(s) + enemyUndeployed(s);

/**
 * Has the player achieved the battle's objective? (Spec sections 2.1 and 10.) Derived from the battle type and the enemy faction type:
 *  - Field vs Aswang: the Aswang Lord is dead. Field vs human: the Commander is dead AND all enemy troops are eliminated (both).
 *  - Siege Attack: the Portal's (Aswang) or the enemy base's (human) health has reached zero. The leader's death does not matter.
 *  - Siege Defense vs Aswang: the timer has run out. Siege Defense vs human: every committed enemy troop is eliminated (the Commander's death alone does not count).
 * A setup with no enemy leader and no siege configuration keeps the original rule: no enemies on the field and none left to send.
 * Whether a defender still survives is the defeat evaluator's business: `evaluate` always asks it first.
 */
export function objectiveMet(s: FieldState): boolean {
  switch (s.battle.type) {
    case 'SIEGE_ATTACK': return !!s.baseObjective && s.baseObjective.hp <= 0;
    case 'SIEGE_DEFENSE': return s.battle.enemyFactionType === 'ASWANG' ? (s.defenseTimer ?? Infinity) <= 0 : s.committed > 0 && enemyCommittedRemaining(s) <= 0;
    default:
      if (!s.leaderId) return enemyTroopsOnField(s) === 0 && s.soldiers.every((o) => o.side !== 'enemy') && broodLeft(s) <= 0;
      if (s.battle.enemyFactionType === 'ASWANG') return s.leaderDead;
      return s.leaderDead && enemyTroopsOnField(s) === 0 && enemyUndeployed(s) <= 0;
  }
}

/**
 * Has the player been defeated? Field and Siege Attack: all player units are eliminated (spec 6.1, 6.2). Siege Defense: all defending troops are
 * eliminated while the objective is still open (timer running / committed enemy troops remaining, 6.3, 6.4). The player's Commander dying never
 * decides it by itself. Units still walking out and groups still deployable count as surviving, so a battle never ends while the player can
 * still bring troops (without regeneration, Command you cannot refill is gone for good).
 */
export function playerEliminated(s: FieldState): boolean {
  const canStillDeploy = s.reserve.some((r) => !s.disabled.includes(r.defId) && (s.command >= getDef(r.defId).deployCost || s.commandRegen > 0));
  return s.deployCount > 0 && onFieldSoldiers(s, 'player') === 0 && !canStillDeploy;
}

/**
 * Settle the battle once per update, victory and defeat evaluated separately, and only while the battle is active (so the result is reached once
 * and nothing is evaluated after it). If both are true in the same update (the last defender and the objective fall together, or the timer ends
 * as the last defender falls) the result is DEFEAT: a deterministic rule that never silently awards victory (flagged for approval).
 */
export function evaluate(s: FieldState): void {
  if (s.phase !== 'active') return;
  const won = objectiveMet(s), lost = playerEliminated(s);
  if (lost) s.phase = 'defeat'; else if (won) s.phase = 'victory';
}

/** Nearest opposing soldier by horizontal distance (ties: closer in visual depth, then id), for movement and stand-off decisions. */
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

/**
 * Send the next random swarm out of the right-hand base (SPEC §4.2): size = base + floor(Frenzy/25) + 2 at night + random 0..jitter, each
 * unit drawn at random from what is left of the Aswang army (weighted by how many remain). The gap to the next swarm is random too.
 * A cleared field pulls the next swarm forward. Everything is seeded, so a seed replays the same swarms.
 */
function sendWaves(s: FieldState, rng: Rng): void {
  const b = s.brood;
  if (broodLeft(s) <= 0 || (s.leaderDead && s.undeployedAfterLeaderDeath === 'stop')) return;
  if (enemyTroopsOnField(s) === 0 && b.nextWaveAt - s.time > B.clearFieldWaveDelaySecs) b.nextWaveAt = s.time + B.clearFieldWaveDelaySecs;
  if (s.time < b.nextWaveAt) return;
  const size = b.baseWaveSize + Math.floor(s.frenzy / B.frenzy.stepSize) + (s.night ? 2 : 0) + rng.int(0, b.waveJitter);
  b.waveIndex++;
  let at = s.time;
  for (let i = 1; i <= size && broodLeft(s) > 0; i++) {
    let pick = rng.int(1, broodLeft(s));
    const entry = b.pool.find((p) => (pick -= p.left) <= 0) ?? (b.pool.find((p) => p.left > 0) as { unit: string; left: number });
    entry.left--;
    s.spawning.push({ group: `w${b.waveIndex}n${i}`, defId: entry.unit, side: 'enemy', left: 1, nextAt: at, index: 1 });
    at += F.spawnIntervalSecs;
  }
  b.nextWaveAt += Math.max(B.clearFieldWaveDelaySecs, b.waveInterval + rng.int(-b.waveIntervalJitter, b.waveIntervalJitter));
}

/** Advance the battlefield by one fixed step. Pure TypeScript: no Phaser, no DOM. Nothing moves until the battle is Active. */
export function stepField(s: FieldState, dt = FIELD_STEP): void {
  if (isOver(s) || s.phase === 'resetting') return;
  if (s.phase !== 'active') { for (const u of s.soldiers) { u.px = u.x; u.moving = false; } return; }
  s.time += dt;
  s.tick++;
  if (s.commandRegen > 0) s.command = Math.min(s.commandCap, s.command + dt / s.commandRegen);
  s.frenzy = Math.max(0, s.frenzy - B.frenzy.decayPerSec * dt);
  s.rallyCooldown = Math.max(0, s.rallyCooldown - dt);
  if (s.defenseTimer !== undefined) s.defenseTimer = Math.max(0, s.defenseTimer - dt); // Siege Defense vs Aswang: the survival timer
  const rng = createRng(s.seed, s.rngState);

  // 0. The Aswang's army walks out of the right-hand base in waves.
  sendWaves(s, rng);

  // 1. Spawning: a deployed soldier walks out of its base door, one at a time.
  for (const j of s.spawning) {
    while (j.left > 0 && s.time >= j.nextAt) {
      const sol = makeSoldier(j.group, j.index, j.defId, j.side, 0);
      sol.x = sol.px = spawnX(j.side, sol.id, j.side === 'player' ? F.playerSpawnX : F.enemySpawnX);
      s.soldiers.push(sol);
      j.left--; j.index++; j.nextAt += F.spawnIntervalSecs;
    }
  }
  s.spawning = s.spawning.filter((j) => j.left > 0);

  // 2. Morale: a Terror monster near the army drains it; a Magic unit on the field halves that (SPEC §5.2 "-Terror").
  const players = s.soldiers.filter((o) => o.side === 'player'), enemies = s.soldiers.filter((o) => o.side === 'enemy');
  if (enemies.some((e) => hasTag(getDef(e.defId), 'terror') && players.some((p) => Math.abs(p.x - e.x) <= M.terrorRadius))) {
    const eased = players.some((p) => getDef(p.defId).classId === 'magic');
    s.morale = Math.max(0, s.morale - M.terrorPerSec * dt * (eased ? M.supportTerrorFactor : 1));
  }
  const shaken = s.morale < M.shakenBelow, broken = s.morale < M.brokenBelow;

  // 3. Movement: every soldier marches on its own to its nearest foe. Nobody blocks anybody, so the whole army reaches the front.
  for (const u of s.soldiers) {
    u.px = u.x; u.moving = false;
    const def = getDef(u.defId);
    const player = u.side === 'player';
    let order: BattleOrder = player ? s.order : 'charge'; // the Aswang always press forward
    if (player && broken) { if (u.hp < u.maxHp * M.fleeHpFraction) order = 'retreat'; else if (order === 'charge') order = 'hold'; } // Broken: the wounded flee, the rest ignore CHARGE
    if (order === 'hold') continue;
    const speed = def.move * frenzyMultiplier(def, s.frenzy) * (player && shaken ? M.shakenSpeed : 1) * dt;
    if (order === 'retreat') {
      if (u.x > F.playerSpawnX) { u.x = Math.max(F.playerSpawnX, u.x - speed); u.moving = true; }
      continue;
    }
    const near = nearestFoe(player ? enemies : players, u.x, u.y);
    const alive = player && s.baseObjective && s.baseObjective.hp > 0 ? s.baseObjective : undefined;
    const obj = alive && (!near || Math.abs(alive.x - u.x) < near.dx) ? alive : undefined; // a siege army goes for the Portal or base when it is nearer than any enemy soldier (it never walks past it), and fights soldiers that are nearer
    const towards = obj ? Math.sign(obj.x - u.x) || 1 : near ? Math.sign(near.foe.x - u.x) : (player ? 1 : -1);
    const room = obj ? Math.abs(obj.x - u.x) - standOff(u, def.range) : near ? near.dx - standOff(u, def.range) : Infinity;
    if (room > 0) {
      const step = Math.min(speed, room);
      u.x = Math.max(0, Math.min(s.width, u.x + towards * step));
      u.moving = step > 0;
    }
  }

  // 4. Combat: every soldier within reach of a foe attacks it (classic per-unit melee and ranged combat). Targets in reach are ordered by
  // class matchup first (advantaged classes first, src/data/matchups.json), then by distance.
  const damage = new Map<string, number>();
  let objectiveDamage = 0;
  const hits: { from: string; to: string; dmg: number }[] = [];
  // RETREAT (director): units disengage, turn back and run to the base; they do not fight while running. Once at the base they stand and defend it.
  const disengaging = (u: Soldier) => u.side === 'player' && s.order === 'retreat' && u.x > F.playerSpawnX + 2;
  const fleeing = (u: Soldier) => u.side === 'player' && broken && u.hp < u.maxHp * M.fleeHpFraction;
  for (const u of s.soldiers) {
    u.cooldown = Math.max(0, u.cooldown - dt);
    if (fleeing(u) || disengaging(u) || u.cooldown > 0) continue;
    const def = getDef(u.defId);
    const foes = u.side === 'player' ? enemies : players;
    const inReach = foes.filter((f) => Math.abs(f.x - u.x) <= def.range);
    if (!inReach.length) {
      // No enemy soldier in reach: a siege army strikes the Portal or base if it is in reach (soldiers in reach are always fought first; unapproved priority).
      const o = s.baseObjective;
      if (u.side === 'player' && o && o.hp > 0 && Math.abs(o.x - u.x) <= def.range) {
        const dealt = def.dmg * (1 + (rng.next() * 2 - 1) * B.damageVariance) * (shaken ? M.shakenDamage : 1); objectiveDamage += dealt;
        u.cooldown = 1 / (def.atkPerSec * frenzyMultiplier(def, s.frenzy));
        if (s.recordEvents) { s.events.push({ t: 'attack', from: u.id, to: OBJECTIVE_ID, ranged: hasTag(def, 'ranged') }); hits.push({ from: u.id, to: OBJECTIVE_ID, dmg: dealt }); } // the soldier swings or shoots at it, so the picture shows the attack
      }
      continue;
    }
    inReach.sort((a, b) => targetRank(def, getDef(a.defId)) - targetRank(def, getDef(b.defId)) || Math.abs(a.x - u.x) - Math.abs(b.x - u.x) || Math.abs(a.y - u.y) - Math.abs(b.y - u.y) || (a.id < b.id ? -1 : 1));
    const weak = u.side === 'player' && shaken ? M.shakenDamage : 1;
    for (const f of inReach.slice(0, def.cleave)) {
      const dmg = damageBetween(def, getDef(f.defId), Math.abs(f.x - u.x), (1 + (rng.next() * 2 - 1) * B.damageVariance) * weak);
      damage.set(f.id, (damage.get(f.id) ?? 0) + dmg);
      if (s.recordEvents) hits.push({ from: u.id, to: f.id, dmg });
      if (def.aoe) {
        // Area of effect: everything of the opposing side near the struck target also takes a share of the damage.
        for (const o of foes) {
          if (o.id === f.id || Math.abs(o.x - f.x) > def.aoe.radius) continue;
          const sd = damageBetween(def, getDef(o.defId), Math.abs(o.x - u.x), (1 + (rng.next() * 2 - 1) * B.damageVariance) * weak) * def.aoe.splash;
          damage.set(o.id, (damage.get(o.id) ?? 0) + sd);
          if (s.recordEvents) hits.push({ from: u.id, to: o.id, dmg: sd });
        }
        if (s.recordEvents) s.events.push({ t: 'aoe', x: f.x, radius: def.aoe.radius });
      }
    }
    u.cooldown = 1 / (def.atkPerSec * frenzyMultiplier(def, s.frenzy));
    if (s.recordEvents) s.events.push({ t: 'attack', from: u.id, to: (inReach[0] as Soldier).id, ranged: hasTag(def, 'ranged') });
  }
  if (s.baseObjective && objectiveDamage > 0) s.baseObjective.hp = Math.max(0, s.baseObjective.hp - objectiveDamage);
  for (const h of hits) s.events.push({ t: 'hit', ...h });
  for (const u of s.soldiers) u.hp -= damage.get(u.id) ?? 0;
  const dead = s.soldiers.filter((u) => u.hp <= 0);
  if (dead.length) {
    s.soldiers = s.soldiers.filter((u) => u.hp > 0);
    for (const d of dead) { if (d.id === s.leaderId) s.leaderDead = true; else if (d.side === 'enemy' && s.killReward > 0) s.command = Math.min(s.commandCap, s.command + s.killReward * getDef(d.defId).deployCost); s.killed[d.side]++; applyMoraleForDeath(s, d); if (s.recordEvents) s.events.push({ t: 'death', id: d.id, side: d.side }); }
  }
  // Healers restore allies in reach. A healing unit is one source: its aura heals an ally once, however it was built; separate sources stack.
  for (const h of s.soldiers) {
    const hd = getDef(h.defId);
    if (hd.healPerSec <= 0) continue;
    for (const a of s.soldiers) if (a.side === h.side && Math.abs(a.x - h.x) <= hd.healRadius) a.hp = Math.min(a.maxHp, a.hp + hd.healPerSec * dt);
  }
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
  /** Soldiers that live on in the campaign army: those alive, escaped or never deployed (the commander is separate). */
  survivors: number;
  commander: 'alive' | 'dead' | 'none';
  finalMorale: number;
  withdrawal?: Withdrawal;
  /** Campaign Cohesion change to write back (SPEC §4.3): +10 win, -20 loss, -10 withdraw. */
  cohesionDelta: number;
}

export function resultOf(s: FieldState): FieldResult {
  const delta = s.phase === 'victory' ? B.cohesion.win : s.phase === 'defeat' ? B.cohesion.loss : s.phase === 'withdrawn' ? B.cohesion.withdraw : 0;
  const alive = s.soldiers.filter((o) => o.side === 'player' && !isCommanderDef(o.defId)).length + s.reserve.filter((r) => !isCommanderDef(r.defId)).reduce((n, r) => n + r.troops, 0);
  const escaped = s.withdrawal?.escaped ?? 0;
  return {
    phase: s.phase, durationSecs: Math.round(s.time * 100) / 100, playerKilled: s.killed.player, enemyKilled: s.killed.enemy,
    survivors: alive + escaped, commander: !s.hasCommander ? 'none' : s.commanderDied ? 'dead' : 'alive', finalMorale: Math.round(s.morale),
    withdrawal: s.withdrawal, cohesionDelta: delta,
  };
}

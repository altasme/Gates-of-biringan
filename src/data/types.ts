import balanceJson from './balance.json';
import stringsJson from './strings/en.json';

export interface Balance {
  field: { width: number; depth: number; playerSpawnX: number; enemySpawnX: number; soldierSpeedFactor: number; spawnSpread: number; meleeStandMin: number; meleeStandSpan: number; rangedStandFactor: number; spawnIntervalSecs: number; enemySpread: number };
  army: { maxSoldiers: number };
  battle: {
    fieldWidth: number; fieldHeight: number; stepHz: number; onFieldCap: number;
    command: { start: number; regenPerSecs: number; cap: number };
    commanderCooldownSecs: number; withdrawSafeRadius: number; autoresolveCapMinutes: number;
    baseXPlayer: number; baseXEnemy: number; spacing: number; meleeThreshold: number;
    frenzy: { start: number; startNight: number; perKill: number; decayPerSec: number; stepSize: number; bonusPerStep: number; max: number; immuneAt: number };
    spawnIntervalSecs: number; damageVariance: number; clearFieldWaveDelaySecs: number; knockbackLargeFactor: number;
    cohesion: { win: number; loss: number; withdraw: number };
    morale: { shakenBelow: number; brokenBelow: number; shakenDamage: number; shakenSpeed: number; allyDeath: number; commanderDeath: number; kill: number; terrorPerSec: number; terrorRadius: number; supportTerrorFactor: number; rally: number; fleeHpFraction: number };
  };
  render: { fpsCap: number };
}

export const balance: Balance = balanceJson;
export type StringKey = keyof typeof stringsJson;
export const t = (key: StringKey): string => stringsJson[key];

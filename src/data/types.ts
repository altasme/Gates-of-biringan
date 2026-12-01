import balanceJson from './balance.json';
import stringsJson from './strings/en.json';

export interface Balance {
  army: { maxSoldiers: number };
  battle: {
    fieldWidth: number; fieldHeight: number; stepHz: number; onFieldCap: number;
    command: { start: number; regenPerSecs: number; cap: number };
    commanderCooldownSecs: number; withdrawSafeRadius: number; autoresolveCapMinutes: number;
    baseXPlayer: number; baseXEnemy: number; spacing: number; meleeThreshold: number;
    frenzy: { start: number; startNight: number; perKill: number; decayPerSec: number; stepSize: number; bonusPerStep: number; max: number };
    enemyOnFieldCap: number; spawnIntervalSecs: number; damageVariance: number; clearFieldWaveDelaySecs: number;
  };
  render: { fpsCap: number };
}

export const balance: Balance = balanceJson;
export type StringKey = keyof typeof stringsJson;
export const t = (key: StringKey): string => stringsJson[key];

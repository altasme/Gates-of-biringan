import balanceJson from './balance.json';
import stringsJson from './strings/en.json';

export interface Balance {
  army: { maxSoldiers: number };
  battle: {
    fieldWidth: number; fieldHeight: number; stepHz: number; onFieldCap: number;
    command: { start: number; regenPerSecs: number; cap: number };
    commanderCooldownSecs: number; withdrawSafeRadius: number; autoresolveCapMinutes: number;
  };
  render: { fpsCap: number };
}

export const balance: Balance = balanceJson;
export type StringKey = keyof typeof stringsJson;
export const t = (key: StringKey): string => stringsJson[key];

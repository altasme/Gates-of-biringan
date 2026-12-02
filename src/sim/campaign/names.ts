import { hash01 } from '../core/hash';
import namesJson from '../../data/settlementNames.json';

interface Pool { starts: string[]; mids: string[]; ends: string[] }
const POOLS = (namesJson as unknown as { factions: Record<string, Pool> }).factions;
export const NAME_MAX = 32;
const pick = <T,>(a: T[], seed: string): T => a[Math.floor(hash01(seed) * a.length) % a.length]!;

/**
 * A placeholder settlement name: deterministic from the campaign seed, the settlement id and the faction's syllable pool, and unique among `taken`.
 * Called ONCE when a settlement is created; the result is stored in the state, so names never change on load. Not historical, not authentic.
 */
export function generateSettlementName(seed: number, id: string, faction: string, taken: ReadonlySet<string> = new Set()): string {
  const pool = POOLS[faction] ?? POOLS.pintado!;
  for (let attempt = 0; attempt < 40; attempt++) {
    const k = `${seed}:${id}:${attempt}`, mid = hash01(`${k}:m`) < 0.6 ? pick(pool.mids, `${k}:mid`) : '';
    const name = pick(pool.starts, `${k}:s`) + mid + pick(pool.ends, `${k}:e`);
    if (!taken.has(name)) return name;
  }
  return `${id}`; // pools exhausted: the id is unique by construction
}

/** A designed name (from story data) or a player rename must be non-empty plain text of at most NAME_MAX characters. */
export function cleanName(raw: string): string | undefined {
  const n = raw.replace(/\s+/g, ' ').trim(); return n.length >= 1 && n.length <= NAME_MAX ? n : undefined;
}

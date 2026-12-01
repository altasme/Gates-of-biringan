/** Seeded RNG (mulberry32). All simulation randomness must come from here (SPEC §6.3). */
export interface Rng {
  /** Float in [0, 1). */
  next(): number;
  /** Integer in [min, max] inclusive. */
  int(min: number, max: number): number;
  /** True with the given probability (0..1). */
  chance(p: number): boolean;
  /** Pick one element; throws on an empty array. */
  pick<T>(items: readonly T[]): T;
  /** Current internal state, so it can be stored in saves and resumed. */
  getState(): number;
}

export function createRng(seed: number, state?: number): Rng {
  let a = (state ?? seed) >>> 0;
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    chance: (p) => next() < p,
    pick: (items) => {
      if (items.length === 0) throw new Error('rng.pick: empty array');
      return items[Math.floor(next() * items.length)] as (typeof items)[number];
    },
    getState: () => a,
  };
}

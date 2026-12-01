/** Deterministic incrementing ids. The counter lives in sim state so it is saved and replayed. */
export interface IdGen {
  next(prefix: string): string;
  getCounter(): number;
}

export function createIdGen(start = 0): IdGen {
  let n = start;
  return { next: (prefix) => `${prefix}_${++n}`, getCounter: () => n };
}

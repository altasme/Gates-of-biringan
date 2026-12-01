/** Raw key/value persistence. Web: IndexedDB. Android (Phase 2+): Capacitor Filesystem. Never localStorage. */
export interface SaveStorage {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
  keys(): Promise<string[]>;
}

export class MemorySaveStorage implements SaveStorage {
  readonly data = new Map<string, string>();
  async get(key: string) { return this.data.get(key); }
  async set(key: string, value: string) { this.data.set(key, value); }
  async delete(key: string) { this.data.delete(key); }
  async keys() { return [...this.data.keys()]; }
}

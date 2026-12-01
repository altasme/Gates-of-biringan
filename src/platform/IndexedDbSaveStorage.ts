import type { SaveStorage } from './SaveStorage';

const STORE = 'saves';

export class IndexedDbSaveStorage implements SaveStorage {
  private dbPromise: Promise<IDBDatabase> | undefined;

  constructor(private readonly dbName = 'gates-of-biringan', private readonly factory: IDBFactory = indexedDB) {}

  private db(): Promise<IDBDatabase> {
    this.dbPromise ??= new Promise((resolve, reject) => {
      const req = this.factory.open(this.dbName, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return this.dbPromise;
  }

  private async run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await this.db();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      // Resolve on transaction completion so writes are durable before we report success.
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  get(key: string) { return this.run<string | undefined>('readonly', (s) => s.get(key)); }
  async set(key: string, value: string) { await this.run('readwrite', (s) => s.put(value, key)); }
  async delete(key: string) { await this.run('readwrite', (s) => s.delete(key)); }
  async keys() { return (await this.run<IDBValidKey[]>('readonly', (s) => s.getAllKeys())).map(String); }
}

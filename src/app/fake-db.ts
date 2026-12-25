/// <reference lib="esnext" />
// Tests only: the Db of db.ts in memory. `refuse` = the browser takes and gives nothing (no room, private mode).
import type { Db, StoreName } from './db';

export class FakeDb implements Db {
  refuse = false;
  readonly stores: Record<StoreName, Map<string, unknown>> = { posts: new Map(), pending: new Map() };
  private check(): void { if (this.refuse) throw new Error('quota'); }
  async get<T>(store: StoreName, key: string): Promise<T | undefined> {
    this.check();
    return structuredClone(this.stores[store].get(key)) as T | undefined;
  }
  async all<T>(store: StoreName): Promise<T[]> {
    this.check();
    return structuredClone(Array.from(this.stores[store].values())) as T[];
  }
  async change<T>(store: StoreName, key: string, edit: (old: T | undefined) => T | undefined): Promise<void> {
    this.check();
    const next = edit(structuredClone(this.stores[store].get(key)) as T | undefined);
    if (next === undefined) this.stores[store].delete(key); else this.stores[store].set(key, structuredClone(next));
  }
  async clear(): Promise<void> { this.check(); this.stores.posts.clear(); this.stores.pending.clear(); }
}

/** localStorage in memory, with the calls this app makes. */
export class FakeStorage implements Storage {
  private m = new Map<string, string>();
  get length(): number { return this.m.size; }
  key(i: number): string | null { return Array.from(this.m.keys())[i] ?? null; }
  getItem(k: string): string | null { return this.m.get(k) ?? null; }
  setItem(k: string, v: string): void { this.m.set(k, v); }
  removeItem(k: string): void { this.m.delete(k); }
  clear(): void { this.m.clear(); }
  keys(): string[] { return Array.from(this.m.keys()).sort(); }
}

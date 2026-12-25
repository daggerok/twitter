/// <reference lib="esnext" />
// =========================================================================
// The posts this browser keeps, in IndexedDB. localStorage is one box of about 5 MB for every app on
// daggerok.github.io, and a few thousand posts filled it: the other apps could not save their settings any more.
// Thin on purpose: the rules are in posts.ts and pending.ts and tested there against fake-db.ts.
// =========================================================================
export const DB_NAME = 'twitter';
export const STORES = { posts: 'twitter-posts', pending: 'twitter-pending' } as const; // both keyed by the lowercase handle
export type StoreName = keyof typeof STORES;

/** Every call rejects when the browser refuses (no room, private mode, no IndexedDB): the caller decides what to say. */
export type Db = {
  get: <T>(store: StoreName, key: string) => Promise<T | undefined>;
  all: <T>(store: StoreName) => Promise<T[]>;
  /** Read, edit and write in one transaction, so a second tab cannot get in between; undefined deletes the record. */
  change: <T>(store: StoreName, key: string, edit: (old: T | undefined) => T | undefined) => Promise<void>;
  clear: () => Promise<void>;
};

let opened: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  if (opened) return opened;
  const mine = new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1); // throws without IndexedDB: the promise rejects
    req.onupgradeneeded = () => { Object.values(STORES).forEach((s) => req.result.createObjectStore(s)); };
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const forget = () => { if (opened === mine) opened = null; };
      db.onclose = forget;
      db.onversionchange = () => { db.close(); forget(); };
      resolve(db);
    };
  });
  opened = mine;
  mine.catch(() => { if (opened === mine) opened = null; }); // the next call tries again
  return mine;
}

/** Runs `work` in one transaction; done only once the browser committed it (a full disk shows up at the commit). */
async function transact<T>(stores: StoreName[], mode: IDBTransactionMode, work: (tx: IDBTransaction, give: (v: T) => void) => void): Promise<T | undefined> {
  const db = await open();
  return new Promise<T | undefined>((resolve, reject) => {
    const tx = db.transaction(stores.map((s) => STORES[s]), mode);
    let result: T | undefined;
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    work(tx, (v) => { result = v; });
  });
}

const browserDb: Db = {
  get: <T>(store: StoreName, key: string) => transact<T>([store], 'readonly', (tx, give) => {
    const r = tx.objectStore(STORES[store]).get(key);
    r.onsuccess = () => give(r.result as T);
  }),
  all: async <T>(store: StoreName) => (await transact<T[]>([store], 'readonly', (tx, give) => {
    const r = tx.objectStore(STORES[store]).getAll();
    r.onsuccess = () => give(r.result as T[]);
  })) || [],
  change: async <T>(store: StoreName, key: string, edit: (old: T | undefined) => T | undefined) => {
    await transact<void>([store], 'readwrite', (tx) => {
      const s = tx.objectStore(STORES[store]);
      const r = s.get(key);
      r.onsuccess = () => {
        const next = edit(r.result as T | undefined);
        if (next === undefined) s.delete(key); else s.put(next, key);
      };
    });
  },
  clear: async () => {
    const all = Object.keys(STORES) as StoreName[];
    await transact<void>(all, 'readwrite', (tx) => all.forEach((s) => { tx.objectStore(STORES[s]).clear(); }));
  },
};

let current: Db = browserDb;
export const db = (): Db => current;
/** Tests only: another store instead of the browser's; no argument puts the browser's back. */
export const setDb = (other: Db = browserDb): void => { current = other; };

import { StorageError, toStorageError } from "./errors";

/** Object stores used by Toolnest. Every record has a string `id`. */
export const STORE_NAMES = ["resumes", "notes", "banners", "snippets", "assets", "quarantine", "datasets", "workbooks", "documents", "intelligence", "invoices"] as const;
export type StoreName = (typeof STORE_NAMES)[number];

export interface StoredRecord {
  id: string;
  [key: string]: unknown;
}

/**
 * Minimal persistence contract. Repositories depend on this interface,
 * not on IndexedDB directly, so they can be tested against an in-memory
 * implementation and fall back gracefully when IndexedDB is unavailable.
 */
export interface StorageAdapter {
  readonly kind: "indexeddb" | "memory";
  getAll(store: StoreName): Promise<unknown[]>;
  keys?(store: StoreName): Promise<string[]>;
  get(store: StoreName, id: string): Promise<unknown | undefined>;
  put(store: StoreName, record: StoredRecord): Promise<void>;
  putMany(store: StoreName, records: StoredRecord[]): Promise<void>;
  delete(store: StoreName, id: string): Promise<void>;
  clear(store: StoreName): Promise<void>;
}

/* ------------------------------ In-memory adapter ----------------------------- */

export function createMemoryAdapter(): StorageAdapter {
  const stores = new Map<StoreName, Map<string, unknown>>();
  const table = (name: StoreName) => {
    let t = stores.get(name);
    if (!t) {
      t = new Map();
      stores.set(name, t);
    }
    return t;
  };
  // Deep copy so callers never share references with stored data (like IndexedDB).
  // Blobs are immutable, so they're kept as-is; structuredClone can't be relied on
  // to preserve every Blob implementation.
  const clone = <T,>(value: T): T => {
    if (value === null || typeof value !== "object") return value;
    if (typeof Blob !== "undefined" && value instanceof Blob) return value;
    if (value instanceof Date) return new Date(value.getTime()) as T;
    if (Array.isArray(value)) return value.map(clone) as T;
    if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) return (typeof structuredClone === "function" ? structuredClone(value) : value) as T;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = clone(v);
    return out as T;
  };

  return {
    kind: "memory",
    async keys(store) { return [...table(store).keys()]; },
    async getAll(store) {
      return [...table(store).values()].map(clone);
    },
    async get(store, id) {
      const value = table(store).get(id);
      return value === undefined ? undefined : clone(value);
    },
    async put(store, record) {
      table(store).set(record.id, clone(record));
    },
    async putMany(store, records) {
      const t = table(store);
      for (const r of records) t.set(r.id, clone(r));
    },
    async delete(store, id) {
      table(store).delete(id);
    },
    async clear(store) {
      table(store).clear();
    },
  };
}

/* ------------------------------ IndexedDB adapter ----------------------------- */

export const DB_NAME = "atlas-workspace";
/** v2 datasets, v3 workbooks, v4 documents, v5 intelligence, v6 invoices. Upgrades only add stores. */
export const DB_VERSION = 6;

function promisify<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new DOMException("Transaction aborted", "AbortError"));
    tx.onerror = () => reject(tx.error);
  });
}

export function openDatabase(factory: IDBFactory, name = DB_NAME, version = DB_VERSION, timeoutMs = 8000): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new StorageError("blocked", "Opening browser storage timed out. Another tab may be holding an older version open."));
      }
    }, timeoutMs);

    let request: IDBOpenDBRequest;
    try {
      request = factory.open(name, version);
    } catch (error) {
      clearTimeout(timer);
      reject(toStorageError(error));
      return;
    }

    request.onupgradeneeded = () => {
      const db = request.result;
      // Creates any missing store (v2 adds "datasets", v3 "workbooks", v4 "documents"). Existing stores and their data are never touched.
      for (const store of STORE_NAMES) {
        if (!db.objectStoreNames.contains(store)) db.createObjectStore(store, { keyPath: "id" });
      }
    };
    request.onblocked = () => {
      // Another tab has an older connection open; wait for it, timeout will reject if it never resolves.
    };
    request.onsuccess = () => {
      clearTimeout(timer);
      if (settled) {
        request.result.close();
        return;
      }
      settled = true;
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      reject(toStorageError(request.error, "Browser storage could not be opened."));
    };
  });
}

export function createIndexedDbAdapter(db: IDBDatabase): StorageAdapter {
  const run = async <T,>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> => {
    try {
      const tx = db.transaction(store, mode);
      const req = fn(tx.objectStore(store));
      const [result] = await Promise.all([req ? promisify(req) : Promise.resolve(undefined), transactionDone(tx)]);
      return result as T | undefined;
    } catch (error) {
      throw toStorageError(error);
    }
  };

  return {
    kind: "indexeddb",
    async keys(store) { return ((await run<IDBValidKey[]>(store, "readonly", (s) => s.getAllKeys())) ?? []).map(String); },
    async getAll(store) {
      return ((await run<unknown[]>(store, "readonly", (s) => s.getAll())) ?? []) as unknown[];
    },
    async get(store, id) {
      return run<unknown>(store, "readonly", (s) => s.get(id));
    },
    async put(store, record) {
      await run(store, "readwrite", (s) => s.put(record));
    },
    async putMany(store, records) {
      if (records.length === 0) return;
      try {
        const tx = db.transaction(store, "readwrite");
        const s = tx.objectStore(store);
        for (const r of records) s.put(r);
        await transactionDone(tx);
      } catch (error) {
        throw toStorageError(error);
      }
    },
    async delete(store, id) {
      await run(store, "readwrite", (s) => s.delete(id));
    },
    async clear(store) {
      await run(store, "readwrite", (s) => s.clear());
    },
  };
}

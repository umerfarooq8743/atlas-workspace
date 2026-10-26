import { createIndexedDbAdapter, createMemoryAdapter, openDatabase, type StorageAdapter } from "./adapter";
import { toStorageError } from "./errors";

export interface StorageStatus {
  state: "initialising" | "ready" | "fallback";
  adapter: "indexeddb" | "memory" | null;
  /** Explanation shown to the user when persistence is not available. */
  reason?: string;
}

let adapterPromise: Promise<StorageAdapter> | null = null;
let status: StorageStatus = { state: "initialising", adapter: null };
const statusListeners = new Set<() => void>();

function setStatus(next: StorageStatus) {
  status = next;
  statusListeners.forEach((l) => l());
}

export function getStorageStatus(): StorageStatus {
  return status;
}

export function subscribeStorageStatus(listener: () => void): () => void {
  statusListeners.add(listener);
  return () => statusListeners.delete(listener);
}

/**
 * Returns the shared storage adapter. IndexedDB is preferred; when it is
 * unavailable (blocked, private mode restrictions, old browsers) the app
 * keeps working with an in-memory adapter and tells the user that changes
 * will be lost when the tab closes.
 */
export function getStorage(): Promise<StorageAdapter> {
  if (adapterPromise) return adapterPromise;
  adapterPromise = (async () => {
    const factory = typeof indexedDB !== "undefined" ? indexedDB : undefined;
    if (!factory) {
      setStatus({
        state: "fallback",
        adapter: "memory",
        reason: "This browser does not provide IndexedDB, so documents are kept in memory only and will be lost when you close the tab. Export anything important.",
      });
      return createMemoryAdapter();
    }
    try {
      const db = await openDatabase(factory);
      setStatus({ state: "ready", adapter: "indexeddb" });
      return createIndexedDbAdapter(db);
    } catch (error) {
      const err = toStorageError(error);
      setStatus({
        state: "fallback",
        adapter: "memory",
        reason: `Browser storage could not be opened (${err.message}). Documents are kept in memory only and will be lost when you close the tab. Export anything important.`,
      });
      return createMemoryAdapter();
    }
  })();
  return adapterPromise;
}

/** Test helper: replace the storage adapter (e.g. with an in-memory or failing one). */
export function __setStorageForTesting(adapter: StorageAdapter | null) {
  adapterPromise = adapter ? Promise.resolve(adapter) : null;
  setStatus(adapter ? { state: "ready", adapter: adapter.kind } : { state: "initialising", adapter: null });
}

export interface StorageEstimate {
  usage: number | null;
  quota: number | null;
  persisted: boolean | null;
}

export async function estimateStorage(): Promise<StorageEstimate> {
  const result: StorageEstimate = { usage: null, quota: null, persisted: null };
  if (typeof navigator === "undefined" || !navigator.storage) return result;
  try {
    if (navigator.storage.estimate) {
      const e = await navigator.storage.estimate();
      result.usage = e.usage ?? null;
      result.quota = e.quota ?? null;
    }
    if (navigator.storage.persisted) result.persisted = await navigator.storage.persisted();
  } catch {
    /* estimates are best-effort */
  }
  return result;
}

/** Asks the browser not to evict this site's data under storage pressure. */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.storage?.persist) return false;
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

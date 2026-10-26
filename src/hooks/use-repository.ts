"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { StoreName } from "@/lib/storage/adapter";
import { getStorageStatus, subscribeStorageStatus, type StorageStatus } from "@/lib/storage/database";
import { describeStorageError } from "@/lib/storage/errors";
import { subscribeStorageChanges } from "@/lib/storage/events";
import type { BaseDocument, DocumentRepository } from "@/lib/storage/repository";

export interface CollectionState<T> {
  items: T[];
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

/** Live list of documents in a repository; refreshes on any change (including other tabs). */
export function useCollection<T extends BaseDocument>(repo: DocumentRepository<T>, extraStores: StoreName[] = []): CollectionState<T> {
  const [state, setState] = useState<{ items: T[]; loading: boolean; error: string | null }>({ items: [], loading: true, error: null });
  const storesKey = extraStores.join(",");

  const reload = useCallback(
    () =>
      repo.list().then(
        (items) => setState({ items, loading: false, error: null }),
        (err) => setState((s) => ({ ...s, loading: false, error: describeStorageError(err) })),
      ),
    [repo],
  );

  useEffect(() => {
    let active = true;
    // State is only set in promise callbacks, i.e. when the external store responds.
    const load = () =>
      repo.list().then(
        (items) => active && setState({ items, loading: false, error: null }),
        (err) => active && setState((s) => ({ ...s, loading: false, error: describeStorageError(err) })),
      );
    void load();
    const watched = new Set<string>([repo.store, ...storesKey.split(",").filter(Boolean)]);
    const unsubscribe = subscribeStorageChanges((change) => {
      if (watched.has(change.store)) void load();
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [repo, storesKey]);

  return { ...state, reload };
}

// Pre-rendered HTML always shows the "initialising" state; hydration must start from
// the same value (React then switches to the live status right after).
const SERVER_STATUS: StorageStatus = { state: "initialising", adapter: null };
const getServerStatus = () => SERVER_STATUS;

export function useStorageStatus(): StorageStatus {
  return useSyncExternalStore(subscribeStorageStatus, getStorageStatus, getServerStatus);
}

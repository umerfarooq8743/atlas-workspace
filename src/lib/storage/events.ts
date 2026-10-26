import type { StoreName } from "./adapter";

export interface StorageChange {
  store: StoreName;
  type: "put" | "delete" | "clear" | "bulk";
  id?: string;
}

type Listener = (change: StorageChange) => void;

const listeners = new Set<Listener>();
let channel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (channel || typeof BroadcastChannel === "undefined") return channel;
  try {
    channel = new BroadcastChannel("atlas-workspace-storage");
    channel.onmessage = (event: MessageEvent<StorageChange>) => {
      listeners.forEach((l) => l(event.data));
    };
  } catch {
    channel = null;
  }
  return channel;
}

/** Notifies this tab and other open tabs that a store changed. */
export function emitStorageChange(change: StorageChange) {
  listeners.forEach((l) => l(change));
  try {
    getChannel()?.postMessage(change);
  } catch {
    /* cross-tab sync is best effort */
  }
}

export function subscribeStorageChanges(listener: Listener): () => void {
  getChannel();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

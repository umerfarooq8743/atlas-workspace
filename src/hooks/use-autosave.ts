"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { describeStorageError } from "@/lib/storage/errors";
import { useBeforeUnload } from "./use-browser";

export type SaveState = "idle" | "pending" | "saving" | "saved" | "error";

export interface AutosaveStatus {
  state: SaveState;
  lastSavedAt: number | null;
  error: string | null;
  /** Saves immediately (e.g. Ctrl+S, before navigating away). */
  flush: () => Promise<boolean>;
  retry: () => Promise<boolean>;
}

/**
 * Debounced autosave. `value` identity changes mark the document dirty;
 * the latest value is saved after `delay` ms of inactivity. Failures are
 * surfaced (never swallowed) and the tab warns before closing while there
 * are unsaved changes.
 */
export function useAutosave<T>(value: T | null, save: (value: T) => Promise<unknown>, options: { delay?: number; enabled?: boolean } = {}): AutosaveStatus {
  const { delay = 700, enabled = true } = options;
  const [state, setState] = useState<SaveState>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef<T | null>(value);
  const savedRef = useRef<T | null>(value);
  const saveRef = useRef(save);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inFlight = useRef<Promise<boolean> | null>(null);
  const initialised = useRef(false);

  useEffect(() => {
    saveRef.current = save;
  });

  // Lets a scheduled retry call the latest runSave without a self-reference.
  const runSaveRef = useRef<() => Promise<boolean>>(() => Promise.resolve(true));
  const runSave = useCallback(async (): Promise<boolean> => {
    clearTimeout(timer.current);
    const target = latest.current;
    if (target === null || target === savedRef.current) {
      return true;
    }
    if (inFlight.current) await inFlight.current;
    setState("saving");
    const attempt = (async () => {
      try {
        await saveRef.current(target);
        savedRef.current = target;
        setLastSavedAt(Date.now());
        setError(null);
        setState(latest.current === target ? "saved" : "pending");
        return true;
      } catch (err) {
        setError(describeStorageError(err));
        setState("error");
        return false;
      }
    })();
    inFlight.current = attempt;
    const ok = await attempt;
    inFlight.current = null;
    if (ok && latest.current !== savedRef.current) {
      // Edits arrived while saving: schedule another save via the ref (avoids a self-reference).
      timer.current = setTimeout(() => void runSaveRef.current(), delay);
    }
    return ok;
  }, [delay]);
  useEffect(() => {
    runSaveRef.current = runSave;
  }, [runSave]);

  useEffect(() => {
    latest.current = value;
    if (!initialised.current) {
      // First value is what was loaded from storage; nothing to save.
      if (value !== null) {
        initialised.current = true;
        savedRef.current = value;
      }
      return;
    }
    if (!enabled || value === null || value === savedRef.current) return;
    setState("pending");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void runSave(), delay);
  }, [value, enabled, delay, runSave]);

  // Save on unmount / route change if something is pending.
  useEffect(() => {
    return () => {
      clearTimeout(timer.current);
      if (latest.current !== null && latest.current !== savedRef.current) {
        void saveRef.current(latest.current).catch(() => undefined);
      }
    };
  }, []);

  // Save when the tab is hidden (mobile browsers may kill it without unload).
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void runSave();
    };
    // On reload/close, start the write immediately; IndexedDB commits
    // transactions that begin before the page is torn down.
    const onPageHide = () => {
      clearTimeout(timer.current);
      if (latest.current !== null && latest.current !== savedRef.current) void saveRef.current(latest.current).catch(() => undefined);
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [runSave]);

  useBeforeUnload(state === "pending" || state === "saving" || state === "error");

  return { state, lastSavedAt, error, flush: runSave, retry: runSave };
}

/** Marks the baseline after loading a different document (e.g. switching notes). */
export function isDirty(state: SaveState) {
  return state === "pending" || state === "saving" || state === "error";
}

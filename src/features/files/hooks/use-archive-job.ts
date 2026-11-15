"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ArchiveRequest, ArchiveResponse, ArchiveResult } from "../workers/archive.worker";

/** One bounded worker per operation. Cancel, timeout and unmount all terminate it. */
export function useArchiveJob() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cancelRef = useRef<(() => void) | null>(null);
  const warmWorker = useRef<Worker | null>(null);
  useEffect(() => {
    // Load the static worker with the tool, so its first operation can run offline.
    try {
      const worker = new Worker(new URL("../workers/archive.worker.ts", import.meta.url));
      warmWorker.current = worker;
      worker.onerror = () => { worker.terminate(); if (warmWorker.current === worker) warmWorker.current = null; };
    } catch { /* run() reports a useful error if workers are unavailable */ }
    return () => { cancelRef.current?.(); warmWorker.current?.terminate(); warmWorker.current = null; };
  }, []);
  const cancel = useCallback(() => { cancelRef.current?.(); setBusy(false); }, []);
  const clearError = useCallback(() => setError(null), []);
  const run = useCallback(async (request: ArchiveRequest): Promise<ArchiveResult | null> => {
    if (cancelRef.current) return null;
    setBusy(true);
    setError(null);
    try {
      return await new Promise<ArchiveResult | null>((resolve, reject) => {
        const worker = warmWorker.current ?? new Worker(new URL("../workers/archive.worker.ts", import.meta.url));
        warmWorker.current = null;
        const clean = () => { clearTimeout(timer); worker.terminate(); cancelRef.current = null; };
        const timer = setTimeout(() => { clean(); reject(new Error("Processing took too long and was stopped. Try a smaller archive.")); }, 30000);
        cancelRef.current = () => { clean(); resolve(null); };
        worker.onmessage = (event: MessageEvent<ArchiveResponse>) => { clean(); if (event.data.ok) resolve(event.data.value); else reject(new Error(event.data.error)); };
        worker.onerror = () => { clean(); reject(new Error("The archive worker could not run. Try reloading the page.")); };
        try { worker.postMessage(request); } catch (error) { clean(); reject(error); }
      });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not process these files.");
      return null;
    } finally { setBusy(false); }
  }, []);
  return { busy, error, run, cancel, clearError };
}

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { compareTexts, DiffInputError, WORKER_THRESHOLD, type DiffOptions, type DiffResult } from "../../transformations/text-diff";
import type { TextDiffRequest, TextDiffResponse } from "../../workers/text-diff.worker";

export interface CompareRequest {
  original: string;
  modified: string;
  options: DiffOptions;
}

export type CompareOutcome = { result: DiffResult; error?: undefined } | { result?: undefined; error: string };

export const AUTO_COMPARE_DELAY_MS = 250;
/** A worker comparison that runs longer than this is stopped. */
export const COMPARE_TIMEOUT_MS = 15_000;

function sameOptions(a: DiffOptions, b: DiffOptions): boolean {
  return a.mode === b.mode && a.ignoreCase === b.ignoreCase && a.ignoreWhitespace === b.ignoreWhitespace && a.trimWhitespace === b.trimWhitespace && a.ignoreBlankLines === b.ignoreBlankLines;
}

export function sameRequest(a: CompareRequest, b: CompareRequest): boolean {
  return a.original === b.original && a.modified === b.modified && sameOptions(a.options, b.options);
}

function compareSync(request: CompareRequest): CompareOutcome {
  try {
    return { result: compareTexts(request.original, request.modified, request.options) };
  } catch (error) {
    return { error: error instanceof DiffInputError ? error.message : "The comparison failed. Try smaller texts." };
  }
}

/**
 * Compares two texts. Small inputs are compared synchronously; large ones in a
 * worker that is terminated when the inputs change, on cancel, on unmount or
 * after `COMPARE_TIMEOUT_MS`. With `auto`, comparisons follow the inputs after
 * a short pause; otherwise only `compareNow` starts one.
 */
export function useTextCompare(request: CompareRequest, auto: boolean) {
  const [target, setTarget] = useState<CompareRequest>(request);
  const [asyncOutcome, setAsyncOutcome] = useState<{ target: CompareRequest; outcome: CompareOutcome } | null>(null);
  const workerRef = useRef<{ worker: Worker; target: CompareRequest } | null>(null);
  const outdated = !sameRequest(target, request);

  useEffect(() => {
    if (!auto || !outdated) return;
    const timer = setTimeout(() => setTarget(request), AUTO_COMPARE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [auto, outdated, request]);

  const compareNow = useCallback(() => setTarget(request), [request]);

  const inWorker = target.original.length + target.modified.length > WORKER_THRESHOLD && typeof Worker !== "undefined";
  const syncOutcome = useMemo(() => (inWorker ? null : compareSync(target)), [inWorker, target]);

  useEffect(() => {
    if (!inWorker) return;
    let worker: Worker;
    const finish = (outcome: CompareOutcome) => setAsyncOutcome({ target, outcome });
    try {
      worker = new Worker(new URL("../../workers/text-diff.worker.ts", import.meta.url));
    } catch {
      // Without workers (very old or locked-down browsers) compare on the main thread.
      void Promise.resolve().then(() => finish(compareSync(target)));
      return;
    }
    workerRef.current = { worker, target };
    const timer = setTimeout(() => {
      worker.terminate();
      finish({ error: "The comparison took too long and was stopped. Try smaller texts or line mode." });
    }, COMPARE_TIMEOUT_MS);
    worker.onmessage = (event: MessageEvent<TextDiffResponse>) => {
      clearTimeout(timer);
      worker.terminate();
      finish(event.data.ok ? { result: event.data.result } : { error: event.data.error });
    };
    worker.onerror = () => {
      clearTimeout(timer);
      worker.terminate();
      finish({ error: "The comparison worker failed. Try smaller texts." });
    };
    worker.postMessage({ id: 1, ...target } satisfies TextDiffRequest);
    return () => {
      clearTimeout(timer);
      worker.terminate();
      if (workerRef.current?.worker === worker) workerRef.current = null;
    };
  }, [inWorker, target]);

  const cancel = useCallback(() => {
    const running = workerRef.current;
    if (!running) return;
    running.worker.terminate();
    workerRef.current = null;
    setAsyncOutcome({ target: running.target, outcome: { error: "Comparison cancelled." } });
  }, []);

  const outcome: CompareOutcome | null = inWorker ? (asyncOutcome?.target === target ? asyncOutcome.outcome : null) : syncOutcome;
  // While a worker runs, the previous result stays visible (dimmed by the UI).
  const shown = outcome ?? asyncOutcome?.outcome ?? null;
  return { outcome: shown, pending: outcome === null, outdated, compareNow, cancel, target };
}

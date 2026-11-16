"use client";
import { useEffect, useState } from "react";
import { useDebouncedValue } from "@/hooks/use-browser";
import { jsonAnalysisLimit, type JsonAnalysisRequest, type JsonAnalysisResponse } from "../../transformations/json-analysis";

export function useJsonAnalysis(request: JsonAnalysisRequest): JsonAnalysisResponse | null {
  const delayed = useDebouncedValue(request, 150);
  const limit = jsonAnalysisLimit(request);
  const [completed, setCompleted] = useState<{ request: JsonAnalysisRequest; response: JsonAnalysisResponse } | null>(null);
  useEffect(() => {
    if (limit || delayed !== request) return;
    const finish = (response: JsonAnalysisResponse) => setCompleted({ request, response });
    let worker: Worker;
    try { worker = new Worker(new URL("../../workers/json-analysis.worker.ts", import.meta.url)); }
    catch { void Promise.resolve().then(() => finish({ ok: false, error: "The processing worker could not start. Try reloading the page." })); return; }
    const clean = () => { clearTimeout(timer); worker.terminate(); };
    const timer = setTimeout(() => { clean(); finish({ ok: false, error: "Processing took too long and was stopped. Simplify the expression or schema and retry." }); }, 3000);
    worker.onmessage = (event: MessageEvent<JsonAnalysisResponse>) => { clean(); finish(event.data); };
    worker.onerror = () => { clean(); finish({ ok: false, error: "The processing worker failed. Try a smaller input." }); };
    try { worker.postMessage(request); } catch { clean(); void Promise.resolve().then(() => finish({ ok: false, error: "Could not send this input for processing." })); }
    return clean;
  }, [delayed, request, limit]);
  return limit ? { ok: false, error: limit } : completed?.request === request ? completed.response : null;
}

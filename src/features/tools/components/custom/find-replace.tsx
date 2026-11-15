"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useDebouncedValue } from "@/hooks/use-browser";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/primitives";
import { findReplace } from "../../transformations/text";
import { Pane, PaneGrid } from "../pane";
import { useToolInput } from "../tool-context";

const SAMPLE = "Contact: john.doe@example.com, JANE@example.org\nSupport: help@example.com\nDates: 2024-03-15 and 2025-12-01";

export default function FindReplaceTool() {
  const [input, setInput] = useToolInput(SAMPLE);
  const [find, setFind] = useState("example");
  const [replace, setReplace] = useState("toolnest");
  const [regex, setRegex] = useState(false);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [multiline, setMultiline] = useState(true);
  const deferred = useDeferredValue(input);
  const request = useMemo(() => ({ input: deferred, options: { find, replace, regex, caseSensitive, wholeWord, multiline } }), [deferred, find, replace, regex, caseSensitive, wholeWord, multiline]);
  const delayed = useDebouncedValue(request, 150);
  type Result = ReturnType<typeof findReplace>;
  const [completed, setCompleted] = useState<{ request: typeof request; result: Result } | null>(null);
  const exceedsLimit = deferred.length > 250000 || find.length > 1000 || replace.length > 1000 || deferred.length * Math.max(1, replace.length) > 5000000;
  const result = useMemo<Result>(() => {
    if (exceedsLimit) return { output: "", count: 0, error: "Input or possible replacement output is too large. Use up to 250,000 input characters, 1,000-character fields and a smaller replacement." };
    if (!regex) return findReplace(deferred, request.options);
    return completed?.request === request ? completed.result : { output: "", count: 0 };
  }, [exceedsLimit, regex, deferred, request, completed]);
  const processing = regex && !exceedsLimit && completed?.request !== request;
  useEffect(() => {
    if (!delayed.options.regex || delayed !== request || exceedsLimit) return;
    let worker: Worker;
    const finish = (result: Result) => setCompleted({ request: delayed, result });
    try { worker = new Worker(new URL("../../workers/find-replace.worker.ts", import.meta.url)); }
    catch { void Promise.resolve().then(() => finish({ output: "", count: 0, error: "The regex worker could not start in this browser." })); return; }
    const timer = setTimeout(() => { worker.terminate(); finish({ output: "", count: 0, error: "Pattern took too long and was stopped. Simplify the expression and retry." }); }, 1500);
    worker.onmessage = (event: MessageEvent<Result>) => { clearTimeout(timer); worker.terminate(); finish(event.data); };
    worker.onerror = () => { clearTimeout(timer); worker.terminate(); finish({ output: "", count: 0, error: "The regex worker failed. Try a smaller input." }); };
    worker.postMessage(delayed);
    return () => { clearTimeout(timer); worker.terminate(); };
  }, [delayed, request, exceedsLimit]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-xl border border-border bg-surface p-4 shadow-xs md:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="fr-find" className="text-[13px] font-medium">
            Find
          </label>
          <Input id="fr-find" value={find} onChange={(e) => setFind(e.target.value)} className="font-mono" placeholder={regex ? "Regular expression, e.g. (\\d{4})-(\\d{2})" : "Text to find"} aria-invalid={Boolean(result.error) || undefined} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="fr-replace" className="text-[13px] font-medium">
            Replace with
          </label>
          <Input id="fr-replace" value={replace} onChange={(e) => setReplace(e.target.value)} className="font-mono" placeholder={regex ? "Use $1, $2 or $<name> for groups" : "Replacement"} />
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 md:col-span-2">
          {[
            ["Regular expression", regex, setRegex],
            ["Match case", caseSensitive, setCaseSensitive],
            ["Whole words", wholeWord, setWholeWord],
            ["Multiline (^ $ per line)", multiline, setMultiline],
          ].map(([label, value, set]) => (
            <label key={label as string} className="flex items-center gap-2 text-[13px]">
              <Switch checked={value as boolean} onCheckedChange={set as (v: boolean) => void} /> {label as string}
            </label>
          ))}
          <span className="ml-auto text-[13px] text-muted-foreground" aria-live="polite">
            {result.error ? <span className="text-destructive">{result.error}</span> : processing ? "Processing safely..." : `${result.count} match${result.count === 1 ? "" : "es"} replaced`}
          </span>
        </div>
      </div>
      <PaneGrid>
        <Pane id="fr-input" label="Input" value={input} onChange={setInput} onClear={() => setInput("")} onSample={() => setInput(SAMPLE)} upload=".txt,.md,.csv,.json,text/*" onPaste />
        <Pane id="fr-output" label="Result" value={result.output} readOnly copy error={result.error ? { message: result.error } : null} download={{ filename: "replaced", format: "txt" }} />
      </PaneGrid>
    </div>
  );
}

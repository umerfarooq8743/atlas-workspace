"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Input, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/primitives";
import { useDebouncedValue } from "@/hooks/use-browser";
import { cn } from "@/lib/utils";
import { createRegexWorker, type RegexMatch, type RegexRequest, type RegexResponse } from "../../workers/regex.worker";
import { useToolInput } from "../tool-context";
import { Panel } from "./shared";

const SAMPLE_TEXT = `Order #1042 shipped to ana@example.com on 2026-03-15.
Order #987 pending for kenji.t@example.dev since 2026-02-28.
Contact support@example.com for help.`;

const FLAGS = [
  { flag: "g", label: "global" },
  { flag: "i", label: "ignore case" },
  { flag: "m", label: "multiline" },
  { flag: "s", label: "dotAll" },
  { flag: "u", label: "unicode" },
  { flag: "y", label: "sticky" },
];

const TIMEOUT_MS = 1500;
const LIMIT = 2000;

type State = { status: "idle" | "running" | "ok" | "error" | "timeout"; matches: RegexMatch[]; truncated?: boolean; replaced?: string | null; error?: string };

export default function RegexTesterTool() {
  const [text, setText] = useToolInput(SAMPLE_TEXT, "input");
  const [pattern, setPattern] = useToolInput("(?<user>[\\w.]+)@(?<domain>[\\w.]+\\.\\w+)", "secondary");
  const [flags, setFlags] = useState("gu");
  const [replace, setReplace] = useState("");
  const [useReplace, setUseReplace] = useState(false);
  const workerRef = useRef<Worker | null>(null);
  const reqId = useRef(0);

  // Memoised so the debounced value only changes when the inputs do.
  const request = useMemo(() => ({ pattern, flags, text, replacement: useReplace ? replace : null }), [pattern, flags, text, useReplace, replace]);
  const req = useDebouncedValue(request, 150);
  const [result, setResult] = useState<{ source: typeof req; outcome: State } | null>(null);
  const state = useMemo<State>(
    () => (!req.pattern ? { status: "idle", matches: [] } : result && result.source === req ? result.outcome : { status: "running", matches: [] }),
    [req, result],
  );

  useEffect(
    () => () => {
      workerRef.current?.terminate();
      // Clear the ref so a remount (e.g. React Strict Mode) creates a fresh worker.
      workerRef.current = null;
    },
    [],
  );

  useEffect(() => {
    if (!req.pattern) return;
    const id = ++reqId.current;
    // Results are tagged with the request that produced them; until one arrives the UI shows "running".
    const finish = (outcome: State) => setResult({ source: req, outcome });
    let worker = workerRef.current;
    if (!worker) {
      try {
        worker = createRegexWorker();
        workerRef.current = worker;
      } catch {
        void Promise.resolve().then(() => finish({ status: "error", matches: [], error: "Web Workers are unavailable in this browser." }));
        return;
      }
    }
    const timer = setTimeout(() => {
      if (id !== reqId.current) return;
      // Kill the stuck worker; a fresh one is created for the next run.
      workerRef.current?.terminate();
      workerRef.current = null;
      finish({ status: "timeout", matches: [] });
    }, TIMEOUT_MS);
    const onMessage = (e: MessageEvent<RegexResponse>) => {
      if (e.data.id !== id) return;
      clearTimeout(timer);
      finish(e.data.ok ? { status: "ok", matches: e.data.matches, truncated: e.data.truncated, replaced: e.data.replaced } : { status: "error", matches: [], error: e.data.error });
    };
    const onError = (e: ErrorEvent) => {
      clearTimeout(timer);
      workerRef.current?.terminate();
      workerRef.current = null;
      finish({ status: "error", matches: [], error: `Regex engine failed to start: ${e.message || "unknown error"}` });
    };
    worker.addEventListener("message", onMessage);
    worker.addEventListener("error", onError);
    worker.postMessage({ id, ...req, limit: LIMIT } satisfies RegexRequest);
    return () => {
      clearTimeout(timer);
      worker?.removeEventListener("message", onMessage);
      worker?.removeEventListener("error", onError);
    };
  }, [req]);

  // Build highlighted segments for the matches.
  const segments = useMemo(() => {
    if (state.status !== "ok" || !state.matches.length) return null;
    const out: Array<{ text: string; match?: number }> = [];
    let pos = 0;
    state.matches.forEach((m, i) => {
      if (m.index > pos) out.push({ text: text.slice(pos, m.index) });
      if (m.end > m.index) out.push({ text: text.slice(m.index, m.end), match: i });
      pos = Math.max(pos, m.end);
    });
    out.push({ text: text.slice(pos) });
    return out;
  }, [state, text]);

  const toggleFlag = (f: string) => setFlags((cur) => (cur.includes(f) ? cur.replace(f, "") : cur + f));

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-xl border border-border bg-surface p-4 shadow-xs">
        <label htmlFor="rx-pattern" className="text-[13px] font-medium">
          Pattern
        </label>
        <div className="flex items-center gap-1 rounded-md border border-input bg-surface px-3 font-mono focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/20">
          <span className="text-muted-foreground">/</span>
          <input id="rx-pattern" value={pattern} onChange={(e) => setPattern(e.target.value)} className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none" spellCheck={false} aria-invalid={state.status === "error" || undefined} />
          <span className="text-muted-foreground">/{flags}</span>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Flags">
          {FLAGS.map((f) => (
            <button key={f.flag} type="button" aria-pressed={flags.includes(f.flag)} onClick={() => toggleFlag(f.flag)} className={cn("h-7 rounded-md border px-2 font-mono text-xs", flags.includes(f.flag) ? "border-primary bg-primary-soft text-primary-soft-foreground" : "border-border text-muted-foreground hover:text-foreground")}>
              {f.flag} <span className="font-sans">{f.label}</span>
            </button>
          ))}
        </div>
        <p className="text-xs" aria-live="polite">
          {state.status === "error" && <span className="text-destructive">{state.error}</span>}
          {state.status === "timeout" && (
            <span className="flex items-center gap-1.5 text-warning">
              <AlertTriangle className="size-3.5" /> The pattern took longer than {TIMEOUT_MS / 1000}s and was stopped. It may cause catastrophic backtracking.
            </span>
          )}
          {state.status === "ok" && (
            <span className="text-muted-foreground">
              {state.matches.length}
              {state.truncated ? "+" : ""} match{state.matches.length === 1 ? "" : "es"}
            </span>
          )}
          {state.status === "running" && <span className="text-muted-foreground">Running…</span>}
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Test string">
          <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={10} className="font-mono text-[13px]" aria-label="Test string" />
          <div className="mt-3 space-y-2">
            <label className="flex items-center gap-2 text-[13px]">
              <Switch checked={useReplace} onCheckedChange={setUseReplace} /> Replace with
            </label>
            {useReplace && <Input value={replace} onChange={(e) => setReplace(e.target.value)} placeholder="$<user> at $<domain>" className="font-mono" aria-label="Replacement" />}
          </div>
        </Panel>
        <Panel title="Highlighted matches">
          <pre className="scrollbar-thin max-h-64 overflow-auto whitespace-pre-wrap break-words font-mono text-[13px] leading-relaxed">
            {segments
              ? segments.map((s, i) =>
                  s.match !== undefined ? (
                    <mark key={i} className={cn("rounded-sm px-0.5 text-foreground", s.match % 2 ? "bg-highlight/50" : "bg-primary/25")}>
                      {s.text}
                    </mark>
                  ) : (
                    <span key={i}>{s.text}</span>
                  ),
                )
              : text}
          </pre>
          {useReplace && state.replaced !== undefined && state.replaced !== null && (
            <div className="mt-3 border-t border-border pt-3">
              <p className="mb-1 text-xs font-medium text-muted-foreground">Result</p>
              <pre className="scrollbar-thin max-h-40 overflow-auto whitespace-pre-wrap break-words font-mono text-[13px]">{state.replaced}</pre>
            </div>
          )}
        </Panel>
      </div>
      {state.status === "ok" && state.matches.length > 0 && (
        <Panel title="Match details">
          <div className="scrollbar-thin max-h-80 overflow-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th className="py-1.5 pr-3 font-medium">#</th>
                  <th className="py-1.5 pr-3 font-medium">Match</th>
                  <th className="py-1.5 pr-3 font-medium">Index</th>
                  <th className="py-1.5 font-medium">Groups</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono">
                {state.matches.slice(0, 200).map((m, i) => (
                  <tr key={i}>
                    <td className="py-1.5 pr-3 text-muted-foreground">{i + 1}</td>
                    <td className="max-w-64 truncate py-1.5 pr-3">{m.text || <span className="text-muted-foreground">(empty)</span>}</td>
                    <td className="py-1.5 pr-3 text-muted-foreground">{m.index}</td>
                    <td className="py-1.5 text-xs">
                      {m.named
                        ? Object.entries(m.named).map(([k, v]) => (
                            <span key={k} className="mr-3">
                              <span className="text-[var(--syntax-property)]">{k}</span>={JSON.stringify(v)}
                            </span>
                          ))
                        : m.groups.map((g, gi) => (
                            <span key={gi} className="mr-3">
                              <span className="text-muted-foreground">${gi + 1}</span>={JSON.stringify(g)}
                            </span>
                          ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </div>
  );
}

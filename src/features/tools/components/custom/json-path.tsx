"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { describeParseError, parseJson } from "../../transformations/json";
import { useJsonAnalysis } from "./use-json-analysis";
import { Pane, PaneGrid } from "../pane";
import { useToolInput } from "../tool-context";

const SAMPLE = JSON.stringify(
  {
    store: {
      book: [
        { category: "reference", author: "Nigel Rees", title: "Sayings of the Century", price: 8.95 },
        { category: "fiction", author: "Evelyn Waugh", title: "Sword of Honour", price: 12.99 },
        { category: "fiction", author: "Herman Melville", title: "Moby Dick", isbn: "0-553-21311-3", price: 8.99 },
      ],
      bicycle: { color: "red", price: 19.95 },
    },
  },
  null,
  2,
);

const EXAMPLES = ["$.store.book[*].author", "$..price", "$.store.book[?(@.price < 10)].title", "$.store.book[-1]", "$.store.book[0:2]", "$.store.*", "$..book[?(@.isbn)]"];

export default function JsonPathTool() {
  const [input, setInput] = useToolInput(SAMPLE);
  const [expr, setExpr] = useState(EXAMPLES[0]!);
  const deferred = useDeferredValue(input);
  const parsed = useMemo(() => parseJson(deferred.length <= 250000 ? deferred : "null"), [deferred]);
  const request = useMemo(() => ({ kind: "path" as const, data: deferred, expression: expr }), [deferred, expr]);
  const response = useJsonAnalysis(request);
  const result = { error: response && !response.ok ? response.error : null, matches: response?.ok && response.kind === "path" ? response.matches : [] };

  const output = result.matches.length ? JSON.stringify(result.matches.map((m) => m.value), null, 2) : "";

  return (
    <div className="space-y-4">
      <div className="space-y-2 rounded-xl border border-border bg-surface p-4 shadow-xs">
        <label htmlFor="jp-expr" className="text-[13px] font-medium">
          JSONPath expression
        </label>
        <Input id="jp-expr" value={expr} onChange={(e) => setExpr(e.target.value)} className="font-mono" aria-invalid={Boolean(result.error) || undefined} aria-describedby="jp-status" />
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground">Try:</span>
          {EXAMPLES.map((ex) => (
            <button key={ex} type="button" onClick={() => setExpr(ex)} className="rounded-md border border-border bg-surface-sunken px-2 py-0.5 font-mono text-[11.5px] text-muted-foreground hover:text-foreground">
              {ex}
            </button>
          ))}
        </div>
        <p id="jp-status" className="text-xs" aria-live="polite">
          {result.error ? <span className="text-destructive">{result.error}</span> : <span className="text-muted-foreground">{response === null ? "Processing safely..." : `${result.matches.length} match${result.matches.length === 1 ? "" : "es"}. Filters run in a time-limited worker; no scripts are evaluated.`}</span>}
        </p>
      </div>
      <PaneGrid>
        <Pane
          id="jp-input"
          label="JSON"
          value={input}
          onChange={setInput}
          language="json"
          onSample={() => setInput(SAMPLE)}
          onClear={() => setInput("")}
          upload=".json,application/json"
          error={!parsed.ok && input.trim() ? { message: describeParseError(parsed.error), line: parsed.error.line } : null}
        />
        <Pane id="jp-output" label="Matches" value={output} language="json" readOnly copy download={{ filename: "matches", format: "json" }}>
          {result.matches.length > 0 ? (
            <ul className="scrollbar-thin h-full divide-y divide-border overflow-auto font-mono text-[12.5px]">
              {result.matches.slice(0, 500).map((m, i) => (
                <li key={i} className="px-3 py-2">
                  <p className="text-[11px] text-[var(--syntax-property)]">{m.path}</p>
                  <pre className="mt-0.5 whitespace-pre-wrap break-all">{JSON.stringify(m.value, null, 2)}</pre>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-4 text-sm text-muted-foreground">No matches.</p>
          )}
        </Pane>
      </PaneGrid>
    </div>
  );
}

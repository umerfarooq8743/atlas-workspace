"use client";

import { useDeferredValue, useMemo } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { formatBytes } from "@/lib/utils";
import { describeParseError, jsonStats, parseJson } from "../../transformations/json";
import { Pane } from "../pane";
import { useToolInput } from "../tool-context";
import { StatGrid } from "./shared";

const SAMPLE = '{\n  "name": "Toolnest",\n  "features": ["resumes", "tools"],\n  "private": true,\n  "version": 1,\n}';

export default function JsonValidatorTool() {
  const [input, setInput] = useToolInput(SAMPLE);
  const deferred = useDeferredValue(input);
  const result = useMemo(() => parseJson(deferred), [deferred]);
  const stats = useMemo(() => (result.ok ? jsonStats(result.value, deferred) : null), [result, deferred]);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
      <Pane
        id="jv-input"
        label="JSON"
        value={input}
        onChange={setInput}
        language="json"
        onClear={() => setInput("")}
        onSample={() => setInput(SAMPLE)}
        upload=".json,application/json,text/plain"
        onPaste
        className="h-[34rem]"
        error={!result.ok && input.trim() ? { message: describeParseError(result.error), line: result.error.line } : null}
      />
      <div className="space-y-4" aria-live="polite">
        {!input.trim() ? (
          <p className="rounded-xl border border-border bg-surface p-4 text-sm text-muted-foreground">Paste JSON to validate it.</p>
        ) : result.ok ? (
          <div className="flex items-start gap-3 rounded-xl border border-success/30 bg-success-soft p-4">
            <CheckCircle2 className="mt-0.5 size-5 text-success" aria-hidden />
            <div>
              <p className="font-semibold">Valid JSON</p>
              <p className="text-sm text-muted-foreground">Root is {stats?.rootType === "array" ? "an array" : `a${stats?.rootType === "object" ? "n" : ""} ${stats?.rootType}`}.</p>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive-soft p-4">
            <XCircle className="mt-0.5 size-5 text-destructive" aria-hidden />
            <div className="min-w-0">
              <p className="font-semibold">Invalid JSON</p>
              {result.error.line && (
                <p className="text-sm">
                  Line <strong>{result.error.line}</strong>, column <strong>{result.error.column}</strong>
                </p>
              )}
              <p className="mt-1 break-words text-sm text-muted-foreground">{result.error.message}</p>
              <p className="mt-2 text-xs text-muted-foreground">Common causes: trailing commas, single quotes, unquoted keys, comments.</p>
            </div>
          </div>
        )}
        {stats && (
          <StatGrid
            className="sm:grid-cols-2 lg:grid-cols-2"
            stats={[
              { label: "Objects", value: stats.objects },
              { label: "Arrays", value: stats.arrays },
              { label: "Keys", value: stats.keys },
              { label: "Max depth", value: stats.maxDepth },
              { label: "Strings", value: stats.strings },
              { label: "Numbers", value: stats.numbers },
              { label: "Booleans / null", value: `${stats.booleans} / ${stats.nulls}` },
              { label: "Size", value: formatBytes(stats.bytes) },
            ]}
          />
        )}
      </div>
    </div>
  );
}

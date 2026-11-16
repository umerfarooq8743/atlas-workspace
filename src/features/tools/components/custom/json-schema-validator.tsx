"use client";

import { useDeferredValue, useMemo } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { useJsonAnalysis } from "./use-json-analysis";
import { Pane, PaneGrid } from "../pane";
import { useToolInput } from "../tool-context";

const SCHEMA = JSON.stringify(
  {
    $schema: "http://json-schema.org/draft-07/schema#",
    type: "object",
    required: ["name", "email", "age"],
    properties: {
      name: { type: "string", minLength: 2 },
      email: { type: "string", format: "email" },
      age: { type: "integer", minimum: 18 },
      tags: { type: "array", items: { type: "string" }, uniqueItems: true },
    },
    additionalProperties: false,
  },
  null,
  2,
);
const DATA = JSON.stringify({ name: "A", email: "not-an-email", age: 17, tags: ["x", "x"], extra: true }, null, 2);

export default function JsonSchemaValidatorTool() {
  const [data, setData] = useToolInput(DATA, "input");
  const [schema, setSchema] = useToolInput(SCHEMA, "secondary");
  const d = useDeferredValue(data);
  const s = useDeferredValue(schema);
  const request = useMemo(() => ({ kind: "schema" as const, data: d, schema: s }), [d, s]);
  const response = useJsonAnalysis(request);
  const state = response === null
    ? { status: "idle" as const, issues: [], message: undefined }
    : !response.ok
      ? { status: "error" as const, issues: [], message: response.error }
      : response.kind === "schema"
        ? { status: response.valid ? "valid" as const : "invalid" as const, issues: response.issues, message: undefined }
        : { status: "idle" as const, issues: [], message: undefined };

  return (
    <div className="space-y-4">
      <PaneGrid className="lg:h-[24rem]">
        <Pane id="js-data" label="JSON data" value={data} onChange={setData} language="json" onClear={() => setData("")} upload=".json,application/json" />
        <Pane id="js-schema" label="JSON Schema" value={schema} onChange={setSchema} language="json" onClear={() => setSchema("")} upload=".json,application/json" />
      </PaneGrid>
      <section aria-live="polite" className="overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
        {state.status === "valid" && (
          <p className="flex items-center gap-2 px-4 py-3 text-sm font-medium">
            <CheckCircle2 className="size-4 text-success" aria-hidden /> The data is valid against the schema.
          </p>
        )}
        {state.status === "error" && (
          <p className="flex items-center gap-2 px-4 py-3 text-sm text-destructive">
            <XCircle className="size-4" aria-hidden /> {state.message}
          </p>
        )}
        {state.status === "invalid" && (
          <>
            <p className="flex items-center gap-2 border-b border-border px-4 py-3 text-sm font-medium">
              <XCircle className="size-4 text-destructive" aria-hidden /> {state.issues.length} validation error{state.issues.length === 1 ? "" : "s"}{state.issues.length === 200 ? " (first 200 shown)" : ""}
            </p>
            <ul className="divide-y divide-border text-[13px]">
              {state.issues.map((issue, i) => (
                <li key={i} className="flex gap-3 px-4 py-2">
                  <code className="shrink-0 font-mono text-[var(--syntax-property)]">{issue.path}</code>
                  <span className="text-muted-foreground">{issue.message}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        {state.status === "idle" && <p className="px-4 py-3 text-sm text-muted-foreground">Validating…</p>}
      </section>
    </div>
  );
}

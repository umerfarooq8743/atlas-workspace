"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { describeParseError, parseJson } from "../../transformations/json";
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

interface Issue {
  path: string;
  message: string;
}

export default function JsonSchemaValidatorTool() {
  const [data, setData] = useToolInput(DATA, "input");
  const [schema, setSchema] = useToolInput(SCHEMA, "secondary");
  const d = useDeferredValue(data);
  const s = useDeferredValue(schema);
  // Parse errors are known synchronously; only Ajv (loaded on demand) is async.
  const parsed = useMemo(() => {
    const pd = parseJson(d);
    const ps = parseJson(s);
    if (!ps.ok) return { error: `Schema: ${describeParseError(ps.error)}` } as const;
    if (!pd.ok) return { error: `Data: ${describeParseError(pd.error)}` } as const;
    return { data: pd.value, schema: ps.value } as const;
  }, [d, s]);

  const [validation, setValidation] = useState<{ source: typeof parsed; status: "valid" | "invalid" | "error"; issues: Issue[]; message?: string } | null>(null);
  useEffect(() => {
    if ("error" in parsed) return;
    let cancelled = false;
    Promise.all([import("ajv"), import("./ajv-formats")])
      .then(([{ default: Ajv }, formats]) => {
        const ajv = new Ajv({ allErrors: true, strict: false });
        formats.addBasicFormats(ajv);
        const validate = ajv.compile(parsed.schema as object);
        const ok = validate(parsed.data);
        if (cancelled) return;
        setValidation(
          ok
            ? { source: parsed, status: "valid", issues: [] }
            : {
                source: parsed,
                status: "invalid",
                issues: (validate.errors ?? []).map((e) => ({
                  path: e.instancePath || "(root)",
                  message: `${e.message ?? "is invalid"}${e.params && "additionalProperty" in e.params ? `: "${String((e.params as { additionalProperty: string }).additionalProperty)}"` : e.params && "allowedValues" in e.params ? `: ${JSON.stringify((e.params as { allowedValues: unknown }).allowedValues)}` : ""}`,
                })),
              },
        );
      })
      .catch((e) => !cancelled && setValidation({ source: parsed, status: "error", issues: [], message: `Schema error: ${e instanceof Error ? e.message : String(e)}` }));
    return () => {
      cancelled = true;
    };
  }, [parsed]);

  const state =
    "error" in parsed
      ? { status: "error" as const, issues: [] as Issue[], message: parsed.error }
      : validation && validation.source === parsed
        ? validation
        : { status: "idle" as const, issues: [] as Issue[], message: undefined };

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
              <XCircle className="size-4 text-destructive" aria-hidden /> {state.issues.length} validation error{state.issues.length === 1 ? "" : "s"}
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

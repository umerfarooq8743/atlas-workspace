"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { envToJson, looksSecret, parseEnv } from "../../transformations/parsers";
import { Pane } from "../pane";
import { ErrorText, PrivacyNote } from "./kit";
import { Panel } from "./shared";

const SAMPLE = `# App settings
NODE_ENV=production
PORT=3000
export APP_NAME="Atlas Workspace"
DATABASE_URL='postgres://user:pass@localhost:5432/app'
API_KEY=sk_test_1234567890 # inline comment
GREETING="Hello\\nWorld"
PORT=8080`;

export default function EnvParserTool() {
  const [raw, setRaw] = useState(SAMPLE);
  const [reveal, setReveal] = useState(false);
  const deferred = useDeferredValue(raw);
  const result = useMemo(() => parseEnv(deferred), [deferred]);
  const json = useMemo(() => envToJson(result.entries), [result]);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-3">
        <Pane id="env-input" label=".env file" value={raw} onChange={setRaw} onClear={() => setRaw("")} onSample={() => setRaw(SAMPLE)} upload=".env,text/plain" className="h-[24rem]" />
        <PrivacyNote>Your variables are parsed in this tab only. Never paste production secrets into websites you don&apos;t trust; Atlas makes no network requests with this data.</PrivacyNote>
      </div>
      <div className="space-y-4">
        {result.errors.length > 0 && <ErrorText>{result.errors.join(" · ")}</ErrorText>}
        {result.duplicates.length > 0 && (
          <p className="rounded-lg border border-warning/40 bg-warning-soft px-3 py-2 text-sm">
            Duplicate keys (the last value wins): <span className="font-mono">{result.duplicates.join(", ")}</span>
          </p>
        )}
        <Panel
          title={`${result.entries.length} variable${result.entries.length === 1 ? "" : "s"}`}
          actions={
            <Button size="xs" variant="subtle" onClick={() => setReveal((r) => !r)} aria-pressed={reveal}>
              {reveal ? <EyeOff /> : <Eye />} {reveal ? "Hide secrets" : "Show secrets"}
            </Button>
          }
        >
          <div className="scrollbar-thin max-h-64 overflow-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="py-1 pr-3 font-medium">
                    Line
                  </th>
                  <th scope="col" className="py-1 pr-3 font-medium">
                    Key
                  </th>
                  <th scope="col" className="py-1 font-medium">
                    Value
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono">
                {result.entries.map((e) => (
                  <tr key={`${e.key}-${e.line}`}>
                    <td className="py-1.5 pr-3 text-muted-foreground tabular-nums">{e.line}</td>
                    <td className="py-1.5 pr-3 font-semibold">{e.key}</td>
                    <td className="break-all py-1.5">{looksSecret(e.key) && !reveal ? "••••••••" : e.value || <span className="text-muted-foreground">(empty)</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Pane id="env-json" label="As JSON" value={json} readOnly language="json" copy download={{ filename: "env", format: "json" }} className="h-56" />
      </div>
    </div>
  );
}

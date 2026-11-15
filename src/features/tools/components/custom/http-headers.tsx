"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { AlertTriangle, Info } from "lucide-react";
import { parseHttpHeaders } from "../../transformations/parsers";
import { Pane } from "../pane";
import { PrivacyNote } from "./kit";
import { Panel } from "./shared";

const SAMPLE = `HTTP/2 200
content-type: text/html; charset=utf-8
cache-control: public, max-age=0, must-revalidate
server: nginx/1.25.3
x-powered-by: Express
set-cookie: session=abc123; Path=/; SameSite=Lax
access-control-allow-origin: *
strict-transport-security: max-age=63072000; includeSubDomains; preload
vary: Accept-Encoding`;

export default function HttpHeadersTool() {
  const [raw, setRaw] = useState(SAMPLE);
  const deferred = useDeferredValue(raw);
  const parsed = useMemo(() => parseHttpHeaders(deferred), [deferred]);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-3">
        <Pane id="headers-input" label="Raw headers" value={raw} onChange={setRaw} onClear={() => setRaw("")} onSample={() => setRaw(SAMPLE)} className="h-[26rem]" placeholder="Paste request or response headers, e.g. from your browser's network panel" />
        <PrivacyNote>Paste headers you copied from developer tools or curl -I. Toolnest only analyses the text; it never makes a request.</PrivacyNote>
      </div>
      <div className="space-y-4" aria-live="polite">
        {parsed.startLine && (
          <p className="rounded-lg bg-muted px-3 py-2 font-mono text-sm">{parsed.startLine}</p>
        )}
        {parsed.errors.length > 0 && (
          <Panel title="Problems">
            <ul className="list-disc space-y-1 pl-5 text-sm text-destructive">
              {parsed.errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </Panel>
        )}
        <Panel title={`${parsed.headers.length} header${parsed.headers.length === 1 ? "" : "s"}`}>
          {parsed.headers.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing parsed yet.</p>
          ) : (
            <dl className="divide-y divide-border">
              {parsed.headers.map((h, i) => (
                <div key={`${h.name}-${i}`} className="py-2.5">
                  <dt className="font-mono text-[13px] font-semibold">{h.name}</dt>
                  <dd className="break-all font-mono text-[13px] text-muted-foreground">{h.value}</dd>
                  {h.known && (
                    <dd className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Info className="size-3" aria-hidden /> {h.known}
                    </dd>
                  )}
                  {h.warning && (
                    <dd className="mt-1 flex items-center gap-1.5 text-xs text-warning">
                      <AlertTriangle className="size-3" aria-hidden /> {h.warning}
                    </dd>
                  )}
                </div>
              ))}
            </dl>
          )}
        </Panel>
        {parsed.missingSecurity.length > 0 && (
          <Panel title="Security headers not present">
            <ul className="flex flex-wrap gap-2">
              {parsed.missingSecurity.map((h) => (
                <li key={h} className="rounded-full border border-warning/40 bg-warning-soft px-2.5 py-1 font-mono text-xs">
                  {h}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">Recommendations depend on the site. Some headers (e.g. HSTS) only make sense over HTTPS.</p>
          </Panel>
        )}
      </div>
    </div>
  );
}

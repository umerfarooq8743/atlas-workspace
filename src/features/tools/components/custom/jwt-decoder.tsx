"use client";

import { useDeferredValue, useMemo } from "react";
import { Badge } from "@/components/ui/display";
import { Textarea } from "@/components/ui/input";
import { decodeJwt, encodeBase64 } from "../../transformations/dev";
import { useToolInput } from "../tool-context";
import { CopyField, Panel } from "./shared";

const now = Math.floor(Date.now() / 1000);
const SAMPLE = [
  encodeBase64(JSON.stringify({ alg: "HS256", typ: "JWT" }), true),
  encodeBase64(JSON.stringify({ sub: "user_123", name: "Zoë Okafor", roles: ["editor"], iat: now - 3600, exp: now + 3600, iss: "https://auth.example.com" }), true),
  "dGhpcy1pcy1ub3QtYS1yZWFsLXNpZ25hdHVyZQ",
].join(".");

export default function JwtDecoderTool() {
  const [input, setInput] = useToolInput(SAMPLE);
  const deferred = useDeferredValue(input);
  const result = useMemo(() => {
    if (!deferred.trim()) return null;
    try {
      return { ok: true as const, jwt: decodeJwt(deferred) };
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : String(e) };
    }
  }, [deferred]);

  const [h, p, s] = input.trim().split(".");

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="jwt-input" className="text-[13px] font-medium">
          Encoded token
        </label>
        <Textarea id="jwt-input" value={input} onChange={(e) => setInput(e.target.value)} rows={4} spellCheck={false} className="break-all font-mono text-[13px]" aria-describedby="jwt-colors" />
        {h && p && s !== undefined && (
          <p id="jwt-colors" className="break-all font-mono text-xs">
            <span className="text-[var(--syntax-tag)]">{h}</span>.<span className="text-[var(--syntax-keyword)]">{p}</span>.<span className="text-[var(--syntax-string)]">{s}</span>
          </p>
        )}
      </div>
      {result && !result.ok && <p className="rounded-lg bg-destructive-soft px-4 py-3 text-sm text-destructive">{result.error}</p>}
      {result?.ok && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title={<span className="text-[var(--syntax-tag)]">Header</span>}>
            <pre tabIndex={0} className="overflow-x-auto font-mono text-[13px]">{JSON.stringify(result.jwt.header, null, 2)}</pre>
          </Panel>
          <Panel title={<span className="text-[var(--syntax-keyword)]">Payload</span>}>
            <pre tabIndex={0} className="scrollbar-thin max-h-80 overflow-auto font-mono text-[13px]">{JSON.stringify(result.jwt.payload, null, 2)}</pre>
          </Panel>
          {result.jwt.claims.length > 0 && (
            <Panel title="Registered claims" className="lg:col-span-2">
              <ul className="divide-y divide-border text-sm">
                {result.jwt.claims.map((c) => (
                  <li key={c.claim} className="flex flex-wrap items-center gap-3 py-2">
                    <code className="w-10 font-mono text-xs text-muted-foreground">{c.claim}</code>
                    <span className="w-24 font-medium">{c.label}</span>
                    <span className="min-w-0 flex-1 break-all font-mono text-[13px]">{c.value}</span>
                    {c.status === "expired" && <Badge tone="destructive">Expired</Badge>}
                    {c.status === "not-yet-valid" && <Badge tone="warning">Not yet valid</Badge>}
                    {c.status === "ok" && <Badge tone="success">OK</Badge>}
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          <div className="min-w-0 lg:col-span-2">
            <CopyField label="Signature" value={result.jwt.signature} />
            <p className="mt-2 text-xs text-muted-foreground">The signature is shown but not verified. Verification requires the issuer&apos;s secret or public key and must happen on a trusted server.</p>
          </div>
        </div>
      )}
    </div>
  );
}

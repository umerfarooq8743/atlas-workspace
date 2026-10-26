"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCopy } from "@/hooks/use-browser";
import { cn } from "@/lib/utils";
import { CASE_MODES, convertCase, type CaseMode } from "../../transformations/text";
import { Pane, PaneGrid } from "../pane";
import { useToolInput } from "../tool-context";

const SAMPLE = "The quick brown fox jumps over the lazy dog\nXMLHttpRequest user_id getHTTPResponse";

function CaseRow({ label, value }: { label: string; value: string }) {
  const { copied, copy } = useCopy();
  return (
    <li className="flex items-center gap-3 border-b border-border px-4 py-2.5 last:border-0">
      <span className="w-36 shrink-0 text-xs font-medium text-muted-foreground">{label}</span>
      <code className="min-w-0 flex-1 truncate font-mono text-[13px]" title={value}>
        {value.split("\n")[0]}
        {value.includes("\n") && <span className="text-muted-foreground"> …</span>}
      </code>
      <Button size="icon-xs" variant="subtle" aria-label={`Copy ${label}`} onClick={() => void copy(value)} disabled={!value}>
        {copied ? <Check className="text-success" /> : <Copy />}
      </Button>
    </li>
  );
}

export default function CaseConverterTool() {
  const [input, setInput] = useToolInput(SAMPLE);
  const [mode, setMode] = useState<CaseMode>("title");
  const deferred = useDeferredValue(input);
  const output = useMemo(() => convertCase(deferred, mode), [deferred, mode]);
  const all = useMemo(() => (deferred.length < 20_000 ? CASE_MODES.map((m) => ({ ...m, value: convertCase(deferred, m.id) })) : []), [deferred]);

  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label="Target case" className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-surface p-2 shadow-xs">
        {CASE_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={mode === m.id}
            onClick={() => setMode(m.id)}
            className={cn(
              "h-8 rounded-md px-3 font-mono text-[12.5px] transition-colors",
              mode === m.id ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            {m.label}
          </button>
        ))}
      </div>
      <PaneGrid className="lg:h-[24rem]">
        <Pane id="case-input" label="Input" value={input} onChange={setInput} onClear={() => setInput("")} onSample={() => setInput(SAMPLE)} onPaste placeholder="Type or paste text…" />
        <Pane id="case-output" label={CASE_MODES.find((m) => m.id === mode)!.label} value={output} readOnly copy download={{ filename: `text-${mode}`, format: "txt" }} />
      </PaneGrid>
      {all.length > 0 && input && (
        <section aria-labelledby="all-cases" className="rounded-xl border border-border bg-surface shadow-xs">
          <h2 id="all-cases" className="border-b border-border px-4 py-3 text-[13px] font-semibold">
            All conversions <span className="font-normal text-muted-foreground">(first line shown, copy gets everything)</span>
          </h2>
          <ul>
            {all.map((m) => (
              <CaseRow key={m.id} label={m.label} value={m.value} />
            ))}
          </ul>
        </section>
      )}
      <details className="rounded-xl border border-border bg-surface-sunken/50 px-4 py-3 text-sm text-muted-foreground">
        <summary className="cursor-pointer font-medium text-foreground">How ambiguous cases are handled</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Programming cases (camel, snake, kebab…) split words at spaces, punctuation and capital letters, keep acronyms together (XMLHttp → xml_http) and keep digits with the preceding word.</li>
          <li>Each line is converted separately, so lists keep their structure.</li>
          <li>Title Case keeps short words like “of” and “the” lowercase (except first and last), and leaves acronyms and brand names such as NASA or iPhone unchanged.</li>
          <li>Train-Case normalises acronyms (X-Api-Key); Header-Case keeps them (X-API-Key).</li>
          <li>Unicode letters are supported; German ß becomes SS in uppercase.</li>
        </ul>
      </details>
    </div>
  );
}

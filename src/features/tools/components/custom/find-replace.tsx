"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/primitives";
import { findReplace } from "../../transformations/text";
import { Pane, PaneGrid } from "../pane";
import { useToolInput } from "../tool-context";

const SAMPLE = "Contact: john.doe@example.com, JANE@example.org\nSupport: help@example.com\nDates: 2024-03-15 and 2025-12-01";

export default function FindReplaceTool() {
  const [input, setInput] = useToolInput(SAMPLE);
  const [find, setFind] = useState("example");
  const [replace, setReplace] = useState("atlas");
  const [regex, setRegex] = useState(false);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [multiline, setMultiline] = useState(true);
  const deferred = useDeferredValue(input);
  const result = useMemo(() => findReplace(deferred, { find, replace, regex, caseSensitive, wholeWord, multiline }), [deferred, find, replace, regex, caseSensitive, wholeWord, multiline]);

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
            {result.error ? <span className="text-destructive">{result.error}</span> : `${result.count} match${result.count === 1 ? "" : "es"} replaced`}
          </span>
        </div>
      </div>
      <PaneGrid>
        <Pane id="fr-input" label="Input" value={input} onChange={setInput} onClear={() => setInput("")} onSample={() => setInput(SAMPLE)} upload=".txt,.md,.csv,.json,text/*" onPaste />
        <Pane id="fr-output" label="Result" value={result.output} readOnly copy download={{ filename: "replaced", format: "txt" }} />
      </PaneGrid>
    </div>
  );
}

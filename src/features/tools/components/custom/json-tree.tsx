"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { ChevronsDownUp, ChevronsUpDown, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { describeParseError, parseJson } from "../../transformations/json";
import { Pane } from "../pane";
import { useToolInput } from "../tool-context";
import { JsonTree } from "./json-tree-view";

export const TREE_SAMPLE = JSON.stringify(
  {
    users: [
      { id: 1, name: "Ana López", roles: ["admin", "editor"], profile: { city: "Madrid", verified: true } },
      { id: 2, name: "Kenji Takahashi", roles: ["viewer"], profile: { city: "Osaka", verified: false } },
    ],
    meta: { total: 2, generated: "2026-10-24T09:00:00Z", next: null },
  },
  null,
  2,
);

export default function JsonTreeTool() {
  const [input, setInput] = useToolInput(TREE_SAMPLE);
  const [filter, setFilter] = useState("");
  const [depth, setDepth] = useState(2);
  const deferred = useDeferredValue(input);
  const parsed = useMemo(() => parseJson(deferred), [deferred]);

  return (
    <div className="grid gap-4 lg:h-[max(30rem,calc(100dvh-20rem))] lg:grid-cols-2">
      <Pane
        id="jt-input"
        label="JSON"
        value={input}
        onChange={setInput}
        language="json"
        onSample={() => setInput(TREE_SAMPLE)}
        onClear={() => setInput("")}
        upload=".json,application/json"
        onPaste
        error={!parsed.ok && input.trim() ? { message: describeParseError(parsed.error), line: parsed.error.line } : null}
      />
      <section aria-labelledby="jt-tree" className="flex min-h-[24rem] flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
        <header className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
          <h2 id="jt-tree" className="mr-auto text-[13px] font-semibold">
            Tree
          </h2>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter keys & values" aria-label="Filter tree" className="h-7 w-48 pl-7 text-xs" />
          </div>
          <Button size="xs" variant="subtle" onClick={() => setDepth(99)}>
            <ChevronsUpDown /> Expand
          </Button>
          <Button size="xs" variant="subtle" onClick={() => setDepth(1)}>
            <ChevronsDownUp /> Collapse
          </Button>
        </header>
        <div className="scrollbar-thin min-h-0 flex-1 overflow-auto p-3">
          {parsed.ok ? <JsonTree key={depth} value={parsed.value} filter={filter} expandDepth={depth} /> : <p className="text-sm text-muted-foreground">{input.trim() ? "Fix the JSON on the left to explore it." : "Paste JSON to explore it."}</p>}
        </div>
        <p className="border-t border-border px-3 py-1.5 text-[11px] text-muted-foreground">Hover a node and click the copy icon to copy its JSONPath.</p>
      </section>
    </div>
  );
}

"use client";

import { useDeferredValue, useMemo } from "react";
import { Minus, Pencil, Plus } from "lucide-react";
import { Badge } from "@/components/ui/display";
import { describeParseError, diffJson, parseJson } from "../../transformations/json";
import { Pane, PaneGrid } from "../pane";
import { useToolInput } from "../tool-context";

const LEFT = JSON.stringify({ name: "Atlas", version: 1, features: ["resumes", "tools"], settings: { theme: "light", autosave: true } }, null, 2);
const RIGHT = JSON.stringify({ name: "Atlas Workspace", version: 2, features: ["resumes", "tools", "notes"], settings: { theme: "dark" }, beta: true }, null, 2);

const preview = (v: unknown) => {
  const s = JSON.stringify(v);
  return s && s.length > 80 ? `${s.slice(0, 80)}…` : s;
};

export default function JsonDiffTool() {
  const [left, setLeft] = useToolInput(LEFT, "input");
  const [right, setRight] = useToolInput(RIGHT, "secondary");
  const a = useDeferredValue(left);
  const b = useDeferredValue(right);
  const pa = useMemo(() => parseJson(a), [a]);
  const pb = useMemo(() => parseJson(b), [b]);
  const changes = useMemo(() => (pa.ok && pb.ok ? diffJson(pa.value, pb.value) : null), [pa, pb]);

  return (
    <div className="space-y-4">
      <PaneGrid className="lg:h-[22rem]">
        <Pane id="jd-left" label="Original JSON" value={left} onChange={setLeft} language="json" onClear={() => setLeft("")} upload=".json,application/json" error={!pa.ok && left.trim() ? { message: describeParseError(pa.error), line: pa.error.line } : null} />
        <Pane id="jd-right" label="Changed JSON" value={right} onChange={setRight} language="json" onClear={() => setRight("")} upload=".json,application/json" error={!pb.ok && right.trim() ? { message: describeParseError(pb.error), line: pb.error.line } : null} />
      </PaneGrid>
      <section aria-labelledby="jd-result" className="overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
        <header className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2.5">
          <h2 id="jd-result" className="mr-auto text-[13px] font-semibold">
            Structural differences
          </h2>
          {changes && (
            <>
              <Badge tone="success">{changes.filter((c) => c.kind === "added").length} added</Badge>
              <Badge tone="destructive">{changes.filter((c) => c.kind === "removed").length} removed</Badge>
              <Badge tone="warning">{changes.filter((c) => c.kind === "changed").length} changed</Badge>
            </>
          )}
        </header>
        {!changes ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">Both sides must be valid JSON to compare.</p>
        ) : changes.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">No differences. The documents are structurally identical (key order is ignored).</p>
        ) : (
          <ul className="scrollbar-thin max-h-[28rem] divide-y divide-border overflow-auto font-mono text-[12.5px]">
            {changes.map((c, i) => (
              <li key={i} className="flex items-start gap-3 px-4 py-2">
                {c.kind === "added" ? <Plus className="mt-0.5 size-3.5 shrink-0 text-success" aria-label="Added" /> : c.kind === "removed" ? <Minus className="mt-0.5 size-3.5 shrink-0 text-destructive" aria-label="Removed" /> : <Pencil className="mt-0.5 size-3.5 shrink-0 text-warning" aria-label="Changed" />}
                <span className="min-w-0">
                  <span className="text-[var(--syntax-property)]">{c.path}</span>
                  <span className="block break-all text-muted-foreground">
                    {c.kind === "changed" ? (
                      <>
                        <del className="text-destructive">{preview(c.left)}</del> → <ins className="text-success no-underline">{preview(c.right)}</ins>
                      </>
                    ) : c.kind === "added" ? (
                      <ins className="text-success no-underline">{preview(c.right)}</ins>
                    ) : (
                      <del className="text-destructive">{preview(c.left)}</del>
                    )}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

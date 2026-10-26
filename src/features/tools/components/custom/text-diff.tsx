"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { diffArrays, diffChars, diffLines, diffWords, type ChangeObject } from "diff";
import { ArrowLeftRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Segmented, Switch } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { Pane, PaneGrid } from "../pane";
import { useToolInput } from "../tool-context";

const LEFT = "Atlas Workspace is a private workspace.\nIt stores resumes in your browser.\nExport a backup regularly.\nThanks for reading!";
const RIGHT = "Atlas Workspace is a private, local-first workspace.\nIt stores resumes and notes in your browser.\nThanks for reading!\nHave a great day.";

type Mode = "lines" | "words" | "chars";

export default function TextDiffTool() {
  const [left, setLeft] = useToolInput(LEFT, "input");
  const [right, setRight] = useToolInput(RIGHT, "secondary");
  const [mode, setMode] = useState<Mode>("lines");
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [ignoreWs, setIgnoreWs] = useState(false);
  const a = useDeferredValue(left);
  const b = useDeferredValue(right);

  const parts = useMemo<ChangeObject<string>[]>(() => {
    // Line diffs take a comparator; normalise case/whitespace there so the original text is still shown.
    const norm = (s: string) => {
      let v = ignoreWs ? s.trim().replace(/\s+/g, " ") : s;
      if (ignoreCase) v = v.toLowerCase();
      return v;
    };
    if (mode === "lines" || (a.length + b.length > 400_000 && mode === "chars")) {
      if (!ignoreCase && !ignoreWs) return diffLines(a, b);
      // diffLines has no comparator option, so diff the line arrays and rebuild line chunks.
      return diffArrays(a.split("\n"), b.split("\n"), { comparator: (x, y) => norm(x) === norm(y) }).map((c) => ({
        value: c.value.map((l) => `${l}\n`).join(""),
        added: c.added,
        removed: c.removed,
        count: c.count,
      }));
    }
    if (mode === "words") return diffWords(a, b, { ignoreCase });
    return diffChars(a, b, { ignoreCase });
  }, [a, b, mode, ignoreCase, ignoreWs]);

  const added = parts.filter((p) => p.added).reduce((n, p) => n + (mode === "lines" ? (p.count ?? 0) : 1), 0);
  const removed = parts.filter((p) => p.removed).reduce((n, p) => n + (mode === "lines" ? (p.count ?? 0) : 1), 0);
  const identical = parts.every((p) => !p.added && !p.removed);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-xs">
        <Segmented label="Compare by" value={mode} onValueChange={setMode} options={[{ value: "lines", label: "Lines" }, { value: "words", label: "Words" }, { value: "chars", label: "Characters" }]} />
        <label className="flex items-center gap-2 text-[13px]">
          <Switch checked={ignoreCase} onCheckedChange={setIgnoreCase} /> Ignore case
        </label>
        {mode === "lines" && (
          <label className="flex items-center gap-2 text-[13px]">
            <Switch checked={ignoreWs} onCheckedChange={setIgnoreWs} /> Ignore whitespace
          </label>
        )}
        <Button
          size="sm"
          variant="ghost"
          className="ml-auto"
          onClick={() => {
            setLeft(right);
            setRight(left);
          }}
        >
          <ArrowLeftRight /> Swap
        </Button>
      </div>
      <PaneGrid className="lg:h-[20rem]">
        <Pane id="diff-left" label="Original" value={left} onChange={setLeft} onClear={() => setLeft("")} upload=".txt,.md,.json,.csv,text/*" />
        <Pane id="diff-right" label="Changed" value={right} onChange={setRight} onClear={() => setRight("")} upload=".txt,.md,.json,.csv,text/*" />
      </PaneGrid>
      <section aria-labelledby="diff-result" className="overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
        <header className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-2.5">
          <h2 id="diff-result" className="mr-auto text-[13px] font-semibold">
            Differences
          </h2>
          <span className="text-xs text-success">+{added} added</span>
          <span className="text-xs text-destructive">−{removed} removed</span>
        </header>
        {identical ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">The texts are identical{ignoreCase || ignoreWs ? " with the current options" : ""}.</p>
        ) : (
          <pre className="scrollbar-thin max-h-[32rem] overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-[13px] leading-relaxed" aria-label="Diff output: insertions and deletions are marked">
            {parts.map((p, i) =>
              p.added ? (
                <ins key={i} className="rounded-sm bg-success-soft text-success no-underline decoration-success/50 [text-decoration-line:underline]">
                  {p.value}
                </ins>
              ) : p.removed ? (
                <del key={i} className="rounded-sm bg-destructive-soft text-destructive">
                  {p.value}
                </del>
              ) : (
                <span key={i} className={cn(mode === "lines" && "text-muted-foreground")}>
                  {p.value}
                </span>
              ),
            )}
          </pre>
        )}
      </section>
    </div>
  );
}

"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { ArrowLeftRight, ChevronDown, ChevronUp, ClipboardCopy, Download, Eraser, GitCompareArrows, Info, Loader2, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Callout, Kbd } from "@/components/ui/display";
import { NativeSelect } from "@/components/ui/input";
import { Segmented, Switch, Tooltip } from "@/components/ui/primitives";
import { useCopy, useHotkeys, useMediaQuery } from "@/hooks/use-browser";
import { downloadText } from "@/lib/export/download";
import { cn } from "@/lib/utils";
import { comparisonSummary, DEFAULT_DIFF_OPTIONS, DIFF_MODE_LABELS, diffReport, formatSimilarity, similarityExplanation, type DiffMode, type DiffOptions, type DiffResult } from "../../transformations/text-diff";
import { Pane, PaneGrid } from "../pane";
import { useToolInput } from "../tool-context";
import { DiffView, type DiffViewMode } from "./diff-view";
import { TextCountsFooter } from "./text-workspace";
import { useTextCompare } from "./use-text-compare";

const LEFT = "Toolnest is a private workspace.\nIt stores resumes in your browser.\nExport a backup regularly.\nThanks for reading!";
const RIGHT = "Toolnest is a private, local-first workspace.\nIt stores resumes and notes in your browser.\nThanks for reading!\nHave a great day.";
const UPLOAD = ".txt,.md,.json,.csv,.log,.xml,.yaml,.yml,text/*";

const DEFAULT_VIEW = { collapse: true, context: 3, auto: true } as const;

function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="flex items-center gap-2 text-[13px]" title={hint}>
      <Switch checked={checked} onCheckedChange={onChange} /> {label}
    </label>
  );
}

function Stat({ label, value, tone, sub }: { label: string; value: ReactNode; tone?: "success" | "destructive"; sub?: ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-surface px-3 py-2.5">
      <dt className="truncate text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className={cn("mt-0.5 text-lg font-semibold tabular-nums", tone === "success" && "text-success", tone === "destructive" && "text-destructive")}>{value}</dd>
      {sub && <dd className="text-[11px] text-muted-foreground">{sub}</dd>}
    </div>
  );
}

function DiffStatsPanel({ result }: { result: DiffResult }) {
  const { stats, options } = result;
  const words = (n: number | null) => (n === null ? "—" : n.toLocaleString());
  return (
    <section aria-labelledby="diff-stats" className="rounded-xl border border-border bg-surface-sunken/40 p-4">
      <h2 id="diff-stats" className="sr-only">
        Comparison statistics
      </h2>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <div className="col-span-2 min-w-0 rounded-lg border border-primary/30 bg-primary-soft/40 px-3 py-2.5 sm:col-span-3 lg:col-span-2">
          <dt className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Similarity ({DIFF_MODE_LABELS[options.mode].units})
            <Tooltip content="2 × units common to both texts ÷ (units in original + units in modified). Units are lines, words or characters depending on the mode, after the options; common units come from a minimal alignment.">
              <button type="button" aria-label="How similarity is calculated" className="rounded text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Info className="size-3.5" />
              </button>
            </Tooltip>
          </dt>
          <dd className="mt-0.5 text-2xl font-semibold tabular-nums" data-testid="similarity">
            {formatSimilarity(stats.similarity)}
          </dd>
          <dd className="text-[11px] text-muted-foreground">{similarityExplanation(result)}</dd>
        </div>
        <Stat label="Changed sections" value={stats.changedSections.toLocaleString()} />
        <Stat label="Lines added" value={`+${stats.addedLines.toLocaleString()}`} tone="success" />
        <Stat label="Lines removed" value={`−${stats.removedLines.toLocaleString()}`} tone="destructive" />
        <Stat label="Words + / −" value={`+${words(stats.addedWords)} / −${words(stats.removedWords)}`} sub={stats.addedWords === null ? "Too many changes to count exactly" : undefined} />
      </dl>
      <table className="mt-3 w-full text-left text-[12px] tabular-nums">
        <caption className="sr-only">Text sizes</caption>
        <thead className="text-muted-foreground">
          <tr>
            <th scope="col" className="py-1 font-medium">
              Text
            </th>
            <th scope="col" className="py-1 text-right font-medium">
              Words
            </th>
            <th scope="col" className="py-1 text-right font-medium">
              Characters
            </th>
            <th scope="col" className="py-1 text-right font-medium">
              Lines
            </th>
          </tr>
        </thead>
        <tbody>
          {(
            [
              ["Original", stats.original],
              ["Modified", stats.modified],
            ] as const
          ).map(([name, side]) => (
            <tr key={name} className="border-t border-border">
              <th scope="row" className="py-1 font-medium">
                {name}
              </th>
              <td className="py-1 text-right">{side.words.toLocaleString()}</td>
              <td className="py-1 text-right">{side.characters.toLocaleString()}</td>
              <td className="py-1 text-right">{side.lines.toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default function TextDiffTool() {
  const [left, setLeft] = useToolInput(LEFT, "input");
  const [right, setRight] = useToolInput(RIGHT, "secondary");
  const [options, setOptions] = useState<DiffOptions>(DEFAULT_DIFF_OPTIONS);
  const [auto, setAuto] = useState<boolean>(DEFAULT_VIEW.auto);
  const [collapse, setCollapse] = useState<boolean>(DEFAULT_VIEW.collapse);
  const [context, setContext] = useState<number>(DEFAULT_VIEW.context);
  const wide = useMediaQuery("(min-width: 768px)", true);
  const [viewChoice, setViewChoice] = useState<DiffViewMode | null>(null);
  const view: DiffViewMode = viewChoice ?? (wide ? "split" : "unified");
  const [active, setActive] = useState<{ result: DiffResult; index: number } | null>(null);
  const { copy } = useCopy();

  const request = useMemo(() => ({ original: left, modified: right, options }), [left, right, options]);
  const { outcome, pending, outdated, compareNow, cancel } = useTextCompare(request, auto);
  const result = outcome?.result ?? null;
  const changeCount = result?.stats.changedSections ?? 0;
  const activeIndex = active && active.result === result ? active.index : null;

  const set = <K extends keyof DiffOptions>(key: K, value: DiffOptions[K]) => setOptions((o) => ({ ...o, [key]: value }));

  const go = useCallback(
    (delta: 1 | -1) => {
      if (!result || changeCount === 0) return;
      const current = active && active.result === result ? active.index : delta === 1 ? -1 : changeCount;
      const index = (current + delta + changeCount) % changeCount;
      setActive({ result, index });
    },
    [active, changeCount, result],
  );

  useHotkeys({ "mod+enter": compareNow, f7: () => go(1), "shift+f7": () => go(-1) }, { allowInInputs: true });

  const swap = () => {
    setLeft(right);
    setRight(left);
  };
  const clearBoth = () => {
    const [l, r] = [left, right];
    setLeft("");
    setRight("");
    toast.success("Both texts cleared", {
      action: {
        label: "Undo",
        onClick: () => {
          setLeft(l);
          setRight(r);
        },
      },
    });
  };
  const reset = () => {
    setOptions(DEFAULT_DIFF_OPTIONS);
    setAuto(DEFAULT_VIEW.auto);
    setCollapse(DEFAULT_VIEW.collapse);
    setContext(DEFAULT_VIEW.context);
    setViewChoice(null);
    setActive(null);
    toast.success("Comparison settings reset");
  };
  const download = () => {
    if (!result) return;
    downloadText(diffReport(result, context), "text-comparison-report", "txt");
    toast.success("Report downloaded");
  };

  const empty = !left && !right;
  const anyOption = options.ignoreCase || options.ignoreWhitespace || options.trimWhitespace || options.ignoreBlankLines;

  return (
    <div className="space-y-4">
      <PaneGrid className="lg:h-[22rem]">
        <Pane id="diff-left" label="Original text" value={left} onChange={setLeft} onClear={() => setLeft("")} onPaste copy upload={UPLOAD} placeholder="Paste or type the original version…" footer={<TextCountsFooter value={left} />} />
        <Pane id="diff-right" label="Modified text" value={right} onChange={setRight} onClear={() => setRight("")} onPaste copy upload={UPLOAD} placeholder="Paste or type the changed version…" footer={<TextCountsFooter value={right} />} />
      </PaneGrid>

      <section aria-label="Comparison settings" className="space-y-3 rounded-xl border border-border bg-surface p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <Segmented
            label="Compare by"
            value={options.mode}
            onValueChange={(mode: DiffMode) => set("mode", mode)}
            options={[
              { value: "lines", label: "Lines", title: "Line by line" },
              { value: "words", label: "Words", title: "Word by word" },
              { value: "chars", label: "Characters", title: "Character by character" },
            ]}
          />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Tooltip content="Compare now" shortcut="Ctrl ↵">
              <Button size="sm" variant="primary" onClick={compareNow} aria-keyshortcuts="Control+Enter">
                <GitCompareArrows /> Compare
              </Button>
            </Tooltip>
            <Button size="sm" variant="secondary" onClick={swap}>
              <ArrowLeftRight /> Swap
            </Button>
            <Button size="sm" variant="secondary" onClick={clearBoth} disabled={empty}>
              <Eraser /> Clear both
            </Button>
            <Tooltip content="Reset all comparison settings (your texts stay)">
              <Button size="sm" variant="ghost" onClick={reset}>
                <RotateCcw /> Reset
              </Button>
            </Tooltip>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-3">
          <Toggle label="Match case" checked={!options.ignoreCase} onChange={(v) => set("ignoreCase", !v)} hint="Off: “Hello” and “hello” count as the same" />
          <Toggle label="Ignore all whitespace" checked={options.ignoreWhitespace} onChange={(v) => set("ignoreWhitespace", v)} hint="Spaces, tabs and their amount are ignored" />
          <Toggle label="Ignore leading/trailing spaces" checked={options.trimWhitespace} onChange={(v) => set("trimWhitespace", v)} hint="Spaces at the start and end of each line are ignored" />
          <Toggle label="Ignore blank lines" checked={options.ignoreBlankLines} onChange={(v) => set("ignoreBlankLines", v)} hint="Empty lines are left out of the comparison" />
          <Toggle label="Auto-compare" checked={auto} onChange={setAuto} hint="Compare automatically shortly after you stop typing" />
        </div>
        <p className="text-xs text-muted-foreground">Options only change how lines are matched. Your texts are never modified, and everything runs in this browser.</p>
      </section>

      {outcome?.error && (
        <Callout tone="destructive" role="alert">
          {outcome.error}
        </Callout>
      )}

      {result && <DiffStatsPanel result={result} />}

      <section aria-labelledby="diff-result" aria-busy={pending} className="overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
        <header className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2.5">
          <h2 id="diff-result" className="mr-auto text-[13px] font-semibold">
            Differences
            {result && !result.stats.identical && (
              <span className="ml-2 font-normal text-muted-foreground" aria-live="polite">
                {activeIndex !== null ? `Change ${activeIndex + 1} of ${changeCount}` : `${changeCount} change${changeCount === 1 ? "" : "s"}`}
              </span>
            )}
          </h2>
          {pending && (
            <span role="status" className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" /> Comparing…
              <Button size="xs" variant="ghost" onClick={cancel}>
                <X /> Cancel
              </Button>
            </span>
          )}
          {!pending && outdated && (
            <span role="status" className="text-xs text-warning">
              Texts changed. Press Compare to update.
            </span>
          )}
          <Segmented
            size="xs"
            label="Layout"
            value={view}
            onValueChange={(v: DiffViewMode) => setViewChoice(v)}
            options={[
              { value: "split", label: "Side by side" },
              { value: "unified", label: "Unified" },
            ]}
          />
          <div className="flex items-center gap-0.5">
            <Tooltip content="Previous change" shortcut="⇧ F7">
              <Button size="icon-xs" variant="subtle" aria-label="Previous change" aria-keyshortcuts="Shift+F7" onClick={() => go(-1)} disabled={changeCount === 0}>
                <ChevronUp />
              </Button>
            </Tooltip>
            <Tooltip content="Next change" shortcut="F7">
              <Button size="icon-xs" variant="subtle" aria-label="Next change" aria-keyshortcuts="F7" onClick={() => go(1)} disabled={changeCount === 0}>
                <ChevronDown />
              </Button>
            </Tooltip>
          </div>
          <label className="flex items-center gap-2 text-xs">
            <Switch checked={collapse} onCheckedChange={setCollapse} /> Collapse unchanged
          </label>
          <label className="flex items-center gap-1.5 text-xs">
            <span className="text-muted-foreground">Context</span>
            <NativeSelect aria-label="Context lines around changes" value={String(context)} onChange={(e) => setContext(Number(e.target.value))} className="h-7 w-16 text-xs" disabled={!collapse}>
              {[0, 1, 3, 5, 10].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </NativeSelect>
          </label>
          <Tooltip content="Copy the comparison summary">
            <Button size="icon-xs" variant="subtle" aria-label="Copy comparison summary" disabled={!result} onClick={() => result && void copy(comparisonSummary(result), "Summary copied")}>
              <ClipboardCopy />
            </Button>
          </Tooltip>
          <Tooltip content="Download report (.txt)">
            <Button size="icon-xs" variant="subtle" aria-label="Download comparison report" disabled={!result} onClick={download}>
              <Download />
            </Button>
          </Tooltip>
        </header>

        {result?.lineAlignmentLimited && (
          <Callout tone="warning" className="m-3">
            These texts differ in too many lines to align exactly, so every line is shown as replaced. Statistics marked “below” are upper bounds.
          </Callout>
        )}
        <div className={cn(pending && "opacity-60 transition-opacity")}>
          {empty ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">Paste or type text in both panels to see the differences.</p>
          ) : !result ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">{pending ? "Comparing…" : "Press Compare to see the differences."}</p>
          ) : result.stats.identical ? (
            <p className="px-4 py-8 text-center text-sm text-success">
              No differences{anyOption ? " with the current options" : ""}. The texts are identical.
            </p>
          ) : (
            <DiffView result={result} view={view} collapse={collapse} context={context} activeChange={activeIndex} idPrefix="diff" />
          )}
        </div>
        <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border px-4 py-2 text-[11px] text-muted-foreground">
          <span>
            <span aria-hidden className="mr-1 inline-block rounded-sm bg-destructive/20 px-1 font-mono text-destructive line-through">−</span>
            Removed
          </span>
          <span>
            <span aria-hidden className="mr-1 inline-block rounded-sm bg-success/20 px-1 font-mono text-success underline">+</span>
            Added
          </span>
          <span>
            <span aria-hidden className="mr-1 font-mono">≈</span>
            Same after ignoring case/whitespace
          </span>
          <span className="ml-auto hidden sm:inline">
            <Kbd>F7</Kbd> next · <Kbd>Shift</Kbd> <Kbd>F7</Kbd> previous · <Kbd>Ctrl</Kbd> <Kbd>Enter</Kbd> compare
          </span>
        </footer>
      </section>
    </div>
  );
}

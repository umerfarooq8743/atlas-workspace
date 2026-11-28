"use client";

import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { viewItems, type DiffBlock, type DiffLine, type DiffResult, type LinePair, type Segment } from "../../transformations/text-diff";

export type DiffViewMode = "split" | "unified";

const ROW_BUDGET = 1_500;
const EMPTY: ReadonlySet<number> = new Set();
type ChangeBlock = Extract<DiffBlock, { type: "change" }>;

function Segments({ segments, side }: { segments: Segment[]; side: "left" | "right" }) {
  return (
    <>
      {segments.map((s, i) =>
        s.type === "equal" ? (
          <span key={i}>{s.text}</span>
        ) : side === "left" ? (
          <del key={i} className="rounded-sm bg-destructive/20 text-destructive line-through decoration-destructive/60 dark:bg-destructive/30">
            {s.text}
          </del>
        ) : (
          <ins key={i} className="rounded-sm bg-success/20 text-success underline decoration-success/60 underline-offset-2 dark:bg-success/30">
            {s.text}
          </ins>
        ),
      )}
    </>
  );
}

const LINE_TONE = {
  removed: "bg-destructive-soft/70",
  added: "bg-success-soft/70",
  equal: "",
  empty: "bg-muted/40",
} as const;

const MARKER = { removed: "−", added: "+", equal: " ", empty: " " } as const;
const SR_LABEL = { removed: "Removed: ", added: "Added: ", equal: "", empty: "" } as const;

function LineNo({ no }: { no?: number }) {
  return <td className="w-11 select-none border-r border-border px-2 text-right align-top font-mono text-[11px] leading-6 text-muted-foreground tabular-nums">{no ?? ""}</td>;
}

function LineText({ kind, text, segments, side, normalized }: { kind: keyof typeof LINE_TONE; text?: string; segments?: Segment[] | null; side: "left" | "right"; normalized?: boolean }) {
  return (
    <td className={cn("align-top font-mono text-[13px] leading-6", LINE_TONE[kind])}>
      <div className="flex min-w-0">
        <span aria-hidden className={cn("w-5 shrink-0 select-none text-center", kind === "removed" && "text-destructive", kind === "added" && "text-success")} title={normalized ? "Differs only in ignored case or whitespace" : undefined}>
          {normalized ? "≈" : MARKER[kind]}
        </span>
        <span className="min-w-0 flex-1 whitespace-pre-wrap break-words pr-3">
          {kind === "empty" ? (
            <span className="sr-only">No line</span>
          ) : (
            <>
              <span className="sr-only">{SR_LABEL[kind]}</span>
              {segments ? <Segments segments={segments} side={side} /> : text || " "}
            </>
          )}
        </span>
      </div>
    </td>
  );
}

function EqualRow({ pair, view }: { pair: LinePair; view: DiffViewMode }) {
  const normalized = pair.left.text !== pair.right.text;
  if (view === "unified") {
    return (
      <tr>
        <LineNo no={pair.left.no} />
        <LineNo no={pair.right.no} />
        <LineText kind="equal" text={pair.right.text} side="right" normalized={normalized} />
      </tr>
    );
  }
  return (
    <tr>
      <LineNo no={pair.left.no} />
      <LineText kind="equal" text={pair.left.text} side="left" normalized={normalized} />
      <LineNo no={pair.right.no} />
      <LineText kind="equal" text={pair.right.text} side="right" normalized={normalized} />
    </tr>
  );
}

function ChangeRows({ block, view }: { block: ChangeBlock; view: DiffViewMode }) {
  const rows: ReactNode[] = [];
  if (view === "unified") {
    block.removed.forEach((l: DiffLine, i) =>
      rows.push(
        <tr key={`r${i}`}>
          <LineNo no={l.no} />
          <LineNo />
          <LineText kind="removed" text={l.text} segments={block.refined[i]?.left} side="left" />
        </tr>,
      ),
    );
    block.added.forEach((l: DiffLine, i) =>
      rows.push(
        <tr key={`a${i}`}>
          <LineNo />
          <LineNo no={l.no} />
          <LineText kind="added" text={l.text} segments={block.refined[i]?.right} side="right" />
        </tr>,
      ),
    );
    return <>{rows}</>;
  }
  const n = Math.max(block.removed.length, block.added.length);
  for (let i = 0; i < n; i++) {
    const left = block.removed[i];
    const right = block.added[i];
    const refined = block.refined[i];
    rows.push(
      <tr key={i}>
        <LineNo no={left?.no} />
        <LineText kind={left ? "removed" : "empty"} text={left?.text} segments={refined?.left} side="left" />
        <LineNo no={right?.no} />
        <LineText kind={right ? "added" : "empty"} text={right?.text} segments={refined?.right} side="right" />
      </tr>,
    );
  }
  return <>{rows}</>;
}

/**
 * Side-by-side or unified diff table. Each change block is a focusable
 * `<tbody>` so Previous/Next change can scroll to it and screen readers can
 * land on it. Very long results render in pages of rows.
 */
export function DiffView({ result, view, collapse, context, activeChange, idPrefix }: { result: DiffResult; view: DiffViewMode; collapse: boolean; context: number; activeChange: number | null; idPrefix: string }) {
  // Expanded sections and paging belong to one result; a new comparison starts collapsed again.
  const [expandedState, setExpandedState] = useState<{ result: DiffResult; set: ReadonlySet<number> } | null>(null);
  const [budgetState, setBudgetState] = useState<{ result: DiffResult; rows: number } | null>(null);
  const expanded = expandedState?.result === result ? expandedState.set : EMPTY;
  const budget = budgetState?.result === result ? budgetState.rows : ROW_BUDGET;
  const items = useMemo(() => viewItems(result.blocks, { collapse, context, expanded }), [result.blocks, collapse, context, expanded]);
  const tableRef = useRef<HTMLTableElement>(null);

  // Rows each item renders, to page long results.
  const visible = useMemo(() => {
    let rows = 0;
    let count = 0;
    for (const item of items) {
      rows += item.kind === "change" ? (view === "unified" ? item.block.removed.length + item.block.added.length : Math.max(item.block.removed.length, item.block.added.length)) : 1;
      count++;
      if (rows >= budget) break;
    }
    return count;
  }, [items, budget, view]);

  const neededForActive = useMemo(() => {
    if (activeChange === null) return 0;
    const index = items.findIndex((i) => i.kind === "change" && i.changeIndex === activeChange);
    return index + 1;
  }, [items, activeChange]);
  const shownCount = Math.max(visible, neededForActive);

  useLayoutEffect(() => {
    if (activeChange === null) return;
    const el = tableRef.current?.querySelector<HTMLElement>(`#${idPrefix}-change-${activeChange}`);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
    el?.focus({ preventScroll: true });
  }, [activeChange, idPrefix, view]);

  const cols = view === "split" ? 4 : 3;
  return (
    <div className="scrollbar-thin max-h-[40rem] overflow-auto">
      <table ref={tableRef} className="w-full table-fixed border-collapse">
        <caption className="sr-only">{view === "split" ? "Side-by-side differences: original on the left, modified on the right" : "Unified differences: removed lines then added lines for each change"}</caption>
        <colgroup>
          {view === "split" ? (
            <>
              <col className="w-11" />
              <col />
              <col className="w-11" />
              <col />
            </>
          ) : (
            <>
              <col className="w-11" />
              <col className="w-11" />
              <col />
            </>
          )}
        </colgroup>
        {items.slice(0, shownCount).map((item, i) => {
          if (item.kind === "change") {
            const active = item.changeIndex === activeChange;
            return (
              <tbody
                key={`c${item.blockIndex}`}
                id={`${idPrefix}-change-${item.changeIndex}`}
                tabIndex={-1}
                aria-label={`Change ${item.changeIndex + 1}: ${item.block.removed.length} removed, ${item.block.added.length} added`}
                className={cn("border-y border-border/60 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring", active && "ring-2 ring-inset ring-primary/60")}
              >
                <ChangeRows block={item.block} view={view} />
              </tbody>
            );
          }
          if (item.kind === "collapsed") {
            return (
              <tbody key={`x${item.blockIndex}-${i}`}>
                <tr>
                  <td colSpan={cols} className="bg-muted/50 px-3 py-1">
                    <Button size="xs" variant="ghost" className="text-muted-foreground" onClick={() => setExpandedState({ result, set: new Set(expanded).add(item.blockIndex) })}>
                      <ChevronsUpDown /> Show {item.count.toLocaleString()} unchanged line{item.count === 1 ? "" : "s"}
                    </Button>
                  </td>
                </tr>
              </tbody>
            );
          }
          return (
            <tbody key={`e${i}`}>
              <EqualRow pair={item.pair} view={view} />
            </tbody>
          );
        })}
      </table>
      {shownCount < items.length && (
        <div className="border-t border-border p-3 text-center">
          <Button size="sm" variant="secondary" onClick={() => setBudgetState({ result, rows: budget + ROW_BUDGET })}>
            Show more ({(items.length - shownCount).toLocaleString()} more sections)
          </Button>
        </div>
      )}
    </div>
  );
}

"use client";
import { useId } from "react";
import { Filter, RotateCcw, ScanLine, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { displayValue } from "../domain/values";
import type { OutlierReview } from "../domain/exploration";
import type { CellValue } from "../domain/types";

export interface DataSegment {
  columnId: string;
  value: string;
}
export function InsightExplorer({
  columns,
  segment,
  options,
  onChange,
  total,
  visible,
}: {
  columns: Array<{ id: string; name: string }>;
  segment: DataSegment;
  options: Array<{ key: string; value: CellValue; count: number }>;
  onChange: (segment: DataSegment) => void;
  total: number;
  visible: number;
}) {
  const id = useId();
  const active = Boolean(segment.columnId && segment.value !== "all");
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="rounded-2xl border border-border bg-surface p-4 shadow-xs sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id={`${id}-title`}
            className="flex items-center gap-2 text-sm font-semibold"
          >
            <Filter className="size-4 text-primary" aria-hidden /> Explore a
            segment
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Focus every chart and finding on one group. Your saved data stays
            unchanged.
          </p>
        </div>
        <span
          role="status"
          className="rounded-full border border-primary/15 bg-primary-soft px-3 py-1 text-xs font-medium tabular-nums text-primary-soft-foreground"
        >
          Viewing {visible.toLocaleString()} of {total.toLocaleString()} rows
        </span>
      </div>
      {columns.length ? (
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label
            htmlFor={`${id}-column`}
            className="flex min-w-0 flex-1 basis-48 flex-col gap-1.5 text-xs font-medium"
          >
            Group by
            <NativeSelect
              id={`${id}-column`}
              value={segment.columnId}
              onChange={(event) =>
                onChange({ columnId: event.target.value, value: "all" })
              }
            >
              <option value="">All data</option>
              {columns.map((column) => (
                <option key={column.id} value={column.id}>
                  {column.name}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label
            htmlFor={`${id}-value`}
            className="flex min-w-0 flex-1 basis-48 flex-col gap-1.5 text-xs font-medium"
          >
            Show group
            <NativeSelect
              id={`${id}-value`}
              value={segment.value}
              disabled={!segment.columnId}
              onChange={(event) =>
                onChange({ ...segment, value: event.target.value })
              }
            >
              <option value="all">All groups</option>
              {options.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.key === "missing"
                    ? "(Missing values)"
                    : displayValue(option.value)}{" "}
                  · {option.count.toLocaleString()} rows
                </option>
              ))}
            </NativeSelect>
          </label>
          <Button
            size="sm"
            variant="secondary"
            disabled={!segment.columnId}
            onClick={() => onChange({ columnId: "", value: "all" })}
          >
            <RotateCcw /> Clear segment
          </Button>
        </div>
      ) : (
        <p className="mt-3 text-xs text-muted-foreground">
          No category columns found. You can still explore numeric distributions
          and build charts below.
        </p>
      )}
      {active && (
        <p className="mt-3 text-xs text-primary-soft-foreground">
          Charts, statistics, unusual-value checks and the insight report now
          use this segment only. Dataset exports still contain all saved rows.
        </p>
      )}
    </section>
  );
}

export function OutlierSignals({ review }: { review: OutlierReview }) {
  return (
    <section
      aria-labelledby="outlier-review-title"
      className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 p-4 sm:p-5">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-primary">
            A closer look
          </p>
          <h2
            id="outlier-review-title"
            className="mt-1 flex items-center gap-2 text-base font-semibold"
          >
            <ScanLine className="size-4 text-primary" aria-hidden /> Unusual
            values to review
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
            {review.checkedColumns
              ? `${review.flaggedRows.toLocaleString()} ${review.flaggedRows === 1 ? "row stands" : "rows stand"} outside the typical range across ${review.checkedColumns} numeric ${review.checkedColumns === 1 ? "column" : "columns"}.`
              : "This check needs at least 8 finite numeric values in a measure column."}{" "}
            A signal is a reason to look closer, not proof of a mistake.
          </p>
        </div>
        <span className="flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-medium text-success">
          <ShieldCheck className="size-3.5" aria-hidden /> Review only · nothing
          removed
        </span>
      </div>
      {review.columns.length > 0 && (
        <div className="grid gap-3 border-t border-border bg-background/40 p-4 sm:grid-cols-2 sm:p-5">
          {review.columns.map((column) => (
            <article
              key={column.id}
              className="min-w-0 rounded-xl border border-warning/20 bg-surface p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="min-w-0 break-words text-sm font-semibold">
                  {column.name}
                </h3>
                <span className="shrink-0 rounded-full bg-warning-soft px-2 py-0.5 text-xs font-medium text-warning">
                  {column.count.toLocaleString()} flagged
                </span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Typical range: {formatNumber(column.lower)} to{" "}
                {formatNumber(column.upper)}
              </p>
              <ul className="mt-2 space-y-1 text-xs">
                {column.samples.map((sample) => (
                  <li key={sample.row} className="flex justify-between gap-3">
                    <span className="text-muted-foreground">
                      View row {sample.row.toLocaleString()}
                    </span>
                    <span className="break-all font-medium tabular-nums">
                      {formatNumber(sample.value)}
                    </span>
                  </li>
                ))}
              </ul>
              {column.count > column.samples.length && (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  First {column.samples.length} examples shown.
                </p>
              )}
            </article>
          ))}
        </div>
      )}
      <details className="border-t border-border px-4 py-3 text-xs text-muted-foreground sm:px-5">
        <summary className="cursor-pointer font-medium text-foreground">
          How this check works
        </summary>
        <p className="mt-2 leading-relaxed">
          Uses the interquartile range (IQR): values below Q1 − 1.5 × IQR or
          above Q3 + 1.5 × IQR are flagged. Checks the first 8 numeric measure
          columns, excludes identifiers, and needs 8 finite values per column.
          Row numbers refer to the current filtered view. Unusual values may be
          completely valid; review the context before making changes.
        </p>
        <p className="mt-2">
          {review.checkedColumns} columns checked · {review.skippedSmallColumns}{" "}
          with too few values
          {review.eligibleColumns > 8
            ? ` · ${review.eligibleColumns - 8} additional numeric columns not checked`
            : ""}
        </p>
      </details>
    </section>
  );
}

function formatNumber(value: number) {
  return value.toLocaleString(undefined, { maximumSignificantDigits: 7 });
}

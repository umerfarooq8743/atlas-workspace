"use client";

import { useId, useState } from "react";
import { Download, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadText } from "@/lib/export/download";
import {
  discoverPatterns,
  type PatternReport,
  type Relationship,
} from "../domain/patterns";
import type { InsightColumn } from "../domain/insights";
import type { CellValue } from "../domain/types";

function Scatter({ relationship: r }: { relationship: Relationship }) {
  const xs = r.points.map((p) => p.x),
    ys = r.points.map((p) => p.y);
  const sx = Math.max(...xs.map(Math.abs)) || 1,
    sy = Math.max(...ys.map(Math.abs)) || 1;
  const minX = Math.min(...xs.map((x) => x / sx)),
    maxX = Math.max(...xs.map((x) => x / sx));
  const minY = Math.min(...ys.map((y) => y / sy)),
    maxY = Math.max(...ys.map((y) => y / sy));
  return (
    <svg
      viewBox="0 0 320 150"
      role="img"
      aria-label={`${r.y} versus ${r.x}: preview of ${r.points.length} paired values`}
      className="mt-3 w-full rounded-lg bg-background text-primary"
    >
      <path d="M20 10V130H310" fill="none" stroke="currentColor" opacity=".2" />
      {r.points.map((p, i) => (
        <circle
          key={i}
          cx={20 + ((p.x / sx - minX) / (maxX - minX || 1)) * 280}
          cy={130 - ((p.y / sy - minY) / (maxY - minY || 1)) * 110}
          r="3"
          fill="currentColor"
          opacity=".55"
        />
      ))}
    </svg>
  );
}

export function PatternDiscovery({
  columns,
  rows,
}: {
  columns: InsightColumn[];
  rows: CellValue[][];
}) {
  const id = useId();
  const [completed, setCompleted] = useState<{
    columns: InsightColumn[];
    rows: CellValue[][];
    report: PatternReport;
  } | null>(null);
  const report =
    completed?.columns === columns && completed.rows === rows
      ? completed.report
      : null;
  return (
    <section
      aria-labelledby={id}
      className="rounded-2xl border border-primary/20 bg-surface p-4 shadow-xs sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-primary">
            Smart discovery · Free
          </p>
          <h2
            id={id}
            className="mt-1 flex items-center gap-2 text-base font-semibold"
          >
            <Sparkles className="size-4 text-primary" aria-hidden /> Find hidden
            relationships
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Discover which numbers move together, with visual evidence and a
            report to keep. Runs entirely on your device.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            onClick={() =>
              setCompleted({
                columns,
                rows,
                report: discoverPatterns(columns, rows),
              })
            }
          >
            {report ? "Scan again" : "Discover patterns"}
          </Button>
          {report && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                downloadText(
                  JSON.stringify(
                    {
                      format: "toolnest-pattern-report",
                      version: 1,
                      generatedAt: new Date().toISOString(),
                      method:
                        "Pearson correlation; exploratory associations, not causal or predictive claims. First 8 numeric measures; up to 10,000 evenly spaced rows; at least 12 complete pairs and 50% coverage; |r| >= 0.70; strongest 6 shown. Preview points are a subset. No significance testing or multiple-comparison correction.",
                      ...report,
                    },
                    null,
                    2,
                  ),
                  "pattern-discovery-report",
                  "json",
                )
              }
            >
              <Download /> Download patterns
            </Button>
          )}
        </div>
      </div>
      <div aria-live="polite">
        {report && (
          <>
            <p className="mt-4 text-xs text-muted-foreground">
              Checked {report.testedPairs} pairs across {report.checkedColumns}{" "}
              of {report.eligibleColumns} numeric measures ·{" "}
              {report.sampledRows.toLocaleString()} of{" "}
              {report.sourceRows.toLocaleString()} view rows
              {report.sourceRows > report.sampledRows
                ? " (evenly spaced sample)"
                : ""}
              .
            </p>
            {report.relationships.length ? (
              <ul className="mt-3 grid gap-3 lg:grid-cols-2">
                {report.relationships.map((r) => (
                  <li
                    key={r.id}
                    className="min-w-0 rounded-xl border border-border p-4"
                  >
                    <h3 className="break-words text-sm font-semibold">
                      {r.x} ↔ {r.y}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed">{r.finding}</p>
                    <Scatter relationship={r} />
                    <p className="mt-2 text-xs font-medium tabular-nums">
                      Pearson r = {r.correlation.toFixed(3)} ·{" "}
                      {Math.round(r.coverage * 100)}% complete pairs
                    </p>
                    <p className="mt-1 break-words text-[11px] text-muted-foreground">
                      Horizontal: {r.x} · Vertical: {r.y} · {r.points.length}{" "}
                      preview points
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 rounded-xl bg-muted p-4 text-sm">
                No strong linear relationships found. This check needs two
                numeric measures, at least 12 complete pairs and 50% coverage.
                Other patterns may still exist.
              </p>
            )}
          </>
        )}
      </div>
      <details className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
        <summary className="cursor-pointer font-medium text-foreground">
          How discovery works
        </summary>
        <p className="mt-2 leading-relaxed">
          Compares the first 8 numeric measure columns, excluding identifiers
          and contact fields, across up to 10,000 evenly spaced rows in your
          current segment. Shows the strongest 6 Pearson correlations with |r|
          of at least 0.70. Each pair needs 12 finite numeric values and 50%
          coverage. Missing values and numeric strings are excluded. Preview
          plots show up to 120 pairs.
        </p>
        <p className="mt-2 leading-relaxed">
          Exploratory associations, not predictions or proof of cause. Outliers,
          shared time trends and testing many pairs can produce misleading
          relationships. No statistical significance testing is performed.
          Review the full data before making decisions. No data is uploaded and
          no generative AI is used.
        </p>
      </details>
    </section>
  );
}

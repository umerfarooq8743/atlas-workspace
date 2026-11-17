"use client";
import {
  ArrowRight,
  ChartNoAxesCombined,
  Check,
  FileSpreadsheet,
  FileUp,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Workflow,
} from "lucide-react";
import type { QualityScore } from "../domain/profile";
import { Button } from "@/components/ui/button";

export function ImportOverview({
  onChoose,
  busy,
}: {
  onChoose: () => void;
  busy: boolean;
}) {
  return (
    <section
      aria-labelledby="data-overview-title"
      className="relative overflow-hidden rounded-3xl border border-primary/20 bg-surface p-5 shadow-sm sm:p-8"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-20 -top-24 size-80 rounded-full bg-primary/10 blur-3xl"
      />
      <div className="relative grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <div>
          <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.22em] text-primary">
            <Sparkles className="size-3.5" aria-hidden /> Your private data
            workbench
          </p>
          <h2
            id="data-overview-title"
            className="mt-3 max-w-lg text-balance text-2xl font-semibold leading-tight tracking-tight sm:text-3xl"
          >
            From messy spreadsheets
            <br className="hidden sm:block" /> to{" "}
            <span className="text-primary">clear decisions.</span>
          </h2>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground">
            Bring your CSV or Excel file. We’ll help you spot issues, clean what
            matters and turn your numbers into a dashboard you can actually
            understand.
          </p>
          <Button size="lg" className="mt-5" onClick={onChoose} disabled={busy}>
            <FileUp /> {busy ? "Reading your file…" : "Choose your file"}{" "}
            <ArrowRight />
          </Button>
          <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
            {[
              "No account needed",
              "Original file stays untouched",
              "You approve every import",
            ].map((text) => (
              <span key={text} className="flex items-center gap-1.5">
                <Check className="size-3.5 text-success" aria-hidden />
                {text}
              </span>
            ))}
          </div>
        </div>
        <ol aria-label="What happens to your file" className="grid gap-3">
          {[
            {
              icon: FileSpreadsheet,
              title: "Bring your file",
              text: "CSV, TSV or Excel. Pick the sheet you need.",
              tone: "bg-primary-soft text-primary-soft-foreground",
            },
            {
              icon: ScanLine,
              title: "Understand & prepare",
              text: "Review missing values, duplicates and column types.",
              tone: "bg-success-soft text-success",
            },
            {
              icon: ChartNoAxesCombined,
              title: "Explore & take action",
              text: "Filter segments, review unusual values and export insights.",
              tone: "bg-highlight-soft text-highlight-foreground",
            },
          ].map((item, i) => (
            <li
              key={item.title}
              className="flex items-center gap-3 rounded-2xl border border-border bg-background/60 p-3.5"
            >
              <span
                className={`grid size-10 shrink-0 place-items-center rounded-xl ${item.tone}`}
              >
                <item.icon className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{item.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  {item.text}
                </p>
              </div>
              <span
                className="font-mono text-xs text-muted-foreground"
                aria-hidden
              >
                0{i + 1}
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div className="relative mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-2">
          <ShieldCheck className="size-3.5 text-success" aria-hidden />{" "}
          Everything runs in your browser
        </span>
        <span className="flex items-center gap-2">
          <Workflow className="size-3.5" aria-hidden /> Upload → Review →
          Explore → Save
        </span>
      </div>
    </section>
  );
}

export function DataReadiness({
  quality,
  rows,
  issues,
  duplicates,
  onReview,
}: {
  quality: QualityScore;
  rows: number;
  issues: number;
  duplicates: number;
  onReview: () => void;
}) {
  const ready = issues === 0 && duplicates === 0 && rows > 0;
  return (
    <section
      aria-labelledby="data-readiness-title"
      className="overflow-hidden rounded-2xl border border-primary/20 bg-[linear-gradient(125deg,var(--primary-soft),var(--surface)_65%)] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            className="relative grid size-20 shrink-0 place-items-center rounded-full"
            style={{
              background: `conic-gradient(var(--primary) ${quality.score * 3.6}deg, var(--border) 0deg)`,
            }}
          >
            <div className="grid size-[68px] place-items-center rounded-full bg-surface">
              <span className="flex flex-col items-center gap-0.5 tabular-nums" aria-label={`${quality.score} out of 100`}>
                <span className="text-2xl font-semibold leading-none">{quality.score}</span>
                <span className="text-[10px] font-normal leading-none text-muted-foreground">
                  /100
                </span>
              </span>
            </div>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[.18em] text-primary">
              Data readiness
            </p>
            <h2
              id="data-readiness-title"
              className="mt-1 text-lg font-semibold tracking-tight"
            >
              {rows === 0
                ? "No rows ready yet"
                : ready
                  ? "A strong starting point"
                  : "A little review goes a long way"}
            </h2>
            <p className="mt-1 max-w-lg text-xs leading-relaxed text-muted-foreground">
              {rows.toLocaleString()} rows in the current preview.{" "}
              {issues
                ? `${issues.toLocaleString()} values need your attention.`
                : "No invalid values flagged with your current settings."}{" "}
              {duplicates > 0
                ? `${duplicates.toLocaleString()} repeated rows found in the original file.`
                : ""}
            </p>
          </div>
        </div>
        <Button size="sm" variant="secondary" onClick={onReview}>
          Review cleaning options <ArrowRight />
        </Button>
      </div>
      <dl className="mt-5 grid gap-3 sm:grid-cols-3">
        {[
          {
            label: "Completeness",
            value: quality.completeness,
            hint: "How many cells contain a value",
          },
          {
            label: "Validity",
            value: quality.validity,
            hint: "How many values match their type",
          },
          {
            label: "Uniqueness",
            value: quality.uniqueness,
            hint: "How many rows are not duplicates",
          },
        ].map((item) => (
          <div
            key={item.label}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 rounded-xl border border-border bg-surface/80 p-3"
          >
            <dt className="text-xs font-medium">{item.label}</dt>
            <dd className="text-xs font-semibold tabular-nums">
              {Math.round(item.value * 1000) / 10}%
            </dd>
            <dd className="col-span-2">
              <div
                aria-hidden
                className="my-2 h-1.5 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${item.value * 100}%` }}
                />
              </div>
              <p className="text-[11px] text-muted-foreground">{item.hint}</p>
            </dd>
          </div>
        ))}
      </dl>
      <details className="mt-4 text-xs text-muted-foreground">
        <summary className="cursor-pointer font-medium text-foreground">
          How the quality score is calculated
        </summary>
        <p className="mt-2 leading-relaxed">
          Quality score: {quality.score} / 100. Completeness contributes 50%,
          validity 30%, and uniqueness 20%. Calculated on the current import
          preview. This describes data structure; it does not verify whether the
          facts are correct.
        </p>
      </details>
    </section>
  );
}

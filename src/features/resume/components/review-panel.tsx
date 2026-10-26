"use client";

import { useMemo } from "react";
import { AlertCircle, CheckCircle2, Circle, Info, Lightbulb, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ResumeDocument } from "../schemas/resume";
import { ACHIEVEMENT_TIPS, analyzeResume, ATS_GUIDANCE, type QualityIssue } from "../services/quality";

const SEVERITY = {
  error: { icon: AlertCircle, className: "text-destructive", label: "Fix" },
  warning: { icon: TriangleAlert, className: "text-warning", label: "Improve" },
  tip: { icon: Lightbulb, className: "text-info", label: "Tip" },
} as const;

export function ReviewPanel({ doc, onJump }: { doc: ResumeDocument; onJump: (issue: QualityIssue) => void }) {
  const report = useMemo(() => analyzeResume(doc), [doc]);
  const scoreTone = report.score >= 80 ? "text-success" : report.score >= 55 ? "text-warning" : "text-destructive";
  const circumference = 2 * Math.PI * 26;

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-5 rounded-xl border border-border bg-surface p-5 shadow-xs">
        <div className="relative size-16 shrink-0">
          <svg viewBox="0 0 60 60" className="size-16 -rotate-90" aria-hidden>
            <circle cx="30" cy="30" r="26" fill="none" stroke="var(--border)" strokeWidth="6" />
            <circle
              cx="30"
              cy="30"
              r="26"
              fill="none"
              stroke="currentColor"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - report.score / 100)}
              className={cn(scoreTone, "transition-[stroke-dashoffset] duration-500")}
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-lg font-semibold tabular-nums">{report.score}</span>
        </div>
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Resume check</h2>
          <p className="text-sm text-muted-foreground text-pretty">
            Local, rule-based checks for completeness and consistency. This is guidance, not an AI review or a guarantee of results.
          </p>
        </div>
      </div>

      <section aria-labelledby="review-complete">
        <h3 id="review-complete" className="mb-3 text-sm font-semibold">
          Completeness
        </h3>
        <ul className="grid gap-2 sm:grid-cols-2">
          {report.completeness.map((c) => (
            <li key={c.label} className="flex items-center gap-2 text-sm">
              {c.done ? <CheckCircle2 className="size-4 text-success" aria-hidden /> : <Circle className="size-4 text-muted-foreground" aria-hidden />}
              <span className={cn(!c.done && "text-muted-foreground")}>{c.label}</span>
              <span className="sr-only">{c.done ? "complete" : "incomplete"}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="review-issues">
        <h3 id="review-issues" className="mb-3 text-sm font-semibold">
          Suggestions <span className="font-normal text-muted-foreground">({report.issues.length})</span>
        </h3>
        {report.issues.length === 0 ? (
          <p className="flex items-center gap-2 rounded-lg bg-success-soft px-3 py-2.5 text-sm">
            <CheckCircle2 className="size-4 text-success" aria-hidden /> No issues found. Nice work.
          </p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
            {report.issues.map((issue) => {
              const sev = SEVERITY[issue.severity];
              return (
                <li key={issue.id}>
                  <button type="button" onClick={() => onJump(issue)} className="flex w-full items-start gap-3 px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-accent">
                    <sev.icon className={cn("mt-0.5 size-4 shrink-0", sev.className)} aria-hidden />
                    <span className="flex-1 text-pretty">
                      <span className="sr-only">{sev.label}: </span>
                      {issue.message}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="review-tips" className="grid gap-6 lg:grid-cols-2">
        <div>
          <h3 id="review-tips" className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <Lightbulb className="size-4 text-highlight-foreground" aria-hidden /> Writing achievements
          </h3>
          <ul className="space-y-1.5 text-[13px] text-muted-foreground">
            {ACHIEVEMENT_TIPS.map((t) => (
              <li key={t} className="text-pretty">
                • {t}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <Info className="size-4 text-info" aria-hidden /> ATS readability
          </h3>
          <ul className="space-y-1.5 text-[13px] text-muted-foreground">
            {ATS_GUIDANCE.map((t) => (
              <li key={t} className="text-pretty">
                • {t}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

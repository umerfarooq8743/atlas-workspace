"use client";

import { useId, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCopy } from "@/hooks/use-browser";
import { cn } from "@/lib/utils";

export function StatGrid({ stats, className }: { stats: Array<{ label: string; value: ReactNode; hint?: string }>; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3 lg:grid-cols-4", className)}>
      {stats.map((s) => (
        <div key={s.label} className="bg-surface px-4 py-3">
          <dt className="text-xs text-muted-foreground">{s.label}</dt>
          <dd className="mt-1 text-xl font-semibold tabular-nums tracking-tight">{s.value}</dd>
          {s.hint && <dd className="text-[11px] text-muted-foreground">{s.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** A labelled read-only value with a copy button. */
export function CopyField({ label, value, mono = true, className }: { label: string; value: string; mono?: boolean; className?: string }) {
  const { copied, copy } = useCopy();
  return (
    <div className={cn("flex min-w-0 items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2", className)}>
      <span className="w-24 shrink-0 text-xs font-medium text-muted-foreground">{label}</span>
      <span className={cn("min-w-0 flex-1 truncate text-sm", mono && "font-mono")} title={value}>
        {value || <span className="text-muted-foreground">—</span>}
      </span>
      <Button size="icon-xs" variant="subtle" aria-label={`Copy ${label}`} onClick={() => void copy(value)} disabled={!value}>
        {copied ? <Check className="text-success" /> : <Copy />}
      </Button>
    </div>
  );
}

export function Panel({ title, children, actions, className }: { title?: ReactNode; children: ReactNode; actions?: ReactNode; className?: string }) {
  const id = useId();
  return (
    <section className={cn("min-w-0 max-w-full rounded-xl border border-border bg-surface shadow-xs", className)} aria-labelledby={title ? `${id}-title` : undefined}>
      {(title || actions) && (
        <header className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2">
          {title && (
            <h2 id={`${id}-title`} className="text-[13px] font-semibold">
              {title}
            </h2>
          )}
          {actions && <div className="flex items-center gap-1">{actions}</div>}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}


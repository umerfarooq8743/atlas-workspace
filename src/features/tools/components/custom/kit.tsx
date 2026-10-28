"use client";

import { useId, useState, type ReactNode } from "react";
import { AlertCircle, Check, Copy, FileUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { useCopy } from "@/hooks/use-browser";
import { pickFiles } from "@/lib/export/download";
import { cn, formatBytes } from "@/lib/utils";

/*
 * Small building blocks shared by the custom tools so every tool has the
 * same labels, spacing, error styling and file handling.
 */

export function NumberField({
  label,
  value,
  onChange,
  suffix,
  min,
  max,
  step = "any",
  className,
  hint,
}: {
  label: string;
  value: number | "";
  onChange: (v: number | "") => void;
  suffix?: string;
  min?: number;
  max?: number;
  step?: number | "any";
  className?: string;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-[13px] font-medium">
        {label}
      </label>
      <div className="relative">
        <Input
          id={id}
          type="number"
          inputMode="decimal"
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}
          className={cn("tabular-nums", suffix && "pr-12")}
          aria-describedby={hint ? `${id}-hint` : undefined}
        />
        {suffix && <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">{suffix}</span>}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}

export function SelectField({ label, value, onChange, options, className }: { label: string; value: string; onChange: (v: string) => void; options: Array<{ value: string; label: string }>; className?: string }) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-[13px] font-medium">
        {label}
      </label>
      <NativeSelect id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}

export function TextField({ label, value, onChange, placeholder, className, mono, type = "text" }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; className?: string; mono?: boolean; type?: string }) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-[13px] font-medium">
        {label}
      </label>
      <Input id={id} type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={cn(mono && "font-mono text-[13px]")} />
    </div>
  );
}

/** Inline error message announced to screen readers. */
export function ErrorText({ children, className }: { children: ReactNode; className?: string }) {
  if (!children) return null;
  return (
    <p role="alert" className={cn("flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive-soft px-3 py-2 text-sm text-destructive", className)}>
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/** Prominent result value with a copy button. */
export function BigResult({ label, value, sub, copyValue, className }: { label: string; value: ReactNode; sub?: ReactNode; copyValue?: string; className?: string }) {
  const { copied, copy } = useCopy();
  return (
    <div className={cn("rounded-xl border border-border bg-[linear-gradient(135deg,var(--primary-soft),transparent)] p-5", className)} aria-live="polite">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
        {copyValue !== undefined && (
          <Button size="icon-xs" variant="subtle" aria-label={`Copy ${label}`} onClick={() => void copy(copyValue)}>
            {copied ? <Check className="text-success" /> : <Copy />}
          </Button>
        )}
      </div>
      <p className="mt-1 break-all font-display text-4xl tracking-tight tabular-nums">{value}</p>
      {sub && <p className="mt-1 text-sm text-muted-foreground">{sub}</p>}
    </div>
  );
}

/** Generic file picker/drop target with type and size validation. */
export function FileDrop({
  accept,
  multiple = false,
  maxBytes,
  onFiles,
  title,
  hint,
  validate,
  className,
}: {
  accept: string;
  multiple?: boolean;
  maxBytes: number;
  onFiles: (files: File[]) => void;
  title: string;
  hint: string;
  /** Return an error message to reject a file. */
  validate?: (file: File) => string | null;
  className?: string;
}) {
  const [dragging, setDragging] = useState(false);
  const accepted = (files: File[]) => {
    const ok: File[] = [];
    for (const f of files) {
      const problem = f.size > maxBytes ? `“${f.name}” is ${formatBytes(f.size)}. The limit is ${formatBytes(maxBytes)}.` : (validate?.(f) ?? null);
      if (problem) toast.error(problem);
      else ok.push(f);
    }
    if (ok.length) onFiles(multiple ? ok : ok.slice(0, 1));
  };
  return (
    <button
      type="button"
      onClick={async () => accepted(await pickFiles(accept, multiple))}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        accepted([...e.dataTransfer.files]);
      }}
      className={cn(
        "flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors",
        dragging ? "border-primary bg-primary-soft/50" : "border-border-strong bg-surface hover:border-primary/60 hover:bg-accent/50",
        className,
      )}
    >
      <FileUp className="size-8 text-primary" aria-hidden />
      <span className="text-sm font-medium">{title}</span>
      <span className="text-xs text-muted-foreground">{hint}</span>
    </button>
  );
}

export function isPdfFile(f: File): string | null {
  return f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf") ? null : `“${f.name}” is not a PDF.`;
}

/** A row of labelled toggles laid out like the transform options bar. */
export function ToolBar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex flex-wrap items-end gap-x-5 gap-y-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-xs", className)}>{children}</div>;
}

export function PrivacyNote({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted-foreground text-pretty">{children}</p>;
}

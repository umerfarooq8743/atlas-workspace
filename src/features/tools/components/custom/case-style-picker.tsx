"use client";

import { useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import { CASE_GROUPS, CASE_MODES, type CaseMode } from "../../transformations/text";

const ORDER = CASE_MODES.map((m) => m.id);

/**
 * One radio group for all case styles, visually grouped. Arrow keys, Home and
 * End move the selection like native radio buttons (roving tab stop).
 */
export function CaseStylePicker({ value, onChange }: { value: CaseMode; onChange: (mode: CaseMode) => void }) {
  const refs = useRef(new Map<CaseMode, HTMLButtonElement>());

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, id: CaseMode) => {
    const i = ORDER.indexOf(id);
    const last = ORDER.length - 1;
    const next =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? (i + 1) % ORDER.length
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? (i - 1 + ORDER.length) % ORDER.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : -1;
    if (next < 0) return;
    event.preventDefault();
    const mode = ORDER[next]!;
    onChange(mode);
    refs.current.get(mode)?.focus();
  };

  return (
    <div role="radiogroup" aria-label="Case style" className="flex min-w-0 flex-1 flex-col gap-3">
      {CASE_GROUPS.map((group) => (
        <div key={group.id} className="grid min-w-0 gap-1.5 sm:grid-cols-[6.5rem_minmax(0,1fr)] sm:items-start">
          <p aria-hidden className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground sm:pt-2">
            {group.label}
          </p>
          <div className="flex min-w-0 flex-wrap gap-1.5">
            {CASE_MODES.filter((m) => m.group === group.id).map((m) => {
              const selected = m.id === value;
              const aliases: readonly string[] = m.aliases;
              return (
                <button
                  key={m.id}
                  ref={(el) => {
                    if (el) refs.current.set(m.id, el);
                    else refs.current.delete(m.id);
                  }}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  tabIndex={selected ? 0 : -1}
                  title={`${m.example}${aliases.length ? ` · also called ${aliases.join(", ")}` : ""}`}
                  onClick={() => onChange(m.id)}
                  onKeyDown={(e) => onKeyDown(e, m.id)}
                  className={cn(
                    "h-8 whitespace-nowrap rounded-md border px-2.5 font-mono text-[12.5px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-surface",
                    selected ? "border-primary bg-primary text-primary-foreground shadow-xs" : "border-border bg-surface text-muted-foreground hover:border-primary/40 hover:bg-accent hover:text-foreground",
                  )}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import { inputBaseClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * Chip-style input for skills, technologies and note tags.
 * Enter or comma adds; Backspace on empty input removes the last tag.
 * Pasting a comma/newline separated list adds all of them.
 */
export function TagInput({
  id,
  value,
  onChange,
  placeholder,
  maxTags = 100,
  normalize = (t) => t.trim(),
  "aria-describedby": describedBy,
  className,
}: {
  id: string;
  value: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  maxTags?: number;
  normalize?: (tag: string) => string;
  "aria-describedby"?: string;
  className?: string;
}) {
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const add = (raw: string) => {
    const parts = raw
      .split(/[,\n]/)
      .map(normalize)
      .filter(Boolean);
    if (!parts.length) return;
    const existing = new Set(value.map((v) => v.toLowerCase()));
    const next = [...value];
    for (const p of parts) {
      if (next.length >= maxTags) break;
      if (!existing.has(p.toLowerCase())) {
        next.push(p);
        existing.add(p.toLowerCase());
      }
    }
    onChange(next);
    setDraft("");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      add(draft);
    } else if (e.key === "Backspace" && !draft && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  return (
    <div
      className={cn(inputBaseClass, "flex min-h-9 cursor-text flex-wrap items-center gap-1.5 px-2 py-1.5 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/20", className)}
      onClick={() => inputRef.current?.focus()}
    >
      {value.map((tag, i) => (
        <span key={`${tag}-${i}`} className="inline-flex max-w-full items-center gap-1 rounded-md bg-primary-soft py-0.5 pl-2 pr-1 text-xs font-medium text-primary-soft-foreground">
          <span className="truncate">{tag}</span>
          <button
            type="button"
            className="rounded-sm p-0.5 opacity-70 transition-opacity hover:opacity-100"
            aria-label={`Remove ${tag}`}
            onClick={(e) => {
              e.stopPropagation();
              onChange(value.filter((_, idx) => idx !== i));
            }}
          >
            <X className="size-3" />
          </button>
        </span>
      ))}
      <input
        ref={inputRef}
        id={id}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => draft.trim() && add(draft)}
        onPaste={(e) => {
          const text = e.clipboardData.getData("text");
          if (/[,\n]/.test(text)) {
            e.preventDefault();
            add(text);
          }
        }}
        placeholder={value.length ? "" : placeholder}
        aria-describedby={describedBy}
        className="h-6 min-w-24 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/70"
      />
    </div>
  );
}

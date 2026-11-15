"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { Kbd } from "@/components/ui/display";
import { getCategory, searchTools, toolHref } from "@/config/tool-registry";
import { cn } from "@/lib/utils";

const SUGGESTIONS = ["json", "pdf", "password", "compress image", "word count", "timezone"];

/**
 * Homepage tool search: an accessible combobox that searches the whole tool
 * registry and navigates straight to the chosen tool.
 */
export function ToolSearch({ className }: { className?: string }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [focused, setFocused] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (blurTimer.current) clearTimeout(blurTimer.current); }, []);
  const router = useRouter();
  const id = useId();
  const results = useMemo(() => (query.trim() ? searchTools(query).slice(0, 7) : []), [query]);
  const open = focused && query.trim().length > 0;

  return (
    <div className={cn("relative", className)}>
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-activedescendant={open && results[active] ? `${id}-opt-${active}` : undefined}
          aria-autocomplete="list"
          aria-label="Search all tools"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setFocused(true);
          }}
          onFocus={() => {
            if (blurTimer.current) clearTimeout(blurTimer.current);
            setFocused(true);
          }}
          onBlur={(event) => {
            const input = event.currentTarget;
            blurTimer.current = setTimeout(() => setFocused(document.activeElement === input), 120);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, results.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter" && open && results[active]) {
              e.preventDefault();
              router.push(toolHref(results[active]));
            } else if (e.key === "Escape") {
              setQuery("");
            }
          }}
          placeholder="Search 100+ tools: “merge pdf”, “json to typescript”, “loan”…"
          className="h-14 w-full rounded-2xl border border-border-strong bg-surface pl-12 pr-4 text-base sm:pr-24 shadow-md outline-none transition-shadow placeholder:text-muted-foreground/80 focus:border-ring focus:shadow-lg focus:ring-4 focus:ring-ring/15"
        />
        <span className="pointer-events-none absolute right-4 top-1/2 hidden -translate-y-1/2 items-center gap-1 text-xs text-muted-foreground sm:flex">
          <Kbd>Ctrl</Kbd>
          <Kbd>K</Kbd>
        </span>
      </div>
      {open && (
        <ul id={`${id}-list`} role="listbox" aria-label="Matching tools" className="absolute inset-x-0 top-full z-[var(--z-popover)] mt-2 max-h-96 overflow-auto rounded-xl border border-border bg-popover p-1.5 text-left shadow-lg animate-scale-in">
          {results.length === 0 ? (
            <li className="px-3 py-6 text-center text-sm text-muted-foreground">No tools match “{query}”.</li>
          ) : (
            results.map((t, i) => {
              const cat = getCategory(t.category);
              return (
                <li key={t.slug} id={`${id}-opt-${i}`} role="option" aria-selected={i === active} data-tone={cat.tone}>
                  <Link
                    href={toolHref(t)}
                    onMouseEnter={() => setActive(i)}
                    className={cn("flex items-center gap-3 rounded-lg px-3 py-2.5", i === active && "bg-accent")}
                  >
                    <span className="tone-icon size-8 shrink-0">
                      <t.icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{t.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">{t.description}</span>
                    </span>
                    <span className="hidden shrink-0 text-[11px] text-muted-foreground sm:block">{cat.short}</span>
                  </Link>
                </li>
              );
            })
          )}
        </ul>
      )}
      <p className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
        Try:
        {SUGGESTIONS.map((s) => (
          <button key={s} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setQuery(s); setActive(0); setFocused(true); }} className="rounded-full border border-border bg-surface px-2.5 py-1 transition-colors hover:border-border-strong hover:text-foreground">
            {s}
          </button>
        ))}
        <Link href="/tools/" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
          Browse all <ArrowRight className="size-3" aria-hidden />
        </Link>
      </p>
    </div>
  );
}

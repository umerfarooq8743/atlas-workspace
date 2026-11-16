"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRight, Search, Sparkles, Star } from "lucide-react";
import { Badge, EmptyState } from "@/components/ui/display";
import { Input } from "@/components/ui/input";
import { categoryHref, getCategory, isNewTool, searchTools, TOOL_BY_SLUG, TOOL_CATEGORIES, toolHref, toolsInCategory, type ToolCategoryId, type ToolMeta } from "@/config/tool-registry";
import { usePreferences } from "@/hooks/use-preferences";
import { useHydrated } from "@/hooks/use-browser";
import { cn } from "@/lib/utils";

/** Takes a slug (not the tool object) so server components can render it. */
export function ToolCard({ slug, compact = false }: { slug: string; compact?: boolean }) {
  const tool = TOOL_BY_SLUG.get(slug);
  if (!tool) return null;
  return (
    <Link
      href={toolHref(tool)}
      data-tone={getCategory(tool.category).tone}
      className="card-interactive tone-border group relative flex h-full flex-col rounded-xl border border-border bg-card p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="icon-tile size-10 transition-transform duration-200 group-hover:scale-105">
          <tool.icon className="size-4.5" aria-hidden />
        </div>
        {isNewTool(tool) ? (
          <Badge tone="primary">
            <Sparkles /> New
          </Badge>
        ) : (
          <ArrowUpRight className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
        )}
      </div>
      <h3 className="mt-3 text-sm font-semibold tracking-tight">{tool.name}</h3>
      {!compact && <p className="mt-1 line-clamp-2 text-[13px] text-muted-foreground text-pretty">{tool.description}</p>}
      {tool.popular && !compact && (
        <Badge tone="highlight" className="mt-3 self-start">
          <Star /> Popular
        </Badge>
      )}
    </Link>
  );
}

/** Searchable directory used on /tools and category pages. */
export function ToolDirectory({ category }: { category?: ToolCategoryId }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ToolCategoryId | "all">(category ?? "all");
  const [prefs] = usePreferences();
  const hydrated = useHydrated();
  const base = useMemo(() => (filter === "all" ? TOOL_CATEGORIES.flatMap((c) => toolsInCategory(c.id)).filter((t, i, arr) => arr.findIndex((x) => x.slug === t.slug) === i) : toolsInCategory(filter)), [filter]);
  const results = useMemo(() => searchTools(query, base), [query, base]);
  const recent = hydrated ? prefs.recentTools.map((s) => TOOL_BY_SLUG.get(s)).filter((t): t is ToolMeta => Boolean(t)).slice(0, 4) : [];

  return (
    <div>
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1 md:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${category ? getCategory(category).name.toLowerCase() : "all tools"}…`} aria-label="Search tools" className="h-10 pl-9" />
        </div>
        {!category && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
            {[{ id: "all" as const, short: "All" }, ...TOOL_CATEGORIES].map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={filter === c.id}
                onClick={() => setFilter(c.id)}
                className={cn(
                  "tool-filter relative min-h-9 rounded-lg border px-3 text-[13px] font-medium transition-colors",
                  filter === c.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface text-muted-foreground hover:text-foreground",
                )}
              >
                {c.short}
              </button>
            ))}
          </div>
        )}
      </div>

      {!query && !category && recent.length > 0 && (
        <section aria-labelledby="recent-tools" className="mt-8">
          <h2 id="recent-tools" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Recently used
          </h2>
          <ul className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
            {recent.map((t) => (
              <li key={t.slug}>
                <ToolCard slug={t.slug} compact />
              </li>
            ))}
          </ul>
        </section>
      )}

      {!query && filter === "all" && !category ? (
        TOOL_CATEGORIES.map((c) => (
          <section key={c.id} aria-labelledby={`cat-${c.id}`} className="mt-10">
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <h2 id={`cat-${c.id}`} className="flex items-center gap-2 text-lg font-semibold tracking-tight">
                  <span data-tone={c.tone} className="tone-icon size-7"><c.icon className="size-4" aria-hidden /></span> {c.name}
                  <span className="text-sm font-normal text-muted-foreground">{toolsInCategory(c.id).length}</span>
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">{c.description}</p>
              </div>
              <Link href={categoryHref(c.id)} className="shrink-0 text-sm font-medium text-primary hover:underline">
                View all
              </Link>
            </div>
            <ul className="stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {toolsInCategory(c.id).map((t) => (
                <li key={t.slug}>
                  <ToolCard slug={t.slug} />
                </li>
              ))}
            </ul>
          </section>
        ))
      ) : results.length === 0 ? (
        <EmptyState icon={<Search />} title="No tools found" description={`Nothing matches “${query}”. Try a broader term like “json” or “case”.`} />
      ) : (
        <section aria-label="Matching tools" className="mt-8"><h2 className="sr-only">Available tools</h2><ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {results.map((t) => (
            <li key={t.slug}>
              <ToolCard slug={t.slug} />
            </li>
          ))}
        </ul></section>
      )}
    </div>
  );
}

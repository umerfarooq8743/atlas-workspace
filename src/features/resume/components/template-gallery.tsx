"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CheckCircle2, Heart, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState } from "@/components/ui/display";
import { Input, NativeSelect } from "@/components/ui/input";
import { usePreferences } from "@/hooks/use-preferences";
import { useHydrated } from "@/hooks/use-browser";
import { cn } from "@/lib/utils";
import { SAMPLE_DEVELOPER_RESUME, SAMPLE_RESUME } from "../services/sample-data";
import { TEMPLATE_CATEGORIES, TEMPLATE_LIST, templateMatches, type TemplateCategory, type TemplateDefinition } from "../templates/registry";
import { LazyResumeThumbnail } from "./template-thumbnail";

type Sort = "featured" | "name" | "ats" | "favorites";

const DEV_ROLES = /engineer|developer|data|devops|security|software|machine/;

function sampleFor(t: TemplateDefinition) {
  const base = t.categories.includes("technical") || t.roles.some((r) => DEV_ROLES.test(r)) ? SAMPLE_DEVELOPER_RESUME : SAMPLE_RESUME;
  return { ...base, settings: { ...base.settings, templateId: t.id, accentColor: t.defaultAccent } };
}

/** Searchable, filterable template gallery with locally stored favourites. */
export function TemplateGallery() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<TemplateCategory | "all">("all");
  const [sort, setSort] = useState<Sort>("featured");
  const [prefs, setPrefs] = usePreferences();
  const hydrated = useHydrated();
  const favorites = useMemo(() => new Set(hydrated ? prefs.favoriteTemplates : []), [hydrated, prefs.favoriteTemplates]);

  const list = useMemo(() => {
    const filtered = TEMPLATE_LIST.filter((t) => templateMatches(t, query, category));
    const order = new Map(TEMPLATE_LIST.map((t, i) => [t.id, i]));
    const sorted = [...filtered];
    if (sort === "name") sorted.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "ats") sorted.sort((a, b) => Number(b.atsFriendly) - Number(a.atsFriendly) || order.get(a.id)! - order.get(b.id)!);
    if (sort === "favorites") sorted.sort((a, b) => Number(favorites.has(b.id)) - Number(favorites.has(a.id)) || order.get(a.id)! - order.get(b.id)!);
    return sorted;
  }, [query, category, sort, favorites]);

  const counts = useMemo(() => Object.fromEntries(TEMPLATE_CATEGORIES.map((c) => [c.id, TEMPLATE_LIST.filter((t) => t.categories.includes(c.id)).length])), []);

  const toggleFavorite = (id: string) =>
    setPrefs((p) => ({ favoriteTemplates: p.favoriteTemplates.includes(id) ? p.favoriteTemplates.filter((x) => x !== id) : [...p.favoriteTemplates, id] }));

  return (
    <div>
      <div className="sticky top-[var(--header-height)] z-[var(--z-sticky)] -mx-4 border-b border-border bg-background/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1 md:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name, style or role…" aria-label="Search templates" className="h-10 pl-9 pr-9" />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground">
                <X className="size-4" />
              </button>
            )}
          </div>
          <label className="flex items-center gap-2 text-sm text-muted-foreground md:ml-auto">
            Sort
            <NativeSelect value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-9 w-44" aria-label="Sort templates">
              <option value="featured">Featured</option>
              <option value="name">Name (A–Z)</option>
              <option value="ats">ATS-friendly first</option>
              <option value="favorites">Favourites first</option>
            </NativeSelect>
          </label>
        </div>
        <div className="scrollbar-thin -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter by category">
          {[{ id: "all" as const, label: "All" }, ...TEMPLATE_CATEGORIES].map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={category === c.id}
              onClick={() => setCategory(c.id)}
              className={cn(
                "h-8 shrink-0 rounded-full border px-3 text-[13px] font-medium transition-colors",
                category === c.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface text-muted-foreground hover:text-foreground",
              )}
            >
              {c.label}
              <span className="ml-1.5 text-xs opacity-70">{c.id === "all" ? TEMPLATE_LIST.length : counts[c.id]}</span>
            </button>
          ))}
        </div>
      </div>

      <p className="mt-6 text-sm text-muted-foreground" aria-live="polite">
        {list.length} template{list.length === 1 ? "" : "s"}
        {category !== "all" && ` in ${TEMPLATE_CATEGORIES.find((c) => c.id === category)?.label}`}
        {query && ` matching “${query}”`}
      </p>

      {list.length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={<Search />}
          title="No templates match"
          description="Try another style or role, or clear the filters."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setQuery("");
                setCategory("all");
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <ul className="mt-6 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((t) => {
            const fav = favorites.has(t.id);
            return (
              <li key={t.id} className="group flex flex-col animate-fade-in [content-visibility:auto] [contain-intrinsic-block-size:auto_520px]">
                <div className="relative overflow-hidden rounded-lg border border-border bg-white shadow-paper transition-transform duration-300 group-hover:-translate-y-1">
                  <LazyResumeThumbnail doc={sampleFor(t)} />
                  <Link href={`/resume/?template=${t.id}`} className="absolute inset-0 flex items-end justify-center bg-gradient-to-t from-black/45 via-transparent p-4 opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100" aria-label={`Use the ${t.name} template`}>
                    <span className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-gray-900 shadow-md">Use template</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(t.id)}
                    aria-pressed={fav}
                    aria-label={fav ? `Remove ${t.name} from favourites` : `Add ${t.name} to favourites`}
                    className={cn("absolute right-2 top-2 grid size-8 place-items-center rounded-full border bg-white/95 shadow-sm transition-colors", fav ? "border-rose-200 text-rose-600" : "border-black/10 text-gray-500 hover:text-rose-600")}
                  >
                    <Heart className={cn("size-4", fav && "fill-current")} />
                  </button>
                </div>
                <div className="mt-4 flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold tracking-tight">{t.name}</h2>
                    <p className="mt-1 text-sm text-muted-foreground text-pretty">{t.description}</p>
                  </div>
                  <span className="mt-1 size-3 shrink-0 rounded-full ring-2 ring-white" style={{ background: t.defaultAccent }} aria-hidden />
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {t.atsFriendly && (
                    <Badge tone="success">
                      <CheckCircle2 /> ATS-friendly
                    </Badge>
                  )}
                  {t.tags.slice(0, 2).map((tag) => (
                    <Badge key={tag}>{tag}</Badge>
                  ))}
                  <Badge tone="primary">Free</Badge>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

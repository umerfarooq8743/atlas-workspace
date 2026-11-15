"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { getCategory, TOOL_BY_SLUG, TOOL_CATEGORIES, type ToolCategoryId } from "@/config/tool-registry";
import { cn } from "@/lib/utils";

interface Crumb {
  label: string;
  href?: string;
}

const SECTIONS: Record<string, string> = {
  dashboard: "Dashboard",
  documents: "My Documents",
  resume: "Resume Builder",
  banners: "Banner Studio",
  writer: "Writer",
  sheets: "Sheets",
  notes: "Notepad & Code",
  "data-import": "Data Import & Insights",
  tools: "Tools",
  settings: "Settings",
  help: "Help & shortcuts",
  privacy: "Privacy",
};

/** Builds breadcrumbs from the route and the tool registry (the single source of tool names). */
export function crumbsFor(pathname: string, hasId: boolean): Crumb[] {
  const parts = pathname.split("/").filter(Boolean);
  if (!parts.length) return [];
  const [section, second, third] = parts;
  const crumbs: Crumb[] = [];
  const label = SECTIONS[section!];
  if (!label) return [];
  crumbs.push({ label, href: `/${section}/` });
  if (section === "tools" && second) {
    if (TOOL_CATEGORIES.some((c) => c.id === second)) {
      crumbs.push({ label: getCategory(second as ToolCategoryId).name, href: `/tools/${second}/` });
      const tool = third ? TOOL_BY_SLUG.get(third) : undefined;
      if (tool) crumbs.push({ label: tool.name });
    }
  } else if ((section === "resume" || section === "banners") && second === "edit") crumbs.push({ label: "Editor" });
  else if (section === "resume" && second === "templates") crumbs.push({ label: "Templates" });
  else if (hasId && (section === "writer" || section === "sheets")) crumbs.push({ label: section === "writer" ? "Document" : "Workbook" });
  // The last crumb is the current page and is not a link.
  const last = crumbs[crumbs.length - 1]!;
  crumbs[crumbs.length - 1] = { label: last.label };
  return crumbs;
}

export function Breadcrumbs({ className }: { className?: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const crumbs = crumbsFor(pathname, params.has("id"));
  if (!crumbs.length) return null;
  return (
    <nav aria-label="Breadcrumb" className={cn("min-w-0", className)}>
      <ol className="flex min-w-0 items-center gap-1 text-[13px]">
        {crumbs.map((c, i) => (
          <li key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-1">
            {i > 0 && <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/60" aria-hidden />}
            {c.href ? (
              <Link href={c.href} className="truncate rounded-sm text-muted-foreground transition-colors hover:text-foreground">
                {c.label}
              </Link>
            ) : (
              <span aria-current="page" className="truncate font-medium text-foreground">
                {c.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Crumb {
  label: string;
  href?: string;
}

export function Breadcrumbs({ items, className }: { items: Crumb[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={cn("flex items-center text-xs text-muted-foreground", className)}>
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((item, i) => (
          <li key={`${item.label}-${i}`} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="size-3 opacity-60" aria-hidden />}
            {item.href && i < items.length - 1 ? (
              <Link href={item.href} className="rounded-sm transition-colors hover:text-foreground">
                {item.label}
              </Link>
            ) : (
              <span aria-current={i === items.length - 1 ? "page" : undefined} className={cn(i === items.length - 1 && "text-foreground")}>
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  breadcrumbs,
  icon,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  breadcrumbs?: Crumb[];
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("module-header relative flex flex-col gap-5 overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-xs sm:flex-row sm:items-end sm:justify-between sm:p-7", className)}>
      <div className="min-w-0">
        {breadcrumbs && <Breadcrumbs items={breadcrumbs} className="mb-3 md:hidden" />}
        <p className="eyebrow eyebrow-line mb-4">Your workspace</p>
        <div className="flex items-center gap-3">
          {icon && (
            <div className="icon-tile flex size-11 shrink-0 items-center justify-center [&_svg]:size-5">
              {icon}
            </div>
          )}
          <h1 className="font-display text-2xl text-balance sm:text-[30px]">{title}</h1>
        </div>
        {description && <p className="mt-2 max-w-2xl text-[15px] text-muted-foreground text-pretty">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function PageContainer({ children, className, width = "default" }: { children: ReactNode; className?: string; width?: "default" | "wide" | "narrow" }) {
  return (
    <div className={cn("page-enter mx-auto w-full px-4 py-8 sm:px-6 lg:px-8 lg:py-10", width === "wide" ? "max-w-[1400px]" : width === "narrow" ? "max-w-3xl" : "max-w-6xl", className)}>
      {children}
    </div>
  );
}

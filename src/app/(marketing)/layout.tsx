import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AuthorCredit } from "@/components/common/author-credit";
import { Logo } from "@/components/common/logo";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { Button } from "@/components/ui/button";
import { MARKETING_LINKS } from "@/config/navigation";
import { TOOL_CATEGORIES, TOOLS, categoryHref } from "@/config/tool-registry";
import { APP_CONFIG } from "@/config/app-config";
import { MobileMarketingNav } from "@/components/navigation/mobile-marketing-nav";

export default function MarketingLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[var(--z-toast)] focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:text-primary-foreground">
        Skip to content
      </a>
      <header className="sticky top-0 z-[var(--z-header)] glass border-b border-border/70">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8">
          <Logo />
          <nav aria-label="Primary" className="hidden items-center gap-0.5 lg:flex">
            {[{ label: "Workspace", href: "/dashboard/" }, { label: "All tools", href: "/tools/" }, { label: "Resume templates", href: "/resume/templates/" }, { label: "How it works", href: "/#how-it-works" }].map((l) => (
              <Link key={l.href} href={l.href} className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <Button asChild variant="primary" size="sm" className="hidden sm:inline-flex">
              <Link href="/dashboard/">
                Open workspace <ArrowRight />
              </Link>
            </Button>
            <MobileMarketingNav />
          </div>
        </div>
      </header>
      <main id="main" className="flex-1">
        {children}
      </main>
      <footer data-home-intro-target className="border-t border-border bg-surface-sunken/60">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-8">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm text-muted-foreground text-pretty">{APP_CONFIG.tagline}</p>
            <p className="mt-4 text-xs text-muted-foreground">No account. No uploads. Your documents stay in your browser.</p>
            <p className="mt-2 text-xs text-muted-foreground">{TOOLS.length} tools · {TOOL_CATEGORIES.length} categories</p>
          </div>
          <nav aria-label="Product">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Product</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {[...MARKETING_LINKS, { label: "My Documents", href: "/documents/" }].map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-foreground/80 hover:text-primary">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Tools">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tools</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {TOOL_CATEGORIES.map((c) => (
                <li key={c.id}>
                  <Link href={categoryHref(c.id)} className="text-foreground/80 hover:text-primary">
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Resources">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Resources</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {[
                { label: "Help & shortcuts", href: "/help/" },
                { label: "Privacy", href: "/privacy/" },
                { label: "Settings", href: "/settings/" },
              ].map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-foreground/80 hover:text-primary">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="border-t border-border">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-5 text-xs text-muted-foreground sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
            <p>
              © {new Date().getFullYear()} {APP_CONFIG.name}. Built to run entirely in your browser.
            </p>
            <AuthorCredit />
          </div>
        </div>
      </footer>
    </div>
  );
}

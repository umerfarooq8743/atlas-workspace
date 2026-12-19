"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { AlertTriangle, ChevronDown, Menu, Search, ShieldCheck, X } from "lucide-react";
import { TOOLS, TOOL_CATEGORIES, categoryHref, toolsInCategory } from "@/config/tool-registry";
import { NAV_GROUPS, isNavActive } from "@/config/navigation";
import { Logo, LogoMark } from "@/components/common/logo";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { Breadcrumbs } from "@/components/navigation/breadcrumbs";
import { CommandPaletteProvider, useCommandPalette } from "@/components/navigation/command-palette";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/display";
import { Tooltip } from "@/components/ui/primitives";
import { usePreferences } from "@/hooks/use-preferences";
import { useHydrated } from "@/hooks/use-browser";
import { useStorageStatus } from "@/hooks/use-repository";
import { getStorage } from "@/lib/storage/database";
import { cn, isMacPlatform } from "@/lib/utils";
import { AuthorSidebarCredit } from "@/components/common/author-credit";

const TOOL_COUNTS = new Map([
  ["/tools/", TOOLS.length],
  ...TOOL_CATEGORIES.map((category) => [categoryHref(category.id), toolsInCategory(category.id).length] as const),
]);

function SidebarNav({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  return (
    <nav id={onNavigate ? "mobile-workspace-navigation" : "workspace-navigation"} aria-label="Main" className={cn("scrollbar-thin min-h-0 flex-1 overflow-y-auto px-3 pb-4 [scrollbar-color:var(--nav-border)_transparent]", collapsed && "px-2.5")}>
      {NAV_GROUPS.map((group) => {
        const isTools = group.label === "Explore tools";
        const isClosed = closed[group.label] ?? (isTools && !pathname.startsWith("/tools"));
        const shown = isTools && (collapsed || isClosed) ? group.items.slice(0, 1) : group.items;
        return (
          <div key={group.label} className="mt-3 first:mt-1">
            {collapsed ? <div className="mx-3 mb-2 h-px bg-nav-border" /> : (
              <button type="button" className="sidebar-group-heading mb-1 flex min-h-6 w-full items-center justify-between rounded-md px-2 text-[10px] font-semibold uppercase tracking-[0.13em] text-nav-muted hover:text-nav-fg" onClick={() => setClosed((value) => ({ ...value, [group.label]: !isClosed }))} aria-expanded={!isClosed}>
                {group.label}<ChevronDown className={cn("size-3 transition-transform duration-200", isClosed && "-rotate-90")} aria-hidden />
              </button>
            )}
            {(!isClosed || collapsed || isTools) && <ul className="space-y-0.5">
              {shown.map((item) => {
                const active = isNavActive(pathname, item);
                const count = TOOL_COUNTS.get(item.href);
                const link = (
                  <Link href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined}
                    className={cn("sidebar-link group relative flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] lg:min-h-8 lg:py-1 font-medium text-nav-muted outline-none transition-[background-color,color,box-shadow] duration-200 hover:bg-nav-hover hover:text-nav-fg focus-visible:ring-2 focus-visible:ring-nav-accent", active && "sidebar-link-active text-nav-fg", collapsed && "justify-center px-0")}>
                    <item.icon className={cn("size-4 shrink-0 transition-colors", active ? "text-nav-accent" : "text-nav-muted group-hover:text-nav-fg")} aria-hidden />
                    {collapsed ? <span className="sr-only">{item.label}</span> : <><span className="truncate">{item.label}</span>{count !== undefined && <span className="sidebar-count ml-auto rounded-md px-1.5 py-0.5 text-[10px] tabular-nums">{count}</span>}</>}
                  </Link>
                );
                return <li key={item.href}>{collapsed ? <Tooltip content={item.label} side="right">{link}</Tooltip> : link}</li>;
              })}
            </ul>}
          </div>
        );
      })}
    </nav>
  );
}

function SidebarToggleIcon({ collapsed }: { collapsed: boolean }) {
  return <svg viewBox="0 0 24 24" fill="none" className="size-[18px]" aria-hidden><rect x="2.75" y="4" width="18.5" height="16" rx="4" stroke="currentColor" strokeWidth="1.5" /><path d="M9 5v14" stroke="currentColor" strokeWidth="1.3" opacity="0.45" /><rect x="4.5" y="6" width="2.75" height="12" rx="1.3" fill="currentColor" opacity="0.2" /><path d={collapsed ? "m13 9 3 3-3 3" : "m16 9-3 3 3 3"} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function SidebarFooter({ collapsed }: { collapsed: boolean }) {
  return <div className={cn("shrink-0 border-t border-nav-border p-3", collapsed && "px-2.5")}>
    <Link href="/privacy/" className={cn("sidebar-privacy flex items-center gap-3 rounded-xl border border-nav-border p-3 transition-colors hover:bg-nav-hover", collapsed && "justify-center border-transparent px-0")} aria-label={collapsed ? "Private by design: learn about privacy" : undefined}>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-nav-active text-nav-accent"><ShieldCheck className="size-4" aria-hidden /></span>
      {!collapsed && <span className="min-w-0"><span className="block text-xs font-semibold text-nav-fg">Private by design</span><span className="mt-0.5 block text-[10px] text-nav-muted">Your work stays on this device</span></span>}
    </Link>
    {!collapsed && <AuthorSidebarCredit />}
  </div>;
}

function SearchButton({ compact }: { compact?: boolean }) {
  const { open } = useCommandPalette();
  const hydrated = useHydrated();
  const mod = hydrated && isMacPlatform() ? "⌘" : "Ctrl";
  if (compact) {
    return (
      <Button variant="ghost" size="icon-sm" onClick={open} aria-label="Search">
        <Search />
      </Button>
    );
  }
  return (
    <button
      type="button"
      onClick={open}
      className="flex h-8 w-full max-w-sm items-center gap-2 rounded-md border border-border bg-surface px-2.5 text-[13px] text-muted-foreground shadow-xs transition-colors hover:border-border-strong hover:text-foreground"
    >
      <Search className="size-3.5" aria-hidden />
      <span className="flex-1 text-left">Search tools & documents…</span>
      <span className="flex items-center gap-0.5">
        <Kbd>{mod}</Kbd>
        <Kbd>K</Kbd>
      </span>
    </button>
  );
}

function StorageNotice() {
  const status = useStorageStatus();
  useEffect(() => {
    void getStorage();
  }, []);
  if (status.state !== "fallback") return null;
  return (
    <div role="alert" className="flex items-start gap-2.5 border-b border-warning/30 bg-warning-soft px-4 py-2.5 text-[13px] lg:px-6">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
      <p>
        <span className="font-medium">Storage unavailable.</span> <span className="text-muted-foreground">{status.reason}</span>
      </p>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = usePreferences();
  const hydrated = useHydrated();
  const collapsed = hydrated && prefs.sidebarCollapsed;
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <CommandPaletteProvider>
      <a
        href="#main"
        className="sr-only z-[var(--z-toast)] rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>
      <div className="flex min-h-dvh">
        {/* Desktop sidebar */}
        <aside
          aria-label="Workspace sidebar"
          data-collapsed={collapsed}
          className={cn(
            "atlas-sidebar sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-nav-border bg-nav-bg text-nav-fg transition-[width] duration-300 ease-out lg:flex",
            collapsed ? "w-[var(--sidebar-collapsed-width)]" : "w-[var(--sidebar-width)]",
          )}
        >
          <div className={cn("relative flex min-h-16 shrink-0 items-center gap-2 px-5", collapsed && "min-h-[5rem] flex-col justify-center gap-2 px-0 py-3")}>
            {collapsed ? <Link href="/" aria-label="Toolnest home" className="rounded-xl"><LogoMark className="size-9 shadow-glow" /></Link> : <div className="min-w-0"><Logo tone="nav" /></div>}
            <Tooltip content={collapsed ? "Expand sidebar" : "Collapse sidebar"} side="right">
              <button type="button" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-controls="workspace-navigation" aria-expanded={!collapsed} onClick={() => setPrefs({ sidebarCollapsed: !prefs.sidebarCollapsed })} className={cn("sidebar-toggle flex size-8 shrink-0 items-center justify-center rounded-lg border border-nav-border text-nav-muted transition-colors hover:bg-nav-hover hover:text-nav-fg focus-visible:ring-2 focus-visible:ring-nav-accent", !collapsed && "ml-auto")}>
                <SidebarToggleIcon collapsed={collapsed} />
              </button>
            </Tooltip>
          </div>
          <SidebarNav collapsed={collapsed} />
          <SidebarFooter collapsed={collapsed} />
        </aside>

        {/* Mobile drawer */}
        <DialogPrimitive.Root open={mobileOpen} onOpenChange={setMobileOpen}>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="fixed inset-0 z-[var(--z-modal)] bg-[oklch(0.15_0.02_255/0.45)] data-[state=open]:animate-fade-in lg:hidden" />
            <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-[var(--z-modal)] flex w-[min(20rem,85vw)] flex-col border-r border-nav-border bg-nav-bg text-nav-fg shadow-lg outline-none data-[state=open]:animate-drawer-in lg:hidden" aria-describedby={undefined}>
              <DialogPrimitive.Title className="sr-only">Navigation</DialogPrimitive.Title>
              <div className="flex h-[var(--header-height)] items-center justify-between border-b border-nav-border px-4">
                <Logo tone="nav" />
                <DialogPrimitive.Close asChild>
                  <Button variant="ghost" size="icon-sm" aria-label="Close navigation" className="text-nav-muted hover:bg-nav-hover hover:text-nav-fg">
                    <X />
                  </Button>
                </DialogPrimitive.Close>
              </div>
              <SidebarNav collapsed={false} onNavigate={() => setMobileOpen(false)} />
              <SidebarFooter collapsed={false} />
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-[var(--z-header)] flex h-[var(--header-height)] items-center gap-3 border-b border-border glass px-4 lg:px-6">
            <Button variant="ghost" size="icon-sm" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
              <Menu />
            </Button>
            <Logo className="lg:hidden" compact />
            <Suspense fallback={null}>
              <Breadcrumbs className="hidden max-w-[40%] shrink md:block" />
            </Suspense>
            <div className="hidden flex-1 justify-end sm:flex md:justify-center">
              <SearchButton />
            </div>
            <div className="ml-auto flex items-center gap-1">
              <div className="sm:hidden">
                <SearchButton compact />
              </div>
              <ThemeToggle />
            </div>
          </header>
          <StorageNotice />
          <main id="main" className="workspace-canvas flex min-w-0 flex-1 flex-col">
            {children}
          </main>
        </div>
      </div>
    </CommandPaletteProvider>
  );
}

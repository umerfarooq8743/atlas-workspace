"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { AlertTriangle, Menu, PanelLeftClose, PanelLeftOpen, Search, X } from "lucide-react";
import { NAV_GROUPS, isNavActive } from "@/config/navigation";
import { Logo, LogoMark } from "@/components/common/logo";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { CommandPaletteProvider, useCommandPalette } from "@/components/navigation/command-palette";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/display";
import { Tooltip } from "@/components/ui/primitives";
import { usePreferences } from "@/hooks/use-preferences";
import { useHydrated } from "@/hooks/use-browser";
import { useStorageStatus } from "@/hooks/use-repository";
import { getStorage } from "@/lib/storage/database";
import { cn, isMacPlatform } from "@/lib/utils";

function SidebarNav({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="scrollbar-thin flex-1 overflow-y-auto px-3 pb-4">
      {NAV_GROUPS.map((group) => (
        <div key={group.label} className="mt-5 first:mt-2">
          {!collapsed && <p className="mb-1.5 px-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/80">{group.label}</p>}
          {collapsed && <div className="mx-2 mb-2 h-px bg-border first:hidden" />}
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active = isNavActive(pathname, item);
              const link = (
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
                    active && "bg-surface text-foreground shadow-xs ring-1 ring-border",
                    collapsed && "justify-center px-0",
                  )}
                >
                  <item.icon className={cn("size-4 shrink-0", active ? "text-primary" : "text-muted-foreground group-hover:text-foreground")} aria-hidden />
                  {collapsed ? <span className="sr-only">{item.label}</span> : <span className="truncate">{item.label}</span>}
                </Link>
              );
              return (
                <li key={item.href}>
                  {collapsed ? (
                    <Tooltip content={item.label} side="right">
                      {link}
                    </Tooltip>
                  ) : (
                    link
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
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
          className={cn(
            "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-surface-sunken/70 transition-[width] duration-200 ease-out lg:flex",
            collapsed ? "w-[var(--sidebar-collapsed-width)]" : "w-[var(--sidebar-width)]",
          )}
        >
          <div className={cn("flex h-[var(--header-height)] items-center border-b border-border px-4", collapsed && "justify-center px-0")}>
            {collapsed ? (
              <Link href="/" aria-label="Atlas Workspace home">
                <LogoMark />
              </Link>
            ) : (
              <Logo />
            )}
          </div>
          <SidebarNav collapsed={collapsed} />
          <div className={cn("border-t border-border p-3", collapsed && "flex justify-center")}>
            <Tooltip content={collapsed ? "Expand sidebar" : "Collapse sidebar"} side="right">
              <Button variant="subtle" size={collapsed ? "icon-sm" : "sm"} className={cn(!collapsed && "w-full justify-start")} onClick={() => setPrefs({ sidebarCollapsed: !prefs.sidebarCollapsed })}>
                {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
                {!collapsed && "Collapse"}
              </Button>
            </Tooltip>
          </div>
        </aside>

        {/* Mobile drawer */}
        <DialogPrimitive.Root open={mobileOpen} onOpenChange={setMobileOpen}>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="fixed inset-0 z-[var(--z-modal)] bg-[oklch(0.15_0.02_255/0.45)] data-[state=open]:animate-fade-in lg:hidden" />
            <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-[var(--z-modal)] flex w-[min(20rem,85vw)] flex-col border-r border-border bg-background shadow-lg outline-none data-[state=open]:animate-slide-up lg:hidden" aria-describedby={undefined}>
              <DialogPrimitive.Title className="sr-only">Navigation</DialogPrimitive.Title>
              <div className="flex h-[var(--header-height)] items-center justify-between border-b border-border px-4">
                <Logo />
                <DialogPrimitive.Close asChild>
                  <Button variant="ghost" size="icon-sm" aria-label="Close navigation">
                    <X />
                  </Button>
                </DialogPrimitive.Close>
              </div>
              <SidebarNav collapsed={false} onNavigate={() => setMobileOpen(false)} />
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-[var(--z-header)] flex h-[var(--header-height)] items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-md lg:px-6">
            <Button variant="ghost" size="icon-sm" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
              <Menu />
            </Button>
            <Logo className="lg:hidden" compact />
            <div className="hidden flex-1 sm:block">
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
          <main id="main" className="flex min-w-0 flex-1 flex-col">
            {children}
          </main>
        </div>
      </div>
    </CommandPaletteProvider>
  );
}

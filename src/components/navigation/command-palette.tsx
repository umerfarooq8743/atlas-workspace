"use client";

import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { CornerDownLeft, FilePlus2, FileUser, Moon, NotebookPen, Award, IdCard, Megaphone, PenTool, ReceiptText, Search, Sun, UtensilsCrossed } from "lucide-react";
import { NAV_GROUPS } from "@/config/navigation";
import { TOOLS, toolHref } from "@/config/tool-registry";
import { bannerRepository } from "@/features/banners/schemas/banner";
import { bannerToItem, KIND_LABELS, noteToItem, resumeToItem, type LibraryItem } from "@/features/documents/services/library";
import { noteRepository } from "@/features/notes/schemas/note";
import { resumeRepository } from "@/features/resume/services/resume-repository";
import { Kbd } from "@/components/ui/display";
import { useHotkeys } from "@/hooks/use-browser";
import { usePreferences } from "@/hooks/use-preferences";

const PaletteContext = createContext<{ open: () => void } | null>(null);

export function useCommandPalette() {
  const ctx = useContext(PaletteContext);
  if (!ctx) throw new Error("useCommandPalette must be used inside <CommandPaletteProvider>");
  return ctx;
}

const groupHeading =
  "[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-muted-foreground";
const itemClass =
  "flex cursor-default select-none items-center gap-3 rounded-md px-2 py-2 text-sm outline-none data-[selected=true]:bg-accent [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground";

export function CommandPaletteProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [docs, setDocs] = useState<LibraryItem[]>([]);
  const router = useRouter();
  const [prefs, setPrefs] = usePreferences();

  useHotkeys({ "mod+k": () => setOpen((o) => !o) }, { allowInInputs: true });

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    Promise.all([resumeRepository.list(), noteRepository.list(), bannerRepository.list()])
      .then(([r, n, b]) => {
        if (cancelled) return;
        setDocs([...r.map(resumeToItem), ...n.filter((x) => x.trashedAt === null).map(noteToItem), ...b.map(bannerToItem)].sort((a, c) => c.updatedAt - a.updatedAt).slice(0, 40));
      })
      .catch(() => setDocs([]));
    return () => {
      cancelled = true;
    };
  }, [open]);

  const go = useCallback(
    (href: string) => {
      setOpen(false);
      router.push(href);
    },
    [router],
  );

  const ctx = useMemo(() => ({ open: () => setOpen(true) }), []);
  const pages = NAV_GROUPS.flatMap((g) => g.items);

  return (
    <PaletteContext.Provider value={ctx}>
      {children}
      <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-[var(--z-modal)] bg-[oklch(0.15_0.02_255/0.4)] backdrop-blur-[2px] data-[state=open]:animate-fade-in" />
          <DialogPrimitive.Content
            className="fixed left-1/2 top-[12vh] z-[var(--z-modal)] w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-lg outline-none data-[state=open]:animate-scale-in"
            aria-describedby={undefined}
          >
            <DialogPrimitive.Title className="sr-only">Command palette</DialogPrimitive.Title>
            <Command label="Search Toolnest" loop className="flex max-h-[min(32rem,70vh)] flex-col">
              <div className="flex items-center gap-2 border-b border-border px-4">
                <Search className="size-4 text-muted-foreground" aria-hidden />
                <Command.Input
                  autoFocus
                  placeholder="Search tools, pages, documents and actions…"
                  className="h-12 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
                />
                <Kbd>Esc</Kbd>
              </div>
              <Command.List className={`scrollbar-thin overflow-y-auto p-2 ${groupHeading}`}>
                <Command.Empty className="py-10 text-center text-sm text-muted-foreground">No matches. Try another word.</Command.Empty>

                <Command.Group heading="Actions">
                  <Command.Item className={itemClass} value="new resume create" onSelect={() => go("/resume/?new=1")}>
                    <FilePlus2 /> New resume
                  </Command.Item>
                  <Command.Item className={itemClass} value="new note create notepad" onSelect={() => go("/notes/?new=1")}>
                    <NotebookPen /> New note
                  </Command.Item>
                  <Command.Item className={itemClass} value="new banner design create" onSelect={() => go("/banners/?new=1")}>
                    <PenTool /> New banner
                  </Command.Item>
                  <Command.Item className={itemClass} value="new invoice create bill quote receipt" onSelect={() => go("/invoices/?new=invoice")}>
                    <ReceiptText /> New invoice
                  </Command.Item>
                  <Command.Item className={itemClass} value="new card business card visiting card wedding nikkah invitation eid" onSelect={() => go("/cards/")}>
                    <IdCard /> New card or invitation
                  </Command.Item>
                  <Command.Item className={itemClass} value="new certificate award course completion bulk" onSelect={() => go("/certificates/")}>
                    <Award /> New certificate
                  </Command.Item>
                  <Command.Item className={itemClass} value="new restaurant menu cafe food" onSelect={() => go("/menus/")}>
                    <UtensilsCrossed /> New menu
                  </Command.Item>
                  <Command.Item className={itemClass} value="new social post poster flyer marketing instagram" onSelect={() => go("/marketing/")}>
                    <Megaphone /> New post or poster
                  </Command.Item>
                  <Command.Item
                    className={itemClass}
                    value="toggle theme dark light mode"
                    onSelect={() => {
                      const dark = document.documentElement.dataset.theme === "dark";
                      setPrefs({ theme: dark ? "light" : "dark" });
                      setOpen(false);
                    }}
                  >
                    {prefs.theme === "dark" ? <Sun /> : <Moon />} Toggle dark mode
                  </Command.Item>
                </Command.Group>

                {docs.length > 0 && (
                  <Command.Group heading="Recent documents">
                    {docs.map((d) => (
                      <Command.Item key={`${d.kind}-${d.id}`} className={itemClass} value={`${d.title} ${d.kind} ${d.id}`} onSelect={() => go(d.href)}>
                        {d.kind === "resume" ? <FileUser /> : d.kind === "note" ? <NotebookPen /> : <PenTool />}
                        <span className="truncate">{d.title}</span>
                        <span className="ml-auto text-xs text-muted-foreground">{KIND_LABELS[d.kind]}</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}



                <Command.Group heading="Tools">
                  {TOOLS.map((t) => (
                    <Command.Item key={t.slug} className={itemClass} value={`${t.name} ${t.keywords.join(" ")}`} onSelect={() => go(toolHref(t))}>
                      <t.icon />
                      <span className="truncate">{t.name}</span>
                    </Command.Item>
                  ))}
                </Command.Group>

                <Command.Group heading="Pages">
                  {pages.map((p) => (
                    <Command.Item key={p.href} className={itemClass} value={`page ${p.label}`} onSelect={() => go(p.href)}>
                      <p.icon /> {p.label}
                    </Command.Item>
                  ))}
                </Command.Group>
              </Command.List>
              <div className="flex items-center gap-3 border-t border-border bg-surface-sunken/60 px-4 py-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Kbd>↑</Kbd>
                  <Kbd>↓</Kbd> navigate
                </span>
                <span className="flex items-center gap-1">
                  <Kbd>
                    <CornerDownLeft className="size-3" />
                  </Kbd>
                  open
                </span>
              </div>
            </Command>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </PaletteContext.Provider>
  );
}

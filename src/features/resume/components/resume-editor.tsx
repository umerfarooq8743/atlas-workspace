"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronDown,
  Download,
  Eye,
  EyeOff,
  FileDown,
  FileJson,
  FileWarning,
  Gauge,
  Palette,
  PenLine,
  Plus,
  Printer,
  Redo2,
  Undo2,
  UserRound,
} from "lucide-react";
import { SaveStatus } from "@/components/common/save-status";
import { Button } from "@/components/ui/button";
import { EmptyState, Skeleton } from "@/components/ui/display";
import { NativeSelect } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { Segmented, Tooltip } from "@/components/ui/primitives";
import { useAutosave } from "@/hooks/use-autosave";
import { useHotkeys } from "@/hooks/use-browser";
import { useHistory } from "@/hooks/use-history";
import { downloadJson } from "@/lib/export/download";
import { describeStorageError } from "@/lib/storage/errors";
import { cn } from "@/lib/utils";
import type { ResumeDocument, ResumeEntry, ResumeSection } from "../schemas/resume";
import { ADDABLE_SECTIONS, SECTION_CONFIG } from "../schemas/section-config";
import * as ops from "../services/operations";
import { openResumePrintView, resumePdfFilename } from "../services/pdf-export";
import type { QualityIssue } from "../services/quality";
import { resumeRepository, serializeResume } from "../services/resume-repository";
import { DesignPanel } from "./design-panel";
import { ExportPdfDialog } from "./export-dialog";
import { PhotoField } from "./photo-field";
import { ProfileForm } from "./profile-form";
import { ResumePreview } from "./resume-preview";
import { ReviewPanel } from "./review-panel";
import { SectionEditor } from "./section-editor";

type Panel = { kind: "profile" } | { kind: "section"; id: string } | { kind: "design" } | { kind: "review" };

export function ResumeEditor({ id }: { id: string }) {
  const history = useHistory<ResumeDocument | null>(null);
  const doc = history.value;
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [panel, setPanel] = useState<Panel>({ kind: "profile" });
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [exportOpen, setExportOpen] = useState(false);

  const { reset } = history;
  useEffect(() => {
    // The editor is keyed by id, so loading starts true and only needs to end here.
    let cancelled = false;
    resumeRepository
      .get(id)
      .then((loaded) => {
        if (cancelled) return;
        if (!loaded) setLoadError("This resume doesn't exist in this browser. It may have been deleted, or created in another browser or device.");
        else reset(loaded);
      })
      .catch((err) => !cancelled && setLoadError(describeStorageError(err)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [id, reset]);

  const save = useCallback((d: ResumeDocument) => resumeRepository.save(d), []);
  const autosave = useAutosave(doc, save);

  const set = history.set;
  const mutate = useCallback(
    (fn: (d: ResumeDocument) => ResumeDocument, group?: string) => set((prev) => (prev ? fn(prev) : prev), group),
    [set],
  );

  const exportPdf = useCallback(async () => {
    if (!doc) return;
    await autosave.flush();
    if (!openResumePrintView(doc)) toast.error("Your browser blocked the print tab. Allow pop-ups for this site and try again.");
  }, [doc, autosave]);

  useHotkeys(
    {
      "mod+z": () => history.undo(),
      "mod+shift+z": () => history.redo(),
      "mod+y": () => history.redo(),
      "mod+s": async () => {
        if (await autosave.flush()) toast.success("Saved to this browser");
      },
      "mod+p": () => setExportOpen(true),
    },
    { allowInInputs: true, enabled: Boolean(doc) },
  );

  const profileOnChange = useCallback(
    (patch: Partial<ResumeDocument["profile"]>, group: string) => mutate((d) => ops.updateProfile(d, patch), group),
    [mutate],
  );

  const sectionActions = useCallback(
    (section: ResumeSection) => ({
      updateSection: (patch: Partial<ResumeSection>, group?: string) => mutate((d) => ops.updateSection(d, section.id, (s) => ({ ...s, ...patch })), group),
      removeSection: () => {
        mutate((d) => ops.removeSection(d, section.id));
        setPanel({ kind: "profile" });
        toast("Section deleted", { action: { label: "Undo", onClick: () => history.undo() } });
      },
      addEntry: () => {
        // Sections with achievements start with one empty bullet ready to type into.
        const entry = ops.createEntry(SECTION_CONFIG[section.type].fields.bullets ? { bullets: [""] } : {});
        mutate((d) => ops.updateSection(d, section.id, (s) => ({ ...s, items: [...s.items, entry] })));
        return entry.id;
      },
      updateEntry: (entryId: string, patch: Partial<ResumeEntry>, group?: string) => mutate((d) => ops.updateEntry(d, section.id, entryId, patch), group),
      removeEntry: (entryId: string) => mutate((d) => ops.removeEntry(d, section.id, entryId)),
      duplicateEntry: (entryId: string) => mutate((d) => ops.duplicateEntry(d, section.id, entryId)),
      moveEntry: (entryId: string, dir: -1 | 1) => mutate((d) => ops.moveEntry(d, section.id, entryId, dir)),
    }),
    [mutate, history],
  );

  const jumpTo = useCallback((issue: QualityIssue) => {
    if (issue.sectionId) setPanel({ kind: "section", id: issue.sectionId });
    else setPanel({ kind: "profile" });
    setMobileView("edit");
  }, []);

  const activeSection = useMemo(() => (panel.kind === "section" && doc ? doc.sections.find((s) => s.id === panel.id) : undefined), [panel, doc]);

  if (loading) {
    return (
      <div className="grid flex-1 gap-6 p-6 lg:grid-cols-[15rem_1fr_1fr]" aria-busy="true" aria-label="Loading resume">
        <Skeleton className="hidden h-96 lg:block" />
        <Skeleton className="h-[28rem]" />
        <Skeleton className="hidden h-[36rem] lg:block" />
      </div>
    );
  }

  if (loadError || !doc) {
    return (
      <EmptyState
        className="flex-1"
        icon={<FileWarning />}
        title="Resume not available"
        description={loadError ?? "Something went wrong."}
        action={
          <Button asChild variant="primary">
            <Link href="/resume/">Back to resumes</Link>
          </Button>
        }
      />
    );
  }

  const navItems: Array<{ key: string; label: string; icon: typeof UserRound; panel: Panel; section?: ResumeSection }> = [
    { key: "profile", label: "Personal details", icon: UserRound, panel: { kind: "profile" } },
    ...doc.sections.map((s) => ({ key: s.id, label: s.title || SECTION_CONFIG[s.type].label, icon: SECTION_CONFIG[s.type].icon, panel: { kind: "section", id: s.id } as Panel, section: s })),
  ];
  const panelKey = panel.kind === "section" ? panel.id : panel.kind;
  const existingTypes = new Set(doc.sections.map((s) => s.type));

  const addSectionMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="w-full justify-start text-primary">
          <Plus /> Add section
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 w-64 overflow-y-auto">
        <DropdownMenuLabel>Add a section</DropdownMenuLabel>
        {ADDABLE_SECTIONS.map((type) => {
          const cfg = SECTION_CONFIG[type];
          const exists = existingTypes.has(type) && !cfg.repeatable;
          return (
            <DropdownMenuItem
              key={type}
              onSelect={() => {
                const result = ops.addSection(doc, type);
                mutate(() => result.doc);
                setPanel({ kind: "section", id: result.section.id });
                setMobileView("edit");
              }}
            >
              <cfg.icon /> {cfg.label}
              {exists && <span className="ml-auto text-[11px] text-muted-foreground">Go to</span>}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="flex h-[calc(100dvh-var(--header-height))] min-h-0 flex-col">
      {/* Toolbar */}
      <div className="flex min-h-13 flex-wrap items-center gap-2 border-b border-border bg-surface px-3 py-2 sm:px-4">
        <Tooltip content="All resumes">
          <Button asChild variant="ghost" size="icon-sm">
            <Link href="/resume/" aria-label="Back to all resumes">
              <ArrowLeft />
            </Link>
          </Button>
        </Tooltip>
        <div className="flex min-w-0 flex-1 items-center gap-1">
          <PenLine className="hidden size-3.5 shrink-0 text-muted-foreground sm:block" aria-hidden />
          <input
            aria-label="Resume name"
            value={doc.title}
            onChange={(e) => mutate((d) => ({ ...d, title: e.target.value }), "title")}
            onBlur={() => !doc.title.trim() && mutate((d) => ({ ...d, title: "Untitled resume" }))}
            className="min-w-0 max-w-xs flex-1 truncate rounded-md bg-transparent px-1.5 py-1 text-sm font-semibold outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring/30"
          />
          <SaveStatus status={autosave} className="hidden md:flex" />
        </div>
        <div className="flex items-center gap-1">
          <Tooltip content="Undo" shortcut="Ctrl Z">
            <Button size="icon-sm" variant="ghost" onClick={history.undo} disabled={!history.canUndo} aria-label="Undo">
              <Undo2 />
            </Button>
          </Tooltip>
          <Tooltip content="Redo" shortcut="Ctrl ⇧ Z">
            <Button size="icon-sm" variant="ghost" onClick={history.redo} disabled={!history.canRedo} aria-label="Redo">
              <Redo2 />
            </Button>
          </Tooltip>
          <Segmented
            className="lg:hidden"
            label="Editor view"
            value={mobileView}
            onValueChange={setMobileView}
            options={[
              { value: "edit", label: "Edit" },
              { value: "preview", label: "Preview" },
            ]}
          />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="primary" size="sm">
                <Download /> <span className="hidden sm:inline">Export</span> <ChevronDown className="size-3.5 opacity-70" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-60">
              <DropdownMenuItem onSelect={() => setExportOpen(true)} shortcut="Ctrl P">
                <FileDown /> Download PDF…
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={async () => {
                  await autosave.flush();
                  if (!openResumePrintView(doc, false)) toast.error("Pop-up blocked. Allow pop-ups for this site and try again.");
                }}
              >
                <Printer /> Open print preview
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => {
                  downloadJson(serializeResume(doc), `${resumePdfFilename(doc)}.toolnest-resume`);
                  toast.success("Resume backup downloaded");
                }}
              >
                <FileJson /> Download JSON backup
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Section navigation */}
        <nav aria-label="Resume sections" className="scrollbar-thin hidden w-60 shrink-0 flex-col overflow-y-auto border-r border-border bg-surface-sunken/50 p-3 lg:flex">
          <p className="px-2 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Content</p>
          <ul className="space-y-0.5">
            {navItems.map((item, index) => {
              const active = panelKey === item.key;
              const sectionIndex = index - 1;
              return (
                <li key={item.key} className="group/nav relative">
                  <button
                    type="button"
                    onClick={() => setPanel(item.panel)}
                    aria-current={active ? "true" : undefined}
                    className={cn(
                      "flex h-8 w-full items-center gap-2 rounded-md pl-2 pr-16 text-left text-[13px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
                      active && "bg-surface text-foreground shadow-xs ring-1 ring-border",
                      item.section && !item.section.visible && "opacity-55",
                    )}
                  >
                    <item.icon className={cn("size-4 shrink-0", active && "text-primary")} aria-hidden />
                    <span className="truncate">{item.label}</span>
                  </button>
                  {item.section && (
                    <div className="absolute right-1 top-1/2 flex -translate-y-1/2 items-center opacity-0 transition-opacity focus-within:opacity-100 group-hover/nav:opacity-100">
                      <button type="button" className="rounded p-1 text-muted-foreground hover:bg-background hover:text-foreground disabled:opacity-30" disabled={sectionIndex === 0} aria-label={`Move ${item.label} up`} onClick={() => mutate((d) => ops.moveSection(d, item.section!.id, -1))}>
                        <ArrowUp className="size-3.5" />
                      </button>
                      <button type="button" className="rounded p-1 text-muted-foreground hover:bg-background hover:text-foreground disabled:opacity-30" disabled={sectionIndex === doc.sections.length - 1} aria-label={`Move ${item.label} down`} onClick={() => mutate((d) => ops.moveSection(d, item.section!.id, 1))}>
                        <ArrowDown className="size-3.5" />
                      </button>
                      <button type="button" className="rounded p-1 text-muted-foreground hover:bg-background hover:text-foreground" aria-label={item.section.visible ? `Hide ${item.label}` : `Show ${item.label}`} onClick={() => mutate((d) => ops.toggleSectionVisibility(d, item.section!.id))}>
                        {item.section.visible ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="mt-1">{addSectionMenu}</div>
          <p className="mt-5 px-2 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Finish</p>
          <ul className="space-y-0.5">
            {[
              { key: "design", label: "Design & template", icon: Palette, panel: { kind: "design" } as Panel },
              { key: "review", label: "Review & tips", icon: Gauge, panel: { kind: "review" } as Panel },
            ].map((item) => (
              <li key={item.key}>
                <button
                  type="button"
                  onClick={() => setPanel(item.panel)}
                  aria-current={panelKey === item.key ? "true" : undefined}
                  className={cn(
                    "flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-[13px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
                    panelKey === item.key && "bg-surface text-foreground shadow-xs ring-1 ring-border",
                  )}
                >
                  <item.icon className={cn("size-4", panelKey === item.key && "text-primary")} aria-hidden />
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-auto px-2 pt-6 text-[11px] leading-relaxed text-muted-foreground">Saved automatically in this browser only. Download a JSON backup to keep a copy.</p>
        </nav>

        {/* Form panel */}
        <section aria-label="Editor" className={cn("scrollbar-thin min-w-0 flex-1 overflow-y-auto lg:max-w-[40rem] lg:border-r lg:border-border xl:max-w-[44rem]", mobileView === "preview" && "hidden lg:block")}>
          <div className="border-b border-border bg-surface-sunken/50 px-4 py-2.5 lg:hidden">
            <label htmlFor="mobile-section" className="sr-only">
              Section
            </label>
            <div className="flex gap-2">
              <NativeSelect
                id="mobile-section"
                value={panelKey}
                onChange={(e) => {
                  const v = e.target.value;
                  setPanel(v === "profile" || v === "design" || v === "review" ? ({ kind: v } as Panel) : { kind: "section", id: v });
                }}
              >
                {navItems.map((i) => (
                  <option key={i.key} value={i.key}>
                    {i.label}
                    {i.section && !i.section.visible ? " (hidden)" : ""}
                  </option>
                ))}
                <option value="design">Design & template</option>
                <option value="review">Review & tips</option>
              </NativeSelect>
              <div className="w-40 shrink-0">{addSectionMenu}</div>
            </div>
          </div>
          <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {panel.kind === "profile" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight">Personal details</h2>
                  <p className="text-sm text-muted-foreground">How recruiters will recognise and contact you.</p>
                </div>
                <PhotoField doc={doc} onChange={(photo) => profileOnChange({ photo }, "profile.photo")} />
                <ProfileForm profile={doc.profile} onChange={profileOnChange} />
              </div>
            )}
            {panel.kind === "section" && activeSection && <SectionEditor key={activeSection.id} section={activeSection} actions={sectionActions(activeSection)} />}
            {panel.kind === "section" && !activeSection && <EmptyState title="Section not found" description="It may have been deleted." />}
            {panel.kind === "design" && <DesignPanel doc={doc} onChange={(patch, group) => mutate((d) => ops.updateSettings(d, patch), group)} />}
            {panel.kind === "review" && <ReviewPanel doc={doc} onJump={jumpTo} />}
          </div>
        </section>

        {/* Preview */}
        <section aria-label="Live preview" className={cn("min-w-0 flex-1", mobileView === "edit" ? "hidden lg:block" : "block")}>
          <ResumePreview doc={doc} />
        </section>
      </div>

      <ExportPdfDialog open={exportOpen} onOpenChange={setExportOpen} doc={doc} onExport={() => void exportPdf()} />
    </div>
  );
}

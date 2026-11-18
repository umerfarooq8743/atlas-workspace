"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Code2, Copy, Download, ReceiptText, FileDown, FileSpreadsheet, FileText, FileUp, FileUser, FolderOpen, LifeBuoy, MoreHorizontal, NotebookPen, PenLine, PenTool, Search, Table2, Trash2 } from "lucide-react";
import { RenameDialog } from "@/components/dialogs/rename-dialog";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Badge, Callout, EmptyState, Skeleton } from "@/components/ui/display";
import { Input, NativeSelect } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { TOOL_BY_SLUG, toolHref } from "@/config/tool-registry";
import { bannerRepository } from "@/features/banners/schemas/banner";
import { noteRepository, noteToMarkdown } from "@/features/notes/schemas/note";
import { serializeResume, resumeRepository } from "@/features/resume/services/resume-repository";
import { useCollection } from "@/hooks/use-repository";
import { downloadBlob, downloadJson, downloadText, pickFiles, readFileAsText, safeFilename } from "@/lib/export/download";
import { describeStorageError } from "@/lib/storage/errors";
import { subscribeStorageChanges } from "@/lib/storage/events";
import { deleteQuarantined, listQuarantine, type DocumentKind, type QuarantinedRecord } from "@/lib/storage/repository";
import { cn, formatRelativeTime, pluralize } from "@/lib/utils";
import { bannerToItem, buildBackup, datasetToItem, deleteBannerWithAssets, KIND_LABELS, noteToItem, parseImport, resumeToItem, snippetToItem, workbookToItem, writerToItem, invoiceToItem, type LibraryItem, type ParsedImport } from "../services/library";
import { invoiceRepository } from "@/features/invoices/schemas/invoice";
import { workbookRepository } from "@/features/sheets/schemas/workbook";
import { writerRepository } from "@/features/writer/schemas/document";
import { datasetRepository } from "@/features/data/schemas/dataset";
import { toCsv } from "@/features/data/domain/export";
import { snippetRepository } from "../services/snippets";
import { ImportDialog } from "./import-dialog";
import { StorageCard } from "./storage-card";

type KindFilter = DocumentKind | "all";
type Sort = "updated" | "created" | "name";

const KIND_ICON: Record<DocumentKind, typeof FileUser> = { resume: FileUser, note: NotebookPen, banner: PenTool, snippet: Code2, dataset: Table2, workbook: FileSpreadsheet, document: FileText, invoice: ReceiptText };

const toolLink = (slug: string) => {
  const t = TOOL_BY_SLUG.get(slug);
  return t ? toolHref(t) : null;
};

export function DocumentsPage() {
  const resumes = useCollection(resumeRepository);
  const notes = useCollection(noteRepository);
  const banners = useCollection(bannerRepository);
  const snippets = useCollection(snippetRepository);
  const datasets = useCollection(datasetRepository);
  const workbooks = useCollection(workbookRepository);
  const writerDocs = useCollection(writerRepository);
  const invoices = useCollection(invoiceRepository);
  const params = useSearchParams();
  const router = useRouter();
  const confirm = useConfirm();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<KindFilter>(() => {
    const k = params.get("kind");
    return k === "resume" || k === "note" || k === "banner" || k === "snippet" || k === "dataset" || k === "workbook" || k === "document" || k === "invoice" ? k : "all";
  });
  const [sort, setSort] = useState<Sort>("updated");
  const [renaming, setRenaming] = useState<LibraryItem | null>(null);
  const [importing, setImporting] = useState<{ parsed: ParsedImport; fileName: string } | null>(null);
  const [quarantine, setQuarantine] = useState<QuarantinedRecord[]>([]);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const load = () => void listQuarantine().then(setQuarantine).catch(() => setQuarantine([]));
    load();
    return subscribeStorageChanges((c) => {
      if (c.store === "quarantine") load();
      setRefresh((n) => n + 1);
    });
  }, []);

  const loading = resumes.loading || notes.loading || banners.loading || snippets.loading || datasets.loading || workbooks.loading || writerDocs.loading || invoices.loading;
  const error = resumes.error || notes.error || banners.error || snippets.error || datasets.error || workbooks.error || writerDocs.error || invoices.error;

  const all = useMemo<LibraryItem[]>(
    () => [
      ...resumes.items.map(resumeToItem),
      ...notes.items.filter((n) => n.trashedAt === null).map(noteToItem),
      ...banners.items.map(bannerToItem),
      ...snippets.items.map((s) => snippetToItem(s, toolLink)),
      ...datasets.items.map(datasetToItem),
      ...workbooks.items.map(workbookToItem),
      ...writerDocs.items.map(writerToItem),
      ...invoices.items.map(invoiceToItem),
    ],
    [resumes.items, notes.items, banners.items, snippets.items, datasets.items, workbooks.items, writerDocs.items, invoices.items],
  );

  const counts = useMemo(() => {
    const c: Record<KindFilter, number> = { all: all.length, resume: 0, note: 0, banner: 0, snippet: 0, dataset: 0, workbook: 0, document: 0, invoice: 0 };
    for (const i of all) c[i.kind]++;
    return c;
  }, [all]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all
      .filter((i) => kind === "all" || i.kind === kind)
      .filter((i) => !q || `${i.title} ${i.subtitle}`.toLowerCase().includes(q))
      .sort((a, b) => (sort === "name" ? a.title.localeCompare(b.title) : sort === "created" ? b.createdAt - a.createdAt : b.updatedAt - a.updatedAt));
  }, [all, kind, query, sort]);

  const repoFor = (k: DocumentKind) => ({ resume: resumeRepository, note: noteRepository, banner: bannerRepository, snippet: snippetRepository, dataset: datasetRepository, workbook: workbookRepository, document: writerRepository, invoice: invoiceRepository })[k];

  const exportItem = async (item: LibraryItem) => {
    try {
      if (item.kind === "resume") {
        const doc = await resumeRepository.getOrThrow(item.id);
        downloadJson(serializeResume(doc), `${safeFilename(doc.title, "resume")}.toolnest-resume`);
      } else if (item.kind === "note") {
        const n = await noteRepository.getOrThrow(item.id);
        downloadText(noteToMarkdown(n), safeFilename(item.title, "note"), "md");
      } else if (item.kind === "dataset") {
        const d = await datasetRepository.getOrThrow(item.id);
        downloadText(toCsv(d.columns, d.rows, { bom: true }), safeFilename(d.title, "dataset"), "csv");
      } else if (item.kind === "workbook") {
        const w = await workbookRepository.getOrThrow(item.id);
        const { exportXlsx, XLSX_EXPORT_LIMITS } = await import("@/features/sheets/domain/io");
        const bytes = await exportXlsx(w.workbook);
        downloadBlob(new Blob([bytes.slice().buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${safeFilename(w.title, "workbook")}.xlsx`);
        toast.info(XLSX_EXPORT_LIMITS);
      } else if (item.kind === "document") {
        const d = await writerRepository.getOrThrow(item.id);
        const { exportDocx } = await import("@/features/writer/domain/docx-export");
        const bytes = await exportDocx(d);
        downloadBlob(new Blob([bytes.slice().buffer], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), `${safeFilename(d.title, "document")}.docx`);
      } else if (item.kind === "invoice") {
        const d = await invoiceRepository.getOrThrow(item.id);
        downloadJson(await buildBackup({ invoices: [d] }), `${safeFilename(d.title, "invoice")}.toolnest-invoice`);
      } else {
        const doc = item.kind === "banner" ? await bannerRepository.getOrThrow(item.id) : await snippetRepository.getOrThrow(item.id);
        const backup = await buildBackup(item.kind === "banner" ? { banners: [doc as never] } : { snippets: [doc as never] });
        downloadJson(backup, `${safeFilename(item.title, item.kind)}.toolnest-${item.kind}`);
      }
    } catch (err) {
      toast.error(describeStorageError(err));
    }
  };

  const remove = async (item: LibraryItem) => {
    const ok = await confirm({
      title: `Delete “${item.title}”?`,
      description: item.kind === "note" ? "The note moves to the Notepad trash, where you can restore it." : `This permanently removes the ${KIND_LABELS[item.kind].toLowerCase()} from this browser.`,
      confirmLabel: item.kind === "note" ? "Move to trash" : "Delete",
      tone: "destructive",
    });
    if (!ok) return;
    try {
      if (item.kind === "note") await noteRepository.update(item.id, (n) => ({ ...n, trashedAt: Date.now(), pinned: false }));
      else if (item.kind === "banner") await deleteBannerWithAssets(item.id);
      else await repoFor(item.kind).delete(item.id);
      toast.success(item.kind === "note" ? "Moved to trash" : "Deleted");
    } catch (err) {
      toast.error(describeStorageError(err));
    }
  };

  const startImport = async () => {
    const [file] = await pickFiles(".json,.md,.markdown,.txt,application/json,text/markdown,text/plain");
    if (!file) return;
    try {
      setImporting({ parsed: parseImport(await readFileAsText(file), file.name), fileName: file.name });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't read the file");
    }
  };

  const exportAll = async () => {
    try {
      const backup = await buildBackup();
      const total = backup.documents.resumes.length + backup.documents.notes.length + backup.documents.banners.length + backup.documents.snippets.length + backup.documents.datasets.length + backup.documents.workbooks.length + backup.documents.documents.length + backup.documents.invoices.length;
      if (!total) return toast.info("There's nothing to back up yet.");
      downloadJson(backup, `toolnest-backup-${new Date().toISOString().slice(0, 10)}`);
      toast.success(`Backed up ${pluralize(total, "document")}`);
    } catch (err) {
      toast.error(describeStorageError(err));
    }
  };

  const FILTERS: Array<{ id: KindFilter; label: string }> = [
    { id: "all", label: "All" },
    { id: "resume", label: "Resumes" },
    { id: "note", label: "Notes" },
    { id: "banner", label: "Banners" },
    { id: "snippet", label: "Snippets" },
    { id: "dataset", label: "Datasets" },
    { id: "workbook", label: "Workbooks" },
    { id: "document", label: "Documents" },
    { id: "invoice", label: "Invoices" },
  ];

  return (
    <PageContainer width="wide">
      <PageHeader
        icon={<FolderOpen />}
        title="My Documents"
        description="Everything you've saved in this browser. Documents never leave this device unless you export them."
        actions={
          <>
            <Button variant="secondary" onClick={() => void startImport()}>
              <FileUp /> Import
            </Button>
            <Button variant="primary" onClick={() => void exportAll()}>
              <FileDown /> Back up everything
            </Button>
          </>
        }
      />

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0">
          <div className="flex flex-col gap-3 2xl:flex-row 2xl:items-center">
            <div className="flex flex-wrap gap-1" role="group" aria-label="Filter by type">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={kind === f.id}
                  onClick={() => {
                    setKind(f.id);
                    router.replace(f.id === "all" ? "/documents/" : `/documents/?kind=${f.id}`, { scroll: false });
                  }}
                  className={cn("inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors", kind === f.id ? "border-primary bg-primary text-primary-foreground shadow-xs" : "border-border bg-surface text-muted-foreground hover:border-border-strong hover:text-foreground")}
                >
                  {f.label}
                  <span className={cn("tabular-nums", kind === f.id ? "text-primary-foreground/80" : "text-muted-foreground")}>{counts[f.id]}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-1 gap-2 2xl:justify-end">
              <div className="relative min-w-0 flex-1 sm:max-w-64">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search documents" aria-label="Search documents" className="h-8 pl-8 text-[13px]" />
              </div>
              <NativeSelect value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort documents" className="h-8 w-32 shrink-0 text-[13px] sm:w-36">
                <option value="updated">Last modified</option>
                <option value="created">Date created</option>
                <option value="name">Name</option>
              </NativeSelect>
            </div>
          </div>

          {error && (
            <Callout tone="destructive" className="mt-4" title="Some documents couldn't be loaded">
              {error}
            </Callout>
          )}

          <div className="mt-4 overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
            {loading ? (
              <div className="space-y-2 p-4">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12" />
                ))}
              </div>
            ) : visible.length === 0 ? (
              <EmptyState
                icon={<FolderOpen />}
                title={all.length === 0 ? "Nothing saved yet" : "No matching documents"}
                description={all.length === 0 ? "Create a resume, document, workbook, note or banner and it will appear here." : "Try a different search or filter."}
                action={
                  all.length === 0 ? (
                    <>
                      <Button asChild variant="primary" size="sm">
                        <Link href="/resume/?new=1">New resume</Link>
                      </Button>
                      <Button asChild variant="secondary" size="sm">
                        <Link href="/notes/?new=1">New note</Link>
                      </Button>
                      <Button asChild variant="secondary" size="sm">
                        <Link href="/banners/?new=1">New banner</Link>
                      </Button>
                    </>
                  ) : undefined
                }
              />
            ) : (
              <ul className="divide-y divide-border" aria-label="Documents">
                {visible.map((item) => {
                  const Icon = KIND_ICON[item.kind];
                  return (
                    <li key={`${item.kind}-${item.id}`} className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/40">
                      <Link href={item.href} className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-primary/10 bg-primary-soft" aria-hidden tabIndex={-1}>
                        {item.thumbnail ? <img src={item.thumbnail} alt="" className="size-full object-cover" /> : <Icon className="size-4.5 text-primary-soft-foreground" />}
                      </Link>
                      <div className="min-w-0 flex-1">
                        <Link href={item.href} className="block truncate text-sm font-medium hover:text-primary">
                          {item.title}
                        </Link>
                        <p className="truncate text-xs text-muted-foreground">{item.subtitle}</p>
                      </div>
                      <Badge tone="neutral" className="hidden sm:inline-flex">
                        {KIND_LABELS[item.kind]}
                      </Badge>
                      <span className="hidden w-24 shrink-0 text-right text-xs text-muted-foreground md:block">{formatRelativeTime(item.updatedAt)}</span>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button size="icon-sm" variant="subtle" aria-label={`Actions for ${item.title}`}>
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className="w-48">
                            <DropdownMenuItem onSelect={() => router.push(`/intelligence/?kind=${item.kind}&id=${encodeURIComponent(item.id)}`)}>
                              <Search /> Review with Intelligence
                            </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => router.push(item.href)}>
                            <Icon /> Open
                          </DropdownMenuItem>
                          {item.kind !== "note" && (
                            <DropdownMenuItem onSelect={() => setRenaming(item)}>
                              <PenLine /> Rename
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            onSelect={() =>
                              repoFor(item.kind)
                                .duplicate(item.id)
                                .then(() => toast.success("Duplicated"))
                                .catch((e) => toast.error(describeStorageError(e)))
                            }
                          >
                            <Copy /> Duplicate
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => void exportItem(item)}>
                            <Download /> {item.kind === "note" ? "Download Markdown" : "Download backup"}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem destructive onSelect={() => void remove(item)}>
                            <Trash2 /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        <aside className="space-y-4">
          <StorageCard refreshKey={refresh} />
          <Callout tone="info" title="Where are my documents?">
            They live in this browser profile only. They won&apos;t appear on other devices or browsers, and clearing site data deletes them. Use <strong>Back up everything</strong> regularly and keep the file somewhere safe.
          </Callout>
          {quarantine.length > 0 && (
            <div className="rounded-xl border border-warning/30 bg-warning-soft p-4">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <LifeBuoy className="size-4 text-warning" aria-hidden /> Recovered records ({quarantine.length})
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">These saved items couldn&apos;t be read (damaged or from a newer app version). Their raw data was kept so nothing is lost.</p>
              <ul className="mt-3 space-y-2">
                {quarantine.map((q) => (
                  <li key={q.id} className="rounded-lg bg-surface p-2.5 text-xs">
                    <p className="font-medium">
                      {q.sourceStore} · {q.originalId ?? "unknown id"}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-muted-foreground">{q.reason}</p>
                    <div className="mt-2 flex gap-1">
                      <Button size="xs" variant="secondary" onClick={() => downloadJson(q.raw, `recovered-${q.sourceStore}-${q.originalId ?? q.id}`)}>
                        <Download /> Download raw
                      </Button>
                      <Button
                        size="xs"
                        variant="destructive-ghost"
                        onClick={async () => {
                          if (await confirm({ title: "Discard this recovered record?", description: "Download it first if you might need it.", confirmLabel: "Discard", tone: "destructive" })) await deleteQuarantined(q.id);
                        }}
                      >
                        Discard
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

      <RenameDialog
        open={Boolean(renaming)}
        onOpenChange={(o) => !o && setRenaming(null)}
        initialValue={renaming?.title ?? ""}
        title={`Rename ${renaming ? KIND_LABELS[renaming.kind].toLowerCase() : ""}`}
        onSubmit={async (t) => {
          if (renaming) await repoFor(renaming.kind).rename(renaming.id, t).catch((e) => toast.error(describeStorageError(e)));
        }}
      />
      <ImportDialog parsed={importing?.parsed ?? null} fileName={importing?.fileName ?? ""} onClose={() => setImporting(null)} />
    </PageContainer>
  );
}

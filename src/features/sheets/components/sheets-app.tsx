"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Copy, FileSpreadsheet, FileUp, MoreHorizontal, PenLine, Plus, Table2, Trash2 } from "lucide-react";
import { RenameDialog } from "@/components/dialogs/rename-dialog";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Callout, EmptyState, Skeleton } from "@/components/ui/display";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { datasetRepository } from "@/features/data/schemas/dataset";
import { useCollection } from "@/hooks/use-repository";
import { pickFiles } from "@/lib/export/download";
import { describeStorageError, StorageError } from "@/lib/storage/errors";
import { formatRelativeTime } from "@/lib/utils";
import { countCells } from "../domain/model";
import type { ImportResult } from "../domain/io";
import { createWorkbookDocument, workbookRepository, type WorkbookDocument } from "../schemas/workbook";
import { ImportPreviewDialog } from "./dialogs";
import { WorkbookEditor } from "./workbook-editor";

/** /sheets/ — the workbook list, or the editor when ?id= is present. */
export function SheetsApp() {
  const params = useSearchParams();
  const id = params.get("id");
  const fromDataset = params.get("fromDataset");
  if (fromDataset) return <FromDataset datasetId={fromDataset} />;
  if (id) return <OpenWorkbook key={id} id={id} />;
  return <WorkbookList />;
}

function OpenWorkbook({ id }: { id: string }) {
  const [state, setState] = useState<{ doc: WorkbookDocument | null; error: string | null; corrupt: boolean }>({ doc: null, error: null, corrupt: false });
  useEffect(() => {
    let live = true;
    workbookRepository.getOrThrow(id).then(
      (doc) => live && setState({ doc, error: null, corrupt: false }),
      (e) => live && setState({ doc: null, error: describeStorageError(e), corrupt: e instanceof StorageError && e.kind === "corrupt" }),
    );
    return () => {
      live = false;
    };
  }, [id]);
  if (state.error) {
    return (
      <PageContainer width="narrow">
        <Callout tone="destructive" title="This workbook can't be opened" role="alert">
          {state.error}{" "}
          {state.corrupt ? (
            <>
              Its raw data is safe in <Link href="/documents/" className="underline">My Documents → Recovery</Link>, where you can download it.
            </>
          ) : null}
        </Callout>
        <Button asChild variant="secondary" className="mt-4">
          <Link href="/sheets/">Back to all workbooks</Link>
        </Button>
      </PageContainer>
    );
  }
  if (!state.doc) {
    return (
      <div className="space-y-2 p-4" aria-busy="true" aria-label="Loading workbook">
        <Skeleton className="h-10" />
        <Skeleton className="h-8" />
        <Skeleton className="h-[60vh]" />
      </div>
    );
  }
  return <WorkbookEditor doc={state.doc} />;
}

function FromDataset({ datasetId }: { datasetId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      try {
        const d = await datasetRepository.getOrThrow(datasetId);
        const { workbookFromDataset } = await import("../domain/io");
        const doc = await workbookRepository.create(createWorkbookDocument(d.title, workbookFromDataset(d), { fileName: d.source.fileName, format: "dataset" }));
        router.replace(`/sheets/?id=${encodeURIComponent(doc.id)}`);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    })();
  }, [datasetId, router]);
  return (
    <PageContainer width="narrow">
      {error ? (
        <Callout tone="destructive" title="The dataset couldn't be opened in Sheets" role="alert">
          {error}
        </Callout>
      ) : (
        <p role="status" className="text-sm text-muted-foreground">
          Creating a workbook from the dataset…
        </p>
      )}
    </PageContainer>
  );
}

function WorkbookList() {
  const router = useRouter();
  const confirm = useConfirm();
  const { items, loading, error } = useCollection(workbookRepository);
  const datasets = useCollection(datasetRepository);
  const [renaming, setRenaming] = useState<WorkbookDocument | null>(null);
  const [imported, setImported] = useState<{ result: ImportResult; fileName: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const creating = useRef(false);

  const open = (doc: WorkbookDocument) => router.push(`/sheets/?id=${encodeURIComponent(doc.id)}`);
  const create = async (doc: WorkbookDocument) => {
    if (creating.current) return;
    creating.current = true;
    try {
      open(await workbookRepository.create(doc));
    } catch (e) {
      toast.error(describeStorageError(e));
    } finally {
      creating.current = false;
    }
  };

  const startImport = async () => {
    const [file] = await pickFiles(".csv,.tsv,.txt,.xlsx,.xlsm,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    if (!file) return;
    setBusy(true);
    try {
      const { importFile } = await import("../domain/io");
      setImported({ result: await importFile({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) }), fileName: file.name });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The file could not be imported.");
    } finally {
      setBusy(false);
    }
  };

  const sorted = useMemo(() => [...items].sort((a, b) => b.updatedAt - a.updatedAt), [items]);

  return (
    <PageContainer width="wide">
      <PageHeader
        icon={<FileSpreadsheet />}
        title="Sheets"
        description="Spreadsheets with formulas, formatting, sorting, filters and charts. Everything stays in this browser."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void startImport()} loading={busy}>
              <FileUp aria-hidden /> Import CSV or Excel
            </Button>
            {datasets.items.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary">
                    <Table2 aria-hidden /> From a dataset
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="max-h-80 overflow-auto">
                  {datasets.items.map((d) => (
                    <DropdownMenuItem key={d.id} onSelect={() => router.push(`/sheets/?fromDataset=${encodeURIComponent(d.id)}`)}>
                      {d.title} <span className="ml-auto pl-3 text-[11px] text-muted-foreground">{d.rows.length.toLocaleString()} rows</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            <Button variant="primary" onClick={() => void create(createWorkbookDocument())}>
              <Plus aria-hidden /> New workbook
            </Button>
          </div>
        }
      />
      {error && (
        <Callout tone="destructive" title="Workbooks couldn't be loaded" role="alert">
          {error}
        </Callout>
      )}
      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading workbooks">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <EmptyState
          className="mt-6 rounded-2xl border border-dashed border-border-strong bg-surface/60"
          icon={<FileSpreadsheet />}
          title="No workbooks yet"
          description="Start with a blank workbook, or import a CSV or Excel file. Formulas such as SUM, AVERAGE, IF and ROUND are calculated as you type."
          action={
            <Button variant="primary" onClick={() => void create(createWorkbookDocument())}>
              <Plus aria-hidden /> New workbook
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Workbooks">
          {sorted.map((doc) => (
            <li key={doc.id} className="group relative flex items-start gap-3 rounded-xl border border-border bg-surface p-4 shadow-xs transition-[box-shadow,border-color,translate] duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md">
              <FileSpreadsheet className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
              <div className="min-w-0 flex-1">
                <Link href={`/sheets/?id=${encodeURIComponent(doc.id)}`} className="block truncate font-medium after:absolute after:inset-0 focus-visible:outline-none">
                  {doc.title}
                </Link>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {doc.workbook.sheets.length} sheet{doc.workbook.sheets.length === 1 ? "" : "s"} · {countCells(doc.workbook).toLocaleString()} cells · edited {formatRelativeTime(doc.updatedAt)}
                </p>
                {doc.source && <p className="truncate text-[11px] text-muted-foreground">From {doc.source.fileName}</p>}
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="icon-xs" variant="subtle" aria-label={`Options for ${doc.title}`} className="relative z-[1]">
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem onSelect={() => setRenaming(doc)}>
                    <PenLine /> Rename
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={async () => {
                      try {
                        await workbookRepository.duplicate(doc.id);
                        toast.success("Workbook duplicated");
                      } catch (e) {
                        toast.error(describeStorageError(e));
                      }
                    }}
                  >
                    <Copy /> Duplicate
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    destructive
                    onSelect={async () => {
                      if (!(await confirm({ title: `Delete “${doc.title}”?`, description: "This permanently removes the workbook from this browser.", confirmLabel: "Delete", tone: "destructive" }))) return;
                      try {
                        await workbookRepository.delete(doc.id);
                        toast.success("Workbook deleted");
                      } catch (e) {
                        toast.error(describeStorageError(e));
                      }
                    }}
                  >
                    <Trash2 /> Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ))}
        </ul>
      )}
      <RenameDialog
        open={renaming !== null}
        onOpenChange={(o) => !o && setRenaming(null)}
        initialValue={renaming?.title ?? ""}
        title="Rename workbook"
        onSubmit={async (title) => {
          if (!renaming) return;
          try {
            await workbookRepository.rename(renaming.id, title);
          } catch (e) {
            toast.error(describeStorageError(e));
            throw e;
          }
        }}
      />
      {imported && (
        <ImportPreviewDialog
          fileName={imported.fileName}
          sheetNames={imported.result.workbook.sheets.map((s) => s.name)}
          cells={countCells(imported.result.workbook)}
          warnings={imported.result.warnings}
          canAddToCurrent={false}
          onClose={() => setImported(null)}
          onNewWorkbook={() => {
            const { result, fileName } = imported;
            setImported(null);
            void create(createWorkbookDocument(fileName.replace(/\.[^.]+$/, "") || "Imported workbook", result.workbook, { fileName, format: result.format }));
          }}
        />
      )}
    </PageContainer>
  );
}

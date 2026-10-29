"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Copy, Download, FileSpreadsheet, FolderOpen, PenLine, ShieldCheck, Trash2 } from "lucide-react";
import { RenameDialog } from "@/components/dialogs/rename-dialog";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Callout, Skeleton } from "@/components/ui/display";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { downloadBlob, downloadText, safeFilename } from "@/lib/export/download";
import { describeStorageError } from "@/lib/storage/errors";
import { formatBytes, formatDateTime } from "@/lib/utils";
import { toCsv, toJson, toXlsx } from "../domain/export";
import { datasetRepository, estimateDatasetBytes, type Dataset } from "../schemas/dataset";
import { InsightsDashboard } from "./insights-dashboard";
import { DataGrid } from "./data-grid";
import { ImportWizard } from "./import-wizard";

function DatasetView({ id }: { id: string }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [doc, setDoc] = useState<Dataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);

  useEffect(() => {
    let active = true;
    datasetRepository.getOrThrow(id).then(
      (d) => active && setDoc(d),
      (e) => active && setError(describeStorageError(e)),
    );
    return () => {
      active = false;
    };
  }, [id]);

  if (error) {
    return (
      <PageContainer>
        <Callout tone="destructive" title="This dataset couldn't be opened" role="alert">
          {error}
        </Callout>
        <Button asChild variant="secondary" className="mt-4">
          <Link href="/data-import/">
            <ArrowLeft /> Back to Data Import
          </Link>
        </Button>
      </PageContainer>
    );
  }
  if (!doc) {
    return (
      <PageContainer>
        <div className="space-y-3" aria-busy="true" aria-label="Loading dataset">
          <Skeleton className="h-10 w-72" />
          <Skeleton className="h-96" />
        </div>
      </PageContainer>
    );
  }

  const cols = doc.columns.map((c) => ({ name: c.name, type: c.type }));
  const base = safeFilename(doc.title, "dataset");
  const exportAs = async (format: "csv" | "xlsx" | "json") => {
    try {
      if (format === "csv") downloadText(toCsv(cols, doc.rows, { bom: true }), base, "csv");
      else if (format === "json") downloadText(toJson(cols, doc.rows), base, "json");
      else downloadBlob(new Blob([(await toXlsx(cols, doc.rows, doc.title)).slice().buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${base}.xlsx`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    }
  };
  const exportSummary = () => {
    const summary = {
      title: doc.title,
      source: doc.source,
      rows: doc.rows.length,
      columns: doc.columns.map((c, i) => {
        const values = doc.rows.map((r) => r[i] ?? null);
        const filled = values.filter((v) => v !== null && v !== "");
        const nums = filled.filter((v): v is number => typeof v === "number");
        return {
          name: c.name,
          type: c.type,
          filled: filled.length,
          missing: values.length - filled.length,
          distinct: new Set(filled.map(String)).size,
          ...(nums.length ? { min: nums.reduce((a, b) => Math.min(a, b)), max: nums.reduce((a, b) => Math.max(a, b)), average: nums.reduce((a, b) => a + b, 0) / nums.length } : {}),
        };
      }),
      cleaning: doc.summary,
      importedAt: new Date(doc.createdAt).toISOString(),
    };
    downloadText(JSON.stringify(summary, null, 2), `${base}-summary`, "json");
  };

  return (
    <PageContainer width="wide">
      <PageHeader
        icon={<FileSpreadsheet />}
        breadcrumbs={[{ label: "My Documents", href: "/documents/?kind=dataset" }, { label: "Data Import", href: "/data-import/" }, { label: doc.title }]}
        title={doc.title}
        description={`${doc.rows.length.toLocaleString()} rows · ${doc.columns.length} columns · from ${doc.source.fileName}${doc.source.sheet && doc.source.format !== "csv" ? ` (${doc.source.sheet})` : ""} · imported ${formatDateTime(doc.createdAt)} · ${formatBytes(estimateDatasetBytes(doc))}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setRenaming(true)}>
              <PenLine /> Rename
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                try {
                  const copy = await datasetRepository.duplicate(doc.id);
                  toast.success("Duplicated");
                  router.push(`/data-import/?id=${encodeURIComponent(copy.id)}`);
                } catch (e) {
                  toast.error(describeStorageError(e));
                }
              }}
            >
              <Copy /> Duplicate
            </Button>
            <Button
              size="sm"
              variant="destructive-ghost"
              onClick={async () => {
                const ok = await confirm({ title: `Delete “${doc.title}”?`, description: "This permanently removes the dataset from this browser. Your original file is not affected.", confirmLabel: "Delete", tone: "destructive" });
                if (!ok) return;
                try {
                  await datasetRepository.delete(doc.id);
                  toast.success("Dataset deleted");
                  router.push("/documents/?kind=dataset");
                } catch (e) {
                  toast.error(describeStorageError(e));
                }
              }}
            >
              <Trash2 /> Delete
            </Button>
          </div>
        }
      />
      <Tabs defaultValue="insights" className="mt-6">
        <TabsList>
          <TabsTrigger value="insights">Insights</TabsTrigger>
          <TabsTrigger value="data">Data</TabsTrigger>
          <TabsTrigger value="export">Export & details</TabsTrigger>
        </TabsList>
        <TabsContent value="insights" className="mt-5">
          <InsightsDashboard columns={doc.columns} rows={doc.rows} />
        </TabsContent>
        <TabsContent value="data" className="mt-5">
          <DataGrid caption={doc.title} columns={doc.columns} rows={doc.rows.map((r, i) => ({ key: i, label: i + 1, cells: r.map((value) => ({ value, valid: true })) }))} />
        </TabsContent>
        <TabsContent value="export" className="mt-5 space-y-5">
          <section className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <h2 className="text-sm font-semibold">Download</h2>
            <p className="mt-1 text-xs text-muted-foreground">Exports use the saved, cleaned data. In CSV files, text starting with = + - or @ is prefixed with an apostrophe so spreadsheet apps can&apos;t run it as a formula.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => void exportAs("csv")}>
                <Download /> CSV
              </Button>
              <Button variant="secondary" onClick={() => void exportAs("xlsx")}>
                <Download /> Excel (.xlsx)
              </Button>
              <Button variant="secondary" onClick={() => void exportAs("json")}>
                <Download /> JSON
              </Button>
              <Button variant="secondary" onClick={exportSummary}>
                <Download /> Summary (JSON)
              </Button>
            </div>
          </section>
          <section className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <h2 className="text-sm font-semibold">How this dataset was prepared</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              <li>
                Source: {doc.source.fileName} ({doc.source.sourceRows.toLocaleString()} rows × {doc.source.sourceColumns} columns)
              </li>
              {doc.summary.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
              <li>Excluded columns: {doc.summary.excludedColumns.length ? doc.summary.excludedColumns.join(", ") : "none"}</li>
              <li>Values flagged at import: {doc.summary.issues.toLocaleString()}</li>
              <li>Quality score at import: {doc.summary.quality}/100</li>
            </ul>
            <h3 className="mt-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Columns</h3>
            <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
              {doc.columns.map((c) => (
                <li key={c.id}>
                  <strong>{c.name}</strong> <span className="text-muted-foreground">· {c.type}{c.role !== "none" ? ` · ${c.role}` : ""}{c.required ? " · required" : ""}</span>
                </li>
              ))}
            </ul>
          </section>
        </TabsContent>
      </Tabs>
      <RenameDialog
        open={renaming}
        onOpenChange={setRenaming}
        title="Rename dataset"
        initialValue={doc.title}
        onSubmit={async (t) => {
          try {
            setDoc(await datasetRepository.rename(doc.id, t));
          } catch (e) {
            toast.error(describeStorageError(e));
          }
        }}
      />
    </PageContainer>
  );
}

export function DataImportApp() {
  const params = useSearchParams();
  const id = params.get("id");
  if (id) return <DatasetView key={id} id={id} />;
  return (
    <PageContainer width="wide">
      <PageHeader
        icon={<FileSpreadsheet />}
        breadcrumbs={[{ label: "Data Import & Insights" }]}
        title="Smart Data Import & Insights"
        description="Import employee lists, leads, sales reports or any spreadsheet. Check data quality, choose and rename columns, clean values, explore charts and save a tidy dataset."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs text-success">
              <ShieldCheck className="size-3.5" aria-hidden /> Files never leave this device
            </span>
            <Button asChild size="sm" variant="secondary">
              <Link href="/documents/?kind=dataset">
                <FolderOpen /> Saved datasets
              </Link>
            </Button>
          </div>
        }
      />
      <div className="mt-6">
        <ImportWizard />
      </div>
    </PageContainer>
  );
}

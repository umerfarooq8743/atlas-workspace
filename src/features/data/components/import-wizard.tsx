"use client";

import { useDeferredValue, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, CheckCircle2, Download, FileSpreadsheet, FileUp, Info, Loader2, RotateCcw, ShieldCheck, Undo2, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Callout } from "@/components/ui/display";
import { Input, NativeSelect } from "@/components/ui/input";
import { Checkbox, Switch, Tooltip } from "@/components/ui/primitives";
import { downloadBlob, downloadText, safeFilename } from "@/lib/export/download";
import { describeStorageError } from "@/lib/storage/errors";
import { cn, formatBytes } from "@/lib/utils";
import { errorReportCsv, toCsv, toJson, toXlsx } from "../domain/export";
import { CSV_DELIMITERS, guessHeaderRow, readDataFile, toTable, type DelimiterChoice } from "../domain/parse";
import { duplicateGroups, surplusRows } from "../domain/profile";
import { DEFAULT_CLEANING, defaultColumnConfigs, profileTable, recommendedColumnIds, runPipeline, validateConfigs, type CellEdits, type CleaningConfig, type ColumnConfig } from "../domain/transform";
import type { ColumnType, DateOrder, RawCell, SemanticRole, SourceFile } from "../domain/types";
import { rawToText } from "../domain/values";
import { createDataset, datasetRepository, estimateDatasetBytes } from "../schemas/dataset";
import { InsightsDashboard } from "./insights-dashboard";
import { BarChart } from "./charts";
import { DataGrid } from "./data-grid";
import { DataReadiness, ImportOverview } from "./import-overview";

const STEPS = ["Upload", "Profile", "Map columns", "Review & clean", "Analyse", "Import"] as const;
const STEP_GUIDANCE = ["Choose a file and check which sheet and header row to use.", "Understand what is complete, repeated or worth a closer look.", "Choose the columns you need and confirm what each one means.", "Preview your changes and correct values before anything is saved.", "Explore patterns, compare a segment and review unusual values.", "Check the final preview, give it a name and confirm your import."] as const;
type Step = 0 | 1 | 2 | 3 | 4 | 5;

const TYPE_OPTIONS: Array<{ value: ColumnType; label: string }> = [
  { value: "text", label: "Text" },
  { value: "categorical", label: "Category" },
  { value: "integer", label: "Whole number" },
  { value: "decimal", label: "Decimal number" },
  { value: "date", label: "Date" },
  { value: "boolean", label: "Yes / No" },
  { value: "mixed", label: "Mixed (keep as text)" },
];
const ROLE_OPTIONS: SemanticRole[] = ["none", "id", "name", "email", "phone", "date", "status", "category", "amount", "quantity", "location", "url", "text"];

function Stepper({ step, maxReached, onGo }: { step: Step; maxReached: Step; onGo: (s: Step) => void }) {
  return (
    <nav aria-label="Import progress" className="rounded-2xl border border-border bg-surface p-3 shadow-xs sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-semibold">Step {step + 1} of {STEPS.length} <span className="mx-1 text-muted-foreground">/</span> {STEPS[step]}</p><span className="text-[11px] text-muted-foreground">Changes stay in preview until you confirm</span></div>
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {STEPS.map((label, i) => {
          const done = i < step;
          const reachable = i <= maxReached;
          return (
            <li key={label}>
              <button
                type="button"
                disabled={!reachable}
                onClick={() => onGo(i as Step)}
                aria-current={i === step ? "step" : undefined}
                className={cn(
                  "flex min-h-11 w-full items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors",
                  i === step ? "border-primary bg-primary text-primary-foreground" : done ? "border-primary/40 bg-primary-soft text-primary-soft-foreground" : "border-border text-muted-foreground",
                  reachable && i !== step && "hover:border-border-strong hover:text-foreground",
                  !reachable && "cursor-not-allowed opacity-60",
                )}
              >
                <span className={cn("grid size-5 place-items-center rounded-full text-[10px]", i === step ? "bg-primary-foreground/20" : "bg-muted")}>{done ? <Check className="size-3" /> : i + 1}</span>
                {label}
              </button>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{STEP_GUIDANCE[step]}</p>
    </nav>
  );
}

function Card({ title, children, actions, className }: { title?: React.ReactNode; children: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border border-border bg-surface shadow-xs", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
          {title && <h2 className="text-sm font-semibold">{title}</h2>}
          {actions}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: "warn" | "good" }) {
  return (
    <div className="rounded-xl border border-border bg-surface px-4 py-3 shadow-xs">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-xl font-semibold tabular-nums tracking-tight", tone === "warn" && "text-warning", tone === "good" && "text-success")}>{value}</p>
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 1000) / 10}%` : "0%");

export function ImportWizard() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(0);
  const [maxReached, setMaxReached] = useState<Step>(0);
  const [file, setFile] = useState<SourceFile | null>(null);
  const [rawFile, setRawFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null);
  const [delimiter, setDelimiter] = useState<DelimiterChoice>("auto");
  const [sheetIndex, setSheetIndex] = useState(0);
  const [headerRow, setHeaderRow] = useState<number | null>(0);
  const [columns, setColumns] = useState<ColumnConfig[]>([]);
  const [cleaning, setCleaning] = useState<CleaningConfig>(DEFAULT_CLEANING);
  const [edits, setEdits] = useState<CellEdits>({});
  const [editHistory, setEditHistory] = useState<CellEdits[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const loadToken = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const sheet = file?.sheets[sheetIndex] ?? null;
  const table = useMemo(() => (sheet ? toTable(sheet, headerRow) : null), [sheet, headerRow]);
  const deferredColumns = useDeferredValue(columns);
  const profiles = useMemo(() => (table ? profileTable(table, deferredColumns.length === table.columns.length ? deferredColumns : undefined) : []), [table, deferredColumns]);
  const deferredCleaning = useDeferredValue(cleaning);
  const deferredEdits = useDeferredValue(edits);
  const result = useMemo(() => (table && columns.length ? runPipeline(table, deferredColumns, deferredCleaning, deferredEdits) : null), [table, columns.length, deferredColumns, deferredCleaning, deferredEdits]);
  const configErrors = validateConfigs(columns);
  const firstDataRow = (headerRow === null ? 0 : headerRow + 1) + 1;

  const go = (s: Step) => {
    setStep(s);
    setMaxReached((m) => (s > m ? s : m));
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const initColumns = (nextSheet = sheet, nextHeader = headerRow) => {
    if (!nextSheet) return;
    const t = toTable(nextSheet, nextHeader);
    setColumns(defaultColumnConfigs(profileTable(t)));
    setEdits({});
    setEditHistory([]);
    setCleaning(DEFAULT_CLEANING);
  };

  const load = async (f: File | { name: string; size: number; bytes: Uint8Array }, delim: DelimiterChoice = delimiter) => {
    const token = ++loadToken.current;
    setBusy(true);
    setError(null);
    try {
      const bytes = f instanceof File ? new Uint8Array(await f.arrayBuffer()) : f.bytes;
      const input = { name: f.name, size: f.size, bytes };
      const res = await readDataFile(input, delim);
      if (token !== loadToken.current) return; // cancelled or superseded
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setRawFile(input);
      setFile(res.file);
      const firstSheet = res.file.sheets.findIndex((s) => s.rows.length > 0);
      const sIdx = Math.max(0, firstSheet);
      setSheetIndex(sIdx);
      const h = guessHeaderRow(res.file.sheets[sIdx]!) ?? 0;
      setHeaderRow(h);
      initColumns(res.file.sheets[sIdx]!, h);
      setTitle(res.file.fileName.replace(/\.(csv|tsv|txt|xlsx|xls)$/i, ""));
      setConfirmed(false);
      setMaxReached(0);
    } catch (e) {
      if (token === loadToken.current) setError(`The file could not be read: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      if (token === loadToken.current) setBusy(false);
    }
  };

  const cancelLoad = () => {
    loadToken.current++;
    setBusy(false);
  };

  const reset = () => {
    loadToken.current++;
    setFile(null);
    setRawFile(null);
    setColumns([]);
    setEdits({});
    setEditHistory([]);
    setError(null);
    setSaveError(null);
    setStep(0);
    setMaxReached(0);
    if (inputRef.current) inputRef.current.value = "";
  };

  const setCol = (id: string, patch: Partial<ColumnConfig>) => setColumns((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));

  const editCell = (rowKey: string | number, columnId: string, value: string) => {
    const key = `${rowKey}:${columnId}`;
    const original = table?.rows[Number(rowKey)]?.[table.columns.find((c) => c.id === columnId)?.index ?? -1] ?? null;
    setEditHistory((h) => [...h, edits]);
    setEdits((e) => {
      const next = { ...e };
      if (value === rawToText(original as RawCell)) delete next[key];
      else next[key] = value;
      return next;
    });
  };

  const exportData = async (format: "csv" | "xlsx" | "json") => {
    if (!result) return;
    const cols = result.columns.map((c) => ({ name: c.name, type: c.type }));
    const rows = result.rows.map((r) => r.cells.map((c) => c.value));
    const base = safeFilename(title || "dataset", "dataset");
    if (format === "csv") downloadText(toCsv(cols, rows, { bom: true }), base, "csv");
    else if (format === "json") downloadText(toJson(cols, rows), base, "json");
    else downloadBlob(new Blob([(await toXlsx(cols, rows, title || "Data")).slice().buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${base}.xlsx`);
  };

  const save = async () => {
    if (!result || !file || !table || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const doc = createDataset({
        title: title.trim() || "Imported dataset",
        source: { fileName: file.fileName, format: file.format, sheet: sheet?.name ?? "", fileSize: file.fileSize, sourceRows: table.rows.length, sourceColumns: table.columns.length },
        columns: result.columns.map((c) => ({ id: c.id, name: c.name.trim(), originalHeader: table.columns.find((t) => t.id === c.id)?.originalHeader ?? "", type: c.type, role: c.role, required: c.required, analyze: c.analyze })),
        rows: result.rows.map((r) => r.cells.map((c) => c.value)),
        summary: { steps: summarySteps, issues: result.issues.length, quality: result.quality.score, excludedColumns: columns.filter((c) => !c.include).map((c) => c.name) },
      });
      const saved = await datasetRepository.create(doc);
      toast.success(`Imported “${saved.title}”: ${saved.rows.length.toLocaleString()} rows`);
      router.push(`/data-import/?id=${encodeURIComponent(saved.id)}`);
    } catch (e) {
      // Keep everything on screen so nothing is lost; offer a download instead.
      setSaveError(describeStorageError(e));
      setSaving(false);
    }
  };

  const summarySteps = (() => {
    if (!result) return [];
    const c = result.counts;
    const s: string[] = [];
    const plural = (n: number, word: string) => `${n.toLocaleString()} ${word}${n === 1 ? "" : "s"}`;
    if (cleaning.trimWhitespace && c.trimmedCells) s.push(`Trimmed extra spaces in ${plural(c.trimmedCells, "cell")}`);
    if (cleaning.removeEmptyRows && c.emptyRemoved) s.push(`Removed ${plural(c.emptyRemoved, "empty row")}`);
    if (cleaning.duplicates.mode !== "keep") s.push(`Removed ${c.duplicatesRemoved.toLocaleString()} duplicate rows (${cleaning.duplicates.mode === "exact" ? "identical rows" : "same key columns"}, kept the ${cleaning.duplicates.keep})`);
    if (cleaning.invalidValues === "blank") s.push(`Cleared ${c.blankedInvalid.toLocaleString()} values that didn't match their type`);
    if (cleaning.invalidValues === "drop-row") s.push(`Removed ${c.invalidRowsRemoved.toLocaleString()} rows with invalid values`);
    if (cleaning.missingRequired === "drop-row") s.push(`Removed ${c.missingRequiredRemoved.toLocaleString()} rows missing a required value`);
    if (c.editedCells) s.push(`Applied ${c.editedCells} manual correction${c.editedCells === 1 ? "" : "s"}`);
    return s;
  })();

  /* ------------------------------- Step 0: Upload ------------------------------ */
  const uploadStep = (
    <div className="space-y-5">
      {!file && <ImportOverview onChoose={() => inputRef.current?.click()} busy={busy} />}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files[0];
          if (f) void load(f);
        }}
        className={cn("group flex min-h-64 w-full flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed px-5 py-10 text-center shadow-xs transition-colors sm:px-8", dragging ? "border-primary bg-primary-soft/50" : "border-primary/35 bg-[linear-gradient(140deg,var(--primary-soft),var(--surface)_60%)] hover:border-primary hover:bg-accent/40")}
      >
        <span className="grid size-16 place-items-center rounded-2xl border border-primary/15 bg-surface text-primary shadow-sm">{busy ? <Loader2 className="size-7 animate-spin" aria-hidden /> : <Upload className="size-7" aria-hidden />}</span>
        <span className="text-base font-semibold">{busy ? "Reading your file…" : "Drop a CSV or Excel file, or click to choose"}</span>
        <span className="text-xs text-muted-foreground">.csv, .tsv, .xlsx, .xls · up to 25 MB, 100,000 rows and 500 columns</span>
        <span className="mt-1 inline-flex items-center gap-1.5 text-xs text-success">
          <ShieldCheck className="size-3.5" aria-hidden /> Processed on this device. Nothing is uploaded.
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,.tsv,.txt,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
        className="sr-only"
        aria-label="Choose a CSV or Excel file"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void load(f);
        }}
      />
      {busy && (
        <div className="flex items-center justify-center gap-3 text-sm" role="status">
          Reading and checking the file…
          <Button size="sm" variant="secondary" onClick={cancelLoad}>
            <X /> Cancel
          </Button>
        </div>
      )}
      {error && (
        <Callout tone="destructive" icon={<AlertTriangle />} title="This file couldn't be imported" role="alert">
          {error}
        </Callout>
      )}

      {file && sheet && table && (
        <Card
          title={
            <span className="flex items-center gap-2">
              <FileSpreadsheet className="size-4 text-primary" aria-hidden /> {file.fileName}
              <span className="font-normal text-muted-foreground">· {formatBytes(file.fileSize)}</span>
            </span>
          }
          actions={
            <Button size="sm" variant="subtle" onClick={reset}>
              <X /> Choose another file
            </Button>
          }
        >
          <div className="flex flex-wrap items-end gap-4">
            {file.format === "csv" ? (
              <label className="flex flex-col gap-1 text-xs font-medium">
                Separator {file.delimiter && <span className="font-normal text-muted-foreground">(detected: {file.delimiter === "\t" ? "Tab" : `“${file.delimiter}”`})</span>}
                <NativeSelect
                  value={delimiter}
                  onChange={(e) => {
                    const d = e.target.value as DelimiterChoice;
                    setDelimiter(d);
                    if (rawFile) void load(rawFile, d);
                  }}
                  className="h-9 w-52"
                >
                  {CSV_DELIMITERS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </NativeSelect>
              </label>
            ) : (
              <label className="flex flex-col gap-1 text-xs font-medium">
                Worksheet
                <NativeSelect
                  value={sheetIndex}
                  onChange={(e) => {
                    const i = Number(e.target.value);
                    setSheetIndex(i);
                    const h = guessHeaderRow(file.sheets[i]!) ?? 0;
                    setHeaderRow(h);
                    initColumns(file.sheets[i]!, h);
                  }}
                  className="h-9 w-56"
                >
                  {file.sheets.map((s, i) => (
                    <option key={s.name} value={i} disabled={!s.rows.length}>
                      {s.name} {s.rows.length ? `(${s.rows.length.toLocaleString()} rows)` : "(empty)"}
                    </option>
                  ))}
                </NativeSelect>
              </label>
            )}
            <label className="flex flex-col gap-1 text-xs font-medium">
              Header row
              <NativeSelect
                value={headerRow === null ? "none" : String(headerRow)}
                onChange={(e) => {
                  const h = e.target.value === "none" ? null : Number(e.target.value);
                  setHeaderRow(h);
                  initColumns(sheet, h);
                }}
                className="h-9 w-48"
              >
                <option value="none">No header row</option>
                {sheet.rows.slice(0, 20).map((_, i) => (
                  <option key={i} value={i}>
                    Row {i + 1}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <p className="text-sm text-muted-foreground">
              <strong className="text-foreground">{table.rows.length.toLocaleString()}</strong> data rows · <strong className="text-foreground">{table.columns.length}</strong> columns
              {table.skippedRows > 0 && ` · ${table.skippedRows} row${table.skippedRows === 1 ? "" : "s"} above the header skipped`}
            </p>
          </div>
          {file.warnings.length > 0 && (
            <ul className="mt-4 space-y-1.5">
              {file.warnings.map((w) => (
                <li key={w} className="flex items-start gap-2 text-sm text-warning">
                  <Info className="mt-0.5 size-4 shrink-0" aria-hidden /> <span className="text-foreground">{w}</span>
                </li>
              ))}
            </ul>
          )}
          <h3 className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Original file (first 8 rows, unchanged)</h3>
          <div className="scrollbar-thin overflow-auto rounded-lg border border-border">
            <table className="w-full text-left text-xs">
              <caption className="sr-only">First rows of the original file</caption>
              <tbody>
                {sheet.rows.slice(0, 8).map((r, i) => (
                  <tr key={i} className={cn("border-b border-border", i === headerRow && "bg-primary-soft font-semibold")}>
                    <th scope="row" className="w-10 px-2 py-1 text-right font-normal text-muted-foreground">
                      {i + 1}
                    </th>
                    {Array.from({ length: Math.min(table.columns.length, 12) }, (_, j) => (
                      <td key={j} className="max-w-40 truncate px-2 py-1" title={rawToText(r[j] ?? null)}>
                        {rawToText(r[j] ?? null)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {table.columns.length > 12 && <p className="mt-1 text-xs text-muted-foreground">Showing 12 of {table.columns.length} columns.</p>}
        </Card>
      )}
    </div>
  );

  /* ------------------------------ Step 1: Profile ------------------------------ */
  const totalCells = table ? table.rows.length * table.columns.length : 0;
  const missingCells = profiles.reduce((s, p) => s + p.missing, 0);
  const exactDupes = useMemo(() => (table ? surplusRows(duplicateGroups(table.rows, table.columns.map((c) => c.index))) : 0), [table]);
  const emptyRowCount = result?.emptyRows ?? 0;
  const profileStep = table && (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Data rows" value={table.rows.length.toLocaleString()} hint="excluding the header row" />
        <Stat label="Columns" value={table.columns.length} />
        <Stat label="Empty rows" value={emptyRowCount.toLocaleString()} tone={emptyRowCount ? "warn" : undefined} />
        <Stat label="Duplicate rows" value={exactDupes.toLocaleString()} hint="identical to an earlier row" tone={exactDupes ? "warn" : undefined} />
        <Stat label="Missing cells" value={pct(missingCells, totalCells)} hint={`${missingCells.toLocaleString()} of ${totalCells.toLocaleString()}`} tone={missingCells ? "warn" : undefined} />
      </div>
      {result && <DataReadiness quality={result.quality} rows={result.rows.length} issues={result.issues.length} duplicates={exactDupes} onReview={() => go(3)} />}
      <Card title="Columns">
        <div tabIndex={0} role="region" aria-label="Column profile table" className="scrollbar-thin overflow-x-auto">
          <table className="w-full min-w-[46rem] text-left text-[13px]">
            <caption className="sr-only">Column profile</caption>
            <thead className="text-xs text-muted-foreground">
              <tr>
                {["Column", "Detected type", "Filled", "Distinct", "Examples", "Notes"].map((h) => (
                  <th key={h} scope="col" className="px-2 py-2 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {profiles.map((p) => (
                <tr key={p.id} className="align-top">
                  <th scope="row" className="px-2 py-2 font-medium">
                    {p.label}
                    {p.headerIssue && <Badge tone="warning" className="ml-1.5">{p.headerIssue === "blank" ? "blank header" : "repeated header"}</Badge>}
                  </th>
                  <td className="px-2 py-2">
                    {p.inferredType}
                    {p.inferredType !== "mixed" && p.nonEmpty > 0 && <span className="block text-[11px] text-muted-foreground">{Math.round(p.confidence * 100)}% of values match</span>}
                  </td>
                  <td className="px-2 py-2 tabular-nums">{pct(p.nonEmpty, p.nonEmpty + p.missing)}</td>
                  <td className="px-2 py-2 tabular-nums">{p.distinct.toLocaleString()}</td>
                  <td className="max-w-56 px-2 py-2 text-xs text-muted-foreground">
                    <span className="line-clamp-2">{p.samples.join(" · ") || "—"}</span>
                    {p.numeric && <span className="block">min {p.numeric.min.toLocaleString()} · max {p.numeric.max.toLocaleString()} · avg {p.numeric.mean.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>}
                    {p.dateRange && <span className="block">{p.dateRange.min} → {p.dateRange.max}</span>}
                  </td>
                  <td className="max-w-72 px-2 py-2 text-xs">
                    {p.warnings.length ? (
                      <ul className="space-y-0.5 text-warning">
                        {p.warnings.map((w) => (
                          <li key={w}>
                            <span className="text-foreground">{w}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span className="text-success">Looks good</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <BarChart title="Missing values by column" description="Share of empty cells in the original data." data={profiles.map((p) => ({ label: p.label, value: Math.round((p.missing / Math.max(1, p.missing + p.nonEmpty)) * 1000) / 10, detail: `${p.missing.toLocaleString()} empty` }))} valueLabel="% missing" />
    </div>
  );

  /* ------------------------------ Step 2: Map columns ------------------------------ */
  const recommended = table ? recommendedColumnIds(profiles, table.rows.length) : [];
  const mapStep = table && (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" onClick={() => setColumns((cs) => cs.map((c) => ({ ...c, include: true })))}>
          Select all
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setColumns((cs) => cs.map((c) => ({ ...c, include: false })))}>
          Deselect all
        </Button>
        <Tooltip content="Columns that aren't empty or almost entirely blank">
          <Button size="sm" variant="secondary" onClick={() => setColumns((cs) => cs.map((c) => ({ ...c, include: recommended.includes(c.id) })))}>
            Select recommended
          </Button>
        </Tooltip>
        <Button size="sm" variant="subtle" onClick={() => setColumns(defaultColumnConfigs(profileTable(table)))}>
          <RotateCcw /> Reset to original
        </Button>
        <span className="ml-auto text-sm text-muted-foreground" aria-live="polite">
          {columns.filter((c) => c.include).length} of {columns.length} columns will be imported
        </span>
      </div>
      {configErrors.length > 0 && (
        <Callout tone="destructive" icon={<AlertTriangle />} title="Fix before continuing" role="alert">
          {configErrors.join(" ")}
        </Callout>
      )}
      <p className="text-xs text-muted-foreground">Excluded columns stay in your original file and can be turned back on until you confirm the import. They are not saved in the imported dataset.</p>
      <ul className="space-y-2">
        {columns.map((c) => {
          const p = profiles.find((x) => x.id === c.id);
          const src = table.columns.find((x) => x.id === c.id)!;
          return (
            <li key={c.id} className={cn("rounded-xl border border-border bg-surface p-3 shadow-xs transition-opacity", !c.include && "opacity-60")}>
              <div className="flex flex-wrap items-start gap-3">
                <label className="flex items-center gap-2 pt-7 text-sm font-medium">
                  <Checkbox checked={c.include} onCheckedChange={(v) => setCol(c.id, { include: v === true })} aria-label={`Import column ${src.label}`} />
                  <span className="sr-only">Import</span>
                </label>
                <label className="flex min-w-44 flex-1 flex-col gap-1 text-xs font-medium">
                  <span>
                    Name <span className="font-normal text-muted-foreground">(original: {src.originalHeader || "blank"})</span>
                  </span>
                  <Input value={c.name} onChange={(e) => setCol(c.id, { name: e.target.value })} className="h-9" aria-label={`Name for column ${src.label}`} />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium">
                  Type
                  <NativeSelect value={c.type} onChange={(e) => setCol(c.id, { type: e.target.value as ColumnType })} className="h-9 w-56" aria-label={`Type for column ${src.label}`}>
                    {TYPE_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                        {t.value === p?.inferredType ? " (detected)" : ""}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
                {c.type === "date" && (
                  <label className="flex flex-col gap-1 text-xs font-medium">
                    Date order
                    <NativeSelect value={c.dateOrder} onChange={(e) => setCol(c.id, { dateOrder: e.target.value as DateOrder })} className="h-9 w-44" aria-label={`Date order for ${src.label}`}>
                      <option value="auto">Only unambiguous</option>
                      <option value="DMY">Day/Month/Year</option>
                      <option value="MDY">Month/Day/Year</option>
                    </NativeSelect>
                  </label>
                )}
                <label className="flex flex-col gap-1 text-xs font-medium">
                  Role
                  <NativeSelect value={c.role} onChange={(e) => setCol(c.id, { role: e.target.value as SemanticRole })} className="h-9 w-32" aria-label={`Role for ${src.label}`}>
                    {ROLE_OPTIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
                <div className="flex flex-col gap-2 pt-1 text-xs">
                  <label className="flex items-center gap-2">
                    <Switch checked={c.required} onCheckedChange={(v) => setCol(c.id, { required: v })} aria-label={`Required: ${src.label}`} /> Required
                  </label>
                  <label className="flex items-center gap-2">
                    <Switch checked={c.analyze} onCheckedChange={(v) => setCol(c.id, { analyze: v })} aria-label={`Analyse: ${src.label}`} /> Analyse
                  </label>
                </div>
              </div>
              {p && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {pct(p.missing, p.missing + p.nonEmpty)} missing · {p.distinct.toLocaleString()} distinct · e.g. {p.samples.slice(0, 3).join(", ") || "—"}
                  {p.invalid > 0 && <span className="text-destructive"> · {p.invalid} value{p.invalid === 1 ? "" : "s"} won&apos;t match “{TYPE_OPTIONS.find((t) => t.value === c.type)?.label}”</span>}
                  {p.ambiguousDates > 0 && <span className="text-warning"> · {p.ambiguousDates} ambiguous date{p.ambiguousDates === 1 ? "" : "s"}{p.dateOrderHint ? `; other values suggest ${p.dateOrderHint === "DMY" ? "Day/Month/Year" : "Month/Day/Year"}` : ""}</span>}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );

  /* ---------------------------- Step 3: Review & clean ---------------------------- */
  const activeCols = columns.filter((c) => c.include);
  const reviewStep = table && result && (
    <div className="space-y-5">
      <Card title="Cleaning options" actions={<span className="text-xs text-muted-foreground">Your original data is never changed.</span>}>
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={cleaning.trimWhitespace} onCheckedChange={(v) => setCleaning((c) => ({ ...c, trimWhitespace: v }))} /> Trim extra spaces <span className="text-xs text-muted-foreground">({result.counts.trimmedCells.toLocaleString()} cells)</span>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={cleaning.removeEmptyRows} onCheckedChange={(v) => setCleaning((c) => ({ ...c, removeEmptyRows: v }))} /> Remove empty rows <span className="text-xs text-muted-foreground">({result.emptyRows.toLocaleString()} found)</span>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              Values that don&apos;t match their column type
              <NativeSelect value={cleaning.invalidValues} onChange={(e) => setCleaning((c) => ({ ...c, invalidValues: e.target.value as CleaningConfig["invalidValues"] }))} className="h-9">
                <option value="flag">Keep and flag them (fix below)</option>
                <option value="blank">Clear the value (keeps the row)</option>
                <option value="drop-row">Remove the whole row</option>
              </NativeSelect>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              Rows missing a required value
              <NativeSelect value={cleaning.missingRequired} onChange={(e) => setCleaning((c) => ({ ...c, missingRequired: e.target.value as CleaningConfig["missingRequired"] }))} className="h-9">
                <option value="flag">Keep and flag them</option>
                <option value="drop-row">Remove those rows</option>
              </NativeSelect>
            </label>
          </div>
          <div className="space-y-3">
            <label className="flex flex-col gap-1 text-xs font-medium">
              Duplicates
              <NativeSelect value={cleaning.duplicates.mode} onChange={(e) => setCleaning((c) => ({ ...c, duplicates: { ...c.duplicates, mode: e.target.value as CleaningConfig["duplicates"]["mode"] } }))} className="h-9">
                <option value="keep">Keep all rows (just show duplicates)</option>
                <option value="exact">Remove rows identical in every imported column</option>
                <option value="key">Remove rows with the same key columns…</option>
              </NativeSelect>
            </label>
            {cleaning.duplicates.mode === "key" && (
              <fieldset className="rounded-lg border border-border p-2">
                <legend className="px-1 text-xs font-medium">Key columns (rows match when all of these match)</legend>
                <div className="grid grid-cols-2 gap-1">
                  {activeCols.map((c) => (
                    <label key={c.id} className="flex items-center gap-2 text-sm">
                      <Checkbox checked={cleaning.duplicates.keys.includes(c.id)} onCheckedChange={(v) => setCleaning((cl) => ({ ...cl, duplicates: { ...cl.duplicates, keys: v === true ? [...cl.duplicates.keys, c.id] : cl.duplicates.keys.filter((k) => k !== c.id) } }))} />
                      <span className="truncate">{c.name}</span>
                    </label>
                  ))}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Same name doesn&apos;t always mean the same person: prefer IDs or emails as keys.</p>
              </fieldset>
            )}
            {cleaning.duplicates.mode !== "keep" && (
              <label className="flex flex-col gap-1 text-xs font-medium">
                Which row to keep
                <NativeSelect value={cleaning.duplicates.keep} onChange={(e) => setCleaning((c) => ({ ...c, duplicates: { ...c.duplicates, keep: e.target.value as "first" | "last" } }))} className="h-9 w-56">
                  <option value="first">The first one in the file</option>
                  <option value="last">The last one in the file</option>
                </NativeSelect>
              </label>
            )}
            <p className="text-sm">
              {result.duplicateGroups.length ? (
                <span className="text-warning">
                  {result.duplicateGroups.length} duplicate group{result.duplicateGroups.length === 1 ? "" : "s"} ({surplusRows(result.duplicateGroups)} extra rows):{" "}
                  <span className="text-foreground">{result.duplicateGroups.slice(0, 6).map((g) => `rows ${g.map((s) => s + firstDataRow).join(" & ")}`).join("; ")}{result.duplicateGroups.length > 6 ? "…" : ""}</span>
                </span>
              ) : (
                <span className="text-success">No duplicates found with the current rule.</span>
              )}
            </p>
          </div>
        </div>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Rows before → after" value={`${result.counts.sourceRows.toLocaleString()} → ${result.counts.finalRows.toLocaleString()}`} />
        <Stat label="Columns before → after" value={`${result.counts.sourceColumns} → ${result.counts.finalColumns}`} />
        <Stat label="Values needing attention" value={result.issues.length.toLocaleString()} tone={result.issues.length ? "warn" : "good"} />
        <Stat label="Quality score" value={`${result.quality.score}/100`} />
      </div>

      <Card
        title="Preview of the cleaned data"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="subtle" disabled={!editHistory.length} onClick={() => { setEdits(editHistory[editHistory.length - 1] ?? {}); setEditHistory((h) => h.slice(0, -1)); }}>
              <Undo2 /> Undo edit
            </Button>
            <Button size="sm" variant="subtle" disabled={!Object.keys(edits).length} onClick={() => { setEditHistory((h) => [...h, edits]); setEdits({}); }}>
              <RotateCcw /> Reset edits ({Object.keys(edits).length})
            </Button>
            <Button size="sm" variant="secondary" disabled={!result.issues.length} onClick={() => downloadText(errorReportCsv(result.issues, firstDataRow), safeFilename(`${title || "dataset"} problems`, "problems"), "csv")}>
              <Download /> Problems report
            </Button>
          </div>
        }
      >
        <DataGrid
          caption="Cleaned data preview"
          columns={result.columns.map((c) => ({ id: c.id, name: c.name, type: c.type }))}
          rows={result.rows.map((r) => ({ key: r.source, label: r.source + firstDataRow, cells: r.cells }))}
          onEdit={(rowKey, colId, value) => editCell(rowKey, colId, value)}
          onlyIssuesToggle
        />
        <p className="mt-2 text-xs text-muted-foreground">Row numbers match your original file. Red cells don&apos;t fit their column type; click the pencil to correct a value. Blue cells were edited by you.</p>
      </Card>
    </div>
  );

  /* ------------------------------ Step 4: Analyse ------------------------------ */
  const analyzeStep = result && <InsightsDashboard columns={result.columns.map((c) => ({ id: c.id, name: c.name, type: c.type, analyze: c.analyze, role: c.role }))} rows={result.rows.map((r) => r.cells.map((c) => c.value))} />;

  /* ------------------------------ Step 5: Import ------------------------------ */
  const excluded = columns.filter((c) => !c.include);
  const bytes = result ? estimateDatasetBytes({ columns: result.columns as never, rows: result.rows.map((r) => r.cells.map((c) => c.value)) }) : 0;
  const importStep = result && file && table && (
    <div className="space-y-5">
      <Card title="Review before importing">
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[12rem_1fr]">
          <dt className="text-muted-foreground">File</dt>
          <dd className="break-all">{file.fileName}</dd>
          {file.format !== "csv" && (
            <>
              <dt className="text-muted-foreground">Worksheet</dt>
              <dd>{sheet?.name}</dd>
            </>
          )}
          <dt className="text-muted-foreground">Source</dt>
          <dd>
            {table.rows.length.toLocaleString()} rows × {table.columns.length} columns
          </dd>
          <dt className="text-muted-foreground">Will be imported</dt>
          <dd>
            <strong>{result.rows.length.toLocaleString()} rows × {result.columns.length} columns</strong>
          </dd>
          <dt className="text-muted-foreground">Included columns</dt>
          <dd>{result.columns.map((c) => c.name).join(", ")}</dd>
          <dt className="text-muted-foreground">Excluded columns</dt>
          <dd>{excluded.length ? excluded.map((c) => c.name).join(", ") : "None"}</dd>
          <dt className="text-muted-foreground">Cleaning</dt>
          <dd>{summarySteps.length ? <ul className="list-disc pl-4">{summarySteps.map((s) => <li key={s}>{s}</li>)}</ul> : "No changes"}</dd>
          <dt className="text-muted-foreground">Duplicates</dt>
          <dd>{cleaning.duplicates.mode === "keep" ? (result.duplicateGroups.length ? `Kept (${result.duplicateGroups.length} duplicate group${result.duplicateGroups.length === 1 ? "" : "s"} found)` : "None found") : `${result.counts.duplicatesRemoved.toLocaleString()} removed`}</dd>
          <dt className="text-muted-foreground">Values needing attention</dt>
          <dd className={result.issues.length ? "text-warning" : undefined}>{result.issues.length ? `${result.issues.length.toLocaleString()} (imported as text and flagged)` : "None"}</dd>
          <dt className="text-muted-foreground">Saved to</dt>
          <dd>My Documents in this browser · about {formatBytes(bytes)}</dd>
        </dl>
      </Card>
      <Card>
        <label htmlFor="ds-title" className="block text-sm font-medium">
          Dataset name
        </label>
        <Input id="ds-title" value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1.5 max-w-md" />
        <label className="mt-4 flex items-start gap-2 text-sm">
          <Checkbox checked={confirmed} onCheckedChange={(v) => setConfirmed(v === true)} className="mt-0.5" />I have reviewed the summary and want to import this data into My Documents.
        </label>
        {saveError && (
          <Callout tone="destructive" icon={<AlertTriangle />} title="The dataset was not saved" className="mt-4" role="alert">
            {saveError} Your work is still here. Free up space or try again, or download it below so nothing is lost.
          </Callout>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button variant="primary" disabled={!confirmed || saving || !title.trim() || configErrors.length > 0 || !result.columns.length} loading={saving} onClick={() => void save()}>
            <FileUp /> Import {result.rows.length.toLocaleString()} rows
          </Button>
          <span className="mx-1 h-6 w-px bg-border" aria-hidden />
          <span className="text-xs text-muted-foreground">Or download the cleaned data:</span>
          <Button size="sm" variant="secondary" onClick={() => void exportData("csv")}>
            CSV
          </Button>
          <Button size="sm" variant="secondary" onClick={() => void exportData("xlsx")}>
            Excel
          </Button>
          <Button size="sm" variant="secondary" onClick={() => void exportData("json")}>
            JSON
          </Button>
        </div>
      </Card>
    </div>
  );

  const canNext = step === 0 ? Boolean(table && table.rows.length && table.columns.length) : step === 2 || step === 3 ? configErrors.length === 0 : true;
  const content = [uploadStep, profileStep, mapStep, reviewStep, analyzeStep, importStep][step];

  return (
    <div className="space-y-6">
      <Stepper step={step} maxReached={file ? Math.max(maxReached, step) as Step : 0} onGo={go} />
      {file && table && table.rows.length === 0 && step === 0 && (
        <Callout tone="warning" icon={<AlertTriangle />} title="No data rows" role="alert">
          This sheet only has a header row. Choose another sheet or header row, or add data to the file.
        </Callout>
      )}
      <div>{content}</div>
      {file && (
        <div className="sticky bottom-0 z-[var(--z-sticky)] -mx-4 flex items-center justify-between gap-2 border-t border-border bg-background/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <Button variant="secondary" disabled={step === 0} onClick={() => go((step - 1) as Step)}>
            <ArrowLeft /> Back
          </Button>
          <span className="hidden text-xs text-muted-foreground sm:block">
            Step {step + 1} of {STEPS.length}: {STEPS[step]}
          </span>
          {step < 5 ? (
            <Button variant="primary" disabled={!canNext} onClick={() => go((step + 1) as Step)}>
              Next: {STEPS[step + 1]} <ArrowRight />
            </Button>
          ) : (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <CheckCircle2 className="size-4 text-success" aria-hidden /> Last step
            </span>
          )}
        </div>
      )}
    </div>
  );
}

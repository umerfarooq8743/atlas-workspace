"use client";

import { useState } from "react";
import { Download, Files, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/display";
import { Input } from "@/components/ui/input";
import { ErrorText, FileDrop, NumberField, PrivacyNote, SelectField, TextField, ToolBar } from "@/features/tools/components/custom/kit";
import { useCopy } from "@/hooks/use-browser";
import { downloadBlob } from "@/lib/export/download";
import { formatBytes } from "@/lib/utils";
import { ARCHIVE_LIMITS, cleanPart, type ArchiveListing, type CreateResult } from "../domain/archive";
import { DEFAULT_RENAME, renameFiles, type RenameOptions } from "../domain/rename";
import { useArchiveJob } from "../hooks/use-archive-job";

const FILE_HINT = "Up to 200 files, 25 MB total. Original files are never changed.";
const blobOf = (bytes: Uint8Array, type: string) => new Blob([new Uint8Array(bytes)], { type });

function FileBundle({ rename = false }: { rename?: boolean }) {
  const [files, setFiles] = useState<File[]>([]);
  const [options, setOptions] = useState<RenameOptions>(DEFAULT_RENAME);
  const [result, setResult] = useState<CreateResult | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const job = useArchiveJob();
  const { copy } = useCopy();
  const busy = job.busy || reading;
  let plan: ReturnType<typeof renameFiles> = [];
  let planError: string | null = null;
  try { plan = renameFiles(files.map((file) => file.name), rename ? options : DEFAULT_RENAME); } catch (error) { planError = error instanceof Error ? error.message : "Invalid names."; }
  const update = (patch: Partial<RenameOptions>) => { setOptions((value) => ({ ...value, ...patch })); setResult(null); };
  const addFiles = (incoming: File[]) => {
    if (busy) return;
    const next = [...files, ...incoming];
    if (next.length > ARCHIVE_LIMITS.maxFiles) { setInputError("Choose at most 200 files."); return; }
    if (next.reduce((sum, file) => sum + file.size, 0) > ARCHIVE_LIMITS.maxInputBytes) { setInputError("The total file size must be 25 MB or less."); return; }
    setFiles(next); setResult(null); setInputError(null); job.clearError();
  };
  const prepare = async () => {
    if (busy || !files.length || planError) return;
    setReading(true); setResult(null); setInputError(null);
    try {
      const input = await Promise.all(files.map(async (file, index) => ({ name: plan[index]!.name, bytes: new Uint8Array(await file.arrayBuffer()), lastModified: file.lastModified })));
      const response = await job.run({ kind: "create", files: input });
      if (response?.kind === "create") setResult(response.result);
    } catch { setInputError("A file could not be read. Select it again and retry."); }
    finally { setReading(false); }
  };
  return <div className="space-y-5">
    <fieldset disabled={busy} className="min-w-0 space-y-5 disabled:opacity-70">
      <FileDrop accept="*/*" multiple maxBytes={ARCHIVE_LIMITS.maxInputBytes} onFiles={addFiles} title="Drop files or click to choose" hint={FILE_HINT} />
      {rename && <div className="grid gap-4 rounded-xl border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-3">
        <TextField label="New base name (optional)" value={options.base} onChange={(base) => update({ base })} placeholder="Keep original name" />
        <TextField label="Prefix" value={options.prefix} onChange={(prefix) => update({ prefix })} />
        <TextField label="Suffix" value={options.suffix} onChange={(suffix) => update({ suffix })} />
        <TextField label="Find in name (literal text)" value={options.find} onChange={(find) => update({ find })} />
        <TextField label="Replace with" value={options.replace} onChange={(replace) => update({ replace })} />
        <SelectField label="Letter case" value={options.letterCase} onChange={(letterCase) => update({ letterCase: letterCase as RenameOptions["letterCase"] })} options={[{ value: "keep", label: "Keep original" }, { value: "lower", label: "lowercase" }, { value: "upper", label: "UPPERCASE" }]} />
        <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={options.numbered} onChange={(event) => update({ numbered: event.target.checked })} /> Add sequence numbers</label>
        <NumberField label="Starting number" value={Number.isFinite(options.start) ? options.start : ""} min={0} max={999999} step={1} onChange={(start) => update({ start: start === "" ? NaN : start })} />
        <NumberField label="Number padding" value={Number.isFinite(options.padding) ? options.padding : ""} min={1} max={6} step={1} onChange={(padding) => update({ padding: padding === "" ? NaN : padding })} />
        <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-3">File extensions stay unchanged. Unsafe characters are cleaned and duplicate names receive a number. Preview before downloading.</p>
      </div>}
      {files.length > 0 ? <section aria-label="Filename preview" className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3"><h2 className="text-sm font-semibold">{files.length} files / {formatBytes(files.reduce((sum, file) => sum + file.size, 0))}</h2><Button size="xs" onClick={() => void copy(plan.map((item) => item.name).join("\n"))} disabled={!plan.length}>Copy filenames</Button></div>
        <ul className="max-h-80 overflow-auto divide-y divide-border">{files.map((file, index) => <li key={`${file.name}-${index}`} className="flex items-center gap-3 px-4 py-3 text-xs"><div className="min-w-0 flex-1"><p className="break-all text-muted-foreground">{file.name}</p><p className="mt-1 break-all font-medium">{plan[index]?.name ?? "Fix naming options to preview"}</p></div><Button size="icon-xs" variant="subtle" aria-label={`Remove ${file.name}`} onClick={() => { setFiles((value) => value.filter((_, i) => i !== index)); setResult(null); }}><X /></Button></li>)}</ul>
      </section> : <EmptyState icon={<Files />} title="Your files, ready to organise" description="Choose files to preview their names and prepare a ZIP download. Nothing is uploaded." />}
    </fieldset>
    <ErrorText>{inputError || planError || job.error}</ErrorText>
    <ToolBar>
      <Button variant="primary" onClick={() => void prepare()} loading={busy} disabled={!files.length || !!planError}>{rename ? "Prepare renamed ZIP" : "Create ZIP"}</Button>
      {job.busy && <Button onClick={job.cancel}>Cancel processing</Button>}
      <Button disabled={busy} onClick={() => { job.clearError(); setFiles([]); setOptions(DEFAULT_RENAME); setResult(null); setInputError(null); }}><RotateCcw /> Reset</Button>
    </ToolBar>
    {result && <section aria-label="ZIP result" className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-success/30 bg-success-soft p-5"><div role="status"><p className="text-sm font-semibold">ZIP ready: {result.names.length} files</p><p className="mt-1 text-xs text-muted-foreground">{formatBytes(result.bytes.length)}. Download a copy; your original files are unchanged.</p></div><Button variant="primary" onClick={() => downloadBlob(blobOf(result.bytes, "application/zip"), rename ? "renamed-files.zip" : "archive.zip")}><Download /> Download ZIP</Button></section>}
    <PrivacyNote>Files stay in memory in this browser. Processing runs in a cancellable worker and stops after 30 seconds. Reset or leave this page to release the selected files.</PrivacyNote>
  </div>;
}

function ZipExtract() {
  const [archive, setArchive] = useState<{ name: string; bytes: Uint8Array; listing: ArchiveListing } | null>(null);
  const [reading, setReading] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const job = useArchiveJob();
  const busy = reading || job.busy;
  const open = async (files: File[]) => {
    const file = files[0]; if (!file || busy) return;
    setArchive(null); setReading(true); setInputError(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const response = await job.run({ kind: "list", bytes });
      if (response?.kind === "list") setArchive({ name: file.name, bytes, listing: response.result });
    } catch { setInputError("The archive could not be read. Please select it again."); }
    finally { setReading(false); }
  };
  const extract = async (name: string) => {
    if (!archive || busy) return;
    const response = await job.run({ kind: "extract", bytes: archive.bytes, name });
    if (response?.kind === "extract") downloadBlob(blobOf(response.result, "application/octet-stream"), cleanPart(name.split(/[\\/]/).pop() || "file", "file"));
  };
  const entries = archive?.listing.entries.filter((entry) => !entry.isFolder && entry.name.toLowerCase().includes(query.toLowerCase())) ?? [];
  return <div className="space-y-5">
    <fieldset disabled={busy} className="min-w-0"><FileDrop accept=".zip,application/zip" maxBytes={ARCHIVE_LIMITS.maxArchiveBytes} onFiles={(files) => void open(files)} title="Drop a ZIP or click to open" hint="Up to 25 MB compressed, 64 MB expanded, 1,000 entries. RAR, 7z, encrypted ZIPs and ZIP64 are not supported." /></fieldset>
    {busy && <div role="status" className="flex items-center gap-3 text-sm text-muted-foreground">Checking archive safely...{job.busy && <Button size="sm" onClick={job.cancel}>Cancel processing</Button>}</div>}
    <ErrorText>{inputError || job.error}</ErrorText>
    {archive ? <section aria-label="Archive contents" className="overflow-hidden rounded-xl border border-border bg-surface">
      <div className="space-y-3 border-b border-border p-4"><h2 className="break-all text-sm font-semibold">{archive.name}</h2><p className="text-xs text-muted-foreground">{archive.listing.files} files / {formatBytes(archive.listing.totalBytes)} expanded. File contents are never executed.</p><Input aria-label="Filter archive files" placeholder="Find a file..." value={query} onChange={(event) => setQuery(event.target.value)} /></div>
      <ul className="max-h-96 overflow-auto divide-y divide-border">{entries.map((entry) => <li key={entry.name} className="flex items-center gap-3 p-4"><div className="min-w-0 flex-1"><p className="break-all text-xs font-medium">{entry.name}</p><p className="mt-1 text-xs text-muted-foreground">{formatBytes(entry.size)}</p></div><Button size="icon-sm" aria-label={`Download ${entry.name}`} disabled={busy} onClick={() => void extract(entry.name)}><Download /></Button></li>)}</ul>
      {!entries.length && <p className="p-5 text-sm text-muted-foreground">{archive.listing.files ? "No files match your search." : "This archive has no downloadable files."}</p>}
    </section> : !busy && <EmptyState icon={<Files />} title="See what is inside your ZIP" description="Open an archive to inspect its filenames and download individual files. Unsafe paths and oversized contents are rejected." />}
    <Button disabled={busy} onClick={() => { setArchive(null); setQuery(""); setInputError(null); job.clearError(); }}><RotateCcw /> Reset</Button>
    <PrivacyNote>Archive checks run in a cancellable worker. Download files only when you trust their source. Nothing is uploaded or opened automatically.</PrivacyNote>
  </div>;
}

export function BatchRenamerTool() { return <FileBundle rename />; }
export function ZipArchiveTool() {
  const [mode, setMode] = useState("create");
  return <div className="space-y-5"><div role="group" aria-label="Archive operation" className="flex flex-wrap gap-2"><Button variant={mode === "create" ? "primary" : "secondary"} aria-pressed={mode === "create"} onClick={() => setMode("create")}>Create ZIP</Button><Button variant={mode === "extract" ? "primary" : "secondary"} aria-pressed={mode === "extract"} onClick={() => setMode("extract")}>Open & extract ZIP</Button></div>{mode === "create" ? <FileBundle /> : <ZipExtract />}</div>;
}

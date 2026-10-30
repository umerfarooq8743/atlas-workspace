"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Download, FileText, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/export/download";
import { cn, formatBytes } from "@/lib/utils";
import { ErrorText, FileDrop } from "@/features/tools/components/custom/kit";
import { describeError } from "../domain/errors";
import { extensionMismatch, FORMAT_LABELS, sniff, type DetectedFormat } from "../domain/detect";
import { runsText, type Block, type DocModel, type Run } from "../domain/model";

/*
 * Shared UI for the conversion tools: file selection, one-at-a-time
 * conversions, real progress, warnings shown before download, results and
 * reset. Conversion logic lives in ../domain and never touches React.
 */

export interface LoadedFile {
  name: string;
  size: number;
  type: string;
  bytes: Uint8Array;
  format: DetectedFormat;
}

export async function loadFile(file: File): Promise<LoadedFile> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return { name: file.name, size: file.size, type: file.type, bytes, format: sniff(bytes) };
}

/**
 * Runs one conversion at a time. A second click while busy is ignored, and
 * results that arrive after `reset()` (or unmount) are dropped.
 */
export function useConversion<T>() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<T | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number; label: string } | null>(null);
  const running = useRef(false);
  const generation = useRef(0);

  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );

  const run = useCallback(async (fn: (report: (done: number, total: number, label: string) => void) => Promise<T>) => {
    if (running.current) return;
    running.current = true;
    const gen = ++generation.current;
    setBusy(true);
    setError(null);
    setResult(null);
    setProgress(null);
    try {
      const value = await fn((done, total, label) => {
        if (gen === generation.current) setProgress({ done, total, label });
      });
      if (gen === generation.current) setResult(value);
    } catch (e) {
      if (gen === generation.current) setError(describeError(e));
    } finally {
      running.current = false;
      if (gen === generation.current) {
        setBusy(false);
        setProgress(null);
      }
    }
  }, []);

  const reset = useCallback(() => {
    generation.current++;
    running.current = false;
    setBusy(false);
    setError(null);
    setResult(null);
    setProgress(null);
  }, []);

  return { busy, error, result, progress, run, reset, setError };
}

/** Drop zone, then a card describing the chosen file with a reset button. */
export function FilePicker({
  file,
  onFile,
  onReset,
  accept,
  maxBytes,
  hint,
  title = "Drop a file or click to choose",
  loading,
}: {
  file: LoadedFile | null;
  onFile: (file: LoadedFile) => void;
  onReset: () => void;
  accept: string;
  maxBytes: number;
  hint: string;
  title?: string;
  loading?: boolean;
}) {
  const [readError, setReadError] = useState<string | null>(null);
  if (!file) {
    return (
      <div className="space-y-3">
        <FileDrop
          accept={accept}
          maxBytes={maxBytes}
          onFiles={async ([f]) => {
            if (!f) return;
            setReadError(null);
            try {
              onFile(await loadFile(f));
            } catch (e) {
              setReadError(describeError(e));
            }
          }}
          title={loading ? "Reading…" : title}
          hint={hint}
        />
        <ErrorText>{readError}</ErrorText>
      </div>
    );
  }
  const mismatch = file.format !== "empty" && extensionMismatch(file.format, file.name);
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-xs" data-testid="selected-file">
      <FileText className="size-5 shrink-0 text-primary" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium" title={file.name}>
          {file.name}
        </p>
        <p className="text-xs text-muted-foreground">
          {formatBytes(file.size)} · {FORMAT_LABELS[file.format]}
          {mismatch && <span className="text-warning"> · the extension doesn&apos;t match the contents</span>}
        </p>
      </div>
      <Button size="sm" variant="secondary" onClick={onReset}>
        <RotateCcw aria-hidden /> Choose another
      </Button>
    </div>
  );
}

/** Real progress only: shown when the converter reports steps. */
export function ProgressBar({ progress }: { progress: { done: number; total: number; label: string } | null }) {
  if (!progress) return null;
  return (
    <div className="space-y-1.5" role="status" aria-live="polite">
      <p className="text-xs text-muted-foreground">{progress.label}</p>
      <progress className="h-1.5 w-full overflow-hidden rounded-full accent-[var(--primary)]" max={progress.total} value={progress.done} aria-label={progress.label} />
    </div>
  );
}

export function Warnings({ items, title = "Before you download" }: { items: string[]; title?: string }) {
  if (!items.length) return null;
  return (
    <div className="rounded-xl border border-warning/40 bg-warning-soft px-4 py-3" role="status" aria-live="polite">
      <p className="flex items-center gap-2 text-[13px] font-semibold">
        <AlertTriangle className="size-4 text-warning" aria-hidden /> {title}
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-6 text-[13px] text-pretty">
        {items.map((w, i) => (
          <li key={i}>{w}</li>
        ))}
      </ul>
    </div>
  );
}

export interface OutputFile {
  name: string;
  bytes: Uint8Array | string;
  mime: string;
}

export function saveOutput(out: OutputFile) {
  const part = typeof out.bytes === "string" ? out.bytes : out.bytes.slice().buffer;
  downloadBlob(new Blob([part], { type: out.mime }), out.name);
}

/** Success panel with the output's real size and a download button. */
export function ResultCard({ files, summary, onReset, children }: { files: OutputFile[]; summary: ReactNode; onReset: () => void; children?: ReactNode }) {
  const size = (f: OutputFile) => (typeof f.bytes === "string" ? new Blob([f.bytes]).size : f.bytes.length);
  return (
    <section className="space-y-3 rounded-xl border border-success/40 bg-success-soft p-4" aria-label="Conversion result">
      <p className="flex items-center gap-2 text-sm font-medium" role="status" aria-live="polite">
        <CheckCircle2 className="size-4 text-success" aria-hidden /> {summary}
      </p>
      {children}
      <ul className="space-y-2">
        {files.map((f) => (
          <li key={f.name} className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2">
            <span className="min-w-0 flex-1 truncate text-sm" title={f.name}>
              {f.name}
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">{formatBytes(size(f))}</span>
            <Button size="sm" variant="primary" onClick={() => saveOutput(f)}>
              <Download aria-hidden /> Download
            </Button>
          </li>
        ))}
      </ul>
      <Button size="sm" variant="ghost" onClick={onReset}>
        <RotateCcw aria-hidden /> Convert another file
      </Button>
    </section>
  );
}

/* ------------------------------- Safe previews ------------------------------- */

function RunsView({ runs }: { runs: Run[] }) {
  return (
    <>
      {runs.map((r, i) => {
        let node: ReactNode = r.text;
        if (r.bold) node = <strong>{node}</strong>;
        if (r.italic) node = <em>{node}</em>;
        if (r.underline) node = <u>{node}</u>;
        // Links are shown as text only: previews never navigate.
        if (r.link) node = <span className="text-primary underline" title={r.link}>{node}</span>;
        return <span key={i} className="whitespace-pre-wrap">{node}</span>;
      })}
    </>
  );
}

/** The object URL lives exactly as long as the <img> element (React 19 ref cleanup). */
function ImagePreview({ block }: { block: Extract<Block, { kind: "image" }> }) {
  const attach = useCallback(
    (el: HTMLImageElement | null) => {
      if (!el) return;
      const url = URL.createObjectURL(new Blob([block.data.slice().buffer], { type: block.mime }));
      el.src = url;
      return () => URL.revokeObjectURL(url);
    },
    [block],
  );
  return <img ref={attach} alt={block.alt || "Embedded image"} className="max-h-48 max-w-full rounded border border-border" />;
}

/**
 * Loads something derived from `input` (a file, or a memoised object).
 * State is only set from the async callback; results for an input that is
 * no longer current are ignored, and `loading` is derived, not stored.
 */
export function useAsync<K, T>(input: K | null, load: (input: K) => Promise<T>) {
  const [state, setState] = useState<{ input: K | null; value: T | null; error: string | null }>({ input: null, value: null, error: null });
  const loader = useRef(load);
  useEffect(() => {
    loader.current = load;
  });
  useEffect(() => {
    if (input === null) return;
    let live = true;
    loader.current(input).then(
      (value) => live && setState({ input, value, error: null }),
      (e) => live && setState({ input, value: null, error: describeError(e) }),
    );
    return () => {
      live = false;
    };
  }, [input]);
  const current = input !== null && state.input === input;
  return { value: current ? state.value : null, error: current ? state.error : null, loading: input !== null && !current };
}

const HEADING_CLASS = ["text-xl font-semibold", "text-lg font-semibold", "text-base font-semibold", "text-sm font-semibold", "text-sm font-semibold", "text-sm font-semibold"];

/** Renders the document model with React elements (never raw HTML). */
export function DocPreview({ model, limit = 60 }: { model: DocModel; limit?: number }) {
  const blocks = model.blocks.slice(0, limit);
  return (
    <div className="scrollbar-thin max-h-[28rem] space-y-3 overflow-auto rounded-xl border border-border bg-surface p-5 text-sm leading-relaxed" aria-label="Document preview" role="region" tabIndex={0}>
      {blocks.map((b, i) => {
        switch (b.kind) {
          case "heading": {
            const Tag = `h${Math.min(6, b.level + 2)}` as "h3";
            return (
              <Tag key={i} className={HEADING_CLASS[b.level - 1]}>
                <RunsView runs={b.runs} />
              </Tag>
            );
          }
          case "paragraph":
            return b.runs.length ? (
              <p key={i}>
                <RunsView runs={b.runs} />
              </p>
            ) : (
              <p key={i} aria-hidden>
                &nbsp;
              </p>
            );
          case "list": {
            const List = b.ordered ? "ol" : "ul";
            return (
              <List key={i} className={cn("space-y-0.5 pl-6", b.ordered ? "list-decimal" : "list-disc")}>
                {b.items.map((it, j) => (
                  <li key={j} style={{ marginLeft: `${it.level * 1.25}rem` }}>
                    <RunsView runs={it.runs} />
                  </li>
                ))}
              </List>
            );
          }
          case "table":
            return (
              <div key={i} className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <tbody>
                    {b.rows.slice(0, 50).map((row, r) => (
                      <tr key={r}>
                        {row.map((cell, c) => (
                          <td key={c} className="border border-border px-2 py-1 align-top">
                            <RunsView runs={cell} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {b.rows.length > 50 && <p className="mt-1 text-xs text-muted-foreground">Preview shows 50 of {b.rows.length} rows; the file contains all of them.</p>}
              </div>
            );
          case "image":
            return <ImagePreview key={i} block={b} />;
          case "pageBreak":
            return <hr key={i} className="border-dashed" aria-label="Page break" />;
        }
      })}
      {model.blocks.length > limit && <p className="text-xs text-muted-foreground">Preview shows the first {limit} of {model.blocks.length} blocks; the converted file contains everything.</p>}
      {!blocks.length && <p className="text-muted-foreground">Nothing to preview.</p>}
    </div>
  );
}

/** Spreadsheet-style preview of string rows. */
export function GridPreview({ rows, limit = 25, caption }: { rows: string[][]; limit?: number; caption?: string }) {
  const width = rows.reduce((w, r) => Math.max(w, r.length), 0);
  return (
    <div className="scrollbar-thin max-h-96 overflow-auto rounded-xl border border-border bg-surface" role="region" aria-label={caption ?? "Data preview"} tabIndex={0}>
      <table className="w-full border-collapse text-xs">
        {caption && <caption className="sr-only">{caption}</caption>}
        <tbody>
          {rows.slice(0, limit).map((r, i) => (
            <tr key={i} className={i === 0 ? "bg-muted/60 font-medium" : undefined}>
              {Array.from({ length: width }, (_, c) => (
                <td key={c} className="max-w-64 truncate border-b border-r border-border px-2 py-1 whitespace-pre" title={r[c] ?? ""}>
                  {r[c] ?? ""}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > limit && <p className="px-3 py-2 text-xs text-muted-foreground">Showing {limit} of {rows.length.toLocaleString()} rows. The download contains every row.</p>}
    </div>
  );
}

export { runsText };

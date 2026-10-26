"use client";

import { forwardRef, type ReactNode } from "react";
import { AlertCircle, Check, ClipboardPaste, Copy, Download, Eraser, FileUp, Sparkles } from "lucide-react";
import { CodeEditor, type EditorLanguage } from "@/components/editors/code-editor";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/primitives";
import { useCopy } from "@/hooks/use-browser";
import { downloadText, pickFiles, readFileAsText, type ExportFormat } from "@/lib/export/download";
import { cn, formatBytes } from "@/lib/utils";
import { toast } from "sonner";

export interface PaneProps {
  id: string;
  label: string;
  value: string;
  onChange?: (value: string) => void;
  language?: EditorLanguage;
  readOnly?: boolean;
  placeholder?: string;
  /** Show copy button. */
  copy?: boolean;
  download?: { filename: string; format: ExportFormat };
  onClear?: () => void;
  onSample?: () => void;
  /** Allow loading a local file into the pane. */
  upload?: string;
  onPaste?: boolean;
  error?: { message: string; line?: number } | null;
  footer?: ReactNode;
  toolbar?: ReactNode;
  className?: string;
  /** Replace the editor with custom content (e.g. a rendered preview). */
  children?: ReactNode;
}

export function Pane({
  id,
  label,
  value,
  onChange,
  language = "plain",
  readOnly,
  placeholder,
  copy,
  download,
  onClear,
  onSample,
  upload,
  onPaste,
  error,
  footer,
  toolbar,
  className,
  children,
}: PaneProps) {
  const { copied, copy: doCopy } = useCopy();
  const size = new Blob([value]).size;

  return (
    <section aria-labelledby={`${id}-label`} className={cn("flex min-h-[18rem] min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-xs", error && "border-destructive/50", className)}>
      <header className="flex min-h-11 flex-wrap items-center gap-1 border-b border-border px-3 py-1.5">
        <h2 id={`${id}-label`} className="mr-auto text-[13px] font-semibold">
          <label htmlFor={children ? undefined : id}>{label}</label>
        </h2>
        {toolbar}
        {onSample && (
          <Tooltip content="Load an example">
            <Button size="xs" variant="subtle" onClick={onSample}>
              <Sparkles /> Sample
            </Button>
          </Tooltip>
        )}
        {onPaste && onChange && (
          <Tooltip content="Paste from clipboard">
            <Button
              size="icon-xs"
              variant="subtle"
              aria-label="Paste from clipboard"
              onClick={async () => {
                try {
                  onChange(await navigator.clipboard.readText());
                } catch {
                  toast.error("Clipboard access was blocked. Use Ctrl+V inside the editor instead.");
                }
              }}
            >
              <ClipboardPaste />
            </Button>
          </Tooltip>
        )}
        {upload && onChange && (
          <Tooltip content="Open a local file">
            <Button
              size="icon-xs"
              variant="subtle"
              aria-label="Open a local file"
              onClick={async () => {
                const [file] = await pickFiles(upload);
                if (!file) return;
                try {
                  onChange(await readFileAsText(file));
                  toast.success(`Loaded ${file.name}`);
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Couldn't read the file");
                }
              }}
            >
              <FileUp />
            </Button>
          </Tooltip>
        )}
        {copy && (
          <Tooltip content="Copy" shortcut={readOnly ? "Ctrl ⇧ C" : undefined}>
            <Button size="icon-xs" variant="subtle" aria-label={`Copy ${label.toLowerCase()}`} onClick={() => void doCopy(value)} disabled={!value}>
              {copied ? <Check className="text-success" /> : <Copy />}
            </Button>
          </Tooltip>
        )}
        {download && (
          <Tooltip content="Download">
            <Button size="icon-xs" variant="subtle" aria-label={`Download ${label.toLowerCase()}`} disabled={!value} onClick={() => downloadText(value, download.filename, download.format)}>
              <Download />
            </Button>
          </Tooltip>
        )}
        {onClear && (
          <Tooltip content="Clear">
            <Button size="icon-xs" variant="subtle" aria-label={`Clear ${label.toLowerCase()}`} onClick={onClear} disabled={!value}>
              <Eraser />
            </Button>
          </Tooltip>
        )}
      </header>
      <div className="relative min-h-0 flex-1">
        {children ?? <CodeEditor id={id} value={value} onChange={onChange} language={language} readOnly={readOnly} placeholder={placeholder} ariaLabel={label} errorLine={error?.line} />}
      </div>
      {error ? (
        <div role="alert" className="flex items-start gap-2 border-t border-destructive/30 bg-destructive-soft px-3 py-2 text-xs text-foreground">
          <AlertCircle className="mt-px size-3.5 shrink-0 text-destructive" aria-hidden />
          <span className="font-mono">{error.message}</span>
        </div>
      ) : (
        <div className="flex min-h-8 items-center gap-3 border-t border-border px-3 text-[11px] text-muted-foreground">
          {footer ?? (
            <>
              <span>{value.length.toLocaleString()} chars</span>
              <span>{value ? value.split("\n").length.toLocaleString() : 0} lines</span>
              <span>{formatBytes(size)}</span>
            </>
          )}
        </div>
      )}
    </section>
  );
}

/** Two-pane responsive grid used by most tools. */
export const PaneGrid = forwardRef<HTMLDivElement, { children: ReactNode; className?: string }>(function PaneGrid({ children, className }, ref) {
  return (
    <div ref={ref} className={cn("grid min-h-0 grid-cols-1 gap-4 lg:h-[max(28rem,calc(100dvh-20rem))] lg:grid-cols-2", className)}>
      {children}
    </div>
  );
});

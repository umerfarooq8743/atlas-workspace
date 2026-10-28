"use client";

import dynamic from "next/dynamic";
import { forwardRef } from "react";
import { ArrowDownToLine, Download, FileUp, ListOrdered, Minus, Plus, Search, Pilcrow, WrapText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { Tooltip } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { LINE_OPS, NOTE_LANGUAGES, type LineEnding, type LineOp, type NoteLanguage } from "../services/line-ops";
import type { EditorStatus, PowerEditorHandle, PowerEditorProps } from "./power-editor-impl";

/** CodeMirror is loaded only when a note is switched to code mode. */
export const PowerEditor = dynamic(() => import("./power-editor-impl"), {
  ssr: false,
  loading: () => <div className="h-full min-h-64 w-full animate-pulse bg-code-bg" aria-hidden />,
}) as React.ForwardRefExoticComponent<PowerEditorProps & React.RefAttributes<PowerEditorHandle>>;

export interface NotepadOptions {
  wrap: boolean;
  whitespace: boolean;
  tabSize: number;
  fontSize: number;
}

const GROUPS = ["Sort", "Clean up", "Case", "Other"] as const;

export const CodeToolbar = forwardRef<HTMLDivElement, {
  language: NoteLanguage;
  onLanguage: (l: NoteLanguage) => void;
  options: NotepadOptions;
  onOptions: (patch: Partial<NotepadOptions>) => void;
  eol: LineEnding;
  onEol: (e: LineEnding) => void;
  onLineOp: (op: LineOp) => void;
  onFind: () => void;
  onGoTo: () => void;
  onOpenFile: () => void;
  onDownload: () => void;
}>(function CodeToolbar({ language, onLanguage, options, onOptions, eol, onEol, onLineOp, onFind, onGoTo, onOpenFile, onDownload }, ref) {
  return (
    <div ref={ref} className="order-last flex basis-full flex-wrap items-center gap-1 border-t border-border pt-2" role="toolbar" aria-label="Code editor">
      <NativeSelect value={language} onChange={(e) => onLanguage(e.target.value as NoteLanguage)} aria-label="Language" className="h-7 w-32 py-0 text-xs">
        {NOTE_LANGUAGES.map((l) => (
          <option key={l.id} value={l.id}>
            {l.label}
          </option>
        ))}
      </NativeSelect>
      <span className="mx-1 h-5 w-px bg-border" aria-hidden />
      <Tooltip content="Find & replace" shortcut="Ctrl F / Ctrl H">
        <Button size="xs" variant="subtle" aria-label="Find and replace" onClick={onFind}>
          <Search /> <span className="hidden md:inline">Find</span>
        </Button>
      </Tooltip>
      <Tooltip content="Go to line" shortcut="Ctrl G">
        <Button size="xs" variant="subtle" aria-label="Go to line" onClick={onGoTo}>
          <ArrowDownToLine /> <span className="hidden md:inline">Go to</span>
        </Button>
      </Tooltip>
      <DropdownMenu>
        <Tooltip content="Line operations">
          <DropdownMenuTrigger asChild>
            <Button size="xs" variant="subtle" aria-label="Line operations">
              <ListOrdered /> <span className="hidden sm:inline">Line tools</span>
            </Button>
          </DropdownMenuTrigger>
        </Tooltip>
        <DropdownMenuContent className="w-64">
          <DropdownMenuLabel className="text-[11px] font-normal text-muted-foreground">Applies to the selected lines, or the whole note</DropdownMenuLabel>
          {GROUPS.map((g, gi) => (
            <div key={g}>
              {gi > 0 && <DropdownMenuSeparator />}
              <DropdownMenuLabel>{g}</DropdownMenuLabel>
              {LINE_OPS.filter((o) => o.group === g).map((o) => (
                <DropdownMenuItem key={o.id} onSelect={() => onLineOp(o.id)}>
                  {o.label}
                </DropdownMenuItem>
              ))}
            </div>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <span className="mx-1 h-5 w-px bg-border" aria-hidden />
      <Tooltip content="Word wrap">
        <Button size="xs" variant="subtle" aria-label="Word wrap" aria-pressed={options.wrap} className={cn(options.wrap && "bg-primary-soft text-primary-soft-foreground")} onClick={() => onOptions({ wrap: !options.wrap })}>
          <WrapText /> <span className="hidden lg:inline">Wrap</span>
        </Button>
      </Tooltip>
      <Tooltip content="Show whitespace">
        <Button size="xs" variant="subtle" aria-label="Show whitespace" aria-pressed={options.whitespace} className={cn(options.whitespace && "bg-primary-soft text-primary-soft-foreground")} onClick={() => onOptions({ whitespace: !options.whitespace })}>
          <Pilcrow /> <span className="hidden lg:inline">Spaces</span>
        </Button>
      </Tooltip>
      <NativeSelect value={String(options.tabSize)} onChange={(e) => onOptions({ tabSize: Number(e.target.value) })} aria-label="Tab size" className="h-7 w-[5.5rem] py-0 text-xs">
        {[2, 4, 8].map((n) => (
          <option key={n} value={n}>
            Tab: {n}
          </option>
        ))}
      </NativeSelect>
      <Tooltip content="Zoom out">
        <Button size="icon-xs" variant="subtle" aria-label="Zoom out" disabled={options.fontSize <= 10} onClick={() => onOptions({ fontSize: Math.max(10, options.fontSize - 1) })}>
          <Minus />
        </Button>
      </Tooltip>
      <span className="w-9 text-center text-[11px] tabular-nums text-muted-foreground" aria-live="polite">
        {Math.round((options.fontSize / 14) * 100)}%
      </span>
      <Tooltip content="Zoom in">
        <Button size="icon-xs" variant="subtle" aria-label="Zoom in" disabled={options.fontSize >= 28} onClick={() => onOptions({ fontSize: Math.min(28, options.fontSize + 1) })}>
          <Plus />
        </Button>
      </Tooltip>
      <span className="mx-1 h-5 w-px bg-border" aria-hidden />
      <NativeSelect value={eol} onChange={(e) => onEol(e.target.value as LineEnding)} aria-label="Line endings for download" className="h-7 w-[6.5rem] py-0 text-xs">
        <option value="LF">LF (Unix)</option>
        <option value="CRLF">CRLF (Win)</option>
        <option value="CR">CR (Mac)</option>
      </NativeSelect>
      <Tooltip content="Open a text file into this note">
        <Button size="xs" variant="subtle" aria-label="Open file" onClick={onOpenFile}>
          <FileUp /> <span className="hidden md:inline">Open file</span>
        </Button>
      </Tooltip>
      <Tooltip content="Download with the language's file extension">
        <Button size="xs" variant="subtle" onClick={onDownload}>
          <Download /> Save as…
        </Button>
      </Tooltip>
    </div>
  );
});

export function CodeStatusBar({ status, length, language, eol }: { status: EditorStatus | null; length: number; language: NoteLanguage; eol: LineEnding }) {
  const lang = NOTE_LANGUAGES.find((l) => l.id === language)?.label ?? "Plain text";
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-muted-foreground" aria-live="off">
      <span>{lang}</span>
      <span>length: {length.toLocaleString()}</span>
      <span>lines: {(status?.lines ?? 1).toLocaleString()}</span>
      <span>
        Ln {status?.line ?? 1}, Col {status?.column ?? 1}
      </span>
      <span>
        Sel: {status?.selected ?? 0}
        {status && status.selections > 1 ? ` (${status.selections} cursors)` : ""}
      </span>
      <span>{eol === "CRLF" ? "Windows (CR LF)" : eol === "CR" ? "Macintosh (CR)" : "Unix (LF)"}</span>
      <span>UTF-8</span>
    </div>
  );
}
